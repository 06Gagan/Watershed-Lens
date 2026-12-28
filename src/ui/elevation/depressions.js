// Both runs use the same flat rule. The protected pixel is a fill seed only.
// Keep this function self-contained so it can run in the offline worker.
function scienceDepressions(g,target,fill,route){
 const {width,height,values,valid,size}=g;
 if(!Number.isInteger(target)||target<0||target>=width*height||!valid[target])
  throw new RangeError('Choose a valid pixel for the depression comparison.');
 function run(anchor){
  const {filled,changed,volume,maxDepth,unreached}=fill(width,height,values,valid,size,anchor);
  const flow=route(width,height,filled,valid,true);
  const targetCells=flow.counts[target];
  // Retain only the two arrays needed for cell-by-cell comparison.
  return {filled,next:flow.next,summary:{
   changed,volume,maxDepth,unreached,targetCells,areaKm2:targetCells*size*size/1e6,
   stops:flow.stops,resolved:flow.resolved,closed:flow.closed,
   boundary:flow.boundary[target],targetNext:flow.next[target]
  }};
 }
 const edge=run(-1);
 const kept=run(target);
 let changedHeights=0,changedRoutes=0,firstChange=-1;
 for(let i=0;i<valid.length;i++){
  if(!valid[i])continue;
  if(edge.filled[i]!==kept.filled[i])changedHeights++;
  if(edge.next[i]!==kept.next[i]){
   if(firstChange<0)firstChange=i;
   changedRoutes++;
  }
 }
 return {edge:edge.summary,protected:kept.summary,changedRoutes,changedHeights,firstChange};
}
