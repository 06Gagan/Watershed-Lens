// Use validated saved entries only. Never quote a report's free-text reason.
const InvestigationBrief=(()=>{
 const singleLine=value=>String(value).replace(/[\u0000-\u001f\u007f-\u009f\u2028-\u202e\u2066-\u2069]/g,' ').trim();
 const number=value=>String(Number(value.toPrecision(7)));
 function describe(letter,{label,report:r}){
  const {grid:g,point:p,evidence:e,overlap:o}=r;
  const cell=i=>'row '+(Math.floor(i/g.width)+1)+', column '+(i%g.width+1);
  const lines=[letter+' · '+singleLine(label),
   'Decision · '+r.outcome+' · '+r.survivors+' of '+r.total+' candidates remain · '+r.uncertain+' uncertain',
   r.origin+(r.stationId?' · '+singleLine(r.stationId):'')+' · '+p.east+' m E, '+p.north+' m N · EPSG:'+g.epsg,
   'Radius '+r.radiusM+' m · minimum area '+r.minAreaKm2+' km² ('+r.minCells+' cells)'];
  if(r.stationId)lines.push('Reported station area · '+(r.reportedAreaKm2===null?'unknown':r.reportedAreaKm2+' km²'));
  lines.push((e.simulated?'Simulated area filter':'Area filter')+' · '+(e.area===null?'unused':e.area+' km² ±'+e.tolerance+'%'),
   'Required upstream cell · '+(e.source===null?'unused':cell(e.source)));
  for(const [key,title] of [['nearest','Nearest'],['largest','Largest'],['winner','Evidence match']]){
   const c=r.candidates.find(candidate=>candidate.index===r[key]);
   if(c)lines.push(title+' · '+cell(c.index)+' · '+number(c.distanceM)+' m away · '+c.cells+' cells · '+
    number(c.areaKm2)+' km²'+(c.boundary?' · incomplete upstream coverage':''));
  }
  if(o)lines.push('Nearest vs largest · '+o.shared+' shared cells of '+o.union+' in the union');
  if(r.ties>1)lines.push(r.ties+' equally near centers. Ties favor larger area, then earlier row and column.');
  if(r.clipped)lines.push('The search extends beyond the grid.');
  if(r.noData)lines.push('The search includes missing terrain.');
  if(r.truncated)lines.push('The saved list contains '+r.candidates.length+' of '+r.total+' candidates. Totals cover the full search.');
  lines.push(g.source+' · '+g.width+' × '+g.height+' · '+g.size+' m cells · northwest corner '+g.west+' m E, '+g.north+' m N',
   'Terrain SHA-256 · '+(g.datasetId||'unknown'),
   'D8 · '+r.surface+(r.resolveFlats?' · resolved flats':' · strict descent'));
  return lines;
 }
 function create(projectName,entryA,entryB=null){
  const a=entryA.report,b=entryB?.report??null;
  const lines=['Watershed Lens · Investigation report','Project · '+(singleLine(projectName)||'Untitled'),'',
   ...describe('A',entryA)];
  if(b){
   const result=DatasetComparison.compare(a,b);
   lines.push('',...describe('B',entryB),'','COMPARISON',result.summary,...result.warnings);
   for(const row of result.rows){
    if(row.change!=='—'&&/^[+-]/.test(row.change))lines.push(row.label+' (B − A) · '+row.change);
   }
  }
  lines.push('','REVIEW FLAGS');
  const flags=InvestigationFlags.scan(a,b);
  if(!flags.length)lines.push('No screening rules triggered. Check the location independently.');
  for(const f of flags)lines.push('['+f.level+'] '+f.title,'  '+f.evidence,'  '+f.action);
  lines.push('','REPRODUCIBILITY',
   'Rows and columns start at 1. Contributing cell counts include the outlet. Drainage area does not measure discharge.',
   'This summary uses saved measurements. To rerun, retain the project JSON and original terrain, check its fingerprint where available and repeat the settings above.',
   'A model match cannot confirm a field location. Verify it against independent station records.');
  return lines.join('\n');
 }
 return {create};
})();
