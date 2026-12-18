// =====================================
// 12. FILE DOWNLOAD FUNCTIONS
// =====================================

function downloadFile(name, contents, type = "text/plain") {
  const blob = new Blob([contents], { type });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");

  link.href = url;
  link.download = name;
  document.body.appendChild(link);
  link.click();
  link.remove();

  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function downloadEvidence(index, incident) {
  if (!incident) { notify("Incident not found"); return; }
  if (index === 0) {
    const evidence = {
      case_id: incident.id,
      asset: incident.asset,
      source_ip: incident.ip,
      event_type: incident.category,
      summary: incident.summary
    };

    downloadFile(
      "endpoint_detection.json",
      JSON.stringify(evidence, null, 2),
      "application/json"
    );
  } else {
    const logs = window.SOCStore.getLogs().filter(row => row.id === incident.logId || row.id === incident.sourceLogId || (row.hostname && row.hostname === incident.asset) || (row.username && row.username === incident.user));
    const columns = ["timestamp", "hostname", "username", "eventType", "message"];
    const csv = [columns.join(","), ...logs.map(row => columns.map(key => '"' + String(row[key] || "").replaceAll('"', '""') + '"').join(","))].join("\n");

    downloadFile("auth_events.csv", csv, "text/csv");
  }

  notify("Evidence downloaded");
}

function exportCSV() {
  const columns = [
    "id", "title", "severity", "status",
    "assigned", "asset", "created"
  ];

  const rows = cases.map(c =>
    columns.map(key =>
      window.SOCStore.csvCell(key === "created" ? window.SOCStore.displayTime(c[key]) : c[key])
    ).join(",")
  );

  const csv = [columns.join(","), ...rows].join("\n");

  downloadFile("socipher_cases.csv", csv, "text/csv");
  notify("Cases CSV exported");
}
