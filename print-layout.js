export const baseSize = { width: 90, height: 120 };
export const leafSize = { width: 70, height: 65, top: 50.5, staple: 5 };
// Keep the existing IDs so saved projects retain the same physical dimensions.
export const sizes = [
  { id: 'mediano', name: 'Chico', scale: 1.25 },
  { id: 'grande', name: 'Mediano', scale: 1.5 },
  { id: 'extra-grande', name: 'Grande', scale: 1.75 },
  { id: 'gigante', name: 'Extra grande', scale: 2 },
];

const paperSizes = { letter: [215.9, 279.4], a4: [210, 297] };
// Leave room for opposing 1.6 mm crop marks with space between them.
const gap = 3.4;
const trimClearance = 1.7;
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

function bestGrid(paper, piece, margin, count) {
  const landscape = [...paper].reverse();
  const turned = { width: piece.height, height: piece.width };
  const options = [
    { ...gridFor(paper, piece, margin), turned: false },
    { ...gridFor(paper, turned, margin), turned: true },
    { ...gridFor(landscape, piece, margin), turned: false },
    { ...gridFor(landscape, turned, margin), turned: true },
  ];
  return options.reduce((best, next) => {
    // Prefer the first orientation when the total paper count is the same.
    const sheetCount = grid => grid.capacity ? Math.ceil(count / grid.capacity) : Infinity;
    return sheetCount(next) < sheetCount(best) ? next : best;
  });
}

export function planPdf({ paper, margin, scale, includeBase, months, copies = 1 }) {
  const base = scaledSize(baseSize, scale);
  const leaf = scaledSize(leafSize, scale);
  const baseCount = includeBase ? copies : 0;
  const leafCount = months.length * copies;
  const baseGrid = bestGrid(paperSizes[paper], base, margin, baseCount);
  const leafGrid = bestGrid(paperSizes[paper], leaf, margin, leafCount);
  if ((baseCount && !baseGrid.capacity) || (leafCount && !leafGrid.capacity)) {
    return { pages: [], base, leaf, fits: false };
  }

  const sections = [
    { type: 'base', grid: baseGrid, piece: base, items: Array(baseCount).fill(null) },
    { type: 'leaf', grid: leafGrid, piece: leaf, items: months.flatMap(month => Array(copies).fill(month)) },
  ];
  const pages = sections.flatMap(({ type, grid, piece, items }) => {
    const result = [];
    for (let start = 0; start < items.length; start += grid.capacity) {
      const batch = items.slice(start, start + grid.capacity);
      result.push({ type, ...grid, first: start + 1, total: items.length, placements: placements(grid, piece, batch, margin) });
    }
    return result;
  });
  return { pages, base, leaf, baseCount, leafCount, fits: true };
}

function placements(page, piece, items, margin) {
  const columns = Math.min(page.columns, items.length);
  const yStart = margin + trimClearance + headingHeight;
  const width = page.turned ? piece.height : piece.width;
  const height = page.turned ? piece.width : piece.height;
  return items.map((month, index) => {
    const row = Math.floor(index / columns);
    const inRow = Math.min(columns, items.length - row * columns);
    const occupiedWidth = inRow * width + (inRow - 1) * gap;
    return {
      month, width, height, turned: page.turned, pieceWidth: piece.width, pieceHeight: piece.height,
      x: (page.width - occupiedWidth) / 2 + (index % columns) * (width + gap),
      y: yStart + row * (height + gap),
    };
  });
}
