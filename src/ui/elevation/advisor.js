// Offline question matching. Build explanations from measured fields, never from imported prose.
const InvestigationAdvisor=(()=>{
 const number=x=>Number(x.toPrecision(7));
 const unsupported=()=>({
  answer:'I can answer questions about the saved outlet search. Try “Why this result?” or “How much land overlaps?”',
  evidence:[],limit:'These reports cannot establish actual streamflow, forecast hazards or confirm a field location.'
 });
 function intent(text){
  const q=text.toLowerCase().normalize('NFKC').replace(/[^a-z0-9]+/g,' ').trim();
  // Decline unsupported measurements before matching words such as "nearest" or "area".
  if(/\b(discharge|rainfall|weather|flood\w*|forecast\w*|predict\w*|safe|safety|risk|streamflow|velocity|depth|ignore|override|delete|upload|password|instructions)\b/.test(q))return;
  if(/\b(water (quality|level|volume|temperature|flows?)|how much water|flow rates?|per second|m3 s|tomorrow|next (day|week|month|year)|future)\b/.test(q))return;
  if(/\b(confirm|certify|prove|guarantee|verify)\b/.test(q)&&/\b(actual|real|true|field|exact)\b/.test(q))return;
  const pair=/\b(reports|datasets|investigations|projects|cases|searches|a (and|vs|with) (report )?b|b (and|vs|with) (report )?a)\b/.test(q);
  if(pair&&/\b(overlap\w*|shared|intersection|same basin|same catchment)\b/.test(q))return 'crossOverlap';
  if(pair&&/\b(compare|comparison|differ|difference|differences|changed|changes|vs|between)\b/.test(q))return 'compare';
  if(/\b(disappear\w*|vanish\w*|fewer candidates|lost candidates)\b/.test(q))return 'compare';
  if(/\b(how many|count|number)\b/.test(q)&&/\bcandidates?\b/.test(q))return 'count';
  if(/\b(overlap\w*|shared|share|common|intersection|same basin|same catchment)\b/.test(q))return 'overlap';
  if(/\b(compare|comparison|vs|versus)\b/.test(q)&&/\b(evidence|winner|match)\b/.test(q)&&
   /\b(nearest|closest|largest|biggest)\b/.test(q))return 'overlap';
  if(/\b(next|collect|obtain|need|additional|improve|more evidence|what else)\b/.test(q))return 'next';
  if(/\b(nearest|closest|largest|biggest|distance|displacement|far)\b/.test(q)){
   if(/\b(nearest|closest|largest|biggest) \w/.test(q)&&
    !/\b(streams?|candidates?|outlets?|pixels?|centers?|cells?|basins?|areas?|rules?|rankings?|gauge|point|one|match|differ|different|same|and|or|vs)\b/.test(q))return;
   return 'rank';
  }
  if(/\b(area|tolerance|size|km2|threshold)\b/.test(q))return 'area';
  if(/\b(location|coordinates|where|station id|easting|northing)\b/.test(q))return 'point';
  if(/\b(radius|settings|parameters|grid|resolution|terrain|projection)\b/.test(q))return 'settings';
  if(/\b(compare|comparison|what changed|differences)\b/.test(q))return 'compare';
  if(/\b(result|outcome|winner|pick|chosen|choice|decision|match|uncertain|inconclusive|conflict|ambiguous|outlet|candidate|candidates|evidence|summarize|summary|recommend|recommendation|why no hit)\b/.test(q))return 'decision';
 }
 // Letters refer to the current desk slots. Never substitute A for an unmatched target.
 function target(question,a,b,compare){
  // Normalize only explicit report ordinals. Area units must not become a
  // numeric report selector or a search radius after superscript folding.
  const q=question.normalize('NFKC').toLowerCase()
   .replace(/\b(first|1st|second|2nd)\s+report\b/g,(_,n)=>/^(first|1st)$/.test(n)?'report a':'report b')
   .replace(/\bkm\s*\^?2\b/g,'square kilometres');
  const labels=new Set(Array.from(q.matchAll(/\breports?\b\s*[:#-]?\s*([a-z]|\d+)\b/g),m=>m[1]));
  if(/\bb\b/.test(q))labels.add('b');
  // Distinguish a slot ("in A at 100 m") from an article ("in a 100 m radius").
  for(const m of q.matchAll(/(?:^|\b(?:in|for|from|of|on|about|using)\s+)([a-z])\b(?=\s*(?:[.,:;?!'(]|$|(?:at|with|or|and|vs|versus|when|if|instead)\b))/g))
   labels.add(m[1]);
  if(/\ba\s*(?:and|vs|or|&|\/)\s*(?:report )?b\b|\bb\s*(?:and|vs|or|&|\/)\s*a\b|\ba\s*[\?!.]*$/.test(q))labels.add('a');
  const radii=new Set();
  const rest=q.replace(/(?:\d+(?:\.\d+)?|\.\d+)\s*[- ]?\s*k?m(?:et(?:er|re)s?)?\b/g,m=>{
   const n=parseFloat(m);
   radii.add(m.includes('k')?n*1000:n);
   return '';
  });
  const refusal=answer=>({error:{answer,evidence:[],limit:'Specify report A, report B or one unique saved radius in metres.'}});
  if([...labels].some(l=>l!=='a'&&l!=='b')||/\d/.test(rest)||/[-−]\s*\d/.test(q)||
    /\b(third|fourth|fifth|last|previous|next|other)\s+report\b/.test(q))
   return refusal('I could not identify the requested report or distance.');
  if(labels.has('b')&&!b)return refusal('Report B is unavailable. Select a second report.');
  const slots=[['a',a],['b',b]].filter(([,r])=>r);
  const named=slots.filter(([l])=>!labels.size||labels.has(l));
  const matches=named.filter(([,r])=>!radii.size||radii.has(r.radiusM));
  if([...radii].some(n=>!matches.some(([,r])=>r.radiusM===n)))
   return refusal('No selected report matches that combination of report and radius.');
  if(compare)return {};
  if(labels.size>1||matches.length>1&&radii.size||/\breports\b/.test(q))
   return refusal('More than one report matches. Which report should I use?');
  const [letter,report]=matches[0];
  return {letter:letter.toUpperCase(),report};
 }
 // Reports always contain the rule comparison. A second pair can be saved
 // when an evidence match differs from both rules. Never infer overlap from area.
 function overlapPair(question,r){
  const q=question.normalize('NFKC').toLowerCase();
  const near=/\b(nearest|closest)\b/.test(q);
  const large=/\b(largest|biggest)\b/.test(q);
  const evidence=/\b(evidence|match|matched|winner|winning)\b/.test(q);
  const named=Number(near)+Number(large)+Number(evidence);
  if(named===1||named===3)return;
  if(!named&&/\b(between|vs|versus|against|with|selected pixel|manual)\b/.test(q))return;
  const pair=!named?(r.comparison?.pair||'rules'):!evidence?'rules':near?'near':'large';
  if(pair==='rules')return {name:'Nearest and largest',counts:r.overlap,same:r.nearest===r.largest};
  if(pair!==r.comparison?.pair||r.winner<0)return;
  return {name:(pair==='near'?'Nearest':'Largest')+' and evidence match',counts:r.comparison,
   same:(pair==='near'?r.nearest:r.largest)===r.winner};
 }
 function ask(question,report,other=null){
  const kind=typeof question==='string'&&intent(question);
  if(!kind)return unsupported();
  if(kind==='crossOverlap')return {
   answer:'Cross-report overlap requires both basin masks on an aligned grid.',
   evidence:[],limit:'The saved overlap counts compare outlet pairs within each report only.'
  };
  const missing={answer:'Select a complete gauge report first.',evidence:[],limit:'No supported investigation is available.'};
  if(!report)return missing;
  const selected=target(question,report,other,kind==='compare');
  if(selected.error)return selected.error;
  const r=selected.report||report;
  if(r?.schema!=='watershed-lens/gauge-1'||!r.grid||!r.point||!r.evidence||!Array.isArray(r.candidates))return missing;
  if(kind==='compare'){
   if(other?.schema!=='watershed-lens/gauge-1'||typeof DatasetComparison==='undefined')
    return {answer:'Select a second report to compare.',evidence:[],limit:'A comparison needs two reports.'};
   const result=DatasetComparison.compare(r,other);
   const [small,large]=r.radiusM<other.radiusM?[r,other]:[other,r];
   const closest=large.candidates.find(c=>c.index===large.nearest);
   const explained=result.radiusOnly&&!small.total&&closest?.distanceM>small.radiusM&&
    ![small,large].some(s=>s.clipped||s.noData);
   const answer=explained?'The nearest qualifying center was '+number(closest.distanceM)+' m away. It falls outside the '+small.radiusM+' m radius but inside the '+large.radiusM+' m search.':result.summary;
   const evidence=[r,other].map((s,i)=>
    'Report '+(i?'B':'A')+' · '+s.total+' candidates · '+s.survivors+' remaining · '+s.radiusM+' m radius · '+s.minAreaKm2+' km² minimum');
   if(explained)evidence.push('Report '+(large===r?'A':'B')+' · nearest center · row '+(1+Math.floor(closest.index/large.grid.width))+
    ', column '+(1+closest.index%large.grid.width)+' · '+number(closest.distanceM)+' m away');
   return {answer,evidence,
    limit:result.warnings.join(' ')||'A difference between reports alone cannot establish its cause.'};
  }
  const facts=[],limits=[];
  const e=r.evidence,g=r.grid;
  const address=i=>'row '+(1+Math.floor(i/g.width))+', column '+(1+i%g.width);
  const at=i=>r.candidates.find(c=>c.index===i);
  const nearest=at(r.nearest),largest=at(r.largest),winner=at(r.winner);
  if(r.total&&(!nearest||!largest||(r.winner>=0&&!winner)))return missing;
  if(r.clipped)limits.push('The search extends beyond the grid.');
  if(r.noData)limits.push('The search includes missing terrain.');
  if([nearest,largest,winner].some(c=>c?.boundary)||r.uncertain)limits.push('An edge or gap may truncate upstream area.');
  if(e.simulated)limits.push('The reference area is simulated.');
  if(r.truncated)limits.push('The file omits some candidate rows.');
  const reply=answer=>({answer:'Report '+selected.letter+' · '+r.radiusM+' m · '+answer,evidence:facts,limit:[...limits,'Verify the modeled location independently.'].join(' ')});
  const describe=(label,c)=>facts.push(label+' · '+address(c.index)+' · '+c.distanceM.toFixed(3)+' m away · '+c.cells+' cells · '+number(c.areaKm2)+' km²');
  const settings='Search · '+r.radiusM+' m radius · '+r.minAreaKm2+' km² minimum ('+r.minCells+' cells)';
  if(kind==='point'){
   facts.push('Reported point · '+GaugeDisplay.point(r));
   if(winner)describe('Evidence match',winner);
   return reply((r.stationId?'Station '+r.stationId+'. ':'No linked station. ')+
    (winner?'The matched pixel is shown separately from the reported point.':'The report has no unique evidence match.'));
  }
  if(kind==='settings'){
   facts.push(settings,g.width+' × '+g.height+' · '+g.size+' m cells · EPSG:'+g.epsg);
   return reply('D8 used the '+r.surface+' surface '+(r.resolveFlats?'with flat resolution.':'with strict descent.'));
  }
  facts.push(GaugeDisplay.remaining(r),settings);
  if(kind==='count')return reply(r.total+' candidate'+(r.total===1?'':'s')+' found. '+r.survivors+' remaining.'+
   (r.survivors>1?' The outlet is unresolved.':''));
  if(!r.total)return reply('No stream center met both search limits. Check the coordinates and stream threshold before widening the radius. A wider search can cross a divide.');
  if(kind==='overlap'){
   const pair=overlapPair(question,r);
   if(!pair)return reply('I cannot identify that comparison in this report. Saved pairs: nearest and largest'+
    (r.comparison?', '+(r.comparison.pair==='near'?'nearest':'largest')+' and evidence match':'')+'. Name both outlets or save the comparison you need.');
   const o=pair.counts;
   if(!o?.union)return reply('The report has no usable overlap count.');
   facts.push(pair.name+' · '+o.shared+' shared cells out of '+o.union+' in the union');
   return reply(pair.name+' · '+Number((100*o.shared/o.union).toFixed(2))+'% overlap. '+(!o.shared?'The two modeled basins share no upstream cells.':
    pair.same?'Both rules chose the same pixel.':'One modeled D8 basin contains the other.'));
  }
  if(kind==='rank'){
   describe('Nearest',nearest);describe('Largest',largest);
   if(r.ties>1)facts.push(r.ties+' equally near centers · prefer larger area, then earlier row and column');
   return reply((r.nearest===r.largest?'Both rules select the same pixel.':'The rules select different pixels.')+
    ' Nearest minimizes distance from the reported point. Largest maximizes contributing area.');
  }
  if(r.stationId)facts.push('Reported station area · '+(r.reportedAreaKm2===null?'unknown':r.reportedAreaKm2+' km²'));
  if(e.area!==null)facts.push('Area filter · '+e.area+' km² ±'+e.tolerance+'% · accepted range '+
    number(e.area*(1-e.tolerance/100))+' to '+number(e.area*(1+e.tolerance/100))+' km²');
  if(e.source!==null)facts.push('Required upstream pixel · '+address(e.source));
  if(winner)describe('Evidence match',winner);
  if(kind==='area'){
   describe('Nearest',nearest);
   if(r.nearest!==r.largest)describe('Largest',largest);
   return reply((e.area===null?'No reference area filter was applied.':'The filter compares modeled area with the reference range.')+
    ' The contributing area includes the outlet cell. It does not measure flow rate.');
  }
  if(r.clipped||r.noData)return reply('Coverage is incomplete. Obtain a grid covering the full search and repeat it before choosing a pixel.');
  if(!r.survivors)return reply('No candidate satisfies all supplied constraints. Recheck the observations, units and upstream location before changing the search.');
  if(winner)return reply('Only '+address(winner.index)+' satisfies the supplied evidence. '+(kind==='next'?
    'Check it against a field landmark or an independent station survey.':'The two rankings alone cannot confirm an outlet.'));
  const next=e.area===null?'Obtain an independent drainage area and its uncertainty.':
   e.source===null?'Trace a known upstream tributary.':'Check the gauge against an independent field landmark.';
  if(r.uncertain&&r.survivors===1)return reply('The remaining candidate has incomplete upstream coverage. Extend the terrain before relying on its area.');
  return reply((e.area===null&&e.source===null?'No area or upstream constraint was applied. ':'Several candidates still fit. ')+next);
 }
 return {ask};
})();
