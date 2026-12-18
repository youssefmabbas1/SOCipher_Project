function currentIncident() {
  const app = window.SOC_APP;
  return app.cases.find(incident => incident.id === app.current) || null;
}

function fillIncidentHeader(incident) {
  if (!incident) return;

  setText("inc-id", incident.id);
  setText("inc-title", incident.title);
  setText("inc-category", incident.category);
  setHtml("inc-severity", severityBadge(incident.severity));
  setText("inc-reporter", incident.reporter);
  setText("inc-created", window.SOCStore.displayTime(incident.created));
  setText("inc-escalated", incident.escalated);
  setText("inc-escalated-at", window.SOCStore.displayTime(incident.escalatedAt));
  setText("inc-assigned", incident.assigned);
  setText("inc-asset", incident.asset);
  setText("inc-user", incident.user || incident.authPlaybook?.verifiedAccount);
  const address = window.SOCStore.address(incident);
  setText("inc-ip", address.value);
  const field = document.getElementById("inc-ip");
  if (field) field.previousElementSibling.textContent = address.label;
  setText("inc-detection", incident.category);
  setText("inc-summary", incident.summary);
  setText("inc-tier1", incident.tier1);
  setText("inc-notes", incident.notes || "No investigation notes recorded.");
  setText("inc-resolution", incident.resolution || "No resolution recorded.");
  let attachments = document.getElementById("sharedEvidence");
  const evidenceSection = document.querySelector(".evidence");
  if (!attachments && evidenceSection) {
    attachments = document.createElement("div");
    attachments.id = "sharedEvidence";
    evidenceSection.prepend(attachments);
  }
  if (attachments) {
    attachments.replaceChildren();
    if (/^data:image\/(png|jpeg);base64,/i.test(incident.evidenceImage || "")) {
      const link = document.createElement("a");
      link.href = incident.evidenceImage;
      link.download = incident.evidenceName || "incident-evidence.png";
      link.textContent = incident.evidenceName || "Download attached incident evidence";
      const image = document.createElement("img");
      image.src = incident.evidenceImage;
      image.alt = incident.evidenceName || "Incident evidence";
      image.style.cssText = "display:block;max-width:100%;max-height:280px;margin:10px 0;border-radius:6px";
      attachments.append(link, image);
    }
    for (const item of incident.evidence || []) {
      const label = document.createElement("p");
      label.textContent = typeof item === "string" ? item : item.name || item.fileName || "Evidence record";
      attachments.appendChild(label);
    }
  }
  setText("investigation-path", "Escalated Incidents / " + incident.id);
  setHtml("investigation-status", statusBadge(incident.status));

  const timeline = document.getElementById("inc-timeline");
  if (timeline) {
    const rows = (incident.events || []).map(event => Array.isArray(event)
      ? event
      : [event.time || "", (event.actor ? event.actor + " — " : "") + (event.action || "")]);
    timeline.innerHTML = rows.map(([time, event], index) => {
      const dotStyle = index === rows.length - 1 ? ' style="background:#f4a151"' : "";
      return '<li><span class="dot"' + dotStyle + '></span>' +
        '<span class="t">' + esc(window.SOCStore.displayTime(time)) + '</span>' +
        '<span class="event">' + esc(event) + '</span></li>';
    }).join("");
  }
}

Object.assign(window, { currentIncident, fillIncidentHeader });
