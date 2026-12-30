function showExtraTools(open){
 el('extraTools').hidden=!open;
 el('moreTools').setAttribute('aria-expanded',String(open));
}
// Some workspaces can also be opened directly from a lesson.
new MutationObserver(()=>{
 const active=el('extraTools').querySelector('[aria-pressed=true]');
 const tool=el('toggleQueue').getAttribute('aria-expanded')==='true'?'Flow queue':active?.textContent;
 el('currentTool').hidden=!tool;
 el('currentTool').textContent=tool||'';
 if(tool)el('moreTools').setAttribute('aria-describedby','currentTool');
 else el('moreTools').removeAttribute('aria-describedby');
}).observe(el('extraTools'),{subtree:true,attributeFilter:['aria-pressed','aria-expanded']});
el('moreTools').onclick=()=>showExtraTools(el('extraTools').hidden);
el('modes').addEventListener('focusout',event=>{
 if(event.relatedTarget&&!el('modes').contains(event.relatedTarget))showExtraTools(false);
});
document.addEventListener('click',event=>{
 if(!el('extraTools').hidden&&!el('modes').contains(event.target))showExtraTools(false);
});
el('modes').addEventListener('keydown',event=>{
 if(event.key==='ArrowDown'&&event.target.id==='moreTools'){
  event.preventDefault();showExtraTools(true);el('openLab').focus();
  return;
 }
 if(el('extraTools').contains(event.target)&&['ArrowDown','ArrowUp','Home','End'].includes(event.key)){
  event.preventDefault();
  const items=Array.from(el('extraTools').querySelectorAll('button:not([hidden]):not(:disabled)'));
  const index=items.indexOf(event.target)+(event.key==='ArrowDown'?1:-1);
  items[event.key==='Home'?0:event.key==='End'?items.length-1:(index+items.length)%items.length].focus();
  return;
 }
 if(event.key==='Escape'&&!el('extraTools').hidden){
  showExtraTools(false);
  el('moreTools').focus();
 }
});
el('modes').addEventListener('click',event=>{
 if(event.target.closest('button')&&event.target.id!=='moreTools'){
  const restore=el('extraTools').contains(document.activeElement);
  showExtraTools(false);
  if(restore)el('moreTools').focus({preventScroll:true});
 }
});

function button(group,label,fn,primary=false){
 const b=document.createElement('button');b.textContent=label;b.onclick=fn;if(primary)b.className='primary';el(group).append(b);return b;
}
const predictionHints=[
 [null,'Start at A1. Follow its first arrow, then look for the next downward arrow.'],
 ['Can rain on the hillside join the stream? Trace A1.',null,'Try a drop in the rightmost column. Which bridge does it reach?'],
 [null,'A diagonal is longer. Divide its drop by √2 before comparing slopes.'],
 ['Compare the bridge counts. A point on the wider circle counts too.',null,'The radius changes which points qualify. Did any elevation change?'],
 [null,'A larger watershed can drain different land. Follow the drop from A1 to check the record.']
];
// Preview the wider boundary without changing the search, ranking or saved layer.
let previewRadius=false;
function setRadiusPreview(active){
 previewRadius=active;
 pressed('radiusPreview',active);
 el('layer').value=active?'Count':learnLayer;
}
el('radiusPreview').onclick=()=>{
 setRadiusPreview(!previewRadius);
 draw();
 el('feedback').textContent=previewRadius
  ?'Hint · Pine has '+flow.counts[21]+' cells and Reed has '+flow.counts[23]+'. Which bridges are on or inside the dotted circle?'
  :'Hint · Back to one step. Try again or preview both circles.';
 el('radiusPreview').scrollIntoView({block:'nearest'});
 el('map').scrollIntoView({block:'nearest'});
};
function respond(answer){
 const hint=predictionHints[stage][answer];
 if(!shown&&hint){
  el('feedback').textContent='Hint · '+hint+' Try again or reveal the explanation.';
  if(stage===3)el('radiusPreview').hidden=false;
  el(stage===3?'radiusPreview':'feedback').scrollIntoView({block:'nearest'});
  return;
 }
 if(previewRadius)setRadiusPreview(false);
 el('radiusPreview').hidden=true;
 if(stage===2){el('cell').value='7';moveFocus(7)}
 shown=true;radius=stage>=3?2:1;draw();
 const correct=answer>=0&&!hint;
 const why=['The first arrow leads right. The drop then travels straight down to Pine. Try tracing the middle square of the top row instead.',
 'Rain on the left hillside also reaches Pine. The two left columns form its watershed, all the land draining through the bridge.',
 'East wins. Its slope is 4, while the diagonal slope is 5 ÷ √2 ≈ 3.54. Inspect B3 to check all eight neighbors.',
 `Reed enters the search and wins ${reed.size} to ${pine.size}. All ${pine.size} original squares leave and ${reed.size} different ones join. The white path still reaches Pine. Only the proposal moved.`,
 'Keep Pine to match the gauge records. The drop from A1 reaches Pine and misses Reed. A larger area cannot establish that two sites measure the same land.'][stage];
 el('feedback').textContent=(answer<0?'Follow the evidence. ':correct?'You got it. ':'Check the arrows. ')+why;
 el('actions').replaceChildren();
 if(stage===2)button('actions','Compare B3 slopes',()=>{
  el('cell').value='7';moveFocus(7);lessonLens.cell=-1;
  el('inspection').open=true;
  setDepth('math');
  el('mathDepth').focus();
  el('inspection').scrollIntoView({block:'start'});
 });
 if(stage===3){
  button('actions','Narrow search',()=>compare(1));button('actions','Widen search',()=>compare(2));
 }
 button('actions','Try again',()=>start(stage));
 if(stage<lessons.length-1)button('actions','Next challenge →',()=>start(stage+1),true);
 else button('actions','Finish',finish,true);
 if(narrowMap.matches)el('actions').scrollIntoView({block:'nearest'});
}
function compare(r){
 radius=r;draw();el('feedback').textContent=r===1?`Pine wins with ${pine.size}. Reed is outside the search. The flag stays at Pine.`:`Reed wins with ${reed.size}. No land is shared. The drop still passes Pine. Which bridge represents the flag?`;
}
function focusQuestion(){
 el('question').focus();
 if(narrowMap.matches)el('lesson').scrollIntoView({block:'start'});
}
function start(n,focus=true){
 if(previewRadius)setRadiusPreview(false);
 el('radiusPreview').hidden=true;
 el('actions').hidden=false;
 stage=n;shown=false;radius=n===4?2:1;const [title,prompt,...options]=lessons[n];
 el('step').textContent='CHALLENGE '+(n+1)+' / '+lessons.length;
 el('progress').innerHTML=lessons.map((_,i)=>'<i style="background:'+(i<=n?'#18766c':'#d8e0d7')+'"></i>').join('');
 el('question').textContent=title;el('prompt').textContent=prompt;
 for(const k of ['actions','feedback','choices'])el(k).replaceChildren();
 options.forEach((s,i)=>button('choices',s,()=>respond(i)));
 button('choices',n===3?'Skip and reveal':'Show me',()=>respond(-1)).classList.add('reveal');
 el('notes').open=false;draw();if(focus)focusQuestion();
}
function analyzeReflection(){
 // Only this explicit action changes the investigation. The header still resumes it.
 analysisCase=Object.freeze({...analysisCase,...reflectionCase});
 traceView.step=0;
 el('cell').value=String(reflectionCase.source);
 moveFocus(reflectionCase.source);
 view='compare';
 mode(true);
 focusMapControl(el('fromGauge'),'nearest');
}
function finish(){
 stage=reflection;shown=false;radius=1;
 el('step').textContent='REFLECTION';el('question').textContent='Which gauge includes E1?';
 el('prompt').textContent='Rain now falls at E1. Which gauge records that drop along with all the land feeding D2?';
 el('notes').open=false;el('inspection').open=false;learnInspector=false;
 for(const k of ['actions','choices','feedback'])el(k).replaceChildren();
 for(const i of [reflectionCase.from,reflectionCase.to])button('choices',address(i),()=>{
  shown=true;draw();
  const correct=D8.watershed(flow,i).has(reflectionCase.source);
  el('feedback').textContent=(correct?'You got it. ':'Check the path. ')+
   'E1 drains straight to E2, below D2. E2 keeps all eight cells feeding D2 and adds E1 and E2. Compare D2 → E2 in Analyze, then swap the gauges. What changes?';
  const actions=el('actions');
  actions.replaceChildren();
  button('actions','Trace E1 in Analyze',analyzeReflection,true);
  button('actions','Try again',finish);
  button('actions','Try Junction',()=>switchMap(true));
  button('actions','Play again',()=>start(0));
  actions.hidden=false;
  if(narrowMap.matches)actions.scrollIntoView({block:'nearest'});
 });
 el('actions').hidden=true;
 draw();focusQuestion();
}
el('inspection').ontoggle=draw;
function moveFocus(i){
 const buttons=el('targets').children;
 buttons[focusCell].tabIndex=-1;
 focusCell=i;
 buttons[i].tabIndex=0;
}
for(const i of ids){
 const tile=document.createElement('button');
 tile.tabIndex=i===focusCell?0:-1;
 tile.onclick=()=>{
  moveFocus(i);
  if(analyzing&&view==='rules'){updateCase({pin:i});return}
  el('cell').value=String(i);
  if(analyzing)setView('inspect');
  else{el('inspection').open=true;draw()}
 };
 tile.onkeydown=e=>{
  const destination=mapDestination(e,i,5,5);
  if(destination===null)return;
  moveFocus(destination);
  el('targets').children[focusCell].focus();
 };
 el('targets').append(tile);
}
el('cell').onchange=()=>{moveFocus(Number(el('cell').value));draw()};
function updateCase(changes){
 if(changes.from!==undefined||changes.to!==undefined)el('pairNotice').hidden=true;
 if(changes.source!==undefined)traceView.step=0;
 analysisCase=Object.freeze({...analysisCase,...changes});
 draw();
}
el('source').onchange=()=>updateCase({source:Number(el('source').value)});
el('useCell').onclick=()=>updateCase({source:Number(el('cell').value)});
el('baseline').onchange=()=>updateCase({baseline:Number(el('baseline').value)});
el('labels').onchange=draw;
el('layer').onchange=()=>{
 if(analyzing)analysisLayer=el('layer').value;
 else{
  learnLayer=el('layer').value;
  if(previewRadius){
   setRadiusPreview(false);
   el('feedback').textContent='Hint · The preview is off. Compare both bridges within two steps.';
  }
 }
 draw();
};
function setView(name){
 el('pairNotice').hidden=true;
 view=name;
 for(const id of ['inspect','outlets','compare','rules'])pressed(id+'View',view===id);
 el('ruleInfo').hidden=view!=='rules';
 el('outlets').hidden=view!=='outlets';
 el('compareInfo').hidden=view!=='compare';
 el('traceBox').hidden=view!=='inspect';
 el('inspection').open=analyzing?view==='inspect':learnInspector;
 draw();
}
function mode(analyze){
 switchMap(false);
 if(!analyzing)learnInspector=el('inspection').open;
 if(analyzing&&!analyze&&view==='inspect'&&el('inspection').open)learnInspector=true;
 analyzing=analyze;
 el('layer').value=analyzing?analysisLayer:previewRadius?'Count':learnLayer;
 pressed('learn',!analyze);pressed('analyze',analyze);
 el('lesson').hidden=analyze;
 el('analysis').hidden=!analyze;
 setQueue(false);
 setView(view);
}
el('learn').onclick=()=>mode(false);
function requestMap(name,open,demo=false){
 if(!predicting()||!el('queuePanel').hidden||el('valleys').hidden){open();return}
 el('revealTitle').textContent=demo?'Open the demo before predicting?':'See the answer in '+name+'?';
 el('revealAnalysis').textContent=demo?'Open demo':'Show full map';
 const warning=demo?'This demo may give you a hint.':name+' shows the complete map.';
 el('revealText').textContent=warning+' You can return to your unanswered prediction in Learn.';
 el('revealAnalysis').onclick=()=>{el('revealDialog').close();open()};
 // The disclosure closes when the dialog opens. Return to a visible trigger on cancel.
 if(el('extraTools').contains(document.activeElement))el('moreTools').focus({preventScroll:true});
 el('revealDialog').showModal();
}
el('analyze').onclick=()=>requestMap('Analyze',()=>mode(true));
el('stay').onclick=()=>el('revealDialog').close();
el('inspectView').onclick=()=>setView('inspect');
el('reviewFacts').onclick=()=>{
 el('adviceTitle').focus({preventScroll:true});
 el('facts').scrollIntoView({block:'start'});
};
el('openCaseTools').onclick=()=>{
 el('caseTools').open=true;
 el('caseNotes').focus({preventScroll:true});
 el('caseTools').scrollIntoView({block:'start'});
};
el('addFact').onchange=()=>{
 if(!el('addFact').value)return;
 const source=Number(el('addFact').value);
 el('addFact').value='';
 updateCase({facts:[...analysisCase.facts,{source,rule:'unknown',reference:''}].sort((a,b)=>a.source-b.source)});
 el('fact'+source).focus();
};
el('clearFacts').onclick=()=>updateCase({facts:initialFacts,landmark:null,skipped:[]});
el('revisit').onclick=()=>{updateCase({skipped:[]});el('adviceTitle').focus()};
for(const key of ['pin','limit','minimum'])el(key).onchange=()=>updateCase({[key]:Number(el(key).value)});
for(const rule of rules)el(rule).onclick=()=>updateCase({rule});
el('example').onclick=()=>{updateCase(ruleExample);el('pin').focus()};
el('rulesView').onclick=el('tryRules').onclick=()=>{
 setView('rules');
 focusMapControl(el('pin'),'nearest');
};
el('fromGauge').onchange=()=>updateCase({from:Number(el('fromGauge').value)});
el('toGauge').onchange=()=>updateCase({to:Number(el('toGauge').value)});
el('swap').onclick=()=>updateCase({from:analysisCase.to,to:analysisCase.from});
// Only a direct handoff from Rules supplies a new pair. A null pick keeps the previous pair.
function openComparison(target){
 if(target!=null)analysisCase=Object.freeze({...analysisCase,from:analysisCase.pin,to:target});
 setView('compare');
 if(target===null){
  el('pairNotice').textContent='No rule pick. Showing the previous pair. Choose From and To manually.';
  el('pairNotice').hidden=false;
 }
 if(narrowMap.matches)focusMapControl(el('fromGauge'),'start');
 else if(target!==undefined)el('fromGauge').focus();
}
el('compareView').onclick=()=>{
 if(view!=='rules')return openComparison();
 const {limit,rule}=analysisCase;
 openComparison(D8.outletsAt(ruleSweep(analysisCase),limit)[rule]);
};
const narrowMap=matchMedia('(max-width:760px)');
// Keep the map for context whenever the focused control fits alongside it.
function revealControl(control){
 control.scrollIntoView({block:'nearest',inline:'nearest'});
}
function focusMapControl(control,block){
 el('mapAndSearch').scrollIntoView({block});
 control.focus({preventScroll:true});
 revealControl(control);
}
window.addEventListener('resize',()=>{
 const active=document.activeElement;
 if(active?.matches('#pairTools select, #pairTools button, #ruleInputs select'))revealControl(active);
});
// Move the existing map so reading and tab order follow the phone layout.
function placeLessonMap(){
 const compact=narrowMap.matches&&!analyzing&&el('queuePanel').hidden;
 const figure=el('lessonMap'),lesson=el('lesson');
 if(compact===(figure.parentElement===lesson))return;
 const active=document.activeElement;
 if(compact){
  el('choices').before(figure);
  el('actions').after(el('comparison'),el('tools'),el('guides'));
 }else{
  el('panel').before(figure);
  figure.prepend(el('guides'),el('tools'));
  figure.append(el('comparison'));
 }
 if(active&&active!==document.activeElement)active.focus({preventScroll:true});
}
narrowMap.addEventListener('change',placeLessonMap);
function placeSearch(){
 const controls=el('searchControls'),active=document.activeElement;
 if(narrowMap.matches)el('mapAndSearch').append(controls);
 else el('outlets').prepend(controls);
 if(controls.contains(active))active.focus();
}
narrowMap.addEventListener('change',placeSearch);
placeSearch();
function showSearch(){
 if(narrowMap.matches)el('mapAndSearch').scrollIntoView({block:'end'});
}
el('outletsView').onclick=()=>{
 setView('outlets');
 if(narrowMap.matches){
  el('r'+analysisCase.radius).focus({preventScroll:true});
  showSearch();
 }
};
for(const r of [1,2])el('r'+r).onclick=()=>{
 updateCase({radius:r});
 showSearch();
};
