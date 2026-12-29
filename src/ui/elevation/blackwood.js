(()=>{
 const surface=el('bwSurface'),rule=el('bwRule'),ctx=el('bwMap').getContext('2d');
 function show(){
  const c=BlackwoodData.runs[surface.selectedIndex][rule.selectedIndex];
  const cells=new Uint8Array(65536);
  for(const [spans,bit] of [[BlackwoodData.reference,1],[c.spans,2]]){
   for(let j=0;j<spans.length;j+=2)
    for(let i=spans[j];i<spans[j+1];i++)cells[i]|=bit;
  }
  ctx.clearRect(0,0,512,512);
  cells.forEach((v,i)=>{
   if(!v)return;
   const x=i%256,y=i>>8;
   ctx.fillStyle=v===3?'#12625e':v===1?((x+y)%4?'#f6b15a':'#8c4304'):(x%2||y%2?'#7347a2':'#efe6ff');
   ctx.fillRect(x*2,y*2,2,2);
  });
  const x=c.i%256,y=c.i>>8;
  ctx.beginPath();ctx.arc(2*x+1,2*y+1,8,0,2*Math.PI);
  ctx.strokeStyle='white';ctx.lineWidth=7;ctx.stroke();
  ctx.strokeStyle='black';ctx.lineWidth=3;ctx.stroke();
  const area=c.count*.0025,reference=11.2*1.609344**2;
  const error=100*(area/reference-1);
  el('bwResult').textContent=c.total+' candidates · row '+(y+1)+', column '+(x+1)+'. '+
   'Lens '+area.toFixed(4)+' km² vs USGS '+reference.toFixed(3)+' km² ('+(error>0?'+':'')+error.toFixed(2)+'%). '+
   'Overlap '+(100*c.shared/c.union).toFixed(2)+'% · '+c.shared+' shared of '+c.union+' cells. '+
   (c.union-c.count)+' USGS only · '+(c.count-c.shared)+' Lens only.'+(c.boundary?' Upstream coverage incomplete.':'');
 }
 surface.onchange=rule.onchange=show;
 el('blackwood').ontoggle=()=>{if(el('blackwood').open)show()};
})();
