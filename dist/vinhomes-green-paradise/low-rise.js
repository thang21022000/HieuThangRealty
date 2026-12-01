(() => {
  const lowSection = document.querySelector('#nha-thap-tang');
  const gallery = lowSection.querySelector('.low-gallery');
  const grid = gallery.querySelector('.low-grid');
  const groups = new Map();
  for (const row of lowSection.querySelectorAll('tbody tr')) {
    const [type, district, code, land, floor, total, levels, drawing] = [...row.cells];
    const link = drawing.querySelector('a');
    if (!link) continue;
    const card = document.createElement('article');
    card.className = 'low-card';
    const picture = link.cloneNode(false);
    picture.setAttribute('aria-label', 'Mở bản vẽ ' + code.textContent);
    const image = document.createElement('img');
    image.src = link.href;
    image.alt = 'Bản vẽ mẫu ' + code.textContent;
    image.loading = 'lazy';
    picture.append(image);
    const title = document.createElement('h3');
    title.textContent = code.textContent;
    const category = document.createElement('p');
    category.textContent = district.textContent + ' · ' + levels.textContent + ' tầng';
    const size = document.createElement('p');
    size.textContent = (land.textContent.trim() === '—' ? '' : 'Đất ' + land.textContent + ' m² · ') +
      'Sàn tầng 1 ' + floor.textContent + ' m² · Tổng sàn ' + total.textContent + ' m²';
    card.append(picture,title,category,size);
    const name = type.textContent.trim();
    if (!groups.has(name)) groups.set(name, []);
    groups.get(name).push(card);
  }
  const filters = gallery.querySelector('.low-filters');
  for (const [name, cards] of groups) {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = name;
    button.setAttribute('aria-pressed', 'false');
    button.addEventListener('click', () => {
      for (const item of filters.children) item.setAttribute('aria-pressed', String(item === button));
      grid.replaceChildren(...cards);
    });
    filters.append(button);
  }
  if (filters.firstElementChild) {
    gallery.hidden = false;
    filters.firstElementChild.click();
  } else {
    lowSection.querySelector('.low-table').open = true;
  }
})();
