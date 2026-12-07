# Social templates

Renders social media images from fixed template rules plus one line of copy.
"VS Code" is always the first line; you pass only what goes under it. Everything
else (background, margins, tag, logo, type rules) comes from the template.

Templates:

| Template | You pass | Example |
|----------|----------|---------|
| `documentation-1920x1080` (default) | the description, and optionally the tag | `"Tree View API"`, with tag `api-reference` (default) or `documentation` |
| `new-release-1920x1080` | the version number | `"1.147"`, `"v1.147"` or `"V1.147"` all give **V1.147** |

Built with Node.js and [sharp](https://sharp.pixelplumbing.com/). It runs in a
terminal, with no browser.

## Setup

```bash
npm install          # needs Node.js 20.9 or newer
```

## Usage

```bash
# Documentation, API REFERENCE tag → output/documentation-1920x1080/tree-view-api.png
npm run render -- "Tree View API"

# Documentation, DOCUMENTATION tag → output/documentation-1920x1080/tree-view-api-documentation.png
npm run render -- --tag documentation "Tree View API"

# New Release → output/new-release-1920x1080/v1-147.png
npm run release -- "1.147"

# several at once, from a JSON list (add --template for New Release)
npm run render -- --batch headers.example.json

# same image with layout guides drawn on top (for checking)
npm run debug -- "Tree View API"
npm run release -- --debug "1.147"
```

Options: `--template <name>`, `--tag <name>` (Documentation only), `--out <dir>`,
`--name <file>` (single render), `--debug`. Put `\n` in a description to force a
line break.

`--tag` accepts `api-reference` or `documentation` (or the label itself, in any
case). Anything else is rejected with the list of options. Images with the
DOCUMENTATION tag get `-documentation` added to their file name, so both
versions of the same description can sit side by side.

A batch file is a JSON array of strings, or objects with a tag and/or a custom
file name. An item's own `tag` wins over `--tag` on the command line:

```json
[
  "Tree View API",
  { "header": "Tree View API", "tag": "documentation" },
  { "header": "Webview API\nSecurity", "name": "webview-security" }
]
```

From code:

```js
const { renderAsset, saveAsset } = require('./src/render');

const { buffer, layout } = await renderAsset({
  template: 'documentation-1920x1080',
  header: 'Tree View API',
  tag: 'documentation',               // optional; Documentation template only
});
// or write straight to disk:
await saveAsset({ template: 'documentation-1920x1080', header: 'Tree View API', outDir: 'output' });
```

`layout.header` reports the size, line count and position that were used.

## The rules

Rules shared by every template live in `templates/_shared-1920x1080.js`, so a
change there applies to both. Each template file lists only what's different.
Units follow Figma: px for sizes and line height, % for letter spacing.

Shared:

| Element    | Rule |
|------------|------|
| Canvas     | 1920 × 1080, PNG |
| Margins    | 80px on every side |
| Header     | "VS Code" + your copy. Inter SemiBold 190px, #D5DFED, −2% letter spacing. Line height 210 at 190px and 155 at 136px, with a straight line through those for other sizes. Shrinks to fit, see below |
| Tag        | 70px tall, 1.5px inside stroke, 5px corner radius, no fill. DejaVu Sans Mono 42px, 3% letter spacing, text centred. Bottom-left on the margins |
| Logo       | 100 × 100. Bottom-right, nudged 6px right and 13px down from the margin corner (optical alignment) |

Per template:

|                | Documentation | New Release |
|----------------|---------------|-------------|
| Background     | `assets/documentation/background.png` | `assets/new-release/background.png` |
| Logo           | `assets/documentation/logo.svg` (colour) | `assets/new-release/logo.svg` (white) |
| Tag            | API REFERENCE (default) or DOCUMENTATION, chosen per image; 382px wide, #D5DFED | NEW RELEASE (fixed), 330px wide, #FFFFFF |
| Second line    | the description | "V" + version number |

### How the header fits

The header sits in an invisible container that never changes size. Its top is
the top margin, where the capitals of the first line sit. Its bottom is the
baseline of line 3 at 190px (y = 639). It spans the full width between the
margins.

- **The first line always sits on the top margin**, so the margin looks the same
  on every image.
- **Fits in 3 lines at 190px:** set at 190px. New Release headers (VS Code +
  version) are always 2 lines at 190px.
- **Longer:** set at the largest whole-pixel size at which the last baseline stays
  on or above y = 639, keeping the text's natural line breaks. Most long headers
  fill the container (4 lines at 134px, 5 lines at 103px). Some rewrap into fewer
  lines as they shrink and leave space below; that is expected.
- **Doesn't fit even at 100px** (`minSize`): the render fails with a message
  asking for shorter copy. In a batch, the other images still render and the
  command exits with an error code.

### Positioning conventions

Text is placed by its cap height and baseline, not by a text box, so it doesn't
shift with the letters used. The tag text is centred between its cap height and
baseline. The tag stroke is drawn inside the box, so the box's outer size is
exactly its set size (382 × 70 for Documentation, 330 × 70 for New Release).

## Assets

| File | Notes |
|------|-------|
| `assets/documentation/background.png`, `assets/new-release/background.png` | Backgrounds, 1920 × 1080 |
| `assets/documentation/logo.svg`, `assets/new-release/logo.svg` | Logos, 100 × 100 SVG (rendered at 2× and scaled down for clean edges) |
| `assets/fonts/Inter-SemiBold.otf` | Inter 4.0, SIL Open Font License (see `LICENSE-Inter.txt`) |
| `assets/fonts/DejaVuSansMono.ttf` | DejaVu Sans Mono, free licence (see `LICENSE-DejaVu.txt`) |

The template's `family` must be the font's exact family name. If it doesn't
match the file, the renderer stops with an error instead of quietly using a
system font.

## Adding a template or size

- **Another tag option:** add it to `variants` in the template's `tag` rules. A
  label longer than 13 characters needs its own width, for example
  `{ text: 'GETTING STARTED', width: 435 }`.
- **Another 1920 × 1080 template:** copy `new-release-1920x1080.js`, change the
  name, background, logo and tag, and add its assets under `assets/<name>/`.
  It picks up the shared rules automatically.
- **Another size:** copy `_shared-1920x1080.js` (for example to
  `_shared-1080x1080.js`), change the values, and point the new templates at it.

Render with `--template <file name without .js>`.

## Project layout

```
src/cli.js        command line
src/render.js     layout: background, logo, tag, header container
src/text.js       text rendering and measuring (baselines, cap height, font check)
src/layout.js     margin and anchor maths
templates/        _shared-1920x1080.js (common rules) + one file per template
assets/           one folder per template (background, logo) + fonts
```
