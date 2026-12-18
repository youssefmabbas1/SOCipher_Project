(async function(){
 'use strict';
 const store=window.SOCStore;
 if(!store)return;
 await store.ready;
 const me=store.getProfile();
 if(!me)return;
 const role=store.roleKey(me),params=new URLSearchParams(location.search);
 const full=params.has('agent');
 const alertSlot=!full&&role==='soc1'&&document.getElementById('alertInvestigation');
 const alertId=alertSlot&&(params.get('id')||store.getAlerts()[0]?.id);
 const detail=alertSlot?store.getCases().find(item=>item.alertId===alertId||'ALT-'+item.logId===alertId)?.id:params.get(full?'case':'incident');
 const main=document.querySelector('main');
 if(!main)return;
 // A reassignment can occur while the analyst is reading a report or editing a note.
 if(role==='soc2'&&detail){
  let checking=false;
  const verify=async()=>{
   if(checking||document.hidden)return;
   checking=true;
   try{
    const endpoint=full?'/ai/api/cases?incident=':'/api/incidents/';
    const res=await fetch(endpoint+encodeURIComponent(detail)+(full?'':'/history'),{cache:'no-store'});
    if([401,403,404].includes(res.status)){
     main.replaceChildren();
     location.replace(store.homeFor(me));
    }
   }catch{}finally{checking=false;}
  };
  window.addEventListener('focus',verify);
  window.addEventListener('pageshow',e=>{if(e.persisted)verify();});
  document.addEventListener('visibilitychange',verify);
  setInterval(()=>{if(!full||main.querySelector('details[open],input:focus,select:focus,textarea:focus'))verify();},15000);
 }
 const reportModal=!full&&role==='soc1'&&/incidents\.php$/i.test(location.pathname);
 if(!alertSlot&&!reportModal&&!full&&(!detail||!/incidents|incident-details|investigation/.test(location.pathname)))return;
 const root=document.createElement('section');
 root.className='agent-view'+(full?'':' ag-embedded');
 if(full){
  main.classList.add('ag-page');
  if(detail&&!window.SOCEvidence)await import('/Views/Shared/js/evidence-view.js');
 }
 const inWorkflow=!full&&/investigation\.php/i.test(location.pathname);
 if(alertSlot){
  if(!detail||!store.getCase(detail)?.aiCreated)return;
  alertSlot.replaceChildren(root);
 }else if(inWorkflow){
  const attach=()=>{
   const slot=document.getElementById('aiWorkflowSlot');
   if(slot&&root.parentElement!==slot)slot.append(root);
  };
  new MutationObserver(attach).observe(main,{childList:true,subtree:true});
  attach();
 }else if(!full&&/incident-details\.php$/i.test(location.pathname)){
  const attach=()=>{
   const slot=document.getElementById('resolvedAISlot');
   if(slot&&root.parentElement!==slot)slot.replaceChildren(root);
  };
  document.addEventListener('socipher-resolved-report',attach);
  if(role!=='soc2'&&!['Resolved','Closed'].includes(store.getCase(detail)?.status))main.querySelector('.vx-topbar').after(root);
  attach();
 }else if(!reportModal)main.querySelector('.vx-topbar').after(root);
 const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const label=v=>esc(String(v||'').replaceAll('_',' '));
 const date=v=>v&&Number.isFinite(+new Date(v))?esc(store.displayTime(new Date(v).toISOString())):'—';
 const owner=x=>x.assigned==='AI'?'AI':['','SOC 1','SOC 2','Manager'][x.owner]+' · '+esc(x.assigned||'Unassigned');
 const done=x=>['Resolved','Closed'].includes(x.status);
 function stage(x){
  if(done(x))return x.autoResolved?'Resolved by AI':x.status;
  if(x.from==='AI'&&x.status==='New')return 'Opening';
  if(x.owner>1)return x.status;
  if(x.stage==='manual_review')return 'Review required';
  return x.action?.state==='pending_enforcement'?'Enforcement pending':x.status;
 }
 const meter=x=>{
  const t=x.timer;
  if(!t||done(x))return '—';
  if(t.breached)return '<b class="ag-late">SLA breached</b>';
  return '<span data-due="'+t.resolution_due+'">Resolve <b></b></span>';
 };
 function tick(){
  root.querySelectorAll('[data-due]').forEach(n=>{
   const s=Math.ceil((Number(n.dataset.due)-Date.now())/1000);
   n.querySelector('b').textContent=s<=0?'Overdue':Math.floor(s/3600)+'h '+String(Math.floor(s/60)%60).padStart(2,'0')+'m '+String(s%60).padStart(2,'0')+'s';
   n.classList.toggle('ag-late',s<60);
  });
 }
 const chips={soc1:['SOC 1','Triage and handoffs'],soc2:['SOC 2','Investigations and response'],manager:['SOC MANAGER','Team overview']}[role];
 let model,filter=role==='soc2'&&params.get('filter')==='manager'?'investigating':'all',busy=false,last='';
 const request=async(path,values)=>{
  const res=await fetch('/ai/api/'+path,values?{method:'POST',headers:{'Content-Type':'application/json','X-SOCipher':'agent'},body:JSON.stringify(values)}:{cache:'no-store'});
  const data=await res.json();
  if(!res.ok)throw Error(data.error);
  return data;
 };
 const pill=x=>'<span class="ag-pill ag-'+(['High','Critical','Medium','Low'].includes(x.severity)?x.severity:'Low')+'">'+esc(x.severity)+'</span>';

 const tierTwo=role==='soc2';
 const manager=role==='manager';
 const analystReport=role==='soc1'||tierTwo;
 const expandedReport=analystReport||manager;
 const titles={all:'All tickets',resolved:'Resolved by AI',escalated:tierTwo?'Assigned':'Escalated',investigating:tierTwo?'Escalated to Manager':'Under investigation'};
 function chart(rows){
  const fmt=new Intl.DateTimeFormat('en-GB',{timeZone:store.getSettings().timezone||'Africa/Cairo',day:'2-digit',month:'2-digit',year:'numeric'});
  const keys=rows.filter(x=>Number.isFinite(Date.parse(x.created))).map(x=>fmt.format(new Date(x.created)));
  const days=Array.from({length:7},(_,i)=>{
   const day=fmt.format(new Date(Date.now()-(6-i)*86400000));
   return {day,n:keys.filter(k=>k===day).length};
  });
  const max=Math.max(1,...days.map(d=>d.n));
  return '<section class="ag-box"><div class="ag-head"><h2>AI tickets by day</h2><small>Last 7 days</small></div><div class="ag-chart">'+days.map(d=>
   '<div title="'+d.day+'"><strong>'+d.n+'</strong><i style="height:'+Math.round(105*d.n/max)+'px"></i><small>'+d.day.slice(0,5)+'</small></div>').join('')+'</div></section>';
 }
 function list(){
  const all=model.rows;
  const groups={
   all,
   resolved:all.filter(x=>x.autoResolved&&done(x)),
   escalated:all.filter(x=>tierTwo ? x.assignedToMe&&x.status==='Assigned' : !done(x)&&(x.owner>1||x.escalated)&&x.status!=='Under Investigation'),
   investigating:all.filter(x=>tierTwo ? x.status==='Escalated to Manager' : !done(x)&&(x.status==='Under Investigation'||x.owner===1&&!x.escalated))
  };
  const rows=groups[filter];
  return '<div class="ag-head"><div><small>'+chips.join(' / ')+'</small><h1>AI Agent</h1></div></div>'+
   '<div class="ag-metrics">'+Object.keys(groups).map((k,i)=>'<button class="ag-card" data-filter="'+k+'" aria-pressed="'+(filter===k)+'"><span>'+titles[k]+'</span><strong>'+groups[k].length+'</strong><svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+['M4 4h16v16H4z M8 9h8M8 14h5','M4 12l5 5L20 6','M5 19L19 5M6 5h13v13','M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0M15 15l6 6'][i]+'"/></svg></button>').join('')+'</div>'+
   chart(all.filter(x=>x.from==='AI'))+'<section class="ag-box"><div class="ag-head"><h2>'+titles[filter]+'</h2><small>'+rows.length+' tickets</small></div>'+
   '<div class="ag-list" role="region" aria-label="Tickets, newest first" tabindex="0">'+
   (rows.map((x,i)=>(i%10===0?'<div class="ag-batch">':'')+'<article class="ag-ticket" data-ticket="'+esc(x.id)+'"><div><small>'+esc(x.id)+' · '+esc(x.category)+'</small><h3>'+esc(x.title)+'</h3><small>'+date(x.created)+'</small></div>'+
   pill(x)+'<div>'+esc(stage(x))+'<br><small>'+owner(x)+'</small></div><div>'+meter(x)+'</div>'+
   '<a class="ag-link" href="?agent=1&amp;case='+encodeURIComponent(x.id)+'">View details</a></article>'+((i+1)%10===0||i===rows.length-1?'</div>':'')).join('')||'<p>No tickets in this view.</p>')+'</div></section>';
 }
 const bullets=items=>items?.length?'<ul>'+items.map(t=>'<li>'+esc(t)+'</li>').join('')+'</ul>':'<p>No entries recorded.</p>';
 const field=(k,v)=>'<div><small>'+esc(k)+'</small><div>'+esc(v||'—')+'</div></div>';
 function panel(x=model.rows[0]){
  if(!x)return '<p role="status">Incident unavailable.</p>';
  const r=x.report,a=x.action,t=x.timer;
  const record=store.getCase(x.id);
  const address=store.address({...record,sourceIp:x.ip});
  const ipField=field(address.label,address.value);
  if(x.from==='Manual'&&!r&&!full)return '<div class="ag-box"><div class="ag-fields">'+ipField+'</div><p>'+esc(record?.aiNotes||'No AI investigation recorded.')+'</p></div>';
  const analysis=field('Analysis',r?(r.provider==='ollama'?'Ollama · '+r.model+' · '+r.verification?.status:r.mode==='local'?'Historical local rules':'Historical provider'):x.from==='Manual'?'Manual review':'In progress');
  const recommendations=r?.manager?.recommendations||r?.investigation?.recommendations;
  const heading='<div class="ag-head"><small>AI INVESTIGATION · '+esc(x.id)+'</small>'+pill(x)+'</div>'+
   '<h2>'+esc(x.title)+'</h2><p>'+esc(x.description||r?.triage?.summary||'')+'</p>'+
   '<div class="ag-fields">'+field('Status',stage(x))+analysis+field('Assigned to',x.assigned)+(x.category==='Unauthorized Access'||x.account?field(x.accountOrigin,x.account||'Absent from log'):'')+ipField+field('Asset',x.asset)+field('Alert',x.logId)+field('Opened',date(x.created))+'</div>';
  const priority=['High','Critical'].includes(x.severity);
  const actions=[...new Set([...(x.actions||[]).map(v=>typeof v==='string'?v:v.action||v.description||v.name),!priority&&a?.state==='verified'?a.result:null].filter(Boolean))];
  const options=(x.playbook||[]).filter(v=>typeof v==='string');
  const responseOptions=(x.responseOptions||[]).filter(v=>typeof v==='string');
  const handoff=r?.manager?.disposition==='human_review';
  const review='<div class="ag-response"><h3>'+(priority?'Recommended action for SOC 2':'Response & outcome')+'</h3>'+
   (handoff?'<p>Analyst review requested · '+esc(r.manager.nextReviewer)+'</p>'+bullets(recommendations)+
      '<small>No automatic response authorized by this report.</small>'+(done(x)?'<p>'+esc(x.resolution)+'</p>':''):
    priority?'<p>'+esc(x.recommendation||recommendations?.[0]||'No verified recommendation available.')+'</p>'+
    '<small>SOC 2 decides which steps to take. No automatic action was taken.</small>':
    (actions.length?bullets(actions):'<p>'+esc(a?.result||a?.impact||'No completed response recorded.')+'</p>')+
    (done(x)?'<p>'+esc(x.resolution)+'</p>':bullets(recommendations)))+
   (options.length?'<h3>'+'Category playbook'+'</h3><div class="ag-steps">'+options.map(v=>'<span>'+esc(v)+'</span>').join('')+'</div><small>These options do not confirm external execution.</small>':'')+
   (responseOptions.length?'<h3>Response options</h3>'+bullets(responseOptions):'')+
   '</div>'+(priority&&actions.length?'<details><summary>Analyst actions and requests</summary>'+bullets(actions)+'</details>':'');
  const logs=x.evidence.filter(e=>e.kind!=='virustotal_reputation');
  const evidence=logs.map(({ref,kind,details:d})=>'<article class="ag-event"><small>'+esc(ref)+' · '+(kind==='alert'?'Primary alert':'Related log')+' · '+date(d.at)+'</small>'+
    '<p>'+esc(d.event)+'</p><small>'+esc([d.id,d.host,d.account&&'Account '+d.account,d.ip&&'Source '+d.ip,d.to&&'Destination '+d.to,d.protocol,d.port&&'Port '+d.port,d.domain,d.rule&&'Rule '+d.rule].filter(Boolean).join(' · '))+'</small></article>').join('');
  const vt=x.evidence.filter(e=>e.kind==='virustotal_reputation').map(({details:d})=>
    '<p>'+esc(d.indicator)+'</p><div class="ag-scores">'+['malicious','suspicious','harmless','undetected'].map(k=>'<div><strong>'+esc(d[k]??'—')+'</strong><small>'+k+'</small></div>').join('')+'</div>'+
    (d.lastAnalysisEpoch?'<small>Last analysis '+date(d.lastAnalysisEpoch*1000)+'</small>':'')).join('');
  const outages=(r?.checks||[]).filter(c=>c.tool==='virustotal_reputation'&&c.status!=='ok').map(c=>'<p>'+esc(c.args?.value)+' · '+label(c.status)+'</p>').join('');
  const refs=(x.references||r?.references||[]).map(t=>'<p>'+(/^T\d{4}(\.\d{3})?$/.test(t.techniqueId)?
    '<a target="_blank" rel="noopener noreferrer" href="https://attack.mitre.org/techniques/'+t.techniqueId.replace('.','/')+'/">'+esc(t.techniqueId)+'</a>':'')+' '+esc(t.name)+'</p>'+(t.basis?'<small>'+esc(t.basis)+'</small>':'')).join('');
  const intel=(alertSlot?'':'<h3>Investigation notes</h3>')+'<p>'+esc(x.aiNotes||x.notes||x.description)+'</p><div class="ag-intel"><article><h3>VirusTotal</h3>'+
    (vt+outages||'<p>'+label(x.vtStatus||r?.vtStatus||'No lookup recorded')+'</p>')+'</article><article><h3>MITRE ATT&amp;CK</h3>'+
    (refs?refs+'<small>Investigation reference only. A technique is not proof of compromise.</small>':'<p>Waiting for investigation evidence.</p>')+'</article></div>'+
    '<h3>Log evidence · '+logs.length+'</h3><div class="ag-loglist">'+(evidence||'<p>No AI evidence recorded for this ticket.</p>')+'</div>';
  const audit=(r?.provider==='ollama'?'<details><summary>Ollama · '+esc(r.model)+' · '+esc(r.verification?.status)+'</summary>'+
    (r.failure?'<p>'+esc(r.failure)+' · Unverified investigation</p>':'')+
    (r.investigation?field('Confidence',r.investigation.confidence)+
      (r.investigation.gaps?.length?'<h4>Evidence gaps</h4>'+bullets(r.investigation.gaps):''):'')+
    (r.unverifiedDraft?'<h4>Last unverified draft</h4><small>These statements were not accepted as verified findings.</small>'+
      bullets(r.unverifiedDraft.investigation?.findings?.map(f=>f.claim))+
      bullets(r.unverifiedDraft.investigation?.gaps):'')+
    (r.reviewHistory?.length?'<h4>Review history</h4>'+bullets(r.reviewHistory.map(h=>
      'Round '+h.attempt+' · '+h.stage+' · '+(h.issues?.join(' / ')||'Accepted'))):'')+
    bullets((r.calls||[]).map(c=>c.role+' · '+(c.completed?c.outputTokens+' tokens':'incomplete')+' · '+c.ms+' ms'))+
    '<p>LangSmith · '+esc(r.tracing)+'</p>'+bullets(r.warnings||[])+'</details>':'')+(r?'<details><summary>Findings and investigation plan</summary><p>'+esc(r.manager?.summary||x.notes)+'</p>'+
   bullets(r.investigation?.findings?.map(f=>f.claim+' ['+(f.evidenceIds||[]).join(', ')+']'))+
   '<p>'+esc(r.plan?.objective)+'</p>'+bullets(r.plan?.steps?.map(s=>s.checkId+' · '+s.reason))+
   '</details>':'')+
   '<details><summary>Timeline and deadlines</summary><p>Resolution due '+date(t?.resolution_due)+'</p>'+
   bullets((x.events||[]).map(e=>Array.isArray(e)?date(e[0])+' · '+e[1]:e.action||e.text||e.event))+'</details>';
  const form=manager?'<details><summary>Analyst feedback</summary>'+(x.feedback?'<div class="ag-fields">'+field('Outcome',x.feedback.outcome)+field('Correction or outcome',x.feedback.correction)+'</div>':'<p>No analyst feedback recorded.</p>')+'</details>':x.canReview&&r?'<details><summary>Analyst feedback</summary><div class="ag-controls"><select id="ag-outcome" aria-label="Outcome"><option>Unresolved</option><option>Confirmed threat</option><option>False positive</option></select><input aria-label="Correction" id="ag-correction" placeholder="Correction or outcome" maxlength="500" value="'+esc(x.feedback?.correction)+'"><button data-op="feedback">Save feedback</button></div></details>':'';
  if(full&&(expandedReport||done(x)||x.from==='Manual')){
   return '<a href="?agent=1">‹ All tickets</a><h2>'+esc(x.id)+' · '+esc(x.title)+'</h2>'+
    '<div data-report-summary><p>'+esc(x.description||r?.triage?.summary||'')+'</p>'+
    '<div class="ag-fields">'+field('Status',stage(x))+field('Severity',x.severity)+analysis+field('Assigned to',x.assigned)+
    field('Account',x.account)+ipField+field('Asset',x.asset)+field('Alert',x.logId)+field('Opened',date(x.created))+'</div>'+
    '<p>'+esc(x.resolution||'')+'</p>'+'</div>'+(x.from==='Manual'&&!r&&!manager?'':'<div data-report-investigation>'+
    (expandedReport?'<h3>AI Investigation</h3><div class="ag-fields">'+ipField+'</div>':'')+(manager&&!r?'<p>No AI investigation recorded.</p>'+(x.aiNotes?'<p>'+esc(x.aiNotes)+'</p>':''):review+intel)+audit+form+'</div>');
  }
  return (full?'<a href="?agent=1">‹ All tickets</a>':'')+'<section class="ag-box">'+heading+review+intel+audit+form+'</section>';
 }
 function fitList(){
  const box=root.querySelector('.ag-list');
  const batch=box?.querySelector('.ag-batch');
  if(batch&&batch.nextElementSibling)box.style.maxHeight=Math.ceil(batch.getBoundingClientRect().height/(box.currentCSSZoom||1))+'px';
 }
 window.addEventListener('resize',fitList);
 function render(){
  const previous=root.querySelector('.ag-list');
  const top=previous?.scrollTop||0;
  const anchor=top>0&&[...previous.querySelectorAll('.ag-ticket')].find(item=>item.getBoundingClientRect().bottom>previous.getBoundingClientRect().top);
  const offset=anchor?anchor.getBoundingClientRect().top:0;
  root.innerHTML=detail?panel():list();
  if(full&&detail&&root.querySelector("[data-report-summary]")){
   const evidence=document.createElement('div');
   const record=store.getCase(detail);
   if(record&&window.SOCEvidence)window.SOCEvidence.render(evidence,record);
   else evidence.textContent='No SOC 1 evidence files available.';
   root.append(window.SOCResolved.sections(root.querySelector('[data-report-summary]'),root.querySelector('[data-report-investigation]'),evidence,expandedReport));
  }
  if(inWorkflow){
   window.socipherEvidence=model.rows[0];
   window.dispatchEvent(new CustomEvent('socipher-evidence'));
  }
  const listBox=root.querySelector('.ag-list');
  if(listBox){
   fitList();
   const item=anchor&&[...listBox.querySelectorAll('.ag-ticket')].find(row=>row.dataset.ticket===anchor.dataset.ticket);
   listBox.scrollTop=item?(item.getBoundingClientRect().top-offset)/(listBox.currentCSSZoom||1):top;
  }
  const select=root.querySelector('#ag-outcome');
  if(select)select.value=model.rows[0].feedback?.outcome||'Unresolved';
  tick();
 }
 async function refresh(force=false){
  if(busy||(!force&&(document.hidden||root.querySelector('details[open],input:focus,select:focus')||root.querySelector('textarea:focus'))))return;
  busy=true;
  try{
   const next=await request('cases'+(detail?'?incident='+encodeURIComponent(detail):''));
   const version=JSON.stringify(next);
   if(force||version!==last){last=version;model=next;render();}
  }catch(e){last='';root.innerHTML='<p class="ag-box" role="alert">'+esc(e.message)+'</p>';}
  finally{busy=false;}
 }
 if(reportModal){
  // A SOC 1 report can open from a table without changing the page URL.
  async function loadReport(){
   const target=document.querySelector('[data-report-case]');
   if(!target||target.dataset.loaded)return;
   target.dataset.loaded='loading';
   try{
    const result=await request('cases?incident='+encodeURIComponent(target.dataset.reportCase));
    if(!target.isConnected)return;
    const view=document.createElement('section');
    view.className='agent-view ag-embedded';
    view.innerHTML=panel(result.rows[0]);
    target.replaceChildren(view);
    target.dataset.loaded='yes';
   }catch{
    delete target.dataset.loaded;
    if(!target.querySelector('[role=status]')){
     const message=document.createElement('p');
     message.setAttribute('role','status');
     message.textContent='Investigation unavailable. Reopen the report to retry.';
     target.append(message);
    }
   }
  }
  document.addEventListener('socipher-report-open',loadReport);
  loadReport();
  return;
 }
 root.addEventListener('click',async e=>{
  const b=e.target.closest('button');
  if(!b)return;
  if(b.dataset.filter){filter=b.dataset.filter;root.querySelector('.ag-list')?.scrollTo(0,0);render();root.querySelector('[data-filter='+filter+']').focus({preventScroll:true});return;}
  if(busy||!b.dataset.op)return;
  const op=b.dataset.op,x=model.rows[0];
  const input={run:model.run,ticket:x.id};
  let route=op;
  if(op==='feedback')Object.assign(input,{outcome:root.querySelector('#ag-outcome').value,comment:root.querySelector('#ag-correction').value});
  busy=true;b.disabled=true;
  try{await request(route,input);}
  catch(err){window.alert(err.message);}
  finally{busy=false;await refresh(true);}
 });
 setInterval(tick,1000);await refresh(true);
 function schedule(){
  const watching=role==='soc1'&&full&&(!detail||model?.rows?.some(x=>x.from==='AI'&&x.owner===1&&['New','Under Investigation'].includes(x.status)));
  setTimeout(async()=>{
   await refresh();
   schedule();
  },watching&&!document.hidden?1000:5000);
 }
 schedule();
})();
