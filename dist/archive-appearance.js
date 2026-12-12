(() => {
  const base = new URL('.', document.currentScript.src).pathname;
  const key = 'archive:appearance:' + base;
  const root = document.documentElement;
  const buttons = '[data-toggle-appearance]';

  function readAppearance() {
    try {
      const saved = localStorage.getItem(key);
      if (saved) return saved;
      // Carry over the previous reader setting without changing the old data.
      return JSON.parse(localStorage.getItem('quiet-md:preferences:v1:' + base + 'quiet/libraries/archive.qmdb'))?.appearance;
    } catch { return null; }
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
  }

  function sync(requested) {
    const saved = requested ?? readAppearance();
    const dark = saved === 'dark' || ((saved === 'system' || saved === '') &&
      matchMedia('(prefers-color-scheme: dark)').matches);
    const appearance = dark ? 'dark' : 'light';
    try {
      if (localStorage.getItem(key) !== appearance) localStorage.setItem(key, appearance);
    } catch { /* The toggle also works without storage. */ }
    apply(appearance);
  }

  sync();
  window.addEventListener('storage', event => {
    if (event.key === key || event.key === null) sync();
  });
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
