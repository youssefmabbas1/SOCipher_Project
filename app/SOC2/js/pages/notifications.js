import { startPage } from "../shared/page-loader.js";

function fillNotificationsPage() {
  window.fillNotificationList(document.getElementById("notifyPageList"));
}

window.fillNotificationsPage = fillNotificationsPage;

void startPage();
