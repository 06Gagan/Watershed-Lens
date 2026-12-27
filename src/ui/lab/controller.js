// Separate teaching state keeps diagnostic routing out of Analyze and case replay.
let labState=null,northSeen=false;
for(const t of TerrainLab.examples)el('labTerrain').add(new Option(t.name,t.id));
const labAddress=i=>String.fromCharCode(65+Math.floor(i/labState.width))+(i%labState.width+1);
function loadTerrain(){
 const example=TerrainLab.examples[el('labTerrain').selectedIndex];
 const {heights,source,id}=example;
 if(id==='junction')session.hint();
 labState={example,width:heights[0].length,source,step:0,raw:false,model:TerrainLab.compare(heights),
  predicting:id==='north',answer:'',editing:false,reach:false,hit:true,layer:'destinations',
  sweeping:false,up:false,all:false,trialSource:0,
  editSource:id==='twin-valleys'?0:source,editor:new TerrainLab.Edit(heights,source)};
 for(const key of ['editCell','editGauge','varyCell']){
  el(key).replaceChildren();
  labState.model.slope.cells.forEach((_,i)=>el(key).add(new Option(labAddress(i),i)));
 }
 el('editGauge').value=String(labState.model.slope.end[source]);
 el('varyStep').value='1';
 if(id==='twin-valleys')el('varyCell').value='1';
 el('sweepChallenge').open=false;
 if(id==='twin-valleys')el('editGauge').value='21';
 el('editFive').hidden=el('editThree').hidden=id!=='twin-valleys';
 syncEdit();
 const grid=el('labGrid');
 grid.replaceChildren();
 grid.style.gridTemplateColumns='repeat('+labState.width+',minmax(0,1fr))';
 grid.style.maxWidth=Math.min(460,labState.width*96)+'px';
 el('labCounts').closest('details').open=false;
 labState.model.slope.cells.forEach((cell,i)=>{
  const tile=document.createElement('button');
  tile.onclick=()=>{labState[labState.sweeping?'trialSource':labState.editing?'editSource':'source']=i;labState.step=0;renderLab()};
  grid.append(tile);
 });
 renderLab();
}
function syncEdit(){
 const {editor}=labState;
 el('editCell').value=editor.current.index;
 el('editHeight').value=editor.current.height;
 el('editUndo').disabled=!editor.canUndo;
}
function applyHeight(index,height){
 labState.editor.set(index,height);
 labState.step=0;syncEdit();renderLab();
}
for(const reach of [false,true])el(reach?'labReach':'labEdit').onclick=()=>{
 labState.sweeping=false;
 labState.reach=reach;
 labState.editing=true;labState.raw=false;labState.step=0;
 syncEdit();renderLab();
};
el('editTools').onsubmit=e=>{
 e.preventDefault();
 applyHeight(Number(el('editCell').value),el('editHeight').valueAsNumber);
};
el('editCell').onchange=()=>{
 const index=Number(el('editCell').value);
 applyHeight(index,labState.editor.original(index));
};
el('editUndo').onclick=()=>{
 labState.editor.undo();labState.step=0;syncEdit();renderLab();
};
el('editFive').onclick=()=>applyHeight(7,5);
el('editThree').onclick=()=>applyHeight(7,3);
el('tieDemo').onclick=()=>{
 labState.editSource=5;labState.hit=true;el('editGauge').value='21';applyHeight(7,3);
};
for(const hit of [true,false])el(hit?'showHit':'showMiss').onclick=()=>{
 labState.hit=hit;renderLab();
};
el('editGauge').onchange=renderLab;
for(const b of el('editLayers').children)b.onclick=()=>{
 labState.layer=b.dataset.layer;renderLab();
};
function renderEdit(source,here){
 const {layer,editor}=labState;
 const {before}=editor,{index,height,after,changes}=editor.current;
 const gauge=Number(el('editGauge').value),name=labAddress;
 const {gained,lost}=editor.membership(gauge);
 const layers={...changes,membership:[...gained,...lost]};
 const titles={arrows:'next arrow',counts:'contributing count',destinations:'final stop',membership:'gauge membership'};
 const list=items=>items.map(name).join(', ')||'none';
 for(const b of el('editLayers').children){
  const key=b.dataset.layer;
  b.setAttribute('aria-pressed',String(key===layer));
  b.querySelector('b').textContent=layers[key].length;
 }
 const value=(run,i)=>{
  if(layer==='arrows')return run.cells[i].receiver?.arrow??'•';
  if(layer==='counts')return run.flow.counts[i];
  if(layer==='destinations')return name(run.end[i]);
  return D8.reaches(run.flow,i,gauge)?'In':'Out';
 };
 const changed=layers[layer];
 const original=editor.original(index);
 el('editHint').textContent=name(index)+' height '+original+' → '+height+' · Trace from '+name(source)+'. Each tile shows its '+titles[layer]+'.';
 el('labLegend').textContent='Click a tile to trace from it. * marks the edited cell. Δ marks a change. “Was” shows the original value. Choosing another edit cell restores the previous height.';
 for(const [i,tile] of Array.from(el('labGrid').children).entries()){
  const diff=changed.includes(i),old=value(before,i),now=value(after,i);
  tile.classList.toggle('changed',diff);
  tile.classList.toggle('added',layer==='membership'&&gained.includes(i));
  tile.classList.toggle('removed',layer==='membership'&&lost.includes(i));
  const marker=diff?'Δ':'';
  tile.innerHTML='<span>'+name(i)+(i===index?'*':'')+'</span><b>'+now+'</b><span>'+
   (diff?'was '+old:'H '+after.cells[i].height)+'</span>'+(marker?'<em>'+marker+'</em>':'');
  tile.setAttribute('aria-label',name(i)+(i===index?', edit cell':'')+', height '+after.cells[i].height+
   ', '+titles[layer]+(diff?' changed from '+old+' to ': ' ')+now+(i===here?', current step':''));
 }
 el('editList').textContent=(layer==='membership'?'Gained '+list(gained)+'. Lost '+list(lost)+'.':
   'Changed '+titles[layer]+' · '+list(changed)+'.')+
   ' Gauge '+name(gauge)+' · '+before.flow.counts[gauge]+' → '+after.flow.counts[gauge]+' cells.';
 const fork=editor.divergence(source);
 const stopChanged=before.end[source]!==after.end[source];
 const describe=(run,i)=>{
  const n=run.cells[i].receiver;
  return n?name(n.index)+' (slope '+n.drop+' ÷ '+lengthLabel(n)+(n.distance===1?' = ':' ≈ ')+Number(n.slope.toFixed(2))+')':'a stop';
 };
 let text='';
 if(fork===undefined){
  text=changes.arrows.length?'The route from '+name(source)+' stays the same. Try tracing '+name(changes.arrows[0])+'.':
   original===height?'Set a new height to compare two D8 runs. The original terrain stays intact.':'The height changed, but every arrow stayed the same.';
 }else{
  text=(fork===source?'':'The first arrow at '+name(source)+' stays the same. ')+
   'At '+name(fork)+', the next step changes from '+describe(before,fork)+' to '+describe(after,fork)+'. '+
   (stopChanged?'Final stop changes from '+name(before.end[source])+' to '+name(after.end[source])+'.':
    'Both routes end at '+name(after.end[source])+'.');
 }
 el('editReason').textContent=text;
 const ties=changes.arrows.filter(i=>after.cells[i].tied);
 el('editNote').hidden=!ties.length;
 el('editNote').textContent=ties.map(i=>name(i)+' has equal steepest slopes. The clockwise scan from north selects '+name(after.cells[i].receiver.index)+'.').join(' ');
}
function drawProfile(points,other){
 const {raw,step}=labState;
 const high=Math.max(points[0].height,other[0].height),low=Math.min(points.at(-1).height,other.at(-1).height);
 const length=Math.max(1,points.at(-1).distance,other.at(-1).distance);
 const px=p=>34+312*p.distance/length;
 const py=p=>high===low?82:26+106*(high-p.height)/(high-low);
 const coords=list=>list.map(p=>px(p)+','+py(p)).join(' ');
 const color=raw?'#924211':'#115850';
 const ticks=high===low?[high]:[high,low];
 let svg='<title id="plotTitle">Height by distance. '+points.map(p=>labAddress(p.index)+' height '+p.height+' at '+p.distance.toFixed(2)).join(', ')+'</title>';
 svg+='<g font-size="14" fill="#143d3a" text-anchor="middle">';
 for(const h of ticks){
  const y=py({height:h});
  svg+='<path d="M30 '+y+'H355" stroke="#c2d3c9"/><text x="15" y="'+(y+5)+'">'+h+'</text>';
 }
 svg+='<text x="15" y="14" font-size="12">H</text><text x="190" y="174">Distance along path (cell widths)</text>';
 if(other.length>1)svg+='<polyline points="'+coords(other)+'" stroke="#62776d" stroke-width="2.5" stroke-dasharray="5 5" fill="none"/>';
 else if(other[0].height!==points[0].height)svg+='<circle cx="34" cy="'+py(other[0])+'" r="5" fill="#62776d"/>';
 if(points.length>1){
  svg+='<polyline points="'+coords(points)+'" stroke="'+color+'" stroke-width="4" fill="none"/>';
 }
 points.forEach((p,k)=>{
  const x=px(p),y=py(p);
  svg+='<g data-step="'+k+'"><rect x="'+(x-16)+'" y="2" width="32" height="154" fill="transparent"/>'+
   '<circle cx="'+x+'" cy="'+y+'" r="'+(k===step?8:5)+'" stroke="'+color+'" stroke-width="3" fill="'+(k===step?color:'white')+'"/>'+
   '<text x="'+x+'" y="'+(y-12)+'">'+labAddress(p.index)+'</text><text x="'+x+'" y="153">'+Number(p.distance.toFixed(2))+'</text></g>';
 });
 el('labPlot').innerHTML=svg+'</g>';
}
function renderReach(run,source){
 const gauge=Number(el('editGauge').value),name=labAddress;
 const {counts,status,choices,witness}=D8.uncertainty(run.cells,gauge);
 const labels={must:'Must',might:'Might',cannot:'Cannot'};
 Object.keys(labels).forEach((key,i)=>{
  el('reachTotals').children[i].textContent=labels[key]+' · '+counts[key];
 });
 const twin=labState.example.id==='twin-valleys';
 el('tieDemo').hidden=!twin;
 const target=twin&&gauge===21?'Pine (E2)':twin&&gauge===23?'Reed (E4)':name(gauge);
 el('reachTitle').textContent=name(source)+' '+status[source]+' reach '+target;
 const range=counts.might?counts.must+'–'+(counts.must+counts.might):counts.must;
 el('reachRange').textContent='Contributing cells including the gauge · '+range+'. Clockwise D8 gives '+run.flow.counts[gauge]+'.'+
  (twin&&run.cells[7].height===3&&(gauge===21||gauge===23)?' B1 and B2 switch together, so only the two endpoints are possible.':'');
 const hit=witness(source,true),miss=witness(source,false);
 const showHit=!!hit&&(!miss||labState.hit);
 const path=showHit?hit:miss;
 for(const [id,list,on,label] of [['Hit',hit,showHit,'Reaches '],['Miss',miss,!showHit,'Misses ']]){
  const button=el('show'+id);
  button.textContent=label+name(gauge);
  button.disabled=!list;pressed(button.id,on);
  el(id.toLowerCase()+'Path').textContent=list?list.map(name).join(' → ')+
   (id==='Miss'?' ('+run.cells[list.at(-1)].stop+' stop)':''):'No such route.';
 }
 const fork=path.find(i=>i!==gauge&&choices[i].length>1);
 el('forkInfo').textContent=source===gauge?'The starting cell is the gauge.':
  fork===undefined?'There is no downhill tie on this route.':
  'At '+name(fork)+', '+choices[fork].map(name).join(' and ')+' are equally steep. The clockwise rule picks '+name(choices[fork][0])+'.';
 el('labLegend').textContent='Pick a starting cell. The outlined route shows one example. ◎ marks the gauge. Outside the route, numbers show height.';
 run.cells.forEach((cell,i)=>{
  const tile=el('labGrid').children[i],k=path.indexOf(i);
  const next=k<0?undefined:path[k+1];
  const arrow=cell.neighbors.find(n=>n.index===next);
  tile.classList.remove('current');
  tile.classList.toggle('route',k>=0);
  tile.dataset.state=status[i];
  tile.setAttribute('aria-label',name(i)+', height '+cell.height+', '+status[i]+' reach '+name(gauge)+
   (i===gauge?', gauge':arrow?', route to '+name(next):k>=0?', stop':''));
  tile.innerHTML='<span>'+name(i)+'</span><b>'+(i===gauge?'◎':arrow?.arrow??(k>=0?'•':cell.height))+
   '</b><span>'+labels[status[i]]+'</span>';
 });
}
el('labSweep').onclick=()=>{
 Object.assign(labState,{sweeping:true,editing:false,raw:false,reach:false,step:0});
 renderLab();
};
for(const up of [false,true])el(up?'varyUp':'varyDown').onclick=()=>{
 labState.up=up;labState.all=false;renderLab();
};
for(const all of [false,true])el(all?'allTrials':'oneTrial').onclick=()=>{
 labState.all=all;renderLab();
};
el('varyCell').onchange=()=>{labState.all=false;renderLab()};
el('varyStep').onchange=renderLab;
function renderSweep(){
 const {example,up,all,trialSource:source}=labState,name=labAddress;
 const step=Number(el('varyStep').value),index=Number(el('varyCell').value);
 const twin=example.id==='twin-valleys';
 const anchor=twin?21:labState.model.slope.end[example.source];
 if(labState.sweepStep!==step){
  labState.sweep=TerrainLab.sensitivity(example.heights,anchor,step);
  labState.sweepStep=step;
 }
 const {before,trials,baseline,affected,switches,flips,arrowOnly}=labState.sweep;
 const {after,changes,proposal,transitions,success}=trials[2*index+Number(up)];
 const changed=changes.destinations;
 pressed('varyUp',up);pressed('varyDown',!up);pressed('allTrials',all);pressed('oneTrial',!all);
 el('labTitle').textContent=all?'Final stop changes':name(index)+' · '+before.cells[index].height+' → '+after.cells[index].height;
 el('labLegend').textContent=all?'Each number counts trials in which that starting cell changed final stop. Select a cell to trace it for the current edit.':
  'Each tile shows its final stop before and after the edit. Gold marks a switch. Orange outlines the edit. Pick any tile to trace its route.';
 const max=Math.max(1,...affected);
 before.cells.forEach((cell,i)=>{
  const tile=el('labGrid').children[i],from=name(before.end[i]),to=name(after.end[i]);
  tile.disabled=false;
  tile.className=!all&&i===index?'edited':'';
  tile.style.setProperty('--land',all?'hsl(38 90% '+(96-28*affected[i]/max)+'%)':from===to?'#eff5ed':'#ffdc9e');
  tile.setAttribute('aria-pressed',String(i===source));
  tile.setAttribute('aria-label',name(i)+(i===index?', edited':'')+(all?', changed stop in '+affected[i]+' trials':', final stop '+from+' to '+to));
  tile.innerHTML='<span>'+name(i)+'</span><b>'+(all?affected[i]:from===to?'=':from+'→')+'</b><span>'+(all?'of '+trials.length:to)+'</span>';
 });
 const reason=after.cells[index].stop;
 const level=after.cells[index].neighbors.filter(n=>n.drop===0).map(n=>name(n.index));
 const explanation=reason==='flat'?' '+name(index)+' is level with '+level.join(', ')+' and has no lower neighbor, so flow stops here.':
  reason?' '+name(index)+' is a '+reason+' stop.':'';
 el('trialTitle').textContent=name(index)+' '+(up?'raised':'lowered')+' by '+step+' · '+changed.length+' of '+before.cells.length+' redirected';
 el('trialResult').textContent=changes.arrows.length+' arrows changed.'+
  explanation+
  (changed.length?' New final stop for '+changed.map(name).join(', ')+'.':' All final stops stayed the same.');
 const trace=run=>D8.trace(run.cells,source).map(name).join(' → ');
 el('trialTrace').textContent='Before · '+trace(before)+'  |  After · '+trace(after);
 const cols=[...new Set(after.end)].sort((a,b)=>a-b);
 const table=el('trialMatrix');
 table.tHead.innerHTML='<tr><th scope="col">From ↓</th>'+cols.map(i=>'<th scope="col">'+name(i)+'</th>').join('')+'</tr>';
 table.tBodies[0].innerHTML=[...transitions].map(([i,row])=>'<tr><th scope="row">'+name(i)+'</th>'+
  cols.map(j=>'<td class="'+(i!==j&&row.has(j)?'transfer':'')+'">'+(row.get(j)||0)+'</td>').join('')+'</tr>').join('');
 el('trialProposal').textContent='Highest accumulation within 2 cells of '+name(anchor)+' · '+name(baseline)+' → '+name(proposal)+'.';
 el('sweepTitle').textContent=trials.length+' trials · ±'+step+' per cell';
 el('sweepStats').textContent=switches+' changed final stops. '+arrowOnly+' changed arrows only. '+flips+' changed the suggested outlet.';
 el('sweepChallenge').hidden=!twin;
 el('trialFeedback').textContent='';
 el('checkTrial').onclick=()=>{
  const i=changed[0];
  el('trialFeedback').textContent=(success?'Solved. ':'Keep exploring. ')+changed.length+' cells changed final stop.'+
   (i===undefined?' Try changing a channel height.': ' For example, '+name(i)+' switched from '+name(before.end[i])+' to '+name(after.end[i])+'.');
 };
}
function renderLab(){
 const {example,model,raw,step,predicting:quiz,editing,editor}=labState;
 const source=editing?labState.editSource:labState.source;
 const run=editing?editor.current.after:raw?model.raw:model.slope;
 const points=TerrainLab.profile(run.cells,source);
 const other=TerrainLab.profile((editing?editor.before:raw?model.slope:model.raw).cells,source);
 const here=points[step],path=points.map(p=>p.index);
 const name=labAddress;
 const reach=labState.reach;
 const sweeping=labState.sweeping;
 pressed('labSweep',sweeping);el('labSweep').disabled=quiz;
 el('sweepTools').hidden=el('sweepPanel').hidden=!sweeping;
 el('labGrid').classList.toggle('sweeping',sweeping);
 pressed('labSlope',!raw&&!editing&&!sweeping);pressed('labRaw',raw);pressed('labEdit',editing&&!reach);pressed('labReach',reach);
 el('labSlope').disabled=el('labRaw').disabled=el('labEdit').disabled=el('labReach').disabled=quiz;
 el('editTools').hidden=!editing;
 for(const id of ['editLayers','editHint','editList','editStory'])el(id).hidden=!editing||reach;
 el('reachPanel').hidden=el('reachTotals').hidden=!reach;
 el('labGrid').classList.toggle('reach',reach);
 el('ruleComparison').hidden=editing;
 el('labGrid').classList.toggle('editing',editing);
 el('labWarning').hidden=!raw;
 el('labTitle').textContent=quiz?'Read the heights':example.name+' · '+name(source);
 el('mapName').textContent=example.name;
 el('labQuiz').hidden=!quiz;el('labResults').hidden=quiz||reach||sweeping;
 if(sweeping)return renderSweep();
 const max=Math.max(...run.cells.map(c=>c.height),1);
 const min=Math.min(...run.cells.map(c=>c.height),0);
 run.cells.forEach(({height,receiver},i)=>{
  const tile=el('labGrid').children[i],changed=!quiz&&model.arrows.includes(i);
  tile.disabled=quiz;
  tile.style.setProperty('--land','hsl(75 36% '+(94-(height-min)/(max-min)*20)+'%)');
  tile.classList.remove('changed','added','removed','edited');
  tile.setAttribute('aria-pressed',String(i===source));
  tile.classList.toggle('route',!quiz&&path.includes(i));
  tile.classList.toggle('current',!quiz&&here.index===i);
  tile.setAttribute('aria-label',name(i)+', height '+height+(quiz?'':', '+(receiver?receiver.direction+' to '+name(receiver.index):'stop')+
   (changed?', arrow differs':'')+(i===here.index?', current step':'')));
  tile.innerHTML='<span>'+name(i)+'</span><b>'+(quiz?height:receiver?.arrow??'•')+'</b>'+
   (quiz?'':'<span>'+height+'</span>')+(changed?'<em>Δ</em>':'');
 });
 el('labLegend').textContent=quiz?'Numbers show elevation. The outlined starting square is D2.':
  'Pick any square to start. H and the tile numbers show height. The outline marks the source, the dark tile follows the profile. Δ marks a changed arrow. A dot means stop.'+
  (example.id==='junction'?' Viewing these paths makes subsequent Junction attempts practice.':'');
 if(quiz)return;
 if(reach)return renderReach(run,source);
 el('northResult').hidden=editing||!labState.answer;
 el('northResult').textContent=labState.answer;
 const route=list=>list.map(p=>name(p.index)).join(' → ');
 const same=route(points)===route(other);
 el('labPath').textContent=(raw?'Raw drop':'D8 slope')+' · '+route(points)+
  (same?' · Both routes agree.':' | Dashed '+(raw?'D8':'raw drop')+' · '+route(other));
 if(editing)el('labPath').textContent='Edited · '+route(points)+(same?' · Same route as original.':' | Original (dashed) · '+route(other));
 drawProfile(points,other);
 const slider=el('labStep');
 slider.max=points.length-1;slider.value=step;slider.disabled=points.length===1;
 const cell=run.cells[here.index],n=cell.receiver;
 const pointText=name(here.index)+' · height '+here.height+' · distance '+Number(here.distance.toFixed(2));
 slider.setAttribute('aria-valuetext',pointText);
 const count=run.flow.counts[here.index];
 el('labPoint').textContent=pointText+' · '+count+' contributing '+(count===1?'cell.':'cells.')+
  (n?' Next '+name(n.index)+' · drop '+n.drop+' over '+lengthLabel(n)+' · slope '+n.slope.toFixed(2)+'.':
   ' Stop ('+cell.stop+'). No lower neighbor.')+(cell.tied?' Equal best choices. First clockwise from north wins.':'');
 if(editing){renderEdit(source,here.index);return}
 const fork=path.find(i=>model.arrows.includes(i));
 if(fork!==undefined){
  const a=model.slope.cells[fork].receiver,b=model.raw.cells[fork].receiver;
  const join=path.slice(path.indexOf(fork)+1).find(i=>other.some(p=>p.index===i));
  const explain=n=>name(n.index)+' drops '+n.drop+' over '+lengthLabel(n)+' (slope '+n.slope.toFixed(2)+')';
  el('labReason').textContent='At '+name(fork)+', '+explain(a)+'. '+explain(b)+'. D8 uses the steeper slope.'+
   (join===undefined?' The paths end separately.':' The paths meet again at '+name(join)+'.');
 }else el('labReason').textContent=points.length===1?'A stationary drop has one profile point and travels zero distance.':
   'Both rules choose the same steps for this source. A diagonal spans √2 cell widths.';
 el('labStats').innerHTML=[['Arrows',model.arrows],['Counts',model.counts],['Destinations',model.destinations]]
  .map(([title,values])=>'<div><b>'+values.length+'</b>'+title+'</div>').join('');
 el('labJump').replaceChildren();
 if(example.id==='twin-valleys'){
  const lost=[...D8.watershed(model.slope.flow,13)].filter(i=>!D8.reaches(model.raw.flow,i,13)).sort((a,b)=>a-b);
  el('labDifference').textContent='Both rules give Pine '+model.slope.flow.counts[21]+' and Reed '+model.slope.flow.counts[23]+
   '. At C4 the count falls from '+model.slope.flow.counts[13]+' to '+model.raw.flow.counts[13]+
   ' because '+lost.map(name).join(' and ')+' bypass C4 under raw drop.';
  for(const i of lost)button('labJump','Trace '+name(i),()=>{
   labState.source=i;labState.step=0;renderLab();
   const tile=el('labGrid').children[i];
   tile.focus({preventScroll:true});el('labGrid').scrollIntoView({block:'start'});
  });
 }else el('labDifference').textContent=model.destinations.length?'Some sources drain to different stops.':model.arrows.length?'The arrows change, but every source reaches its original stop.':'Both rules agree on this terrain.';
 el('labCounts').tBodies[0].innerHTML=run.cells.map((c,i)=>'<tr'+(model.counts.includes(i)?' class="lost"':'')+'><th scope="row">'+name(i)+(model.counts.includes(i)?' Δ':'')+'</th><td>'+model.slope.flow.counts[i]+'</td><td>'+model.raw.flow.counts[i]+'</td></tr>').join('');
}
el('labPlot').onclick=e=>{
 const dot=e.target.closest('[data-step]');
 if(dot){labState.step=Number(dot.dataset.step);renderLab()}
};
el('labStep').oninput=()=>{labState.step=Number(el('labStep').value);renderLab()};
el('labTerrain').onchange=el('labReset').onclick=loadTerrain;
for(const raw of [false,true])el(raw?'labRaw':'labSlope').onclick=()=>{
 labState.sweeping=false;labState.editing=false;labState.reach=false;labState.raw=raw;labState.step=0;renderLab();
};
for(const b of el('labQuiz').querySelectorAll('button'))b.onclick=()=>{
 const guess=b.dataset.guess;
 const end=labAddress(labState.model.slope.end[labState.source]);
 labState.predicting=false;
 labState.answer=(northSeen?'Practice · ':guess==='skip'?'Revealed · ':'First try · ')+
  (guess==='skip'?'':guess===end?'Correct. ':'You chose '+guess+'. ')+
  'D2 drains north to '+end+'. Height falls from 6 to 0 while the path moves up the screen.';
 northSeen=true;renderLab();el('labStep').focus();
};
el('openLab').onclick=()=>requestMap('Terrain lab',()=>{
 switchMap(false);setQueue(false);
 el('valleys').hidden=true;el('lab').hidden=false;
 pressed('openLab',true);pressed('learn',false);pressed('analyze',false);
 if(!labState)loadTerrain();else renderLab();
 el('labTitle').focus({preventScroll:true});window.scrollTo(0,0);
});
