import { startPage } from "../shared/page-loader.js";

// Show only incidents that have been resolved.
window.getPageIncidentRows = incidents => incidents.filter(incident => !incident.aiResolved && String(incident.resolvedByUserId)===String(window.SOC_APP.profile.id) && ["Resolved", "Closed"].includes(incident.status));

void startPage({ scripts: ["features/incident-lists.js"] });
