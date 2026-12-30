// Mirror the active viewport after the route and cursor are both up to date.
// The preview never performs a second lookup or changes the selected pixel.
const refreshTerrainPreview=(()=>{
 const narrow=matchMedia('(max-width:760px)');
 const thumb=el('pixelThumb'),toggle=el('toggleThumb');
 function refresh(){
  if(!narrow.matches)return;
  el('pixelAddress').textContent=el('demCell').textContent;
  if(thumb.hidden)return;
  const source=el('demCanvas'),cursor=el('demCursor');
  if(!cursor.style.left||!source.width||!source.height)return;
  const ctx=thumb.getContext('2d'),scale=112/Math.max(source.width,source.height);
  const w=scale*source.width,h=scale*source.height;
  ctx.clearRect(0,0,112,112);
  ctx.drawImage(source,(112-w)/2,(112-h)/2,w,h);
  const x=(112-w)/2+w*parseFloat(cursor.style.left)/100;
  const y=(112-h)/2+h*parseFloat(cursor.style.top)/100;
  ctx.beginPath();ctx.arc(x,y,5,0,2*Math.PI);
  ctx.lineWidth=6;ctx.strokeStyle='#153b39';ctx.stroke();
  ctx.lineWidth=3;ctx.strokeStyle='white';ctx.stroke();
 }
 narrow.addEventListener('change',refresh);
 toggle.onclick=()=>{
  thumb.hidden=!thumb.hidden;
  toggle.setAttribute('aria-expanded',String(!thumb.hidden));
  toggle.textContent=thumb.hidden?'Show preview':'Hide preview';
  refresh();
 };
 function go(node){
  node.focus({preventScroll:true});
  node.scrollIntoView({block:'center'});
 }
 el('returnToMap').onclick=()=>go(el('demCanvas'));
 el('jumpSearch').onclick=()=>go(el('geoArea'));
 el('jumpEvidence').onclick=()=>go(el('geoReference'));
 el('jumpBasins').onclick=()=>go(el('basinSummary'));
 el('basinSummary').tabIndex=-1;
 el('jumpProject').onclick=()=>{
  el('projectDesk').open=true;
  go(el('projectDesk').querySelector('summary'));
 };
 return refresh;
})();
