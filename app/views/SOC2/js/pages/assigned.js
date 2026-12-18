import { startPage } from "../shared/page-loader.js";

// Show active incidents assigned to the logged-in analyst.
window.getPageIncidentRows = incidents => incidents.filter(window.canInvestigate);

void startPage({ scripts: ["features/incident-lists.js"] });
