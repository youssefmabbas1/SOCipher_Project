import { startPage } from '../shared/page-loader.js';

function fillProfile() {
  window.SOCProfileView.mount(document.getElementById('analystProfile'));
}

// Kept for the shared renderer: analyst profiles have no editable form.
function bindProfileForm() {}

Object.assign(window, { fillProfile, bindProfileForm });
void startPage();
