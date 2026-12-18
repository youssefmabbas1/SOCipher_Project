// Present the selected event and contextual observations as distinct evidence.
function node(tag, className, text) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  element.textContent = text ?? "";
  return element;
}

function card(label, value, note, id) {
  const box = node("article", "phish-card auth-card");
  const main = node("strong", "auth-value", value);
  main.id = id;
  box.append(node("div", "phish-label", label), main, node("div", "phish-sub", note));
  return box;
}

function renderTable(id, selected, related, timestamp) {
  const body = document.getElementById(id);
  body.replaceChildren();
  for (const item of [selected, ...related]) {
    const primary = item === selected;
    const tr = node("tr", primary ? "access-primary" : "");
    const columns = [
      ["Time",timestamp(item.time)],
      ["Account",item.account],
      ["Source IP",item.ip],
      ["Result",item.status],
      ["Activity",item.details]
    ];
    for (const [label, text] of columns) {
      const td = node("td", "", text || (label === "Account" || label === "Source IP" ? "Absent from log" : "—"));
      td.dataset.label = label;
      if (label === "Time") td.append(node("small", "access-source", primary ? "Selected event" : "Related event"));
      if (label === "Activity") td.append(node("small","access-source",item.id));
      tr.append(td);
    }
    body.append(tr);
  }
}

let selection;
window.addEventListener("socipher-evidence", () => {
  if (selection && document.getElementById("auth-intel")) renderAccess(...selection);
});
export function renderAccess(incident, timestamp) {
  selection = [incident,timestamp];
  const data = incident.unauthorized || {};
  const selected = data.observation ? {...data.observation} : {
    id:incident.id, time:incident.detectedAt || incident.created, account:data.account || incident.user,
    ip:data.sourceIp || incident.ip, status:"Reported", details:incident.summary || incident.title
  };
  const account = data.account || incident.user;
  const ip = data.sourceIp || incident.ip;
  selected.account ||= account;
  selected.ip ||= ip;
  const details = window.socipherEvidence;
  const linked = details?.id === incident.id ? details.evidence.filter(e=>e.kind==="related_log").map(({details:d})=>({
    id:d.id, account:d.account, ip:d.ip, time:d.at, details:d.event, status:"Observed"
  })) : [];
  const nearby = [...new Map([...linked, ...(data.related || [])].filter(v=>v.id!==selected.id).map(v=>[v.id,v])).values()]
    .sort((a,b)=>Date.parse(b.time)-Date.parse(a.time));
  const verified = incident.authPlaybook?.verifiedAccount;
  const host = data.host || incident.asset;
  for(const action of document.querySelectorAll('[data-auth-action="revoke"],[data-auth-action="notify"],[data-auth-action="reset"]')){
    action.title=account||verified?"":"No account is identified in this event.";
  }
  const facts = data.details || {};
  const cards = [card("Affected host",host || "Not recorded",data.os || data.kind,"auth-host")];
  if (account || verified) cards.push(card("Account",account||verified,account ? data.role || data.kind : "Verified by analyst","auth-account"));
  if (ip) cards.push(card("Source IP",ip,data.location || "Event source","auth-source"));
  if (data.assetIp && cards.length < 3) cards.push(card("Asset IP",data.assetIp,"Inventory address","auth-asset-ip"));
  if (data.failedAttempts != null || data.successfulLogins != null) {
    cards.push(card("Failed attempts",data.failedAttempts ?? "Not recorded",facts["Attempt window"] || "Selected event","auth-failed"));
    cards.push(card("Successful logins",data.successfulLogins ?? "Not recorded","Selected event","auth-success"));
  } else if (data.kind === "Host activity") {
    cards.push(card("Access activity",nearby.length,"Related events within 30 minutes","auth-related"));
    cards.push(card("Accounts in related logs",new Set(nearby.map(x=>x.account).filter(Boolean)).size,"Context only","auth-identities"));
  } else {
    cards.push(card("Event type",data.kind || "Access event",facts.Operation || facts.Method || selected.status,"auth-kind"));
  }
  if (cards.length < 5) cards.push(card("Event time",timestamp(selected.time),window.SOCStore.getSettings().timezone,"auth-time"));
  if (cards.length < 5 && data.kind !== "Host activity") cards.push(card("Related events",nearby.length,"Within 30 minutes","auth-count"));
  document.getElementById("auth-intel").replaceChildren(...cards);

  const fields = document.getElementById("auth-fields");
  fields.replaceChildren();
  const pairs = {
    "Record ID":selected.id, ["Event time ("+window.SOCStore.getSettings().timezone+")"]:timestamp(selected.time), "Event type":data.kind,
    "Affected host":host, "Asset IP":data.assetIp, "Operating system":data.os,
    Account:account, "Verified by analyst":verified, "Source IP":ip, Result:selected.status, Location:data.location,
    "Failed attempts":data.failedAttempts, "Successful logins":data.successfulLogins,
    "Usual location":data.usualLocation, Role:data.role, Department:data.department, MFA:data.mfa,
    "Last password change":data.lastPasswordChange, ...facts
  };
  for (const [label,value] of Object.entries(pairs)) {
    if (value == null || value === "" || value === "Not recorded") continue;
    fields.append(node("dt","",label),node("dd","",value));
  }
  const explanation = (data.kind || "Reported event") + " on " + (host || "an unspecified host") + ".";
  const context = nearby.length ? " Related logs within 30 minutes provide context only. Their accounts and IPs belong to those events." : "";
  document.getElementById("auth-activity-summary").textContent = explanation + context;
  document.querySelector("[data-auth-tab=signins]").textContent =
    data.failedAttempts != null ? "Sign-in Activity" : "Access Activity";
  document.querySelector("[data-auth-tab=account]").textContent = data.account ? "Account Details" : "Event Details";
  const selectedFields = document.getElementById("auth-selected");
  selectedFields.replaceChildren();
  for(const [label, value] of [
    ["Time ("+window.SOCStore.getSettings().timezone+")", timestamp(selected.time)], ["Result", selected.status],
    ["Account", selected.account], ["Source IP", selected.ip]
  ]){
    const field = node("div","access-fact");
    field.append(node("dt","",label), node("dd","",value || "Absent from log"));
    selectedFields.append(field);
  }
  document.getElementById("authViewEvents").textContent = "View activity log (" + (1 + nearby.length) + ")";
  renderTable("auth-signins-all",selected,nearby,timestamp);
}
