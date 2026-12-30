// Only completed searches can be exported. Keep the snapshot independent of the cursor.
const GeoReport=(()=>{
 const panel=el('geoReport'),preview=el('geoPreview');
 let snapshot=null;
 const limits=el('geoLimits');
 function assessment(s){
  const source=s.origin==='Simulated point'||s.evidence.simulated?'Practice scenario.':
   s.reportedAreaKm2!=null?'Station area available.':'No published area supplied with the point.';
  const gap=s.clipped||s.noData||s.uncertain||s.candidates.some(c=>c.boundary&&[s.nearest,s.largest,s.winner].includes(c.index));
  return source+' '+(gap?'Coverage limited. Check edges and gaps. ':
   s.winner>=0?'One modeled match. ':'No confirmed match. ')+
   'No independent boundary checked for this search. Verify the location separately.';
 }
 function clear(){
  limits.hidden=true;limits.textContent='';
  snapshot=null;panel.hidden=true;preview.textContent='';
  ProjectDesk.current(null);
 }
 function summarize(s){
  const {grid:g,evidence:e,overlap:o}=s;
  const address=i=>'row '+(1+Math.floor(i/g.width))+', column '+(1+i%g.width);
  const label=i=>{
   if(i<0)return 'None';
   const c=s.candidates.find(v=>v.index===i);
   return address(i)+' · '+c.distanceM.toFixed(3)+' m away · '+c.cells+' cells · '+Number(c.areaKm2.toPrecision(7))+' km²'+
    (c.boundary?' · upstream extent incomplete':'');
  };
  const lines=['Watershed Lens · Gauge investigation',s.reason,
   'Evidence match · '+label(s.winner),
   GaugeDisplay.remaining(s),'',
   'POINT AND SEARCH',s.origin+(s.stationId?' · '+s.stationId:''),
   GaugeDisplay.point(s),
   'Radius '+s.radiusM+' m · Minimum '+s.minAreaKm2+' km² ('+s.minCells+' cells)',
   'Nearest · '+label(s.nearest),'Largest · '+label(s.largest)];
  if(s.comparison)lines.push('Selected · '+GaugeDisplay.selected(s));
  if(o)lines.push('Nearest vs largest · '+o.shared+' shared cells of '+o.union+' in the union ('+
   Number((100*o.shared/o.union).toPrecision(4))+'%)',
   !o.shared?'Separate upstream areas.':s.nearest===s.largest?'Both rules chose the same cell.':'One basin contains the other.');
  if(s.clipped)lines.push('The search extends beyond this grid.');
  if(s.noData)lines.push('The search includes missing terrain.');
  if(s.ties>1)lines.push(s.ties+' cells tie for nearest. Prefer larger area, then earlier row and column.');
  lines.push('','EVIDENCE');
  if(s.stationId)lines.push('Station area on transfer · '+(s.reportedAreaKm2===null?'unknown':s.reportedAreaKm2+' km²'));
  lines.push((e.simulated?'Simulated area':'Area filter')+' · '+(e.area===null?'unused':e.area+' km² ±'+e.tolerance+'%'),
   'Required upstream point · '+(e.source===null?'unused':address(e.source)),
   '','TERRAIN',g.source+' · '+g.width+' × '+g.height+' · '+g.size+' m cells',
   'D8 · '+s.surface+(s.resolveFlats?' · resolve flats':' · strict descent')+' · counts include each outlet',
   'Modeled drainage area is not measured discharge. Check the location against independent records.');
  if(s.truncated)lines.push('JSON contains a subset of candidates. All candidates were evaluated.');
  return lines.join('\n');
 }
 function collect({g,f,p,r,settings,isExample}){
  const {station,...search}=settings;
  // Bound memory on large imported DEMs. Always include all three named picks.
  const rows=new Map();
  function add(index,distanceM,verdict){
   const cells=f.counts[index];
   rows.set(index,{index,distanceM,cells,areaKm2:cells*(g.size*g.size)/1e6,boundary:f.boundary[index],verdict});
  }
  function visit(i,d,code){
   if(rows.size<1000)add(i,d,code);
  }
  function publish(a,e,trial,overlap,comparison=null){
   for(const i of [a.nearest,a.largest,a.winner]){
    if(i<0||rows.has(i))continue;
    const {x,y}=TerrainGrid.center(g,Math.floor(i/g.width),i%g.width);
    add(i,Math.hypot(x-p.east,y-p.north),GeoCandidates.classify(g,f,i,e));
   }
   const {width,height,west,north,size,epsg}=g;
   const origin=station?{dutton:'USGS Dutton Creek',selected:'GHI · CWC',manual:'Local station'}[station.origin]:
    isExample?'Simulated point':'User point';
   const outcome=!a.total?'no-hit':a.winner>=0?'unique-match':!a.survivors&&!search.clipped&&!search.noData?'conflict':'inconclusive';
   snapshot={
    outcome,
    schema:'watershed-lens/gauge-1',origin,stationId:station?.id??null,reportedAreaKm2:station?.area??null,
    point:{east:p.east,north:p.north},radiusM:r,...search,
    grid:{width,height,west,north,size,epsg,datasetId:g.datasetId??null,source:sampleGrid?'USGS 3DEP · Crater Lake':'Local GeoTIFF'},
    surface:!conditioned?'original':flood.anchor<0?'filled to edges':'filled with protected pixel '+flood.anchor,
    resolveFlats:!!f.steps,evidence:{...e,tolerance:e.area===null?null:e.tolerance,simulated:trial},
    total:a.total,survivors:a.survivors,uncertain:a.uncertain,reason:a.reason,
    nearest:a.nearest,largest:a.largest,winner:a.winner,overlap,
    ...(comparison?{comparison}:{}),
    truncated:rows.size<a.total,candidates:Array.from(rows.values())
   };
   limits.textContent=assessment(snapshot);limits.hidden=false;
   preview.textContent=summarize(snapshot)+'\n'+limits.textContent;
   panel.hidden=false;
   ProjectDesk.current(snapshot);
  }
  return {visit,publish};
 }
 el('geoText').onclick=()=>{
  if(snapshot)downloadCase('gauge-investigation.txt','text/plain;charset=utf-8',preview.textContent);
 };
 el('geoJson').onclick=()=>{
  if(snapshot)downloadCase('gauge-investigation.json','application/json',JSON.stringify(snapshot,null,2));
 };
 return {clear,collect};
})();
