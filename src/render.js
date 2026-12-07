// Core renderer: template rules + header text → finished image.
//
//   const { renderAsset, saveAsset } = require('./src/render');
//   const { buffer } = await renderAsset({ template: 'documentation-1920x1080', header: 'Hello world' });

const fs = require('fs');
const path = require('path');
const sharp = require('sharp');
const { renderText } = require('./text');
const { safeArea, place } = require('./layout');

const ROOT = path.resolve(__dirname, '..');
const resolveAsset = (p) => (path.isAbsolute(p) ? p : path.join(ROOT, p));

function loadTemplate(template) {
  if (template && typeof template === 'object') return template;
  const file = path.join(ROOT, 'templates', `${template}.js`);
  if (!fs.existsSync(file)) {
    const available = fs.readdirSync(path.join(ROOT, 'templates')).filter((f) => !f.startsWith('_')).map((f) => f.replace(/\.js$/, ''));
    throw new Error(`Template "${template}" not found. Available: ${available.join(', ')}`);
  }
  return require(file);
}

function assertFile(file, label) {
  if (!fs.existsSync(file)) throw new Error(`${label} not found: ${path.relative(ROOT, file)}`);
}

function withFile(font) {
  const file = resolveAsset(font.file);
  assertFile(file, 'Font file');
  return { ...font, file };
}

// ── Elements ─────────────────────────────────────────────────────────────────

async function renderBackground({ width, height, background }) {
  if (/^#([0-9a-f]{3,8})$/i.test(background)) {
    return sharp({ create: { width, height, channels: 4, background } }).png().toBuffer();
  }
  const file = resolveAsset(background);
  assertFile(file, 'Background');
  return sharp(file).resize(width, height, { fit: 'cover', position: 'centre' }).png().toBuffer();
}

async function renderLogo(logo) {
  const file = resolveAsset(logo.file);
  assertFile(file, 'Logo');
  const meta = await sharp(file).metadata();
  // Rasterise SVGs at 2× the target size, then scale down, for crisp edges.
  const options = meta.format === 'svg' ? { density: Math.min(2400, 72 * (logo.width / meta.width) * 2) } : {};
  const { data, info } = await sharp(file, options)
    .resize({ width: Math.round(logo.width) })
    .png()
    .toBuffer({ resolveWithObject: true });
  return { image: data, width: info.width, height: info.height };
}

// Figma-style letter spacing: a percentage of the font size.
const trackingPx = (size, percent) => (size * (percent || 0)) / 100;

async function renderTag(tag) {
  const size = tag.font.size;
  const text = await renderText({
    text: tag.text,
    font: withFile(tag.font),
    size,
    color: tag.color,
    lineHeightPx: tag.lineHeight,
    letterSpacingPx: trackingPx(size, tag.letterSpacing),
  });
  // A fixed `size` wins; otherwise the box grows around the text using `padding`.
  const pad = { x: 0, y: 0, ...tag.padding };
  const fixed = tag.size || {};
  const sw = tag.stroke && tag.stroke.width ? tag.stroke.width : 0;
  const width = Math.round(fixed.width || text.width + pad.x * 2);
  const height = Math.round(fixed.height || text.blockHeight + pad.y * 2);
  // `radius` is the outer corner radius (as in Figma); the stroke path sits half a stroke inside it.
  const r = tag.radius === 'pill' ? (height - sw) / 2 : Math.max(0, (tag.radius || 0) - sw / 2);

  // Stroke sits inside the box so the outer size is exactly width × height.
  const box = Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">` +
      `<rect x="${sw / 2}" y="${sw / 2}" width="${width - sw}" height="${height - sw}" rx="${r}" ry="${r}" ` +
      `fill="${tag.fill || 'none'}"${sw ? ` stroke="${tag.stroke.color}" stroke-width="${sw}"` : ''}/></svg>`
  );

  return {
    width,
    height,
    box,
    text,
    // where the text's cap box sits inside the tag box (centred)
    textX: (width - text.width) / 2,
    textY: (height - text.blockHeight) / 2,
  };
}

// Line height for any font size. `lineHeight` is either one number (px at the
// base size, scaled proportionally) or reference points like { 190: 210, 136: 155 },
// with sizes in between (and beyond) following a straight line through them.
function lineHeightAt(lineHeight, size, base) {
  if (lineHeight == null) return Math.round(size * 1.2);
  if (typeof lineHeight === 'number') return lineHeight * (size / base);
  const pts = Object.entries(lineHeight).map(([s, lh]) => [Number(s), Number(lh)]).sort((a, b) => a[0] - b[0]);
  if (pts.length === 1) return pts[0][1] * (size / pts[0][0]);
  let i = pts.findIndex(([s]) => s >= size);
  if (i <= 0) i = i === 0 ? 1 : pts.length - 1; // extrapolate from the nearest pair
  const [[s0, l0], [s1, l1]] = [pts[i - 1], pts[i]];
  return l0 + ((size - s0) * (l1 - l0)) / (s1 - s0);
}

// Builds the header text: the fixed first line ("VS Code") + the copy passed in.
// Returns the full text and the copy on its own (used for file names).
function headerText(header, description) {
  const desc = String(description).replace(/\r/g, '').trim();
  if (!desc) throw new Error('Header text is empty.');
  const first = header.firstLine;
  let rest = first && desc.split('\n')[0].trim() === first ? desc.split('\n').slice(1).join('\n').trim() : desc; // don't add "VS Code" twice
  if (!rest) throw new Error('Header text is empty.');
  // Optional prefix for the second line, e.g. "V" so "1.147" and "v1.147" both become "V1.147".
  const pre = header.secondLinePrefix;
  if (pre) rest = rest.toLowerCase().startsWith(pre.toLowerCase()) ? pre + rest.slice(pre.length) : pre + rest;
  if (!first) return { text: rest, description: rest };
  // No-break spaces keep the first line on one line, however narrow the wrap width gets.
  return { text: `${first.replace(/ /g, '\u00A0')}\n${rest}`, description: rest };
}

/**
 * The header lives in a fixed, invisible container: as tall as `box.lines` lines
 * at the base size (first cap height → last baseline) and `box.width` wide.
 *
 *  - Fits at the base size → set at the base size, growing down from the top margin.
 *  - Otherwise → set at the largest whole-pixel size at which it fits, keeping its
 *    natural line breaks. That nearly always fills the container. When a smaller
 *    size makes the text rewrap into fewer lines, it can't fill it, and
 *    `shrunkAlign` decides where the leftover space goes (see renderAsset).
 */
async function renderHeader(header, description) {
  const { text, description: copy } = headerText(header, description);
  const font = withFile(header.font);
  const base = header.font.size;
  const box = { lines: 3, ...header.box };
  const min = header.minSize || base;

  const render = (size) =>
    renderText({
      text,
      font,
      size,
      color: header.color,
      lineHeightPx: Math.round(lineHeightAt(header.lineHeight, size, base)),
      letterSpacingPx: trackingPx(size, header.letterSpacing),
      align: 'left',
      maxWidth: box.width,
    });

  const full = await render(base);
  const containerHeight = full.capHeight + (box.lines - 1) * full.lineHeightPx;
  const fits = (r) => r.blockHeight <= containerHeight && r.width <= box.width + 1;
  if (fits(full)) return { ...full, shrunk: false, containerHeight, copy };

  const atMin = await render(min);
  if (!fits(atMin)) {
    const problem =
      atMin.width > box.width + 1
        ? `a word is ${atMin.width}px wide at ${min}px (container width ${box.width}px)`
        : `it needs ${atMin.lines} lines even at the minimum size of ${min}px`;
    throw new Error(
      `Header is too long: ${problem}.\n  "${text.replace(/\u00A0/g, ' ').replace(/\n/g, ' / ')}"\n  Shorten it.`
    );
  }
  // Smaller text never needs more room, so a binary search finds the largest size that fits.
  let lo = min, hi = base - 1, best = atMin;
  while (lo < hi) {
    const mid = Math.floor((lo + hi + 1) / 2); // always > lo, so the loop ends
    const r = await render(mid);
    if (fits(r)) { best = r; lo = mid; } else hi = mid - 1;
  }
  return { ...best, shrunk: true, containerHeight, copy };
}

// Picks the tag for one image. A template either has a fixed tag (`text`) or a set
// of `variants` to choose from, e.g. { 'api-reference': 'API REFERENCE', ... }.
// A variant can also be { text, width } if it needs a different box width.
// `choice` matches a variant's key or its label, ignoring case, spaces and dashes.
function resolveTag(template, choice) {
  const rules = template.tag;
  if (!rules) return null;
  const variants = rules.variants;
  if (!variants) {
    if (choice) throw new Error(`The ${template.name} template has a fixed tag ("${rules.text}"), so a tag can't be chosen.`);
    return { key: null, isDefault: true, rules };
  }
  const keys = Object.keys(variants);
  const label = (v) => (typeof v === 'string' ? v : v.text);
  const norm = (str) => String(str).trim().toLowerCase().replace(/[\s_-]+/g, '');
  const defaultKey = rules.default || keys[0];
  const key = choice == null || choice === '' ? defaultKey : keys.find((k) => norm(k) === norm(choice) || norm(label(variants[k])) === norm(choice));
  if (!key) throw new Error(`Unknown tag "${choice}". Use one of: ${keys.join(', ')}.`);
  const v = typeof variants[key] === 'string' ? { text: variants[key] } : variants[key];
  const size = v.width ? { ...rules.size, width: v.width } : rules.size;
  return { key, isDefault: key === defaultKey, rules: { ...rules, text: v.text, size } };
}

// ── Debug overlay ────────────────────────────────────────────────────────────

function debugOverlay(template, area, layout) {
  const { width, height } = template.canvas;
  const rect = (b, color, dash = '') =>
    `<rect x="${b.x + 0.5}" y="${b.y + 0.5}" width="${b.width - 1}" height="${b.height - 1}" fill="none" stroke="${color}" stroke-width="1"${dash ? ` stroke-dasharray="${dash}"` : ''}/>`;
  const shapes = [rect({ x: area.left, y: area.top, width: area.width, height: area.height }, '#00E5FF', '8 6')];
  if (layout.logo) shapes.push(rect(layout.logo, '#FF3DF5'));
  if (layout.tag) shapes.push(rect(layout.tag, '#FF3DF5'));
  if (layout.header) {
    const h = layout.header;
    shapes.push(rect(h.container, '#FFD400', '4 4'));
    shapes.push(rect({ x: h.x, y: h.y, width: h.width, height: h.height }, '#FF3DF5'));
    h.baselines.forEach((y) => shapes.push(`<line x1="${h.x}" x2="${h.x + h.width}" y1="${y + 0.5}" y2="${y + 0.5}" stroke="#FF3B30" stroke-width="1"/>`));
  }
  return Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">${shapes.join('')}</svg>`);
}

// ── Main ─────────────────────────────────────────────────────────────────────

async function renderAsset({ template: templateRef = 'documentation-1920x1080', header, tag: tagChoice, debug = false }) {
  const template = loadTemplate(templateRef);
  const tagPick = resolveTag(template, tagChoice);
  const { width: W, height: H } = template.canvas;
  const area = safeArea(template);
  const layers = [];
  const layout = {};

  const add = (name, input, x, y, w, h) => {
    const left = Math.round(x);
    const top = Math.round(y);
    if (left < 0 || top < 0 || left + w > W || top + h > H) {
      throw new Error(`The ${name} falls outside the ${W}×${H} canvas (at ${left},${top}, ${w}×${h}). Check its anchor, offset and size.`);
    }
    layers.push({ input, left, top });
  };

  const [background, logo, tag, head] = await Promise.all([
    renderBackground(template.canvas),
    template.logo ? renderLogo(template.logo) : null,
    tagPick ? renderTag(tagPick.rules) : null,
    header != null ? renderHeader(template.header, header) : null,
  ]);

  if (logo) {
    const p = place(area, logo.width, logo.height, template.logo.anchor, template.logo.offset);
    add('logo', logo.image, p.x, p.y, logo.width, logo.height);
    layout.logo = { x: Math.round(p.x), y: Math.round(p.y), width: logo.width, height: logo.height };
  }

  if (tag) {
    const p = place(area, tag.width, tag.height, tagPick.rules.anchor, tagPick.rules.offset);
    add('tag', tag.box, p.x, p.y, tag.width, tag.height);
    const t = tag.text;
    add('tag text', t.image, p.x + tag.textX + t.imageOffset.x, p.y + tag.textY + t.imageOffset.y, t.imageSize.width, t.imageSize.height);
    layout.tag = {
      key: tagPick.key,
      text: tagPick.rules.text,
      isDefault: tagPick.isDefault,
      x: Math.round(p.x),
      y: Math.round(p.y),
      width: tag.width,
      height: tag.height,
    };
  }

  if (head) {
    // Container: top = top margin (first cap height), bottom = last baseline of a full container.
    const off = { x: 0, y: 0, ...template.header.offset };
    const box = { x: area.left + off.x, y: area.top + off.y, width: template.header.box.width, height: head.containerHeight };
    const bottomLine = box.y + box.height;
    // The first line sits on the top margin (shrunkAlign 'top', the default).
    // With shrunkAlign 'bottom', shrunk text instead puts its last baseline on the bottom line.
    const x = box.x;
    const alignBottom = template.header.shrunkAlign === 'bottom';
    const y = head.shrunk && alignBottom ? bottomLine - head.blockHeight : box.y;
    add('header', head.image, x + head.imageOffset.x, y + head.imageOffset.y, head.imageSize.width, head.imageSize.height);
    layout.header = {
      copy: head.copy,
      x: Math.round(x),
      y: Math.round(y),
      width: head.width,
      height: head.blockHeight,
      size: head.size,
      lineHeight: head.lineHeightPx,
      lines: head.lines,
      shrunk: head.shrunk,
      container: { x: Math.round(box.x), y: Math.round(box.y), width: box.width, height: Math.round(box.height) },
      baselines: Array.from({ length: head.lines }, (_, i) => Math.round(y + head.capHeight + i * head.lineHeightPx)),
    };
  }

  if (debug) layers.push({ input: debugOverlay(template, area, layout), left: 0, top: 0 });

  const composed = await sharp(background).composite(layers).png().toBuffer();
  const { pipeline, ext } = encode(sharp(composed).flatten({ background: '#000000' }), template.output);
  const buffer = await pipeline.toBuffer();
  return { buffer, ext, layout, template: template.name };
}

function encode(pipeline, output = {}) {
  const format = String(output.format || 'png').toLowerCase();
  if (format === 'jpg' || format === 'jpeg') return { pipeline: pipeline.jpeg({ quality: output.quality || 90, mozjpeg: true }), ext: 'jpg' };
  if (format === 'webp') return { pipeline: pipeline.webp({ quality: output.quality || 90 }), ext: 'webp' };
  return { pipeline: pipeline.png({ compressionLevel: 9 }), ext: 'png' };
}

function slugify(text, max = 60) {
  let slug = String(text)
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  if (slug.length > max) {
    const cut = slug.slice(0, max + 1);
    slug = cut.includes('-') ? cut.slice(0, cut.lastIndexOf('-')) : slug.slice(0, max); // end on a whole word
  }
  return slug || 'asset';
}

/** Render and write to disk. Returns the output path and layout info. */
async function saveAsset({ template = 'documentation-1920x1080', header, tag, name, outDir = 'output', debug = false }) {
  const result = await renderAsset({ template, header, tag, debug });
  const dir = path.resolve(ROOT, outDir, result.template);
  fs.mkdirSync(dir, { recursive: true });
  const copy = result.layout.header ? result.layout.header.copy : header;
  // A non-default tag adds its name, e.g. tree-view-api-documentation.png, so both versions can sit side by side.
  const t = result.layout.tag;
  const suffix = t && !t.isDefault ? `-${t.key}` : '';
  const file = path.join(dir, `${name || slugify(copy) + suffix}${debug ? '.debug' : ''}.${result.ext}`);
  fs.writeFileSync(file, result.buffer);
  return { file, layout: result.layout };
}

module.exports = { renderAsset, saveAsset, loadTemplate, slugify };
