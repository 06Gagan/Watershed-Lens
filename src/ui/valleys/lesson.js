function button(group,label,fn,primary=false){
 const b=document.createElement('button');b.textContent=label;b.onclick=fn;if(primary)b.className='primary';el(group).append(b);
}
function respond(answer){
 if(stage===2){el('cell').value='7';moveFocus(7)}
 shown=true;radius=stage>=3?2:1;draw();
 const correct=answer===[0,1,0,1,0][stage];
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
}
function compare(r){
 radius=r;draw();el('feedback').textContent=r===1?`Pine wins with ${pine.size}. Reed is outside the search. The flag stays at Pine.`:`Reed wins with ${reed.size}. No land is shared. The drop still passes Pine. Which bridge represents the flag?`;
}
function start(n,focus=true){
 el('actions').hidden=false;
 stage=n;shown=false;radius=n===4?2:1;const [title,prompt,...options]=lessons[n];
 el('step').textContent='CHALLENGE '+(n+1)+' / '+lessons.length;
 el('progress').innerHTML=lessons.map((_,i)=>'<i style="background:'+(i<=n?'#18766c':'#d8e0d7')+'"></i>').join('');
 el('question').textContent=title;el('prompt').textContent=prompt;
 for(const k of ['actions','feedback','choices'])el(k).replaceChildren();
 options.forEach((s,i)=>button('choices',s,()=>respond(i)));
 button('choices',n===3?'Skip and reveal':'Show me',()=>respond(-1));
 el('notes').open=false;draw();if(focus)el('question').focus();
}
function finish(){
 stage=reflection;shown=false;radius=1;
 el('step').textContent='REFLECTION';el('question').textContent='Which gauge includes E1?';
 el('prompt').textContent='Rain now falls at E1. Which gauge records that drop along with all the land feeding D2?';
 el('notes').open=false;el('inspection').open=false;learnInspector=false;
 for(const k of ['actions','choices','feedback'])el(k).replaceChildren();
 for(const i of [16,21])button('choices',address(i),()=>{
  shown=true;draw();
  const correct=D8.watershed(flow,i).has(20);
  el('feedback').textContent=(correct?'You got it. ':'Check the path. ')+
   'E1 drains straight to E2, below D2. E2 keeps all eight cells feeding D2 and adds E1 and E2. Here the larger area fits the question.';
  el('actions').hidden=false;
 });
 draw();el('question').focus();
 el('actions').hidden=true;
 button('actions','Try again',finish);
 button('actions','Try Junction',()=>switchMap(true),true);button('actions','Play again',()=>start(0),true);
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
  const delta={ArrowLeft:-1,ArrowRight:1,ArrowUp:-5,ArrowDown:5}[e.key];
  if(!delta)return;
  e.preventDefault();
  if(i+delta<0||i+delta>=ids.length||delta===-1&&i%5===0||delta===1&&i%5===4)return;
  moveFocus(i+delta);
  el('targets').children[focusCell].focus();
 };
 el('targets').append(tile);
}
el('cell').onchange=()=>{moveFocus(Number(el('cell').value));draw()};
function updateCase(changes){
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
 else learnLayer=el('layer').value;
 draw();
};
function setView(name){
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
 el('layer').value=analyzing?analysisLayer:learnLayer;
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
 el('pin').focus({preventScroll:true});
 el('mapAndSearch').scrollIntoView({block:'nearest'});
};
el('fromGauge').onchange=()=>updateCase({from:Number(el('fromGauge').value)});
el('toGauge').onchange=()=>updateCase({to:Number(el('toGauge').value)});
el('swap').onclick=()=>updateCase({from:analysisCase.to,to:analysisCase.from});
el('compareView').onclick=()=>{
 setView('compare');
 if(narrowMap.matches){
  el('fromGauge').focus({preventScroll:true});
  el('mapAndSearch').scrollIntoView({block:'start'});
 }
};
const narrowMap=matchMedia('(max-width:760px)');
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
