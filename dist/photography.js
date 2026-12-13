// Each template holds one album. Its first figure supplies the cover.
function createPhotoGallery(panel, navigate) {
  const index = panel.querySelector('#photo-index');
  const list = panel.querySelector('#photography-list');
  const pager = panel.querySelector('[data-pagination]');
  const viewer = panel.querySelector('#photo-viewer');
  const stage = panel.querySelector('#photo-stage');
  const back = panel.querySelector('#photo-back');
  const zoom = createPhotoZoom(stage);
  const pageSize = Math.max(1, Number(list.dataset.pageSize) || 5);
  let page = 1;
  let selected = -1;

  function indexRoute(number) {
    return '#photography' + (number > 1 ? '?page=' + number : '');
  }

  function photoRoute(number, slug) {
    return indexRoute(number) + (number > 1 ? '&' : '?') + 'item=' + encodeURIComponent(slug);
  }

  function normalClick(event) {
    return event.button === 0 && !event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey;
  }

  const albums = Array.from(list.children, (item, position) => {
    const content = item.querySelector('template').content;
    const figure = content.querySelector('figure');
    const coverTitle = figure.querySelector('figcaption strong').textContent;
    const title = item.dataset.albumTitle || coverTitle;
    const link = document.createElement('a');
    link.className = 'photo-tile';
    link.href = photoRoute(Math.floor(position / pageSize) + 1, item.dataset.entryId);
    const thumbnail = document.createElement('img');
    thumbnail.alt = '';
    thumbnail.decoding = 'async';
    const name = document.createElement('strong');
    name.className = 'photo-name';
    name.textContent = coverTitle;
    if (figure.dataset.thumbnail) link.append(thumbnail);
    link.append(name);
    const count = content.querySelectorAll('figure').length;
    const meta = document.createElement('span');
    meta.className = 'album-count';
    meta.textContent = count + (count === 1 ? ' photo' : ' photos');
    link.append(meta);
    link.addEventListener('click', event => {
      if (!normalClick(event)) return;
      event.preventDefault();
      navigate(link.hash, false, { photoIndex:indexRoute(page) });
    });
    item.append(link);
    return { item, content, figure, title, link, thumbnail };
  });
  const pages = Math.max(1, Math.ceil(albums.length / pageSize));
  list.style.setProperty('--photo-columns', Math.min(3, Math.max(2, albums.length)));

  function show(requestedPage, slug) {
    const last = selected;
    selected = albums.findIndex(photo => photo.item.dataset.entryId === slug);
    page = selected >= 0 ? Math.floor(selected / pageSize) + 1 :
      Math.min(pages, Math.max(1, Number.isSafeInteger(requestedPage) ? requestedPage : 1));
    const viewing = selected >= 0;
    index.hidden = viewing;
    viewer.hidden = !viewing;

    if (viewing) {
      back.href = indexRoute(page);
      const album = albums[selected];
      viewer.setAttribute('aria-label', album.title);
      viewer.querySelector('.album-title').textContent = album.title;
      if (last !== selected || !stage.firstElementChild) {
        const feed = album.content.cloneNode(true);
        feed.querySelector('figcaption strong').remove();
        feed.querySelectorAll('img').forEach((image, i) => {
          image.loading = i > 1 ? 'lazy' : 'eager';
          image.decoding = 'async';
          const open = document.createElement('button');
          open.className = 'photo-open';
          open.type = 'button';
          open.setAttribute('aria-haspopup', 'dialog');
          open.setAttribute('aria-label', 'Enlarge ' + image.alt);
          image.replaceWith(open);
          open.append(image);
          open.addEventListener('click', () => zoom(image));
        });
        stage.replaceChildren(feed);
        stage.scrollTop = 0;
      }
      if (!viewer.contains(document.activeElement) || document.activeElement.disabled) {
        stage.focus({ preventScroll:true });
      }
      return;
    }

    stage.replaceChildren();
    albums.forEach(({ item, thumbnail, figure }, position) => {
      item.hidden = Math.floor(position / pageSize) + 1 !== page;
      if (!item.hidden && figure.dataset.thumbnail && !thumbnail.hasAttribute('src')) {
        thumbnail.src = figure.dataset.thumbnail;
      }
    });
    pager.hidden = pages <= 1;
    pager.querySelector('[data-page-step="-1"]').disabled = page === 1;
    pager.querySelector('[data-page-step="1"]').disabled = page === pages;
    pager.querySelector('.page-status').textContent = 'Page ' + page + ' of ' + pages;
    if (last >= 0 && !albums[last].item.hidden) albums[last].link.focus({ preventScroll:true });
  }

  function returnToIndex() {
    if (history.state?.photoIndex === back.hash) history.back();
    else navigate(back.hash, true, null);
  }

  pager.addEventListener('click', event => {
    const button = event.target.closest('button[data-page-step]');
    if (!button || button.disabled) return;
    navigate(indexRoute(page + Number(button.dataset.pageStep)), false, null);
    if (button.disabled) pager.querySelector('button:enabled')?.focus({ preventScroll:true });
  });
  for (const link of [back, document.getElementById('photo-parent')]) link.addEventListener('click', event => {
    if (!normalClick(event)) return;
    event.preventDefault();
    returnToIndex();
  });
  viewer.addEventListener('keydown', event => {
    if (event.key === 'Escape') returnToIndex();
  });

  return {
    show,
    get page() { return page; },
    get route() { return selected >= 0 ? albums[selected].link.hash : indexRoute(page); },
    get title() { return albums[selected]?.title; }
  };
}

// Keep zoom and pan inside the dialog, independent of the album scroll position.
function createPhotoZoom(stage) {
  const dialog = document.getElementById('photo-zoom');
  const canvas = dialog.querySelector('.zoom-canvas');
  const photo = canvas.querySelector('img');
  const toggle = dialog.querySelector('.zoom-toggle');
  let scale = 1;
  let pinch;

  function resize(next, x = canvas.clientWidth / 2, y = canvas.clientHeight / 2) {
    const rect = photo.getBoundingClientRect();
    const u = (x - rect.left) / rect.width;
    const v = (y - rect.top) / rect.height;
    scale = Math.min(5, Math.max(1, next));
    const width = Number(photo.getAttribute('width'));
    const height = Number(photo.getAttribute('height'));
    const fit = Math.min(canvas.clientWidth / width, canvas.clientHeight / height);
    photo.style.width = width * fit * scale + 'px';
    photo.style.height = height * fit * scale + 'px';
    if (scale === 1) canvas.scrollTo(0, 0);
    else canvas.scrollTo(u * photo.offsetWidth - x, v * photo.offsetHeight - y);
    canvas.classList.toggle('is-large', scale > 1);
    toggle.textContent = scale > 1 ? '1×' : '2×';
    toggle.setAttribute('aria-label', scale > 1 ? 'Fit photograph' : 'Zoom in');
  }

  const distance = (a, b) => Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
  canvas.addEventListener('touchstart', event => {
    if (event.touches.length === 2) pinch = scale / distance(...event.touches);
  });
  canvas.addEventListener('touchmove', event => {
    if (!pinch || event.touches.length !== 2) return;
    event.preventDefault();
    const [a, b] = event.touches;
    resize(pinch * distance(a, b), (a.clientX + b.clientX) / 2, (a.clientY + b.clientY) / 2);
  }, { passive:false });
  canvas.addEventListener('touchend', () => { pinch = null; });
  toggle.onclick = () => resize(scale > 1 ? 1 : 2);
  photo.onclick = event => resize(scale > 1 ? 1 : 2, event.clientX, event.clientY);
  function dismiss() {
    if (history.state?.photoZoom) history.back();
    else dialog.close();
  }
  dialog.oncancel = event => { event.preventDefault(); dismiss(); };
  dialog.querySelector('.zoom-close').onclick = dismiss;
  canvas.onclick = event => { if (event.target === canvas) dismiss(); };
  window.addEventListener('resize', () => { if (dialog.open) resize(1); });
  window.addEventListener('popstate', () => {
    const index = history.state?.photoZoom;
    if (index) {
      const image = stage.querySelectorAll('img')[index - 1];
      if (image) openPhoto(image);
    } else if (dialog.open) dialog.close();
  });
  dialog.onclose = () => {
    if (!dialog.open) photo.removeAttribute('src');
  };
  function openPhoto(image) {
    photo.src = image.currentSrc || image.src;
    photo.alt = image.alt;
    photo.width = image.naturalWidth || Number(image.getAttribute('width'));
    photo.height = image.naturalHeight || Number(image.getAttribute('height'));
    dialog.showModal();
    resize(1);
  }
  return image => {
    const index = Array.from(stage.querySelectorAll('img')).indexOf(image) + 1;
    history.pushState({ ...history.state, photoZoom:index }, '');
    openPhoto(image);
  };
}
