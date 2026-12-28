(()=>{
 const panel=el('classroom'),reason=el('practiceReason'),save=el('savePractice');
 const preview=el('practicePreview'),notice=el('practiceSaveStatus');
 function update(){
  const rows=window.practiceSummary();
  save.disabled=rows.every(r=>r.status==='Unfinished');
  preview.textContent=[
   'Watershed Lens · D8 practice · synthetic grids',
   ...rows.map(({skill,status},i)=>(i+1)+'. '+skill+' — '+status),
   '', 'Learner explanation', reason.value.trim()||'(none)'
  ].join('\n');
  notice.textContent=save.disabled?'Finish one grid to enable saving.':'';
 }
 function clear(){
  reason.value='';
  update();
 }
 panel.addEventListener('toggle',update);
 reason.addEventListener('input',update);
 el('reset').addEventListener('click',()=>{panel.open=false;clear()});
 el('dropNext').addEventListener('click',()=>{
  if(window.practiceSummary().every(r=>r.status==='Unfinished'))clear();
 });
 el('dropPractice').addEventListener('practicechange',update);
 save.onclick=()=>{
  update();
  if(save.disabled)return;
  downloadCase('watershed-practice.txt','text/plain;charset=utf-8',preview.textContent);
  notice.textContent='Download requested. Check the file before sharing.';
 };
 update();
})();
