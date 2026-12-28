namespace TerrainGrid {
  // Barnes, Lehman & Mulla, Priority-Flood. Keep this self-contained for file:// workers.
  export function priorityFlood(width:number,height:number,values:Float32Array|Int16Array|Uint16Array,
    valid:Uint8Array,size:number,anchor=-1){
    const n=width*height;
    if(![width,height].every(v=>Number.isInteger(v)&&v>0&&v<=1024)||values.length!==n||
      valid.length!==n||!Number.isFinite(size)||size<=0)throw new RangeError('Invalid grid for filling.');
    if(anchor!==-1&&(!Number.isInteger(anchor)||!valid[anchor]))throw new RangeError('Choose a valid protected pixel.');
    const filled=values.slice(),depth=new Float64Array(n).fill(NaN);
    const heap=new Uint32Array(n);
    let length=0,changed=0,unreached=0,deepest=-1,sum=0;
    function push(i:number){
      let k=length++;
      while(k>0){
        const parent=(k-1)>>1;
        if(filled[heap[parent]!]!<=filled[i]!)break;
        heap[k]=heap[parent]!;
        k=parent;
      }
      heap[k]=i;
    }
    function pop(){
      const root=heap[0]!,last=heap[--length]!;
      let k=0;
      while(2*k+1<length){
        let child=2*k+1;
        if(child+1<length&&filled[heap[child+1]!]!<filled[heap[child]!]!)child++;
        if(filled[last]!<=filled[heap[child]!]!)break;
        heap[k]=heap[child]!;
        k=child;
      }
      heap[k]=last;
      return root;
    }
    // Valid outer edges and any protected endpoint keep their original heights.
    for(let i=0;i<n;i++){
      if(!valid[i])continue;
      if(!Number.isFinite(values[i]))throw new Error('Invalid elevation.');
      if(i===anchor||i<width||i>=n-width||i%width===0||i%width===width-1){
        depth[i]=0;push(i);
      }else unreached++;
    }
    while(length){
      const i=pop(),row=Math.floor(i/width),col=i%width;
      for(let r=Math.max(0,row-1);r<=Math.min(height-1,row+1);r++){
        for(let c=Math.max(0,col-1);c<=Math.min(width-1,col+1);c++){
          const j=r*width+c;
          if(!valid[j]||!Number.isNaN(depth[j]))continue;
          // First encounter from the lowest frontier gives the minimum spill level.
          filled[j]=Math.max(values[j]!,filled[i]!);
          const delta=filled[j]!-values[j]!;
          depth[j]=delta;unreached--;
          if(delta>0){
            changed++;sum+=delta;
            if(deepest<0||delta>depth[deepest]!)deepest=j;
          }
          push(j);
        }
      }
    }
    // An isolated valid component has no known spill level. Leave its heights intact.
    return {filled,depth,changed,unreached,deepest,anchor,maxDepth:deepest<0?0:depth[deepest]!,
      area:changed*size*size,volume:sum*size*size};
  }
  // Self-contained so the offline page can also run this function in a Blob worker.
  export function route(width:number,height:number,values:Float32Array|Int16Array|Uint16Array,valid:Uint8Array,
    resolveFlats=false){
    const n=width*height;
    if(!Number.isInteger(width)||!Number.isInteger(height)||width<1||height<1||
       width>1024||height>1024||values.length!==n||valid.length!==n)throw new RangeError('Invalid terrain dimensions.');
    const next=new Int32Array(n),counts=new Uint32Array(n);
    // The largest queued index is n - 1. Keep head and tail as numbers.
    const queue=n<=65536?new Uint16Array(n):new Uint32Array(n);
    // Low bits flag the outer edge (1) and a missing neighbor (2). During
    // accumulation the same byte also counts up to eight pending neighbors.
    // Only cells with zero pending neighbors leave the queue, so all returned
    // flags and every byte propagated downstream contain just the low bits.
    const incoming=4;
    const boundary=new Uint8Array(n);
    const steps=resolveFlats?new Int32Array(n).fill(-1):null;
    const away=resolveFlats?new Int32Array(n).fill(-1):null;
    const dy=[-1,-1,0,1,1,1,0,-1],dx=[0,1,1,1,0,-1,-1,-1];
    let cells=0,stops=0,tail=0,head=0,peak=-1;
    for(let i=0;i<n;i++){
      if(!valid[i]){next[i]=-2;continue}
      if(!Number.isFinite(values[i]))throw new Error('Invalid height in routing grid.');
      cells++;counts[i]=1;
      const col=i%width,row=(i-col)/width;
      let best=0,target=-1,level=false,higher=false;
      for(let k=0;k<8;k++){
        const r=row+dy[k]!,c=col+dx[k]!;
        if(r<0||r>=height||c<0||c>=width){boundary[i]! |= 1;continue}
        const j=r*width+c;
        if(!valid[j]){boundary[i]! |= 2;continue}
        const drop=values[i]!-values[j]!;
        if(drop===0){level=true;continue}
        if(drop<0){higher=true;continue}
        // Compare in double precision using the stored heights. First exact maximum wins.
        const score=drop*drop*(k%2?1:2);
        if(score>best){best=score;target=j}
      }
      next[i]=target;
      if(level&&steps&&away){
        steps[i]=target>=0?0:-2; // -2 remains only for closed flat cells.
        if(higher)away[i]=0;
      }
      if(target<0)stops++;
      else boundary[target]!+=incoming;
    }
    // Multi-source BFS within exact-height components. Reuse the accumulation queue.
    function distances(rank:Int32Array){
      let first=0,last=0;
      for(let i=0;i<n;i++)if(rank[i]===0)queue[last++]=i;
      while(first<last){
        const i=queue[first++]!,row=Math.floor(i/width),col=i%width;
        for(let k=0;k<8;k++){
          const r=row+dy[k]!,c=col+dx[k]!;
          if(r<0||r>=height||c<0||c>=width)continue;
          const j=r*width+c;
          if(!valid[j]||rank[j]!>=0||values[j]!==values[i])continue;
          rank[j]=rank[i]!+1;queue[last++]=j;
        }
      }
    }
    let resolved=0,closed=0,longest=-1;
    if(steps&&away){
      distances(steps);distances(away);
      for(let i=0;i<n;i++){
        if(steps[i]===-2)closed++;
        if(steps[i]!<=0)continue;
        const row=Math.floor(i/width),col=i%width;
        let target=-1;
        // Shortest hop count first, then farther from higher ground, then clockwise.
        for(let k=0;k<8;k++){
          const r=row+dy[k]!,c=col+dx[k]!;
          if(r<0||r>=height||c<0||c>=width)continue;
          const j=r*width+c;
          if(values[j]!==values[i]||steps[j]!==steps[i]!-1)continue;
          if(target<0||away[j]!>away[target]!)target=j;
        }
        if(target<0)throw new Error('Missing downhill path across flat.');
        next[i]=target;boundary[target]!+=incoming;stops--;resolved++;
        if(longest<0||steps[i]!>steps[longest]!)longest=i;
      }
    }
    for(let i=0;i<n;i++)if(valid[i]&&boundary[i]!<incoming)queue[tail++]=i;
    let total=0;
    while(head<tail){
      const i=queue[head++]!,j=next[i]!;
      if(peak<0||counts[i]!>counts[peak]!)peak=i;
      if(j<0){total+=counts[i]!;continue}
      counts[j]!+=counts[i]!;
      boundary[j]=(boundary[j]!-incoming)|boundary[i]!;
      if(boundary[j]!<incoming)queue[tail++]=j;
    }
    if(head!==cells||total!==cells)throw new Error('Incomplete flow accumulation.');
    return {next,counts,peak,stops,cells,boundary,steps,resolved,closed,longest,
      bytes:boundary.byteLength+(steps?.byteLength??0)+(away?.byteLength??0)+values.byteLength+valid.byteLength+
      next.byteLength+counts.byteLength+queue.byteLength};
  }
  type Heights=Float32Array|Int16Array|Uint16Array;
  // Clockwise from north. Reuse the buffers across cells in the worker.
  export function split(width:number,height:number,z:Heights,valid:Uint8Array,i:number,p:number|'dinf'|'d8',
    targets=new Int32Array(8),shares=new Float64Array(8)){
    if(p!=='d8'&&p!=='dinf'&&![1,2,4].includes(p))throw new RangeError('Choose power 1, 2 or 4.');
    const y=Math.floor(i/width),x=i%width;
    let best=-1,max=0,flags=0;
    shares.fill(0);targets.fill(-1);
    let angle:number|null=null,tied=false;
    if(valid[i])for(let k=0;k<8;k++){
      const r=y+(k===0||k===1||k===7?-1:k>=3&&k<=5?1:0);
      const c=x+(k>=1&&k<=3?1:k>=5?-1:0);
      if(r<0||r>=height||c<0||c>=width){flags|=1;continue}
      const j=r*width+c;
      if(!valid[j]){flags|=2;continue}
      const drop=z[i]!-z[j]!;
      if(drop<=0)continue;
      targets[k]=j;
      // Common cell size cancels. Compare squared slopes as in strict D8.
      const score=drop*drop*(k%2?1:2);
      shares[k]=score;
      if(score>max){best=k;max=score;tied=false}
      else if(score===max)tied=true;
    }
    if(best>=0&&p==='dinf'){
      // All facet boundaries have already competed as D8 edges. Only a
      // gradient strictly inside a 45-degree sector can improve that choice.
      let side=best,diagonal=-1,part=0;
      for(let k=0;k<8;k++){
        const a=k%2?(k+1)%8:k,b=k%2?k:k+1;
        const u=targets[a]!,v=targets[b]!;
        if(u<0||v<0)continue;
        const along=z[i]!-z[u]!,across=z[u]!-z[v]!;
        if(across<=0||across>=along)continue;
        const score=2*(along*along+across*across);
        if(score===max)tied=true;
        if(score<=max)continue;
        max=score;side=a;diagonal=b;tied=false;
        part=Math.atan2(across,along)/(Math.PI/4);
      }
      shares.fill(0);shares[side]=1-part;
      if(diagonal>=0)shares[diagonal]=part;
      const direction=side+((side+1)%8===diagonal?part:-part);
      angle=((10-direction)%8)*(Math.PI/4); // Counterclockwise from east.
    }else if(best>=0&&p==='d8'){
      shares.fill(0);shares[best]=1;
    }else if(best>=0&&typeof p==='number'){
      let sum=0;
      for(let k=0;k<8;k++){
        shares[k]=(shares[k]!/max)**(p/2);
        sum+=shares[k]!;
      }
      for(let k=0;k<8;k++)shares[k]!/=sum;
    }
    return {shares,targets,best,flags,angle,tied};
  }

  export function fractional(width:number,height:number,z:Heights,valid:Uint8Array,p:number|'dinf'|'d8',
    distribute:typeof split=split,target=-1){
    const n=width*height;
    if(![width,height].every(v=>Number.isInteger(v)&&v>0&&v<=1024)||z.length!==n||valid.length!==n)
      throw new RangeError('Invalid grid for fractional flow.');
    if(p!=='d8'&&p!=='dinf'&&![1,2,4].includes(p))throw new RangeError('Choose power 1, 2 or 4.');
    const counts=new Float64Array(n),strict=new Uint32Array(n),boundary=new Uint8Array(n);
    const queue=new Uint32Array(n),pending=new Uint8Array(n);
    const targets=new Int32Array(8),shares=new Float64Array(8);
    let head=0,tail=0,cells=0,stops=0,total=0;
    for(let i=0;i<n;i++)if(valid[i]){
      if(!Number.isFinite(z[i]))throw new Error('Invalid elevation.');
      cells++;counts[i]=strict[i]=1;
      const {flags}=distribute(width,height,z,valid,i,p,targets,shares);
      boundary[i]=flags;
      for(const j of targets)if(j>=0)pending[j]!++;
    }
    for(let i=0;i<n;i++)if(valid[i]&&!pending[i])queue[tail++]=i;
    // Keep all downhill targets in the queue, including zero-share edges.
    // Strict D8 and D-infinity may choose entirely different receivers.
    while(head<tail){
      const i=queue[head++]!;
      const {best}=distribute(width,height,z,valid,i,p,targets,shares);
      if(best<0){total+=counts[i]!;stops++;continue}
      strict[targets[best]!]!+=strict[i]!;
      for(let k=0;k<8;k++){
        const j=targets[k]!;
        if(j<0)continue;
        counts[j]!+=counts[i]!*shares[k]!;
        if(shares[k]!>0)boundary[j]!|=boundary[i]!;
        if(--pending[j]! === 0)queue[tail++]=j;
      }
    }
    if(head!==cells||Math.abs(total-cells)>1e-9*cells)throw new Error('Fractional mass check failed.');
    // Visit receivers before donors. The target absorbs its own unit even
    // when it has lower neighbors. Track reachability separately from rounding.
    let fraction:Float64Array|null=null,reachable=0;
    if(target!==-1){
      if(!Number.isInteger(target)||!valid[target])throw new RangeError('Choose a valid target.');
      fraction=new Float64Array(n);
      fraction[target]=1;
      pending[target]=1;
      let sum=0;
      for(let pos=tail-1;pos>=0;pos--){
        const i=queue[pos]!;
        if(i!==target){
          distribute(width,height,z,valid,i,p,targets,shares);
          for(let k=0;k<8;k++){
            const j=targets[k]!;
            if(j<0||!pending[j]||shares[k]===0)continue;
            pending[i]=1;
            fraction[i]!+=shares[k]!*fraction[j]!;
          }
        }
        if(pending[i])reachable++;
        sum+=fraction[i]!;
      }
      if(Math.abs(sum-counts[target]!)>1e-9*counts[target]!)throw new Error('Upstream share check failed.');
    }
    return {counts,strict,boundary,total,cells,stops,p,fraction,reachable};
  }

  export function sensitivity(width:number,height:number,z:Heights,valid:Uint8Array,target:number,
    run:typeof fractional=fractional,distribute:typeof split=split){
    if(!Number.isInteger(target)||!valid[target])throw new RangeError('Choose a valid target.');
    const totals:number[]=[],maps:Float64Array[]=[];
    const reaches:number[]=[],warnings:number[]=[],terminalTotals:number[]=[];
    let cells=0,stops=0;
    for(const p of [1,2,4,'d8','dinf'] as const){
      const f=run(width,height,z,valid,p,distribute,target);
      totals.push(f.counts[target]!);
      maps.push(f.fraction!);
      reaches.push(f.reachable);warnings.push(f.boundary[target]!);
      cells=f.cells;stops=f.stops;terminalTotals.push(f.total);
    }
    // Precompute a witness for the power sweep and for each MFD setting
    // compared with D8 and D-infinity. Keep all maps on one spatial extent.
    const examples=[target,target,target,target],ranges=[0,0,0,0];
    let left=target%width,right=left,top=Math.floor(target/width),bottom=top;
    for(let i=0;i<z.length;i++){
      const a=maps[0]![i]!,b=maps[1]![i]!,c=maps[2]![i]!,d=maps[3]![i]!,e=maps[4]![i]!;
      if(!(a||b||c||d||e))continue;
      const x=i%width,y=Math.floor(i/width);
      left=Math.min(left,x);right=Math.max(right,x);top=Math.min(top,y);bottom=Math.max(bottom,y);
      for(let k=0;k<4;k++){
        const m=k?maps[k-1]![i]!:a;
        const spread=k?Math.max(m,d,e)-Math.min(m,d,e):Math.max(a,b,c)-Math.min(a,b,c);
        if(spread>ranges[k]!){ranges[k]=spread;examples[k]=i}
      }
    }
    const x=Math.max(0,left-2),y=Math.max(0,top-2);
    return {target,totals,reaches,warnings,examples,cells,stops,terminalTotals,x,y,w:Math.min(width,right+3)-x,h:Math.min(height,bottom+3)-y,
      one:maps[0]!,two:maps[1]!,four:maps[2]!,d8:maps[3]!,dinf:maps[4]!};
  }
  // For strictly descending flow, a path may hit both points in only one
  // order. Sum the path mass visiting either point, counting each path once.
  export function gaugeBalance(a:ReturnType<typeof sensitivity>,b:ReturnType<typeof sensitivity>,model:number){
    if(a.target===b.target)throw new RangeError('Select two different pixels.');
    if(!Number.isInteger(model)||model<0||model>4||a.cells!==b.cells||a.one.length!==b.one.length)
      throw new RangeError('Use the same grid and model for both pixels.');
    const map=(f:typeof a)=>[f.one,f.two,f.four,f.d8,f.dinf][model]!;
    const ab=map(b)[a.target]!,ba=map(a)[b.target]!;
    if(ab>0&&ba>0)throw new Error('Two-way flow violates strict descent.');
    const first=a.totals[model]!,second=b.totals[model]!;
    const shared=first*ab+second*ba;
    const combined=first+second-shared;
    if(!Number.isFinite(combined)||shared<0||shared>Math.min(first,second)+1e-9*a.cells||
       combined>a.cells*(1+1e-9))throw new Error('Inconsistent two-point balance.');
    return {first,second,ab,ba,shared,combined,warning:a.warnings[model]!|b.warnings[model]!};
  }
  // A one-unit pulse on a known surface. Ten moves of any length stay
  // inside the grid and cannot reach the radial surfaces' center.
  export function directionTrial(shape:'plane'|'cone'|'bowl',degrees:number,steps:number,p:number){
    if(!['plane','cone','bowl'].includes(shape)||!Number.isFinite(degrees)||degrees<0||degrees>90||
       !Number.isInteger(steps)||steps<1||steps>10||![1,2,4].includes(p))
      throw new RangeError('Invalid direction experiment.');
    const width=23,center=11,n=width*width,start=center*width+center;
    const theta=degrees*Math.PI/180;
    const east=degrees===90?0:Math.cos(theta),north=degrees===45?east:Math.sin(theta);
    const z=new Float32Array(n),valid=new Uint8Array(n).fill(1);
    const sign=shape==='cone'?-1:1;
    for(let i=0;i<n;i++){
      const x=i%width-center,y=center-Math.floor(i/width);
      z[i]=shape==='plane'?-(x*east+y*north):
        sign*Math.hypot(x-sign*18*east,y-sign*18*north);
    }
    function transport(method:number|'d8'|'dinf'){
      let mass=new Float64Array(n),next=new Float64Array(n);
      const path=[{x:0,y:0}],targets=new Int32Array(8),shares=new Float64Array(8);
      mass[start]=1;
      for(let move=0;move<steps;move++){
        next.fill(0);
        for(let i=0;i<n;i++)if(mass[i]){
          const {best}=split(width,width,z,valid,i,method,targets,shares);
          if(best<0)throw new Error('Unexpected stop in direction experiment.');
          for(let k=0;k<8;k++)if(shares[k]!>0)next[targets[k]!]!+=mass[i]!*shares[k]!;
        }
        [mass,next]=[next,mass];
        let x=0,y=0,total=0;
        for(let i=0;i<n;i++)if(mass[i]){
          x+=mass[i]!*(i%width-center);y+=mass[i]!*(center-Math.floor(i/width));total+=mass[i]!;
        }
        if(Math.abs(total-1)>1e-10)throw new Error('Direction experiment lost mass.');
        path.push({x,y});
      }
      const {x,y}=path[steps]!;
      const offset=y*east-x*north;
      let variance=0;
      for(let i=0;i<n;i++)if(mass[i]){
        const cross=(center-Math.floor(i/width))*east-(i%width-center)*north;
        variance+=mass[i]!*(cross-offset)**2;
      }
      return {path,mass,offset,spread:Math.sqrt(variance),angle:Math.atan2(y,x)*180/Math.PI};
    }
    return {width,center,east,north,runs:[transport('d8'),transport('dinf'),transport(p)]};
  }
  interface Header {
    width:number; height:number; bands:number; orientation:number; compression:number;
    bits:number; format:number; photo:number; rotated:boolean; extra:boolean;
    keys:Record<string,number>; tie?:ArrayLike<number>; scale?:ArrayLike<number>;
    unit?:string; scaled:boolean; noData?:string;
  }
  export function validate(h:Header){
    const {width,height,keys,tie,scale}=h;
    if(![width,height].every(n=>Number.isInteger(n)&&n>=1&&n<=1024))
      throw new Error('Use a grid up to 1024 × 1024 pixels.');
    if(h.extra||h.bands!==1||h.photo!==1||h.compression!==1||
       !(h.bits===16&&[1,2].includes(h.format)||h.bits===32&&h.format===3))
      throw new Error('Use one uncompressed grayscale Int16, UInt16 or Float32 image without masks or overviews.');
    const epsg=keys.ProjectedCSTypeGeoKey??0;
    if(keys.GTModelTypeGeoKey!==1||!Number.isInteger(epsg)||
       !(epsg>=32601&&epsg<=32660||epsg>=32701&&epsg<=32760)||
       (keys.ProjLinearUnitsGeoKey??9001)!==9001)
      throw new Error('Use a WGS 84 UTM grid in metres. Geographic degrees and other projections are unsupported.');
    if(keys.GTRasterTypeGeoKey!==1||h.orientation!==1||h.rotated||!tie||tie.length!==6||
       !scale||scale.length!==3||!Array.from(tie).every(Number.isFinite)||
       !Array.from(scale).every(Number.isFinite)||scale[0]!<=0||scale[0]!==scale[1])
      throw new Error('Use north-up, square PixelIsArea cells with one tie point and no rotation.');
    const vertical=keys.VerticalUnitsGeoKey;
    if((vertical!==undefined&&vertical!==9001)||(h.unit!==undefined&&!/^(m|metres?|meters?)$/i.test(h.unit.trim()))||
       (vertical===undefined&&!h.unit)||h.scaled||scale[2]!==0||tie[2]!==0||tie[5]!==0)
      throw new Error('Elevations must explicitly use metres with no scale or offset. Check the band unit or vertical GeoKey.');
    const size=scale[0]!,west=tie[3]!-tie[0]!*size,north=tie[4]!+tie[1]!*size;
    const east=west+width*size,south=north-height*size;
    if(![west,north,east,south].every(Number.isFinite)||east<=west||south>=north)
      throw new Error('Invalid projected bounds.');
    const token=h.noData?.replace(/\0+$/,'').trim();
    let noData:number|null=null;
    if(token!==undefined){
      if(!/^(?:nan|[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?)$/i.test(token))throw new Error('Invalid NoData value.');
      noData=h.format===3?Math.fround(Number(token)):Number(token);
      if(h.format!==3&&!Number.isInteger(noData)||Math.abs(noData)===Infinity)throw new Error('Invalid NoData value.');
    }
    return {width,height,epsg,size,west,north,east,south,noData};
  }
  type Grid=ReturnType<typeof validate>;
  export function center(g:Grid,row:number,col:number){
    if(!Number.isInteger(row)||!Number.isInteger(col)||row<0||col<0||row>=g.height||col>=g.width)
      throw new RangeError('Cell outside this grid.');
    return {x:g.west+(col+0.5)*g.size,y:g.north-(row+0.5)*g.size};
  }
  export function locate(g:Grid,x:number,y:number){
    if(!(x>=g.west&&x<g.east&&y<=g.north&&y>g.south))throw new RangeError('Point outside this grid.');
    return {row:Math.floor((g.north-y)/g.size),col:Math.floor((x-g.west)/g.size)};
  }
  export function inspect(grid:Grid,values:Float32Array|Int16Array|Uint16Array){
    if(values.length!==grid.width*grid.height)throw new Error('Incomplete elevation grid.');
    const valid=new Uint8Array(values.length);
    let min=Infinity,max=-Infinity,count=0,peak=0;
    values.forEach((z,i)=>{
      if(z===grid.noData||Number.isNaN(z)&&Number.isNaN(grid.noData))return;
      if(!Number.isFinite(z))throw new Error('Non-finite elevation without a matching NoData tag.');
      valid[i]=1;count++;min=Math.min(z,min);
      if(z>max){max=z;peak=i}
    });
    if(!count)throw new Error('This grid contains only NoData.');
    return {...grid,values,valid,min,max,count,peak};
  }
}
