const sharedScripts = ["shared/core.js"];

function loadClassicScript(file) {
  return new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = new URL("../" + file, import.meta.url).href;
    script.onload = resolve;
    script.onerror = () => reject(new Error("Could not load " + file));
    document.body.appendChild(script);
  });
}

export function showStartupError(error) {
  const message = document.createElement("p");
  message.className = "startup-error";
  message.setAttribute("role", "alert");
  message.textContent = "The page could not start: " + error.message + ". Open it through a local web server and try again.";
  document.body.prepend(message);
  document.body.classList.remove("vx-page-loading");
}

export async function startPage({ scripts = [], downloads = false } = {}) {
  try {
    if (!window.SOCStore) throw new Error("The shared store script is missing");
    await window.SOCStore.ready;
    if (!window.SOCStore.requireRole("soc2")) return;
    window.SOCShell.mount({ role: "soc2", page: document.body.dataset.page });
    const pageScripts = [...sharedScripts, ...scripts];
    if (downloads) pageScripts.push("shared/downloads.js");
    pageScripts.push("shared/renderer.js", "shared/bootstrap.js");
    for (const file of pageScripts) {
      await loadClassicScript(file);
    }
  } catch (error) {
    console.error(error);
    showStartupError(error);
  }
}
