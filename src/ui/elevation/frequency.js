const FrequencyMap=(()=>{
 const panel=el('frequencyMap'),canvas=el('frequencyCanvas'),readout=el('frequencyReadout');
 const variable=el('frequencyVariable'),home=el('frequencyTarget');
 function clear(){
  panel.hidden=true;
  canvas.onclick=canvas.onkeydown=variable.onclick=home.onclick=null;
  canvas.width=1;
  readout.textContent=el('frequencyExtent').textContent='';
 }
 function show(g,target,hits,trials){
  clear();
  const {width,height,valid}=g;
  let left=target%width,right=left,top=Math.floor(target/width),bottom=top;
  let witness=-1,delta=Infinity;
  for(let i=0;i<hits.length;i++)if(valid[i]&&hits[i]){
   const col=i%width,row=Math.floor(i/width);
   left=Math.min(left,col);right=Math.max(right,col);
   top=Math.min(top,row);bottom=Math.max(bottom,row);
   // Start inspection at the most evenly divided outcome, with row-major ties.
   const gap=Math.abs(2*hits[i]-trials);
   if(hits[i]<trials&&gap<delta){witness=i;delta=gap}
  }
  const x=Math.max(0,left-1),y=Math.max(0,top-1);
  const w=Math.min(width,right+2)-x,h=Math.min(height,bottom+2)-y;
  const tile=document.createElement('canvas');
  tile.width=w;tile.height=h;
  const surface=tile.getContext('2d'),pixels=surface.createImageData(w,h);
  for(let r=0;r<h;r++)for(let c=0;c<w;c++){
   const i=(y+r)*width+x+c,p=hits[i]/trials;
   const color=!valid[i]?[150,156,168]:!p?[241,243,233]:p===1?[0,101,101]:
    [252-70*p,225-148*p,154-134*p];
   pixels.data.set(color,4*(r*w+c));pixels.data[4*(r*w+c)+3]=255;
  }
  surface.putImageData(pixels,0,0);
  const scale=Math.min(110,Math.max(1,720/Math.max(w,h)));
  canvas.width=Math.max(400,Math.ceil(w*scale)+88);
  canvas.height=Math.max(250,Math.ceil(h*scale)+88);
  const dx=(canvas.width-w*scale)/2,dy=(canvas.height-h*scale)/2;
  const ctx=canvas.getContext('2d');
  ctx.imageSmoothingEnabled=false;
  let current=target;
  function mark(i,circle){
   const cx=dx+(i%width-x+.5)*scale,cy=dy+(Math.floor(i/width)-y+.5)*scale;
   const radius=Math.max(canvas.width*(circle?.016:.027),scale*(circle?.25:.46));
   ctx.beginPath();
   if(circle)ctx.arc(cx,cy,radius,0,Math.PI*2);
   else ctx.rect(cx-radius,cy-radius,radius*2,radius*2);
   ctx.strokeStyle='white';ctx.lineWidth=canvas.width*.011;ctx.stroke();
   ctx.strokeStyle='#132c34';ctx.lineWidth=canvas.width*.005;ctx.stroke();
  }
  function inspect(i){
   current=i;
   ctx.fillStyle='#dce6de';ctx.fillRect(0,0,canvas.width,canvas.height);
   ctx.drawImage(tile,dx,dy,w*scale,h*scale);
   mark(target,true);mark(i,false);
   const location='Row '+(Math.floor(i/width)+1)+' · Column '+(i%width+1);
   readout.textContent=location+(i===target?' · Target':'')+' · '+(!valid[i]?'NoData':
    hits[i]+' of '+trials+' trials ('+Number((100*hits[i]/trials).toFixed(1))+'%)');
  }
  canvas.onkeydown=e=>{
   const i=mapDestination(e,current,width,height,{x,y,w,h});
   if(i!==null)inspect(i);
  };
  canvas.onclick=e=>{
   const rect=canvas.getBoundingClientRect();
   const col=Math.floor(((e.clientX-rect.left)*canvas.width/rect.width-dx)/scale);
   const row=Math.floor(((e.clientY-rect.top)*canvas.height/rect.height-dy)/scale);
   if(col>=0&&col<w&&row>=0&&row<h)inspect((y+row)*width+x+col);
  };
  variable.hidden=witness<0;
  if(witness>=0)variable.onclick=()=>{inspect(witness);canvas.focus()};
  home.onclick=()=>{inspect(target);canvas.focus()};
  el('frequencyExtent').textContent='Showing '+w+' × '+h+' cells around the sampled watershed. Darker orange means more trials reached the target. Frequencies depend on the assumed errors.';
  inspect(target);panel.hidden=false;
 }
 return {show,clear};
})();
