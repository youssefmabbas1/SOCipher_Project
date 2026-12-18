import { startManagerPage } from '../shared/layout.js';
import { changePassword, updateProfile } from '../shared/store.js';
import { notify, withPending } from '../shared/ui.js';

function feedback(id, text, error = false) {
  const node = document.getElementById(id);
  node.textContent = text;
  node.classList.toggle('error', error);
}

function bind() {
  const form = document.getElementById('profileForm');
  if (form.dataset.bound) return;
  form.dataset.bound = '1';
  const container = document.getElementById('accountProfile');
  const save = document.getElementById('profileSave');
  const cancel = document.getElementById('profileCancel');
  const fields = [...form.querySelectorAll('.vp-input')];
  const updateActions = () => {
    const dirty = fields.some(node => node.value !== (node.dataset.savedValue || ''));
    const saving = container.dataset.saving === '1';
    save.disabled = saving || !dirty;
    cancel.disabled = saving || !dirty;
  };
  container.addEventListener('profile:rendered', updateActions);
  form.addEventListener('input', () => {
    feedback('profile-feedback', 'Unsaved changes.');
    updateActions();
  });
  cancel.addEventListener('click', () => {
    if (container.dataset.saving === '1') return;
    fields.forEach(node => { node.value = node.dataset.savedValue || ''; });
    feedback('profile-feedback', 'Changes cancelled.');
    updateActions();
  });
  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (container.dataset.saving === '1' || save.disabled) return;
    const values = { name: document.getElementById('profileName').value.trim(), email: document.getElementById('profileEmail').value.trim(), team: document.getElementById('profileTeam').value.trim() };
    try {
      await withPending(container, async () => {
        save.textContent = 'Saving…';
        feedback('profile-feedback', 'Saving your changes…');
        const updated = await updateProfile(values);
        fields.forEach(node => {
          const value = String(updated?.[node.name] ?? values[node.name] ?? '');
          node.value = value;
          node.dataset.savedValue = value;
        });
        window.SOCProfileView.render(container, { editable: true });
        window.SOCShell.refresh();
        feedback('profile-feedback', 'Your changes have been saved.');
      });
      notify('Profile updated');
    } catch (error) { feedback('profile-feedback', error.message, true); }
    finally { save.textContent = 'Save Changes'; updateActions(); }
  });
  document.getElementById('passwordForm').addEventListener('submit', async event => {
    event.preventDefault();
    const passwordForm = event.currentTarget;
    if (passwordForm.dataset.saving === '1') return;
    const next = document.getElementById('newPassword').value;
    if (next !== document.getElementById('confirmPassword').value) { feedback('password-feedback', 'New password and confirmation do not match.', true); return; }
    const current = document.getElementById('currentPassword').value;
    try {
      await withPending(passwordForm, async () => {
        feedback('password-feedback', 'Updating password…');
        await changePassword(current, next);
        passwordForm.reset();
        feedback('password-feedback', 'Password updated for this account.');
      });
      notify('Password updated');
    } catch (error) { feedback('password-feedback', error.message, true); }
  });
  updateActions();
}

function render() {
  window.SOCProfileView.mount(document.getElementById('accountProfile'), { editable: true });
  bind();
}

void startManagerPage('profile', render);
