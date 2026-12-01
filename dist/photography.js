// The inert figure in each entry is the shared source for its tile and full-size view.
function createPhotoGallery(panel, navigate) {
  const index = panel.querySelector('#photo-index');
  const list = panel.querySelector('#photography-list');
  const pager = panel.querySelector('[data-pagination]');
  const viewer = panel.querySelector('#photo-viewer');
  const stage = panel.querySelector('#photo-stage');
  const back = panel.querySelector('#photo-back');
  const previous = panel.querySelector('[data-photo-step="-1"]');
  const next = panel.querySelector('[data-photo-step="1"]');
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

  const photos = Array.from(list.children, (item, position) => {
    const figure = item.querySelector('template').content.querySelector('figure');
    const title = figure.querySelector('figcaption strong').textContent;
    const link = document.createElement('a');
    link.className = 'photo-tile';
    link.href = photoRoute(Math.floor(position / pageSize) + 1, item.dataset.entryId);
    const thumbnail = document.createElement('img');
    thumbnail.alt = '';
    thumbnail.decoding = 'async';
    const name = document.createElement('strong');
    name.className = 'photo-name';
    name.textContent = title;
    if (figure.dataset.thumbnail) link.append(thumbnail);
    link.append(name);
    const date = figure.querySelector('time');
    if (date) link.append(date.cloneNode(true));
    link.addEventListener('click', event => {
      if (!normalClick(event)) return;
      event.preventDefault();
      navigate(link.hash, false, { photoIndex:indexRoute(page) });
    });
    item.append(link);
    return { item, figure, title, link, thumbnail };
  });
  const pages = Math.max(1, Math.ceil(photos.length / pageSize));
  list.style.setProperty('--photo-columns', Math.min(3, Math.max(2, photos.length)));

  function show(requestedPage, slug) {
    const last = selected;
    selected = photos.findIndex(photo => photo.item.dataset.entryId === slug);
    page = selected >= 0 ? Math.floor(selected / pageSize) + 1 :
      Math.min(pages, Math.max(1, Number.isSafeInteger(requestedPage) ? requestedPage : 1));
    const viewing = selected >= 0;
    index.hidden = viewing;
    viewer.hidden = !viewing;

    if (viewing) {
      const photo = photos[selected];
      if (last !== selected || !stage.firstElementChild) {
        stage.replaceChildren(photo.figure.cloneNode(true));
      }
      back.href = indexRoute(page);
      previous.disabled = selected === 0;
      next.disabled = selected === photos.length - 1;
      viewer.querySelector('.photo-position').textContent = (selected + 1) + ' / ' + photos.length;
      if (!viewer.contains(document.activeElement) || document.activeElement.disabled) {
        viewer.focus({ preventScroll:true });
      }
      return;
    }

    stage.replaceChildren();
    photos.forEach(({ item, thumbnail, figure }, position) => {
      item.hidden = Math.floor(position / pageSize) + 1 !== page;
      if (!item.hidden && figure.dataset.thumbnail && !thumbnail.hasAttribute('src')) {
        thumbnail.src = figure.dataset.thumbnail;
      }
    });
    pager.hidden = pages <= 1;
    pager.querySelector('[data-page-step="-1"]').disabled = page === 1;
    pager.querySelector('[data-page-step="1"]').disabled = page === pages;
    pager.querySelector('.page-status').textContent = 'Page ' + page + ' of ' + pages;
    if (last >= 0 && !photos[last].item.hidden) photos[last].link.focus({ preventScroll:true });
  }

  function step(direction) {
    const target = photos[selected + direction];
    if (target) navigate(target.link.hash, true, history.state);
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
  back.addEventListener('click', event => {
    if (!normalClick(event)) return;
    event.preventDefault();
    returnToIndex();
  });
  previous.addEventListener('click', () => step(-1));
  next.addEventListener('click', () => step(1));
  viewer.addEventListener('keydown', event => {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    if (!['Escape', 'ArrowLeft', 'ArrowRight'].includes(event.key)) return;
    event.preventDefault();
    if (event.key === 'Escape') returnToIndex();
    else step(event.key === 'ArrowLeft' ? -1 : 1);
  });

  return {
    show,
    get page() { return page; },
    get route() { return selected >= 0 ? photos[selected].link.hash : indexRoute(page); },
    get title() { return photos[selected]?.title; }
  };
}
