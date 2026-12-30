// Compare validated gauge reports. Never subtract raster indexes or infer that
// two equal areas cover the same land. The order of the inputs is significant.
const DatasetComparison=(()=>{
 const number=n=>String(Number(n.toPrecision(7)));
 const id=g=>/^[a-f0-9]{64}$/i.test(g.datasetId||'')?g.datasetId.toLowerCase():null;
 const cell=(s,i)=>i==null||i<0?'None':'Row '+(Math.floor(i/s.grid.width)+1)+', column '+(i%s.grid.width+1);
 function compare(a,b){
  const rows=[],warnings=[];
  const ga=a.grid,gb=b.grid;
  const aligned=['epsg','width','height','size','west','north'].every(k=>ga[k]===gb[k]);
  const samePoint=ga.epsg===gb.epsg&&a.point.east===b.point.east&&a.point.north===b.point.north;
  const sameStation=a.stationId===b.stationId&&a.origin===b.origin;
  const known=!!(id(ga)&&id(gb)),sameFile=known&&id(ga)===id(gb);
  const sameSite=samePoint&&sameStation;
  const comparable=sameSite&&aligned&&known;
  if(!sameStation)warnings.push('Station IDs or point origins differ. Treat these as separate investigations.');
  if(!samePoint)warnings.push(ga.epsg!==gb.epsg?'Coordinate systems differ. The reports alone cannot establish the same location.':
   'Reported coordinates differ. Distances use different starting points.');
  if(!aligned)warnings.push('Grid geometry differs. Row and column labels are local to each grid.');
  if(!known)warnings.push('Terrain identity is unknown in at least one report. Matching labels and grid dimensions cannot establish the same DEM.');
  else if(!sameFile)warnings.push('Dataset fingerprints differ. Aligned cells can still have different elevations or missing data.');
  if(a.clipped||b.clipped||a.noData||b.noData)warnings.push('At least one search crosses a grid edge or encounters missing terrain. Candidate coverage may be incomplete.');
  if(a.truncated||b.truncated)warnings.push('At least one candidate list is shortened. Totals use the complete searches.');
  if(a.evidence.simulated||b.evidence.simulated)warnings.push('The simulated area is a teaching assumption. Check field observations separately.');
  const changes=[];
  if(a.radiusM!==b.radiusM)changes.push('radius');
  if(a.minAreaKm2!==b.minAreaKm2)changes.push('stream threshold');
  if(a.surface!==b.surface||a.resolveFlats!==b.resolveFlats)changes.push('terrain processing');
  if(['area','source','simulated'].some(k=>a.evidence[k]!==b.evidence[k])||
    (a.evidence.area!=null&&a.evidence.tolerance!==b.evidence.tolerance))changes.push('evidence');
  if(changes.length>1||changes.length&&!sameFile)
   warnings.push('Several inputs may differ. Change one setting at a time to isolate its effect.');
  const comparison=comparable?'Changes show B minus A.':'Side by side only. Result differences are withheld.';
  const summary=comparison+(changes.length?' Changed settings include '+changes.join(', ')+'.':'')+
   (a.outcome!==b.outcome?' Decision changed from '+a.outcome+' to '+b.outcome+'.':' Both outcomes are '+a.outcome+'.');
  function add(label,x,y,change){
   rows.push({label,a:x,b:y,change:change??(x===y?'Same':'Different')});
  }
  function metric(label,x,y,unit='',allow=comparable){
   const display=n=>n==null?'—':number(n)+unit;
   let change='—';
   if(allow&&x!=null&&y!=null){
    const d=y-x;
    change=d===0?'Same':(d>0?'+':'')+number(d)+unit;
   }
   add(label,display(x),display(y),change);
  }
  add('Decision',a.outcome,b.outcome);
  metric('Stream candidates',a.total,b.total);
  metric('Remaining candidates',a.survivors,b.survivors);
  metric('Area checks limited by coverage',a.uncertain,b.uncertain);
  let partial=false;
  for(const [key,title] of [['nearest','Nearest'],['largest','Largest'],['winner','Evidence match']]){
   const x=a.candidates.find(c=>c.index===a[key]),y=b.candidates.find(c=>c.index===b[key]);
   const mark=(s,c)=>cell(s,c?.index)+(c?.boundary?' · incomplete coverage':'');
   add(title,mark(a,x),mark(b,y),!comparable||!x||!y?'—':x.index===y.index?'Same cell':'Different cell');
   if(!x&&!y)continue;
   const gap=!!(x?.boundary||y?.boundary);
   partial=partial||gap;
   metric(title+' distance',x?.distanceM,y?.distanceM,' m');
   metric(title+' upstream area',x?.areaKm2,y?.areaKm2,' km²',comparable&&!gap);
  }
  if(partial)warnings.push('An upstream basin touches an edge or gap. Its area difference is withheld.');
  const overlap=s=>s.overlap?number(100*s.overlap.shared/s.overlap.union)+'% ('+s.overlap.shared+'/'+s.overlap.union+')':'—';
  add('Nearest vs largest overlap',overlap(a),overlap(b),'Within each report');
  if(a.comparison||b.comparison)add('Selected evidence comparison',
   a.comparison?GaugeDisplay.selected(a):'—',b.comparison?GaugeDisplay.selected(b):'—','Within each report');
  add('Point origin',a.origin,b.origin);
  add('Station ID',a.stationId??'None',b.stationId??'None');
  add('Reported point',GaugeDisplay.point(a),GaugeDisplay.point(b),ga.epsg!==gb.epsg?'Different CRS':samePoint?'Same':'Different');
  const grid=g=>'EPSG:'+g.epsg+' · '+g.width+' × '+g.height+' · '+g.size+' m · NW '+g.west+' E, '+g.north+' N';
  add('Grid',grid(ga),grid(gb),aligned?'Aligned':'Different grid');
  add('Terrain',ga.source,gb.source,!known?'Identity unknown':sameFile?'Same fingerprint':'Different files');
  const surface=s=>s.surface+(s.resolveFlats?' · resolved flats':' · strict descent');
  add('Surface and routing',surface(a),surface(b));
  metric('Radius',a.radiusM,b.radiusM,' m',true);
  metric('Minimum area',a.minAreaKm2,b.minAreaKm2,' km²',true);
  metric('Reported station area',a.reportedAreaKm2,b.reportedAreaKm2,' km²',sameSite);
  const area=e=>e.area==null?'Unused':number(e.area)+' km² ±'+number(e.tolerance)+'%'+(e.simulated?' · simulated':'');
  add('Area evidence',area(a.evidence),area(b.evidence));
  add('Upstream evidence',cell(a,a.evidence.source),cell(b,b.evidence.source),comparable?undefined:'—');
  return {summary,warnings,rows,radiusOnly:comparable&&sameFile&&changes.length===1&&changes[0]==='radius'};
 }
 return {compare};
})();

// Round only for readers. Comparisons and replay always use the stored numbers.
const GaugeDisplay=(()=>{
 function point(r){
  const dutton=r.origin==='USGS Dutton Creek'&&r.stationId==='USGS-425327122100600';
  const coordinate=n=>n.toFixed(dutton?0:3);
  return coordinate(r.point.east)+' m E · '+coordinate(r.point.north)+' m N · EPSG:'+r.grid.epsg+
   (dutton?' · rounded to metres · USGS source accuracy ±1 arcsecond':'');
 }
 const coverage=n=>n+' area check'+(n===1?'':'s')+' limited by incomplete coverage';
 function remaining(r){
  return r.survivors+' of '+r.total+' candidates remain'+(r.survivors>1?' · outlet unresolved':'')+
   ' · '+(r.evidence.area===null?'no reference area tested':coverage(r.uncertain));
 }
 function selected({comparison:{pair,shared,union}}){
  return (pair==='near'?'Nearest':'Largest')+' vs evidence match · '+shared+' shared cells of '+union+
   ' in the union ('+Number((100*shared/union).toPrecision(4))+'%)';
 }
 return {point,coverage,remaining,selected};
})();
