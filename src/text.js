// Text rendering with stable typographic metrics.
//
// sharp renders text through Pango and crops the result to the visible ink, so
// "Hello" and "hello" come back at different heights. To position text by
// baseline and cap height (and keep layouts identical from header to header),
// each block is rendered between two invisible "H" lines. They are fully
// transparent but still count toward the crop, which pins the image's top to a
// known cap height and its bottom to a known baseline.

const sharp = require('sharp');

const DPI = 72; // at 72 dpi, 1pt = 1px, so every size below is in pixels
const STRUT = '<span fgalpha="1">H</span>';

const capHeightCache = new Map();
const checkedFonts = new Set();

function escapeMarkup(str) {
  return String(str).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function spanAttrs({ font, color, lineHeightPx, letterSpacing }) {
  const attrs = [
    `font_weight="${font.weight || 400}"`,
    font.italic ? 'font_style="italic"' : '',
    color ? `foreground="${color}"` : '',
    lineHeightPx ? `line_height="${Math.round(lineHeightPx * 1024)}"` : '',
    letterSpacing ? `letter_spacing="${Math.round(letterSpacing * 1024)}"` : '',
  ];
  return attrs.filter(Boolean).join(' ');
}

async function rasterize({ markup, font, size, width, align }) {
  return sharp({
    text: {
      text: markup,
      font: `${font.family} ${size}`,
      fontfile: font.file,
      dpi: DPI,
      rgba: true,
      wrap: 'word',
      align: align === 'center' ? 'centre' : align || 'left',
      ...(width ? { width: Math.round(width) } : {}),
    },
  })
    .raw()
    .toBuffer({ resolveWithObject: true });
}

// If the family name doesn't match the font file, Pango silently falls back to a
// system font. To catch that, render "<family>, monospace" and "<family>, serif":
// if the family isn't found, each falls back and matches a render of a family
// that can't exist. A real font can't look like both the monospace and the serif
// fallback, so this also works when the font happens to be a system default.
// If the machine has no distinct fallback fonts (e.g. a bare container), the
// check can't tell and only warns.
const same = (a, b) => a.info.width === b.info.width && a.info.height === b.info.height && a.data.equals(b.data);

async function checkFont(font) {
  const key = `${font.file}|${font.family}|${font.weight}|${font.italic}`;
  if (checkedFonts.has(key)) return;
  const sample = `<span ${spanAttrs({ font })}>Hamburgefonstiv 0123</span>`;
  const render = (family) => rasterize({ markup: sample, font: { ...font, family }, size: 40 });
  const [realMono, realSerif, mono, serif] = await Promise.all([
    render(`${font.family}, monospace`),
    render(`${font.family}, serif`),
    render('NoSuchFont-x9q, monospace'),
    render('NoSuchFont-x9q, serif'),
  ]);
  if (same(realMono, mono) && same(realSerif, serif)) {
    const message =
      `Font "${font.family}" (weight ${font.weight}) wasn't found in ${font.file}, so a system font would be used instead.\n` +
      `Check that "family" is the font's exact family name and "weight" matches the file.`;
    if (!same(mono, serif)) throw new Error(message);
    console.warn(`⚠ Couldn't verify font "${font.family}" on this machine (no fallback fonts installed). Check the output.`);
  }
  checkedFonts.add(key);
}

async function capHeight(font, size) {
  const key = `${font.file}|${font.family}|${font.weight}|${font.italic}|${size}`;
  if (!capHeightCache.has(key)) {
    const { info } = await rasterize({ markup: `<span ${spanAttrs({ font })}>H</span>`, font, size });
    capHeightCache.set(key, info.height);
  }
  return capHeightCache.get(key);
}

/**
 * Render a block of text and return it cropped to its visible ink, plus the
 * metrics needed to place it by cap height and baseline.
 *
 * Returned coordinates are relative to the block's "cap box": x = 0 is the
 * left edge of the visible ink, y = 0 is the cap height of the first line, and
 * y = blockHeight is the baseline of the last line.
 */
async function renderText({ text, font, size, color, lineHeightPx, letterSpacingPx = 0, align = 'left', maxWidth }) {
  if (!text || !String(text).trim()) throw new Error('Text is empty.');
  await checkFont(font);

  const lh = Math.round(lineHeightPx || size * 1.2);
  const cap = await capHeight(font, size);
  const attrs = spanAttrs({ font, color, lineHeightPx: lh, letterSpacing: letterSpacingPx });
  const body = escapeMarkup(String(text).trim());
  const markup = `<span ${attrs}>${STRUT}\n${body}\n${STRUT}</span>`;

  const { data, info } = await rasterize({ markup, font, size, width: maxWidth, align });

  // Image top = cap height of the top strut; image bottom = baseline of the bottom strut.
  const lines = Math.round((info.height - cap) / lh) - 1;
  const firstCapTop = lh; // the first real line starts one line below the strut

  // Find the visible ink (the struts are fully transparent).
  let minX = Infinity, minY = Infinity, maxX = -1, maxY = -1;
  for (let y = 0; y < info.height; y++) {
    const row = y * info.width * 4;
    for (let x = 0; x < info.width; x++) {
      if (data[row + x * 4 + 3] > 0) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  if (maxX < 0) throw new Error(`Nothing visible was rendered for "${text}".`);

  const inkWidth = maxX - minX + 1;
  const inkHeight = maxY - minY + 1;
  const image = await sharp(data, { raw: { width: info.width, height: info.height, channels: 4 } })
    .extract({ left: minX, top: minY, width: inkWidth, height: inkHeight })
    .png()
    .toBuffer();

  return {
    image,
    lines,
    size,
    lineHeightPx: lh,
    capHeight: cap,
    width: inkWidth,                       // visible width of the widest line
    blockHeight: cap + (lines - 1) * lh,   // first cap height → last baseline
    imageOffset: { x: 0, y: minY - firstCapTop }, // where the cropped image sits in the cap box
    imageSize: { width: inkWidth, height: inkHeight },
  };
}

module.exports = { renderText, checkFont, capHeight };
