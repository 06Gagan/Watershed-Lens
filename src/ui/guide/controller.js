// Keep the sandbox independent of the saved case until an explicit handoff.
(() => {
 const dialog=el('guide'), map=el('guideMap');
 const limits=[4,5,8,9];
 const buttons=rules.map(id=>el('guide'+id[0].toUpperCase()+id.slice(1)));
 const sweep=D8.outletSweep(cells,flow,5,ruleExample.pin,ruleExample.minimum);
 let rule='nearest';
 function open(compare){
  el('guideTopic').textContent=compare?'ANALYZE · TWIN VALLEYS':'LEARN · TWIN VALLEYS';
  el('guideTitle').textContent=compare?'One gauge, three rules':'Read the first arrow';
  el('guideArrow').hidden=compare;
  el('guideCompare').hidden=!compare;
  if(compare){
   rule='nearest';
   el('guideRadius').value='0';
   el('guideFact').checked=false;
   compareRules();
  }else predict(null);
  dialog.showModal();
  dialog.scrollTop=0;
 }
 el('guideLearn').onclick=()=>requestMap('Read an arrow',()=>open(false),true);
 el('guideRules').onclick=()=>requestMap('Compare outlets',()=>open(true),true);
 el('guideClose').onclick=()=>dialog.close();

 // Navigate to the actual controls without submitting a search or replacing a draft.
 for(const [button,panel] of [['guideGauge','geoLab'],['guideBasin','blackwood'],['guideProject','projectDesk']]){
  el(button).onclick=()=>{
   const target=el(panel);
   target.open=true;
   el('terrainGuide').open=false;
   const summary=target.querySelector('summary');
   summary.focus({preventScroll:true});
   summary.scrollIntoView({block:'center'});
  };
 }

 function predict(choice){
  const {receiver,neighbors}=cells[0];
  const answered=choice!==null;
  const title=[0,1,5,6].map(i=>address(i)+' height '+cells[i].height).join(', ');
  let svg='<title id="guideMapTitle">'+title+'</title>';
  for(const i of [0,1,5,6]){
   const cx=80+i%5*140,cy=80+Math.floor(i/5)*140;
   const win=answered&&receiver.index===i;
   svg+='<g transform="translate('+cx+' '+cy+')">'+
    '<rect x="-66" y="-66" width="132" height="132" rx="13" fill="'+(win?'#115850':i%5?'#b8dfe6':'#e6ebce')+'"/>'+
    '<g text-anchor="middle" fill="'+(win?'white':'#143d3a')+'">'+
    '<text y="-25" font-size="16">'+address(i)+(i===0?' · Start':'')+'</text>'+
    '<text y="23" font-size="43" font-weight="700">'+cells[i].height+'</text></g></g>';
  }
  if(answered)svg+='<circle cx="150" cy="80" r="20" fill="#ffde96"/><text x="150" y="89" text-anchor="middle" font-size="28">'+receiver.arrow+'</text>';
  map.innerHTML=svg;
  el('guideKey').textContent='Top left of Twin Valleys · Numbers show height.';
  pressed('guideEast',choice===1);
  pressed('guideDiagonal',choice===6);
  el('guideMath').hidden=!answered;
  el('guideResult').textContent=answered?
   (choice===receiver.index?'Yes. ':'The diagonal drops farther, but travels farther too. ')+
   address(0)+' '+receiver.arrow+' '+address(receiver.index)+' wins.':'';
  el('guideSlopes').replaceChildren();
  if(!answered)return;
  for(const n of neighbors){
   const line=document.createElement('div');
   line.textContent=n.arrow+' '+address(n.index)+'   '+n.drop+' ÷ '+lengthLabel(n)+(n.distance===1?' = ':' ≈ ')+Number(n.slope.toFixed(2));
   if(n.index===receiver.index)line.className='guideWinner';
   el('guideSlopes').append(line);
  }
 }
 el('guideEast').onclick=()=>predict(1);
 el('guideDiagonal').onclick=()=>predict(6);
 el('guideInspect').onclick=()=>{
  dialog.close();
  el('cell').value='0';moveFocus(0);
  lessonLens.analysis='math';lessonLens.cell=-1;
  view='inspect';mode(true);
  el('mathDepth').focus();
  el('inspection').scrollIntoView({block:'start'});
 };

 const radius=()=>limits[Number(el('guideRadius').value)];
 function compareRules(){
  const limit=radius(), picks=D8.outletsAt(sweep,limit), selected=picks[rule];
  const pool=sweep.pool.slice(0,picks.size);
  const trial=el('guideFact').checked;
  const fits=pool.filter(p=>!trial||D8.reaches(flow,0,p.index));
  const names=list=>list.map(p=>address(p.index)).join(', ')||'none';
  el('guideRadius').setAttribute('aria-valuetext',distanceLabel(limit)+' cell widths');
  buttons.forEach((button,k)=>{
   button.querySelector('b').textContent=pickName(picks[rules[k]]);
   pressed(button.id,rule===rules[k]);
  });
  const hit=pool.find(p=>p.index===selected);
  let message=hit?address(selected)+' · '+hit.count+' cells · distance '+distanceLabel(hit.distance2)+
   (Number.isFinite(hit.step)?' · on the B2 path.':' · off the B2 path.'):
   pool.length?'No qualifying cell on the B2 path yet.':'No qualifying cells. Increase the radius.';
  if(hit)message+=' '+{
   nearest:'Shortest straight-line distance wins.',
   largest:'Contributing land can extend outside the circle.',
   downstream:'Follow B2 downstream to the first qualifying cell.'
  }[rule];
  if(trial)message+=' Gauges that fit A1 in this search — '+names(fits)+'.';
  else if(limit===9)message+=' The largest area alone cannot verify a gauge.';
  el('guideSummary').textContent=message;
  const px=i=>30+60*(i%5), py=i=>30+60*Math.floor(i/5);
  const pin=ruleExample.pin;
  let svg='<title id="guideMapTitle">B2 search. Eligible cells: '+names(pool)+'. '+message+'</title>';
  for(const i of ids){
   const eligible=pool.some(p=>p.index===i);
   const rejected=eligible&&!fits.some(p=>p.index===i);
   const fill=rejected?'#ffdb98':eligible?'#95dbbb':i%5===1||i%5===3?'#c2e4ec':'#eff1df';
   svg+='<rect x="'+(px(i)-29)+'" y="'+(py(i)-29)+'" width="58" height="58" rx="6" fill="'+fill+'"/>';
  }
  svg+='<circle cx="'+px(pin)+'" cy="'+py(pin)+'" r="'+60*Math.sqrt(limit)+'" fill="none" stroke="#914313" stroke-width="2" stroke-dasharray="5 4"/>';
  const path=trial?D8.trace(cells,0):sweep.path;
  svg+='<polyline points="'+path.map(i=>px(i)+','+py(i)).join(' ')+'" fill="none" stroke="#fff" stroke-width="10"/>';
  for(const i of ids){
   const mark=pool.some(p=>p.index===i)?fits.some(p=>p.index===i)?'✓':'×':'';
   svg+='<text x="'+px(i)+'" y="'+(py(i)+5)+'" text-anchor="middle" font-size="14" font-weight="700" fill="#143d3a">'+address(i)+mark+'</text>';
  }
  svg+='<rect x="'+(px(pin)-24)+'" y="'+(py(pin)-24)+'" width="48" height="48" stroke="#0750ae" stroke-width="3" fill="none"/>';
  if(hit)svg+='<circle cx="'+px(selected)+'" cy="'+py(selected)+'" r="23" stroke="#913d13" stroke-width="3" fill="none"/>';
  map.innerHTML=svg;
  el('guideKey').textContent='□ Reported gauge · ○ Rule pick · White line follows '+(trial?'A1':'B2')+'. '+(trial?'✓ Fits A1 · × Misses A1':'✓ Eligible');
 }
 el('guideRadius').oninput=el('guideFact').onchange=compareRules;
 buttons.forEach((button,k)=>button.onclick=()=>{rule=rules[k];compareRules()});
 el('guideApply').onclick=()=>{
  dialog.close();
  view='rules';
  analysisCase=Object.freeze({...analysisCase,...ruleExample,rule,limit:radius()});
  mode(true);
  focusMapControl(el('pin'),'start');
 };
})();
