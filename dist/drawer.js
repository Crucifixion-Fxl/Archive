(() => {
  for (const icon of document.querySelectorAll('.appearance-icon')) {
    icon.innerHTML = `
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">
        <path class="moon" d="M20.6 14A9 9 0 0 1 10 3.4 8.9 8.9 0 1 0 20.6 14Z"/>
        <g class="sun"><circle cx="12" cy="12" r="4"/>
        <path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.4 1.4m11.2 11.2L19 19M5 19l1.4-1.4M17.6 6.4 19 5"/></g>
      </svg>`;
  }
  const panel = document.createElement('dialog');
  panel.id = 'directory';
  panel.setAttribute('aria-label', 'Menu');
  panel.innerHTML = `
    <header><strong>Menu</strong><button aria-label="关闭" autofocus>×</button></header>
    <input type="search" placeholder="搜索章节" aria-label="搜索章节">
    <div class="results"></div>`;
  document.body.append(panel);
  const input = panel.querySelector('input');
  const results = panel.querySelector('.results');
  const trigger = document.createElement('button');
  trigger.className = 'outline-toggle';
  trigger.textContent = '目录';
  document.querySelector('.reading-tools').prepend(trigger);
  const openers = [menuToggle, trigger];

  function render() {
    results.replaceChildren();
    const query = input.value.trim().toLowerCase();
    const reading = document.body.classList.contains('reading');
    const title = reading ? '本篇目录' : 'Menu';
    panel.querySelector('strong').textContent = title;
    panel.setAttribute('aria-label', title);
    panel.classList.toggle('outline', reading);
    input.hidden = !reading;
    function add(title, action) {
      const button = document.createElement('button');
      button.textContent = title;
      button.onclick = () => { panel.close(); action(); };
      results.append(button);
      return button;
    }
    if (reading) {
      const article = document.querySelector('#panel-writing article:not([hidden])');
      for (const h of article.querySelectorAll('h3[id],h4[id],h5[id],h6[id]')) {
        if (!h.textContent.toLowerCase().includes(query)) continue;
        const button = add(h.textContent, () => jumpToArticleHeading(h, true));
        button.style.paddingLeft = 10 + Math.max(0, +h.tagName[1]-4)*14 + 'px';
      }
      if (!results.children.length) results.textContent = '没有匹配章节';
    } else {
      for (const tab of tabs) {
        const button = add(tab.textContent, () => tab.click());
        if (tab.getAttribute('aria-selected') === 'true') button.setAttribute('aria-current', 'page');
      }
    }
    results.scrollTop = 0;
  }
  for (const opener of openers) {
    opener.setAttribute('aria-controls',panel.id);
    opener.setAttribute('aria-haspopup','dialog');
    opener.onclick = () => {
      input.value = '';
      render();
      panel.showModal();
      opener.setAttribute('aria-expanded','true');
    };
  }
  input.oninput = render;
  input.onkeydown = e => {
    if (!e.isComposing && e.key === 'Enter') results.querySelector('button')?.click();
  };
  panel.querySelector('header button').onclick = () => panel.close();
  panel.onclick = e => { if (e.clientX > panel.getBoundingClientRect().right) panel.close(); };
  panel.onclose = () => openers.forEach(b => b.setAttribute('aria-expanded','false'));
  window.addEventListener('hashchange', () => panel.close());
  compactLayout.addEventListener('change', () => panel.close());
})();
