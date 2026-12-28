// A row-major map may show a cropped rectangle with the original grid stride.
// The caller owns focus, selection and any calculation triggered by a move.
function mapDestination(event,index,width,height,bounds){
 if(event.altKey||event.metaKey||event.shiftKey||event.defaultPrevented)return null;
 const {x,y,w,h}=bounds||{x:0,y:0,w:width,h:height};
 let col=index%width,row=Math.floor(index/width);
 if(event.ctrlKey&&event.key!=='Home'&&event.key!=='End')return null;
 switch(event.key){
  case 'ArrowLeft': col--;break;
  case 'ArrowRight': col++;break;
  case 'ArrowUp': row--;break;
  case 'ArrowDown': row++;break;
  case 'Home': col=x;if(event.ctrlKey)row=y;break;
  case 'End': col=x+w-1;if(event.ctrlKey)row=y+h-1;break;
  default:return null;
 }
 // At a boundary, keep keyboard focus on the map without scrolling the page.
 event.preventDefault();
 if(col<x||col>=x+w||row<y||row>=y+h||row*width+col===index)return null;
 return row*width+col;
}
for(const map of document.querySelectorAll('#targets,#demCanvas,#senseMap')){
 map.setAttribute('aria-keyshortcuts','ArrowLeft ArrowRight ArrowUp ArrowDown Home End Control+Home Control+End');
 map.setAttribute('aria-description','Home and End move to the row edges. Hold Control to move to the first or last cell of this map.');
}
