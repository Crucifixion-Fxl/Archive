// Offsets refer to article text only, so highlighting never changes a stored location.
(() => {
  const add = document.getElementById('add-highlight');
  const remove = document.getElementById('remove-highlight');
  const status = document.getElementById('highlight-status');
  let body, key, parts, text, saved = [], selected = [], picked = null;
  const session = new Map();

  function indexText() {
    parts = [];
    let offset = 0;
    const walker = document.createTreeWalker(body, NodeFilter.SHOW_TEXT);
    for (let node; (node = walker.nextNode());) {
      if (node.parentElement.closest('nav, math, button, script, style, [hidden]')) continue;
      parts.push({ node, start: offset, end: offset + node.length });
      offset += node.length;
    }
    text = parts.map(part => part.node.data).join('');
  }

  function merge(ranges) {
    const merged = [];
    for (const { start, end } of ranges.sort((a, b) => a.start - b.start)) {
      const last = merged[merged.length - 1];
      if (last && start <= last.end) last.end = Math.max(last.end, end);
      else merged.push({ start, end });
    }
    return merged;
  }

  function load() {
    let records = session.get(key);
    if (!records) {
      try {
        records = JSON.parse(localStorage.getItem(key) || '[]');
      } catch {
        return [];
      }
    }
    if (!Array.isArray(records)) return [];
    return merge(records.filter(record => record && Number.isInteger(record.start) &&
      Number.isInteger(record.end) && record.start >= 0 && record.end <= text.length &&
      record.start < record.end && text.slice(record.start, record.end) === record.quote));
  }

  function paint() {
    for (const mark of body.querySelectorAll('mark[data-highlight]')) {
      const parent = mark.parentNode;
      mark.replaceWith(mark.textContent);
      parent.normalize();
    }
    indexText();
    for (const { node, start, end } of parts) {
      const hits = saved.filter(range => range.start < end && range.end > start);
      if (!hits.length || !node.length) continue;
      const fragment = document.createDocumentFragment();
      let cursor = 0;
      for (const range of hits) {
        const from = Math.max(0, range.start - start);
        const to = Math.min(node.length, range.end - start);
        fragment.append(node.data.slice(cursor, from));
        const mark = document.createElement('mark');
        mark.dataset.highlight = range.start;
        mark.textContent = node.data.slice(from, to);
        fragment.append(mark);
        cursor = to;
      }
      fragment.append(node.data.slice(cursor));
      node.replaceWith(fragment);
    }
    indexText();
  }

  function refreshButtons() {
    add.disabled = !selected.length;
    remove.disabled = !picked && !saved.some(range =>
      selected.some(part => part.start < range.end && part.end > range.start));
  }

  function readSelection() {
    const selection = window.getSelection();
    if (!body || !selection.rangeCount || selection.isCollapsed) return [];
    const range = selection.getRangeAt(0);
    if (!body.contains(range.commonAncestorContainer)) return [];
    const segments = [];
    for (const { node, start } of parts) {
      if (!range.intersectsNode(node)) continue;
      const from = range.startContainer === node ? range.startOffset : 0;
      const to = range.endContainer === node ? range.endOffset : node.length;
      if (from >= to) continue;
      const visible = document.createRange();
      visible.selectNodeContents(node);
      if (visible.getClientRects().length) segments.push({ start: start + from, end: start + to });
    }
    return merge(segments).filter(part => text.slice(part.start, part.end).trim());
  }

  function selectionChanged() {
    const ranges = readSelection();
    if (!ranges.length && (document.activeElement === add || document.activeElement === remove)) return;
    selected = ranges;
    if (selected.length) picked = null;
    refreshButtons();
  }

  function update(next, message) {
    saved = merge(next);
    const records = saved.map(({ start, end }) => ({ start, end, quote: text.slice(start, end) }));
    session.set(key, records);
    try {
      if (records.length) localStorage.setItem(key, JSON.stringify(records));
      else localStorage.removeItem(key);
    } catch { message += ' Changes are available for this visit only.'; }
    selected = [];
    picked = null;
    window.getSelection().removeAllRanges();
    paint();
    refreshButtons();
    status.textContent = message;
  }

  function openArticle() {
    const article = document.querySelector('body.reading #panel-writing article[data-detail]:not([hidden])');
    const next = article?.querySelector('[data-article-body]') || null;
    if (next === body) return;
    body = next;
    selected = [];
    picked = null;
    saved = [];
    status.textContent = '';
    if (body) {
      key = 'archive.highlights.v1.' + article.id;
      indexText();
      saved = load();
      paint();
    }
    refreshButtons();
  }

  document.addEventListener('selectionchange', selectionChanged);
  document.addEventListener('click', event => {
    if (!body || selected.length || event.target.closest('#add-highlight, #remove-highlight')) return;
    const mark = event.target.closest('mark[data-highlight]');
    picked = mark && body.contains(mark) ? saved.find(range => String(range.start) === mark.dataset.highlight) : null;
    refreshButtons();
  });
  // Preserve the browser selection when the toolbar is activated with a mouse.
  for (const button of [add, remove]) button.addEventListener('mousedown', event => event.preventDefault());
  add.addEventListener('click', () => {
    if (body && selected.length) update([...saved, ...selected], 'Highlight added.');
  });
  remove.addEventListener('click', () => {
    if (!body) return;
    const cuts = selected.length ? selected : picked ? [picked] : [];
    let remaining = saved;
    for (const cut of cuts) {
      remaining = remaining.flatMap(range => {
        if (range.end <= cut.start || range.start >= cut.end) return [range];
        const keep = [];
        if (range.start < cut.start) keep.push({ start: range.start, end: cut.start });
        if (range.end > cut.end) keep.push({ start: cut.end, end: range.end });
        return keep;
      });
    }
    if (cuts.length) update(remaining, 'Highlight removed.');
  });

  window.addEventListener('articlechange', openArticle);
  window.addEventListener('storage', event => {
    if (event.key === null) session.clear();
    else session.delete(event.key);
    if (body && (event.key === key || event.key === null)) {
      body = null;
      openArticle();
    }
  });
  openArticle();
})();
