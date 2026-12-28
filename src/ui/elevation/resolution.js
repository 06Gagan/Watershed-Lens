// Serialized into the offline analysis worker. Each scale starts at the native NW corner.
function scienceGrid(g,target,factor){
 const {width:w,height:h,west,north}=g;
 if(![1,2,4].includes(factor))throw new RangeError('Choose a scale of 1, 2 or 4.');
 if(!Number.isInteger(w)||!Number.isInteger(h)||w<1||h<1||g.values.length!==w*h||
    g.valid.length!==w*h||!Number.isFinite(g.size)||g.size<=0)
  throw new RangeError('Invalid source grid.');
 const width=Math.floor(w/factor),height=Math.floor(h/factor),size=g.size*factor;
 const n=width*height,block=factor*factor,cropped=w*h-n*block;
 // Share the read-only native arrays within the worker. Preserve fractional means on integer DEMs.
 const values=factor===1?g.values:new Float32Array(n);
 const valid=factor===1?g.valid:new Uint8Array(n);
 let cells=0;
 if(factor===1){
  for(let i=0;i<n;i++)if(valid[i])cells++;
 }else{
  for(let r=0;r<height;r++){
   blocks:for(let c=0;c<width;c++){
    let sum=0;
    for(let dy=0;dy<factor;dy++){
     const start=(r*factor+dy)*w+c*factor;
     for(let j=start;j<start+factor;j++){
      // Averaging only the remaining heights could create a route across a data gap.
      if(!g.valid[j])continue blocks;
      sum+=g.values[j];
     }
    }
    const i=r*width+c;
    values[i]=sum/block;
    valid[i]=1;
    cells++;
   }
  }
 }
 let mapped=-1;
 if(Number.isInteger(target)&&target>=0&&target<w*h){
  const row=Math.floor(target/(w*factor)),col=Math.floor((target%w)/factor);
  const i=row*width+col;
  if(row<height&&col<width&&valid[i])mapped=i;
 }
 return {width,height,size,west,north,values,valid,target:mapped,cells,cropped,missing:n-cells};
}
