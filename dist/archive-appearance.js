// The reader and notebook share one preference record per published library.
(() => {
  const library = new URL('quiet/libraries/archive.qmdb', document.currentScript.src);
  const key = 'quiet-md:preferences:v1:' + library.pathname;
  const root = document.documentElement;
  const buttons = '[data-toggle-appearance]';
  root.dataset.documentTheme = 'feishu';

  function readPreferences() {
    try {
      const value = JSON.parse(localStorage.getItem(key));
      if (value && typeof value === 'object' && !Array.isArray(value)) return value;
    } catch {}
    return {};
  }

  function updateButton(button) {
    const dark = root.dataset.scheme === 'dark';
    button.setAttribute('aria-pressed', String(dark));
    button.title = dark ? 'Switch to light mode' : 'Switch to dark mode';
    const value = button.querySelector('[data-appearance-value]');
    if (value) value.textContent = dark ? 'Dark' : 'Light';
  }

  function updateButtons() {
    document.querySelectorAll(buttons).forEach(updateButton);
  }

  function apply(appearance) {
    if (appearance === root.dataset.scheme) return;
    root.dataset.scheme = appearance;
    updateButtons();
    window.dispatchEvent(new CustomEvent('archive-theme-change', { detail: appearance }));
  }

  function sync(requested) {
    const prefs = readPreferences();
    let appearance = requested ?? prefs.appearance;
    // Resolve the previous System option once, then remember the resulting mode.
    if (appearance === '' || appearance === 'system') {
      appearance = matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    } else if (appearance !== 'dark') {
      appearance = 'light';
    }
    if (prefs.appearance !== appearance || prefs.theme !== 'feishu' || prefs.feishu !== true) {
      try {
        localStorage.setItem(key, JSON.stringify({ ...prefs, appearance, theme: 'feishu', feishu: true }));
      } catch { /* The toggle still works for this page when storage is unavailable. */ }
    }
    apply(appearance);
  }

  sync();
  window.addEventListener('storage', event => {
    if (event.key === key || event.key === null) sync();
  });
  window.addEventListener('archive-appearance', () => {
    const appearance = root.dataset.archiveAppearance;
    if (appearance === 'light' || appearance === 'dark') apply(appearance);
  });
  // The controls can be visible while deferred reader or notebook scripts are loading.
  document.addEventListener('click', event => {
    if (event.target instanceof Element && event.target.closest(buttons)) {
      sync(root.dataset.scheme === 'dark' ? 'light' : 'dark');
    }
  });
  if (document.readyState === 'loading') {
    document.addEventListener('readystatechange', updateButtons, { once: true });
  } else {
    updateButtons();
  }
})();
