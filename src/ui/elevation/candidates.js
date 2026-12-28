// The two rankings describe the search. Evidence tests every qualifying center,
// even when neither ranking places it first.
const GeoCandidates=(()=>{
 function prepare(g,flow,{area=null,tolerance=10,source=null}={}){
  if(area!==null&&(!Number.isFinite(area)||area<=0))
   throw new RangeError('Enter a positive reference area in km².');
  if(area!==null&&(!Number.isFinite(tolerance)||tolerance<0||tolerance>100))
   throw new RangeError('Area tolerance must be between 0 and 100 percent.');
  let route=null;
  if(source!==null){
   if(!Number.isInteger(source)||!g.valid[source]||flow.next?.length!==g.valid.length)
    throw new RangeError('Choose a valid routed upstream pixel.');
   // One forward trace makes membership constant-time for every candidate.
   route=new Uint8Array(g.valid.length);
   for(let i=source;i>=0;i=flow.next[i]){
    if(!g.valid[i]||route[i])throw new Error('Invalid downstream path.');
    route[i]=1;
   }
  }
  return {area,tolerance,route};
 }
 // An upstream edge or gap can hide contributing cells. An area below the
 // reference range then remains possible, but cannot confirm a match.
 function verdict(g,f,i,{area,tolerance,route}){
  if(route&&!route[i])return 'miss';
  if(area!==null){
   const measured=f.counts[i]*(g.size*g.size)/1e6;
   const delta=(measured-area)/area*100;
   const slack=1e-10;
   if(delta>tolerance+slack)return 'large';
   if(f.boundary[i])return 'partial';
   if(delta< -tolerance-slack)return 'small';
  }
  return route||area!==null?'match':'open';
 }
 function check(g,flow,i,evidence){
  if(!Number.isInteger(i)||!g.valid[i])return 'No valid candidate.';
  const e=prepare(g,flow,evidence);
  const code=verdict(g,flow,i,e);
  return {
   miss:'Excluded · the upstream trace misses this cell.',
   large:'Excluded · area above the reference range.',
   small:'Excluded · area below the reference range.',
   partial:'Uncertain · upstream extent touches an edge or gap.',
   match:e.route?(e.area===null?'Trace reaches this cell.':'Trace reaches this cell and area fits.'):'Area fits the reference range.',
   open:'No evidence applied.'
  }[code];
 }
 function compare(g,flow,mask,point,radius,evidence,visit){
  const e=prepare(g,flow,evidence);
  let largest=-1,bestDistance=Infinity,eligible=-1,survivors=0,uncertain=0;
  const search=GeoStreams.snap(g,flow,mask,point.east,point.north,radius,(i,d)=>{
   // Exact ties keep the first row-major center visited by snap.
   if(largest<0||flow.counts[i]>flow.counts[largest]||
      (flow.counts[i]===flow.counts[largest]&&d<bestDistance)){
    largest=i;bestDistance=d;
   }
   const code=verdict(g,flow,i,e);
   if(visit)visit(i,d,code);
   if(code==='large'||code==='small'||code==='miss')return;
   if(code==='partial')uncertain++;
   if(!survivors)eligible=i;
   survivors++;
  });
  const total=search.candidates;
  let winner=-1,reason;
  if(!total)reason='No qualifying stream center in the search.';
  else if(e.area===null&&!e.route)reason='Add a reference area or an upstream pixel to test the candidates.';
  else if(search.clipped||search.noData)reason='Inconclusive · the search reaches beyond available terrain.';
  else if(!survivors)reason='No candidate fits all evidence. Check the point, threshold and observations.';
  else if(survivors>1)reason='Inconclusive · multiple candidates remain possible.';
  else if(uncertain)reason='Inconclusive · an edge or gap limits the upstream area.';
  else{
   winner=eligible;
   reason='One modeled candidate fits the supplied evidence. Verify against field records.';
  }
  return {nearest:search.index,largest,eligible,total,survivors,uncertain,winner,reason};
 }
 return {compare,check,classify:(g,f,i,e)=>verdict(g,f,i,prepare(g,f,e))};
})();
