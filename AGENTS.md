# Generating social images

This repo renders 1920×1080 PNG social images. Never edit templates, assets, or
layout values. Only pass the inputs below.

## Inputs to ask the developer for

- **Template**: "Documentation" or "New Release".
- **Documentation**: the description (the text under "VS Code") and the tag:
  `api-reference` (default) or `documentation`.
- **New Release**: the version number only (e.g. `1.147`).

Do not ask for anything else. If an input is missing, ask for it rather than guessing.

## Steps

1. If `node_modules/` doesn't exist, run `npm ci` (requires Node.js 20.9+).
2. Render:
   - Documentation, API REFERENCE tag:
     `npm run render -- "<description>"`
   - Documentation, DOCUMENTATION tag:
     `npm run render -- --tag documentation "<description>"`
   - New Release:
     `npm run release -- "<version>"`
3. Check the command printed a line starting with `✓` and the file path.
4. Report the output file path to the developer.
   - Documentation → `output/documentation-1920x1080/<slug>.png`
     (`<slug>-documentation.png` when the DOCUMENTATION tag is used),
     e.g. `tree-view-api.png`
   - New Release → `output/new-release-1920x1080/v<version>.png` with dots
     replaced by hyphens, e.g. `v1-147.png`

## Errors

- "shorter copy" error: the description is too long. Ask the developer for a
  shorter one; do not shorten it yourself.
- Unknown tag error: ask the developer to choose `api-reference` or
  `documentation`.
- Don't use `--debug` for final images. It draws layout guides on top.

## Without a local setup

Developers can also render from GitHub: **Actions → Render social image → Run
workflow**, fill in the form, and download the PNG from the run's artifacts.
