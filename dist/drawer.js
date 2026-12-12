(() => {
  const panel = document.createElement('dialog');
  panel.id = 'directory';
  panel.setAttribute('aria-label', 'Menu');
  panel.innerHTML = `
    <header><strong>Menu</strong><button aria-label="关闭">×</button></header>
    <input type="search" placeholder="搜索栏目、文章或章节" aria-label="搜索栏目、文章或章节">
    <div class="results"></div>`;
  document.body.append(panel);
  const input = panel.querySelector('input');
  const results = panel.querySelector('.results');
  const trigger = document.createElement('button');
  trigger.className = 'outline-toggle';
  trigger.textContent = '☰ 目录';
  document.querySelector('.reading-tools').prepend(trigger);
  const openers = [menuToggle, trigger];
  menuToggle.textContent = '☰ Menu';
  function render() {
    results.replaceChildren();
    const query = input.value.trim().toLowerCase();
    function group(name, rows) {
      const matches = rows.filter(([title]) => title.toLowerCase().includes(query));
      if (!matches.length) return;
      const label = document.createElement('small');
      label.textContent = name;
      results.append(label);
      for (const [title, action, level] of matches) {
        const button = document.createElement('button');
        button.textContent = title;
        if (level) button.style.paddingLeft = 10 + level * 14 + 'px';
        button.onclick = () => { panel.close(); action(); };
        results.append(button);
      }
    }
    if (document.body.classList.contains('reading')) {
      const article = document.querySelector('#panel-writing article:not([hidden])');
      group('本篇目录', Array.from(article.querySelectorAll('h3[id],h4[id],h5[id],h6[id]'),
        h => [h.textContent, () => jumpToArticleHeading(h, true), Math.max(0,+h.tagName[1]-4)]));
    }
    group('主页', tabs.map(tab => [tab.textContent, () => tab.click()]));
    group('分类', Array.from(folders, ([id, folder]) => [folder.name, () => location.hash = 'writing?folder=' + id]));
    group('文章', writingItems.map(item => [item.querySelector('.entry-title').textContent,
      () => location.hash = 'writing?item=' + item.dataset.entryId]));
    group('工具', [['Writing Studio', () => location.href = 'studio/'],
      ['Theme · 切换主题', () => document.querySelector('[data-toggle-appearance]').click()],
      ['Open notebook', () => location.href = 'quiet/']]);
    if (!results.children.length) results.textContent = '没有匹配结果';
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
