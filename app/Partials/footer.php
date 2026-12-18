<?php if ($role!=='auth'): ?>
<link rel="stylesheet" href="/Views/Shared/css/resolved.css">
<script src="/Views/Shared/js/resolved.js"></script>
<button class="vx-sidebar-overlay" type="button" aria-label="Close navigation"></button>
<?php endif; ?>
<?php if ($role!=='auth' && getenv('SOCIPHER_AGENT')==='1'): ?>
<link rel="stylesheet" href="/Views/Shared/css/agent.css">
<script defer src="/Views/Shared/js/agent.js" data-socipher-agent></script>
<?php endif; ?>
<?php if ($role!=='auth'): ?>
<link rel="stylesheet" href="/Views/Shared/css/list-window.css">
<script defer src="/Views/Shared/js/list-window.js"></script>
<?php endif; ?>
</body>
</html>
