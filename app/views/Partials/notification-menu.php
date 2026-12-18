<div class="vx-notify">
  <button class="vx-icon-button" id="vxNotificationToggle" type="button" aria-label="Notifications" aria-controls="vxNotifications" aria-expanded="false">
    <i data-icon="bell"></i><span class="vx-badge" id="vxUnreadCount" hidden></span>
  </button>
  <div class="vx-dropdown" id="vxNotifications" hidden>
    <div class="vx-dropdown-heading">
      <strong>Notifications</strong>
      <button id="vxReadAllNotifications" class="vx-text-button" type="button">Mark all as read</button>
    </div>
    <div class="vx-notification-list" id="vxNotificationList"></div>
    <?php if ($role==='soc2'): ?>
      <a class="vx-dropdown-footer" href="<?= $base ?>notifications.php">View all notifications <i data-icon="arrow"></i></a>
    <?php endif; ?>
  </div>
</div>
