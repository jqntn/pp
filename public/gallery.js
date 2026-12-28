const justifiedLayout = require('justified-layout');
const grid = document.querySelector('.grid');
const photos = [...grid.children];
const ratios = photos.map(({ dataset }) => dataset.pswpWidth / dataset.pswpHeight);
const arrange = () => {
  const { boxes, containerHeight } = justifiedLayout(ratios, {
    containerWidth: grid.clientWidth,
    containerPadding: 0,
    boxSpacing: 16,
    targetRowHeight: innerWidth < 768 ? 130 : 260,
  });
  photos.forEach(({ style }, i) => {
    style.position = 'absolute';
    for (const side of ['left', 'top', 'width', 'height']) style[side] = `${boxes[i][side]}px`;
  });
  grid.style.height = `${containerHeight}px`;
};
arrange();
addEventListener('resize', arrange);

const arrow = '<svg class="pswp__icn" viewBox="0 0 60 60" aria-hidden="true"><path d="M42 30H18M26 22l-8 8 8 8"/></svg>';
const lightbox = new PhotoSwipeLightbox({
  gallery: '.grid',
  children: 'a',
  pswpModule: PhotoSwipe,
  bgOpacity: 1,
  counter: false,
  zoom: false,
  close: false,
  tapAction: 'close',
  secondaryZoomLevel: 1,
  wheelToZoom: true,
  showHideAnimationType: 'fade',
  arrowPrevSVG: arrow,
  arrowNextSVG: arrow,
  paddingFn: viewport => viewport.x < 768 ? { top: 0, bottom: 0, left: 0, right: 0 } : { top: 64, bottom: 64, left: 80, right: 80 },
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
