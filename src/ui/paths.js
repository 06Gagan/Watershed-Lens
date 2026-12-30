for(const [id,level,action] of [
 ['learn','Beginner','Follow arrows'],['analyze','Practice','Compare outlets'],
 ['openStations','Advanced','Review records'],['openElevation','Advanced','Route terrain']
]){
 const button=el(id),tag=document.createElement('span'),detail=document.createElement('span');
 button.setAttribute('aria-label',button.textContent);
 button.setAttribute('aria-description',level+'. '+action);
 tag.className='pathLevel';tag.textContent=level;
 detail.textContent=' · '+action;tag.append(detail);button.append(tag);
}
// Follow the same Inspect shortcut after the initial grid has loaded. Leave
// the draft untouched and do not move focus if the user has navigated away.
el('guideReal').onclick=async()=>{
 await openElevationWorkspace();
 if(!dem||el('elevation').hidden||document.activeElement!==el('demTitle'))return;
 el('taskInspect').click();
 el('guideGauge').click();
};
