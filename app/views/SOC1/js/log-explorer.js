// All roles use the same read-only, scrollable event feed.
onSocReady(function(){
 const byId=id=>document.getElementById(id);
 const body=byId('logsTable'),dialog=byId('logDetails');
 const shuffle=Array.from(crypto.getRandomValues(new Uint8Array(12)),b=>b.toString(16).padStart(2,'0')).join('');
 let after='',serial=0,delay;
 function details(item){
  byId('logDetailsTitle').textContent='Event '+item.id;
  const fields=byId('eventFields');
  fields.replaceChildren();
  const address=SOCStore.address(item);
  for(const [key,value] of [['Timestamp',SOCStore.displayTime(item.timestamp)],['Host',item.host],[address.label,address.value],
   ['Classification',item.classification],['Log source',item.provider],['Destination',item.destination],['Event',item.event]]){
   const field=document.createElement('div'),name=document.createElement('small'),text=document.createElement('p');
   field.className='detail-box';name.textContent=key;text.textContent=value||'Absent from log';
   field.append(name,text);fields.append(field);
  }
  dialog.showModal();
 }
 byId('closeLogDetails').onclick=()=>dialog.close();
 const count=byId('logCount'),retry=byId('retryLogs');
 let more=true,loading=false;
 async function append(){
  if(!more||loading)return;
  const request=serial;
  loading=true;
  retry.hidden=true;
  count.textContent=after?'Loading more events…':'Loading events…';
  try{
   const result=await SOCStore.eventPage({shuffle,after,q:byId('logSearch').value.trim(),category:byId('logClass').value});
   if(request!==serial)return;
   for(const item of result.rows){
    const tr=body.insertRow();
    for(const value of [SOCStore.displayTime(item.timestamp),SOCStore.address(item).value,item.event.length>145?item.event.slice(0,144)+'…':item.event,item.classification]){
     tr.insertCell().textContent=value||'—';
    }
    if(item.classification==='Informational'){
     const badge=document.createElement('span');
     badge.className='badge badge-low';
     badge.textContent=item.classification;
     tr.cells[3].replaceChildren(badge);
    }
    const button=document.createElement('button');
    button.className='button button-secondary';button.textContent='View details';
    button.onclick=()=>details(item);
    tr.insertCell().append(button);
    labelCells(tr,body);
   }
   after=result.after;
   more=result.more && result.rows.length>0;
   count.textContent=body.rows.length?body.rows.length+' events loaded'+(more?' · Scroll for more':''):'No matching events.';
  }catch(e){
   if(request===serial){count.textContent=e.message;retry.hidden=false;}
  }finally{if(request===serial)loading=false;}
 }
 function reset(wait=0){
  clearTimeout(delay);
  serial++;
  loading=true;
  after='';
  more=true;
  retry.hidden=true;
  body.replaceChildren();
  count.textContent='Loading events…';
  delay=setTimeout(()=>{loading=false;append();},wait);
 }
 document.addEventListener('scroll',e=>{
  const box=e.target;
  if(box.classList?.contains('soc-record-window')&&box.contains(body)&&retry.hidden
     &&box.scrollHeight-box.scrollTop-box.clientHeight<200)append();
 },true);
 byId('logSearch').oninput=()=>reset(350);
 byId('logClass').onchange=()=>reset();
 retry.onclick=append;
 append();
});
