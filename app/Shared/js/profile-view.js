// Shared account presentation; analyst records are read-only, managers edit their own details.
(function () {
  'use strict';
  const paths = {
    person: '<circle cx="12" cy="7" r="4"/><path d="M4 21v-2a8 8 0 0 1 16 0v2H4Z"/>',
    work: '<rect x="3" y="6" width="18" height="15" rx="2"/><path d="M8 6V3h8v3M3 11a20 20 0 0 0 18 0M10 12h4"/>',
    lock: '<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3M12 14v3"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7h.01"/>',
    edit: '<path d="m16 3 5 5-12 12-6 1 1-6L16 3Z"/><path d="m13 6 5 5"/>'
  };
  const icon = name => '<svg class="vp-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + paths[name] + '</svg>';
  const initials = name => String(name || '').trim().split(/\s+/).filter(Boolean).slice(0, 2).map(part => part[0]).join('').toUpperCase() || 'SC';
  const input = (id, name, type, title) => '<input class="field vp-input" id="' + id + '" name="' + name + '" type="' + type + '" aria-label="' + title + '" required autocomplete="' + (type === 'email' ? 'email' : 'name') + '">';

  function build(container, editable) {
    container.innerHTML = `
      <header class="vp-heading"><div><h1>My Profile</h1><p>${editable ? 'View and update your personal and work information' : 'View your personal and work information'}</p></div></header>
      <section class="vp-hero" aria-label="Account identity">
        <span class="vp-avatar" id="profileAvatar" aria-hidden="true"></span>
        <div class="vp-hero-identity"><h2 id="profileHeroName"></h2><p class="vp-role" id="profileHeroRole"></p><div class="vp-chips"><span id="profileTierChip"></span><span id="profileDepartmentChip"></span></div></div>
        <span class="vp-managed">${icon(editable ? 'edit' : 'lock')}<span>${editable ? 'Manage your account' : 'Managed by administrator'}</span></span>
      </section>
      ${editable ? '<form id="profileForm" class="vp-profile-form">' : ''}
      <div class="vp-panels">
        <section class="vp-panel" aria-labelledby="profilePersonalHeading">
          <div class="vp-panel-title">${icon('person')}<h2 id="profilePersonalHeading">Personal information</h2></div>
          <dl class="vp-personal-list">
            <div class="vp-personal-row"><dt>Full name</dt><dd>${editable ? input('profileName', 'name', 'text', 'Full name') : '<span id="profileName" data-profile-field="name"></span>'}</dd></div>
            <div class="vp-personal-row"><dt>Email address</dt><dd>${editable ? input('profileEmail', 'email', 'email', 'Email address') : '<span id="profileEmail" data-profile-field="email"></span>'}</dd></div>
          </dl>
          <div class="vp-note">${icon('info')}<p>${editable ? 'Save changes to update your account details.' : 'Personal details are managed by your administrator.'}</p></div>
        </section>
        <section class="vp-panel" aria-labelledby="profileWorkHeading">
          <div class="vp-panel-title">${icon('work')}<h2 id="profileWorkHeading">Work &amp; access</h2></div>
          <dl class="vp-work-list">
            <div class="vp-work-field"><dt>Role</dt><dd id="profileRole" data-profile-field="role"></dd></div>
            <div class="vp-work-field"><dt>Department</dt><dd>${editable ? input('profileTeam', 'team', 'text', 'Department') : '<span id="profileDepartment" data-profile-field="department"></span>'}</dd></div>
            <div class="vp-work-field"><dt>Access level</dt><dd id="profileAccess" data-profile-field="access"></dd></div>
            <div class="vp-work-field"><dt>Employee ID</dt><dd id="profileId" data-profile-field="id"></dd></div>
          </dl>
          <div class="vp-note">${icon('info')}<p>${editable ? 'Your role and user ID identify your account and access.' : 'Work details and access are assigned by your administrator.'}</p></div>
        </section>
      </div>${editable ? '</form><p id="profile-feedback" class="vp-feedback" role="status" aria-live="polite"></p><div class="vp-profile-actions"><button class="btn secondary" id="profileCancel" type="button" disabled>Cancel</button><button class="btn vp-save" id="profileSave" type="submit" form="profileForm" disabled>Save Changes</button></div><details class="vp-password-panel"><summary>' + icon('lock') + 'Change password</summary><form id="passwordForm" class="profile-form vp-password-form"><label for="currentPassword">Current password</label><input class="field" id="currentPassword" type="password" required autocomplete="current-password"><label for="newPassword">New password</label><input class="field" id="newPassword" type="password" required minlength="8" autocomplete="new-password"><label for="confirmPassword">Confirm new password</label><input class="field" id="confirmPassword" type="password" required minlength="8" autocomplete="new-password"><div class="profile-actions"><button class="btn" type="submit">Update password</button></div><p id="password-feedback" role="status" aria-live="polite"></p></form></details>' : ''}`;
    container.dataset.profileView = editable ? 'editable' : 'readonly';
  }

  function setValue(container, id, value) {
    const node = container.querySelector('#' + id);
    if (!node) return;
    value = String(value ?? '');
    if (node.matches('input')) {
      // A notification update must not discard a manager's unfinished edit.
      if (node.dataset.savedValue === undefined || node.value === node.dataset.savedValue) node.value = value;
      node.dataset.savedValue = value;
    } else node.textContent = value;
  }

  function render(container, options = {}) {
    const user = window.SOCStore.getProfile();
    if (!user || !container) return;
    const role = window.SOCStore.roleKey(user.role);
    const editable = options.editable === true && role === 'manager';
    if (!['soc1', 'soc2', 'manager'].includes(role)) return;
    if (!container.dataset.profileView) build(container, editable);
    const tier = role === 'manager' ? 'Management' : role === 'soc1' ? 'Tier 1' : 'Tier 2';
    const department = user.team || 'Security Operations';
    const values = {
      profileAvatar: initials(user.name), profileHeroName: user.name, profileHeroRole: user.role,
      profileTierChip: tier, profileDepartmentChip: department, profileName: user.name,
      profileEmail: user.email, profileRole: user.role,
      profileDepartment: department, profileTeam: department, profileAccess: tier, profileId: user.id
    };
    Object.entries(values).forEach(([id, value]) => setValue(container, id, value));
    container.dispatchEvent(new CustomEvent('profile:rendered'));
  }

  function mount(container, options = {}) {
    render(container, options);
    if (container && !container.dataset.profileSubscribed) {
      container.dataset.profileSubscribed = '1';
      window.SOCStore.subscribe(() => render(container, options));
    }
  }
  window.SOCProfileView = Object.freeze({ mount, render });
})();
