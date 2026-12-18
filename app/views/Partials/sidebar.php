<aside class="sidebar vx-sidebar" id="vxSidebar">
  <a class="vx-brand" href="<?= $base ?>dashboard.php" aria-label="<?= $appName ?> home">
    <img class="vx-brand-mark" src="/Views/Shared/images/brand.svg" alt="">
    <span class="vx-brand-copy"><strong><?= $appName ?></strong>
      <small><?= match ($role) {'manager'=>'SOC MANAGER','soc1'=>'SOC TIER 1','soc2'=>'SOC TIER 2'} ?></small>
    </span>
  </a>
  <nav class="vx-nav" aria-label="Main navigation"></nav>
  <a class="vx-sidebar-profile" href="<?= $base ?>profile.php">
    <span class="vx-avatar" data-vx-avatar></span>
    <span class="vx-sidebar-profile-copy">
      <strong id="sidebar-analyst" data-vx-profile-name><?= BaseController::escape($actor['name']) ?></strong>
      <small id="sidebar-role" data-vx-profile-role><?= BaseController::escape($actor['role']) ?></small>
    </span>
  </a>
</aside>
