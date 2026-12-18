// Measure ten actual entries, including wrapped text, at the current width.
(() => {
 'use strict';
 const targets='#logsTable,#recentAlerts,#alertsTable,#incidentsTable,#incident-table,#assigned-table,#unassigned-table,#escalated-panel table,.auth-logs,.net-logs';
 const groups='.ag-loglist,.ag-list,#recent-escalations,#recent-activity';
 const resize=new ResizeObserver(schedule);
 const observed=new Set();
 let frame=0;
 function schedule(){
  if(!frame)frame=requestAnimationFrame(update);
 }
 function update(){
  frame=0;
  const next=new Set();
  function fit(box,items,label){
   next.add(box);
   let n=0,last;
   for(const row of items){
    if(!row.getClientRects().length)continue;
    next.add(row);
    if(++n===10)last=row;
    if(n>10)break;
   }
   const clipped=n>10;
   box.classList.add('soc-record-window');
   box.classList.toggle('soc-record-long',clipped);
   if(!box.hasAttribute('aria-label'))box.setAttribute('aria-label',label);
   if(clipped){
    box.setAttribute('tabindex','0');
    box.setAttribute('role','region');
    // compact.css applies desktop zoom. Convert viewport pixels back to local CSS units.
    const bounds=box.getBoundingClientRect();
    const scale=box.currentCSSZoom || (bounds.width/box.offsetWidth) || 1;
    const height=(last.getBoundingClientRect().bottom-bounds.top)/scale+box.scrollTop-box.clientTop;
    box.style.setProperty('--soc-ten',Math.ceil(height)+'px');
   }else{
    box.removeAttribute('tabindex');
    box.style.removeProperty('--soc-ten');
   }
  }
  for(const target of document.querySelectorAll(targets)){
   const table=target.closest('table');
   if(!table||!table.tBodies.length)continue;
   let box=table.parentElement;
   if(!box.classList.contains('soc-record-window')){
    box=document.createElement('div');
    box.className='soc-record-window';
    table.before(box);
    box.append(table);
   }
   if(table.tHead && box.clientWidth<870){
    const headers=Array.from(table.tHead.rows[0].cells,c=>c.textContent.trim());
    for(const row of table.tBodies[0].rows){
     if(row.cells.length===headers.length&&!row.cells[0].hasAttribute('data-label'))
      Array.from(row.cells).forEach((cell,i)=>cell.dataset.label=headers[i]);
    }
   }
   next.add(table);
   fit(box,table.tBodies[0].rows,table.getAttribute('aria-label')||table.closest('section')?.querySelector('h2,h3')?.textContent||'Records');
  }
  for(const box of document.querySelectorAll(groups)){
   fit(box,box.matches('.ag-list')?box.querySelectorAll('.ag-ticket'):box.children,
    box.matches('.ag-loglist')?'Log evidence':box.id==='recent-activity'?'Recent activity':'Escalations');
  }
  for(const item of observed)if(!next.has(item)){resize.unobserve(item);observed.delete(item);}
  for(const item of next)if(!observed.has(item)){resize.observe(item);observed.add(item);}
 }
 new MutationObserver(changes=>{
  if(changes.some(c=>c.target.closest?.('tbody,'+groups)||[...c.addedNodes,...c.removedNodes].some(el=>
    el.nodeType===1&&(el.matches('table,'+groups)||el.querySelector('table,'+groups)))))schedule();
 }).observe(document.body,{childList:true,subtree:true});
 window.addEventListener('resize',schedule);
 document.fonts?.ready.then(schedule);
 update();
})();
