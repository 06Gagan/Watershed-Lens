const exercises=Teaching.seeds.map(seed=>{
 el('teachSeed').add(new Option(seed.id+' · '+seed.title,seed.id));
 return {seed,practice:false,hint:false,choice:'',reason:'',response:null};
});
const exercise=()=>exercises[el('teachSeed').selectedIndex];
function drawExercise(){
 const {seed,hint,practice,choice,reason,response}=exercise();
 const width=seed.grid[0].length;
 const name=i=>String.fromCharCode(65+Math.floor(i/width))+(i%width+1);
 el('mapName').textContent=seed.title;
 el('teachSetup').textContent=seed.setup;
 el('teachQuestion').textContent='Can a drop from '+name(seed.source)+' reach '+name(seed.gauge)+'?';
 el('teachLegend').textContent='Start · '+name(seed.source)+'   /   Gauge · '+name(seed.gauge)+'   /   Numbers show elevation.';
 const grid=el('teachGrid');
 grid.style.gridTemplateColumns='repeat('+width+',minmax(0,1fr))';
 grid.replaceChildren(...seed.grid.flat().map((height,i)=>{
  const tile=document.createElement('div');
  tile.className=i===seed.source?'rain':i===seed.gauge?'gauge':'';
  tile.innerHTML='<span>'+name(i)+'</span><b>'+height+'</b>'+
    (tile.className?'<span>'+(i===seed.source?'Start':'Gauge')+'</span>':'');
  return tile;
 }));
 el('teachStatus').textContent='';
 el('teachForm').hidden=false;el('teachReview').hidden=true;
 el('teachChoice').value=choice;el('teachReason').value=reason;
 el('teachReason').setCustomValidity('');
 el('teachAttempt').textContent=(practice?'Practice':'First attempt on this page')+' · '+(hint?'Hint used':'Hint use is recorded');
 el('teachHint').hidden=hint;el('teachClue').textContent=hint?seed.hint:'';
 if(response)reviewExercise(response,false);
}
function reviewExercise(record,replay){
 const state=exercise(),{seed}=state;
 state.practice=true;
 const key=Teaching.key(seed),width=seed.grid[0].length;
 const name=i=>String.fromCharCode(65+Math.floor(i/width))+(i%width+1);
 el('teachForm').hidden=true;el('teachReview').hidden=false;
 el('teachResult').textContent=record?
  (replay?'REPLAY · ':'')+(record.practice?'PRACTICE':'FIRST ATTEMPT')+(record.hint?' · HINT USED':' · NO HINT'):'INSTRUCTOR KEY';
 el('teachResponse').textContent=record?'Prediction · '+record.choice+' ('+(record.choice===key.answer?'correct':'incorrect')+')\n'+
   (record.hint?'Hint · '+seed.hint+'\n':'')+'Reasoning · '+record.reason:'';
 el('teachAnswer').textContent='Answer · '+key.answer+' reach '+name(seed.gauge);
 el('teachPaths').textContent=key.paths.map(path=>path.map(name).join(' → ')).join('\n');
 el('teachWhy').textContent=seed.why;
 el('saveTeaching').hidden=!record||replay;
 el('teachRetry').textContent=record&&!replay?'Practice again':'Return to case';
 el('teachRetry').onclick=()=>{
  if(record&&!replay)Object.assign(state,{hint:false,reason:'',choice:'',response:null});
  drawExercise();el('teachHeading').focus();
 };
}
el('openTeaching').onclick=()=>requestMap('Cases',()=>{
 switchMap(false);setQueue(false);
 el('valleys').hidden=true;el('teaching').hidden=false;
 pressed('openTeaching',true);pressed('learn',false);pressed('analyze',false);
 drawExercise();el('teachHeading').focus({preventScroll:true});window.scrollTo(0,0);
});
el('teachSeed').onchange=drawExercise;
el('teachChoice').onchange=e=>exercise().choice=e.target.value;
el('teachReason').oninput=e=>{exercise().reason=e.target.value;e.target.setCustomValidity('')};
el('teachHint').onclick=()=>{exercise().hint=true;drawExercise();el('teachReason').focus()};
el('teachForm').onsubmit=e=>{
 e.preventDefault();
 const state=exercise();
 if(!state.reason.trim()){
  el('teachReason').setCustomValidity('Explain at least one step.');
  el('teachReason').reportValidity();return;
 }
 state.response=Teaching.read({format:'watershed-teaching-1',id:state.seed.id,...state});
 reviewExercise(state.response,false);el('teachReview').focus();
};
el('saveTeaching').onclick=()=>{
 const record=exercise().response;
 downloadCase(record.id+'-response.json','application/json',JSON.stringify(record,null,2));
};
el('teachKey').onclick=()=>{reviewExercise(null,false);el('teachReview').focus()};
el('loadTeaching').onchange=async e=>{
 const file=e.target.files[0];e.target.value='';
 if(!file)return;
 try{
  if(file.size>16384)throw new Error();
  const record=Teaching.read(JSON.parse(await file.text()));
  el('teachSeed').value=record.id;drawExercise();
  reviewExercise(record,true);el('teachReview').focus();
 }catch{el('teachStatus').textContent='Cannot replay this file. Choose a valid teaching response JSON up to 16 KB.'}
};
