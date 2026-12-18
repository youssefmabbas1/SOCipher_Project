<?php
declare(strict_types=1);

// All denied page navigations share this view. API errors stay JSON.
// Do not disclose whether a record, route or another user's data exists.
$errorActor=$errorContext['actor']??null;
$errorRole=$errorActor['role']??'';
$errorRolePath=match($errorRole) {
    L1=>'/Views/SOC1/dashboard.php',
    L2=>'/Views/SOC2/dashboard.php',
    MANAGER=>'/Views/Manager/dashboard.php',
    default=>null,
};
$errorHome=$errorRolePath??'/Views/Auth/login.php';
$errorBrand=BaseController::escape($errorContext['appName']??'SOCipher');
$errorTitle=match($code) {
    403=>'Access denied',
    404=>'Page not found',
    503,502,500=>'Service unavailable',
    default=>'Unable to open page',
};
$errorDescription=match($code) {
    403=>'Your current role does not have permission to access this page. Return to your dashboard to continue working.',
    404=>'The requested page or record is unavailable. Return to your dashboard to continue.',
    503,502,500=>'The service is temporarily unavailable. Please try again later.',
    default=>'This page could not be opened. Please return to your workspace and try again.',
};
?>
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title><?= $errorBrand ?> | <?= BaseController::escape($errorTitle) ?></title>
  <link rel="stylesheet" href="/Views/Shared/css/theme.css">
  <link rel="stylesheet" href="/Views/Shared/css/page-error.css">
</head>
<body class="vx-app vx-error-page">
  <header class="error-page-header">
    <a class="vx-brand" href="<?= BaseController::escape($errorHome) ?>" aria-label="<?= $errorBrand ?> home">
      <img class="vx-brand-mark" src="/Views/Shared/images/brand.svg" alt="">
      <span class="vx-brand-copy"><strong><?= $errorBrand ?></strong></span>
    </a>
    <?php if ($errorRolePath): ?>
      <span class="error-page-role"><?= BaseController::escape($errorRole) ?></span>
    <?php endif; ?>
  </header>
  <main class="error-page-main">
    <section class="error-page-card" aria-labelledby="error-page-title">
      <div class="error-page-symbol" aria-hidden="true"><?php if ($code===403): ?><span class="error-page-lock"></span><?php else: ?><?= $code===404?'?':'!' ?><?php endif; ?></div>
      <span class="error-page-status">HTTP <?= (int)$code ?></span>
      <h1 id="error-page-title"><?= BaseController::escape($errorTitle) ?></h1>
      <p><?= BaseController::escape($errorDescription) ?></p>
      <a class="btn" href="<?= BaseController::escape($errorHome) ?>"><?= $errorRolePath?'Return to my dashboard':'Go to sign in' ?></a>
    </section>
  </main>
</body>
</html>
