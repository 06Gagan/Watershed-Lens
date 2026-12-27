const tourOrder=[];
ids.forEach(i=>tourOrder[flow.entry[i]]=i);
function explainPair(from,to,source,kinds){
 el('fromGauge').value=String(from);
 el('toGauge').value=String(to);
 const label=address;
 const upstream=D8.reaches(flow,from,to)?from:D8.reaches(flow,to,from)?to:null;
 el('relationship').textContent=from===to?'Same point · identical watersheds':
  upstream===null?'Separate watersheds · no shared cells':
  'Nested watersheds · '+label(upstream)+' feeds '+label(upstream===from?to:from);
 const witness=ids.find(i=>kinds[i]==='lost'||kinds[i]==='gained');
 el('witness').hidden=witness===undefined;
 if(witness===undefined){
  el('difference').textContent='Every drop has the same result at both points. Choose a different cell to see what changes.';
 }else{
  const gained=kinds[witness]==='gained';
  const hit=gained?to:from,miss=gained?from:to;
  const path=D8.trace(cells,witness);
  el('difference').textContent=label(witness)+' is '+kinds[witness]+'. Its path '+path.map(label).join(' → ')+
   ' reaches '+label(hit)+' and misses '+label(miss)+'.';
  el('witness').textContent='Trace from '+label(witness);
  el('witness').onclick=()=>updateCase({source:witness});
 }
 const symbol={shared:'=',lost:'−',gained:'+',outside:'·'};
 el('tour').innerHTML=tourOrder.map((i,p)=>'<span class="'+kinds[i]+(i===source?' current':'')+'"><small>'+p+'</small>'+symbol[kinds[i]]+' '+label(i)+'</span>').join('');
 const interval=i=>{
  const start=flow.entry[i],end=start+flow.counts[i]-1;
  return label(i)+' covers '+(start===end?'position '+start:'positions '+start+'–'+end)+
   (D8.reaches(flow,source,i)?' (included).':' (excluded).');
 };
 el('intervals').textContent='Drop '+label(source)+' is at position '+flow.entry[source]+'. '+interval(from)+(from===to?'':' '+interval(to));
}
function showChange(from,to,source){
 const groups=D8.compareWatersheds(flow,from,to);
 el('pair').textContent=address(from)+' ('+flow.counts[from]+') → '+address(to)+' ('+flow.counts[to]+') · contributing cells';
 const kinds=['shared','lost','gained','outside'];
 const labels=['= Shared','− Lost','+ Gained','· Outside'];
 el('groups').innerHTML=kinds.map((k,j)=>'<span class="'+k+'"><b>'+groups[k].size+'</b>'+labels[j]+'</span>').join('');
 const before=D8.reaches(flow,source,from);
 const after=D8.reaches(flow,source,to);
 const proof=(from===to?'Same point. Every contributing cell stays. ':'')+
  'The drop from '+address(source)+(before?' reaches ':' misses ')+address(from)+
  (from===to?'':(after?' and reaches ':' and misses ')+address(to))+'.';
 el('evidence').textContent=!analyzing&&stage===reflection?'E1 joins the stream below D2. The white line follows the new drop.':proof;
 return ids.map(i=>kinds.find(k=>groups[k].has(i)));
}
let stage=0,shown=false,radius=1;
const reflection=5;
const predicting=()=>!analyzing&&!shown&&(stage===2||stage===reflection);
const lessons=[
 ['Where will the drop go?','A drop lands at the top left. Follow each arrow until you reach a bridge. Which bridge will it pass?','Pine bridge','Reed bridge'],
 ['Which land feeds Pine?','Now work backwards. Imagine rain falling on every square. Which squares send a drop through Pine?','Only the stream','Both left columns','The whole valley map'],
 ['Which slope is steeper?','At B3 the height is 7. East drops 4 in one step. Southeast drops 5 across a diagonal. Which way will the drop go?','East to B4','Southeast to C4'],
 ['Will a wider search help?','A gauge measures water passing a point. Our gauge is at Pine. The dashed circle limits where the tool can look. It picks the point fed by the most land. Widen the circle by one square. What happens?','Pine still wins','Reed wins','The arrows turn'],
 ['Which bridge should you keep?','Your records come from the gauge at Pine. Which outlet represents that same land after the wider search?','Keep Pine','Move to Reed']
];
const rules=['nearest','largest','downstream'];
const pickName=i=>i===null?'None':address(i);
let lastSweep;
function setFact(source,rule){
 updateCase({
  facts:analysisCase.facts.map(f=>f.source===source?{...f,rule}:f),
  skipped:analysisCase.skipped.filter(i=>i!==source)
 });
}
function renderAdvice(result){
 const {skipped}=analysisCase;
 const title=el('adviceTitle'),reason=el('adviceReason');
 el('advice').dataset.kind=result.kind;
 el('answersNext').hidden=result.kind!=='question';
 el('skippedInfo').hidden=!skipped.length;
 el('skipList').textContent='Skipped · '+skipped.map(address).join(', ');
 switch(result.kind){
  case 'question':{
   const {source,yes,no,score}=result;
   title.textContent='Should a drop from '+address(source)+' reach the gauge?';
   el('yesNext').querySelector('span').textContent='Keep '+yes.map(address).join(', ');
   el('noNext').querySelector('span').textContent='Keep '+no.map(address).join(', ');
   reason.textContent='Either answer rules out at least '+score+' of '+(yes.length+no.length)+
    ' candidates. This is the most even split available. Ties use map order.';
   el('yesNext').onclick=()=>{setFact(source,'required');title.focus()};
   el('noNext').onclick=()=>{setFact(source,'excluded');title.focus()};
   el('skipNext').onclick=()=>{updateCase({skipped:[...skipped,source]});title.focus()};
   break;
  }
  case 'empty':
   title.textContent='The search found no eligible cells.';
   reason.textContent='Check the radius and minimum count. Evidence cannot add cells to this search.';
   break;
  case 'single':
   title.textContent=address(result.gauge)+' is the only remaining candidate.';
   reason.textContent='This depends on the terrain, search limits and answers. Verify the location against an independent record.';
   break;
  case 'conflict':
   title.textContent='Review these requirements together';
   reason.textContent=result.conflict.map(f=>address(f.source)+(f.rule==='required'?' must reach':' must miss')+' the gauge.').join(' ')+
    ' These alone rule out every eligible cell. Check the records and search limits before changing an answer.';
   break;
  case 'skipped':
   title.textContent='Only skipped questions separate the remaining gauges.';
   reason.textContent='All remaining candidates are still possible. Revisit a question or add a landmark with independent evidence.';
   break;
  case 'indistinguishable':
   title.textContent='These landmarks cannot separate the remaining gauges.';
   reason.textContent='Add a known tributary that reaches some of the candidates and misses others, or leave the choice unresolved.';
 }
}
function renderEvidence(eligible){
 const {facts,landmark}=analysisCase;
 const active=facts.some(f=>f.rule!=='unknown');
 const shown=new Set(facts.map(f=>f.source));
 for(const i of ids){
  el('landmark'+i).hidden=!shown.has(i);
  el('addFact').options[i+1].disabled=shown.has(i);
 }
 el('addFact').disabled=shown.size===ids.length;
 for(const f of facts){
  el('fact'+f.source).value=f.rule;
  pressed('proof'+f.source,landmark===f.source);
 }
 const advice=D8.adviseEvidence(flow,eligible.map(p=>p.index),facts,analysisCase.skipped);
 const {rows}=advice;
 renderAdvice(advice);
 const rejected=new Set(rows.filter(r=>r.failures.length).map(r=>r.gauge));
 const fits=rows.filter(r=>!r.failures.length).map(r=>address(r.gauge));
 const message=!rows.length?'No eligible cells. Check radius and minimum count first.':
  !active?'No constraints applied. All eligible cells remain possible.':
  !fits.length?'No eligible gauge fits every requirement. Check the evidence and search limits.':
  fits.length===1?'Only '+fits[0]+' fits the evidence in this search.':
  fits.length+' possible gauges · '+fits.join(', ')+'.';
 el('factSummary').textContent=message;
 el('factSummary').classList.toggle('conflict',!!rows.length&&!fits.length);
 el('matrixWrap').hidden=!rows.length;
 el('matrix').tHead.innerHTML='<tr><th scope="col">Gauge</th>'+
  facts.map(f=>'<th scope="col">From '+address(f.source)+'</th>').join('')+'<th scope="col">Result</th></tr>';
 const conflicts=rows.map(row=>new Set(row.failures));
 el('matrix').tBodies[0].innerHTML=rows.map((row,index)=>
  '<tr><th scope="row">'+address(row.gauge)+'</th>'+row.hits.map((hit,j)=>{
   const fails=conflicts[index].has(facts[j].source);
   return '<td'+(fails?' class="fail"':'')+'>'+(hit?'Yes':'No')+(fails?' ✕':'')+'</td>';
  }).join('')+'<td>'+(row.failures.length?'Rejected':active?'Fits':'Open')+'</td></tr>').join('');
 el('proofs').replaceChildren();
 for(const f of facts){
  const failed=rows.filter((row,index)=>conflicts[index].has(f.source)).map(row=>address(row.gauge));
  if(!failed.length)continue;
  const path=D8.trace(cells,f.source);
  const proof=document.createElement('p');
  proof.textContent=address(f.source)+(f.rule==='required'?' must reach the gauge but misses ':' must miss the gauge but reaches ')+
   failed.join(', ')+'. Path · '+path.map(address).join(' → ')+' (stop).';
  el('proofs').append(proof);
 }
 const witness=landmark===null?null:D8.trace(cells,landmark);
 el('mapProof').textContent=witness?'Tracing '+witness.map(address).join(' → ')+'.':'';
 el('mapDecision').textContent=active?message:'';
 return {rejected,witness,match:active&&advice.kind==='single'?advice.gauge:null};
}
function compareWithPin(pin,target){
 updateCase({from:pin,to:target});
 el('compareView').click();
 if(!narrowMap.matches)el('fromGauge').focus();
}
function renderRules({pin,minimum,limit,rule}){
 if(lastSweep?.pin!==pin||lastSweep.minimum!==minimum){
  lastSweep={pin,minimum,...D8.outletSweep(cells,flow,5,pin,minimum)};
 }
 const {path,pool,steps}=lastSweep;
 const picks=D8.outletsAt(lastSweep,limit);
 const eligible=pool.slice(0,picks.size);
 const selected=picks[rule];
 el('pin').value=String(pin);
 el('minimum').value=String(minimum);
 el('limit').value=String(limit);
 for(const id of rules){
  el(id).querySelector('b').textContent=pickName(picks[id]);
  pressed(id,id===rule);
 }
 const why={
  nearest:'Shortest straight-line distance from '+address(pin)+'. A nearby cell may drain into another valley.',
  largest:'This candidate has the largest contributing area. The land feeding it can extend outside the circle.',
  downstream:'Follow the arrows starting at '+address(pin)+'. Stop at the first qualifying cell inside the circle.'
 };
 const hit=eligible.find(p=>p.index===selected);
 const summary=hit?address(selected)+' · distance '+distanceLabel(hit.distance2)+' · '+hit.count+' contributing cells':
  picks.size?'No eligible cell on this path inside the circle.':'No cell meets both limits.';
 const evidence=renderEvidence(eligible);
 const verdict=evidence.rejected.has(selected)?' · rejected by evidence':'';
 el('ruleSummary').textContent='Rule · '+summary+verdict;
 el('ruleOutcome').textContent=summary+verdict;
 el('ruleWhy').textContent=why[rule];
 el('checkPick').hidden=!hit;
 if(hit){
  el('checkPick').textContent='Compare pin '+address(pin)+' → rule pick '+address(selected);
  el('checkPick').onclick=()=>compareWithPin(pin,selected);
 }
 el('compareFit').hidden=evidence.match===null;
 if(evidence.match!==null){
  el('compareFit').textContent='Compare '+address(pin)+' → '+address(evidence.match);
  el('compareFit').onclick=()=>compareWithPin(pin,evidence.match);
 }
 el('poolList').innerHTML=eligible.map(p=>'<li>'+address(p.index)+' · distance '+distanceLabel(p.distance2)+
  ' · count '+p.count+(Number.isFinite(p.step)?' · on path':' · off path')+'</li>').join('')||'<li>None in this search.</li>';
 el('breakpoints').innerHTML=steps.map(s=>'<li>Radius '+distanceLabel(s.distance2)+' · '+rules.map(id=>pickName(s[id])).join(' / ')+'</li>').join('')||
  '<li>No cell reaches this count at any radius.</li>';
 return {path,selected,eligible:new Set(eligible.map(p=>p.index)),...evidence};
}
