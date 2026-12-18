// =====================================
// 5. ASSIGNED, ESCALATED, RESOLVED
// =====================================

function fillListPage() {
  const app = window.SOC_APP;
  const searchField = $("#search");
  const severityField = $("#severity-filter");

  if (searchField && searchField.value !== app.search) searchField.value = app.search;
  if (severityField && severityField.value !== app.filter) severityField.value = app.filter;

  const selectRows = window.getPageIncidentRows;
  const pageRows = typeof selectRows === "function" ? selectRows(app.cases) : [];
  const rows = pageRows
    .filter(c =>
      (!app.filter || c.severity === app.filter) &&
      (!app.search || (c.id + " " + c.title + " " + c.asset + " " + c.user)
        .toLowerCase()
        .includes(app.search.toLowerCase()))
    );

  fillIncidentTable(rows);
}

window.fillListPage = fillListPage;
