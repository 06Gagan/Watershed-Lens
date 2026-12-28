// Independent synthetic windows. Only the D8 calculation is shared with Twin Valleys.
(()=>{
 const grids=[
  [[11,10,9],[6,10,9],[10,9,5]],
  [[5,9,10],[11,12,10],[10,8,9]],
  [[8,5,7],[6,5,8],[5,6,8]],
  [[11,6,9],[6,9,10],[8,7,9]]
 ];
 const grid=el('dropGrid'),message=el('dropMessage'),next=el('dropNext');
 const hint=el('dropHint'),reveal=el('dropReveal');
 const skills=['Drop versus slope','Diagonal distance','Equal heights','Direction order'];
 const tips=[
  'Compare the largest drop with the steepest slope. Divide by the distance before choosing.',
  'Divide each diagonal drop by √2. Compare the result with the best side slope.',
  'Circle only heights below the center. What happens if none qualify?',
  'Mark all equally steep downhill options. Scan clockwise from north to break the tie.'
 ];
 const results=[];
 window.practiceSummary=()=>skills.map((skill,i)=>({skill,status:results[i]||'Unfinished'}));
 let round,center,assisted,done;
 const slope=n=>n.direction+' drops '+n.drop+' ÷ '+(n.distance===1?'1':'√2')+' ≈ '+n.slope.toFixed(2);
 function score(){
  el('dropPractice').dispatchEvent(new Event('practicechange'));
  const count=status=>results.filter(value=>value===status).length;
  const first=count('First try'),helped=count('After help or retry'),revealed=count('Revealed');
  el('dropScore').textContent='First try '+first+' · After help or retry '+helped+' · Revealed '+revealed;
  const progress=el('dropSkills');
  progress.hidden=!results.length;
  if(!results.length){
   el('dropList').replaceChildren();
   el('dropAdvice').textContent='';
   return;
  }
  el('dropList').replaceChildren(...results.map((status,i)=>{
   const row=document.createElement('li');
   row.textContent=skills[i]+' — '+status;
   return row;
  }));
  const review=revealed?results.indexOf('Revealed'):results.indexOf('After help or retry');
  el('dropAdvice').textContent=review>=0?'Review grid '+(review+1)+'. '+tips[review]:
   results.length===skills.length?'Try Analyze → Guided investigations. Follow a drop to check a proposed gauge.':
   'On the next grid, explain your choice before checking it.';
  el('dropRepeat').hidden=results.length!==skills.length;
 }
 function start(index){
  if(index===0)results.length=0;
  round=index;
  center=D8.route(grids[index])[4];
  assisted=done=false;
  el('dropRound').textContent='Grid '+(round+1)+' of '+grids.length+' · Where will the drop go?';
  message.textContent='';
  next.hidden=true;
  hint.hidden=reveal.hidden=false;
  grid.replaceChildren();
  for(let i=0;i<9;i++){
   const n=center.neighbors.find(v=>v.index===i);
   const b=document.createElement('button'),z=document.createElement('b');
   b.textContent=n?n.arrow:'Stop';
   z.textContent=n?n.height:center.height;
   b.append(z);
   b.setAttribute('aria-label',(n?n.direction:'Center, stop here')+', height '+z.textContent);
   b.onclick=()=>answer(n);
   grid.append(b);
  }
  score();
 }
 function answer(choice,show=false){
  if(done)return;
  const win=center.receiver;
  if(!show&&(choice?.index??4)!==(win?.index??4)){
   assisted=true;
   const why=!choice?'Check whether any height is lower than '+center.height+'.':
    choice.drop<=0?'The selected height is '+(choice.drop===0?'equal to':'above')+' the center. Only a positive drop can move water.':
    D8.steepest(center).includes(choice.index)?'That slope ties for steepest. Apply the clockwise rule from north.':
    slope(choice)+'. Compare that slope with the other downhill options.';
   message.textContent=why+' Try again.';
   return;
  }
  done=true;
  results[round]=show?'Revealed':assisted?'After help or retry':'First try';
  const runner=center.neighbors.filter(n=>n.drop>0&&n.index!==win?.index).sort((a,b)=>b.slope-a.slope)[0];
  const proof=win?slope(win)+'. '+(runner?slope(runner)+'. ':'')+
   (center.tied?'The first tied direction clockwise from north wins.':'The steepest slope wins.'):
   'Stop here. All neighboring heights are equal or higher. Strict D8 stops on this flat.';
  message.textContent=(show?'Revealed. ':assisted?'Correct after help or retry. ':'Correct on the first try. ')+proof;
  for(const b of grid.children)b.disabled=true;
  const result=grid.children[win?.index??4];
  result.dataset.result='chosen';
  result.prepend('✓ ');
  hint.hidden=reveal.hidden=true;
  next.textContent=round===grids.length-1?'Practice again':'Next grid';
  next.hidden=false;
  score();
  next.focus();
 }
 hint.onclick=()=>{
  assisted=true;
  message.textContent='Subtract each neighbor’s height from '+center.height+'. Ignore zero and negative drops. Divide each remaining drop by its step length.';
 };
 reveal.onclick=()=>answer(null,true);
 next.onclick=()=>{start((round+1)%grids.length);el('dropRound').focus()};
 el('reset').addEventListener('click',()=>{start(0);el('dropPractice').open=false});
 start(0);
})();
