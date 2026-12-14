import { buildObservances } from './observances.js';
import { baseSize, leafSize, sizes, scaledSize, sizeLabel, planPdf } from './print-layout.js';
import { downloadPdf } from './pdf-export.js';
import { readDraft, writeDraft, readImage, writeImage } from './draft-storage.js';

const months = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
  'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];
const weekdays = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];
const fullWeekdays = ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo'];

// Seasonal base hues and their accent relationships.
const designs = [
  { hue: 259, offset: 33 }, { hue: 325, offset: 38 }, { hue: 153, offset: 38 },
  { hue: 205, offset: -39 }, { hue: 124, offset: -58 }, { hue: 180, offset: 42 },
  { hue: 27, offset: -31 }, { hue: 47, offset: -35 }, { hue: 174, offset: 46 },
  { hue: 18, offset: -41 }, { hue: 286, offset: 49 }, { hue: 349, offset: 42 },
];

const paths = {
  calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18m-13 5h1m3 0h1m3 0h1"/>',
  download: '<path d="M12 3v12m-4-4 4 4 4-4M4 17v3h16v-3"/>',
  image: '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="8.5" cy="9" r="1.5"/><path d="m4 18 5-5 3 3 4-5 5 6"/>',
  layers: '<path d="m12 3 9 5-9 5-9-5 9-5ZM3 12l9 5 9-5M3 16l9 5 9-5"/>',
  eye: '<path d="M2 12s3.6-6 10-6 10 6 10 6-3.6 6-10 6-10-6-10-6Z"/><circle cx="12" cy="12" r="2.5"/>',
  contact: '<rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="9" cy="10" r="2"/><path d="M5.5 16c.6-3 6.4-3 7 0M15 10h3m-3 4h3"/>',
  palette: '<path d="M12 3a9 9 0 1 0 0 18h1.4a1.7 1.7 0 0 0 1.3-2.8c-.9-1.1 0-2.7 1.4-2.7H18c2.6 0 3.1-2 3-3.5a9 9 0 0 0-9-9Z"/><path d="M7.5 12h.01m2-4h.01m4 0h.01m3 3h.01" stroke-width="3"/>',
  settings: '<path d="M4 6h16M4 12h16M4 18h16"/><circle cx="9" cy="6" r="2" fill="white"/><circle cx="15" cy="12" r="2" fill="white"/><circle cx="8" cy="18" r="2" fill="white"/>',
  left: '<path d="m14 6-6 6 6 6"/>',
  right: '<path d="m10 6 6 6-6 6"/>',
  edit: '<path d="m13 6 5 5M5 19l4-.7L20 7l-4-4L5 14l-.7 5ZM12 20h8"/>',
  phone: '<path d="M5 3h4l2 5-3 2a13 13 0 0 0 6 6l2-3 5 2v4c0 4-8 2-13-3S1 3 5 3Z"/>',
  pin: '<path d="M19 10c0 5-7 11-7 11s-7-6-7-11a7 7 0 1 1 14 0Z"/><circle cx="12" cy="10" r="2.5"/>',
};
function icon(name) {
  return `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[name]}</svg>`;
}

const get = id => document.getElementById(id);
const mobileLayout = window.matchMedia('(max-width: 860px), (max-width: 960px) and (pointer: coarse)');
const selectedSize = () => sizes.find(size => size.id === get('pdf-size').value);
const state = { month: 0, year: 2027, view: 'mounted', assets: {}, notes: new Map() };
const assetTypes = ['logo', 'background'];
const holeTopMm = 10;
const clearanceBelowHoleMm = 4;
const assetRequests = { logo: 0, background: 0 };
const valueSettings = ['brand', 'business-phrase', 'phone', 'location', 'logo-zoom', 'logo-ratio', 'backing-shade', 'backing-ornament', 'palette', 'custom-color', 'pdf-size', 'pdf-copies', 'scope', 'paper', 'margin'];
const toggleSettings = ['weeks', 'neighbors', 'observances'];
const imageWrites = new Map();
const storageErrors = new Set();
let hasDraft = false;
let restoringImages = false;
const symbols = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const escapeHtml = value => value.replace(/[&<>"']/g, character => symbols[character]);
const wrapHue = value => (value + 360) % 360;
const white = [255, 255, 255];
const labelMeasure = document.createElement('canvas').getContext('2d');
const labelTypeface = getComputedStyle(document.documentElement).fontFamily;

function showSaveStatus() {
  const status = get('draft-status');
  status.hidden = !hasDraft && !storageErrors.size;
  status.dataset.error = String(storageErrors.size > 0);
  if (storageErrors.has('draft')) status.textContent = 'No se pudieron guardar o recuperar los ajustes en este navegador.';
  else if (storageErrors.size) status.textContent = 'No se pudo guardar o recuperar alguna imagen en este navegador.';
  else if (restoringImages) status.textContent = 'Recuperando imágenes guardadas…';
  else if (imageWrites.size) status.textContent = 'Guardando imágenes…';
  else status.textContent = 'Guardado en este navegador';
}

function saveDraft() {
  const fields = Object.fromEntries(valueSettings.map(id => [id, get(id).value]));
  toggleSettings.forEach(id => { fields[id] = get(id).checked; });
  const { year, month, view, notes } = state;
  try {
    writeDraft({ year, month, view, pane: get('contenido').dataset.pane, fields, notes: Array.from(notes) });
    storageErrors.delete('draft');
    hasDraft = true;
  } catch {
    storageErrors.add('draft');
  }
  showSaveStatus();
}

function restoreDraft() {
  let saved;
  try {
    saved = readDraft();
  } catch {
    storageErrors.add('draft');
  }
  if (!saved || typeof saved !== 'object') return;
  hasDraft = true;
  const fields = saved.fields ?? {};
  for (const id of valueSettings) {
    const input = get(id);
    if (typeof fields[id] !== 'string') continue;
    if (input instanceof HTMLSelectElement && !Array.from(input.options).some(option => option.value === fields[id])) continue;
    input.value = fields[id];
    if (id === 'pdf-copies' && !input.validity.valid) input.value = input.defaultValue;
  }
  toggleSettings.forEach(id => {
    if (typeof fields[id] === 'boolean') get(id).checked = fields[id];
  });
  if (Number.isInteger(saved.year) && saved.year >= 1900 && saved.year <= 2199) {
    state.year = saved.year;
    get('year').value = saved.year;
  }
  if (Number.isInteger(saved.month) && saved.month >= 0 && saved.month < months.length) state.month = saved.month;
  if (['mounted', 'base', 'leaf'].includes(saved.view)) state.view = saved.view;
  if (saved.pane === 'edit') setMobilePane('edit');
  if (Array.isArray(saved.notes)) {
    for (const entry of saved.notes) {
      if (Array.isArray(entry) && typeof entry[0] === 'string' && typeof entry[1] === 'string') state.notes.set(entry[0], entry[1]);
    }
  }
  get('custom-field').hidden = get('palette').value !== 'custom';
}

function dayLabel(text, type, fullText = text) {
  // Keep up to two lines inside the narrowest day column, including ISO weeks.
  const width = 11.3;
  labelMeasure.font = `${type === 'personal' ? 590 : 720} 100px ${labelTypeface}`;
  const measure = value => labelMeasure.measureText(value).width / 100;
  let lineLength = measure(text);
  if (lineLength * 1.85 > width) {
    const words = text.split(/\s+/);
    const parts = words.length > 1 ? words : Array.from(text);
    const spacer = words.length > 1 ? ' ' : '';
    for (let index = 1; index < parts.length; index++) {
      const first = parts.slice(0, index).join(spacer);
      const second = parts.slice(index).join(spacer);
      lineLength = Math.min(lineLength, Math.max(measure(first), measure(second)));
    }
  }
  const size = Math.min(1.85, width / Math.max(1, lineLength)).toFixed(3);
  return `<span class="day-note ${type}" style="--note-fit:${size}cqw" title="${escapeHtml(fullText)}">${escapeHtml(text)}</span>`;
}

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
      `--art-color:${cssRgb(art)}`,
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

async function trimLogo(image) {
  const { naturalWidth: width, naturalHeight: height } = image;
  const sampleRatio = Math.min(1, 384 / Math.max(width, height));
  const sample = document.createElement('canvas');
  sample.width = Math.max(1, Math.round(width * sampleRatio));
  sample.height = Math.max(1, Math.round(height * sampleRatio));
  const context = sample.getContext('2d', { willReadFrequently: true });
  context.drawImage(image, 0, 0, sample.width, sample.height);
  const pixels = context.getImageData(0, 0, sample.width, sample.height).data;
  let left = sample.width, right = 0, top = sample.height, bottom = 0;
  for (let y = 0; y < sample.height; y++) {
    for (let x = 0; x < sample.width; x++) {
      if (!pixels[(y * sample.width + x) * 4 + 3]) continue;
      left = Math.min(left, x);
      top = Math.min(top, y);
      right = Math.max(right, x + 1);
      bottom = Math.max(bottom, y + 1);
    }
  }
  if (left >= right || top >= bottom) return null;
  const x = Math.max(0, Math.floor((left - 2) * width / sample.width));
  const y = Math.max(0, Math.floor((top - 2) * height / sample.height));
  const croppedWidth = Math.min(width, Math.ceil((right + 2) * width / sample.width)) - x;
  const croppedHeight = Math.min(height, Math.ceil((bottom + 2) * height / sample.height)) - y;
  if (croppedWidth === width && croppedHeight === height) return null;
  const ratio = Math.min(1, 2200 / Math.max(croppedWidth, croppedHeight));
  const cropped = document.createElement('canvas');
  cropped.width = Math.max(1, Math.round(croppedWidth * ratio));
  cropped.height = Math.max(1, Math.round(croppedHeight * ratio));
  cropped.getContext('2d').drawImage(image, x, y, croppedWidth, croppedHeight, 0, 0, cropped.width, cropped.height);
  const blob = await new Promise(resolve => cropped.toBlob(resolve, 'image/png'));
  return blob ? { blob, aspect: cropped.width / cropped.height } : null;
}

async function loadAsset(key, file) {
  const request = ++assetRequests[key];
  const status = get('image-message');
  const genericError = 'Elige una imagen PNG, JPG o WebP de hasta 20 MB.';
  if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type) || file.size > 20 * 1024 * 1024) {
    status.textContent = genericError;
    return;
  }
  try {
    const applied = await applyAsset(key, { blob: file, name: file.name }, request);
    if (!applied) return;
    status.textContent = 'Imagen aplicada. Se procesa en tu navegador.';
    saveDraft();
    void saveImage(key, { blob: file, name: file.name });
  } catch {
    if (request === assetRequests[key]) status.textContent = 'No se pudo leer la imagen. Prueba con otro archivo.';
  }
}

async function applyAsset(key, { blob, name }, request) {
  let url = URL.createObjectURL(blob);
  const image = new Image();
  image.src = url;
  try {
    await image.decode();
    const trimmed = key === 'logo' && request === assetRequests[key] && blob.type !== 'image/jpeg' ? await trimLogo(image) : null;
    if (request === assetRequests[key]) {
      const colors = sampleColors(image);
      if (trimmed) {
        const trimmedUrl = URL.createObjectURL(trimmed.blob);
        URL.revokeObjectURL(url);
        url = trimmedUrl;
      }
      replaceAsset(key, { url, colors, name, aspect: trimmed?.aspect ?? image.naturalWidth / image.naturalHeight });
      return true;
    }
  } catch (error) {
    URL.revokeObjectURL(url);
    throw error;
  }
  URL.revokeObjectURL(url);
  return false;
}

async function saveImage(key, image) {
  const write = writeImage(key, image);
  imageWrites.set(key, write);
  storageErrors.delete(key);
  showSaveStatus();
  try {
    await write;
  } catch {
    if (imageWrites.get(key) === write) storageErrors.add(key);
  } finally {
    if (imageWrites.get(key) === write) imageWrites.delete(key);
    showSaveStatus();
  }
}

async function restoreImages() {
  restoringImages = hasDraft;
  showSaveStatus();
  await Promise.all(assetTypes.map(async key => {
    const request = assetRequests[key];
    try {
      const saved = await readImage(key);
      if (saved && request === assetRequests[key] && await applyAsset(key, saved, request)) hasDraft = true;
    } catch {
      if (hasDraft && request === assetRequests[key]) storageErrors.add(key);
    }
  }));
  restoringImages = false;
  showSaveStatus();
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

function observancesFor(year) {
  return get('observances').checked ? buildObservances(year) : {};
}

function miniCalendar(year, month) {
  const data = monthData(year, month);
  const title = `${months[data.month]} ${data.year}`;
  const observances = observancesFor(data.year);
  const header = weekdays.map((day, index) => `<th scope="col" aria-label="${fullWeekdays[index]}">${day[0]}</th>`).join('');
  const rows = data.rows.map(row => '<tr>' + row.map(day => {
    if (day < 1 || day > data.days) return '<td></td>';
    const event = observances[`${data.month + 1}-${day}`];
    return `<td${event ? ` class="observed" title="${escapeHtml(event[0])}"` : ''}>${day}</td>`;
  }).join('') + '</tr>').join('');
  return `<div class="mini"><strong>${months[data.month].slice(0, 3)} ${data.year}</strong><table aria-label="${title}"><thead><tr>${header}</tr></thead><tbody>${rows}</tbody></table></div>`;
}

const noteKey = (month, day) => `${state.year}-${month + 1}-${day}`;

function fitBackingText(value, { kind, width, maxHeight, maxSize }) {
  const meter = document.createElement('div');
  meter.className = `backing-text-meter ${kind}`;
  meter.style.width = `${width * 10}px`;
  meter.setAttribute('aria-hidden', 'true');
  meter.textContent = value;
  document.body.append(meter);

  // Measure against a 1000px-wide backing to get a size usable at any scale.
  const fits = size => {
    meter.style.fontSize = `${size * 10}px`;
    return meter.getBoundingClientRect().height <= maxHeight * 10;
  };
  let size = maxSize;
  if (!fits(size)) {
    let low = 0;
    let high = size;
    for (let step = 0; step < 10; step++) {
      const mid = (low + high) / 2;
      if (fits(mid)) low = mid;
      else high = mid;
    }
    size = low;
  }
  meter.remove();
  return `${size}cqw`;
}

function businessPhraseSize(phrase) {
  const length = Array.from(phrase).length;
  if (length <= 60) return '3cqw';
  return fitBackingText(phrase, {
    kind: 'business-phrase', width: 83, maxHeight: 7.4, maxSize: 3 * Math.sqrt(60 / length),
  });
}

function renderLogo(logo, name) {
  const zoom = Number(get('logo-zoom').value) / 100;
  const ratio = get('logo-ratio').value;
  const original = ratio === 'original';
  const [width, height] = ratio.split(':').map(Number);
  const aspect = original ? logo.aspect : width / height;
  const image = `<img class="brand-logo" src="${logo.url}" alt="${name ? '' : 'Logotipo'}">`;
  return `<div class="logo-slot" style="--logo-aspect:${aspect};--logo-height:${31 * zoom}cqw;--logo-width:${Math.min(83, 83 * zoom)}cqw">${original ? image : `<div class="logo-frame">${image}</div>`}</div>`;
}

function backing(monthlyLeaf = '', forPdf = false) {
  const palette = paletteFor(0);
  const { scale } = selectedSize();
  const baseHeight = scaledSize(baseSize, scale).height;
  const holeTop = 100 * holeTopMm / baseHeight;
  const infoSafeTop = 100 * (holeTopMm + clearanceBelowHoleMm) / baseHeight;
  const { logo, background } = state.assets;
  const shade = get('backing-shade').value;
  const ornament = get('backing-ornament').value;
  const name = escapeHtml(get('brand').value.trim());
  const phrase = get('business-phrase').value.trim();
  const phone = escapeHtml(get('phone').value.trim());
  const location = get('location').value.trim();
  const logoMarkup = logo ? renderLogo(logo, name) : '';
  const phoneMarkup = phone ? `<span class="contact-phone">${icon('phone')}${phone}</span>` : '';
  const addressSize = location && fitBackingText(location, { kind: 'address-text', width: 76, maxHeight: 12.5, maxSize: 3.3 });
  const address = location ? `<div class="contact-address">${icon('pin')}<span class="address-text" style="--address-size:${addressSize}">${escapeHtml(location)}</span></div>` : '';
  const pad = monthlyLeaf
    ? `<div class="pad-slot mounted-pad">${monthlyLeaf}</div>`
    : `<div class="pad-slot slot-guide"><span class="staple-mark" aria-hidden="true"></span>${forPdf ? '' : `<span class="slot-caption">Coloca aquí el taco<small>${sizeLabel(scaledSize(leafSize, scale))}</small></span>`}</div>`;

  return `<article class="base-piece" aria-label="${monthlyLeaf ? 'Minicalendario montado' : 'Base del minicalendario'}" style="${palette.style};--hole-top-on-base:${holeTop}%;--info-safe-top:${infoSafeTop}%">
    ${background ? `<img class="base-bg" src="${background.url}" alt="">` : '<div class="hero-art"></div>'}
    ${shade === 'none' ? '' : `<div class="backing-shade ${shade}" aria-hidden="true"></div>`}
    ${ornament === 'none' ? '' : `<div class="base-ornaments ${ornament}" aria-hidden="true"><span></span><span></span></div>`}
    <div class="base-outline" aria-hidden="true"></div>
    <span class="hang-marker" aria-hidden="true"></span>
    <div class="base-info${logo ? ' has-logo' : ''}${phone || location || name || phrase ? ' has-details' : ''}${location ? ' has-address' : ''}${background ? ' on-image' : ''}">
      ${logoMarkup || (name || phrase ? '' : '<span class="base-mark" aria-hidden="true">✦</span>')}
      ${name ? `<div class="brand-name">${name}</div>` : ''}
      ${phrase ? `<div class="business-phrase" style="--phrase-size:${businessPhraseSize(phrase)}">${escapeHtml(phrase)}</div>` : ''}
      <span class="base-year">${state.year}</span>
      ${phoneMarkup}
      ${address}
    </div>
    ${pad}
    <span class="base-watermark">¿Quieres uno para tu negocio? 6751099577</span>
  </article>`;
}

function monthSheet(month, interactive, palette = paletteFor(month)) {
  const { year } = state;
  const data = monthData(year, month);
  const title = `${months[month]} ${year}`;
  const showWeeks = get('weeks').checked;
  const neighbors = get('neighbors').checked;
  const observances = observancesFor(year);
  const headings = weekdays.map((day, index) => `<th scope="col" aria-label="${fullWeekdays[index]}">${day}</th>`).join('');

  const rows = data.rows.map(row => {
    const week = showWeeks ? `<th scope="row">${isoWeek(year, month, row[0])}</th>` : '';
    const cells = row.map((day, column) => {
      if (day < 1 || day > data.days) return '<td class="outside"></td>';
      const note = state.notes.get(noteKey(month, day)) ?? '';
      const event = observances[`${month + 1}-${day}`];
      const eventText = event ? dayLabel(event[1] ?? event[0], 'observance', event[0]) : '';
      const personalText = note ? dayLabel(note, 'personal') : '';
      const content = `<span class="day-number">${day}</span>${eventText}${personalText}`;
      const classes = [column >= 5 ? 'weekend' : '', note || event ? 'special' : '', note && event ? 'has-both' : ''].join(' ');
      const label = escapeHtml([`${day} de ${months[month].toLowerCase()}`, event?.[0], note].filter(Boolean).join(', '));
      return `<td class="${classes}">${interactive
        ? `<button class="day-content" type="button" data-day="${day}" aria-label="${label}">${content}</button>`
        : `<div class="day-content">${content}</div>`}</td>`;
    }).join('');
    return `<tr>${week}${cells}</tr>`;
  }).join('');

  const monthTitleSize = Math.min(6.25, 63 / months[month].length);
  return `<article class="sheet" aria-label="${title}" style="${palette.style};--month-title-size:${monthTitleSize}cqw">
    <div class="calendar">
      <div class="staple-band" aria-hidden="true"><span class="staple-mark"></span></div>
      <div class="calendar-content">
        <div class="leaf-heading${neighbors ? '' : ' no-adjacent'}">
          ${neighbors ? miniCalendar(year, month - 1) : ''}
          <div class="leaf-title"><h3 class="hero-month">${months[month]}</h3><span class="hero-year">${year}</span></div>
          ${neighbors ? miniCalendar(year, month + 1) : ''}
        </div>
        <table class="main-grid${data.rows.length === 6 ? ' six-weeks' : ''}" aria-label="${title}"><thead><tr>${showWeeks ? '<th class="week" scope="col" aria-label="Semana ISO">Sem.</th>' : ''}${headings}</tr></thead><tbody>${rows}</tbody></table>
      </div>
    </div>
  </article>`;
}

function render() {
  get('logo-controls').hidden = !state.assets.logo;
  get('logo-zoom-value').textContent = `${get('logo-zoom').value} %`;
  const { month, year, view } = state;
  const { scale } = selectedSize();
  const baseLabel = sizeLabel(scaledSize(baseSize, scale));
  const palette = paletteFor(view === 'base' ? 0 : month);
  const leaf = view === 'base' ? '' : monthSheet(month, !mobileLayout.matches, palette);
  get('preview').innerHTML = view === 'leaf' ? leaf : backing(leaf);
  get('stage').dataset.view = view;
  get('month-picker').value = month;
  get('preview-meta').textContent = view === 'base' ? `Base ${year} · ${baseLabel}` : `${months[month]} ${year}`;
  get('preview-base-size').textContent = baseLabel;
  get('preview-leaf-size').textContent = sizeLabel(scaledSize(leafSize, scale));
  document.querySelectorAll('.view-options [data-view]').forEach(button => {
    button.setAttribute('aria-pressed', String(button.dataset.view === view));
  });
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
  if (state.view === 'base') state.view = 'mounted';
  saveDraft();
  render();
  get('announcement').textContent = `Vista previa de ${months[month]} de ${state.year}`;
}

function openNote(day = 1) {
  const { days } = monthData(state.year, state.month);
  get('note-title').textContent = `Nota personalizada · ${months[state.month]}`;
  get('note-day').replaceChildren(...Array.from({ length: days }, (_, i) => new Option(i + 1, i + 1)));
  get('note-day').value = day;
  showNote();
  get('note-dialog').showModal();
  get(mobileLayout.matches ? 'note-day' : 'note-text').focus();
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
  if (state.view === 'base') state.view = 'mounted';
  saveDraft();
  render();
  const dayButton = get('preview').querySelector(`[data-day="${day}"]`);
  (dayButton ?? get('note-button')).focus();
  get('announcement').textContent = note ? 'Nota guardada' : 'Nota eliminada';
}

function printSelection() {
  const size = selectedSize();
  const paper = get('paper').value;
  const margin = Number(get('margin').value);
  const scope = get('scope').value;
  const quantity = get('pdf-copies');
  const copies = quantity.valueAsNumber;
  const includeBase = scope === 'kit' || scope === 'base';
  const included = scope === 'base' ? [] : scope === 'month' ? [state.month] : months.map((_, index) => index);
  const plan = planPdf({ paper, margin, scale: size.scale, includeBase, months: included, copies: quantity.validity.valid ? copies : 1 });
  return { ...plan, size, margin, scope, copies, validQuantity: quantity.validity.valid };
}

function showPrintPlan() {
  const { pages, base, leaf, baseCount, leafCount, size, fits, validQuantity } = printSelection();
  get('pdf-base-size').textContent = sizeLabel(base);
  get('pdf-leaf-size').textContent = sizeLabel(leaf);
  get('download-pdf').disabled = !fits || !validQuantity;
  const summary = get('print-summary');
  summary.classList.toggle('does-not-fit', !fits || !validQuantity);
  if (!validQuantity) {
    summary.textContent = 'Ingresa una cantidad entera de 1 a 100 copias.';
    return;
  }
  if (!fits) {
    summary.textContent = 'La base extra grande no deja espacio para las marcas de corte en A4 con margen de 15 mm. Elige 10 o 12 mm, o papel Carta.';
    return;
  }
  const items = [];
  const basePages = pages.filter(page => page.type === 'base').length;
  const leafPages = pages.length - basePages;
  if (baseCount) items.push(`${baseCount} ${baseCount === 1 ? 'base' : 'bases'} en ${basePages} ${basePages === 1 ? 'página' : 'páginas'}`);
  if (leafCount) items.push(`${leafCount} ${leafCount === 1 ? 'hoja mensual' : 'hojas mensuales'} en ${leafPages} ${leafPages === 1 ? 'página' : 'páginas'}`);
  const tip = size.scale === 1.5 && baseCount > 1 && basePages === baseCount
    ? ' En A4 con margen de 10 mm caben dos bases medianas por página.' : '';
  summary.textContent = `${items.join(' · ')}.${tip}`;
}

function exportPages(pages, base, leaf) {
  const designs = new Map();
  return pages.map(page => {
    const placements = page.placements.map(position => {
      const key = position.month === null ? 'base' : `month-${position.month}`;
      if (!designs.has(key)) designs.set(key, position.month === null ? backing('', true) : monthSheet(position.month, false));
      return { ...position, key, markup: designs.get(key) };
    });
    const start = placements[0].month;
    const end = placements.at(-1).month;
    const range = start === end ? months[start] : `${months[start]} a ${months[end].toLowerCase()}`;
    const title = page.type === 'base'
      ? `Base · ${sizeLabel(base)} · Cartulina · Perfora el punto a ${holeTopMm / 10} cm del borde`
      : `${range} ${state.year} · ${sizeLabel(leaf)}`;
    const last = page.first + placements.length - 1;
    const rangeOnPage = page.first === last ? `${last}` : `${page.first} a ${last}`;
    const label = page.type === 'base' ? 'Bases' : 'Hojas mensuales';
    return { ...page, title, countLabel: `${label} ${rangeOnPage} de ${page.total}`, placements };
  });
}
const dimensions = document.documentElement.style;
dimensions.setProperty('--base-ratio', `${baseSize.width} / ${baseSize.height}`);
dimensions.setProperty('--pad-ratio', `${leafSize.width} / ${leafSize.height}`);
dimensions.setProperty('--pad-top-on-base', `${100 * leafSize.top / baseSize.height}%`);
dimensions.setProperty('--pad-width-on-base', `${100 * leafSize.width / baseSize.width}%`);
dimensions.setProperty('--staple-on-pad', `${100 * leafSize.staple / leafSize.height}%`);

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
get('month-picker').append(...months.map((month, index) => new Option(month, index)));
get('month-picker').addEventListener('change', event => selectMonth(Number(event.target.value)));

const mobilePaneButtons = [...document.querySelectorAll('.mobile-nav [data-pane]')];
function setMobilePane(pane) {
  get('contenido').dataset.pane = pane;
  mobilePaneButtons.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.pane === pane)));
}
mobilePaneButtons.forEach(button => {
  button.addEventListener('click', () => {
    const pane = button.dataset.pane;
    if (get('contenido').dataset.pane === pane) return;
    setMobilePane(pane);
    saveDraft();
    window.scrollTo(0, 0);
    get(pane === 'edit' ? 'edit-title' : 'preview-title').focus({ preventScroll: true });
  });
});
mobileLayout.addEventListener('change', render);

for (const key of assetTypes) {
  get(key).addEventListener('change', event => {
    const [file] = event.target.files;
    if (file) void loadAsset(key, file);
    event.target.value = '';
  });
  get(`remove-${key}`).addEventListener('click', () => {
    assetRequests[key]++;
    replaceAsset(key, undefined);
    saveDraft();
    void saveImage(key, undefined);
    get('image-message').textContent = 'Imagen quitada.';
    get(key).focus();
  });
}

for (const id of ['brand', 'business-phrase', 'phone', 'location', 'custom-color', 'weeks', 'neighbors', 'observances']) {
  get(id).addEventListener('input', render);
}
for (const id of ['backing-shade', 'backing-ornament', 'logo-zoom', 'logo-ratio']) {
  get(id).addEventListener('input', () => {
    if (state.view === 'leaf') state.view = 'mounted';
    render();
  });
}
get('palette').addEventListener('change', event => {
  get('custom-field').hidden = event.target.value !== 'custom';
  render();
});
get('year').addEventListener('input', event => {
  if (!event.target.validity.valid) return;
  state.year = event.target.valueAsNumber;
  saveDraft();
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
document.querySelectorAll('.view-options [data-view]').forEach(button => {
  button.addEventListener('click', () => {
    state.view = button.dataset.view;
    saveDraft();
    render();
  });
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

get('pdf-size').append(...sizes.map(size => new Option(size.name, size.id)));
async function openPdfDialog() {
  await restoredImages;
  showPrintPlan();
  get('pdf-status').hidden = true;
  get('print-dialog').showModal();
  if (mobileLayout.matches) get('pdf-size').focus();
}
get('export').addEventListener('click', openPdfDialog);
get('mobile-export').addEventListener('click', openPdfDialog);
for (const id of ['scope', 'paper', 'margin']) get(id).addEventListener('change', showPrintPlan);
get('pdf-copies').addEventListener('input', showPrintPlan);
get('pdf-size').addEventListener('change', () => {
  render();
  showPrintPlan();
});
for (const id of [...valueSettings, ...toggleSettings]) {
  const input = get(id);
  input.addEventListener(input instanceof HTMLSelectElement ? 'change' : 'input', saveDraft);
}

let exporting = false;
get('print-dialog').addEventListener('cancel', event => {
  if (exporting) event.preventDefault();
});
get('print-form').addEventListener('submit', async event => {
  event.preventDefault();
  if (exporting) return;
  const { pages, base, leaf, size, margin, scope, copies, fits, validQuantity } = printSelection();
  if (!fits || !validQuantity) return;

  const form = event.currentTarget;
  const status = get('pdf-status');
  const controls = [...form.querySelectorAll('input, select, button')];
  const suffix = scope === 'month' ? months[state.month].toLowerCase() : scope === 'base' ? 'base' : scope === 'year' ? 'meses' : 'completo';
  exporting = true;
  controls.forEach(control => { control.disabled = true; });
  status.hidden = false;
  status.textContent = 'Preparando el PDF…';
  try {
    const sizeName = size.name.toLowerCase().replaceAll(' ', '-');
    const quantitySuffix = copies === 1 ? '' : `-${copies}-copias`;
    await downloadPdf(exportPages(pages, base, leaf), margin, `calendario-${state.year}-${sizeName}-${suffix}${quantitySuffix}.pdf`,
      (step, total) => { status.textContent = `Preparando página ${step} de ${total}…`; });
    get('print-dialog').close();
    get('announcement').textContent = 'PDF descargado.';
  } catch (error) {
    status.textContent = 'No se pudo generar el PDF. Vuelve a intentar la descarga.';
    console.error(error);
  } finally {
    exporting = false;
    controls.forEach(control => { control.disabled = false; });
    showPrintPlan();
  }
});
document.body.classList.add('editor-ready');
restoreDraft();
render();
const restoredImages = restoreImages();
