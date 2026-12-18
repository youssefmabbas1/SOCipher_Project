onSocReady(function () {
    const assets = getAssets();
    for (const group of ["hosts", "servers"]) {
        const body = document.getElementById(group + "Table");
        const rows = assets.filter(asset => /server/i.test(asset.type) === (group === "servers"));
        for (const asset of rows) {
            const row = body.insertRow();
            for (const value of [asset.id, asset.name, asset.ip, asset.type]) {
                row.insertCell().textContent = value || "Not recorded";
            }
            labelCells(row, body);
        }
        document.getElementById(group + "Count").textContent = "Showing " + rows.length + " monitored " + group;
        if (!rows.length) {
            const cell = body.insertRow().insertCell();
            cell.colSpan = 4;
            cell.className = "empty-state";
            cell.textContent = "No monitored " + group + " found.";
        }
    }
});
