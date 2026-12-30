function terrainLibrary(){
 if(!terrainBundle)terrainBundle=new Promise((resolve,reject)=>{
  const script=document.createElement('script');
  script.src='assets/terrain.js';
  script.onload=resolve;
  script.onerror=()=>{terrainBundle=null;reject(new Error('Keep assets/terrain.js beside the offline lesson.'))};
  document.head.append(script);
 });
 return terrainBundle;
}
function sampleBytes(){
 return Uint8Array.from(atob(window.craterSample),c=>c.charCodeAt(0));
}
async function decodeElevation(buffer){
 const header=new DataView(buffer);
 const endian=buffer.byteLength>=8?header.getUint16(0):0;
 if(![0x4949,0x4d4d].includes(endian)||![42,43].includes(header.getUint16(2,endian===0x4949)))
  throw new Error('Choose a GeoTIFF with a complete TIFF header.');
 const tiff=await GeoTIFF.fromArrayBuffer(buffer);
 const image=await tiff.getImage(),dir=image.getFileDirectory(),get=k=>dir.getValue(k);
 const band=await image.getGDALMetadata(0);
 const grid=TerrainGrid.validate({
  width:image.getWidth(),height:image.getHeight(),bands:image.getSamplesPerPixel(),
  orientation:get('Orientation')??1,compression:get('Compression')??1,
  bits:get('BitsPerSample')?.[0],format:get('SampleFormat')?.[0]??1,photo:get('PhotometricInterpretation'),
  rotated:dir.hasTag('ModelTransformation'),extra:!!dir.nextIFDByteOffset||dir.hasTag('SubIFDs'),
  keys:image.getGeoKeys()||{},tie:get('ModelTiepoint'),scale:get('ModelPixelScale'),
  unit:band?.UNITTYPE,scaled:Number(band?.SCALE??1)!==1||Number(band?.OFFSET??0)!==0,
  noData:get('GDAL_NODATA')
 });
 const tw=image.getTileWidth(),th=image.getTileHeight();
 if(!(tw>0&&th>0&&tw<=2048&&th<=2048))throw new Error('Unsupported TIFF block dimensions.');
 const offsets=await dir.loadValue(image.isTiled?'TileOffsets':'StripOffsets');
 const sizes=await dir.loadValue(image.isTiled?'TileByteCounts':'StripByteCounts');
 const across=Math.ceil(grid.width/tw);
 if(offsets.length!==across*Math.ceil(grid.height/th)||sizes.length!==offsets.length||
   offsets.some((start,i)=>{
    const lines=image.isTiled?th:Math.min(th,grid.height-i*th);
    return !start||sizes[i]!==lines*tw*get('BitsPerSample')[0]/8||start+sizes[i]>buffer.byteLength;
   }))
   throw new Error('Missing, sparse or truncated TIFF blocks.');
 return TerrainGrid.inspect(grid,await image.readRasters({interleave:true}));
}
function paintElevation(g){
 const canvas=demRelief;
 canvas.width=g.width;canvas.height=g.height;
 el('demFrame').style.maxWidth=(640*g.width/g.height)+'px';
 el('demFrame').style.setProperty('--terrain-ratio',g.width/g.height);
 const ctx=canvas.getContext('2d'),frame=ctx.createImageData(g.width,g.height);
 const colors=[[19,77,85],[73,134,120],[184,191,135],[214,163,101],[146,85,60],[255,249,231]];
 const maxLog=demLayer?Math.log(demFlow.counts[demFlow.peak])||1:1;
 for(let i=0;i<g.values.length;i++){
  const z=g.values[i],pos=4*i;
  if(!g.valid[i]){frame.data.set([160,160,160,255],pos);continue}
  if(flatView){
   const rank=demFlow.steps[i];
   if(rank===-2)frame.data.set([132,85,133,255],pos);
   else if(rank===-1)frame.data.set([236,238,226,255],pos);
   else if(rank===0)frame.data.set([33,105,55,255],pos);
   else{
    const t=rank/demFlow.steps[demFlow.longest];
    frame.data[pos]=147-129*t;frame.data[pos+1]=229-164*t;frame.data[pos+2]=222-116*t;frame.data[pos+3]=255;
   }
   continue;
  }
  if(depthView){
   const d=flood.depth[i];
   if(Number.isNaN(d)){frame.data.set([160,160,160,255],pos);continue}
   if(d===0){frame.data.set([242,239,226,255],pos);continue}
   const t=Math.sqrt(d/flood.maxDepth);
   frame.data[pos]=255-74*t;frame.data[pos+1]=202-154*t;frame.data[pos+2]=135-113*t;
   frame.data[pos+3]=255;continue;
  }
  if(demLayer){
   const level=Math.log(demFlow.counts[i])/maxLog;
   frame.data[pos]=241-232*level;
   frame.data[pos+1]=246-190*level;
   frame.data[pos+2]=218-133*level;
   frame.data[pos+3]=255;
   continue;
  }
  const col=i%g.width;
  const diff=j=>g.valid[j]?g.values[j]-z:0;
  const dx=((col<g.width-1?diff(i+1):0)-(col?diff(i-1):0))/(2*g.size);
  const dy=(diff(i+g.width)-diff(i-g.width))/(2*g.size);
  const shade=Math.max(.5,Math.min(1.4,1+.8*(dx+dy)));
  const level=5*(z-g.min)/(g.max-g.min||1),k=Math.min(4,Math.floor(level));
  for(let c=0;c<3;c++)frame.data[pos+c]=shade*(colors[k][c]*(k+1-level)+colors[k+1][c]*(level-k));
  frame.data[pos+3]=255;
 }
 ctx.putImageData(frame,0,0);
}
const metres=n=>n.toLocaleString('en-US',{maximumFractionDigits:3})+' m';
function setDemLayer(accumulation,flat=false){
 demLayer=accumulation;
 flatView=flat;
 if(accumulation||flat)depthView=false;
 pressed('flatLayer',flat);
 pressed('demSurface',!flat&&!demLayer&&!conditioned);pressed('demAccum',demLayer);
 pressed('filledView',!flat&&conditioned&&!demLayer&&!depthView);pressed('depthView',depthView);
 el('demLegend').classList.toggle('flat',flat);
 el('demLegend').classList.toggle('accum',demLayer);
 el('demLegend').classList.toggle('depth',depthView);
 el('demLow').textContent=depthView?'0 m · unchanged':demLayer?'1 cell · log scale':metres(dem.min);
 el('demHigh').textContent=depthView?metres(flood.maxDepth):demLayer?demFlow.counts[demFlow.peak].toLocaleString('en-US')+' cells':metres(dem.max);
 el('demHelp').textContent='North is up. Click or use arrow keys. Zoom follows the selection. Gray marks NoData.'+
  (demFlow?' Orange traces the modeled route. Counts include this pixel. Edges and gaps can truncate drainage.':'');
 if(flat){
  el('demLow').textContent=demFlow.resolved?'Near exit':'No level crossings';
  el('demHigh').textContent=demFlow.resolved?demFlow.steps[demFlow.longest]+' steps':'';
  el('demHelp').textContent='Purple marks closed flats. Blue shows steps to a downhill exit in green. Cream marks other terrain. Gray marks NoData. Select a pixel to inspect its route.';
 }
 el('demLegend').querySelector('i').hidden=flat&&!demFlow.resolved;
 if(depthView)el('demHelp').textContent='Red marks the deepest fill on a square-root scale. Cream is unchanged. Gray means NoData or isolated. Use the arrows to inspect.';
 paintElevation(conditioned?{...dem,values:flood.filled}:dem);selectPixel(selectedPixel);
 GeoLab.refresh();
}
function drawViewport(col,row,center){
 const canvas=el('demCanvas'),w=dem.width/demZoom,h=dem.height/demZoom;
 // The viewport may span fractional cells. Follow the same pixel center
 // used by the cursor and route overlay, including when moving by keyboard.
 const cx=col+.5,cy=row+.5;
 if(center||cx<=viewX||cx>=viewX+w||cy<=viewY||cy>=viewY+h){
  viewX=Math.max(0,Math.min(dem.width-w,cx-w/2));
  viewY=Math.max(0,Math.min(dem.height-h,cy-h/2));
 }
 const scale=Math.min(1024/Math.max(w,h),16);
 const width=Math.max(1,Math.round(w*scale)),height=Math.max(1,Math.round(h*scale));
 if(canvas.width!==width||canvas.height!==height){canvas.width=width;canvas.height=height}
 const ctx=canvas.getContext('2d');
 ctx.imageSmoothingEnabled=false;
 ctx.drawImage(demRelief,viewX,viewY,w,h,0,0,width,height);
 const x=c=>(c+.5-viewX)/w,y=r=>(r+.5-viewY)/h;
 el('demCursor').style.left=x(col)*100+'%';el('demCursor').style.top=y(row)*100+'%';
 el('demScale').textContent=demZoom+'×';el('demIn').disabled=demZoom>=8||Math.min(w,h)<2;
 el('demOut').disabled=demZoom===1;
 const info=el('demFlowInfo');
 info.textContent='';
 el('edgeWarning').textContent='';
 const hint=!dem.valid[selectedPixel]?'Select a pixel with elevation data to export its watershed.':
  depthView?'Switch from Fill depth to Filled heights to work with a surface.':
  !demFlow?'Run D8 on the current surface to enable watershed exports.':'';
 el('gisPanel').hidden=!!hint;
 GeoLab.updateExport();
 el('exportHint').textContent=hint;
 el('exportHint').hidden=!hint;
 el('gisCheck').hidden=!(sampleGrid&&conditioned&&flood?.anchor===-1&&demFlow?.steps&&!depthView&&selectedPixel===128*256+128);
 if(!demFlow||depthView){el('demMost').hidden=el('demNext').hidden=true;return}
 el('demMost').hidden=el('demNext').hidden=false;
 const next=demFlow.next[selectedPixel],count=demFlow.counts[selectedPixel];
 const rank=demFlow.steps?.[selectedPixel];
 el('demNext').textContent=rank>0?'Next level step':'Next downhill';
 el('demNext').disabled=next<0;
 if(next===-2){info.textContent='Excluded from routing.';return}
 const location=j=>'row '+(Math.floor(j/dem.width)+1)+', column '+(j%dem.width+1);
 info.textContent=count.toLocaleString('en-US')+' contributing '+(count===1?'cell':'cells')+' · '+
  (count*dem.size*dem.size/1e6).toLocaleString('en-US',{maximumSignificantDigits:5})+' km²';
 const risk=demFlow.boundary[selectedPixel];
 if(risk)el('edgeWarning').textContent='Possibly incomplete area. Upstream cells touch '+
  ['','the grid edge','a NoData gap','both the grid edge and a NoData gap'][risk]+'.';
 if(rank===-2){info.textContent+=' · Closed flat. No downhill exit in this grid.';return}
 if(rank>0)info.textContent+=' · Equal height · '+rank+' → '+(rank-1)+' steps to a downhill exit';
 if(rank===0)info.textContent+=' · Flat exit. The next cell is lower.';
 if(next<0){info.textContent+=' · Stop here. No lower valid neighbor.';return}
 ctx.beginPath();ctx.moveTo(x(col)*width,y(row)*height);
 let j=next,steps=0;
 while(j>=0&&steps<4096){
  ctx.lineTo(x(j%dem.width)*width,y(Math.floor(j/dem.width))*height);
  steps++;
  if(demFlow.next[j]<0)break;
  j=demFlow.next[j];
 }
 ctx.lineJoin='round';ctx.lineCap='round';
 const stroke=Math.max(2,width/170);
 ctx.strokeStyle='#fff';ctx.lineWidth=stroke*1.7;ctx.stroke();
 ctx.strokeStyle='#c44c0d';ctx.lineWidth=stroke;ctx.stroke();
 info.textContent+=' · Next '+location(next)+(demFlow.next[j]<0?' · Stops at '+location(j):' · First 4,096 steps shown');
}
function selectPixel(i,center=false){
 selectedPixel=i;
 TerrainStudy.update();
 MonteLab.update();
 ScienceValidation.update();
 const col=i%dem.width,row=Math.floor(i/dem.width),{x,y}=TerrainGrid.center(dem,row,col);
 drawViewport(col,row,center);
 showSplit();
 requestSense();
 const unknown=flood&&Number.isNaN(flood.depth[i]);
 el('demHeight').textContent=!dem.valid[i]?'NoData':depthView?(unknown?'Isolated':metres(flood.depth[i])+' fill'):
  conditioned?metres(flood.filled[i])+' filled':metres(dem.values[i]);
 el('fillProtect').disabled=el('demRun').disabled||(!sampleGrid&&!dem.valid[i]);
 el('fillInspect').textContent=flood&&dem.valid[i]?(unknown?'No route to an endpoint. Original height retained.':
  'Original '+metres(dem.values[i])+' → filled '+metres(flood.filled[i])+' · added '+metres(flood.depth[i])):'';
 el('demCell').textContent='Row '+(row+1)+' · Column '+(col+1);
 el('demMapPixel').textContent=el('demCell').textContent+' · '+el('demHeight').textContent;
 refreshTerrainPreview();
 el('demCenter').textContent='Center · '+metres(x)+' E · '+metres(y)+' N';
 el('demX').value=x;el('demY').value=y;
}
// A pending read supersedes other reads, but only a valid grid supersedes active routing.
let elevationRead=0;
async function loadElevation(file){
 el('resolveFlats').disabled=el('demRun').disabled=el('fillEdges').disabled=el('fillProtect').disabled=true;
 const ticket=++elevationRead;
 el('demStatus').textContent='Reading elevation grid…';
 try{
  if(file&&file.size>8388608)throw new Error('Choose a TIFF up to 8 MiB.');
  await terrainLibrary();
  const buffer=file?await file.arrayBuffer():sampleBytes().buffer;
  if(ticket!==elevationRead)return;
  // Identify the input bytes independently of the local file name.
  const digest=globalThis.crypto?.subtle?.digest('SHA-256',buffer).catch(()=>null);
  const g=await decodeElevation(buffer);
  const hash=await digest;
  g.datasetId=hash?Array.from(new Uint8Array(hash),n=>n.toString(16).padStart(2,'0')).join(''):null;
  if(ticket!==elevationRead)return;
  cancelRouting();demTicket++;
  dem=g;demZoom=1;viewX=viewY=0;resetFlow();flood=null;conditioned=false;depthView=false;sampleGrid=!file;
  puzzle=null;el('scenarioDemo').hidden=el('pairDemo').hidden=!sampleGrid;
  el('scenarioActive').hidden=true;el('scenarioAuthor').hidden=false;
  el('scenarioOrigin').textContent=el('scenarioError').textContent='';
  if(el('scenarioLab').open)loadPuzzle(sampleGrid?191*256+193:Math.floor(g.height/2)*g.width+Math.floor(g.width/2));
  el('filledView').hidden=el('depthView').hidden=el('deepest').hidden=true;
  pressed('fillEdges',false);pressed('fillProtect',false);
  fillHistory=[];el('fillStats').textContent='';
  el('fillProtect').textContent=sampleGrid?'Preserve lake':'Preserve selected pixel';
  el('fillPrompt').textContent=sampleGrid?'Crater Lake has no surface outlet. Compare keeping its center as a sink with filling every depression to an edge path.':
   'Treat the selected pixel as an internal endpoint only when independent evidence supports it. Each run starts from the original grid.';
  selectedPixel=Math.floor(g.height/2)*g.width+Math.floor(g.width/2);
  el('demMost').hidden=el('demNext').hidden=true;el('demAccum').disabled=true;
  el('demRunStatus').textContent='Run D8 to trace downhill flow on the original elevations.';
  el('demMap').hidden=el('demInfo').hidden=el('demDownload').hidden=false;
  el('demCredit').hidden=!!file;
  el('demTitle').textContent=file?file.name:'Crater Lake';
  el('demSize').textContent=g.width+' × '+g.height+' · '+metres(g.size)+' cells · EPSG:'+g.epsg;
  setDemLayer(false);
  el('demExplanation').textContent='Each pixel covers '+(g.size*g.size).toLocaleString('en-US')+' m². Its center is '+metres(g.size/2)+' east and south of its upper-left corner.';
  el('demBounds').textContent='Grid edges · '+metres(g.west)+' to '+metres(g.east)+' E · '+metres(g.south)+' to '+metres(g.north)+' N.';
  el('demMissing').textContent=g.count.toLocaleString('en-US')+' valid · '+(g.values.length-g.count)+' missing · NoData marker '+(g.noData??'not set');
  el('demStatus').textContent='';
 }catch(error){
  if(ticket===elevationRead)el('demStatus').textContent='Cannot open grid. '+error.message+(dem?' Previous grid retained.':'');
 }finally{if(ticket===elevationRead){
  el('resolveFlats').disabled=el('demRun').disabled=el('fillEdges').disabled=false;
  el('fillProtect').disabled=!sampleGrid&&!dem?.valid[selectedPixel];
 }}
}
async function openElevationWorkspace(){
 switchMap(false);setQueue(false);el('valleys').hidden=true;el('elevation').hidden=false;
 document.querySelector('footer').hidden=true;
 pressed('openElevation',true);pressed('learn',false);pressed('analyze',false);
 el('demTitle').focus({preventScroll:true});window.scrollTo(0,0);
 if(!dem)await loadElevation(null);
}
elevationButton.onclick=openElevationWorkspace;
el('demFile').onchange=e=>{const file=e.target.files[0];e.target.value='';if(file)loadElevation(file)};
el('demSample').onclick=()=>loadElevation(null);
el('demDownload').onclick=()=>downloadCase('crater-lake.tif','image/tiff',sampleBytes());
el('demMiddle').onclick=()=>selectPixel(Math.floor(dem.height/2)*dem.width+Math.floor(dem.width/2));
el('demPeak').onclick=()=>selectPixel(dem.peak);
el('demCorner').onclick=()=>selectPixel(0);
el('demCanvas').onclick=e=>{
 const box=e.target.getBoundingClientRect();
 const row=Math.min(dem.height-1,Math.floor(viewY+(e.clientY-box.top)*dem.height/box.height/demZoom));
 const col=Math.min(dem.width-1,Math.floor(viewX+(e.clientX-box.left)*dem.width/box.width/demZoom));
 selectPixel(row*dem.width+col);
};
el('demCanvas').onkeydown=e=>{
 if(!dem)return;
 const destination=mapDestination(e,selectedPixel,dem.width,dem.height);
 if(destination!==null)selectPixel(destination);
};
el('demLookup').onsubmit=e=>{
 e.preventDefault();
 try{
  const {row,col}=TerrainGrid.locate(dem,el('demX').valueAsNumber,el('demY').valueAsNumber);
  selectPixel(row*dem.width+col);el('demStatus').textContent='';
 }catch(error){el('demStatus').textContent=error.message}
};
// Tasks change the controls, leaving the grid, routing worker and drafts in place.
for(const button of el('demTasks').querySelectorAll('button')){
 button.onclick=()=>{
  el('demMapTask').textContent=button.textContent;
  if(button.id!=='taskRouting'){TerrainStudy.leave();MonteLab.leave()}
  for(const item of el('demTasks').querySelectorAll('button')){
   pressed(item.id,item===button);
   el(item.getAttribute('aria-controls')).hidden=item!==button;
  }
  if(button.id==='taskChallenge')el('scenarioLab').open=true;
  if(button.id==='taskExport')el('gisPanel').open=true;
  el('demTasks').scrollIntoView({block:'nearest'});
 };
}
