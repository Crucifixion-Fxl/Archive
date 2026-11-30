window.QUIET_MD_LIBRARY = 'archive';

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
  // Keep the bindings and WASM on the same revision as the host's toggle.
  const revision = new URL(import.meta.url).search;
  const { default: init, set_archive_appearance } = await import('./quiet_md.js' + revision);
  await init({ module_or_path: new URL('quiet_md_bg.wasm' + revision, import.meta.url) });
  const syncNotebook = () => set_archive_appearance(document.documentElement.dataset.scheme === 'dark');
  // Settings can notify the host while the notebook is handling a click.
  window.addEventListener('archive-theme-change', () => queueMicrotask(syncNotebook));
  syncNotebook();
} catch (error) {
  console.error('Unable to open the notebook', error);
  openReader();
}
