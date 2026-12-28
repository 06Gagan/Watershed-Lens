// Keep the reported location independent of both the main cursor and the proposal.
const GeoLab=(()=>{
 const panel=el('geoLab'),canvas=el('geoMap'),mode=el('geoMode');
 const x=el('geoX'),y=el('geoY'),result=el('geoResult'),inspect=el('geoInspect');
 let grid,point=null,pick=null,network=null,lastFlow,lastArea,submitted=false;
 const gps=()=>mode.value==='gps';
 let simulated=false,station=null;
 function detach(){
  simulated=false;
  station=null;
  el('linkStatus').textContent='';
  el('geoStationName').textContent='';
  GeoDecision.reset();
 }
 function link({east,north,area,id}){
  detach();
  station={id,area,origin:el('linkChoice').value};
  mode.value='utm';labels();x.value=east;y.value=north;
  el('geoStationName').textContent='Linked point · '+id+(area==null?' · No published area supplied':' · Reference '+area+' km²');
  GeoDecision.reset(area);
  search(true);
 }
 const fixed=n=>Number(n.toFixed(8));
 function labels(){
  el('geoFirst').textContent=gps()?'Latitude (°)':'Easting (m)';
  el('geoSecond').textContent=gps()?'Longitude (°)':'Northing (m)';
 }
 function coords(p){
  let label=metres(p.east)+' E · '+metres(p.north)+' N';
  if(grid.epsg===32610){
   try{
    const {lat,lon}=GeoProjection.inverse(p.east,p.north);
    label+=' · '+lat.toFixed(6)+'°, '+lon.toFixed(6)+'°';
   }catch{} // Some projected TIFF extents are outside the geographic input domain.
  }
  return label;
 }
 function setFields(p){
  let pair;
  if(gps()){
   try{const g=GeoProjection.inverse(p.east,p.north);pair=[g.lat,g.lon]}
   catch{mode.value='utm'}
  }
  labels();
  [x.value,y.value]=(pair||[p.east,p.north]).map(fixed);
 }
 function center(i){
  const c=TerrainGrid.center(grid,Math.floor(i/grid.width),i%grid.width);
  return {east:c.x,north:c.y};
 }
 function read(){
  const a=x.valueAsNumber,b=y.valueAsNumber;
  if(!Number.isFinite(a)||!Number.isFinite(b))throw Error('Enter both coordinates.');
  const p=gps()?GeoProjection.forward(a,b):{east:a,north:b};
  const {row,col}=TerrainGrid.locate(grid,p.east,p.north);
  if(!grid.valid[row*grid.width+col])throw Error('Reported point falls on NoData. Choose a surveyed pixel.');
  return p;
 }
 function draw(){
  GeoMap.draw(canvas,grid,network?.mask||null,point,pick);
  const radius=el('geoRadius').valueAsNumber;
  const zoom=network&&point&&radius>0&&radius<Math.max(grid.width,grid.height)*grid.size*.4;
  el('geoDetail').hidden=!zoom;
  if(zoom){
   el('geoWindow').textContent='Search circle · '+metres(radius)+' radius';
   GeoMap.draw(el('geoZoom'),grid,network.mask,point,pick,radius);
  }
  inspect.hidden=pick===null;
  el('geoLayer').textContent='EPSG:'+grid.epsg+' · '+metres(grid.size)+' cells · Original relief'+
   (network?'\n'+(conditioned?'Filled':'Raw')+' D8'+(demFlow.steps?' with flats':'')+' · ≥ '+network.minCells+' contributing cells · '+network.total.toLocaleString('en-US')+' stream cells':'');
 }
 function clear(text,error=false){
  GeoDecision.clear();
  point=pick=network=null;
  result.textContent=text;
  result.toggleAttribute('data-error',error);
  if(panel.open)draw();
  inspect.hidden=true;
 }
 function search(run=false){
  GeoDecision.clear();
  submitted=true;
  pick=null;point=null;
  result.removeAttribute('data-error');
  try{
   point=read();
   const area=el('geoArea').valueAsNumber,radius=el('geoRadius').valueAsNumber;
   if(!(area>0)||!(radius>=0))throw Error('Enter a positive area and a radius of zero or more.');
   if(!demFlow){
    network=null;
    result.textContent='Waiting for D8. Select Find nearest stream to run or retry.';
    draw();
    if(run&&!activeRoute&&!el('demRun').disabled)startRouting();
    return;
   }
   if(!network||lastFlow!==demFlow||lastArea!==area){
    network=GeoStreams.extract(grid,demFlow,area);
    lastArea=area;lastFlow=demFlow;
   }
   const s=GeoStreams.snap(grid,demFlow,network.mask,point.east,point.north,radius);
   const lines=['Reported · '+coords(point)];
   if(s.index<0)lines.push('No stream cell within '+metres(radius)+'. Check the minimum area and search radius.');
   else{
    pick=s.index;
    lines.push('Suggested · Row '+(1+Math.floor(pick/grid.width))+' · Column '+(pick%grid.width+1),
     coords(center(pick)),metres(s.distance)+' displacement · '+Number(s.areaKm2.toPrecision(6))+' km² upstream · '+s.candidates+' candidate cells');
    if(s.ties>1)lines.push(s.ties+' equally near. Prefer larger area, then earlier row and column.');
   }
   if(s.clipped||s.noData)lines.push('Search incomplete · '+[s.clipped?'grid edge':'',s.noData?'missing data':''].filter(Boolean).join(' and ')+'.');
   if(s.boundary)lines.push('Upstream area may be truncated by '+[s.boundary&1?'a grid edge':'',s.boundary&2?'NoData':''].filter(Boolean).join(' and ')+'.');
   result.textContent=lines.join('\n');
   draw();
   GeoDecision.show(grid,demFlow,network.mask,point,radius,simulated,
    {station,minAreaKm2:area,minCells:network.minCells,clipped:s.clipped,noData:s.noData,ties:s.ties});
  }catch(e){submitted=false;clear(e.message,true)}
 }
 function example(){
  detach();simulated=true;
  mode.value='gps';labels();
  x.value=42.900270;y.value=-122.050825;
  el('geoArea').value=1;el('geoRadius').value=300;
 }
 function refresh(){
  if(!dem)return;
  if(grid!==dem){
   grid=dem;submitted=false;lastFlow=null;
   detach();GeoStation.reset(grid);
   el('geoExample').hidden=!sampleGrid;
   mode.querySelector('[value=gps]').disabled=grid.epsg!==32610;
   el('geoIntro').textContent=sampleGrid?'Compare a simulated GPS point with a real stream station on USGS terrain. The diamond marks the nearest eligible center.':
    'Use your terrain’s projected coordinates'+(grid.epsg===32610?' or WGS 84 latitude and longitude':'')+'. The diamond marks the nearest eligible center.';
   if(sampleGrid)example();
   else{mode.value='utm';setFields(center(selectedPixel))}
   clear('Choose Find nearest stream to calculate D8 if needed.');
  }
  if(!panel.open){network=lastFlow=null;return}
  if(submitted)search();else draw();
 }
 panel.ontoggle=refresh;
 el('geoForm').onsubmit=e=>{e.preventDefault();search(true)};
 for(const input of el('geoForm').querySelectorAll('input'))input.oninput=()=>{
  if(input===x||input===y)detach();
  submitted=false;clear('Settings changed. Find the nearest stream to update.');
 };
 mode.onchange=()=>{
  detach();
  const p=point;
  if(p)setFields(p);
  else{x.value=y.value='';labels()}
  submitted=false;clear('Enter or check the new coordinates, then find the nearest stream.');
 };
 el('geoExample').onclick=()=>{example();search(true)};
 el('geoSelected').onclick=()=>{
  detach();
  // A zero-radius search must retain the exact projected cell center.
  mode.value='utm';
  const p=center(selectedPixel);
  labels();x.value=p.east;y.value=p.north;search(true);
 };
 canvas.onclick=e=>{
  const p=GeoMap.location(canvas,e,grid);
  if(p){detach();mode.value='utm';setFields(p);search(true)}
 };
 inspect.onclick=()=>{
  if(pick===null)return;
  selectPixel(pick,true);
  el('demCanvas').focus();
 };
 return {refresh,link};
})();
