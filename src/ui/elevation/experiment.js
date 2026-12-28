// Runs in an isolated worker. Each experiment starts with the original elevations.
function runTerrainStudy(input,target,progress){
 const {width,height,size,values,valid}=input;
 const scales=[];
 let native;
 for(const factor of [1,2,4]){
  progress('Comparing grid sizes · '+factor+'×');
  const g=scienceGrid(input,target,factor);
  if(factor===1)native=g;
  const {width,height,size,cells,cropped,missing}=g;
  const row={factor,width,height,size,cells,cropped,missing,target:g.target};
  if(g.target>=0){
   const f=route(width,height,g.values,g.valid);
   const n=f.counts[g.target];
   Object.assign(row,{areaKm2:n*size*size/1e6,count:n,boundary:f.boundary[g.target],
    next:f.next[g.target],heightM:g.values[g.target],bytes:f.bytes});
  }
  scales.push(row);
 }
 progress('Comparing edge fill and protected fill…');
 const fill=scienceDepressions(native,target,priorityFlood,route);
 const methods=['d8','dinf',2];
 const runs=methods.map(method=>({method,times:[]}));
 function measure(entry,record){
  const start=performance.now();
  const f=entry.method==='d8'?route(width,height,values,valid):
   fractional(width,height,values,valid,entry.method,split);
  const elapsed=performance.now()-start;
  if(record)entry.times.push(elapsed);
  let total=f.total;
  if(entry.method==='d8'){
   total=0;
   for(let i=0;i<valid.length;i++)if(valid[i]&&f.next[i]<0)total+=f.counts[i];
  }
  if(!Number.isFinite(total)||Math.abs(total-native.cells)>1e-9*native.cells)
   throw Error('Terminal contributions do not balance.');
  const contribution=f.counts[target];
  if(entry.contribution!==undefined&&entry.contribution!==contribution)throw Error('Repeated runs disagree.');
  Object.assign(entry,{contribution,areaKm2:contribution*size*size/1e6,terminalTotal:total,
   boundary:f.boundary[target],stops:f.stops});
 }
 progress('Warming up three routing methods…');
 for(const row of runs)measure(row,false);
 for(let i=0;i<3;i++){
  progress('Benchmarking methods · round '+(i+1)+' of 3');
  for(let j=0;j<3;j++)measure(runs[(i+j)%3],true);
 }
 for(const row of runs)row.medianMs=[...row.times].sort((a,b)=>a-b)[1];
 return {scales,fill,runs};
}
