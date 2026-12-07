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
case). Anything else is rejected with the list of options. 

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

### From GitHub (no local setup)

Go to **Actions → Render social image → Run workflow**. Choose the template,
then fill in the description and tag (Documentation) or the version number (New
Release). When the run finishes, download the PNG from the run's **Artifacts**.

AI agents working in this repo follow [AGENTS.md](AGENTS.md).

## Assets

| File | Notes |
|------|-------|
| `assets/documentation/background.png`, `assets/new-release/background.png` | Backgrounds, 1920 × 1080 |
| `assets/documentation/logo.svg`, `assets/new-release/logo.svg` | Logos, 100 × 100 SVG (rendered at 2× and scaled down for clean edges) |
| `assets/fonts/Inter-SemiBold.otf` | Inter 4.0, SIL Open Font License (see `LICENSE-Inter.txt`) |
| `assets/fonts/DejaVuSansMono.ttf` | DejaVu Sans Mono, free licence (see `LICENSE-DejaVu.txt`) |


## Project layout

```
src/cli.js        command line
src/render.js     layout: background, logo, tag, header container
src/text.js       text rendering and measuring (baselines, cap height, font check)
src/layout.js     margin and anchor maths
templates/        _shared-1920x1080.js (common rules) + one file per template
assets/           one folder per template (background, logo) + fonts
```
