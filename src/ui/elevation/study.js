const TerrainStudy=(()=>{
 const panel=el('scienceLab'),status=el('scienceStatus'),results=el('scienceResults');
 const run=el('scienceRun'),stop=el('scienceStop'),save=el('scienceSave');
 let worker=null,grid=null,index=-1,snapshot=null;
 function cancel(message='Comparison canceled.'){
  worker?.terminate();worker=null;
  stop.hidden=true;run.hidden=false;
  status.textContent=message;
 }
 function update(){
  if(grid===dem&&index===selectedPixel)return;
  grid=dem;index=selectedPixel;
  el('scienceCases').hidden=!sampleGrid;
  cancel('');snapshot=null;results.hidden=save.hidden=true;
  run.disabled=!grid.valid[index];
  el('sciencePoint').textContent='Original terrain · '+senseLocation(index)+
   (run.disabled?' · NoData. Choose a valid pixel.':' · '+metres(grid.values[index])+' elevation');
 }
 const fmt=x=>x.toLocaleString('en-US',Number.isInteger(x)?{}:{maximumSignificantDigits:6});
 const units=(n,label)=>fmt(n)+' '+label+(n===1?'':'s');
 function warning(flag){
  return flag?' · Area may be incomplete near '+[flag&1?'the edge':'',flag&2?'NoData':''].filter(Boolean).join(' and '):'';
 }
 function chart(id,rows){
  const max=Math.max(...rows.map(r=>r.areaKm2||0));
  el(id).replaceChildren(...rows.map(r=>{
   const item=document.createElement('div'),title=document.createElement('strong'),value=document.createElement('span');
   item.className='studyRow';
   value.textContent=r.areaKm2===undefined?'Unavailable':fmt(r.areaKm2)+' km²';
   title.append(r.label,value);item.append(title);
   if(r.areaKm2!==undefined){
    const bar=document.createElement('span'),ink=document.createElement('i');
    bar.className='studyBar';ink.style.width=(100*r.areaKm2/max)+'%';
    bar.append(ink);item.append(bar);
   }
   item.append(r.detail+warning(r.boundary));
   return item;
  }));
 }
 function render(data){
  const {scales,fill,runs}=data;
  chart('scienceScale',scales.map(s=>({...s,label:metres(s.size)+' cells',
   detail:(s.target<0?'Target cropped or missing':s.width+' × '+s.height+' · '+units(s.count,'contributing cell')+' · '+metres(s.heightM)+' target elevation')+
    (s.cropped?' · '+fmt(s.cropped)+' source pixels cropped':'')+(s.missing?' · '+fmt(s.missing)+' missing blocks':'')})));
  chart('scienceFill',[fill.edge,fill.protected].map((s,i)=>({...s,label:i?'Protect target':'Edges only',
   detail:fmt(s.changed)+' cells raised · '+fmt(s.volume)+' m³ of terrain fill · '+metres(s.maxDepth)+' maximum rise'+
    (s.unreached?' · '+fmt(s.unreached)+' isolated cells':'')})));
  el('scienceDelta').textContent=fmt(fill.changedHeights)+' heights and '+fmt(fill.changedRoutes)+' flow directions differ.'+
   (fill.firstChange>=0?' First routing difference at '+senseLocation(fill.firstChange)+'.':'')+
   ' Fill volume represents a terrain edit, not lake storage.';
  chart('scienceTiming',runs.map((r,i)=>({...r,label:['D8','D∞','MFD · p = 2'][i],
   detail:(r.medianMs===0?'Below timer resolution':fmt(r.medianMs)+' ms')+' · '+units(r.contribution,'equivalent cell')+' · '+units(r.stops,'stop')})));
  el('scienceBalance').textContent='All three methods conserve '+fmt(scales[0].cells)+' input units across final stops within one part per billion. D8 uses '+fmt(scales[0].bytes)+' bytes of typed arrays.';
  results.hidden=save.hidden=false;
  status.textContent='Complete · bars compare upstream area within each group. The main map is unchanged.';
 }
 run.onclick=()=>{
  if(worker||!grid.valid[index])return;
  snapshot=null;results.hidden=save.hidden=true;
  const {width,height,size,west,north,epsg}=grid;
  const code=[scienceGrid,scienceDepressions,TerrainGrid.priorityFlood,TerrainGrid.route,
   TerrainGrid.split,TerrainGrid.fractional,runTerrainStudy].map(fn=>fn.toString()).join('\n')+
   '\nonmessage=({data})=>postMessage({result:runTerrainStudy(data,data.target,progress=>postMessage({progress}))});';
  const url=URL.createObjectURL(new Blob([code],{type:'text/javascript'}));
  try{
   const job=worker=new Worker(url);
   job.onerror=job.onmessageerror=()=>{if(worker===job)cancel('Comparison failed. Try a smaller grid.')};
   job.onmessage=({data})=>{
    if(worker!==job)return;
    if(data.progress){status.textContent=data.progress;return}
    const restore=document.activeElement===stop;
    cancel('');
    snapshot={schema:'watershed-lens/terrain-study-1',terrain:sampleGrid?'Crater Lake':'Local GeoTIFF',
     width,height,size,west,north,epsg,target:index,surface:'original',...data.result};
    render(snapshot);
    if(restore)run.focus();
   };
   const values=grid.values.slice(),valid=grid.valid.slice();
   job.postMessage({width,height,size,west,north,values,valid,target:index},[values.buffer,valid.buffer]);
   status.textContent='Starting comparison…';run.hidden=true;stop.hidden=false;stop.focus();
  }catch{cancel('Could not start the comparison worker.')}
  finally{URL.revokeObjectURL(url)}
 };
 stop.onclick=()=>{cancel();run.focus()};
 el('studyCreek').onclick=()=>{if(sampleGrid)selectPixel(195*grid.width+66,true)};
 el('studyLake').onclick=()=>{if(sampleGrid)el('demMiddle').click()};
 panel.ontoggle=()=>{if(!panel.open&&worker)cancel()};
 save.onclick=()=>{if(snapshot)downloadCase('terrain-study.json','application/json',JSON.stringify(snapshot,null,2))};
 return {update,leave(){if(worker)cancel()}};
})();
