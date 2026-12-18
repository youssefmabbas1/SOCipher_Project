(async function () {
  const toast = (message, error = false) => {
    const element = document.createElement('div'); element.className = error ? 'toast error' : 'toast';
    element.setAttribute('role', error ? 'alert' : 'status'); element.textContent = message; document.body.appendChild(element);
    setTimeout(() => element.remove(), 5000);
  };
  const loginForm = document.getElementById('loginForm');
  const registerForm = document.getElementById('registerForm');
  const status = document.getElementById('authStatus');
  let ready = false;
  const showStatus = (message = '', error = false) => {
    status.textContent = message;
    status.hidden = !message;
    status.classList.toggle('error', error);
    status.setAttribute('role', error ? 'alert' : 'status');
  };
  const showForm = mode => { loginForm.hidden = mode !== 'login'; registerForm.hidden = mode !== 'register'; if (ready) showStatus(); };
  const modal = document.getElementById('approvalModal');
  document.getElementById('showRegister').onclick = () => showForm('register');
  document.getElementById('showLogin').onclick = () => showForm('login');
  document.getElementById('forgotPassword').onclick = () => toast('Ask your SOC manager to reset your password in Team Overview.');
  document.getElementById('approvalOk').onclick = () => { modal.hidden = true; showForm('login'); document.getElementById('loginEmail').focus(); };
  modal.addEventListener('click', event => { if (event.target === modal) modal.hidden = true; });
  document.addEventListener('keydown', event => { if (event.key === 'Escape') modal.hidden = true; });
  document.querySelectorAll('.toggle-pass').forEach(button => button.addEventListener('click', () => {
    const input = document.getElementById(button.dataset.target); const show = input.type === 'password';
    input.type = show ? 'text' : 'password'; button.classList.toggle('is-visible', show); button.setAttribute('aria-label', show ? 'Hide password' : 'Show password');
  }));
  const buttons = [loginForm.querySelector('[type=submit]'), registerForm.querySelector('[type=submit]')];
  buttons.forEach(button => button.disabled = true);
  loginForm.addEventListener('submit', async event => {
    event.preventDefault();
    if (!ready) return;
    buttons.forEach(button => button.disabled = true);
    try {
      showStatus();
      const user = await SOCStore.login(document.getElementById('loginEmail').value, document.getElementById('loginPassword').value);
      window.location.assign(SOCStore.homeFor(user));
    } catch (error) { showStatus(error.message, true); buttons.forEach(button => button.disabled = false); }
  });
  registerForm.addEventListener('submit', async event => {
    event.preventDefault();
    if (!ready) return;
    buttons.forEach(button => button.disabled = true);
    try {
      showStatus();
      await SOCStore.register({ name: document.getElementById('registerName').value, email: document.getElementById('registerEmail').value, password: document.getElementById('registerPassword').value, role: document.getElementById('registerRole').value });
      registerForm.reset(); modal.hidden = false; document.getElementById('approvalOk').focus();
    } catch (error) { showStatus(error.message, true); }
    finally { buttons.forEach(button => button.disabled = false); }
  });
  try {
    if (!window.SOCStore) throw new Error('The shared application script could not be loaded.');
    await SOCStore.ready;
    try {
      const current = SOCStore.getProfile();
      if (current) { window.location.replace(SOCStore.homeFor(current)); return; }
    } catch {
      /* not signed in yet */
    }
    ready = true;
    showStatus('Sign in with your ' + document.documentElement.dataset.appName + ' account.');
    buttons.forEach(button => button.disabled = false);
  } catch (error) {
    const help = window.location.protocol === 'file:'
      ? 'Start the Node server and open the address shown in its window.'
      : 'Start MySQL in XAMPP and the SOCipher Node server, then check app/Config/Database.php.';
    showStatus(`Cannot reach the server: ${error.message} ${help}`, true);
  }
})();
