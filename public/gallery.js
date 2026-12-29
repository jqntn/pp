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

fetch(`${storage}/photos.json`)
  .then(response => response.json())
  .then(showPhotos)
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
