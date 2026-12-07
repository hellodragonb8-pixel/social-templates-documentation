// ─────────────────────────────────────────────────────────────────────────────
//  Template: Documentation, 1920 × 1080
//
//  Uses the shared rules in _shared-1920x1080.js. Only the differences are here.
//  Per render you pass the description that goes under "VS Code", and optionally
//  which tag to show (API REFERENCE by default, or DOCUMENTATION).
// ─────────────────────────────────────────────────────────────────────────────

const shared = require('./_shared-1920x1080');

module.exports = {
  ...shared,
  name: 'documentation-1920x1080',

  canvas: { ...shared.canvas, background: 'assets/documentation/background.png' },

  tag: {
    ...shared.tag,
    size: { ...shared.tag.size, width: 382 },
    // Choose per image with --tag (or "tag" in a batch list). The first is the default.
    // Both labels are 13 characters in a monospace font, so both fit the 382px box.
    // A longer label would need its own width: { text: 'GETTING STARTED', width: 435 }.
    variants: {
      'api-reference': 'API REFERENCE',
      documentation: 'DOCUMENTATION',
    },
  },

  logo: { ...shared.logo, file: 'assets/documentation/logo.svg' },
};
