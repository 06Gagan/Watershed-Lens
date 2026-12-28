const ScienceValidation=(()=>{
 const button=el('validationRun'),status=el('validationStatus'),results=el('validationResults');
 let grid,flow,index,surface;
 function update(){
  if(grid===dem&&flow===demFlow&&index===selectedPixel&&surface===conditioned)return;
  grid=dem;flow=demFlow;index=selectedPixel;surface=conditioned;
  results.hidden=true;
  button.disabled=!flow||!grid?.valid[index];
  status.removeAttribute('data-failed');
  status.textContent=!grid?.valid[index]?'Select a pixel with an elevation.':
   !flow?'Run D8 or resolve flats first.':'Ready to check the selected pixel.';
 }
 function audit(g,f,target){
  const {width:w,height:h,valid}=g,n=w*h;
  if(!valid[target]||[valid,f.next,f.counts,f.boundary].some(a=>a.length!==n))
   throw Error('The target or routing grid is invalid.');
  let cells=0,stops=0,total=0,hits=0,flags=0;
  for(let i=0;i<n;i++){
   const j=f.next[i];
   if(!valid[i]){
    if(j!==-2||f.counts[i])throw Error('A missing pixel participates in flow.');
    continue;
   }
   cells++;
   if(j===-1){stops++;total+=f.counts[i]}
   else if(!valid[j]||Math.abs(i%w-j%w)>1||Math.abs(Math.floor(i/w)-Math.floor(j/w))>1)
    throw Error('A flow arrow leaves its valid neighborhood.');
  }
  // Memoize forward paths in linear time. Trace past the target to detect cycles there too.
  // 0 unseen, 1 on this path, 2 misses target, 3 reaches target.
  const state=new Uint8Array(n),path=new Uint32Array(n);
  for(let i=0;i<n;i++)if(valid[i]){
   let j=i,length=0;
   while(j>=0&&!state[j]){
    path[length++]=j;state[j]=1;j=f.next[j];
   }
   if(j>=0&&state[j]===1)throw Error('Flow arrows form a cycle.');
   let reaches=j>=0&&state[j]===3;
   while(length){
    const k=path[--length];
    if(k===target)reaches=true;
    state[k]=reaches?3:2;
   }
   if(state[i]!==3)continue;
   hits++;
   const x=i%w,y=Math.floor(i/w);
   if(!x||!y||x===w-1||y===h-1)flags|=1;
   if(!(flags&2))for(let r=Math.max(0,y-1);r<=Math.min(h-1,y+1);r++)
    for(let c=Math.max(0,x-1);c<=Math.min(w-1,x+1);c++)if(!valid[r*w+c])flags|=2;
  }
  const ok=cells===f.cells&&stops===f.stops&&total===cells&&hits===f.counts[target]&&flags===f.boundary[target];
  return {cells,stops,total,hits,flags,ok};
 }
 const fmt=n=>n.toLocaleString('en-US');
 button.onclick=()=>{
  update();
  if(button.disabled)return;
  results.hidden=true;
  try{
   const a=audit(grid,flow,index);
   el('validationTarget').textContent=(surface?'Filled':'Original')+' D8'+(flow.steps?' with resolved flats':'')+' · '+senseLocation(index);
   el('validationTrace').textContent='Forward paths through target · '+fmt(a.hits)+' · Accumulation · '+fmt(flow.counts[index]);
   el('validationBalance').textContent=fmt(a.cells)+' valid pixels contribute '+fmt(a.total)+' units across '+fmt(a.stops)+' stops.';
   const coverage=el('validationBoundary');
   coverage.toggleAttribute('data-incomplete',!!a.flags);
   coverage.textContent=(a.flags?'Coverage warning · upstream land touches '+[a.flags&1?'the grid edge':'',a.flags&2?'missing data':''].filter(Boolean).join(' and ')+'.':
    'No edge or missing neighbor detected upstream.')+(a.flags===flow.boundary[index]?'':' The stored coverage flags disagree.');
   status.toggleAttribute('data-failed',!a.ok);
   status.textContent=a.ok?'Internal D8 checks passed.':'Internal D8 checks failed. Check the path, grid totals and coverage.';
   results.hidden=false;
  }catch(error){
   status.setAttribute('data-failed','');
   status.textContent='Internal D8 checks failed. '+error.message;
  }
 };
 return {update,audit};
})();
