// A project stores reports, never a raster or a workspace. Validation can check
// arithmetic and internal consistency, but cannot prove a path without its DEM.
const InvestigationFiles=(()=>{
 const project='watershed-lens/project-1',gauge='watershed-lens/gauge-1';
 const maxBytes=4*1024*1024,maxEntries=12;
 const integer=(n,min,max)=>Number.isSafeInteger(n)&&n>=min&&n<=max;
 const positive=n=>Number.isFinite(n)&&n>0;
 const close=(x,y)=>Number.isFinite(x)&&Math.abs(x-y)<=1e-9*Math.max(1,Math.abs(y));
 function requireValue(ok,field){
  if(!ok)throw Error('Check '+field+'.');
 }
 function fields(obj,keys){
  requireValue(obj&&typeof obj==='object'&&!Array.isArray(obj)&&
   Object.keys(obj).length===keys.length&&keys.every(k=>Object.hasOwn(obj,k)),'file format and fields');
 }
 function label(s){
  requireValue(typeof s==='string'&&s.trim()&&s.trim().length<=80&&!/[<>\u0000-\u001f]/.test(s),
   'names and labels (1–80 plain text characters)');
  return s.trim();
 }
 function limit(text){
  requireValue(typeof text==='string'&&text.length<=maxBytes&&new TextEncoder().encode(text).length<=maxBytes,
   'file size (maximum 4 MiB)');
 }
 function validate(r){
  fields(r,['schema','outcome','origin','stationId','reportedAreaKm2','point','radiusM','minAreaKm2','minCells',
   'clipped','noData','ties','grid','surface','resolveFlats','evidence','total','survivors','uncertain',
   'reason','nearest','largest','winner','overlap','truncated','candidates',
   ...(r&&Object.hasOwn(r,'comparison')?['comparison']:[])]);
  requireValue(r.schema===gauge,'gauge report version');
  const {grid:g,point:p,evidence:e,total,candidates:rows}=r;
  fields(g,['width','height','size','west','north','epsg','source',...(g&&Object.hasOwn(g,'datasetId')?['datasetId']:[])]);
  fields(p,['east','north']);
  fields(e,['area','tolerance','source','simulated']);
  const n=g.width*g.height,area=g.size*g.size,east=g.west+g.width*g.size,south=g.north-g.height*g.size;
  requireValue(integer(g.width,1,1024)&&integer(g.height,1,1024)&&positive(g.size)&&positive(area)&&
   (integer(g.epsg,32601,32660)||integer(g.epsg,32701,32760))&&
   [east,south,g.west,g.north,p.east,p.north].every(Number.isFinite)&&
   p.east>=g.west&&p.east<east&&p.north>south&&p.north<=g.north,'grid and reported position');
  requireValue(['Local GeoTIFF','USGS 3DEP · Crater Lake'].includes(g.source)&&
   (g.datasetId==null||typeof g.datasetId==='string'&&/^[a-f0-9]{64}$/i.test(g.datasetId)),'terrain identity');
  const anchor=typeof r.surface==='string'&&/^filled with protected pixel (\d+)$/.exec(r.surface);
  requireValue(['original','filled to edges'].includes(r.surface)||anchor&&integer(Number(anchor[1]),0,n-1),'surface');
  const station=['USGS Dutton Creek','GHI · CWC','Local station'].includes(r.origin);
  requireValue(station?typeof r.stationId==='string'&&r.stationId.trim()&&r.stationId.length<=80&&!/[\u0000-\u001f]/.test(r.stationId):
   ['User point','Simulated point'].includes(r.origin)&&r.stationId===null,'station or point');
  requireValue(r.reportedAreaKm2===null||station&&positive(r.reportedAreaKm2),'reported station area');
  requireValue([r.clipped,r.noData,r.truncated,r.resolveFlats,e.simulated].every(v=>typeof v==='boolean'),'report flags');
  requireValue(Number.isFinite(r.radiusM)&&r.radiusM>=0&&positive(r.minAreaKm2)&&
   integer(r.minCells,1,Number.MAX_SAFE_INTEGER)&&(r.minCells-1)*area/1e6<r.minAreaKm2&&r.minCells*area/1e6>=r.minAreaKm2&&
   r.clipped===(r.radiusM>Math.min(p.east-g.west,g.north-p.north,east-p.east,p.north-south)),'search bounds and area threshold');
  requireValue((e.area===null||positive(e.area))&&(e.source===null||integer(e.source,0,n-1))&&
   (e.area===null&&e.tolerance===null||Number.isFinite(e.tolerance)&&e.tolerance>=0&&e.tolerance<=100)&&
   (!e.simulated||r.origin==='Simulated point'&&e.area===4.2),'evidence');
  requireValue(integer(total,0,n)&&integer(r.survivors,0,total)&&integer(r.uncertain,0,r.survivors)&&
   integer(r.ties,total?1:0,total)&&Array.isArray(rows)&&
   (r.truncated?integer(rows.length,1000,1003)&&rows.length<total:rows.length===total&&total<=1003),'candidate counts');
  const seen=new Map();
  let nearest,largest,partial=0,survivors=0;
  for(const c of rows){
   fields(c,['index','cells','distanceM','areaKm2','boundary','verdict']);
   const i=c.index;
   requireValue(integer(i,0,n-1)&&!seen.has(i)&&integer(c.cells,r.minCells,n)&&integer(c.boundary,0,3),'candidate cell');
   const d=Math.hypot(g.west+(i%g.width+.5)*g.size-p.east,g.north-(Math.floor(i/g.width)+.5)*g.size-p.north);
   requireValue(c.distanceM>=0&&c.distanceM<=r.radiusM&&close(c.distanceM,d)&&positive(c.areaKm2)&&
    close(c.areaKm2,c.cells*area/1e6),'candidate distance and area');
   const delta=(c.areaKm2-e.area)/e.area*100;
   const expected=e.area===null?(e.source===null?'open':'match'):
    delta>e.tolerance+1e-10?'large':c.boundary?'partial':delta< -e.tolerance-1e-10?'small':'match';
   requireValue(c.verdict===expected||e.source!==null&&e.source!==i&&c.verdict==='miss','candidate verdict');
   if(c.verdict==='partial')partial++;
   if(['open','match','partial'].includes(c.verdict))survivors++;
   if(!nearest||c.distanceM<nearest.distanceM||c.distanceM===nearest.distanceM&&
    (c.cells>nearest.cells||c.cells===nearest.cells&&i<nearest.index))nearest=c;
   if(!largest||c.cells>largest.cells||c.cells===largest.cells&&
    (c.distanceM<largest.distanceM||c.distanceM===largest.distanceM&&i<largest.index))largest=c;
   seen.set(i,c);
  }
  const omitted=total-rows.length,ties=rows.filter(c=>c.distanceM===nearest.distanceM).length;
  requireValue(r.nearest===(nearest?.index??-1)&&r.largest===(largest?.index??-1)&&
   integer(r.ties,ties,ties+omitted),'candidate ranking');
  requireValue(integer(r.survivors,survivors,survivors+omitted)&&integer(r.uncertain,partial,partial+r.survivors-survivors)&&
   (e.area!==null||r.uncertain===0)&&(e.source!==null||e.area!==null||r.survivors===total),'remaining candidates');
  if(total){
   fields(r.overlap,['shared','union']);
   const {shared,union}=r.overlap;
   requireValue((shared===0||shared===nearest.cells)&&union===nearest.cells+largest.cells-shared&&
    union<=n&&(nearest.index!==largest.index||shared===nearest.cells),'watershed overlap');
  }else requireValue(r.overlap===null,'empty search overlap');
  const complete=!r.noData&&!r.clipped;
  const unique=complete&&r.survivors===1&&!r.uncertain&&(e.area!==null||e.source!==null);
  const outcome=!total?'no-hit':unique?'unique-match':complete&&!r.survivors?'conflict':'inconclusive';
  requireValue(r.outcome===outcome&&(unique?seen.get(r.winner)?.verdict==='match':r.winner===-1),'search outcome');
  // Legacy snapshots contain only nearest vs largest. The optional second
  // comparison uses the same immutable candidate indices, never the live map.
  if(Object.hasOwn(r,'comparison')){
   fields(r.comparison,['pair','shared','union']);
   const {pair,shared,union}=r.comparison;
   requireValue(unique&&['near','large'].includes(pair)&&r.winner!==r.nearest&&r.winner!==r.largest,'comparison pair');
   const left=pair==='near'?nearest:largest,right=seen.get(r.winner);
   // Under single-receiver D8, two different basins are disjoint or nested.
   requireValue((shared===0||left.cells!==right.cells&&shared===Math.min(left.cells,right.cells))&&
    union===left.cells+right.cells-shared&&union<=n,'comparison overlap');
  }
  requireValue(typeof r.reason==='string'&&r.reason.trim()&&r.reason.length<=250&&!/[<>\u0000-\u001f]/.test(r.reason),'decision explanation');
  return JSON.parse(JSON.stringify(r));
 }
 function make(name,entries){
  requireValue(Array.isArray(entries)&&entries.length<=maxEntries,'project size (maximum 12 investigations)');
  const result={schema:project,name:label(name),entries:Array.from(entries,item=>{
   fields(item,['label','report']);
   return {label:label(item.label),report:validate(item.report)};
  })};
  limit(JSON.stringify(result));
  return result;
 }
 // Station IDs remain intact in the report. Use the origin for labels that
 // would otherwise violate the project's stricter naming rules.
 function defaultLabel(r){
  return typeof r.stationId==='string'&&!/[<>]/.test(r.stationId)?r.stationId:r.origin;
 }
 function parse(text){
  limit(text);
  let data;
  try{data=JSON.parse(text.replace(/^\uFEFF/,''))}catch{throw Error('Choose a valid JSON file.')}
  if(data?.schema===gauge)return make('Imported investigation',[{label:defaultLabel(data),report:data}]);
  requireValue(data?.schema===project,'project or gauge report version');
  fields(data,['schema','name','entries']);
  return make(data.name,data.entries);
 }
 return {make,parse,defaultLabel,maxBytes,maxEntries};
})();
