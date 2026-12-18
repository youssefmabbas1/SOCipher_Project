<header class="topbar vx-topbar">
  <div class="vx-breadcrumbs">
    <button class="vx-menu-toggle vx-icon-button" type="button" aria-label="Toggle navigation" aria-controls="vxSidebar" aria-expanded="false"><i data-icon="menu"></i></button>
    <a class="vx-home-link" href="<?= $base ?>dashboard.php" aria-label="Home"><i data-icon="home"></i></a>
    <span class="vx-breadcrumb-divider" aria-hidden="true"></span><span class="vx-current-page" aria-current="page"></span>
  </div>
  <div class="vx-search">
    <i data-icon="search"></i>
    <input class="vx-search-input" id="vxGlobalSearch" type="search" placeholder="Search incidents, assets..." aria-label="Search records" autocomplete="off" aria-controls="vxSearchResults" aria-expanded="false">
    <div class="vx-dropdown vx-search-results" id="vxSearchResults" hidden></div>
  </div>
  <div class="vx-top-actions">
    <?php require __DIR__.'/notification-menu.php'; ?>
    <div class="vx-profile-menu">
      <button class="vx-avatar user-avatar" id="vxProfileToggle" type="button" aria-label="Account menu" aria-controls="vxProfileDropdown" aria-expanded="false"><span id="topbar-avatar" data-vx-avatar></span></button>
      <div class="vx-dropdown vx-profile-dropdown" id="vxProfileDropdown" hidden>
        <div class="vx-profile-summary">
          <strong id="<?= $role==='soc1'?'profileNameTop':'topbar-name' ?>" data-vx-profile-name></strong>
          <span id="<?= $role==='soc1'?'profileRoleTop':'topbar-role' ?>" data-vx-profile-role></span>
          <small data-vx-profile-email></small>
        </div>
        <a class="vx-menu-item" href="<?= $base ?>profile.php"><i data-icon="profile"></i>My Profile</a>
        <button class="vx-menu-item" id="<?= $role==='manager'?'managerLogout':'logoutBtn' ?>" type="button"><i data-icon="logout"></i>Log out</button>
      </div>
    </div>
  </div>
</header>
