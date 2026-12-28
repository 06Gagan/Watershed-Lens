const session=new Junction.Session();
for(const id of ['rainA','rainB','rainBoth']){
 el(id).add(new Option('Choose a gauge',''));
 for(const name of (id==='rainBoth'?['B2','B3','D2']:['B2','B3']))el(id).add(new Option(name,name));
}
function drawBranches(reveal){
 const {cells,flow,paths,nameOf}=Junction;
 const tiles=cells.map((cell,i)=>{
  const name=nameOf(i),tile=document.createElement('div');
  if(i===1||i===4)tile.classList.add('source');
  if([5,6,13].includes(i))tile.classList.add('site');
  if(reveal){
   const a=paths[0].includes(name),b=paths[1].includes(name);
   if(a||b)tile.classList.add(a&&b?'both':a?'route':'second');
  }
  const arrow=cell.receiver?.arrow??'·';
  tile.innerHTML='<b>'+name+'</b><strong aria-hidden="true">'+arrow+'</strong>'+(reveal?'<span>'+flow.counts[i]+(flow.counts[i]===1?' cell':' cells')+'</span>':'');
  tile.setAttribute('role','img');
  tile.setAttribute('aria-label',name+(cell.receiver?' flows to '+nameOf(cell.receiver.index):' stops')+
   (reveal?', contributing cells '+flow.counts[i]:''));
  return tile;
 });
 el('branchMap').replaceChildren(...tiles);
 el('branchLegend').textContent=reveal?'Numbers count contributing cells, including each square itself. Both routes are listed in the results.':
  'Blue squares mark rain at A2 and B1. Outlines mark possible gauges. Each arrow points to the next cell. A dot marks a stop.';
}
function clearJunction(){
 session.clear();
 el('branchForm').reset();el('routeAnswer').setCustomValidity('');
 el('answers').disabled=false;
 for(const id of ['result','helpText','retry'])el(id).hidden=true;
 el('result').replaceChildren();
 el('attempt').textContent=session.practice?'JUNCTION · PRACTICE':'JUNCTION · FIRST TRY';
 drawBranches(false);
}
function switchMap(open){
 if(!el('elevation').hidden){
  TerrainStudy.leave();
  MonteLab.leave();
  cancelRouting();
  el('splitLab').open=false;stopSplit();
  el('senseLab').open=false;stopSense();
  el('elevation').hidden=true;el('valleys').hidden=false;
  document.querySelector('footer').hidden=false;
  pressed('openElevation',false);pressed('learn',!analyzing);pressed('analyze',analyzing);
 }
 if(!el('stations').hidden){
  el('stations').hidden=true;el('valleys').hidden=false;
  document.querySelector('footer').hidden=false;
  pressed('openStations',false);pressed('learn',!analyzing);pressed('analyze',analyzing);
 }
 if(!el('teaching').hidden){
  el('teaching').hidden=true;el('valleys').hidden=false;
  pressed('openTeaching',false);el('mapName').textContent='Two valleys';
  pressed('learn',!analyzing);pressed('analyze',analyzing);
 }
 if(!el('lab').hidden){
  el('lab').hidden=true;el('valleys').hidden=false;
  pressed('openLab',false);el('mapName').textContent='Two valleys';
  pressed('learn',!analyzing);pressed('analyze',analyzing);
 }
 if(el('junction').hidden===!open)return;
 if(open)setQueue(false);
 el('valleys').hidden=open;
 el('junction').hidden=!open;
 el('mapName').textContent=open?'Junction':'Two valleys';
 pressed('openJunction',open);
 pressed('learn',!open&&!analyzing);
 pressed('analyze',!open&&analyzing);
 clearJunction();
 if(open)el('junctionTitle').focus();
 if(open)window.scrollTo(0,0);
}
el('openJunction').onclick=()=>switchMap(true);
el('backToLesson').onclick=()=>{mode(false);el('learn').focus()};
el('retry').onclick=()=>{clearJunction();el('rainA').focus()};
el('hint').onclick=()=>{
 session.hint();el('helpText').hidden=false;el('attempt').textContent='JUNCTION · PRACTICE';
};
el('routeAnswer').oninput=()=>el('routeAnswer').setCustomValidity('');
el('branchForm').onsubmit=e=>{
 e.preventDefault();
 const practice=session.practice;
 const answers=['rainA','rainB','rainBoth','routeAnswer','reason'].map(id=>el(id).value);
 if(!Junction.validRoute(answers[3])){
  el('routeAnswer').setCustomValidity('Use cells A1 through D4, separated by spaces.');
  el('routeAnswer').reportValidity();return;
 }
 const marks=session.submit(...answers);
 if(!marks)return;
 el('answers').disabled=true;
 el('helpText').hidden=true;
 drawBranches(true);
 const {paths,branches,meeting}=Junction;
 const site=answers[2];
 const missed=paths.find(path=>!path.includes(site));
 const siteNote=missed
  ?site+' misses the drop from '+missed[0]+'. Follow '+missed.join(' → ')+'. Both paths first meet at '+meeting+'.'
  :meeting+' is the first point both drops reach. A2 follows '+paths[0].join(' → ')+'.';
 const notes=[
  [marks.first,'A2 passes '+branches[0]+'. The nearest gauge can miss the drop.'],
  [marks.path,'To the first gauge · '+paths[0].slice(0,paths[0].indexOf(branches[0])+1).join(' → ')],
  [marks.second,'Route from B1 · '+paths[1].join(' → ')],
  [marks.combined,'Gauge choice · '+siteNote],
  [marks.reason,'Rule · Both paths must pass through the gauge.'+
   (marks.reason&&!marks.combined?' You identified the rule. Apply it to both routes before choosing a site.':'')]
 ];
 const result=el('result');
 const score=m=>Object.values(m).filter(Boolean).length+' / 5';
 const heading=document.createElement('b'),list=document.createElement('ul');
 heading.textContent=(practice?'Practice':'First try')+' · '+score(marks);
 result.replaceChildren(heading);
 if(practice&&session.first)result.append(' · First try '+score(session.first));
 for(const [ok,note] of notes){
  const item=document.createElement('li'),label=document.createElement('b');
  label.textContent=ok?'Correct':'Review';
  item.append(label,' · '+note);
  list.append(item);
 }
 result.append(list);
 result.hidden=false;el('retry').hidden=false;result.focus();
};
