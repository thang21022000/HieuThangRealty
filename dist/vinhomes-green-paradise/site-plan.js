const plan = document.querySelector('#mat-bang');
const canvas = plan.querySelector('.plan-canvas');
const preview = plan.querySelector('.plan-preview');
const context = canvas.getContext('2d');
const searchForm = plan.querySelector('.plan-search');
const searchInput = plan.querySelector('#plan-query');
const searchStatus = plan.querySelector('.plan-search-status');
const results = plan.querySelector('.plan-matches');
const lotDialog = plan.querySelector('.plan-details');
const lotTitle = plan.querySelector('#plan-lot-title');
const modelList = plan.querySelector('#plan-model');
const modelSection = plan.querySelector('.plan-models');
const layoutPreview = plan.querySelector('.plan-layout-preview img');
const styleButton = plan.querySelector('.plan-style-button');
const imageDialog = plan.querySelector('.plan-image-dialog');
const quoteForm = plan.querySelector('.plan-quote-form');
const quoteFeedback = plan.querySelector('.plan-quote-feedback');
const manualQuote = plan.querySelector('.plan-quote-manual');
const assetRoot = '../assets/green-paradise-map/';
const types = ['Nhà liền kề', 'Biệt thự song lập', 'Biệt thự đơn lập'];
const zoneNames = { tien: 'Vịnh Tiên', ngoc: 'Vịnh Ngọc' };
const styleCodes = { tien: ['CH01', 'CH06', 'CH08'], ngoc: ['CH25', 'CH26', 'CH28', 'CH34', 'CH42'] };
const numberFormat = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 2 });
const keyFor = (value) => value.toUpperCase().replace(/[^A-Z0-9]/g, '');

let data;
let lots = [];
let selectedLot;
let models = [];
let activeRegion = 'all';
let frame = 0;
let width = 0;
let height = 0;
let pixelRatio = 1;
let zoom = 1;
let minZoom = 1;
let offsetX = 0;
let offsetY = 0;
const tiles = new Map();
const pointers = new Map();
let tap;

function drawSoon() {
  if (!frame) frame = requestAnimationFrame(draw);
}

function clampOffsets() {
  const [left, top, right, bottom] = [0, 0, data.width, data.height];
  const marginX = Math.min(width * .38, (right - left) * zoom / 2);
  const marginY = Math.min(height * .38, (bottom - top) * zoom / 2);
  offsetX = Math.max(marginX - right * zoom, Math.min(width - marginX - left * zoom, offsetX));
  offsetY = Math.max(marginY - bottom * zoom, Math.min(height - marginY - top * zoom, offsetY));
}

function drawTiles(layer, prefix) {
  const { x = 0, y = 0, scale, tile } = layer;
  const tileSpan = tile / scale;
  const firstColumn = Math.max(0, Math.floor((-offsetX / zoom - x) / tileSpan));
  const firstRow = Math.max(0, Math.floor((-offsetY / zoom - y) / tileSpan));
  const lastColumn = Math.min(Math.ceil(layer.width / tileSpan - 1e-8) - 1, Math.floor(((width - offsetX) / zoom - x) / tileSpan));
  const lastRow = Math.min(Math.ceil(layer.height / tileSpan - 1e-8) - 1, Math.floor(((height - offsetY) / zoom - y) / tileSpan));
  for (let row = firstRow; row <= lastRow; row++) {
    for (let col = firstColumn; col <= lastColumn; col++) {
      const key = `${prefix}-${col}-${row}`;
      if (layer.available && !layer.available.has(`${col}-${row}`)) continue;
      let tile = tiles.get(key);
      if (tile) {
        tiles.delete(key);
        tiles.set(key, tile);
      } else {
        tile = new Image();
        tile.onload = drawSoon;
        tile.src = `${assetRoot}${key}.webp`;
        tiles.set(key, tile);
        if (tiles.size > 42) tiles.delete(tiles.keys().next().value);
      }
      if (tile.naturalWidth) context.drawImage(tile, x + col * tileSpan, y + row * tileSpan, tile.width / scale, tile.height / scale);
    }
  }
}

function draw() {
  frame = 0;
  if (!width || !height || !preview.naturalWidth) return;
  context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
  context.clearRect(0, 0, width, height);
  context.save();
  context.imageSmoothingQuality = 'high';
  context.translate(offsetX, offsetY);
  context.scale(zoom, zoom);
  context.drawImage(preview, 0, 0, data.width, data.height);
  if (zoom >= 1) drawTiles(data, 'tile');
  if (data.totalDetail && zoom >= 4) drawTiles(data.totalDetail, 'total-detail');
  context.restore();

  if (zoom >= 2.6 && zoom < 10) {
    context.fillStyle = '#172c2780';
    context.beginPath();
    for (const { x, y } of lots) {
      if (x === null) continue;
      const px = x * zoom + offsetX;
      const py = y * zoom + offsetY;
      if (px < 0 || px > width || py < 0 || py > height) continue;
      context.moveTo(px + 1.35, py);
      context.arc(px, py, 1.35, 0, Math.PI * 2);
    }
    context.fill();
  }

  if (selectedLot?.x != null) {
    const point = selectedLot;
    const x = point.x * zoom + offsetX;
    const y = point.y * zoom + offsetY;
    context.beginPath();
    context.arc(x, y, 8, 0, Math.PI * 2);
    context.lineWidth = 4;
    context.strokeStyle = '#fff';
    context.stroke();
    context.lineWidth = 2;
    context.strokeStyle = '#136345';
    context.stroke();
    context.font = '700 13px sans-serif';
    context.textBaseline = 'middle';
    const label = [selectedLot.code, selectedLot.area == null ? '' : `${numberFormat.format(selectedLot.area)} m²`].filter(Boolean).join(' · ');
    const labelWidth = context.measureText(label).width + 14;
    const left = x - labelWidth / 2;
    context.fillStyle = '#173d30';
    context.fillRect(left, y - 35, labelWidth, 21);
    context.fillStyle = '#fff';
    context.fillText(label, left + 7, y - 24.5);
  }
}

function fitRegion() {
  const [left, top, right, bottom] = [0, 0, data.width, data.height];
  zoom = Math.max(minZoom, Math.min((width - 16) / (right - left), (height - 16) / (bottom - top)));
  offsetX = width / 2 - ((left + right) / 2) * zoom;
  offsetY = height / 2 - ((top + bottom) / 2) * zoom;
  activeRegion = 'all';
  drawSoon();
}

function resize() {
  const oldWidth = width;
  const oldHeight = height;
  ({ width, height } = canvas.getBoundingClientRect());
  if (!width || !height) return;
  pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.round(width * pixelRatio);
  canvas.height = Math.round(height * pixelRatio);
  minZoom = Math.min((width - 16) / data.width, (height - 16) / data.height);
  if (oldWidth && activeRegion == null) {
    offsetX += (width - oldWidth) / 2;
    offsetY += (height - oldHeight) / 2;
    clampOffsets();
    drawSoon();
  } else {
    fitRegion();
  }
}

function zoomAt(multiplier, x, y) {
  const nextZoom = Math.max(minZoom, Math.min(32, zoom * multiplier));
  offsetX = x - ((x - offsetX) / zoom) * nextZoom;
  offsetY = y - ((y - offsetY) / zoom) * nextZoom;
  zoom = nextZoom;
  activeRegion = null;
  clampOffsets();
  drawSoon();
}

function focusLot(lot, fromMap) {
  if (lot.x === null) return;
  if (!fromMap) {
    zoom = data.totalDetail ? 24 : 10;
  }
  const point = lot;
  offsetX = width / 2 - point.x * zoom;
  offsetY = height / 2 - point.y * zoom;
  activeRegion = null;
  clampOffsets();
  drawSoon();
}

function updateModel() {
  const model = models[Number(modelList.value)];
  layoutPreview.src = assetRoot + model.layout;
  layoutPreview.alt = `Layout mẫu nhà ${model.code}`;
  const style = model.code.split('.')[0];
  styleButton.hidden = !styleCodes[model.zone].includes(style);
  styleButton.dataset.style = `${model.zone}-${style.toLowerCase()}-style.webp`;
  plan.querySelector('.plan-model-note').textContent = model.sampleLot === selectedLot.code
    ? `Salekit ghi mã ${selectedLot.code} trên bản vẽ mẫu này.`
    : `Mẫu tham khảo tại ${zoneNames[model.zone]}. Mã mẫu của căn ${selectedLot.code} cần đối chiếu thêm.`;
}

function chooseLot(lot, moveToDetail = true, fromMap = false) {
  selectedLot = lot;
  results.hidden = true;
  searchStatus.textContent = '';
  searchInput.value = lot.code;
  lotTitle.textContent = lot.code;
  const area = lot.area == null ? '' : `Diện tích đất ${numberFormat.format(lot.area)} m²`;
  plan.querySelector('.plan-lot-summary').textContent = [area, types[lot.kind]].filter(Boolean).join(' · ');
  plan.querySelector('.plan-lot-note').textContent = lot.x === null
    ? 'Có trong salekit. Vị trí trên tổng mặt bằng cần đối chiếu thêm.' : 'Thông số theo tổng mặt bằng 06/2026.';
  const direct = data.catalog.filter((model) => model.sampleLot === lot.code);
  const zone = lot.code.startsWith('VT') || (lot.code.startsWith('TL') && lot.x < 1150) ? 'tien'
    : lot.code.startsWith('VN') || lot.code.startsWith('AS') ? 'ngoc' : null;
  models = direct.length ? direct : data.catalog.filter((model) =>
    (!zone || model.zone === zone) && (lot.kind == null || model.kind === lot.kind));
  modelSection.hidden = !models.length;
  if (models.length) {
    modelList.replaceChildren(...models.map((model, index) =>
      new Option(`${model.code} · ${zoneNames[model.zone]}`, String(index))));
    updateModel();
  }
  manualQuote.hidden = true;
  quoteFeedback.textContent = 'Tiếp tục đến form nhận báo giá để kiểm tra và bổ sung thông tin.';
  const url = new URL(location.href);
  url.searchParams.set('can', lot.code);
  history.replaceState(null, '', url);
  focusLot(lot, fromMap);
  drawSoon();
  if (moveToDetail) {
    if (!lotDialog.open) lotDialog.showModal();
    lotDialog.scrollTop = 0;
    lotTitle.focus({ preventScroll: true });
  }
}

function findLot(query, moveToDetail) {
  const key = keyFor(query);
  results.replaceChildren();
  results.hidden = true;
  if (!key) {
    searchStatus.textContent = 'Nhập mã căn để tìm.';
    return;
  }
  const exact = lots.filter((lot) => lot.key === key);
  const matches = exact.length ? exact : lots.filter((lot) => lot.key.startsWith(key));
  if (exact.length === 1) {
    chooseLot(exact[0], moveToDetail);
    return;
  }
  if (!matches.length) {
    searchStatus.textContent = 'Chưa tìm thấy mã này trong tài liệu. Anh chị có thể kiểm tra lại mã hoặc hỏi Thắng.';
    return;
  }
  searchStatus.textContent = exact.length > 1 ? 'Mã này xuất hiện ở nhiều vị trí trên bản vẽ.'
    : matches.length > 8 ? 'Nhập thêm ký tự để thu hẹp kết quả.' : 'Chọn mã căn trong kết quả.';
  for (const [index, lot] of matches.slice(0, 8).entries()) {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = exact.length > 1 ? `${lot.code} · Vị trí ${index + 1}` : lot.code;
    button.addEventListener('click', () => chooseLot(lot));
    results.append(button);
  }
  results.hidden = false;
}

function tapMap(x, y) {
  if (zoom >= 2.6) {
    let closest;
    let distance = 11;
    for (const lot of lots) {
      if (lot.x === null) continue;
      const next = Math.hypot(lot.x * zoom + offsetX - x, lot.y * zoom + offsetY - y);
      if (next >= distance) continue;
      closest = lot;
      distance = next;
    }
    if (closest) {
      chooseLot(closest, true, true);
      return;
    }
  }
  zoomAt(1.85, x, y);
}

function relativePoint(event) {
  const rect = canvas.getBoundingClientRect();
  return { x: event.clientX - rect.left, y: event.clientY - rect.top };
}

canvas.addEventListener('pointerdown', (event) => {
  if (event.button !== 0) return;
  const point = relativePoint(event);
  pointers.set(event.pointerId, point);
  canvas.setPointerCapture(event.pointerId);
  tap = pointers.size === 1 ? point : null;
});

canvas.addEventListener('pointermove', (event) => {
  const previous = pointers.get(event.pointerId);
  if (!previous) return;
  const next = relativePoint(event);
  pointers.set(event.pointerId, next);
  const other = Array.from(pointers.entries()).find(([id]) => id !== event.pointerId)?.[1];
  if (other) {
    const before = Math.hypot(previous.x - other.x, previous.y - other.y);
    const after = Math.hypot(next.x - other.x, next.y - other.y);
    if (before > 0 && after > 0) zoomAt(after / before, (next.x + other.x) / 2, (next.y + other.y) / 2);
    return;
  }
  if (tap && Math.hypot(next.x - tap.x, next.y - tap.y) < 5) return;
  offsetX += next.x - (tap?.x ?? previous.x);
  offsetY += next.y - (tap?.y ?? previous.y);
  tap = null;
  activeRegion = null;
  clampOffsets();
  drawSoon();
});

canvas.addEventListener('pointerup', (event) => {
  if (!pointers.delete(event.pointerId)) return;
  if (tap && pointers.size === 0) tapMap(tap.x, tap.y);
  tap = null;
});
canvas.addEventListener('pointercancel', (event) => { pointers.delete(event.pointerId); tap = null; });
canvas.addEventListener('lostpointercapture', (event) => { pointers.delete(event.pointerId); tap = null; });
canvas.addEventListener('wheel', (event) => {
  if (document.activeElement !== canvas && !event.ctrlKey) return;
  event.preventDefault();
  const { x, y } = relativePoint(event);
  zoomAt(event.deltaY < 0 ? 1.22 : 1 / 1.22, x, y);
}, { passive: false });
canvas.addEventListener('keydown', (event) => {
  const deltas = { ArrowLeft: [42, 0], ArrowRight: [-42, 0], ArrowUp: [0, 42], ArrowDown: [0, -42] };
  if (['+', '=', '-'].includes(event.key)) {
    event.preventDefault();
    zoomAt(event.key === '-' ? 1 / 1.5 : 1.5, width / 2, height / 2);
  } else if (Object.hasOwn(deltas, event.key)) {
    event.preventDefault();
    offsetX += deltas[event.key][0];
    offsetY += deltas[event.key][1];
    activeRegion = null;
    clampOffsets();
    drawSoon();
  }
});

function showImage(title, file) {
  imageDialog.querySelector('h3').textContent = title;
  const image = imageDialog.querySelector('img');
  image.alt = title;
  image.src = assetRoot + file;
  imageDialog.showModal();
  imageDialog.scrollTop = 0;
}

function quoteText() {
  const name = plan.querySelector('#plan-quote-name').value.trim();
  const phone = plan.querySelector('#plan-quote-phone').value.trim();
  const note = plan.querySelector('#plan-quote-note').value.trim();
  return [`Chào anh Thắng, tôi muốn nhận báo giá căn ${selectedLot.code} tại Vinhomes Green Paradise.`,
    `Họ tên: ${name}`, `Số điện thoại: ${phone}`, note].filter(Boolean).join('\n');
}

const destinationQuote = document.querySelector('#bao-gia .price-form');
let returningToQuote = false;
quoteForm.addEventListener('submit', (event) => {
  event.preventDefault();
  if (!selectedLot) return;
  const fields = destinationQuote.elements;
  fields.name.value = plan.querySelector('#plan-quote-name').value.trim();
  fields.phone.value = plan.querySelector('#plan-quote-phone').value.trim();
  const international = fields.phone.value.startsWith('+') ? fields.phone.value.replace(/\D/g, '') : '';
  const country = [...fields.country.options]
    .filter(option => international.startsWith(option.value))
    .sort((a, b) => b.value.length - a.value.length)[0];
  fields.country.value = country?.value ?? '84';
  fields.country.dispatchEvent(new Event('change'));
  const product = ['Nhà phố liền kề', 'Biệt thự song lập', 'Biệt thự đơn lập'][selectedLot.kind];
  if (product && fields.product.value !== product) {
    fields.product.value = product;
    fields.product.dispatchEvent(new Event('change'));
  }
  const question = plan.querySelector('#plan-quote-note').value.trim();
  fields.note.value = ['Mã căn ' + selectedLot.code, question].filter(Boolean).join(' · ');
  returningToQuote = true;
  lotDialog.close();
  location.hash = 'bao-gia';
  document.querySelector('#bao-gia').scrollIntoView({ block: 'start' });
  (fields.product.value ? fields.area : fields.product).focus({ preventScroll: true });
});
quoteForm.querySelector('button[type=submit]').disabled = false;
plan.querySelector('.plan-back').addEventListener('click', () => lotDialog.close());
lotDialog.addEventListener('close', () => {
  if (!returningToQuote) canvas.focus({ preventScroll: true });
  returningToQuote = false;
});
lotDialog.addEventListener('click', (event) => {
  if (event.target === lotDialog) lotDialog.close();
});
plan.querySelector('.plan-copy').addEventListener('click', async () => {
  if (!quoteForm.reportValidity()) return;
  const text = quoteText();
  try {
    await navigator.clipboard.writeText(text);
    quoteFeedback.textContent = 'Đã sao chép. Anh chị có thể mở Zalo và dán tin nhắn.';
  } catch {
    manualQuote.hidden = false;
    manualQuote.value = text;
    manualQuote.select();
    quoteFeedback.textContent = 'Chọn và sao chép nội dung bên dưới để gửi qua Zalo.';
  }
});
modelList.addEventListener('change', updateModel);
plan.querySelector('.plan-layout-preview').addEventListener('click', () => {
  const model = models[Number(modelList.value)];
  showImage(`Layout mẫu ${model.code}`, model.layout);
});
styleButton.addEventListener('click', () => {
  const model = models[Number(modelList.value)];
  showImage(`Phối cảnh phong cách ${model.code.split('.')[0]} · ${zoneNames[model.zone]}`, styleButton.dataset.style);
});
imageDialog.addEventListener('click', (event) => { if (event.target === imageDialog) imageDialog.close(); });

const mapControls = plan.querySelectorAll('.plan-toolbar button, .plan-toolbar input, .plan-zoom button');
for (const element of mapControls) element.disabled = true;

async function initialize() {
  try {
    const response = await fetch(assetRoot + 'data.json?v=total-detail');
    if (!response.ok) throw Error('Could not load plan data');
    data = await response.json();
    if (data.totalDetail) {
      Object.assign(data.totalDetail, { width: data.width, height: data.height });
      data.totalDetail.available = new Set(data.totalDetail.available);
    }
    lots = data.lots.map(([code, x, y, area, kind]) => ({ code, key: keyFor(code), x, y, area, kind }));
    for (const model of data.catalog) {
      if (model.sampleLot && !lots.some((lot) => lot.code === model.sampleLot)) {
        lots.push({ code: model.sampleLot, key: keyFor(model.sampleLot), x: null, y: null, area: null, kind: model.kind });
      }
    }
    preview.loading = 'eager';
    await preview.decode();
    preview.hidden = true;
    canvas.hidden = false;
    resize();
    new ResizeObserver(resize).observe(canvas);
    for (const element of mapControls) element.disabled = false;
    for (const button of plan.querySelectorAll('[data-plan-region]')) {
      button.addEventListener('click', () => fitRegion());
    }
    for (const button of plan.querySelectorAll('[data-plan-zoom]')) {
      button.addEventListener('click', () => zoomAt(button.dataset.planZoom === 'in' ? 1.5 : 1 / 1.5, width / 2, height / 2));
    }
    searchForm.addEventListener('submit', (event) => {
      event.preventDefault();
      findLot(searchInput.value, true);
    });
    const incoming = new URL(location.href).searchParams.get('can');
    if (incoming) {
      searchInput.value = incoming;
      findLot(incoming, true);
      if (!location.hash) plan.scrollIntoView();
    }
  } catch {
    searchStatus.textContent = 'Chưa tải được phần tra cứu. Anh chị có thể xem sơ đồ bên dưới và tải lại trang để thử lại.';
  }
}

const observer = new IntersectionObserver(([entry]) => {
  if (!entry.isIntersecting) return;
  observer.disconnect();
  initialize();
}, { rootMargin: '360px' });
if (new URL(location.href).searchParams.has('can')) initialize();
else observer.observe(plan);
