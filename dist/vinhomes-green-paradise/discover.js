const galleryDialog = document.querySelector('.discover-dialog');
const galleryImage = galleryDialog.querySelector('img');
const dialogControls = galleryDialog.querySelector('.photo-controls');
let activePhotos;
document.addEventListener('click', (event) => {
    const link = event.target.closest('.discover-image');
    if (!link) return;
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    galleryImage.src = link.href;
    galleryImage.alt = link.querySelector('img')?.alt || link.dataset.imageTitle || '';
    activePhotos = link.closest('.photo-gallery');
    if (dialogControls) dialogControls.hidden = !activePhotos || activePhotos.dataset.count === '1';
    if (activePhotos) syncDialog(activePhotos);
    galleryDialog.showModal();
});
function syncDialog(photos) {
  const image = photos.querySelector('img');
  galleryImage.src = image.src;
  galleryImage.alt = image.alt;
  dialogControls.querySelector('output').textContent = photos.querySelector('output').textContent;
}
function movePhoto(photos, direction) {
  const count = Number(photos.dataset.count);
  showPhoto(photos, (Number(photos.dataset.index) + direction + count) % count);
}
function showPhoto(photos, index) {
  const sources = photos.dataset.photos.split(' ');
  photos.dataset.index = index;
  const image = photos.querySelector('img');
  image.src = sources[index];
  if (photos.dataset.photoTitles) image.alt = JSON.parse(photos.dataset.photoTitles)[index];
  photos.querySelector('.discover-image').href = sources[index];
  photos.querySelector('output').textContent = `${index + 1} / ${sources.length}`;
  if (galleryDialog.open && photos === activePhotos) syncDialog(photos);
}
document.addEventListener('click', (event) => {
  const button = event.target.closest('[data-photo-step]');
  if (!button) return;
  const photos = button.closest('.photo-gallery') || activePhotos;
  if (photos) movePhoto(photos, Number(button.dataset.photoStep));
});
galleryDialog.addEventListener('keydown', (event) => {
  if (!activePhotos || activePhotos.dataset.count === '1') return;
  if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
  event.preventDefault();
  movePhoto(activePhotos, event.key === 'ArrowLeft' ? -1 : 1);
});
galleryDialog.addEventListener('click', (event) => {
  if (event.target === galleryDialog) galleryDialog.close();
});

const filters = document.querySelector('.discover-filters');
const filterButtons = Array.from(filters.querySelectorAll('button'));
const amenities = document.querySelectorAll('.discover-amenity');
filters.hidden = false;
filters.addEventListener('click', (event) => {
  const selected = event.target.closest('button[data-category]');
  if (!selected) return;
  for (const button of filterButtons) button.setAttribute('aria-pressed', String(button === selected));
  for (const amenity of amenities) {
    amenity.hidden = selected !== filterButtons[0] && amenity.dataset.group !== selected.dataset.category;
  }
});

if ('IntersectionObserver' in window) {
  const reveal = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      entry.target.classList.add('discover-enter');
      reveal.unobserve(entry.target);
    }
  }, { threshold: .12 });
  for (const element of document.querySelectorAll('[data-reveal]')) reveal.observe(element);
}

document.querySelectorAll('.project-media').forEach((figure) => {
  const play = figure.querySelector('.project-media-play');
  const template = figure.querySelector('template');
  play.hidden = false;
  play.addEventListener('click', () => {
    const content = template.content.cloneNode(true);
    const frame = content.querySelector('iframe');
    play.replaceWith(content);
    frame.focus({ preventScroll: true });
  }, { once: true });
});
