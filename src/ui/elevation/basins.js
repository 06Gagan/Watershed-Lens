const GeoBasins=(()=>{
 function compare(g,flow,a,b){
  if(![a,b].every(i=>Number.isInteger(i)&&g.valid[i]&&flow.counts[i]))
   throw new RangeError('Choose two valid routed cells.');
  // Reuse the export traversal. The first mask becomes a compact map of membership.
  const mask=basinMask(g,flow,a),other=a===b?mask:basinMask(g,flow,b);
  let shared=0,left=g.width,right=0,top=g.height,bottom=0;
  for(let i=0;i<mask.length;i++){
   if(mask[i]===255)continue;
   if(other[i])mask[i]|=2;
   if(!mask[i])continue;
   if(mask[i]===3)shared++;
   const x=i%g.width,y=Math.floor(i/g.width);
   left=Math.min(left,x);right=Math.max(right,x);
   top=Math.min(top,y);bottom=Math.max(bottom,y);
  }
  const union=flow.counts[a]+flow.counts[b]-shared;
  return {mask,shared,union,left,right,top,bottom};
 }
 function draw(g,a,b,{mask,left,right,top,bottom}){
  const canvas=el('basinCanvas');
  const width=right-left+1,height=bottom-top+1;
  const scale=720/Math.max(width,height);
  canvas.width=800;canvas.height=Math.max(200,Math.ceil(height*scale)+80);
  const ctx=canvas.getContext('2d');
  ctx.fillStyle='#edf1e9';ctx.fillRect(0,0,canvas.width,canvas.height);
  ctx.translate((canvas.width-width*scale)/2,(canvas.height-height*scale)/2);
  const tile=document.createElement('canvas');
  tile.width=width;tile.height=height;
  const surface=tile.getContext('2d'),pixels=surface.createImageData(width,height);
  const colors=[[237,241,233,255],[0,124,121,255],[193,103,22,255],[83,63,139,255]];
  const missing=[167,174,180,255];
  for(let y=0;y<height;y++)for(let x=0;x<width;x++){
   const id=mask[(top+y)*g.width+left+x];
   pixels.data.set(colors[id]||missing,4*(y*width+x));
  }
  surface.putImageData(pixels,0,0);
  ctx.imageSmoothingEnabled=false;
  ctx.drawImage(tile,0,0,width*scale,height*scale);
  for(const i of a===b?[a]:[a,b]){
   ctx.save();
   ctx.translate((i%g.width-left+.5)*scale,(Math.floor(i/g.width)-top+.5)*scale);
   ctx.beginPath();
   if(i===a)ctx.arc(0,0,19,0,2*Math.PI);
   else{ctx.rotate(Math.PI/4);ctx.rect(-11,-11,22,22)}
   ctx.lineWidth=11;ctx.strokeStyle='white';ctx.stroke();
   ctx.lineWidth=5;ctx.strokeStyle='#102b30';ctx.stroke();ctx.restore();
  }
 }
 function clear(){
  el('geoBasins').hidden=true;
  el('basinSummary').textContent=el('basinWarning').textContent='';
  el('basinCanvas').width=1;
 }
 function show(g,flow,a,b){
  clear();
  const data=compare(g,flow,a,b),{shared,union}=data;
  const cells=n=>n+' '+(n===1?'cell':'cells');
  const lines=[],warnings=[];
  for(const [label,i] of [['A',a],['B',b]]){
   const count=flow.counts[i],flags=flow.boundary[i];
   lines.push(label+' · row '+(Math.floor(i/g.width)+1)+', column '+(i%g.width+1)+' · '+cells(count)+' · '+cells(count-shared)+' exclusive');
   if(flags)warnings.push(label+' may be incomplete near '+[flags&1?'a grid edge':'',flags&2?'NoData':''].filter(Boolean).join(' and ')+'.');
  }
  lines.push('Shared · '+cells(shared)+' of '+union+' in the union ('+Number((100*shared/union).toPrecision(4))+'%).');
  lines.push(a===b?'Both picks use the same outlet.':!shared?'No upstream land is shared.':
   (shared===flow.counts[a]?'A drains through B.':'B drains through A.'));
  draw(g,a,b,data);
  el('basinSummary').textContent=lines.join('\n');
  el('basinWarning').textContent=warnings.join('\n');
  el('geoBasins').hidden=false;
  return {shared,union};
 }
 return {compare,show,clear};
})();
