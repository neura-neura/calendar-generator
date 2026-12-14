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

function marks(pdf, { x, y, width, height }) {
  const length = 1.6;
  for (const [horizontal, directionX] of [[x, -1], [x + width, 1]]) {
    for (const [vertical, directionY] of [[y, -1], [y + height, 1]]) {
      pdf.line(horizontal, vertical, horizontal + length * directionX, vertical);
      pdf.line(horizontal, vertical, horizontal, vertical + length * directionY);
    }
  }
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

async function capture(host, markup, { width, height }) {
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
  const png = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
  canvas.width = 1;
  canvas.height = 1;
  if (!png) throw new Error('No se pudo convertir la pieza en una imagen.');
  return new Uint8Array(await png.arrayBuffer());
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
  const pdf = new jsPDF({ unit: 'mm', format: format(pages[0]), orientation: orientation(pages[0]), compress: true });
  pdf.setProperties({ title: filename.replace(/\.pdf$/, '') });
  pdf.viewerPreferences({ PrintScaling: 'None' });

  const host = document.createElement('div');
  host.className = 'pdf-capture';
  host.setAttribute('aria-hidden', 'true');
  document.body.append(host);
  const images = new Map();
  try {
    for (const [index, page] of pages.entries()) {
      if (index) pdf.addPage(format(page), orientation(page));
      updateProgress(index + 1, pages.length);
      heading(pdf, page, margin);
      for (const placement of page.placements) {
        const { key, markup, x, y, width, height } = placement;
        if (!images.has(key)) images.set(key, await capture(host, markup, placement));
        pdf.addImage(images.get(key), 'PNG', x, y, width, height, key, 'FAST');
        marks(pdf, placement);
      }
    }
    download(pdf.output('blob'), filename);
  } finally {
    host.remove();
  }
}
