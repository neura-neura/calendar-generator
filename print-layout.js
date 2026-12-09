export const baseSize = { width: 90, height: 120, holeTop: 5 };
export const leafSize = { width: 70, height: 65, top: 52, staple: 5 };
// Keep the existing IDs so saved projects retain the same physical dimensions.
export const sizes = [
  { id: 'mediano', name: 'Chico', scale: 1.25 },
  { id: 'grande', name: 'Mediano', scale: 1.5 },
  { id: 'extra-grande', name: 'Grande', scale: 1.75 },
  { id: 'gigante', name: 'Extra grande', scale: 2 },
];

const paperSizes = { letter: [215.9, 279.4], a4: [210, 297] };
const gap = 4;
const trimClearance = 2;
const headingHeight = 5;
const toCentimeters = new Intl.NumberFormat('es-MX', { maximumFractionDigits: 3 });

export function scaledSize(piece, scale) {
  return { width: piece.width * scale, height: piece.height * scale };
}

export function sizeLabel({ width, height }) {
  return `${toCentimeters.format(width / 10)} × ${toCentimeters.format(height / 10)} cm`;
}

function gridFor(paper, piece, margin) {
  const [width, height] = paper;
  const usableWidth = width - 2 * margin - 2 * trimClearance;
  const usableHeight = height - 2 * margin - 2 * trimClearance - headingHeight;
  const columns = Math.floor((usableWidth + gap) / (piece.width + gap));
  const rows = Math.floor((usableHeight + gap) / (piece.height + gap));
  return { width, height, columns, capacity: columns * rows };
}

export function planPdf({ paper, margin, scale, includeBase, months }) {
  const portrait = paperSizes[paper];
  const landscape = [...portrait].reverse();
  const base = scaledSize(baseSize, scale);
  const leaf = scaledSize(leafSize, scale);
  const baseGrid = gridFor(portrait, base, margin);
  const uprightLeaves = gridFor(portrait, leaf, margin);
  const sidewaysPaper = gridFor(landscape, leaf, margin);
  const leafGrid = Math.min(sidewaysPaper.capacity, months.length) > Math.min(uprightLeaves.capacity, months.length)
    ? sidewaysPaper : uprightLeaves;
  if ((includeBase && !baseGrid.capacity) || (months.length && !leafGrid.capacity)) {
    return { pages: [], base, leaf, monthsPerPage: 0, fits: false };
  }

  const pages = [];
  if (includeBase) pages.push({ type: 'base', ...baseGrid, placements: placements(baseGrid, base, [null], margin) });
  for (let start = 0; start < months.length; start += leafGrid.capacity) {
    const batch = months.slice(start, start + leafGrid.capacity);
    pages.push({ type: 'leaf', ...leafGrid, placements: placements(leafGrid, leaf, batch, margin) });
  }
  return { pages, base, leaf, monthsPerPage: Math.min(leafGrid.capacity, months.length), fits: true };
}

function placements(page, piece, items, margin) {
  const columns = Math.min(page.columns, items.length);
  const yStart = margin + trimClearance + headingHeight;
  return items.map((month, index) => {
    const row = Math.floor(index / columns);
    const inRow = Math.min(columns, items.length - row * columns);
    const occupiedWidth = inRow * piece.width + (inRow - 1) * gap;
    return {
      month, ...piece,
      x: (page.width - occupiedWidth) / 2 + (index % columns) * (piece.width + gap),
      y: yStart + row * (piece.height + gap),
    };
  });
}
