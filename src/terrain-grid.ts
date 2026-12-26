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
    const pending=new Uint8Array(n),queue=new Uint32Array(n);
    // Bit 1 marks the outer edge, bit 2 a missing neighbor. Propagate both downstream.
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
      else pending[target]!++;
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
        next[i]=target;pending[target]!++;stops--;resolved++;
        if(longest<0||steps[i]!>steps[longest]!)longest=i;
      }
    }
    for(let i=0;i<n;i++)if(valid[i]&&!pending[i])queue[tail++]=i;
    let total=0;
    while(head<tail){
      const i=queue[head++]!,j=next[i]!;
      if(peak<0||counts[i]!>counts[peak]!)peak=i;
      if(j<0){total+=counts[i]!;continue}
      counts[j]!+=counts[i]!;
      boundary[j]! |= boundary[i]!;
      if(--pending[j]! === 0)queue[tail++]=j;
    }
    if(head!==cells||total!==cells)throw new Error('Incomplete flow accumulation.');
    return {next,counts,peak,stops,cells,boundary,steps,resolved,closed,longest,
      bytes:boundary.byteLength+(steps?.byteLength??0)+(away?.byteLength??0)+values.byteLength+valid.byteLength+
      next.byteLength+counts.byteLength+pending.byteLength+queue.byteLength};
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
