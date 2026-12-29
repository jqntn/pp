const storage = 'https://jqntn-photos.pages.dev';
const justifiedLayout = require('justified-layout');
const grid = document.querySelector('.grid');

const createLink = ({ name, width, height }) => {
  const file = encodeURIComponent(name);
  const link = document.createElement('a');
  link.href = `${storage}/full/${file}.jpg`;
  Object.assign(link.dataset, { pswpWidth: width, pswpHeight: height });
  link.append(Object.assign(new Image(), { loading: 'lazy', alt: 'Photo', src: `${storage}/thumb/${file}.webp` }));
  return link;
};

const showPhotos = photos => {
  const links = photos.map(createLink);
  const arrange = () => {
    const { boxes, containerHeight } = justifiedLayout(photos, {
      containerWidth: grid.clientWidth,
      containerPadding: 0,
      boxSpacing: 16,
      targetRowHeight: innerWidth < 768 ? 130 : 260,
    });
    links.forEach(({ style }, i) => {
      for (const side of ['left', 'top', 'width', 'height']) style[side] = `${boxes[i][side]}px`;
    });
    grid.style.height = `${containerHeight}px`;
  };
  grid.append(...links);
  arrange();
  addEventListener('resize', arrange);
};

const syncUrl = photos => {
  const gridUrl = location.pathname + location.search;
  const hashes = photos.map(({ name }) => `#${encodeURIComponent(name)}`);
  const showUrl = () => {
    const { hash } = location;
    const { pswp } = lightbox;
    const index = hashes.indexOf(hash);
    if (index >= 0 && !history.state) {
      history.replaceState(null, '', gridUrl);
      history.pushState({ depth: 1 }, '', hash);
    }
    if (!pswp) {
      if (index >= 0) lightbox.loadAndOpen(index);
    } else if (index < 0) {
      pswp.close();
    } else if (index !== pswp.currIndex) {
      pswp.goTo(index);
    }
  };
  lightbox.on('change', () => {
    const hash = hashes[lightbox.pswp.currIndex];
    if (hash !== location.hash) history.pushState({ depth: (history.state?.depth ?? 0) + 1 }, '', hash);
  });
  lightbox.on('close', () => {
    if (hashes.includes(location.hash)) history.go(-history.state.depth);
  });
  lightbox.on('openingAnimationEnd', showUrl);
  lightbox.on('destroy', () => setTimeout(showUrl));
  addEventListener('popstate', showUrl);
  showUrl();
};

fetch(`${storage}/photos.json`)
  .then(response => response.json())
  .then(photos => {
    showPhotos(photos);
    syncUrl(photos);
  })
  .catch(error => {
    console.error(error);
    grid.textContent = 'The photos could not be loaded. Please try again later.';
  });

const arrow = '<svg class="pswp__icn" viewBox="0 0 60 60" aria-hidden="true"><path d="M42 30H18M26 22l-8 8 8 8"/></svg>';
const hasArrows = matchMedia('(min-width: 768px) and (pointer: fine)');
const fullZoom = ({ fit }) => Math.max(1 / devicePixelRatio, fit * 2);
const lightbox = new PhotoSwipeLightbox({
  gallery: '.grid',
  children: 'a',
  pswpModule: PhotoSwipe,
  bgOpacity: 1,
  counter: false,
  zoom: false,
  close: false,
  tapAction: 'close',
  secondaryZoomLevel: fullZoom,
  maxZoomLevel: fullZoom,
  wheelToZoom: true,
  showHideAnimationType: 'fade',
  arrowPrevSVG: arrow,
  arrowNextSVG: arrow,
  paddingFn: () => hasArrows.matches ? { top: 64, bottom: 64, left: 80, right: 80 } : { top: 0, bottom: 0, left: 0, right: 0 },
});
lightbox.addFilter('itemData', data => ({ ...data, src: data.msrc, original: data.src }));
lightbox.on('contentResize', ({ content, width, height }) => {
  const thumbnail = content.placeholder?.element;
  if (thumbnail) Object.assign(thumbnail.style, { width: `${width}px`, height: `${height}px`, transform: 'none' });
});
lightbox.on('contentActivate', ({ content }) => {
  const original = new Image();
  original.src = content.data.original;
  original.decode().then(() => { content.element.src = original.src; }, () => {});
  content.original = original;
});
lightbox.on('contentDeactivate', ({ content }) => { content.original.src = ''; });
lightbox.init();
