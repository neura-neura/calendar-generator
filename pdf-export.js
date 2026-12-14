const vendorPath = path => new URL(`./vendor/${path}`, import.meta.url).href;
const pixelsPerMillimeter = 96 / 25.4;
const resolution = 300;
let libraries;

function loadScript(file) {
  return new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = vendorPath(file);
    script.onload = resolve;
    script.onerror = () => {
      script.remove();
      reject(new Error(`No se pudo cargar ${file}`));
    };
    document.head.append(script);
  });
}

function loadLibraries() {
  libraries ??= Promise.all([
    window.jspdf?.jsPDF || loadScript('jspdf-4.2.1.js'),
    window.htmlToImage?.toCanvas || loadScript('html-to-image-1.11.13.js'),
  ]).catch(error => {
    libraries = undefined;
    throw error;
  });
  return libraries;
}

function marks(context, { x, y, width, height }) {
  const length = 1.6;
  context.beginPath();
  for (const [horizontal, directionX] of [[x, -1], [x + width, 1]]) {
    for (const [vertical, directionY] of [[y, -1], [y + height, 1]]) {
      context.moveTo(horizontal + length * directionX, vertical);
      context.lineTo(horizontal, vertical);
      context.lineTo(horizontal, vertical + length * directionY);
    }
  }
  context.stroke();
}

function heading(pdf, page, margin) {
  const end = page.width - margin - .2;
  const start = end - 50;
  const y = margin + .25;
  pdf.setDrawColor(32).setTextColor(32).setLineWidth(.16);
  pdf.setFont('helvetica', 'bold').setFontSize(8).text(page.title, margin + .2, y + 2);
  pdf.setFont('helvetica', 'normal').setFontSize(6.5).setTextColor(90).text(page.countLabel, margin + .2, y + 4.65);
  pdf.line(start, y, end, y);
  pdf.line(start, y, start, y + 2.4);
  pdf.line(end, y, end, y + 2.4);
  pdf.setFontSize(7).setTextColor(32).text('5 cm · Tamaño real (100 %)', (start + end) / 2, y + 3.2, { align: 'center' });
}

function encode(canvas, format, quality) {
  return new Promise((resolve, reject) => {
    canvas.toBlob(blob => {
      if (blob) resolve(blob);
      else reject(new Error('No se pudo convertir el diseño en una imagen.'));
    }, format, quality);
  });
}

async function capture(host, markup, { pieceWidth: width, pieceHeight: height }) {
  host.innerHTML = markup;
  const piece = host.firstElementChild;
  const size = { width: width * pixelsPerMillimeter, height: height * pixelsPerMillimeter };
  Object.assign(piece.style, { width: `${size.width}px`, height: `${size.height}px` });
  await Promise.all([...piece.querySelectorAll('img')].map(image => image.decode()));
  const background = piece.querySelector('.base-bg');
  const backgroundColor = background && getComputedStyle(piece).backgroundColor;
  if (background) {
    // Keep the full-bleed photo independent of the SVG snapshot's layer handling.
    background.remove();
    piece.style.backgroundColor = 'transparent';
  }
  const canvas = await window.htmlToImage.toCanvas(piece, {
    ...size,
    pixelRatio: resolution / 96,
    skipFonts: true,
  });
  if (background) {
    const factor = Math.max(canvas.width / background.naturalWidth, canvas.height / background.naturalHeight);
    const drawWidth = background.naturalWidth * factor;
    const drawHeight = background.naturalHeight * factor;
    const context = canvas.getContext('2d');
    context.globalCompositeOperation = 'destination-over';
    context.drawImage(background, (canvas.width - drawWidth) / 2, (canvas.height - drawHeight) / 2, drawWidth, drawHeight);
    context.fillStyle = backgroundColor;
    context.fillRect(0, 0, canvas.width, canvas.height);
  }
  const png = await encode(canvas, 'image/png');
  canvas.width = 1;
  canvas.height = 1;
  return png;
}

async function renderPrintPage(host, page, pieces) {
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(page.width * resolution / 25.4);
  canvas.height = Math.round(page.height * resolution / 25.4);
  const context = canvas.getContext('2d', { alpha: false });
  context.fillStyle = '#fff';
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.scale(canvas.width / page.width, canvas.height / page.height);
  context.lineWidth = .16;
  context.strokeStyle = '#202020';
  context.imageSmoothingQuality = 'high';
  const bitmaps = new Map();
  try {
    for (const position of page.placements) {
      const { key, markup, x, y, turned, pieceWidth, pieceHeight } = position;
      if (!pieces.has(key)) pieces.set(key, await capture(host, markup, position));
      if (!bitmaps.has(key)) bitmaps.set(key, await createImageBitmap(pieces.get(key)));
      context.save();
      context.translate(x + (turned ? position.width : 0), y);
      if (turned) context.rotate(Math.PI / 2);
      context.drawImage(bitmaps.get(key), 0, 0, pieceWidth, pieceHeight);
      context.restore();
      marks(context, position);
    }
    const jpeg = await encode(canvas, 'image/jpeg', .96);
    return new Uint8Array(await jpeg.arrayBuffer());
  } finally {
    for (const bitmap of bitmaps.values()) bitmap.close();
    canvas.width = 1;
    canvas.height = 1;
  }
}

function download(blob, filename) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

export async function downloadPdf(pages, margin, filename, updateProgress) {
  await loadLibraries();
  const { jsPDF } = window.jspdf;
  const format = page => [page.width, page.height];
  const orientation = page => page.width > page.height ? 'landscape' : 'portrait';
  const pdf = new jsPDF({ unit: 'mm', format: format(pages[0]), orientation: orientation(pages[0]), compress: true, putOnlyUsedFonts: true });
  pdf.setProperties({ title: filename.replace(/\.pdf$/, '') });
  pdf.viewerPreferences({ PrintScaling: 'None' });

  const host = document.createElement('div');
  host.className = 'pdf-capture';
  host.setAttribute('aria-hidden', 'true');
  document.body.append(host);
  const pieces = new Map();
  const layouts = new Map();
  try {
    for (const [index, page] of pages.entries()) {
      if (index) pdf.addPage(format(page), orientation(page));
      updateProgress(index + 1, pages.length);
      const signature = JSON.stringify([page.width, page.height, page.placements.map(({ key, x, y, turned }) => [key, x, y, turned])]);
      if (!layouts.has(signature)) {
        const data = await renderPrintPage(host, page, pieces);
        layouts.set(signature, { data, alias: `print-page-${layouts.size}` });
      }
      const { data, alias } = layouts.get(signature);
      pdf.addImage(data, 'JPEG', 0, 0, page.width, page.height, alias);
      heading(pdf, page, margin);
    }
    download(pdf.output('blob'), filename);
  } finally {
    host.remove();
  }
}
