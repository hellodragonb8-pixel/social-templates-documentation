// ─────────────────────────────────────────────────────────────────────────────
//  Shared rules for every 1920 × 1080 template
//
//  Margins, type, the header container, tag style and logo placement live here,
//  so a change in this file applies to all templates. Each template file
//  (documentation-…, new-release-…) adds only what's different: background,
//  logo file, tag text and width, and anything it overrides.
//
//  Units follow Figma: px for sizes and line height, % for letter spacing.
//  File paths are relative to the project folder.
// ─────────────────────────────────────────────────────────────────────────────

module.exports = {
  canvas: {
    width: 1920,
    height: 1080,
  },

  // ── Margins ────────────────────────────────────────────────────────────────
  margin: 80,

  // ── Header ─────────────────────────────────────────────────────────────────
  // "VS Code" is always the first line; the copy you pass starts on the next line.
  //
  // The header lives in an invisible container that never changes size:
  //   top    = the top margin (cap height of the first line)
  //   bottom = the baseline of line 3 at full size (80 + cap height + 2 × 210 = 639)
  //   width  = the full width between the margins
  //
  // The first line always sits on the top margin, so the margin never changes.
  // Fits at 190px → set at 190px.
  // Doesn't fit   → set at the largest size at which its last baseline stays on
  //                 or above the bottom line, keeping its natural line breaks.
  header: {
    firstLine: 'VS Code',
    font: {
      file: 'assets/fonts/Inter-SemiBold.otf',
      family: 'Inter',
      weight: 600,
      size: 190,
    },
    color: '#D5DFED',
    letterSpacing: -2,              // % of font size, at every size
    // Line height at your two reference sizes. Sizes in between follow a
    // straight line through these points (about size + 19px).
    lineHeight: { 190: 210, 136: 155 },
    box: { lines: 3, width: 1760 },
    // Where shrunk text sits if it doesn't fill the container:
    //   'top'    → first line on the top margin, any space below (chosen)
    //   'bottom' → last baseline on the bottom line, any space above
    shrunkAlign: 'top',
    // Never smaller than this. Text that still doesn't fit fails with a
    // message asking for shorter copy.
    minSize: 100,
    offset: { x: 0, y: 0 },
  },

  // ── Tag ────────────────────────────────────────────────────────────────────
  // Fixed size per template (each sets its own text and width); text centred
  // (cap height to baseline) inside it. Bottom edge on the 80px margin.
  tag: {
    anchor: 'bottom-left',
    offset: { x: 0, y: 0 },
    size: { height: 70 },
    font: {
      file: 'assets/fonts/DejaVuSansMono.ttf',
      family: 'DejaVu Sans Mono',
      weight: 400,
      size: 42,
    },
    letterSpacing: 3,               // % of font size
    color: '#D5DFED',
    stroke: { width: 1.5, color: '#D5DFED' }, // inside the box edge
    fill: null,
    radius: 5,                      // outer corner radius, px
  },

  // ── Logo ───────────────────────────────────────────────────────────────────
  // Optically aligned, as placed in Figma: 6px right of and 13px below the
  // 80px margin corner (74px from the right edge, 67px from the bottom).
  logo: {
    width: 100,
    anchor: 'bottom-right',
    offset: { x: 6, y: 13 },
  },

  output: { format: 'png' },
};
