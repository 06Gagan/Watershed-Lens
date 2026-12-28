const MonteLab=(()=>{
 const panel=el('mcLab'),form=el('mcForm'),run=el('mcRun'),stop=el('mcStop');
 const status=el('mcStatus'),meter=el('mcProgress'),results=el('mcResults');
 let job=null,grid=null,target=-1,record=null;
 function finish(message){
  const restore=document.activeElement===stop;
  job?.terminate();job=null;
  stop.hidden=meter.hidden=true;run.hidden=false;
  status.textContent=message;
  if(restore&&panel.open)run.focus();
 }
 function clear(message=''){
  finish(message);record=null;
  results.hidden=true;FrequencyMap.clear();
 }
 function update(){
  if(grid===dem&&target===selectedPixel)return;
  grid=dem;target=selectedPixel;clear();
  el('mcCreek').hidden=!sampleGrid;
  run.disabled=!grid.valid[target];
  el('mcPoint').textContent='Fixed target · '+senseLocation(target)+
   (run.disabled?' · NoData. Choose another pixel.':' · '+metres(grid.size)+' cells');
 }
 const fmt=n=>n.toLocaleString('en-US',{maximumSignificantDigits:7});
 function render(r){
  const {hits,...summary}=r;
  const {width,height,west,north,size,epsg}=grid;
  record={hits,summary:{schema:'watershed-lens/trials-1',grid:{width,height,west,north,size,epsg},
   terrain:sampleGrid?'USGS 3DEP Crater Lake':'Local GeoTIFF',target,
   model:'Original heights, strict D8, inclusive counts',noise:'Independent uniform ±errorM in metres',...summary}};
  el('mcArea').textContent='Original D8 · '+fmt(r.originalKm2)+' km²'+(r.originalBoundary?' · incomplete coverage':'')+
   '\nMean upstream area · '+fmt(r.meanKm2)+' km²\nTrial range · '+fmt(r.minKm2)+' to '+fmt(r.maxKm2)+' km²';
  el('mcCounts').textContent='Contributing cells · '+fmt(r.always)+' in every trial · '+fmt(r.sometimes)+' in some · '+fmt(r.never)+' in none.';
  el('mcWarnings').textContent=r.edgeRuns||r.gapRuns?
   'Potentially incomplete drainage. Trials touching an edge: '+r.edgeRuns+'. Trials touching missing data: '+r.gapRuns+'.':'';
  results.hidden=false;
  FrequencyMap.show(grid,target,hits,r.trials);
 }
 form.oninput=()=>clear('Inputs changed. Run trials again.');
 form.onsubmit=e=>{
  e.preventDefault();
  if(job||run.disabled)return;
  clear();
  const options={seed:el('mcSeed').valueAsNumber,errorM:el('mcError').valueAsNumber,trials:el('mcTrials').valueAsNumber};
  if(!form.checkValidity()){
   status.textContent='Use a height range from 0 to 100 m, 1–200 whole trials and an integer seed from 0 to 4294967295.';
   form.querySelector(':invalid')?.focus();return;
  }
  const source=[TerrainGrid.route,basinMask,scienceTrials].map(fn=>fn.toString()).join('\n')+
   '\nonmessage=({data})=>{const result=scienceTrials(data,data.target,data.options,route,basinMask,done=>postMessage({done}));postMessage({result},[result.hits.buffer])}';
  const url=URL.createObjectURL(new Blob([source],{type:'text/javascript'}));
  try{
   const active=job=new Worker(url);
   active.onerror=active.onmessageerror=()=>{if(job===active)finish('Could not finish. Try a smaller grid or fewer trials.')};
   active.onmessage=({data})=>{
    if(job!==active)return;
    if(data.done){meter.value=data.done;return}
    finish('Completed '+options.trials+' trials · seed '+options.seed+' · ±'+options.errorM+' m');
    render(data.result);
   };
   const {width,height,size}=grid,values=grid.values.slice(),valid=grid.valid.slice();
   active.postMessage({width,height,size,values,valid,target,options},[values.buffer,valid.buffer]);
   meter.max=options.trials;meter.value=0;meter.hidden=stop.hidden=false;run.hidden=true;
   status.textContent='Routing each trial on a copy of the original grid…';stop.focus();
  }catch{finish('Could not start the simulation worker.')}
  finally{URL.revokeObjectURL(url)}
 };
 function leave(){if(job)clear('Trials canceled.')}
 stop.onclick=leave;
 panel.ontoggle=()=>{if(!panel.open)leave()};
 el('mcCreek').onclick=()=>{if(sampleGrid)selectPixel(195*grid.width+66,true)};
 el('mcSave').onclick=()=>{
  if(record)downloadCase('watershed-trials.json','application/json',JSON.stringify(record.summary,null,2));
 };
 el('mcRaster').onclick=()=>{
  if(!record)return;
  const {width,height,west,north,size,epsg}=grid;
  const data=Float32Array.from(record.hits,(v,i)=>grid.valid[i]?v/record.summary.trials:-1);
  const bytes=GeoTIFF.writeArrayBuffer(data,{width,height,ModelPixelScale:[size,size,0],
   ModelTiepoint:[0,0,0,west,north,0],GTModelTypeGeoKey:1,GTRasterTypeGeoKey:1,
   ProjectedCSTypeGeoKey:epsg,GDAL_NODATA:'-1\0'});
  downloadCase('watershed-frequency.tif','image/tiff',bytes);
 };
 return {update,leave};
})();
