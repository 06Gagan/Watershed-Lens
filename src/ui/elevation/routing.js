function startRouting(anchor=null,flats=false){
 cancelRouting();
 const grid=dem,ticket=demTicket,started=performance.now();
 const filling=anchor!==null;
 const input=!filling&&conditioned?{...grid,values:flood.filled}:grid;
 let worker;
 try{worker=launchRouting(input,anchor,flats)}catch(error){el('demRunStatus').textContent='Cannot start calculation. '+error.message;return}
 activeRoute=worker;
 el('demCancel').textContent=filling?'Cancel fill':'Cancel routing';
 el('demCancel').hidden=false;el('demRun').hidden=true;
 el('demRunStatus').textContent=(filling?'Filling ':flats?'Resolving flats across ':'Routing ')+grid.count.toLocaleString('en-US')+' cells in the background…';
 function finish(){
  if(worker!==activeRoute||ticket!==demTicket||grid!==dem)return false;
  worker.terminate();activeRoute=null;
  el('demCancel').hidden=true;el('demRun').hidden=false;
  return true;
 }
 worker.onerror=worker.onmessageerror=()=>{if(finish())el('demRunStatus').textContent='Calculation failed. Try a smaller grid.'};
 worker.onmessage=event=>{
  if(!finish())return;
  if(filling){
   flood=event.data;
   resetFlow();
   showFlood();
   switchSurface(true,true);
   return;
  }
  demFlow=event.data;
  el('demRunStatus').textContent=(conditioned?'Filled':'Raw')+' D8'+(flats?' with flats':'')+' · '+demFlow.stops.toLocaleString('en-US')+' stops · '+
    (performance.now()-started).toFixed(1)+' ms including worker startup · '+(demFlow.bytes/1048576).toFixed(2)+' MiB worker arrays';
  el('demMost').hidden=el('demNext').hidden=false;el('demAccum').disabled=false;
  el('flatReport').hidden=el('flatLayer').hidden=!flats;
  if(flats){
   el('longFlat').hidden=demFlow.longest<0;
   el('flatStats').textContent=demFlow.resolved.toLocaleString('en-US')+' new level arrows · '+
    demFlow.closed.toLocaleString('en-US')+' cells on closed flats. Heights unchanged.';
  }
  setDemLayer(!flats,flats);
 };
}
function resetFlow(){
 pinnedGauge=null;
 stopSense();
 stopSplit();
 demFlow=null;flatView=false;
 el('flatReport').hidden=el('flatLayer').hidden=true;
 el('demMost').hidden=el('demNext').hidden=true;
 el('demAccum').disabled=true;
}
function switchSurface(useFill,depth){
 cancelRouting();
 if(conditioned!==useFill)resetFlow();
 conditioned=useFill;depthView=depth;
 if(!demFlow)el('demRunStatus').textContent=useFill?'D8 will use the filled copy. Flat pixels can still stop flow.':'D8 will use the original elevations.';
 setDemLayer(false);
}
function showFlood(){
 const f=flood;
 el('filledView').hidden=el('depthView').hidden=false;
 el('deepest').hidden=f.deepest<0;
 pressed('fillEdges',f.anchor<0);pressed('fillProtect',f.anchor>=0);
 const name=f.anchor<0?'Grid edges only':sampleGrid?'Lake center preserved':
  'Preserved row '+(Math.floor(f.anchor/dem.width)+1)+', column '+(f.anchor%dem.width+1);
 const format=n=>n.toLocaleString('en-US',{maximumSignificantDigits:7});
 const active=Number(f.anchor>=0);
 fillHistory[active]=[format(f.changed),format(f.area/1e6),format(f.volume),metres(f.maxDepth)];
 const table=document.createElement('table');
 table.setAttribute('aria-label','Fill scenario comparison');
 const head=table.createTHead().insertRow();
 const addHeader=(tr,label,scope)=>{
  const th=document.createElement('th');th.scope=scope;th.textContent=label;tr.append(th);
 };
 for(const label of ['Measure','Edges only',sampleGrid?'Lake kept':'Pixel kept'])addHeader(head,label,'col');
 const body=table.createTBody();
 ['Pixels raised','Area (km²)','Fill (m³)','Max depth'].forEach((label,i)=>{
  const tr=body.insertRow();addHeader(tr,label,'row');
  for(let k=0;k<2;k++){
   const td=tr.insertCell();td.textContent=fillHistory[k]?.[i]??'—';
   if(k===active)td.className='current';
  }
 });
 const summary=document.createElement('p');
 summary.textContent=name+(f.unreached?' · '+f.unreached+' isolated pixels excluded':'');
 el('fillStats').replaceChildren(summary,table);
}
el('demRun').onclick=()=>startRouting();
el('resolveFlats').onclick=()=>startRouting(null,true);
el('flatLayer').onclick=()=>setDemLayer(false,true);
el('longFlat').onclick=()=>{setDemLayer(false,true);selectPixel(demFlow.longest,true)};
el('fillEdges').onclick=()=>startRouting(-1);
el('fillProtect').onclick=()=>startRouting(sampleGrid?Math.floor(dem.height/2)*dem.width+Math.floor(dem.width/2):selectedPixel);
el('deepest').onclick=()=>selectPixel(flood.deepest,true);
el('filledView').onclick=()=>switchSurface(true,false);
el('depthView').onclick=()=>switchSurface(true,true);
el('demCancel').onclick=cancelRouting;
el('demMost').onclick=()=>selectPixel(demFlow.peak,true);
el('demNext').onclick=()=>{const j=demFlow.next[selectedPixel];if(j>=0)selectPixel(j)};
function basinMask(g,flow,outlet){
 const mask=new Uint8Array(g.valid.length),queue=new Uint32Array(flow.counts[outlet]);
 for(let i=0;i<mask.length;i++)if(!g.valid[i])mask[i]=255;
 mask[outlet]=1;queue[0]=outlet;
 let end=1;
 for(let head=0;head<end;head++){
  const i=queue[head],x=i%g.width,y=Math.floor(i/g.width);
  for(let r=Math.max(0,y-1);r<=Math.min(g.height-1,y+1);r++)
   for(let c=Math.max(0,x-1);c<=Math.min(g.width-1,x+1);c++){
    const j=r*g.width+c;
    if(!mask[j]&&flow.next[j]===i){mask[j]=1;queue[end++]=j}
   }
 }
 if(end!==queue.length)throw new Error('Upstream mask disagrees with accumulation.');
 return mask;
}
function exportShares(asRaster){
 const f=senseData,g=dem,k=f.indices[senseMode];
 const row=j=>Math.floor(j/g.width)+1,col=j=>j%g.width+1;
 const surface=!conditioned?'raw':flood.anchor<0?'edges':'keep-r'+row(flood.anchor)+'-c'+col(flood.anchor);
 const models=['mfd-p1','mfd-p2','mfd-p4','d8','dinf'];
 const id=surface+'-r'+row(f.target)+'-c'+col(f.target);
 if(asRaster){
  const shares=[f.one,f.two,f.four,f.d8,f.dinf][k];
  const data=Float32Array.from(shares,(s,i)=>g.valid[i]?s:-1);
  const bytes=GeoTIFF.writeArrayBuffer(data,{width:g.width,height:g.height,ModelPixelScale:[g.size,g.size,0],
   ModelTiepoint:[0,0,0,g.west,g.north,0],GTModelTypeGeoKey:1,GTRasterTypeGeoKey:1,
   ProjectedCSTypeGeoKey:g.epsg,GDAL_NODATA:'-1\0'});
  return downloadCase('shares-'+models[k]+'-'+id+'.tif','image/tiff',bytes);
 }
 const rows=['surface,model,epsg,west_m,north_m,cell_m,target_row,target_col,reachable,equivalent_cells,area_m2,boundary,inputs,stops,terminal_total,pin_row,pin_col,pin_cells,pin_boundary,pin_to_target,target_to_pin,shared_cells,combined_cells'];
 for(const [j,model] of models.entries()){
  const a=pinnedGauge,b=a&&a.target!==f.target?TerrainGrid.gaugeBalance(a,f,j):null;
  const pair=b?[row(a.target),col(a.target),b.first,a.warnings[j],b.ab,b.ba,b.shared,b.combined]:Array(8).fill('');
  rows.push([surface,model,g.epsg,g.west,g.north,g.size,row(f.target),col(f.target),f.reaches[j],f.totals[j],
   f.totals[j]*g.size*g.size,f.warnings[j],f.cells,f.stops,f.terminalTotals[j],...pair].join(','));
 }
 downloadCase('comparison-'+id+'.csv','text/csv',rows.join('\r\n')+'\r\n');
}
for(const id of ['saveShare','saveComparison'])el(id).onclick=()=>{
 try{exportShares(id==='saveShare')}catch(error){el('shareStatus').textContent='Export failed. '+error.message}
};
function exportGrid(kind){
 const g=dem,f=demFlow,i=selectedPixel,w=g.width;
 const row=j=>Math.floor(j/w)+1,col=j=>j%w+1;
 const surface=!conditioned?'raw':flood.anchor<0?'edges':'keep-r'+row(flood.anchor)+'-c'+col(flood.anchor);
 const mode=surface+(f.steps?'-flats':'-strict');
 const name=mode+'-r'+row(i)+'-c'+col(i);
 if(kind==='path'){
  const toGeo=proj4('+proj=utm +zone='+g.epsg%100+(g.epsg>=32701?' +south':'')+' +datum=WGS84 +units=m','EPSG:4326');
  const points=[];
  for(let j=i;j>=0;j=f.next[j]){
   const {x,y}=TerrainGrid.center(g,row(j)-1,col(j)-1);
   const p=toGeo.forward([x,y]);
   if(!p.every(Number.isFinite)||Math.abs(p[0])>180||Math.abs(p[1])>90)throw new Error('Check UTM coordinates.');
   points.push(p);
  }
  const geometry=points.length===1?{type:'Point',coordinates:points[0]}:{type:'LineString',coordinates:points};
  const properties={mode,row:row(i),column:col(i),cells:f.counts[i],area_m2:f.counts[i]*g.size*g.size,
   boundary:f.boundary[i],source_epsg:g.epsg};
  return downloadCase(name+'.geojson','application/geo+json',JSON.stringify({type:'Feature',properties,geometry}));
 }
 const mask=basinMask(g,f,i);
 if(kind==='mask'){
  const tif=GeoTIFF.writeArrayBuffer(mask,{width:w,height:g.height,ModelPixelScale:[g.size,g.size,0],
   ModelTiepoint:[0,0,0,g.west,g.north,0],GTModelTypeGeoKey:1,GTRasterTypeGeoKey:1,
   ProjectedCSTypeGeoKey:g.epsg,GDAL_NODATA:'255\0'});
  return downloadCase(name+'.tif','image/tiff',tif);
 }
 const z=conditioned?flood.filled:g.values;
 const rows=['row,column,height_m,next_row,next_column,cells,in_basin,boundary,flat_steps,selected\r\n'];
 let chunk='';
 for(let j=0;j<mask.length;j++)if(g.valid[j]){
  const k=f.next[j];
  chunk+=[row(j),col(j),z[j],k<0?'':row(k),k<0?'':col(k),f.counts[j],mask[j],f.boundary[j],f.steps?.[j]??'',Number(i===j)].join(',')+'\r\n';
  if(chunk.length>=65536){rows.push(chunk);chunk=''}
 }
 rows.push(chunk);
 downloadCase(name+'.csv','text/csv',new Blob(rows));
}
for(const [id,kind] of [['gisMask','mask'],['gisPath','path'],['gisTable','table']]){
 el(id).onclick=()=>{try{exportGrid(kind)}catch(error){el('demStatus').textContent='Export failed. '+error.message}};
}
el('demIn').onclick=()=>{demZoom=Math.min(8,demZoom*2);selectPixel(selectedPixel,true)};
el('demOut').onclick=()=>{demZoom=Math.max(1,demZoom/2);selectPixel(selectedPixel,true)};
el('demAccum').onclick=()=>setDemLayer(true);
el('demSurface').onclick=()=>switchSurface(false,false);
