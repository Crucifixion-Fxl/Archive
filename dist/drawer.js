(() => {
  const icons = {
    search: '<circle cx="10.5" cy="10.5" r="7.5"/><path d="m16 16 5 5"/>',
    clear: '<path d="m6 6 12 12M18 6 6 18"/>',
    panel: '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M10 3v18"/>',
    folder: '<path d="M3 7V5a2 2 0 0 1 2-2h5l3 3h6a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7ZM3 9h18"/>',
    note: '<path d="M5 3a1 1 0 0 1 1-1h8l5 5v14a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1ZM13 2v6h6M9 12h6M9 16h6"/>'
  };
  function icon(name) {
    return `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">${icons[name]}</svg>`;
  }
  menuToggle.setAttribute('aria-label', 'Menu');
  menuToggle.innerHTML = icon('panel');
  const panel = document.createElement('dialog');
  panel.id = 'directory';
  panel.setAttribute('aria-label', 'Menu');
  panel.innerHTML = `
    <header><strong>Menu</strong><button aria-label="关闭" autofocus>${icon('panel')}</button></header>
    <div class="chapter-search" hidden>
      ${icon('search')}
      <input type="search" placeholder="搜索章节" aria-label="搜索章节" enterkeyhint="search" autocomplete="off" spellcheck="false">
      <output aria-live="polite"></output>
      <button type="button" aria-label="清空搜索" hidden>${icon('clear')}</button>
    </div>
    <div class="results"></div>`;
  document.body.append(panel);
  const input = panel.querySelector('input');
  const search = panel.querySelector('.chapter-search');
  const clear = search.querySelector('button');
  const count = search.querySelector('output');
  const results = panel.querySelector('.results');
  const trigger = document.createElement('button');
  trigger.className = 'outline-toggle';
  trigger.innerHTML = icon('panel') + '目录';
  document.querySelector('.reading-tools').prepend(trigger);
  const openers = [menuToggle, trigger];

  function render() {
    results.replaceChildren();
    const query = input.value.trim().toLowerCase();
    const reading = document.body.classList.contains('reading');
    const title = reading ? '本篇目录' : document.querySelector('.site-heading h1').textContent;
    panel.querySelector('strong').textContent = title;
    panel.setAttribute('aria-label', title);
    panel.classList.toggle('outline', reading);
    search.hidden = !reading;
    clear.hidden = !input.value;
    count.textContent = '';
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
        if (query) {
          const literal = query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
          const parts = h.textContent.split(new RegExp('(' + literal + ')', 'gi'));
          button.replaceChildren(...parts.map((part, index) => {
            if (index % 2 === 0) return part;
            const mark = document.createElement('mark');
            mark.textContent = part;
            return mark;
          }));
        } else {
          button.style.paddingLeft = 10 + Math.max(0, +h.tagName[1]-4)*14 + 'px';
        }
      }
      if (query) count.textContent = results.children.length + ' 项';
      if (!results.children.length) {
        const empty = document.createElement('p');
        empty.textContent = '没有匹配的章节';
        results.append(empty);
      }
    } else {
      for (const tab of tabs) {
        const button = add(tab.textContent, () => tab.click());
        const note = ['projects', 'contact'].includes(tab.dataset.section);
        button.insertAdjacentHTML('afterbegin', icon(note ? 'note' : 'folder'));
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
  clear.onclick = () => {
    input.value = '';
    render();
    input.focus();
  };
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
