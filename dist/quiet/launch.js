window.QUIET_MD_LIBRARY = 'archive';
const system = matchMedia('(prefers-color-scheme: dark)');
const key = 'quiet-md:preferences:v1:' + new URL('libraries/archive.qmdb', document.baseURI).pathname;

function savedAppearance() {
  try {
    return JSON.parse(localStorage.getItem(key) || '{}').appearance ?? 'light';
  } catch { return 'light'; }
}

let appearance = savedAppearance();
function syncChrome() {
  const dark = appearance === 'dark' || (appearance !== 'light' && system.matches);
  document.documentElement.toggleAttribute('data-dark', dark);
  document.documentElement.style.colorScheme = dark ? 'dark' : 'light';
}

syncChrome();
system.addEventListener('change', syncChrome);
window.addEventListener('storage', event => {
  if (event.key !== key && event.key !== null) return;
  appearance = savedAppearance();
  syncChrome();
});
window.addEventListener('archive-appearance', () => {
  appearance = document.documentElement.dataset.archiveAppearance ?? savedAppearance();
  syncChrome();
});

const loading = document.querySelector('.loading');
const status = document.getElementById('status');
const reader = new URL('../archive.html', location.href);
function openReader() {
  location.replace(reader.href);
}

// The library fetch and graphics startup happen after WASM initialization.
// A browser without a graphics backend still has access to the full archive.
const observer = new MutationObserver(() => {
  if (document.querySelector('body > p')?.textContent.startsWith('Failed to initialize browser graphics')
      || /HTTP \d{3}|truncated bundle|bad path|failed to fetch/i.test(status.textContent)) {
    openReader();
  } else if (!status.textContent && document.querySelector('canvas')) {
    loading.hidden = true;
  }
});
observer.observe(document.body, { childList: true, subtree: true, characterData: true });

try {
  const { default: init } = await import('./quiet_md.js');
  await init();
} catch (error) {
  console.error('Unable to open the notebook', error);
  openReader();
}
