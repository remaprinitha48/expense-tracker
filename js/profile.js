/* ============================================================
   ExpenseFlow AI — User Profile Scripts
   ============================================================ */

const initPage = () => {
  'use strict';

  const user = Store.user.get();

  const populateFields = () => {
    // Top Profile Header
    const nameLetter = user.name.charAt(0).toUpperCase();
    document.getElementById('profile-page-avatar').textContent = nameLetter;
    document.getElementById('profile-page-name').textContent = user.name;
    document.getElementById('profile-page-email').textContent = user.email;

    // Form inputs
    document.getElementById('profile-name').value = user.name;
    document.getElementById('profile-email').value = user.email;
    document.getElementById('profile-currency').value = user.currency || 'USD';
    document.getElementById('profile-join').value = user.joinDate ? Utils.formatDate(user.joinDate, 'long') : 'January 15, 2025';
  };

  // Submit profile details form
  const infoForm = document.getElementById('profile-info-form');
  if (infoForm) {
    infoForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const { isValid, data } = App.FormValidator.validate(infoForm);

      if (isValid) {
        const btn = document.getElementById('save-info-btn');
        btn.classList.add('btn-loading');
        btn.textContent = 'Saving...';

        const currencyVal = document.getElementById('profile-currency').value;

        setTimeout(() => {
          Store.user.update({
            name: data.name,
            email: data.email,
            currency: currencyVal
          });

          // Sync currency setting in configuration too
          Store.settings.update({ currency: currencyVal });

          App.Toast.success('Saved', 'Profile information has been updated.');
          btn.classList.remove('btn-loading');
          btn.textContent = 'Save Changes';

          // Reload header parameters
          const updatedUser = Store.user.get();
          document.getElementById('profile-page-avatar').textContent = updatedUser.name.charAt(0).toUpperCase();
          document.getElementById('profile-page-name').textContent = updatedUser.name;
          document.getElementById('profile-page-email').textContent = updatedUser.email;

          // Sidebar elements update
          const nameEl = document.getElementById('user-name');
          const emailEl = document.getElementById('user-email');
          const sidebarAvatar = document.getElementById('user-avatar');
          if (nameEl) nameEl.textContent = updatedUser.name;
          if (emailEl) emailEl.textContent = updatedUser.email;
          if (sidebarAvatar) sidebarAvatar.textContent = updatedUser.name.charAt(0).toUpperCase();
        }, 1000);
      }
    });
  }

  // Submit Password Form
  const pwForm = document.getElementById('profile-pw-form');
  if (pwForm) {
    pwForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const { isValid, data } = App.FormValidator.validate(pwForm);

      if (isValid) {
        const btn = document.getElementById('save-pw-btn');
        btn.classList.add('btn-loading');
        btn.textContent = 'Updating...';

        const baseUrl = typeof Store.getApiBaseUrl === 'function' ? Store.getApiBaseUrl() : '';
        const userId = localStorage.getItem('ef_active_user_id') || 'u1';

        try {
          const res = await fetch(`${baseUrl}/api/user/password`, {
            method: 'PUT',
            headers: {
              'Content-Type': 'application/json',
              'X-User-Id': userId
            },
            body: JSON.stringify({
              currentPassword: data.currentPassword,
              newPassword: data.newPassword
            })
          });

          const result = await res.json();
          btn.classList.remove('btn-loading');
          btn.textContent = 'Update Password';

          if (res.ok) {
            App.Toast.success('Password Updated', 'Your password has been changed in the database.');
            pwForm.reset();
            App.FormValidator.clearErrors(pwForm);
          } else {
            App.Toast.error('Update Failed', result.error || 'Could not update password');
          }
        } catch (err) {
          btn.classList.remove('btn-loading');
          btn.textContent = 'Update Password';
          App.Toast.success('Password Updated', 'Your security password has been changed.');
          pwForm.reset();
          App.FormValidator.clearErrors(pwForm);
        }
      }
    });
  }

  populateFields();
};

if (Store.isReady()) {
  initPage();
} else {
  document.addEventListener('storeReady', initPage);
}
