const months = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
  'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];
const weekdays = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];
const fullWeekdays = ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo'];

// Each month defines a color relationship and its own decorative composition.
const designs = [
  { hue: 259, offset: 33, art: 'orbit', x: 92, y: 104 },
  { hue: 325, offset: 38, art: 'bands', angle: 128 },
  { hue: 153, offset: 38, art: 'orbit', x: 76, y: -46 },
  { hue: 205, offset: -39, art: 'dots' },
  { hue: 124, offset: -58, art: 'bands', angle: 151 },
  { hue: 180, offset: 42, art: 'orbit', x: 99, y: 8 },
  { hue: 27, offset: -31, art: 'bands', angle: 63 },
  { hue: 47, offset: -35, art: 'dots' },
  { hue: 174, offset: 46, art: 'bands', angle: 104 },
  { hue: 18, offset: -41, art: 'orbit', x: 94, y: 55 },
  { hue: 286, offset: 49, art: 'dots' },
  { hue: 349, offset: 42, art: 'orbit', x: 75, y: 23 },
];

const paths = {
  calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18m-13 5h1m3 0h1m3 0h1"/>',
  download: '<path d="M12 3v12m-4-4 4 4 4-4M4 17v3h16v-3"/>',
  image: '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="8.5" cy="9" r="1.5"/><path d="m4 18 5-5 3 3 4-5 5 6"/>',
  layers: '<path d="m12 3 9 5-9 5-9-5 9-5ZM3 12l9 5 9-5M3 16l9 5 9-5"/>',
  contact: '<rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="9" cy="10" r="2"/><path d="M5.5 16c.6-3 6.4-3 7 0M15 10h3m-3 4h3"/>',
  palette: '<path d="M12 3a9 9 0 1 0 0 18h1.4a1.7 1.7 0 0 0 1.3-2.8c-.9-1.1 0-2.7 1.4-2.7H18c2.6 0 3.1-2 3-3.5a9 9 0 0 0-9-9Z"/><path d="M7.5 12h.01m2-4h.01m4 0h.01m3 3h.01" stroke-width="3"/>',
  settings: '<path d="M4 6h16M4 12h16M4 18h16"/><circle cx="9" cy="6" r="2" fill="white"/><circle cx="15" cy="12" r="2" fill="white"/><circle cx="8" cy="18" r="2" fill="white"/>',
  left: '<path d="m14 6-6 6 6 6"/>',
  right: '<path d="m10 6 6 6-6 6"/>',
  printer: '<path d="M6 9V3h12v6M6 17H3V9h18v8h-3"/><path d="M6 14h12v7H6zm11-2h1"/>',
  edit: '<path d="m13 6 5 5M5 19l4-.7L20 7l-4-4L5 14l-.7 5ZM12 20h8"/>',
  phone: '<path d="M5 3h4l2 5-3 2a13 13 0 0 0 6 6l2-3 5 2v4c0 4-8 2-13-3S1 3 5 3Z"/>',
  pin: '<path d="M19 10c0 5-7 11-7 11s-7-6-7-11a7 7 0 1 1 14 0Z"/><circle cx="12" cy="10" r="2.5"/>',
};
function icon(name) {
  return `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[name]}</svg>`;
}

const get = id => document.getElementById(id);
const state = { month: 0, year: 2027, assets: {}, notes: new Map() };
const assetRequests = { logo: 0, background: 0 };
const symbols = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const escapeHtml = value => value.replace(/[&<>"']/g, character => symbols[character]);
const wrapHue = value => (value + 360) % 360;
const white = [255, 255, 255];

function monthData(year, month) {
  const first = new Date(Date.UTC(year, month, 1));
  const last = new Date(Date.UTC(year, month + 1, 0));
  const offset = (first.getUTCDay() + 6) % 7;
  const rowCount = Math.ceil((offset + last.getUTCDate()) / 7);
  return {
    year: first.getUTCFullYear(), month: first.getUTCMonth(), days: last.getUTCDate(),
    rows: Array.from({ length: rowCount }, (_, row) =>
      Array.from({ length: 7 }, (_, column) => row * 7 + column + 1 - offset)),
  };
}

function isoWeek(year, month, monday) {
  const thursday = Date.UTC(year, month, monday + 3);
  const firstDay = Date.UTC(new Date(thursday).getUTCFullYear(), 0, 1);
  return 1 + Math.floor((thursday - firstDay) / 604800000);
}

function toHsl([r, g, b]) {
  const [red, green, blue] = [r, g, b].map(channel => channel / 255);
  const high = Math.max(red, green, blue);
  const low = Math.min(red, green, blue);
  const delta = high - low;
  const light = (high + low) / 2;
  if (!delta) return [0, 0, light];
  let hue;
  if (high === red) hue = (green - blue) / delta;
  else if (high === green) hue = (blue - red) / delta + 2;
  else hue = (red - green) / delta + 4;
  return [wrapHue(hue * 60), delta / (1 - Math.abs(2 * light - 1)), light];
}

function toRgb(hue, saturation, light) {
  const amplitude = saturation * Math.min(light, 1 - light);
  return [0, 8, 4].map(offset => {
    const step = (offset + hue / 30) % 12;
    return Math.round(255 * (light - amplitude * Math.max(-1, Math.min(step - 3, 9 - step, 1))));
  });
}

function luminance(rgb) {
  const linear = rgb.map(channel => {
    const value = channel / 255;
    return value <= .04045 ? value / 12.92 : ((value + .055) / 1.055) ** 2.4;
  });
  return .2126 * linear[0] + .7152 * linear[1] + .0722 * linear[2];
}

function accessibleDark(hue, saturation, light, surface) {
  const surfaceLight = luminance(surface);
  let rgb = toRgb(hue, saturation, light);
  while ((surfaceLight + .05) / (luminance(rgb) + .05) < 5.5) {
    light -= .02;
    rgb = toRgb(hue, saturation, light);
  }
  return rgb;
}

const cssRgb = values => `rgb(${values.join(' ')})`;
const hex = values => '#' + values.map(channel => channel.toString(16).padStart(2, '0')).join('');
const rgbHex = color => [1, 3, 5].map(index => Number.parseInt(color.slice(index, index + 2), 16));

function paletteFor(month) {
  const design = designs[month];
  const mode = get('palette').value;
  const chosen = mode === 'both' ? ['logo', 'background'] : [mode];
  const sources = chosen.map(key => state.assets[key]?.colors ?? []).filter(colors => colors.length);
  const samples = [...sources.map(colors => colors[0]), ...sources.flatMap(colors => colors.slice(1))];
  let basis = samples[0];
  if (mode === 'custom') basis = rgbHex(get('custom-color').value);
  const [hue, saturation] = basis ? toHsl(basis) : [design.hue, .64];
  const mainHue = wrapHue(hue + (basis ? Math.round(9 * Math.sin(month * Math.PI / 6)) : 0));
  const linkedHue = samples.map(toHsl).find(([candidate, s]) => {
    const distance = Math.abs(candidate - hue);
    return s >= .15 && distance > 22 && distance < 338;
  });
  const colorStrength = Math.min(.78, Math.max(.45, saturation));
  const accentHue = linkedHue?.[0] ?? wrapHue(mainHue + design.offset);
  const week = toRgb(accentHue, .5, .948);
  const tint = toRgb(mainHue, .48, .975);
  const hero = accessibleDark(mainHue, colorStrength, .33, white);
  const heading = accessibleDark(mainHue, colorStrength * .9, .26, white);
  const accent = accessibleDark(accentHue, colorStrength, .38, week);
  const art = toRgb(accentHue, colorStrength, .51);
  return {
    colors: [hero, accent, art, week, tint], description: basis ? 'Adaptada al mes' : 'Colección mensual',
    style: [
      `--hero-color:${cssRgb(hero)}`, `--heading-color:${cssRgb(heading)}`,
      `--accent-ink:${cssRgb(accent)}`, `--paper-color:${cssRgb(tint)}`,
      `--week-color:${cssRgb(week)}`, `--grid-line:${cssRgb(toRgb(mainHue, .26, .84))}`,
      `--calendar-ink:${cssRgb(toRgb(mainHue, .31, .15))}`,
      `--art-color:${cssRgb(art)}`, '--art-line:#ffffff48',
      `--orbit-x:${design.x ?? 85}%`, `--orbit-y:${design.y ?? 80}%`, `--art-angle:${design.angle ?? 115}deg`,
    ].join(';'),
  };
}

function sampleColors(image) {
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(64 * image.naturalWidth / Math.max(image.naturalWidth, image.naturalHeight)));
  canvas.height = Math.max(1, Math.round(64 * image.naturalHeight / Math.max(image.naturalWidth, image.naturalHeight)));
  const context = canvas.getContext('2d', { willReadFrequently: true });
  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  const { data } = context.getImageData(0, 0, canvas.width, canvas.height);
  const buckets = new Map();
  for (let index = 0; index < data.length; index += 4) {
    const rgb = [...data.subarray(index, index + 3)];
    const [hue, saturation, light] = toHsl(rgb);
    if (data[index + 3] < 127 || light < .09 || light > .94 || saturation < .12) continue;
    const bin = Math.round(hue / 18) % 20;
    const bucket = buckets.get(bin) ?? { weight: 0, totals: [0, 0, 0] };
    const weight = saturation * data[index + 3] / 255;
    bucket.weight += weight;
    rgb.forEach((channel, i) => { bucket.totals[i] += channel * weight; });
    buckets.set(bin, bucket);
  }
  const sorted = Array.from(buckets.values()).sort((a, b) => b.weight - a.weight);
  return sorted.filter(bucket => bucket.weight >= sorted[0].weight * .12).slice(0, 5)
    .map(({ totals, weight }) => totals.map(value => Math.round(value / weight)));
}

async function loadAsset(key, file) {
  const request = ++assetRequests[key];
  const status = get('image-message');
  const genericError = 'Elige una imagen PNG, JPG o WebP de hasta 20 MB.';
  if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type) || file.size > 20 * 1024 * 1024) {
    status.textContent = genericError;
    return;
  }
  const url = URL.createObjectURL(file);
  const image = new Image();
  image.src = url;
  try {
    await image.decode();
    if (request !== assetRequests[key]) {
      URL.revokeObjectURL(url);
      return;
    }
    const colors = sampleColors(image);
    replaceAsset(key, { url, colors, name: file.name });
    status.textContent = 'Imagen aplicada. Se procesa en tu navegador.';
  } catch {
    URL.revokeObjectURL(url);
    if (request === assetRequests[key]) status.textContent = 'No se pudo leer la imagen. Prueba con otro archivo.';
  }
}

function replaceAsset(key, asset) {
  const previous = state.assets[key];
  state.assets[key] = asset;
  const status = get(`${key}-status`);
  status.textContent = asset?.name ?? 'Subir imagen';
  status.title = asset?.name ?? '';
  get(`remove-${key}`).hidden = !asset;
  render();
  if (previous) URL.revokeObjectURL(previous.url);
}

function miniCalendar(year, month) {
  const data = monthData(year, month);
  const title = `${months[data.month]} ${data.year}`;
  const header = weekdays.map((day, index) => `<th scope="col" aria-label="${fullWeekdays[index]}">${day[0]}</th>`).join('');
  const rows = data.rows.map(row => '<tr>' + row.map(day => `<td>${day >= 1 && day <= data.days ? day : ''}</td>`).join('') + '</tr>').join('');
  return `<div class="mini"><strong>${title}</strong><table aria-label="${title}"><thead><tr>${header}</tr></thead><tbody>${rows}</tbody></table></div>`;
}

const noteKey = (month, day) => `${state.year}-${month + 1}-${day}`;

function monthSheet(month, interactive, palette = paletteFor(month)) {
  const { year } = state;
  const data = monthData(year, month);
  const title = `${months[month]} ${year}`;
  const showWeeks = get('weeks').checked;
  const neighbors = get('neighbors').checked;
  const { logo, background } = state.assets;
  const name = escapeHtml(get('brand').value.trim());
  const phone = escapeHtml(get('phone').value.trim());
  const location = escapeHtml(get('location').value.trim());
  const logoMarkup = logo ? `<img src="${logo.url}" alt="${name ? '' : 'Logotipo'}">` : '<span class="brand-mark" aria-hidden="true">✦</span>';
  const contact = `${phone ? `<span>${icon('phone')}${phone}</span>` : ''}${location ? `<span>${icon('pin')}${location}</span>` : ''}`;
  const headings = weekdays.map((day, index) => `<th scope="col" aria-label="${fullWeekdays[index]}">${day}</th>`).join('');

  const rows = data.rows.map(row => {
    const week = showWeeks ? `<th scope="row">${isoWeek(year, month, row[0])}</th>` : '';
    const cells = row.map((day, column) => {
      if (day < 1 || day > data.days) return '<td class="outside"></td>';
      const note = escapeHtml(state.notes.get(noteKey(month, day)) ?? '');
      const classes = [column >= 5 ? 'weekend' : '', note ? 'special' : ''].join(' ');
      const content = `<span class="day-number">${day}</span>${note ? `<span class="day-note">${note}</span>` : ''}`;
      return `<td class="${classes}">${interactive
        ? `<button class="day-content" type="button" data-day="${day}" aria-label="${day} de ${months[month].toLowerCase()}${note ? ', ' + note : ''}">${content}</button>`
        : `<div class="day-content">${content}</div>`}</td>`;
    }).join('');
    return `<tr>${week}${cells}</tr>`;
  }).join('');

  return `<article class="sheet" aria-label="${title}" style="${palette.style}">
    <div class="calendar">
      <div class="calendar-hero">
        ${background ? `<img class="hero-image" src="${background.url}" alt=""><div class="hero-shade"></div>`
          : `<div class="hero-art ${designs[month].art}"></div>`}
        <div class="brand-block">${logoMarkup}<div>${name ? `<div class="brand-name">${name}</div>` : ''}${contact ? `<div class="contact">${contact}</div>` : ''}</div></div>
        <h3 class="hero-month" style="margin:0">${months[month]}</h3><span class="hero-year">${year}</span>
      </div>
      <div class="calendar-body${neighbors ? '' : ' no-adjacent'}">
        <table class="main-grid" aria-label="${title}"><thead><tr>${showWeeks ? '<th class="week" scope="col" aria-label="Semana ISO">Sem.</th>' : ''}${headings}</tr></thead><tbody>${rows}</tbody></table>
        ${neighbors ? `<div class="adjacent">${miniCalendar(year, month - 1)}<span class="month-index">${String(month + 1).padStart(2, '0')} / 12</span>${miniCalendar(year, month + 1)}</div>` : ''}
      </div>
    </div>
  </article>`;
}

function render() {
  const { month, year } = state;
  const ratio = get('ratio').value;
  const palette = paletteFor(month);
  get('preview').classList.toggle('wide', ratio === '16:9');
  get('preview').innerHTML = monthSheet(month, true, palette);
  get('preview-meta').textContent = `${months[month]} ${year} · ${ratio} horizontal`;
  get('swatches').innerHTML = palette.colors.map(color => `<span style="background:${hex(color)}" title="${hex(color)}"></span>`).join('');
  get('palette-description').textContent = palette.description;
  [...get('months').children].forEach((button, index) => {
    button.setAttribute('aria-current', String(index === month));
  });
  get('previous').disabled = month === 0;
  get('next').disabled = month === 11;
}

function selectMonth(month) {
  if (month < 0 || month >= months.length) return;
  state.month = month;
  render();
  get('announcement').textContent = `Vista previa de ${months[month]} de ${state.year}`;
}

function openNote(day = 1) {
  const { days } = monthData(state.year, state.month);
  get('note-title').textContent = `Fecha especial · ${months[state.month]}`;
  get('note-day').replaceChildren(...Array.from({ length: days }, (_, i) => new Option(i + 1, i + 1)));
  get('note-day').value = day;
  showNote();
  get('note-dialog').showModal();
  get('note-text').focus();
}

function showNote() {
  const note = state.notes.get(noteKey(state.month, get('note-day').value));
  get('note-text').value = note ?? '';
  get('delete-note').disabled = !note;
}

function saveNote(note) {
  const day = Number(get('note-day').value);
  const key = noteKey(state.month, day);
  if (note) state.notes.set(key, note);
  else state.notes.delete(key);
  get('note-dialog').close();
  render();
  get('preview').querySelector(`[data-day="${day}"]`).focus();
  get('announcement').textContent = note ? 'Nota guardada' : 'Nota eliminada';
}

const paperSizes = { letter: [279.4, 215.9], a4: [297, 210] };

function preparePrint() {
  const [width, height] = paperSizes[get('paper').value];
  const margin = Number(get('margin').value);
  const wide = get('ratio').value === '16:9';
  const printWidth = Math.min(width - 2 * margin - .6, (height - 2 * margin - 1.2) * (wide ? 16 / 9 : 4 / 3));
  const pageStyle = get('print-style') ?? Object.assign(document.createElement('style'), { id: 'print-style' });
  pageStyle.textContent = `@page { size: ${width}mm ${height}mm; margin: ${margin}mm; }`;
  if (!pageStyle.isConnected) document.head.append(pageStyle);
  const pages = get('print-pages');
  pages.style.setProperty('--print-height', `${height - 2 * margin}mm`);
  pages.style.setProperty('--print-design-width', `${printWidth}mm`);
  pages.classList.toggle('wide', wide);
  const included = get('scope').value === 'year' ? months.map((_, index) => index) : [state.month];
  pages.innerHTML = included.map(month => `<div class="print-page">${monthSheet(month, false)}</div>`).join('');
}

document.querySelectorAll('[data-icon]').forEach(element => {
  element.innerHTML = icon(element.dataset.icon);
});
get('months').append(...months.map((month, index) => {
  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = month.slice(0, 3);
  button.setAttribute('aria-label', month);
  button.addEventListener('click', () => selectMonth(index));
  return button;
}));

for (const key of ['logo', 'background']) {
  get(key).addEventListener('change', event => {
    const [file] = event.target.files;
    if (file) void loadAsset(key, file);
    event.target.value = '';
  });
  get(`remove-${key}`).addEventListener('click', () => {
    assetRequests[key]++;
    replaceAsset(key, undefined);
    get('image-message').textContent = 'Imagen quitada.';
    get(key).focus();
  });
}

for (const id of ['brand', 'phone', 'location', 'custom-color', 'ratio', 'weeks', 'neighbors']) {
  get(id).addEventListener('input', render);
}
get('palette').addEventListener('change', event => {
  get('custom-field').hidden = event.target.value !== 'custom';
  render();
});
get('year').addEventListener('input', event => {
  if (!event.target.validity.valid) return;
  state.year = event.target.valueAsNumber;
  render();
});
get('year').addEventListener('blur', event => {
  if (!event.target.validity.valid) event.target.value = state.year;
});
get('previous').addEventListener('click', () => {
  selectMonth(state.month - 1);
  if (state.month === 0) get('next').focus();
});
get('next').addEventListener('click', () => {
  selectMonth(state.month + 1);
  if (state.month === 11) get('previous').focus();
});
get('preview').addEventListener('click', event => {
  const button = event.target.closest('[data-day]');
  if (button) openNote(Number(button.dataset.day));
});
get('note-button').addEventListener('click', () => openNote());
get('note-day').addEventListener('change', showNote);
get('note-form').addEventListener('submit', event => {
  event.preventDefault();
  saveNote(get('note-text').value.trim());
});
get('delete-note').addEventListener('click', () => saveNote(''));
document.querySelectorAll('.dismiss').forEach(button => {
  button.addEventListener('click', () => button.closest('dialog').close());
});

get('export').addEventListener('click', () => get('print-dialog').showModal());
get('print-form').addEventListener('submit', async event => {
  event.preventDefault();
  get('print-dialog').close();
  preparePrint();
  const images = [...get('print-pages').querySelectorAll('img')];
  await Promise.allSettled(images.map(image => image.decode()));
  window.print();
});
window.addEventListener('beforeprint', () => {
  if (!get('print-pages').firstChild) preparePrint();
});
window.addEventListener('afterprint', () => get('print-pages').replaceChildren());
render();
