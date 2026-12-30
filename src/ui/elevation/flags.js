// Screen validated snapshots. These rules identify checks to make, never a new outlet.
const InvestigationFlags=(()=>{
 const number=x=>Number(x.toPrecision(7));
 function scan(report,other=null){
  const flags=[];
  function add(level,title,evidence,action){flags.push({level,title,evidence,action})}
  function inspect(r,label){
   const limit=(title,evidence,action)=>add('Limit',label+title,evidence,action);
   const review=(title,evidence,action)=>add('Review',label+title,evidence,action);
   const e=r.evidence;
   if(r.clipped||r.noData){
    const gaps=[r.clipped&&'the grid edge',r.noData&&'missing terrain'].filter(Boolean);
    limit('Incomplete search',r.radiusM+' m search reaches '+gaps.join(' and ')+'.',
     'Repeat with continuous coverage before choosing a center.');
   }
   if(r.truncated)limit('Shortened candidate list',r.candidates.length+' of '+r.total+' rows saved.',
    'Use the reported totals. Rerun the search to inspect omitted cells.');
   if(e.simulated)limit('Teaching assumption',e.area+' km² reference area is simulated.',
    'Use independent observations for a real station.');
   if(e.area!==null){
    // Cell rounding can make the smallest attainable area exceed the evidence range.
    const minimum=r.minCells*(r.grid.size*r.grid.size)/1e6;
    if((minimum-e.area)/e.area*100>e.tolerance+1e-10)
     review('Area constraints cannot overlap',r.minCells+' cells require at least '+number(minimum)+
      ' km². Reference area is '+e.area+' km² ±'+e.tolerance+'%.',
      'Check the area units, grid resolution and stream threshold before changing the radius.');
   }
   if(!r.total){
    review('No qualifying center','0 candidates within '+r.radiusM+' m at a minimum of '+r.minAreaKm2+' km².',
     'Verify the point and threshold. A wider search can cross a divide.');
    return;
   }
   const affected=r.candidates.filter(c=>c.boundary&&[r.nearest,r.largest,r.winner].includes(c.index));
   if(r.uncertain||affected.length)limit('Upstream coverage gap',
    affected.length+' distinct ranked or matched cells touch an upstream boundary.'+(r.uncertain?' '+GaugeDisplay.coverage(r.uncertain)+'.':''),
    'Extend the terrain before relying on contributing areas.');
   if(r.outcome==='conflict')review('Evidence conflict','0 of '+r.total+' candidates satisfy the supplied constraints.',
    'Check area units, tolerance and any required upstream location.');
   if(r.ties>1)review('Distance tie',r.ties+' centers share the shortest distance.',
    'Check an independent landmark before accepting the tie-break.');
   if(r.comparison?.shared===0)review('Separate modeled basins',GaugeDisplay.selected(r),
    'Verify the evidence and intended outlet before exporting.');
   else if(r.overlap.shared===0)review('Separate modeled basins','Nearest and largest share 0 of '+r.overlap.union+' upstream cells.',
    'Trace a known tributary to distinguish the basins.');
   if(r.survivors>1)review('Unresolved choice',r.survivors+' of '+r.total+' candidates remain possible.',
    e.area===null?'Check a measured drainage area and its uncertainty.':'Verify an independent upstream landmark.');
  }
  // For a radius-only change, the smaller disk must be a subset of the larger one.
  if(other&&![report,other].some(r=>r.clipped||r.noData)&&DatasetComparison.compare(report,other).radiusOnly){
   const [small,big]=report.radiusM<other.radiusM?[report,other]:[other,report];
   const counts=small.radiusM+' m · '+small.total+' candidates. '+big.radiusM+' m · '+big.total+' candidates.';
   const inner=new Map(small.candidates.map(c=>[c.index,c]));
   const inside=big.candidates.filter(c=>c.distanceM<=small.radiusM);
   // A shortened list can hide missing rows. Compare known cells and bound the rest.
   const mismatch=inside.some(c=>{
    const x=inner.get(c.index);
    return x&&(x.cells!==c.cells||x.boundary!==c.boundary||x.verdict!==c.verdict);
   });
   const distinct=new Set([...inner.keys(),...inside.map(c=>c.index)]).size;
   const omitted=big.total-big.candidates.length;
   if(mismatch||distinct>small.total||small.total>inside.length+omitted||small.survivors>big.survivors||
      (small.total&&small.nearest!==big.nearest))
    add('Review','A + B · Inconsistent nested searches',counts+' Candidate records, nearest center or survivor counts disagree.',
     'Repeat both searches from the same source before interpreting changes.');
   else if(!small.total&&big.total){
    const nearest=big.candidates.find(c=>c.index===big.nearest);
    add('Review','A + B · Radius sensitivity',counts+' Nearest center at '+number(nearest.distanceM)+' m.',
     'Check positional uncertainty before widening the search.');
   }
  }
  inspect(report,'A · ');
  if(other)inspect(other,'B · ');
  return flags;
 }
 return {scan};
})();
