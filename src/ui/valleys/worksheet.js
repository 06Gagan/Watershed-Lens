// Copy only the static questions so a printout never includes the open case.
el('printWorksheet').onclick=()=>{
 const sheet=document.querySelector('#classroom .d8Worksheet').cloneNode(true);
 document.body.append(sheet);
 window.addEventListener('afterprint',()=>sheet.remove(),{once:true});
 window.print();
};
