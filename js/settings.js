/* ============================================================
   ExpenseFlow AI — Settings Scripts
   ============================================================ */

const initPage = () => {
  'use strict';

  const settings = Store.settings.get();

  const syncSettingsUI = () => {
    const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
    document.getElementById('setting-darkmode').checked = isDark;
    document.getElementById('setting-lang').value = settings.language || 'en';
    document.getElementById('setting-toast-alert').checked = settings.notifications !== false;
    document.getElementById('setting-budget-warn').checked = settings.budgetAlerts !== false;
  };

  /* ---------- Dark Mode Toggle Hook ---------- */
  const darkModeToggle = document.getElementById('setting-darkmode');
  if (darkModeToggle) {
    darkModeToggle.addEventListener('change', () => {
      App.Theme.toggle();
      const currentTheme = App.Theme.get();
      Store.settings.update({ theme: currentTheme });
      App.Toast.success('Theme Changed', `Display theme updated to ${currentTheme} mode.`);
    });
  }

  /* ---------- General changes ---------- */
  document.getElementById('setting-lang')?.addEventListener('change', (e) => {
    Store.settings.update({ language: e.target.value });
    App.Toast.success('Settings Saved', 'Language preference has been saved.');
  });

  document.getElementById('setting-toast-alert')?.addEventListener('change', (e) => {
    Store.settings.update({ notifications: e.target.checked });
    App.Toast.success('Notifications Updated', `Toast alerts are now ${e.target.checked ? 'enabled' : 'disabled'}.`);
  });

  document.getElementById('setting-budget-warn')?.addEventListener('change', (e) => {
    Store.settings.update({ budgetAlerts: e.target.checked });
    App.Toast.success('Budget Alerts Updated', `Limits alerts are now ${e.target.checked ? 'enabled' : 'disabled'}.`);
  });

  /* ---------- Backup and Restore ---------- */
  const exportBtn = document.getElementById('export-backup-btn');
  if (exportBtn) {
    exportBtn.addEventListener('click', () => {
      try {
        const fullBackup = Store.exportAllData();
        const blob = new Blob([JSON.stringify(fullBackup, null, 2)], { type: 'application/json' });
        const dateStr = new Date().toISOString().split('T')[0];
        
        Utils.downloadBlob(blob, `ExpenseFlow_Backup_${dateStr}.json`);
        App.Toast.success('Database Exported', 'JSON backup file successfully generated.');
      } catch (err) {
        console.error(err);
        App.Toast.error('Backup Error', 'An error occurred while compiling your backup details.');
      }
    });
  }

  const importTrigger = document.getElementById('import-backup-trigger');
  const importFile = document.getElementById('import-backup-file');

  if (importTrigger && importFile) {
    importTrigger.addEventListener('click', () => importFile.click());

    importFile.addEventListener('change', (e) => {
      const file = e.target.files[0];
      if (!file) return;

      const reader = new FileReader();
      reader.onload = (event) => {
        try {
          const parsed = JSON.parse(event.target.result);
          
          // Basic verification of parsed keys
          if (parsed.USER || parsed.EXPENSES || parsed.INCOME) {
            Store.importData(parsed);
            App.Toast.success('Restoration Successful', 'Financial records reloaded. Refreshing page...');
            setTimeout(() => {
              window.location.reload();
            }, 1000);
          } else {
            App.Toast.error('Invalid Format', 'This JSON file is not a valid ExpenseFlow backup catalog.');
          }
        } catch (err) {
          App.Toast.error('Restore Failed', 'Could not parse the backup file. Verify if file contents are intact.');
        }
      };
      reader.readAsText(file);
    });
  }

  /* ---------- Reset Database ---------- */
  const resetBtn = document.getElementById('reset-database-btn');
  if (resetBtn) {
    resetBtn.addEventListener('click', async () => {
      const confirmed = await App.Modal.confirm({
        title: 'Reset Databases',
        message: 'Are you sure you want to restore the application defaults? This will erase all custom transactions and re-populate the demo database.',
        confirmText: 'Reset Ledger',
        type: 'danger'
      });

      if (confirmed) {
        Store.clearAll();
        // Re-seeding via store
        Store.init();
        App.Toast.success('Database Reset', 'All ledger registers cleared and re-seeded. Reloading...');
        setTimeout(() => {
          window.location.reload();
        }, 1200);
      }
    });
  }

  /* ---------- Delete Account ---------- */
  const deleteBtn = document.getElementById('delete-account-btn');
  if (deleteBtn) {
    deleteBtn.addEventListener('click', async () => {
      const confirmed = await App.Modal.confirm({
        title: 'Confirm Deletion',
        message: 'This is a destructive action! Your account configuration, database transaction records, and analytics indexes will be permanently deleted. Continue?',
        confirmText: 'Permanently Delete',
        type: 'danger'
      });

      if (confirmed) {
        Store.clearAll();
        App.Toast.success('Account Terminated', 'Account details deleted. Redirecting...');
        setTimeout(() => {
          window.location.href = '../index.html';
        }, 1500);
      }
    });
  }

  syncSettingsUI();
};

if (Store.isReady()) {
  initPage();
} else {
  document.addEventListener('storeReady', initPage);
}
