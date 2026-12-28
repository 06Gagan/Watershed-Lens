// Standalone worker kernel. Each realization starts from the same raw heights.
function scienceTrials(g,target,options,route,basinMask,progress=()=>{}){
 const {width,height,size,valid,values}=g;
 const {trials,seed,errorM}=options;
 const n=width*height;
 if(![width,height].every(v=>Number.isInteger(v)&&v>0&&v<=1024)||
    !Number.isFinite(size)||size<=0||values.length!==n||valid.length!==n)
  throw new RangeError('Invalid trial grid.');
 if(!Number.isInteger(target)||target<0||target>=n||!valid[target])
  throw new RangeError('Choose a valid target pixel.');
 if(!Number.isInteger(trials)||trials<1||trials>200)
  throw new RangeError('Choose 1 to 200 whole trials.');
 if(!Number.isInteger(seed)||seed<0||seed>0xffffffff)
  throw new RangeError('Choose a whole seed from 0 to 4294967295.');
 if(!Number.isFinite(errorM)||errorM<0||errorM>100)
  throw new RangeError('Choose an elevation error from 0 to 100 m.');

 // Mulberry32. Advance once per valid pixel in row-major order, including the target.
 let state=seed;
 function uniform(){
  state=(state+0x6d2b79f5)>>>0;
  let v=Math.imul(state^(state>>>15),state|1);
  v^=v+Math.imul(v^(v>>>7),v|61);
  return ((v^(v>>>14))>>>0)/4294967296;
 }
 // Keep sub-metre noise on integer DEMs, without rounding away small increments.
 const z=Float64Array.from(values),hits=new Uint16Array(n),counts=[];
 let edgeRuns=0,gapRuns=0,sum=0;
 const native=route(width,height,values,valid,false);
 const originalCells=native.counts[target],originalBoundary=native.boundary[target];
 for(let run=0;run<trials;run++){
  if(errorM>0)for(let i=0;i<n;i++)if(valid[i])z[i]=values[i]+(2*uniform()-1)*errorM;
  const f=errorM===0?native:route(width,height,z,valid,false);
  const mask=basinMask(g,f,target);
  const repeats=errorM===0?trials:1;
  let count=0;
  for(let i=0;i<n;i++)if(mask[i]===1){
   if(!valid[i])throw new Error('Trial included a missing pixel.');
   hits[i]+=repeats;
   count++;
  }
  if(mask[target]!==1||count!==f.counts[target])
   throw new Error('Trial mask disagrees with accumulation.');
  if(f.boundary[target]&1)edgeRuns+=repeats;
  if(f.boundary[target]&2)gapRuns+=repeats;
  sum+=count*repeats;
  for(let k=0;k<repeats;k++){
   counts.push(count);
   progress(counts.length);
  }
  if(errorM===0)break;
 }
 let always=0,sometimes=0,never=0,check=0;
 for(let i=0;i<n;i++)if(valid[i]){
  check+=hits[i];
  if(hits[i]===trials)always++;
  else if(hits[i])sometimes++;
  else never++;
 }
 if(check!==sum||hits[target]!==trials)throw new Error('Trial contributions do not balance.');
 const area=size*size/1e6;
 return {hits,counts,always,sometimes,never,meanKm2:sum/trials*area,
  minKm2:Math.min(...counts)*area,maxKm2:Math.max(...counts)*area,edgeRuns,gapRuns,
  originalCells,originalBoundary,originalKm2:originalCells*area,seed,errorM,trials};
}
