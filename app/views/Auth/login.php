<!DOCTYPE html>
<html lang="en" data-timezone="<?= $timezone ?>" data-app-name="<?= $appName ?>">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title><?= $appName ?> | Sign in</title>
  <link rel="stylesheet" href="/Views/Auth/css/login.css">
  <link rel="stylesheet" href="/Views/Shared/css/compact.css">
</head>
<body class="vx-auth">
  <div class="login-page">
    <section class="login-hero">
      <div class="brand-row">
        <span class="brand-mark" aria-hidden="true">
          <img src="/Views/Shared/images/brand.svg" alt="" width="56" height="67">
        </span>
        <div>
          <h1><?= $appName ?></h1>
          <p class="tagline">Secure &nbsp;•&nbsp; Monitor &nbsp;•&nbsp; Respond</p>
        </div>
      </div>

      <div class="feature-row">
        <article>
          <span class="feature-icon">
            <svg viewBox="0 0 24 24" fill="none"><path d="M12 3l7 3v6c0 4.4-2.9 8.3-7 9.4C7.9 20.3 5 16.4 5 12V6l7-3z" stroke="currentColor" stroke-width="1.6"/><path d="M9 12l2 2 4-4" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>
          </span>
          <strong>Detect</strong>
          <span>Threats Early</span>
        </article>
        <article>
          <span class="feature-icon">
            <svg viewBox="0 0 24 24" fill="none"><path d="M4 19V9M10 19V5M16 19v-7M22 19H2" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>
          </span>
          <strong>Monitor</strong>
          <span>Continuously</span>
        </article>
        <article>
          <span class="feature-icon">
            <svg viewBox="0 0 24 24" fill="none"><path d="M13 3L5 14h7l-1 7 8-11h-7l1-7z" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/></svg>
          </span>
          <strong>Respond</strong>
          <span>with Confidence</span>
        </article>
      </div>
    </section>

    <section class="login-panel">
      <div class="login-card" id="authCard">
        <p id="authStatus" class="auth-status" role="status" aria-live="polite">Loading account data…</p>
        <noscript><p class="auth-status error">Enable JavaScript in your browser to sign in.</p></noscript>
        <form id="loginForm" autocomplete="off">
          <h2>Welcome Back</h2>
          <p class="sub">Sign in to <?= $appName ?> to monitor, investigate, and manage security incidents.</p>

          <label for="loginEmail">Email Address</label>
          <div class="input-wrap">
            <span class="input-icon" aria-hidden="true">
              <svg viewBox="0 0 24 24" fill="none"><path d="M4 6h16v12H4V6z" stroke="currentColor" stroke-width="1.6"/><path d="M4 7l8 6 8-6" stroke="currentColor" stroke-width="1.6"/></svg>
            </span>
            <input id="loginEmail" name="email" type="email" placeholder="enter your email" required autocomplete="off" title="Use your company email address">
          </div>

          <label for="loginPassword">Password</label>
          <div class="input-wrap">
            <span class="input-icon" aria-hidden="true">
              <svg viewBox="0 0 24 24" fill="none"><rect x="5" y="10" width="14" height="10" rx="2" stroke="currentColor" stroke-width="1.6"/><path d="M8 10V8a4 4 0 0 1 8 0v2" stroke="currentColor" stroke-width="1.6"/></svg>
            </span>
            <input id="loginPassword" name="password" type="password" placeholder="Enter your password" required autocomplete="current-password">
            <button class="toggle-pass" type="button" data-target="loginPassword" aria-label="Show password">
              <svg class="eye-open" viewBox="0 0 24 24" fill="none"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z" stroke="currentColor" stroke-width="1.6"/><circle cx="12" cy="12" r="3" stroke="currentColor" stroke-width="1.6"/></svg>
              <svg class="eye-off" viewBox="0 0 24 24" fill="none"><path d="M3 3l18 18M10.6 10.6A3 3 0 0 0 12 15a3 3 0 0 0 2.4-1.2M9.9 5.1A11 11 0 0 1 12 5c6.5 0 10 7 10 7a18 18 0 0 1-4.1 4.8M6.1 6.1C3.8 7.8 2 12 2 12s3.5 7 10 7c1.2 0 2.3-.2 3.3-.5" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>
            </button>
          </div>

          <div class="row-actions">
            <button class="text-link" type="button" id="forgotPassword">Forgot password?</button>
          </div>

          <button class="submit-btn" type="submit">Sign In <span aria-hidden="true">→</span></button>
          <p class="switch-auth">Need access? <button class="text-link" type="button" id="showRegister">Create an account</button></p>
        </form>

        <form id="registerForm" hidden autocomplete="off">
          <h2>Create an account</h2>
          <p class="sub">Register for SOC 1 or SOC 2 access. A SOC manager must approve the account before you can sign in.</p>

          <label for="registerName">Full name</label>
          <div class="input-wrap">
            <span class="input-icon" aria-hidden="true">
              <svg viewBox="0 0 24 24" fill="none"><circle cx="12" cy="8" r="3.2" stroke="currentColor" stroke-width="1.6"/><path d="M5 19c1.6-3.2 4-4.8 7-4.8S17.4 15.8 19 19" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>
            </span>
            <input id="registerName" name="name" type="text" placeholder="Your full name" required autocomplete="name">
          </div>

          <label for="registerEmail">Email Address</label>
          <div class="input-wrap">
            <span class="input-icon" aria-hidden="true">
              <svg viewBox="0 0 24 24" fill="none"><path d="M4 6h16v12H4V6z" stroke="currentColor" stroke-width="1.6"/><path d="M4 7l8 6 8-6" stroke="currentColor" stroke-width="1.6"/></svg>
            </span>
            <input id="registerEmail" name="email" type="email" placeholder="enter your email" required autocomplete="off" title="Use your company email address">
          </div>

          <label for="registerRole">Requested role</label>
          <div class="input-wrap">
            <select id="registerRole" name="role" required>
              <option value="SOC 1 Analyst">SOC 1 Analyst</option>
              <option value="SOC 2 Analyst">SOC 2 Analyst</option>
            </select>
          </div>

          <label for="registerPassword">Password</label>
          <div class="input-wrap">
            <span class="input-icon" aria-hidden="true">
              <svg viewBox="0 0 24 24" fill="none"><rect x="5" y="10" width="14" height="10" rx="2" stroke="currentColor" stroke-width="1.6"/><path d="M8 10V8a4 4 0 0 1 8 0v2" stroke="currentColor" stroke-width="1.6"/></svg>
            </span>
            <input id="registerPassword" name="password" type="password" placeholder="Create a password" required minlength="8" autocomplete="new-password">
            <button class="toggle-pass" type="button" data-target="registerPassword" aria-label="Show password">
              <svg class="eye-open" viewBox="0 0 24 24" fill="none"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z" stroke="currentColor" stroke-width="1.6"/><circle cx="12" cy="12" r="3" stroke="currentColor" stroke-width="1.6"/></svg>
              <svg class="eye-off" viewBox="0 0 24 24" fill="none"><path d="M3 3l18 18M10.6 10.6A3 3 0 0 0 12 15a3 3 0 0 0 2.4-1.2M9.9 5.1A11 11 0 0 1 12 5c6.5 0 10 7 10 7a18 18 0 0 1-4.1 4.8M6.1 6.1C3.8 7.8 2 12 2 12s3.5 7 10 7c1.2 0 2.3-.2 3.3-.5" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>
            </button>
          </div>
          <br>

          <button class="submit-btn" type="submit">Create account <span aria-hidden="true">→</span></button>
          <p class="switch-auth">Already registered? <button class="text-link" type="button" id="showLogin">Sign in</button></p>
        </form>
      </div>
    </section>
  </div>

  <div class="modal-overlay" id="approvalModal" hidden>
    <div class="modal-card" role="dialog" aria-modal="true" aria-labelledby="approvalTitle">
      <div class="modal-icon" aria-hidden="true">
        <svg viewBox="0 0 24 24" fill="none">
          <circle cx="12" cy="12" r="9" stroke="currentColor" stroke-width="1.6"/>
          <path d="M12 7v6M12 16.5h.01" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>
        </svg>
      </div>
      <h3 id="approvalTitle">Waiting for SOC manager approval</h3>
      <p>Your account was submitted. A SOC manager must approve it before you can sign in.</p>
      <button class="submit-btn" type="button" id="approvalOk">OK</button>
    </div>
  </div>

  <script src="/Views/Shared/js/store.js"></script>
  <script src="/Views/Auth/js/login.js"></script>
<?php require dirname(__DIR__).'/Partials/footer.php'; ?>
