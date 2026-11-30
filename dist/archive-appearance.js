// Both versions of the Archive use Quiet's library-specific preferences.
(() => {
  const key = 'quiet-md:preferences:v1:' + new URL('quiet/libraries/archive.qmdb', document.baseURI).pathname;
  const systemDark = window.matchMedia('(prefers-color-scheme: dark)');
  let current = {};
  function readPreferences() {
    try {
      const value = JSON.parse(localStorage.getItem(key));
      if (value && typeof value === 'object' && !Array.isArray(value)) return value;
    } catch {}
    return {};
  }

  function apply(prefs) {
    current = prefs;
    const appearance = ['', 'dark'].includes(prefs.appearance) ? prefs.appearance : 'light';
    const theme = ['craft', 'notion', 'obsidian'].includes(prefs.theme) ? prefs.theme : 'feishu';
    document.documentElement.dataset.scheme = appearance || (systemDark.matches ? 'dark' : 'light');
    document.documentElement.dataset.documentTheme = theme;
    for (const input of document.querySelectorAll('input[name="appearance"]')) input.checked = appearance === input.value;
    const select = document.getElementById('document-theme');
    if (select) select.value = theme;
  }

  function changePreference(change) {
    const prefs = { ...current, ...readPreferences(), ...change };
    try { localStorage.setItem(key, JSON.stringify(prefs)); } catch {}
    apply(prefs);
  }

  apply(readPreferences());
  systemDark.addEventListener('change', () => apply(current));
  window.addEventListener('storage', event => {
    if (event.key === key || event.key === null) apply(readPreferences());
  });
  document.addEventListener('DOMContentLoaded', () => {
    apply(current);
    const dialog = document.getElementById('appearance-dialog');
    for (const button of document.querySelectorAll('[data-open-appearance]')) {
      button.addEventListener('click', () => {
        dialog.showModal();
        dialog.querySelector('input:checked').focus();
      });
    }
    dialog.addEventListener('change', event => {
      if (event.target.name === 'appearance') changePreference({ appearance: event.target.value });
      if (event.target.id === 'document-theme') changePreference({ theme: event.target.value, feishu: event.target.value === 'feishu' });
    });
    dialog.addEventListener('click', event => {
      if (event.target !== dialog) return;
      const rect = dialog.getBoundingClientRect();
      if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) dialog.close();
    });
  });
})();
