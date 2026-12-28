// Strict D8 counts include the target cell. Thresholds describe modeled
// contributing area on the projected grid, not discharge or observed channels.
const GeoStreams=(()=>{
 function check(grid,flow){
  const n=grid.width*grid.height;
  if(!Number.isFinite(grid.size)||grid.size<=0||!n||grid.valid.length!==n||
     flow?.counts?.length!==n||flow.boundary?.length!==n)
   throw new RangeError('Route this elevation grid before finding streams.');
  return n;
 }
 function extract(grid,flow,minKm2){
  const n=check(grid,flow);
  if(!Number.isFinite(minKm2)||minKm2<=0)throw new RangeError('Enter a positive area in km².');
  const area=grid.size*grid.size;
  // Recheck the preceding integer in area units. A round trip through km²
  // can make an exact threshold appear a fraction above an integer count.
  let minCells=Math.max(1,Math.ceil(minKm2*1e6/area));
  if(!Number.isSafeInteger(minCells))throw new RangeError('Area threshold is too large.');
  if((minCells-1)*area/1e6>=minKm2)minCells--;
  else if(minCells*area/1e6<minKm2)minCells++;
  const mask=new Uint8Array(n);
  let total=0;
  for(let i=0;i<n;i++)if(grid.valid[i]&&flow.counts[i]>=minCells){
   mask[i]=1;
   total++;
  }
  return {mask,total,minCells};
 }
 function snap(grid,flow,mask,east,north,radius,visit){
  if(mask?.length!==check(grid,flow))throw new RangeError('Stream mask does not match this grid.');
  if(!Number.isFinite(radius)||radius<0)throw new RangeError('Enter a nonnegative radius in metres.');
  const {size,width,height,west,south}=grid;
  if(!Number.isFinite(east)||!Number.isFinite(north)||
     !(east>=west&&east<grid.east&&north<=grid.north&&north>south))
   throw new RangeError('Point outside this grid.');
  const x=east-west,y=grid.north-north;
  const clipped=radius>Math.min(x,y,grid.east-east,north-south);
  // Visit only the bounding window and test center distances from the
  // original point. Rounding the gauge to its pixel first would move it.
  const left=Math.max(0,Math.floor((x-radius)/size));
  const right=Math.min(width-1,Math.floor((x+radius)/size));
  const top=Math.max(0,Math.floor((y-radius)/size));
  const bottom=Math.min(height-1,Math.floor((y+radius)/size));
  let index=-1,distance=null,candidates=0,ties=0,noData=false;
  for(let r=top;r<=bottom;r++){
   const dy=grid.north-(r+.5)*size-north;
   for(let c=left;c<=right;c++){
    const i=r*width+c;
    if(grid.valid[i]&&!mask[i])continue;
    const d=Math.hypot(west+(c+.5)*size-east,dy);
    if(d>radius)continue;
    if(!grid.valid[i]){noData=true;continue}
    candidates++;
    if(visit)visit(i,d);
    if(distance===null||d<distance){
     index=i;
     distance=d;
     ties=1;
    }else if(d===distance){
     // Row-major traversal keeps the first index when areas also tie.
     ties++;
     if(flow.counts[i]>flow.counts[index])index=i;
    }
   }
  }
  return {index,distance,candidates,ties,clipped,noData,
   areaKm2:index<0?null:flow.counts[index]*(size*size)/1e6,
   boundary:index<0?0:flow.boundary[index]};
 }
 return {extract,snap};
})();
