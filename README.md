# Social templates

Templates:

| Template | You pass | Example |
|----------|----------|---------|
| `documentation-1920x1080` (default) | the description, and the tag | tag `api-reference` or `documentation` |
| `new-release-1920x1080` | the version number | `"1.147" |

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

## Project layout

```
src/cli.js        command line
src/render.js     layout: background, logo, tag, header container
src/text.js       text rendering and measuring (baselines, cap height, font check)
src/layout.js     margin and anchor maths
templates/        _shared-1920x1080.js (common rules) + one file per template
assets/           one folder per template (background, logo) + fonts
```
