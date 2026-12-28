const el=id=>document.getElementById(id);
const terrain=LensCase.heights;
const cells=D8.route(terrain);
const next=i=>cells[i].receiver?.index??-1;
const ids=cells.map((_,i)=>i);
const flow=D8.accumulate(cells);
const pine=D8.watershed(flow,21);
const reed=D8.watershed(flow,23);
// The lesson has scripted sources. Analysis keeps a separate user-selected case.
const initialFacts=[0,19].map(source=>({source,rule:'unknown',reference:''}));
const ruleExample={pin:6,limit:9,minimum:9,rule:'nearest',landmark:null};
// E1 is the drop source. D2 and E2 are the two gauges in the final prediction.
const reflectionCase=Object.freeze({source:20,from:16,to:21});
const defaultCase=Object.freeze({source:0,baseline:21,radius:1,from:reflectionCase.from,to:reflectionCase.to,facts:initialFacts,skipped:[],...ruleExample});
let analysisCase=defaultCase;
const traceView={step:0};
function activeSource(activeCase,inAnalysis,reflecting){
 return inAnalysis?activeCase.source:reflecting?reflectionCase.source:0;
}
function outletName(i){
 return i===21?'Pine':i===23?'Reed':address(i);
}
const searches=[1,2].map(r=>D8.rankOutlets(flow.counts,5,21,r));
let analyzing=false,view='inspect',learnInspector=false,focusCell=7;
let learnLayer='Arrows',analysisLayer='Arrows';
const pressed=(id,on)=>el(id).setAttribute('aria-pressed',String(on));
const x=i=>60+80*(i%5),y=i=>60+80*Math.floor(i/5);
const address=i=>String.fromCharCode(65+Math.floor(i/5))+(i%5+1);
for(const i of ids){
 for(const id of ['cell','source','fromGauge','toGauge','pin'])el(id).add(new Option(address(i),i));
 el('minimum').add(new Option(String(i+1),i+1));
 el('addFact').add(new Option(address(i),i));
 const row=document.createElement('div');
 row.className='fact';
 row.id='landmark'+i;
 row.innerHTML='<label><b>'+address(i)+'</b><select aria-label="Evidence from '+address(i)+'" id="fact'+i+'">'+
  '<option value="unknown">Unknown</option><option value="required">Must reach</option>'+
  '<option value="excluded">Must miss</option></select></label><button id="proof'+i+'">Trace '+address(i)+'</button>';
 el('factRows').append(row);
 const citation=document.createElement('label');
 citation.textContent=address(i)+' evidence source (optional)';
 const reference=document.createElement('input');
 reference.id='ref'+i;
 reference.maxLength=160;
 reference.placeholder='Site record, observation or exercise';
 reference.oninput=()=>{
  analysisCase=Object.freeze({...analysisCase,facts:analysisCase.facts.map(f=>
    f.source===i?{...f,reference:reference.value}:f)});
  hideReport();
 };
 citation.append(reference);
 el('references').append(citation);
 el('fact'+i).onchange=()=>setFact(i,el('fact'+i).value);
 el('proof'+i).onclick=()=>{
  updateCase({landmark:analysisCase.landmark===i?null:i});
  el('mapAndSearch').scrollIntoView({block:'nearest'});
 };
}
const distanceLabel=d=>Number.isInteger(Math.sqrt(d))?String(Math.sqrt(d)):'√'+d;
const radii=new Set(ids.map(i=>(i%5)**2+Math.floor(i/5)**2));
for(const d of [...radii].sort((a,b)=>a-b))el('limit').add(new Option(distanceLabel(d),d));
el('cell').value='7';
const lengthLabel=n=>n.distance===1?'1':'√2';
const lessonLens={learn:'arrow',analysis:'math',cell:-1,step:0};
const currentDepth=()=>analyzing?lessonLens.analysis:lessonLens.learn;
function setDepth(depth){
 lessonLens[analyzing?'analysis':'learn']=depth;
 if(depth==='code')lessonLens.step=0;
 draw();
}
for(const [id,depth] of [['arrowDepth','arrow'],['mathDepth','math'],['codeDepth','code']]){
 el(id).onclick=()=>setDepth(depth);
}
el('scanNext').onclick=()=>{lessonLens.step++;draw()};
el('scanBack').onclick=()=>{lessonLens.step--;draw()};
el('scanEnd').onclick=()=>{lessonLens.step=cells[Number(el('cell').value)].neighbors.length;draw()};
el('scanReset').onclick=()=>{lessonLens.step=0;draw()};
el('slopePanel').innerHTML=`
 <strong id="slopeTitle"></strong>
 <div id="slopeBars"></div>
 <p id="slopeRule"></p>
 <button id="replaySlope">Trace this choice in Algorithm</button>
 <label id="scanTrack">Scan progress
  <input id="scanPosition" type="range" min="1" step="1">
 </label>`;
el('replaySlope').onclick=()=>{
 // Unlike starting Algorithm from the first step, keep the chosen neighbor.
 lessonLens[analyzing?'analysis':'learn']='code';
 draw();
 el('scanPosition').focus();
};
el('scanPosition').oninput=e=>{lessonLens.step=e.target.valueAsNumber-1;draw()};
function showSlopePanel(i,steps,k,coding){
 const step=steps[k],current=step?.neighbor;
 const reference=coding?steps[k-1]?.best:cells[i].receiver;
 // Scale only the displayed pair. A future, steeper neighbor must not affect this frame.
 const scale=Math.max(0,current?.slope??0,reference?.slope??0)||1;
 const listing=el('slopeBars');
 listing.replaceChildren();
 function bar(label,n){
  const row=document.createElement('div');
  const title=document.createElement('span'),track=document.createElement('span'),value=document.createElement('b');
  title.textContent=label+(n?' · '+n.arrow+' '+address(n.index):'');
  const fill=document.createElement('i');
  fill.style.width=(n?Math.max(0,n.slope)*100/scale:0)+'%';
  track.append(fill);
  value.textContent=n?n.slope.toFixed(3):'None';
  row.append(title,track,value);
  listing.append(row);
 }
 el('slopeTitle').textContent=coding
  ?step?'Check '+(k+1)+' of '+steps.length+' · '+address(i):'Scan complete · '+address(i)
  :'Slope = drop ÷ distance';
 if(current)bar('Check',current);
 bar(coding&&step?'Previous best':'Winner',reference);
 const rule=el('slopeRule');
 if(!current){
  rule.textContent=reference?'Return '+reference.arrow+' '+address(reference.index)+' · D8 code '+reference.code+'.':
   'No positive slope. The drop stops at '+address(i)+'.';
 }else if(coding){
  rule.textContent=step.decision==='skip'?'Skip. Only positive slopes have a bar and can receive the drop.':
   step.decision==='replace'?'Save '+address(current.index)+' as the steepest choice so far.':
   (step.decision==='tie'?'Equal slopes. ':'Smaller slope. ')+'Keep '+address(reference.index)+'.';
 }else{
  rule.textContent=current.drop<=0?'Only positive slopes have a bar. This neighbor is level or uphill.':
   current.distance===1?'A side step spans one cell width. The drop and slope have the same value.':
   'A diagonal spans √2 cell widths. The same drop over that longer distance gives a smaller slope.';
 }
 el('replaySlope').hidden=coding;
 el('scanTrack').hidden=!coding;
 const position=el('scanPosition');
 position.max=steps.length+1;
 position.value=k+1;
 position.setAttribute('aria-valuetext',step?'Step '+(k+1)+' of '+steps.length+' · '+address(current.index):'Result');
}
el('toAnalysis').onclick=()=>{
 lessonLens.analysis=lessonLens.learn==='code'?'code':'math';
 view='inspect';
 mode(true);
 el('cell').focus();
};
function buildCompass(i){
 const box=el('compass');
 box.replaceChildren();
 for(let row=-1;row<=1;row++)for(let col=-1;col<=1;col++){
  const index=i+row*5+col;
  const k=cells[i].neighbors.findIndex(n=>n.index===index);
  if(k<0){
   const tile=document.createElement('span');
   if(!row&&!col){tile.className='origin';tile.textContent=address(i)+' · '+cells[i].height}
   box.append(tile);
  }else{
   const n=cells[i].neighbors[k],b=document.createElement('button');
   b.textContent=n.arrow+' '+address(index)+' · '+n.height;
   b.setAttribute('aria-label',n.direction+' '+address(index)+', height '+n.height);
   b.dataset.step=k;
   b.onclick=()=>{lessonLens.step=k;draw()};
   box.append(b);
  }
 }
}
function inspect(i){
 const {height,neighbors,receiver,stop}=cells[i];
 const depth=currentDepth(),coding=depth==='code';
 if(lessonLens.cell!==i){
  lessonLens.cell=i;
  buildCompass(i);
  const alternative=neighbors.filter(n=>n!==receiver&&n.drop>0).sort((a,b)=>b.slope-a.slope)[0];
  lessonLens.step=coding?0:Math.max(0,neighbors.indexOf(alternative??receiver));
 }
 for(const [id,level] of [['arrowDepth','arrow'],['mathDepth','math'],['codeDepth','code']])pressed(id,depth===level);
 el('toAnalysis').hidden=analyzing;
 el('arrowStory').hidden=depth!=='arrow';
 el('calculation').hidden=depth==='arrow';
 el('walk').hidden=!coding;
 el('arrowStory').textContent=receiver
  ?address(i)+' '+receiver.arrow+' '+address(receiver.index)+' · '+receiver.direction+'. This is the steepest way downhill. Choose Slopes to see why.'
  :address(i)+' stops here. None of its neighbors is lower.';
 const steps=D8.explain(cells[i]);
 if(depth==='math'&&lessonLens.step>=steps.length)lessonLens.step=Math.max(0,steps.length-1);
 const k=lessonLens.step,step=steps[k],n=step?.neighbor;
 if(depth!=='arrow')showSlopePanel(i,steps,k,coding);
 const finish=!step;
 el('scanBack').disabled=k===0;
 el('scanNext').disabled=el('scanEnd').disabled=finish;
 el('scanNext').textContent=k===steps.length-1?'Show result':'Next neighbor';
 for(const b of el('compass').querySelectorAll('button'))b.setAttribute('aria-pressed',String(Number(b.dataset.step)===k));
 const op=finish?'finish':step.decision==='tie'?'keep':step.decision;
 for(const line of el('scanCode').querySelectorAll('[data-op]')){
  line.classList.toggle('active',line.dataset.op===op);
  if(line.dataset.op===op)line.setAttribute('aria-current','step');
  else line.removeAttribute('aria-current');
 }
 const summary=receiver
  ?address(i)+' '+receiver.arrow+' '+address(receiver.index)+' wins. '+receiver.direction+' · D8 code '+receiver.code+'. Slope '+receiver.slope.toFixed(3)+'.'
  :address(i)+' stops at height '+height+' ('+stop+'). No lower neighbor.';
 let reason='';
 if(n){
  const decision=coding?step.decision:n.drop<=0?'skip':n===receiver?'replace':step.decision==='tie'&&step.best===receiver?'tie':'keep';
  const best=coding?step.best:receiver;
  if(decision==='skip')reason=n.drop===0?'Same height. Skip this neighbor.':'Uphill. Skip this neighbor.';
  else if(decision==='replace')reason=coding?'Steepest so far. Save '+address(n.index)+'.':'This is the steepest downhill choice.';
  else if(decision==='tie')reason='Equal slope. Keep '+address(best.index)+', checked earlier.';
  else reason='Less steep than '+address(best.index)+' ('+best.slope.toFixed(3)+'). Keep '+address(best.index)+'.';
  const math=height+' − '+n.height+' = '+n.drop+'. Slope '+n.drop+' ÷ '+lengthLabel(n)+(n.distance===1?' = ':' ≈ ')+n.slope.toFixed(3);
  el('scanResult').textContent=(coding?'Step '+(k+1)+' of '+steps.length+' · ':'')+
   n.arrow+' '+address(n.index)+' · '+n.direction+'. '+math+'. '+reason;
 }else el('scanResult').textContent='All available neighbors checked.';
 el('equation').textContent=coding&&!finish
  ?step.best?'Best so far · '+address(step.best.index)+' · slope '+step.best.slope.toFixed(3):'No downhill choice yet.'
  :summary;
 const best=coding&&!finish?step.best:receiver;
 el('neighbors').innerHTML=neighbors.map((candidate,j)=>
  '<tr class="'+(candidate===best?'winner ':'')+(candidate===n?'current':'')+'"><th scope="row">'+candidate.arrow+' '+address(candidate.index)+'</th><td>'+candidate.height+'</td><td>'+candidate.drop+'</td><td>'+lengthLabel(candidate)+'</td><td>'+candidate.slope.toFixed(3)+'</td></tr>'
 ).join('');
 return depth!=='arrow'?n:null;
}
