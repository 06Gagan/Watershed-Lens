const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const {cases} = require('../fixtures/a02.json');
const context = {};
vm.runInNewContext(fs.readFileSync(require.resolve('../assets/d8.js'), 'utf8'), context);
const {route, accumulate, watershed} = context.D8;

const {priorityFlood}=context.TerrainGrid;
test('Priority-Flood uses the lowest spill and leaves edges, originals and protected sinks intact',()=>{
  const z=new Int16Array([9,9,9,9,9, 9,2,3,7,5, 9,8,4,5,9, 9,9,9,9,9]);
  const mask=new Uint8Array(z.length).fill(1);
  const original=z.slice(),f=priorityFlood(5,4,z,mask,10);
  assert.deepEqual(z,original);
  assert.deepEqual([...f.filled],[9,9,9,9,9, 9,5,5,7,5, 9,8,5,5,9, 9,9,9,9,9]);
  assert.deepEqual([f.changed,f.area,f.volume,f.maxDepth],[3,300,600,3]);
  assert.equal(priorityFlood(5,4,f.filled,mask,10).changed,0);
  assert.equal(priorityFlood(5,4,z,mask,10,6).changed,0);
});

test('NoData is a barrier and isolated pixels have unknown fill depth',()=>{
  const z=new Float32Array(25).fill(7),mask=new Uint8Array(25).fill(1);
  z[12]=-1.25;mask[11]=0;z[11]=-9999;
  const f=priorityFlood(5,5,z,mask,2);
  assert.equal(f.depth[12],8.25);
  assert.ok(Number.isNaN(f.depth[11]));
  assert.equal(f.filled[11],-9999);
  assert.throws(()=>priorityFlood(5,5,z,mask,2,11),/valid protected/);
  mask.fill(0);mask[12]=1;
  const isolated=priorityFlood(5,5,z,mask,2);
  assert.equal(isolated.unreached,1);
  assert.ok(Number.isNaN(isolated.depth[12]));
  assert.equal(isolated.filled[12],-1.25);
  assert.equal(priorityFlood(5,5,z,mask,2,12).depth[12],0);
});

test('small terrains match independent minimum spill paths by repeated relaxation',()=>{
  for(let seed=1;seed<=40;seed++){
    const w=6,h=5,mask=new Uint8Array(w*h).fill(1);
    const z=Float32Array.from(mask,(_,i)=>((i*i+seed*17*i+seed)%37-19)/4);
    const edge=i=>i<w||i>=w*(h-1)||i%w===0||i%w===w-1;
    const spill=Array.from(z,(v,i)=>edge(i)?v:Infinity);
    for(let pass=0;pass<z.length;pass++){
      for(let i=0;i<z.length;i++)if(!edge(i)){
        const low=Math.min(...[-7,-6,-5,-1,1,5,6,7].map(d=>spill[i+d]));
        spill[i]=Math.max(z[i],low);
      }
    }
    const f=priorityFlood(w,h,z,mask,2);
    assert.deepEqual([...f.filled],spill);
    assert.ok(f.depth.every(d=>d>=0));
    assert.equal(priorityFlood(w,h,f.filled,mask,2).volume,0);
  }
});

test('typed D8 matches the teaching engine on every integer reference terrain',()=>{
  for(const {heights} of cases){
    const expected=route(heights),flow=accumulate(expected),n=expected.length;
    const r=context.TerrainGrid.route(heights[0].length,heights.length,new Int16Array(heights.flat()),new Uint8Array(n).fill(1));
    assert.deepEqual([...r.next],Array.from(expected,c=>c.receiver?.index??-1));
    assert.deepEqual([...r.counts],[...flow.counts]);
    assert.equal(r.bytes,n*17);
  }
});

test('raw Float32 slopes, holes and shallows preserve strict descent and terminal mass',()=>{
  const run=context.TerrainGrid.route;
  const data=new Float32Array([0.5,0.25,0.20,0.01,-9999,-1]);
  const valid=new Uint8Array([1,1,1,1,0,1]);
  const r=run(3,2,data,valid);
  assert.deepEqual([...r.next],[3,5,5,-1,-2,-1]);
  assert.deepEqual([...r.counts],[1,1,1,2,0,3]);
  assert.equal(r.stops,2);
  assert.equal(r.peak,5);
  assert.equal(r.bytes,19*data.length);
  assert.equal(run(2,1,new Float32Array([1.000001,1]),valid.slice(0,2)).next[0],1);
  assert.throws(()=>run(2,3,data,valid.slice(1)),/dimensions/);
});

test('flat routing follows exit ranks, respects divides and leaves closed flats alone',()=>{
  const run=(z,w=z.length,mask=z.map(()=>1))=>context.TerrainGrid.route(w,z.length/w,
    new Float32Array(z),new Uint8Array(mask),true);
  const r=run([5,5,5,5,4]);
  assert.deepEqual([...r.steps],[3,2,1,0,-1]);
  assert.deepEqual([...r.next],[1,2,3,4,-1]);
  assert.deepEqual([...r.counts],[1,2,3,4,5]);
  assert.equal(r.bytes,27*5);
  assert.deepEqual([...run([1,5,5,5,1]).next],[-1,0,3,4,-1]);
  const z=Array(25).fill(5).fill(4,20);
  assert.equal(run(z,5).next[7],13); // Southeast first in clockwise order.
  z[4]=9;
  assert.equal(run(z,5).next[7],11); // Southwest is farther from the high bank.
  const closed=run(Array(9).fill(5),3);
  assert.equal(closed.closed,9);
  assert.equal(closed.stops,9);
  assert.deepEqual([...run([5,5,5,5,4],5,[1,1,0,1,1]).next],[-1,-1,-2,4,-1]);
});

test('flat arcs decrease rank and forward traces reproduce areas and upstream warnings',()=>{
  let seed=42;
  const random=()=>seed=(Math.imul(seed,1664525)+1013904223)>>>0;
  for(let trial=0;trial<50;trial++){
    const z=Float32Array.from({length:81},()=>random()%4);
    const valid=Uint8Array.from(z,()=>Number(random()%13!==0));
    const r=context.TerrainGrid.route(9,9,z,valid,true);
    const counts=new Uint32Array(81),flags=new Uint8Array(81);
    for(let i=0;i<81;i++)if(valid[i]){
      const x=i%9,y=Math.floor(i/9);
      let flag=x===0||x===8||y===0||y===8?1:0;
      if(valid.some((v,k)=>!v&&Math.abs(k%9-x)<=1&&Math.abs(Math.floor(k/9)-y)<=1))flag|=2;
      let hops=0;
      for(let j=i;j>=0;j=r.next[j]){
        assert.ok(valid[j]&&++hops<=81);
        counts[j]++;flags[j]|=flag;
        const k=r.next[j];
        if(k>=0)assert.ok(z[k]<z[j]||(z[k]===z[j]&&r.steps[j]>0&&r.steps[k]===r.steps[j]-1));
      }
    }
    assert.deepEqual([...r.counts],[...counts]);
    assert.deepEqual([...r.boundary],[...flags]);
  }
});

test('split flow accounts for diagonal distance, power, masks, ties and closed stops',()=>{
  const {split,fractional}=context.TerrainGrid;
  const z=new Float32Array([5,5,5, 5,5,3, 5,5,3]),v=new Uint8Array(9).fill(1);
  const a=split(3,3,z,v,4,1),b=split(3,3,z,v,4,2);
  assert.equal(a.best,2);
  assert.ok(Math.abs(a.shares[2]-1/(1+1/Math.SQRT2))<1e-12);
  assert.equal(b.shares[2],2/3);
  assert.equal(b.shares[3],1/3);
  v[5]=0;
  assert.equal(split(3,3,z,v,4,4).shares[3],1);
  assert.equal(fractional(3,3,z,v,4).counts[5],0);
  const t=fractional(3,1,new Int16Array([1,2,1]),v.slice(0,3),1);
  assert.deepEqual([...t.counts],[1.5,1,1.5]);
  assert.deepEqual([...t.strict],[1,1,2]);
  assert.equal(t.total,3);
  assert.throws(()=>fractional(3,3,z,v,0),/power/);
  const flat=fractional(3,3,z.fill(5),v,2);
  assert.equal(flat.stops,8);
  assert.equal(flat.total,8);
});

test('fractional queue matches independent forward paths and strict D8 on rotated planes, cone and bowl',()=>{
  const n=5,mask=new Uint8Array(n*n).fill(1);
  for(const surface of [(x,y)=>x+2*y,(x,y)=>2*x-y,Math.hypot,(x,y)=>-Math.hypot(x,y)]){
    const z=Float32Array.from(mask,(_,i)=>surface(i%n-2,Math.floor(i/n)-2));
    const d8=context.TerrainGrid.route(n,n,z,mask);
    for(const p of [1,2,4]){
      const f=context.TerrainGrid.fractional(n,n,z,mask,p);
      const expected=new Float64Array(n*n);
      function walk(i,amount){
        expected[i]+=amount;
        const edges=[];
        let total=0;
        for(let j=0;j<z.length;j++){
          const distance=Math.hypot(i%n-j%n,Math.floor(i/n)-Math.floor(j/n));
          if(distance>1.5||z[j]>=z[i])continue;
          const weight=((z[i]-z[j])/distance)**p;
          edges.push([j,weight]);total+=weight;
        }
        for(const [j,w] of edges)walk(j,amount*w/total);
      }
      z.forEach((_,i)=>walk(i,1));
      expected.forEach((x,i)=>assert.ok(Math.abs(f.counts[i]-x)<1e-10));
      assert.deepEqual([...f.strict],[...d8.counts]);
      assert.ok(Math.abs(f.total-n*n)<1e-10);
    }
  }
});

test('sensitivity holds the target fixed and distinguishes changing shares from reachability',()=>{
  const run=context.TerrainGrid.sensitivity;
  const result=run(3,1,new Float32Array([0,3,2]),new Uint8Array([1,1,1]),0);
  assert.deepEqual([...result.one],[1,.75,0]);
  assert.ok(Math.abs(result.two[1]-.9)<1e-12);
  assert.ok(Math.abs(result.four[1]-81/82)<1e-12);
  assert.equal(result.reaches[0],2);
  assert.equal(result.examples[0],1);
  const hole=new Uint8Array([1,0,1]);
  const z=new Float32Array([3,2,1]);
  assert.throws(()=>run(3,1,z,hole,1),/valid target/);
  const isolated=run(3,1,z,hole,2);
  assert.deepEqual([...isolated.totals],[1,1,1,1,1]);
  assert.ok(isolated.warnings.every(flag=>flag===3));
  assert.ok(isolated.reaches.every(n=>n===1));
});

test('reverse fractions match independent forward paths through splits, joins and nested targets',()=>{
  const z=[9,8,7,6,5,4,3,2,1];
  const trace=(i,t,p)=>{
    if(i===t)return 1;
    let sum=0,hit=0;
    for(let j=i+1;j<9;j++){
      const d=Math.hypot(j%3-i%3,Math.floor(j/3)-Math.floor(i/3));
      if(d>1.5)continue;
      const w=((z[i]-z[j])/d)**p;
      hit+=w*trace(j,t,p);sum+=w;
    }
    return sum?hit/sum:0;
  };
  for(let t=0;t<9;t++){
    const f=context.TerrainGrid.sensitivity(3,3,new Float32Array(z),new Uint8Array(9).fill(1),t);
    [f.one,f.two,f.four].forEach((map,k)=>{
      const expected=z.map((_,i)=>trace(i,t,[1,2,4][k]));
      assert.equal(f.reaches[k],expected.filter(x=>x>0).length);
      assert.ok(Math.abs(f.totals[k]-expected.reduce((a,b)=>a+b,0))<1e-12);
      map.forEach((x,i)=>assert.ok(Math.abs(x-expected[i])<1e-12));
    });
  }
});

test('method comparison traces a rotated plane to an intermediate target with a split and rejoin',()=>{
  const z=Float32Array.from({length:25},(_,i)=>20-2*(i%5)+Math.floor(i/5));
  const v=new Uint8Array(25).fill(1),t=8;
  const f=context.TerrainGrid.sensitivity(5,5,z,v,t);
  // Eastward drop 2, northward drop 1. Two paths from (2,1) reach (1,3).
  const ne=Math.atan(0.5)/(Math.PI/4);
  assert.ok(Math.abs(f.dinf[11]-2*ne*(1-ne))<1e-12);
  assert.equal(f.d8[11],0);
  const d8=context.TerrainGrid.route(5,5,z,v);
  for(let i=0;i<25;i++){
    let j=i;
    while(j>=0&&j!==t)j=d8.next[j];
    assert.equal(f.d8[i],Number(j===t));
  }
  assert.equal(f.totals[3],d8.counts[t]);
  assert.equal(f.reaches[3],d8.counts[t]);
  assert.equal(f.reaches[4],f.dinf.filter(x=>x>0).length);
  for(const map of [f.d8,f.dinf,f.one,f.two,f.four]){
    assert.equal(map[t],1);
    assert.ok(map.every(x=>x>=0&&x<=1+1e-12));
  }
});

test('D-infinity recovers plane directions and angular shares in all eight sectors',()=>{
  const mask=new Uint8Array(9).fill(1);
  for(let k=0;k<8;k++)for(const t of [0,.25,.5,.75]){
    const angle=(k+t)*Math.PI/4;
    const z=Float32Array.from(mask,(_,i)=>(1-i%3)*Math.cos(angle)+(Math.floor(i/3)-1)*Math.sin(angle));
    const f=context.TerrainGrid.split(3,3,z,mask,4,'dinf');
    assert.ok(Math.abs(f.angle-angle)<1e-6);
    assert.ok(Math.abs(f.shares[(10-k)%8]-(1-t))<1e-6);
    assert.ok(Math.abs(f.shares[(9-k)%8]-t)<1e-6);
    assert.equal(f.shares.filter(x=>x>0).length,t?2:1);
  }
});

test('D-infinity handles ties, stops, edges and missing corners without inventing a receiver',()=>{
  const v=new Uint8Array(9).fill(1),z=new Float32Array(9).fill(10);
  const split=()=>context.TerrainGrid.split(3,3,z,v,4,'dinf');
  assert.equal(split().angle,null);
  z[1]=z[5]=8;
  assert.equal(split().tied,true);
  assert.equal(split().angle,Math.PI/2);
  z[2]=7;
  assert.equal(split().tied,true);
  v[2]=0;
  assert.equal(split().shares[2],0);
  assert.equal(split().shares[0],1);
  assert.equal(split().flags,2);
  assert.equal(context.TerrainGrid.split(2,1,new Int16Array([3,2]),v,0,'dinf').angle,0);
});

test('D-infinity conserves contributions when the D8 winner is outside the steepest facet',()=>{
  const v=new Uint8Array(9).fill(1),z=new Float32Array([12,5,12,12,10,6,12,12,2.5]);
  // Southeast alone would win here. Raise it to leave north as D8 and tilt east-southeast.
  z[8]=3;
  const f=context.TerrainGrid.split(3,3,z,v,4,'dinf');
  assert.equal(f.best,0);
  assert.equal(f.tied,true);
  z[1]=5.03;
  const g=context.TerrainGrid.split(3,3,z,v,4,'dinf');
  assert.equal(g.best,0);
  assert.equal(g.shares[0],0);
  assert.ok(g.shares[2]>0&&g.shares[3]>0);
  const d8=context.TerrainGrid.route(3,3,z,v);
  for(let i=0;i<9;i++){
    const r=context.TerrainGrid.fractional(3,3,z,v,'dinf',context.TerrainGrid.split,i);
    assert.deepEqual([...r.strict],[...d8.counts]);
    assert.ok(Math.abs(r.total-9)<1e-12);
    assert.equal(r.fraction[i],1);
    assert.ok(Math.abs(r.fraction.reduce((a,b)=>a+b,0)-r.counts[i])<1e-12);
  }
});

test('two gauges count nested contributions once in either order and keep separate branches',()=>{
  const {sensitivity,gaugeBalance}=context.TerrainGrid;
  const valid=new Uint8Array([1,1,1]);
  const grid=z=>i=>sensitivity(3,1,new Float32Array(z),valid,i);
  const chain=grid([3,2,1]),fork=grid([1,2,1]);
  const a=chain(1),b=chain(2),left=fork(0),right=fork(2);
  assert.throws(()=>gaugeBalance(a,a,0),/different/);
  for(let k=0;k<5;k++){
    const ab=gaugeBalance(a,b,k),ba=gaugeBalance(b,a,k);
    assert.equal(ab.ab,1);
    assert.equal(ba.ba,1);
    assert.equal(ab.shared,2);
    assert.equal(ab.combined,3);
    assert.equal(ba.combined,ab.combined);
    const apart=gaugeBalance(left,right,k);
    assert.equal(apart.shared,0);
    assert.equal(apart.combined,3);
    assert.equal(apart.warning,1);
    assert.equal(left.terminalTotals[k],3);
  }
});

test('two-point area matches a forward trace absorbed at the first selected pixel',()=>{
  const {sensitivity,gaugeBalance,split}=context.TerrainGrid;
  const z=new Float32Array([11,9,8,7,6,5,4,2,0]),v=new Uint8Array(9).fill(1);
  const maps=Array.from(z,(_,i)=>sensitivity(3,3,z,v,i));
  for(const [k,p] of [1,2,4,'d8','dinf'].entries()){
    const edges=Array.from(z,(_,i)=>split(3,3,z,v,i,p));
    for(let a=0;a<8;a++)for(let b=a+1;b<9;b++){
      // This fixture is already ordered from highest to lowest.
      const mass=new Float64Array(9).fill(1);
      for(let i=0;i<9;i++){
        if(i===a||i===b)continue;
        edges[i].shares.forEach((w,d)=>{if(w)mass[edges[i].targets[d]]+=mass[i]*w});
      }
      const result=gaugeBalance(maps[a],maps[b],k);
      assert.ok(Math.abs(result.combined-mass[a]-mass[b])<1e-10);
    }
  }
});

test('direction experiment separates angular drift from spreading on a plane',()=>{
  const trial=context.TerrainGrid.directionTrial;
  const [d8,inf,mfd]=trial('plane',20,10,1).runs;
  const rad=20*Math.PI/180,share=20/45;
  assert.equal(d8.angle,0);
  assert.equal(d8.spread,0);
  assert.ok(Math.abs(d8.offset+10*Math.sin(rad))<1e-10);
  // Ten east or northeast moves yield a binomial northward displacement.
  assert.ok(Math.abs(inf.angle-Math.atan(share)*180/Math.PI)<1e-4);
  assert.ok(Math.abs(inf.spread-Math.cos(rad)*Math.sqrt(10*share*(1-share)))<1e-5);
  assert.ok(Math.abs(mfd.angle-20)<1e-4&&mfd.spread>inf.spread);
  assert.equal(trial('plane',22,10,1).runs[0].angle,0);
  assert.equal(trial('plane',23,10,1).runs[0].angle,45);
  assert.throws(()=>trial('plane',20,11,1),/Invalid/);
});

test('rotating across the diagonal mirrors all pulse distributions and preserves mass',()=>{
  const trial=context.TerrainGrid.directionTrial;
  for(const shape of ['plane','cone','bowl'])for(const p of [1,2,4]){
    const a=trial(shape,20,10,p),b=trial(shape,70,10,p);
    a.runs.forEach((r,k)=>{
      assert.ok(Math.abs(r.mass.reduce((s,v)=>s+v,0)-1)<1e-10);
      assert.ok(Math.abs(r.offset+b.runs[k].offset)<1e-8);
      assert.ok(Math.abs(r.spread-b.runs[k].spread)<1e-8);
      r.mass.forEach((m,i)=>{
        const j=(a.width-1-i%a.width)*a.width+a.width-1-Math.floor(i/a.width);
        assert.ok(Math.abs(m-b.runs[k].mass[j])<1e-8);
      });
    });
  }
  const spread=shape=>trial(shape,20,10,1).runs[2].spread;
  assert.ok(spread('cone')>spread('plane')&&spread('plane')>spread('bowl'));
});

const rasterHeader={width:256,height:256,bands:1,orientation:1,compression:1,bits:32,format:3,photo:1,
  rotated:false,extra:false,unit:'m',scaled:false,noData:'-9999\0',
  keys:{GTModelTypeGeoKey:1,GTRasterTypeGeoKey:1,ProjectedCSTypeGeoKey:32610,ProjLinearUnitsGeoKey:9001},
  tie:[0,0,0,562400,4764780,0],scale:[80,80,0]};
test('pixel centers match GDAL and round-trip with half-open outer edges',()=>{
  const {validate,center,locate}=context.TerrainGrid;
  const g=validate(rasterHeader);
  assert.deepEqual({...center(g,0,0)},{x:562440,y:4764740});
  assert.deepEqual({...center(g,255,255)},{x:582840,y:4744340});
  assert.deepEqual({...locate(g,g.west,g.north)},{row:0,col:0});
  assert.throws(()=>locate(g,g.east,g.north),/outside/);
  assert.throws(()=>locate(g,g.west,g.south),/outside/);
  for(let i=0;i<65536;i++){
    const {x,y}=center(g,i>>8,i%256),p=locate(g,x,y);
    assert.equal(p.row*256+p.col,i);
  }
  assert.equal(validate({...rasterHeader,tie:[1,1,0,562480,4764700,0]}).north,g.north);
});
test('NoData is separate from zero, negative elevations and valid minima',()=>{
  const {validate,inspect}=context.TerrainGrid;
  const g=validate({...rasterHeader,width:3,height:1});
  const result=inspect(g,new Float32Array([0,-9999,-20]));
  assert.deepEqual([...result.valid],[1,0,1]);
  assert.deepEqual([result.min,result.max,result.count],[-20,0,2]);
  assert.throws(()=>inspect(g,new Float32Array(3).fill(-9999)),/only NoData/);
  assert.throws(()=>inspect(g,new Float32Array([NaN,0,1])),/Non-finite/);
  assert.equal(inspect({...g,noData:NaN},new Float32Array([NaN,0,1])).count,2);
});
test('unsupported raster geometries, units and encodings are rejected',()=>{
  for(const patch of [{width:1025},{bands:2},{compression:8},{extra:true},{unit:'ft'},{unit:undefined},
    {rotated:true},{scaled:true},{orientation:4},{scale:[80,40,0]},{scale:[80,-80,0]},{noData:'invalid'}])
    assert.throws(()=>context.TerrainGrid.validate({...rasterHeader,...patch}));
  for(const key of [{GTModelTypeGeoKey:2},{ProjectedCSTypeGeoKey:4326},{ProjLinearUnitsGeoKey:9002},
    {VerticalUnitsGeoKey:9002},{GTRasterTypeGeoKey:2}])
    assert.throws(()=>context.TerrainGrid.validate({...rasterHeader,keys:{...rasterHeader.keys,...key}}));
});

test('teaching keys and response validation stay tied to fixed seeds',()=>{
  const {seeds,key,read}=context.Teaching;
  assert.deepEqual(JSON.parse(JSON.stringify(seeds.map(key))),[
    {answer:'cannot',paths:[[3,8,13]]},
    {answer:'might',paths:[[5,6,7,13,18,23],[5,6,11,16,21]]},
    {answer:'must',paths:[[1,5,7],[1,3,7]]}
  ]);
  const record={format:'watershed-teaching-1',id:'WL2',choice:'cannot',reason:'Only followed east',hint:true,practice:false};
  assert.deepEqual({...read({...record,correct:true})},record);
  for(const patch of [{format:'old'},{id:'WL9'},{choice:'yes'},{reason:'  '},{reason:'x'.repeat(601)},{hint:'false'},{practice:null}]){
    assert.throws(()=>read({...record,...patch}),/Invalid/);
  }
});

test('independent elevation trials reproduce terminal transitions and outlet changes',()=>{
  const {sensitivity,examples}=context.TerrainLab;
  for(const {heights,id} of examples)for(const step of [1,2]){
    const original=JSON.stringify(heights),base=route(heights),width=heights[0].length;
    const sweep=sensitivity(heights,id==='twin-valleys'?21:0,step);
    assert.equal(sweep.trials.length,2*base.length);
    const affected=Array(base.length).fill(0);
    for(const [k,t] of sweep.trials.entries()){
      const grid=heights.map(row=>[...row]),i=Math.floor(k/2);
      grid[Math.floor(i/width)][i%width]+=k%2?step:-step;
      const edited=route(grid);
      const matrix={},changed=[];
      for(let j=0;j<base.length;j++){
        const a=context.D8.trace(base,j).at(-1),b=context.D8.trace(edited,j).at(-1);
        if(a!==b){changed.push(j);affected[j]++}
        matrix[a]??={};
        matrix[a][b]=(matrix[a][b]??0)+1;
      }
      assert.deepEqual([...t.changes.destinations],changed);
      assert.equal(t.success,changed.length>=4);
      assert.deepEqual(Object.fromEntries([...t.transitions].map(([a,row])=>[a,Object.fromEntries(row)])),matrix);
    }
    assert.deepEqual([...sweep.affected],affected);
    assert.equal(JSON.stringify(heights),original);
    if(id==='twin-valleys'&&step===1){
      assert.deepEqual([sweep.baseline,sweep.flips,sweep.switches,sweep.arrowOnly],[23,6,16,4]);
      assert.equal(sweep.trials[26].transitions.get(23).get(13),9);
      assert.equal(sweep.trials[26].proposal,21);
    }
  }
  assert.throws(()=>sensitivity(context.LensCase.heights,21,0),/step/);
});

test('all steepest paths agree with reverse classification and both witnesses',()=>{
  const twin=context.LensCase.heights.map(row=>[...row]);
  twin[1][2]=3;
  const terrains=[twin,[[9,3,9],[2,9,2],[9,1,9]],[[1,1],[1,1]],...cases.map(c=>c.heights)];
  for(const grid of terrains){
    const cells=route(grid),w=grid[0].length,h=grid.flat();
    // Independent forward enumeration from coordinates and ordinary slopes.
    function paths(i){
      const slope=h.map((z,j)=>{
        const x=i%w-j%w,y=Math.floor(i/w)-Math.floor(j/w);
        return i!==j&&Math.max(Math.abs(x),Math.abs(y))===1?(h[i]-z)/Math.hypot(x,y):0;
      });
      const best=Math.max(...slope);
      return best<=0?[[i]]:slope.flatMap((s,j)=>s===best?paths(j).map(p=>[i,...p]):[]);
    }
    const all=h.map((_,i)=>paths(i));
    h.forEach((_,g)=>{
      const result=context.D8.uncertainty(cells,g);
      all.forEach((routes,i)=>{
        const hits=routes.filter(path=>path.includes(g));
        assert.equal(result.status[i],!hits.length?'cannot':hits.length===routes.length?'must':'might');
        for(const hit of [true,false]){
          const options=routes.filter(path=>path.includes(g)===hit);
          const path=result.witness(i,hit);
          if(!options.length)assert.equal(path,null);
          else assert.ok(options.some(p=>(hit?p.slice(0,p.indexOf(g)+1):p).join()===path.join()));
        }
      });
    });
  }
  const pine=context.D8.uncertainty(route(twin),21);
  assert.deepEqual({...pine.counts},{must:6,might:2,cannot:17});
  assert.deepEqual([...pine.choices[6]],[7,11]);
  assert.deepEqual([...pine.witness(5,true)],[5,6,11,16,21]);
  assert.deepEqual([...pine.witness(5,false)],[5,6,7,13,18,23]);
  assert.throws(()=>pine.witness(-1,true),/outside/);
  assert.throws(()=>context.D8.uncertainty(route(twin),25),/outside/);
});

test('one B3 edit separates local edges from distant stops and changed gauge membership',()=>{
  const editor=new context.TerrainLab.Edit(context.LensCase.heights,7);
  const original=JSON.stringify(editor.before);
  editor.set(7,5);
  assert.deepEqual([...editor.current.changes.arrows],[7]);
  assert.deepEqual([...editor.current.changes.counts],[8]);
  assert.equal(editor.current.changes.destinations.length,0);
  assert.equal(editor.divergence(0),undefined);
  editor.set(7,3);
  const {changes,after}=editor.current;
  assert.deepEqual([...changes.arrows],[1,2,6,7]);
  assert.deepEqual([...changes.destinations],[0,1,5,6]);
  assert.equal(changes.counts.length,10);
  assert.equal(editor.divergence(0),1);
  assert.equal(after.cells[6].tied,true);
  assert.deepEqual([...editor.membership(21).lost],[0,1,5,6]);
  assert.deepEqual([...editor.membership(23).gained],[0,1,5,6]);
  assert.deepEqual([after.flow.counts[21],after.flow.counts[23]],[6,19]);
  assert.throws(()=>editor.set(7,2.5),/integer/);
  assert.throws(()=>editor.set(25,1),/Invalid/);
  assert.equal(editor.current.height,3);
  editor.undo();
  assert.equal(editor.current.height,5);
  editor.undo();
  assert.equal(editor.canUndo,false);
  assert.equal(JSON.stringify(editor.current.after),original);
  assert.equal(JSON.stringify(editor.before),original);
  assert.equal(context.LensCase.heights[1][2],7);
});

test('every reference cell edit matches fresh forward paths and changes only adjacent receivers',()=>{
  const {Edit,examples}=context.TerrainLab;
  for(const {heights} of examples){
    const w=heights[0].length,flat=heights.flat();
    const editor=new Edit(heights,0);
    const old=flat.map((_,i)=>context.D8.trace(editor.before.cells,i));
    for(const [i,z] of flat.entries())for(const delta of [-1,1]){
      editor.set(i,z+delta);
      const {after,changes}=editor.current;
      for(const j of changes.arrows){
        assert.ok(Math.abs(j%w-i%w)<=1&&Math.abs(Math.floor(j/w)-Math.floor(i/w))<=1);
      }
      const paths=flat.map((v,j)=>{
        assert.equal(after.cells[j].height,j===i?z+delta:v);
        const path=context.D8.trace(after.cells,j);
        assert.equal(changes.destinations.includes(j),path.at(-1)!==old[j].at(-1));
        return path;
      });
      for(const g of flat.keys()){
        const {gained,lost}=editor.membership(g);
        assert.equal(after.flow.counts[g],paths.filter(p=>p.includes(g)).length);
        for(const s of flat.keys()){
          assert.equal(gained.includes(s),paths[s].includes(g)&&!old[s].includes(g));
          assert.equal(lost.includes(s),!paths[s].includes(g)&&old[s].includes(g));
        }
      }
    }
  }
});

test('Terrain lab fixtures match all reference grids and preserve D8 decisions',()=>{
  const {examples,compare,profile}=context.TerrainLab;
  assert.deepEqual(Array.from(examples,t=>t.id).sort(),cases.map(t=>t.name).sort());
  for(const {id,heights} of examples){
    assert.deepEqual(JSON.parse(JSON.stringify(heights)),cases.find(c=>c.name===id).heights);
    const {slope,raw}=compare(heights);
    assert.deepEqual(slope.cells,route(heights));
    for(const run of [slope,raw])for(const i of run.cells.keys()){
      const points=profile(run.cells,i);
      assert.equal(points[0].distance,0);
      assert.equal(points.at(-1).index,run.end[i]);
      for(let k=1;k<points.length;k++){
        const a=points[k-1],b=points[k],w=heights[0].length;
        const d=Math.hypot(a.index%w-b.index%w,Math.floor(a.index/w)-Math.floor(b.index/w));
        assert.ok(a.height>b.height);
        assert.ok(Math.abs(b.distance-a.distance-d)<1e-10);
      }
    }
  }
});

test('raw drop bypasses interior gauges and can change destinations on a contrary grid',()=>{
  const lab=context.TerrainLab;
  const {slope,raw,arrows,counts,destinations}=lab.compare(context.LensCase.heights);
  assert.deepEqual([arrows.length,counts.length,destinations.length],[12,8,0]);
  assert.deepEqual([1,13,21,23].map(i=>[slope.flow.counts[i],raw.flow.counts[i]]),[[2,1],[9,7],[10,10],[15,15]]);
  assert.deepEqual(Array.from(lab.profile(slope.cells,7),p=>p.index),[7,8,13,18,23]);
  assert.deepEqual(Array.from(lab.profile(raw.cells,7),p=>p.index),[7,13,18,23]);
  assert.equal(lab.profile(raw.cells,7)[1].distance,Math.SQRT2);
  const north=lab.compare(lab.examples.find(t=>t.id==='north').heights);
  assert.deepEqual(Array.from(lab.profile(north.slope.cells,10),p=>[p.index,p.height]),[[10,6],[7,4],[4,2],[1,0]]);
  assert.deepEqual([...lab.compare([[5,-7],[0,-7]]).destinations],[2]);
});

test('clockwise scan agrees with all eight arrow directions and D8 codes',()=>{
  const targets=[1,2,5,8,7,6,3,0], codes=[64,128,1,2,4,8,16,32];
  for(const [k,target] of targets.entries()){
    const grid=[[5,5,5],[5,4,5],[5,5,5]];
    grid[Math.floor(target/3)][target%3]=0;
    const cell=route(grid)[4], steps=context.D8.explain(cell);
    assert.equal(steps.length,8);
    assert.equal(steps.at(-1).best,cell.receiver);
    assert.equal(cell.receiver.index,target);
    assert.equal(cell.receiver.arrow,'↑↗→↘↓↙←↖'[k]);
    assert.equal(cell.receiver.code,codes[k]);
    assert.equal(steps[k].decision,'replace');
  }
});

test('decision replay explains diagonal rejection, ties and stops',()=>{
  const {explain}=context.D8;
  const cells=route(cases.find(c=>c.name==='twin-valleys').heights);
  const steps=explain(cells[7]);
  assert.equal(steps[2].best.index,8);
  assert.equal(steps[3].neighbor.slope,5/Math.SQRT2);
  assert.equal(steps[3].decision,'keep');
  assert.equal(steps[3].best.index,8);
  assert.ok(explain(cells[21]).every(step=>step.decision==='skip'&&step.best===null));
  const tie=explain(route([[2,1,2],[2,2,1],[2,2,2]])[4]);
  assert.equal(tie[2].decision,'tie');
  assert.equal(tie[2].best.index,1);
  for(const {heights} of cases)for(const cell of route(heights)){
    assert.equal(explain(cell).at(-1)?.best??null,cell.receiver);
  }
});

test('Junction checks both routes, the meeting point and the reason separately', () => {
  const j = context.Junction;
  assert.deepEqual(JSON.parse(JSON.stringify(j.heights)), cases.find(c => c.name === 'junction').heights);
  assert.deepEqual(Array.from(j.paths, p => p.join(' ')), ['A2 A3 B3 C3 D2','B1 B2 C2 D2']);
  assert.deepEqual([5,6,13].map(i => j.flow.counts[i]), [2,6,16]);
  assert.ok(Object.values(j.grade('B3','B2','D2','a2 → a3 → b3','paths')).every(Boolean));
  assert.ok(Object.values(j.grade('B2','B3','C3','A2 B3','distance')).every(v => !v));
});

test('practice never overwrites the first response, even after reset', () => {
  const valid = ['B3','B2','D2','A2 A3 B3','paths'];
  const session = new context.Junction.Session();
  assert.equal(session.submit('B3','B2','D2',' ','paths'), undefined);
  assert.equal(session.submit('B3','B2','D2','A2 Z9','paths'), undefined);
  assert.equal(session.practice, false);
  session.submit('B2', ...valid.slice(1));
  assert.equal(session.submit(...valid), undefined);
  session.clear();
  assert.equal(session.practice, true);
  assert.equal(session.submit(...valid).first, true);
  assert.equal(session.first.first, false);
  const assisted = new context.Junction.Session();
  assisted.hint();
  assisted.clear();
  assisted.submit(...valid);
  assert.equal(assisted.first, undefined);
});

test('E1 joins below D2 and the two Junction branches meet only at D2', () => {
  const twin = route(cases.find(c => c.name === 'twin-valleys').heights);
  const flow = accumulate(twin);
  assert.equal(twin[20].receiver.index, 21);
  assert.equal(watershed(flow,16).has(20), false);
  assert.equal(watershed(flow,21).has(20), true);
  const j = context.Junction;
  assert.equal(context.D8.compareWatersheds(j.flow,5,6).shared.size, 0);
  assert.deepEqual(j.paths[0].filter(id => j.paths[1].includes(id)).join(), 'D2');
});

test('same, nested and separate watersheds match forward paths for every outlet pair', () => {
  const cells = route(cases.find(c => c.name === 'twin-valleys').heights);
  const flow = accumulate(cells);
  const paths = cells.map((_, i) => {
    const path = [];
    for (let j = i; j !== undefined; j = cells[j].receiver?.index) path.push(j);
    return path;
  });
  for (const a of cells.keys()) for (const b of cells.keys()) {
    const groups = context.D8.compareWatersheds(flow, a, b);
    for (const [i, path] of paths.entries()) {
      const hits = Object.keys(groups).filter(key => groups[key].has(i));
      const expected = ['outside','gained','lost','shared'][2 * path.includes(a) + Number(path.includes(b))];
      assert.deepEqual(hits, [expected], a + ' to ' + b + ' source ' + i);
    }
  }
  const compare = (a,b) => context.D8.compareWatersheds(flow, a, b);
  assert.equal(compare(21,21).shared.size, 10);
  assert.deepEqual([...compare(16,21).gained], [20,21]);
  assert.equal(compare(16,21).shared.size, 8);
  assert.equal(compare(21,23).shared.size, 0);
  assert.equal(compare(21,23).lost.size, 10);
  assert.equal(compare(21,23).gained.size, 15);
});

test('Pine stays fixed while Reed enters the search on the radius-two boundary', () => {
  const cells = route(cases.find(c => c.name === 'twin-valleys').heights);
  const before = cells.map(c => c.receiver?.index);
  const {counts} = accumulate(cells);
  const rank = r => Array.from(context.D8.rankOutlets(counts, 5, 21, r), p => p.index);
  assert.deepEqual(rank(0), [21]);
  assert.deepEqual(rank(1), [21,16,20,22]);
  assert.equal(rank(1.99).includes(23), false);
  assert.deepEqual(rank(2), [23,21,16,11,20,22,15,17]);
  assert.deepEqual(cells.map(c => c.receiver?.index), before);
});

test('three rules share an inclusive disk and can disagree or abstain', () => {
  const d = context.D8;
  const cells=route(cases.find(c=>c.name==='twin-valleys').heights);
  const flow=accumulate(cells);
  const sweep=d.outletSweep(cells,flow,5,6,9);
  const picks=r2=>{
    const s=d.outletsAt(sweep,r2);
    return [s.nearest,s.largest,s.downstream,s.size];
  };
  assert.deepEqual(picks(4),[null,null,null,0]);
  assert.deepEqual(picks(5),[13,13,null,1]);
  assert.deepEqual(picks(8),[13,18,null,2]);
  assert.deepEqual(picks(9),[13,18,21,3]);
  assert.deepEqual(picks(13),[13,23,21,4]);
  assert.equal(d.outletsAt(d.outletSweep(cells,flow,5,6,1),0).downstream,6);
  assert.equal(d.outletsAt(d.outletSweep(cells,flow,5,6,16),32).size,0);
  for (const bad of [0,-1,1.5,NaN]) assert.throws(()=>d.outletSweep(cells,flow,5,6,bad),/Invalid/);
  assert.throws(()=>d.outletsAt(sweep,-1),/Invalid/);
});

test('sweep agrees with fresh disk searches for every Twin Valleys pin, threshold and radius event', () => {
  const d=context.D8;
  const cells=route(cases.find(c=>c.name==='twin-valleys').heights);
  const flow=accumulate(cells);
  const ids=[...cells.keys()];
  for(const pin of ids){
    const distance=i=>Math.hypot(i%5-pin%5, Math.floor(i/5)-Math.floor(pin/5));
    const path=[];
    for(let i=pin;i!==undefined;i=cells[i].receiver?.index)path.push(i);
    for(let min=1;min<=16;min++){
      const sweep=d.outletSweep(cells,flow,5,pin,min);
      assert.equal(new Set(sweep.steps.map(s=>s.distance2)).size,sweep.steps.length);
      for(let r2=0;r2<=32;r2++){
        const pool=ids.filter(i=>flow.counts[i]>=min && distance(i)<=Math.sqrt(r2)+1e-12);
        const near=pool.slice().sort((a,b)=>distance(a)-distance(b)||flow.counts[b]-flow.counts[a]||a-b);
        const large=pool.slice().sort((a,b)=>flow.counts[b]-flow.counts[a]||distance(a)-distance(b)||a-b);
        const result=d.outletsAt(sweep,r2);
        assert.deepEqual([result.nearest,result.largest,result.downstream,result.size],
          [near[0]??null,large[0]??null,path.find(i=>pool.includes(i))??null,pool.length]);
      }
    }
  }
});

test('landmark filters explain every rejection and leave raw outlet picks intact', () => {
  const d=context.D8;
  const cells=route(cases.find(c=>c.name==='twin-valleys').heights);
  const flow=accumulate(cells);
  const sweep=d.outletSweep(cells,flow,5,6,9);
  const picks=d.outletsAt(sweep,9);
  const eligible=sweep.pool.slice(0,picks.size).map(p=>p.index);
  const evaluate=(a,b)=>d.checkEvidence(flow,eligible,[{source:0,rule:a},{source:19,rule:b}]);
  const fits=(a,b)=>Array.from(evaluate(a,b).filter(r=>!r.failures.length),r=>r.gauge);
  assert.deepEqual(fits('unknown','unknown'),[13,18,21]);
  assert.deepEqual(fits('required','unknown'),[21]);
  assert.deepEqual(fits('excluded','unknown'),[13,18]);
  assert.deepEqual(fits('excluded','excluded'),[13]);
  assert.deepEqual(fits('excluded','required'),[18]);
  assert.deepEqual(fits('required','required'),[]);
  assert.deepEqual(Array.from(evaluate('required','required'),r=>[...r.failures]),[[0,19],[0],[19]]);
  assert.deepEqual([picks.nearest,picks.largest,picks.downstream],[13,18,21]);
  // E4 enters and wins on count. The unpicked D4 is still a valid gauge.
  const wider=d.outletsAt(sweep,13);
  assert.deepEqual([wider.nearest,wider.largest,wider.downstream],[13,23,21]);
  const rows=d.checkEvidence(flow,sweep.pool.slice(0,wider.size).map(p=>p.index),
    [{source:19,rule:'required'},{source:24,rule:'excluded'}]);
  assert.deepEqual(Array.from(rows.filter(r=>!r.failures.length),r=>r.gauge),[18]);
  assert.equal(d.checkEvidence(flow,[],[]).length,0);
  assert.throws(()=>d.checkEvidence(flow,[13],[{source:0,rule:'guess'}]),/Invalid/);
});

test('all gauge and landmark pairs agree with forward paths, including the source itself',()=>{
  const d=context.D8;
  const cells=route(cases.find(c=>c.name==='twin-valleys').heights);
  const flow=accumulate(cells), ids=[...cells.keys()];
  for(const rule of ['required','excluded','unknown']){
    const rows=d.checkEvidence(flow,ids,ids.map(source=>({source,rule})));
    for(const row of rows)for(const i of ids){
      const hit=d.trace(cells,i).includes(row.gauge);
      assert.equal(row.hits[i],hit);
      assert.equal(row.failures.includes(i),rule==='required'?!hit:rule==='excluded'&&hit);
    }
  }
});

test('question choice maximizes the smaller partition, respects skips and recomputes after answers',()=>{
  const d=context.D8;
  const flow=accumulate(route(cases.find(c=>c.name==='twin-valleys').heights));
  const ask=(gauges,a='unknown',b='unknown',skip=[])=>d.adviseEvidence(flow,gauges,
    [{source:19,rule:b},{source:0,rule:a}],skip);
  const three=[13,18,21];
  const q=ask(three);
  assert.equal(q.kind,'question');
  assert.equal(q.source,0);
  assert.deepEqual([...q.yes],[21]);
  assert.deepEqual([...q.no],[13,18]);
  const balanced=ask([...three,23]);
  assert.equal(balanced.source,19);
  assert.deepEqual([...balanced.yes],[18,23]);
  assert.deepEqual([...balanced.no],[13,21]);
  assert.equal(ask(three,'excluded').source,19);
  assert.equal(ask(three,'unknown','unknown',[0]).source,19);
  assert.equal(ask(three,'unknown','unknown',[0,19]).kind,'skipped');
  assert.equal(ask([13,8]).kind,'indistinguishable');
  assert.equal(ask([]).kind,'empty');
  assert.equal(ask(three,'required').gauge,21);
  assert.equal(ask([13]).kind,'single');
});

test('conflict is infeasible and dropping any one reported condition restores a match within that subset',()=>{
  const d=context.D8;
  const flow=accumulate(route(cases.find(c=>c.name==='twin-valleys').heights));
  const gauges=[13,18,21];
  const facts=[0,19,1].map(source=>({source,rule:'required'}));
  const result=d.adviseEvidence(flow,gauges,facts);
  assert.equal(result.kind,'conflict');
  assert.equal(result.conflict.length,2);
  const possible=subset=>d.checkEvidence(flow,gauges,subset).some(row=>!row.failures.length);
  assert.equal(possible(result.conflict),false);
  for(const f of result.conflict)assert.ok(possible(result.conflict.filter(g=>g!==f)));
  assert.equal(d.adviseEvidence(flow,[13,18],facts.slice(0,1)).conflict.length,1);
});

test('equal area favors nearer centers, then the first cell in row order', () => {
  const rank = context.D8.rankOutlets;
  assert.deepEqual(Array.from(rank([5,5,5], 3, 1, 1), p => p.index), [1,0,2]);
  assert.throws(() => rank([1], 1, 0, -1), /Invalid/);
});

for (const {name, heights, arrows, counts} of cases) {
  test(name + ' matches every arrow, path count and receiver', () => {
    const cells = route(heights);
    const width = heights[0].length;
    const visits = Array(cells.length).fill(0);
    const sources = cells.map(() => []);
    for (const [i, cell] of cells.entries()) {
      const arrow = arrows[Math.floor(i / width)][i % width];
      assert.equal(cell.receiver?.arrow ?? '·', arrow);
      if (cell.receiver) {
        const n = cell.receiver;
        assert.ok(cell.neighbors.includes(n));
        assert.equal(cells[n.index].height, n.height);
        assert.ok(n.drop > 0);
        assert.equal(n.slope, Math.max(...cell.neighbors.map(v => v.slope)));
      }
      let steps = 0;
      for (let j = i; j !== undefined; j = cells[j].receiver?.index) {
        assert.ok(++steps <= cells.length);
        visits[j]++;
        sources[j].push(i);
      }
    }
    assert.deepEqual(visits, counts.flat());
    const flow = accumulate(cells);
    assert.deepEqual([...flow.counts], visits);
    assert.equal(new Set(flow.order).size, cells.length);
    const processed = new Set();
    let terminalSum = 0;
    for (const [step, i] of flow.order.entries()) {
      assert.ok(flow.tail[step] > step);
      const ready = cells.flatMap((_, j) =>
        !processed.has(j) && flow.donors[j].every(d => processed.has(d)) ? [j] : []);
      assert.deepEqual([...flow.order.slice(step, flow.tail[step])].sort((a,b) => a-b), ready);
      processed.add(i);
      assert.deepEqual([...watershed(flow, i)].sort((a,b) => a-b), sources[i]);
      if (!cells[i].receiver) terminalSum += flow.counts[i];
    }
    assert.equal(terminalSum, cells.length);
    assert.equal(flow.tail.at(-1), cells.length);
  });
}

test('B2 waits for both B1 and A2 and joins the back of the queue once', () => {
  const {order, tail, donors, counts} = accumulate(route(cases.find(f => f.name === 'twin-valleys').heights));
  assert.deepEqual([...donors[6]], [1, 5]);
  assert.equal(tail[0], 15);
  assert.equal(order[15], 1);
  assert.ok(order.indexOf(6) >= tail[order.indexOf(5) + 1]);
  assert.equal(order[tail[order.indexOf(1) + 1] - 1], 6);
  assert.equal(counts[6], 4);
});

test('bad edges and cycles cannot silently produce partial results', () => {
  const to = index => ({receiver: {index}});
  assert.throws(() => accumulate([to(1), to(0), to(0)]), /Cycle/);
  assert.throws(() => accumulate([to(1)]), /outside/);
  assert.throws(() => watershed(accumulate(route([[3]])), -1), /outside/);
});

test('Twin Valleys has contiguous upstream intervals in reverse DFS order', () => {
  const flow = accumulate(route(cases.find(c=>c.name==='twin-valleys').heights));
  const {reaches} = context.D8;
  assert.deepEqual([21,16,11,6,1,0,5,10,15,20].map(i=>flow.entry[i]),[0,1,2,3,4,5,6,7,8,9]);
  assert.equal(reaches(flow,20,16),false);
  assert.equal(reaches(flow,20,21),true);
  for (const bad of [-1,25,NaN,1.5]) {
    assert.throws(()=>reaches(flow,bad,0),/outside terrain/);
    assert.throws(()=>reaches(flow,0,bad),/outside terrain/);
  }
});

test('a long channel uses iterative traversal', () => {
  const n = 20000;
  const flow = accumulate(Array.from({length: n}, (_, i) => ({
    receiver: i ? {index: i - 1} : null
  })));
  assert.equal(flow.counts[0], n);
  assert.equal(watershed(flow, 0).size, n);
  assert.equal(context.D8.reaches(flow,n-1,0),true);
});

test('corner proof and interior proof use valid neighbors only', () => {
  const cells = route(cases.find(f => f.name === 'twin-valleys').heights);
  assert.equal(cells[0].neighbors.length, 3);
  assert.equal(cells[7].neighbors.length, 8);
  assert.equal(cells[7].receiver.index, 8);
  assert.equal(cells[7].receiver.slope, 4);
  assert.equal(cells[7].neighbors.find(n => n.index === 13).slope, 5 / Math.SQRT2);
  assert.equal(cells[21].stop, 'edge');
});

test('ties, flats and pits remain distinguishable', () => {
  const fixture = name => route(cases.find(f => f.name === name).heights);
  assert.equal(fixture('tie')[4].tied, true);
  assert.equal(fixture('tie')[4].receiver.arrow, '↑');
  assert.equal(fixture('pit')[4].stop, 'pit');
  assert.equal(fixture('flat')[0].stop, 'flat');
  assert.equal(route([[0]])[0].receiver, null);
});

test('strict descent respects height translation and signed elevations', () => {
  const h = [[9, 5], [8, 4]];
  const receivers = grid => Array.from(route(grid), c => c.receiver?.index);
  assert.deepEqual(receivers(h), receivers(h.map(row => row.map(z => z - 8))));
});

test('invalid grids are rejected before routing', () => {
  for (const grid of [[], [[]], [[1], [1,2]], [[NaN]], [[Infinity]], [[1.2]], [[2 ** 26]]]) {
    assert.throws(() => route(grid), {name: 'RangeError'});
  }
});
