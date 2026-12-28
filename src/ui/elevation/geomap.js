// A north-up local basemap. Terrain colors encode relative height, never land cover.
const GeoMap=(()=>{
 const ink='#153e3d',paper='#f5f7ef',water='#0060bf';
 const relief=new WeakMap();
 function terrain(g){
  if(relief.has(g))return relief.get(g);
  const tile=document.createElement('canvas');
  tile.width=g.width;tile.height=g.height;
  const ctx=tile.getContext('2d'),image=ctx.createImageData(g.width,g.height);
  const palette=[[91,145,123],[165,192,142],[218,211,166],[207,176,142],[255,250,227]];
  for(let i=0;i<g.values.length;i++){
   const p=i*4,z=g.values[i],x=i%g.width;
   if(!g.valid[i]){image.data.set([177,179,185,255],p);continue}
   const rise=j=>g.valid[j]?g.values[j]-z:0;
   const dx=(x<g.width-1?rise(i+1):0)-(x?rise(i-1):0);
   const dy=rise(i+g.width)-rise(i-g.width);
   // Northwest lighting. Use raw slopes even when the stream overlay is conditioned.
   const light=Math.max(.54,Math.min(1.32,1+.52*(dx+dy)/g.size));
   const level=4*(z-g.min)/(g.max-g.min||1),k=Math.min(3,Math.floor(level));
   for(let c=0;c<3;c++)image.data[p+c]=light*(palette[k][c]*(1+k-level)+palette[k+1][c]*(level-k));
   image.data[p+3]=255;
  }
  ctx.putImageData(image,0,0);relief.set(g,tile);
  return tile;
 }
 function frame(g){
  const cell=900/Math.max(g.width,g.height),w=g.width*cell,h=g.height*cell;
  const width=Math.max(660,Math.ceil(w)+112),height=Math.max(220,Math.ceil(h)+112);
  return {cell,w,h,width,height,x:(width-w)/2,y:(height-h)/2};
 }
 function location(canvas,event,g){
  const rect=canvas.getBoundingClientRect(),f=frame(g);
  const x=(event.clientX-rect.left)*f.width/rect.width-f.x;
  const y=(event.clientY-rect.top)*f.height/rect.height-f.y;
  if(!(x>=0&&y>=0&&x<f.w&&y<f.h))return null;
  return {east:g.west+x*g.size/f.cell,north:g.north-y*g.size/f.cell};
 }
 function axes(ctx,g,f){
  const {w,h,cell}=f,m=g.size/cell;
  const geographic=g.epsg===32610&&g.west>=562400&&g.east<=582880&&g.south>=4744300&&g.north<=4764780;
  ctx.font='600 31px system-ui';ctx.fillStyle=ink;
  ctx.textBaseline='middle';ctx.textAlign='center';
  for(const vertical of [true,false]){
   const length=vertical?w:h;
   const count=length>=710?3:length>=435?2:length>=210?1:0;
   for(let i=0;i<count;i++){
    const offset=length*(i+.5)/count;
    const east=g.west+(vertical?offset*m:0),north=g.north-(vertical?0:offset*m);
    const coord=geographic?GeoProjection.inverse(east,north):null;
    const label=coord?(vertical?Math.abs(coord.lon).toFixed(3)+'°W':coord.lat.toFixed(3)+'°N'):
     Math.round(vertical?east:north)+(vertical?' E':' N');
    ctx.save();
    if(vertical)ctx.translate(offset,0);
    else{ctx.translate(0,offset);ctx.rotate(-Math.PI/2)}
    ctx.fillText(label,0,-27,length/count-8);
    ctx.restore();
    // Geographic labels refer to the exact edge crossing. Follow the same
    // meridian/parallel across the map rather than treating UTM as unrotated.
    ctx.beginPath();
    ctx.moveTo(vertical?offset:0,vertical?0:offset);
    for(let j=1;j<=8;j++){
     const d=(vertical?h:w)*j/8;
     let along=offset;
     if(coord){
      const other=GeoProjection.inverse(vertical?east:g.west+d*m,vertical?g.north-d*m:north);
      const xy=vertical?GeoProjection.forward(other.lat,coord.lon):GeoProjection.forward(coord.lat,other.lon);
      along=(vertical?xy.east-g.west:g.north-xy.north)/m;
     }
     ctx.lineTo(vertical?along:d,vertical?d:along);
    }
    ctx.save();ctx.setLineDash([9,9]);ctx.strokeStyle='rgba(20,52,48,.44)';ctx.lineWidth=2;
    ctx.stroke();ctx.restore();
   }
  }
  ctx.strokeStyle=ink;ctx.lineWidth=2;ctx.strokeRect(0,0,w,h);
  const max=230*m,unit=10**Math.floor(Math.log10(max)),distance=unit*(max>=5*unit?5:max>=2*unit?2:1);
  const len=distance/m;
  ctx.save();ctx.translate(-f.x+20,h+27);
  ctx.fillRect(0,-4,len,8);ctx.fillRect(0,-13,4,17);ctx.fillRect(len-4,-13,4,17);
  ctx.textAlign='left';
  ctx.fillText(distance>=1000?distance/1000+' km':Number(distance.toPrecision(4))+' m',len+12,0,180);
  ctx.textAlign='right';ctx.fillText('↑ Grid N',f.width-40,0);ctx.restore();
 }
 function draw(canvas,g,mask,point,pick,radius=null){
  const f=frame(g);
  if(radius!==null){
   // Fit the search disk and leave room for its outline. Keep cell centers exact.
   const scale=300/Math.max(radius,g.size*1.5);
   f.width=f.height=660;
   f.cell=g.size*scale;
   f.w=g.width*f.cell;f.h=g.height*f.cell;
   f.x=330-(point.east-g.west)*scale;f.y=330-(g.north-point.north)*scale;
  }
  const {cell,w,h}=f;
  canvas.width=f.width;canvas.height=f.height;
  const ctx=canvas.getContext('2d');
  ctx.fillStyle=paper;ctx.fillRect(0,0,f.width,f.height);
  ctx.translate(f.x,f.y);
  ctx.drawImage(terrain(g),0,0,w,h);
  if(radius===null)axes(ctx,g,f);
  if(mask){
   ctx.save();ctx.beginPath();ctx.rect(0,0,w,h);ctx.clip();ctx.fillStyle=water;
   for(let i=0;i<mask.length;i++)if(mask[i]&&g.valid[i]){
    const left=(i%g.width)*cell,top=Math.floor(i/g.width)*cell;
    if(left+cell < -f.x||top+cell < -f.y||left>f.width-f.x||top>f.height-f.y)continue;
    ctx.fillRect(left,top,Math.max(1,cell),Math.max(1,cell));
    if(radius!==null&&cell>14){
     ctx.fillStyle='white';ctx.fillRect(left+cell/2-3,top+cell/2-3,6,6);ctx.fillStyle=water;
    }
   }
   ctx.restore();
  }
  const x=point&&(point.east-g.west)*cell/g.size,y=point&&(g.north-point.north)*cell/g.size;
  if(radius!==null){
   ctx.save();ctx.beginPath();ctx.arc(x,y,radius*(cell/g.size),0,Math.PI*2);
   ctx.strokeStyle='white';ctx.lineWidth=7;ctx.stroke();
   ctx.strokeStyle=ink;ctx.lineWidth=4;ctx.setLineDash([12,8]);ctx.stroke();ctx.restore();
  }
  const u=(pick%g.width+.5)*cell,v=(Math.floor(pick/g.width)+.5)*cell;
  const snapped=Number.isInteger(pick)&&pick>=0&&pick<g.values.length;
  if(point&&snapped){
   ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(u,v);
   ctx.strokeStyle='white';ctx.lineWidth=7;ctx.stroke();
   ctx.setLineDash([10,8]);ctx.strokeStyle=ink;ctx.lineWidth=4;ctx.stroke();ctx.setLineDash([]);
  }
  if(point){
   ctx.beginPath();ctx.arc(x,y,18,0,Math.PI*2);
   ctx.lineWidth=11;ctx.strokeStyle='white';ctx.stroke();
   ctx.lineWidth=6;ctx.strokeStyle='#b23e00';ctx.stroke();
  }
  if(snapped){
   ctx.save();ctx.translate(u,v);ctx.rotate(Math.PI/4);
   ctx.fillStyle='#62238f';ctx.fillRect(-8,-8,16,16);
   ctx.lineWidth=3;ctx.strokeStyle='white';ctx.strokeRect(-8,-8,16,16);ctx.restore();
  }
 }
 return {draw,location};
})();
