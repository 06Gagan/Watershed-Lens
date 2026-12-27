// Replay a prefix of the actual queue on this 25-cell teaching map.
function drawQueue(){
 el('comparison').hidden=true;
 const k=Number(el('position').value);
 const done=flow.order.slice(0,k);
 const ready=flow.order.slice(k,flow.tail[k]);
 const processed=new Set(done);
 const waiting=i=>flow.donors[i].filter(j=>!processed.has(j));
 const partial=ids.map(i=>1+flow.donors[i].reduce((sum,j)=>
  sum+(processed.has(j)?flow.counts[j]:0),0));
 const last=done.at(-1),target=k?next(last):-1;
 let message='Start with '+ready.length+' cells that have no incoming arrows. A1 goes first.';
 if(target>=0){
  const sent=flow.counts[last],total=partial[target],left=waiting(target);
  message=address(last)+' sends '+sent+' to '+address(target)+'. '+address(target)+' now has '+
   (total-sent)+' + '+sent+' = '+total+'. '+
   (left.length?'Still waiting for '+left.map(address).join(', ')+'.':'All inputs received. '+address(target)+' joins the queue.');
 }else if(k){
  message=address(last)+' has no downstream receiver. Its final count is '+partial[last]+'.';
 }
 if(k===ids.length)message+=' Pine '+partial[21]+' + Reed '+partial[23]+' = '+ids.length+' starting squares.';
 el('event').textContent=message;
 el('counter').textContent=k+' of '+ids.length+' processed';
 const atStart=k===0&&document.activeElement===el('previous');
 const atEnd=k===ids.length&&document.activeElement===el('advance');
 if(atStart||atEnd)el('position').focus();
 el('previous').disabled=k===0;
 el('advance').disabled=k===ids.length;
 el('queueLabel').textContent=ready.length?'Ready queue · '+ready.length+' cells, first on the left':'Queue empty';
 el('ready').innerHTML=ready.map(i=>'<span>'+address(i)+'</span>').join('');
 el('sequence').textContent=done.map(address).join(' → ')||'No cells processed yet.';
 el('map').classList.remove('inspect');
 const tiles=ids.map(i=>{
  const state=processed.has(i)?'Done':waiting(i).length?'Wait '+waiting(i).length:'Ready';
  const fill=state==='Done'?'#ecf0e9':state==='Ready'?'#a9e3cd':'#ffe2a9';
  const border=i===target?'#8a3b12':i===last?'#364b9e':'none';
  return `<g transform="translate(${x(i)} ${y(i)})">
   <rect x="-37" y="-37" width="74" height="74" rx="8" fill="${fill}" stroke="${border}" stroke-width="4"/>
   <text y="-17" font-size="14">${address(i)} ${cells[i].receiver?.arrow??'•'}</text>
   <text y="9" font-size="25" font-weight="bold">${partial[i]}</text>
   <text y="28" font-size="13">${state}</text></g>`;
 });
 el('map').innerHTML='<title id="mapdesc">Current counts. '+ids.map(i=>address(i)+' '+partial[i]).join(', ')+
  '</title><g text-anchor="middle" fill="#123e3d">'+tiles.join('')+
  '<text x="140" y="447">Pine</text><text x="300" y="447">Reed</text></g>';
 el('legend').textContent='Large number = area counted so far. Wait = inputs still missing. Blue marks the last cell processed. Brown marks its receiver.';
}
function setQueue(open){
 el('guides').hidden=open;
 for(const id of ['panel','tools','targets'])el(id).hidden=open;
 el('queuePanel').hidden=!open;
 el('toggleQueue').textContent=open?(analyzing?'Return to analysis':'Return to lesson'):'Flow queue';
 el('toggleQueue').setAttribute('aria-expanded',String(open));
 draw();
}
function jump(k){el('position').value=k;drawQueue()}
el('position').max=ids.length;
el('position').oninput=drawQueue;
el('toggleQueue').onclick=()=>{switchMap(false);setQueue(el('queuePanel').hidden)};
el('advance').onclick=()=>jump(Number(el('position').value)+1);
el('previous').onclick=()=>jump(Number(el('position').value)-1);
el('rewind').onclick=()=>jump(0);
const arrivals=flow.donors[6].map(i=>flow.order.indexOf(i)+1);
el('waitB2').onclick=()=>jump(Math.min(...arrivals));
el('readyB2').onclick=()=>jump(Math.max(...arrivals));
el('totals').onclick=()=>jump(ids.length);
el('reset').onclick=()=>{switchMap(false);analysisCase=defaultCase;traceView.step=0;el('position').value=0;el('inspection').open=false;el('cell').value='7';
 el('labTerrain').selectedIndex=0;labState=null;
 clearPending();el('caseTools').open=false;el('caseNotes').value='';caseStatus('');syncReferences();
 Object.assign(lessonLens,{learn:'arrow',analysis:'math',cell:-1,step:0});
 el('baseline').selectedIndex=0;learnLayer=analysisLayer='Arrows';el('labels').checked=false;moveFocus(7);
 learnInspector=false;view='inspect';mode(false);start(0)};
el('traceStep').oninput=()=>{traceView.step=Number(el('traceStep').value);draw()};
el('traceStart').onclick=()=>{traceView.step=0;draw();el('traceStep').focus()};
