import { withPending } from "../shared/ui.js";

export function bindSettings() {
  const form = document.getElementById("settings-form");
  form.addEventListener("submit", async event => {
    event.preventDefault();
    const message = document.getElementById("settings-feedback");
    const values = {
      app_name: document.getElementById("app-name").value.trim(),
      timezone: document.getElementById("app-timezone").value
    };
    try {
      await withPending(form, () => window.SOCStore.updateSettings(values));
      document.querySelector(".vx-brand-copy strong").textContent = values.app_name;
      document.title = values.app_name + " | Team";
      document.documentElement.dataset.appName = values.app_name;
      document.documentElement.dataset.timezone = values.timezone;
      message.textContent = "Settings saved. Reload other pages to see the changes.";
    } catch (error) {
      message.textContent = error.message;
    }
  });
}
