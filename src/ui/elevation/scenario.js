let puzzle=null,puzzleCheck=null,playing=false,chosen=-1,trial=null,attempted=false,variantCount=0;
const puzzleCells=Array.from({length:25},(_,i)=>{
 const b=document.createElement('button');
 b.onclick=()=>choosePuzzleCell(i);
 el('scenarioBoard').append(b);return b;
});
for(let m=1;m<=10;m++)el('scenarioBudget').add(new Option(m+' m',m));
function loadPuzzle(center){
 try{
  const c=Scenario.windowAt(dem.width,dem.height,dem.values,dem.valid,center);
  setPuzzle(c,(sampleGrid?'Crater Lake':'Local grid')+' · original heights · center '+senseLocation(center),false);
 }catch(e){el('scenarioError').textContent=e.message}
}
function setPuzzle(c,origin,play,variant=null){
 puzzle=c;
 el('heightError').value='0.05';
 el('stabilityLab').open=false;
 el('scenarioOrigin').textContent=origin;
 el('scenarioLimit').value=c.version===3?'3':'2';
 el('scenarioBudget').value=c.budget;
 el('scenarioGrade').value=c.grading||'reach';
 el('variantSeed').value=c.seed??1;
 el('variantResult').textContent='';
 variantCount=0;
 if(c.seed){
  const {index,count}=variant||Scenario.generate(c,c.seed);
  variantCount=count;
  el('variantResult').textContent='Pair '+(index+1)+' of '+count+' · '+address(c.start)+' → '+address(c.goal)+
   (count===1?'. This is the only solvable pair.':'. Seeds repeat after '+count+' pairs.');
 }
 el('scenarioTool').value='goal';
 preparePuzzle(play);
}
function preparePuzzle(play){
 playing=play;chosen=-1;clearTrial();attempted=false;
 puzzleCheck=Scenario.solve(puzzle);
 el('variantNext').disabled=!puzzle.seed||puzzle.seed===999999||variantCount<2;
 el('scenarioError').textContent='';
 el('scenarioActive').hidden=false;
 el('scenarioAuthor').hidden=el('scenarioSetup').hidden=play;
 el('scenarioTrial').hidden=!play;
 el('scenarioAnswers').hidden=true;el('scenarioAnswers').replaceChildren();
 const delta=el('scenarioDelta');delta.replaceChildren();
 for(let d=-puzzle.budget;d<=puzzle.budget;d++)if(d)delta.add(new Option((d>0?'+':'')+d+' m',d));
 delta.value='-1';
 el('pairControls').hidden=puzzle.version!==3;
 el('secondDelta').replaceChildren(...Array.from(delta.options,o=>o.cloneNode(true)));
 el('secondDelta').value='1';
 el('secondCell').replaceChildren(new Option('None',''));
 for(let i=0;i<25;i++)if(Scenario.editable(puzzle,i))el('secondCell').add(new Option(address(i),i));
 const {checked,minimum,already}=puzzleCheck;
 el('scenarioPlay').disabled=el('scenarioSave').disabled=minimum===null;
 el('scenarioCheck').textContent=already?'The drop already reaches this goal. Choose another edge cell.':
  (minimum===null?'No solution. Change the goal, locks or budget.':puzzleCheck.requiresPair?'Two cells required. No single edit reaches this goal.':'Solvable. Try it before revealing the answer.')+(puzzle.version===3?'':' Checked '+checked+' edits.');
 const {total,byRoute,byCost}=puzzleCheck;
 el('searchStats').hidden=puzzle.version!==3||total===0;
 el('searchSummary').textContent='Search · '+checked+' of '+total+' plans traced';
 el('searchChecked').textContent=checked+' traced with D8';
 el('searchRoute').textContent=byRoute+' skipped · route cannot change';
 el('searchCost').textContent=byCost+' skipped · above the best cost so far';
 [...el('searchBar').children].forEach((bar,i)=>bar.style.width=100*[checked,byRoute,byCost][i]/(total||1)+'%');
 paintPuzzle();
}
function secondEdit(){
 return puzzle.version===3&&el('secondCell').value!==''?
  {cell:Number(el('secondCell').value),delta:Number(el('secondDelta').value)}:undefined;
}
function describePlan({cell,delta,second}){
 const format=(i,d)=>address(i)+' '+(d>0?'+':'')+d+' m';
 return format(cell,delta)+(second?' and '+format(second.cell,second.delta):'');
}
 const puzzleDirs={[-5]:'↑',[-4]:'↗',1:'→',6:'↘',5:'↓',4:'↙',[-1]:'←',[-6]:'↖'};
function showStability(){
 el('stablePlans').replaceChildren();
 el('stabilityLab').hidden=!trial?.success;
 if(!trial?.success)return;
 const error=Number(el('heightError').value);
 const result=Scenario.stress(puzzle,trial,error);
 const pathText=path=>path.map(address).join(' → ');
 const status=el('stabilityResult'),example=el('stabilityExample');
 if(result.stable){
  status.textContent='Stable · '+pathText(trial.path)+'. Every step holds across this range.';
  example.textContent='';
 }else{
  status.textContent='Route can change at '+address(result.at)+'. Instead of going to '+address(result.expected)+
   (result.next===null?', the drop can stop here.':', it can go to '+address(result.next)+'.');
  example.textContent='Example · '+pathText(result.example)+(result.stillReaches?' still reaches the goal.':' misses the goal.')+
   ' Set '+address(result.expected)+(result.sourceSign>0?' and '+address(result.at):'')+
   ' to the high end and all other heights to the low end.';
 }
}
el('heightError').onchange=showStability;
el('findStable').onclick=()=>{
 const result=Scenario.robust({...puzzle,budget:10},Number(el('heightError').value));
 const list=el('stablePlans');list.replaceChildren();
 if(result.minimum===null){
  list.textContent='No plan keeps every step stable within 10 m. A different path might still reach the same goal.';
  return;
 }
 const extra=Math.max(0,result.minimum-puzzle.budget);
 const heading=document.createElement('p');
 heading.textContent='Minimum stable cost · '+result.minimum+' m. '+(extra?
  extra+' m over budget. Use Edit challenge to raise the budget.':'Within budget. Select a plan to test it under the original grading rule.');
 list.append(heading);
 for(const plan of result.optimal){
  const row=document.createElement(extra?'p':'button');
  row.textContent=describePlan(plan)+' · '+plan.path.map(address).join(' → ');
  if(!extra)row.onclick=()=>{applyPlan(plan);el('findStable').focus()};
  list.append(row);
 }
};
function showDecision(){
 const panel=el('decisionPanel');
 panel.hidden=!trial;
 if(!trial)return;
 const x=trial.explanation,at=address(x.at);
 const step=j=>j===null?'stop':puzzleDirs[j-x.at]+' '+address(j);
 el('decisionTitle').textContent=x.changed?'First change at '+at:'Same route · decision at '+at;
 el('decisionReason').textContent=x.changed?'Before '+step(x.before.next)+' · Trial '+step(x.after.next):
  !x.nearby?'Neither the path nor its immediate neighbors were edited.':
  x.after.next===null?'The drop still has no downhill step.':'The drop still goes to '+step(x.after.next)+'.';
 el('decisionCaption').textContent='Slope from '+at+' · ✓ chosen';
 const focus=new Set([x.before.next,x.after.next,trial.cell,trial.second?.cell]);
 function fillRows(id,rows){
  const body=el(id);body.replaceChildren();
  for(const row of rows){
   const tr=body.insertRow(),th=document.createElement('th');
   th.scope='row';th.textContent=step(row.target);tr.append(th);
   for(const key of ['before','after']){
    const td=tr.insertCell(),winner=x[key].next===row.target;
    td.textContent=(winner?'✓ ':'')+row[key].slope.toFixed(3);
    if(winner)td.className='winner';
   }
  }
 }
 const selected=x.neighbors.filter(r=>focus.has(r.target));
 fillRows('decisionRows',selected.length?selected:x.neighbors);
 fillRows('decisionAll',x.neighbors);
 const winner=x.neighbors.find(r=>r.target===x.after.next);
 const math=winner?'Trial to '+address(winner.target)+' · '+winner.after.drop.toFixed(3)+' m ÷ '+
  (winner.distance===1?'1':'√2')+' ≈ '+winner.after.slope.toFixed(3)+' m per cell width.':'Trial stops here. No neighbor is lower.';
 const ties=['before','after'].filter(key=>x[key].tied).map(key=>key==='before'?'original':'trial');
 el('decisionMath').textContent=math+(ties.length?' Equal steepest slopes ('+ties.join(' and ')+'). D8 picks the first clockwise from north.':'');
 el('decisionDetails').open=false;
 const alone=el('decisionAlone');alone.replaceChildren();
 if(x.alone.length){
  const heading=document.createElement('p');
  heading.textContent=trial.success&&x.alone.every(a=>!a.success)?'Only the combination reaches the goal among these trials.':'Each change on its own';
  alone.append(heading);
  for(const a of x.alone){
   const p=document.createElement('p');
   p.textContent=describePlan(a)+' alone · '+a.path.map(address).join(' → ')+(a.success?' ✓ goal':Scenario.rim(a.path.at(-1))?' · missed':' · stopped');
   alone.append(p);
  }
 }
}
function paintPuzzle(){
 const second=secondEdit();
 const cost=(chosen<0?0:Math.abs(Number(el('scenarioDelta').value)))+Math.abs(second?.delta||0);
 el('secondCell').disabled=chosen<0;
 for(const opt of el('secondCell').options)opt.disabled=Number(opt.value)===chosen;
 el('secondDelta').disabled=!second;
 el('pairCost').textContent='Total change · '+cost+' / '+puzzle.budget+' m'+(cost>puzzle.budget?' · Reduce a change to stay within budget.':'');
 const c=puzzle,tool=el('scenarioTool').value,path=trial?.path||puzzleCheck.before;
 el('scenarioTask').textContent=(c.seed?'Seed '+c.seed+' · ':'')+address(c.start)+' → '+address(c.goal)+' · '+
  (c.version===3?'Change up to two cells. Add the sizes of both changes, ignoring signs. Total budget ':'Change one unlocked interior height by at most ')+c.budget+' m. '+
  (c.grading==='minimum'?'Use the smallest possible change. ':'Any change reaching the goal counts. ')+
  (playing?'Select an interior cell, then test a change.':'Select a cell using the tool above.');
 const dirs=puzzleDirs;
 puzzleCells.forEach((b,i)=>{
  const pos=path.indexOf(i),next=path[pos+1],locked=c.locked.includes(i);
  const edit=trial?.cell===i?trial:trial?.second?.cell===i?trial.second:null;
  const value=edit?Math.fround(c.heights[i]+edit.delta):c.heights[i];
  const name=i===c.start?'Start':i===c.goal?'Goal':locked?'Lock':'';
  const direction=pos>=0?(next===undefined?'●':dirs[next-i]):'';
  b.className=[trial?.explanation.at===i&&'pivot',Scenario.inside(i)&&'inner',pos>=0&&'route',i===c.start&&'origin',i===c.goal&&'goal',(i===chosen||i===second?.cell)&&'chosen'].filter(Boolean).join(' ');
  b.disabled=playing?!Scenario.editable(c,i):tool==='goal'?!Scenario.rim(i):!Scenario.inside(i)||(tool==='lock'?i===c.start:locked);
  b.setAttribute('aria-label',[address(i),name,trial?.explanation.at===i?'explained step':'',value.toFixed(1)+' metres',pos<0?'':next===undefined?'end':'to '+address(next),chosen===i?'first selection':second?.cell===i?'second selection':''].filter(Boolean).join(' '));
  const title=document.createElement('span'),mark=document.createElement('b');
  title.textContent=address(i)+' '+direction;mark.textContent=name||(chosen===i?'1':second?.cell===i?'2':'');
  b.replaceChildren(title,value.toFixed(1),mark);
 });
 const line=route=>route.map(address).join(' → ')+(Scenario.rim(route.at(-1))?'':' (interior stop)');
 el('scenarioRoute').textContent='Original · '+line(puzzleCheck.before)+(trial?' | Trial · '+line(trial.path):'');
 el('scenarioApply').disabled=chosen<0||cost>c.budget;
 el('scenarioApply').textContent=chosen<0?'Test edit':'Test '+address(chosen)+(second?' + '+address(second.cell):'');
 el('scenarioReveal').disabled=!attempted;
 showDecision();
 showStability();
}
function choosePuzzleCell(i){
 if(playing){
  if(secondEdit()?.cell===i)el('secondCell').value='';
  chosen=i;clearTrial();paintPuzzle();return;
 }
 clearVariant();
 const tool=el('scenarioTool').value;
 if(tool==='lock')puzzle.locked=puzzle.locked.includes(i)?puzzle.locked.filter(j=>j!==i):[...puzzle.locked,i];
 else puzzle[tool]=i;
 preparePuzzle(false);
}
function clearTrial(){
 trial=null;
 const feedback=el('scenarioFeedback');
 feedback.textContent='';
 delete feedback.dataset.pass;
}
function testPuzzle(){
 const delta=Number(el('scenarioDelta').value);
 trial=Scenario.grade(puzzle,chosen,delta,secondEdit());attempted=true;
 const feedback=el('scenarioFeedback');
 feedback.dataset.pass=String(trial.accepted);
 let result;
 if(!trial.success){
  const end=trial.path.at(-1);
  result='Goal missed. The drop '+(Scenario.rim(end)?'reached the grid edge at ':'stopped at ')+address(end)+
   '. The goal is '+address(puzzle.goal)+'.';
 }else if(!trial.accepted){
  result='Goal reached. A smaller edit is required to pass.';
 }else{
  result=trial.optimal?'Accepted. Goal reached with a minimum edit.':'Accepted. Goal reached. Can you use a smaller change?';
 }
 feedback.textContent=result+' · '+describePlan(trial);
 paintPuzzle();
}
function clearVariant(){
 variantCount=0;
 if(puzzle.version!==1)puzzle.seed=null;
 el('variantResult').textContent='';
}
function makeVariant(seed){
 if(!puzzle){el('scenarioError').textContent='Select a valid terrain window first.';return}
 try{
  const variant=Scenario.generate(puzzle,seed);
  setPuzzle(variant.challenge,el('scenarioOrigin').textContent,false,variant);
 }catch(e){
  el('variantResult').textContent=e.message+' Current challenge unchanged.';
 }
}
el('variantMake').onclick=()=>makeVariant(el('variantSeed').valueAsNumber);
el('variantNext').onclick=()=>makeVariant(puzzle.seed+1);
el('scenarioLimit').onchange=e=>{
 if(!puzzle)return;
 clearVariant();
 puzzle={...puzzle,version:Number(e.target.value),grading:el('scenarioGrade').value,seed:null};
 preparePuzzle(false);
};
el('scenarioGrade').onchange=e=>{
 if(!puzzle)return;
 puzzle={...puzzle,version:puzzle.version===3?3:2,grading:e.target.value,seed:puzzle.seed??null};
 preparePuzzle(false);
};
el('scenarioLab').ontoggle=()=>{
 if(el('scenarioLab').open&&!puzzle&&dem)loadPuzzle(sampleGrid?191*256+193:selectedPixel);
};
el('pairDemo').onclick=()=>{
 const c=Scenario.windowAt(dem.width,dem.height,dem.values,dem.valid,191*256+193);
 setPuzzle({...c,version:3,goal:14,budget:2,seed:null,grading:'minimum'},'Crater Lake · two-cell example · original heights · center '+senseLocation(191*256+193),false);
};
el('scenarioDemo').onclick=()=>loadPuzzle(191*256+193);
el('scenarioCapture').onclick=()=>loadPuzzle(selectedPixel);
el('scenarioBudget').onchange=e=>{if(puzzle){clearVariant();puzzle.budget=Number(e.target.value);preparePuzzle(false)}};
el('scenarioTool').onchange=()=>{if(puzzle)paintPuzzle()};
el('scenarioPlay').onclick=()=>{preparePuzzle(true);puzzleCells.find(b=>!b.disabled)?.focus()};
el('scenarioEdit').onclick=()=>{preparePuzzle(false);el('scenarioTool').focus()};
el('secondCell').onchange=el('secondDelta').onchange=el('scenarioDelta').onchange=()=>{clearTrial();paintPuzzle()};
el('scenarioApply').onclick=testPuzzle;
el('scenarioUndo').onclick=()=>preparePuzzle(true);
function applyPlan({cell,delta,second}){
 chosen=cell;el('scenarioDelta').value=String(delta);
 el('secondCell').value=second?.cell??'';
 if(second)el('secondDelta').value=second.delta;
 testPuzzle();
}
el('scenarioReveal').onclick=()=>{
 const list=el('scenarioAnswers');list.hidden=false;list.replaceChildren();
 const p=document.createElement('p');p.textContent='Minimum change · '+puzzleCheck.minimum+' m. Select a solution to trace it.';
 list.append(p);
 for(const {cell,delta,second} of puzzleCheck.optimal){
  const b=document.createElement('button');
  b.textContent=describePlan({cell,delta,second});
  b.onclick=()=>applyPlan({cell,delta,second});
  list.append(b);
 }
};
el('scenarioSave').onclick=()=>downloadCase('terrain-challenge.json','application/json',JSON.stringify(puzzle));
el('scenarioOpen').onchange=async e=>{
 const file=e.target.files[0];e.target.value='';if(!file)return;
 try{
  if(file.size>8192)throw new Error('Scenario exceeds 8 KiB.');
  const c=Scenario.read(await file.text());
  setPuzzle(c,'Imported challenge · local heights in metres',true);
 }catch{el('scenarioError').textContent='Cannot open challenge. Use a valid, solvable 5 × 5 challenge up to 8 KiB.'}
};
