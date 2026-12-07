#!/usr/bin/env node
// Command line (pass only the copy for line 2 on; "VS Code" is added as the first line):
//   node src/cli.js "Tree View API"                                  Documentation, API REFERENCE tag
//   node src/cli.js --tag documentation "Tree View API"              Documentation, DOCUMENTATION tag
//   node src/cli.js --template new-release-1920x1080 "1.147"         New Release
//   node src/cli.js --batch headers.json
//
// Options:
//   --template <name>   documentation-1920x1080 (default) or new-release-1920x1080
//   --tag <name>        Documentation only: api-reference (default) or documentation
//   --out <dir>         output folder (default: output)
//   --name <file>       file name for a single render, without extension
//   --debug             draw margins, header container, element bounds and baselines
//
// Use "\n" inside a description to force a line break.

const fs = require('fs');
const path = require('path');
const { saveAsset } = require('./render');

function parseArgs(argv) {
  const opts = { template: 'documentation-1920x1080', out: 'output', debug: false, headers: [] };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--template') opts.template = argv[++i];
    else if (a === '--out') opts.out = argv[++i];
    else if (a === '--name') opts.name = argv[++i];
    else if (a === '--batch') opts.batch = argv[++i];
    else if (a === '--tag') opts.tag = argv[++i];
    else if (a === '--debug') opts.debug = true;
    else if (a === '--help' || a === '-h') opts.help = true;
    else opts.headers.push(a);
  }
  return opts;
}

function readBatch(file) {
  const list = JSON.parse(fs.readFileSync(path.resolve(file), 'utf8'));
  if (!Array.isArray(list)) throw new Error(`${file} should contain a JSON array.`);
  return list.map((item) => (typeof item === 'string' ? { header: item } : item));
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  if (opts.help || (!opts.batch && opts.headers.length === 0)) {
    console.log(fs.readFileSync(__filename, 'utf8').split('\n').slice(1, 15).map((l) => l.replace(/^\/\/ ?/, '')).join('\n'));
    process.exit(opts.help ? 0 : 1);
  }

  const jobs = opts.batch
    ? readBatch(opts.batch)
    : opts.headers.map((h) => ({ header: h, name: opts.name }));
  if (opts.tag) jobs.forEach((j) => { if (j.tag == null) j.tag = opts.tag; }); // --tag applies unless an item sets its own

  let failed = 0;
  for (const job of jobs) {
    const header = String(job.header).replace(/\\n/g, '\n');
    try {
      const { file, layout } = await saveAsset({
        template: job.template || opts.template,
        header,
        name: job.name,
        tag: job.tag,
        outDir: opts.out,
        debug: opts.debug,
      });
      const h = layout.header;
      const note = h.shrunk ? `  (shrunk to ${h.size}px to fit)` : '';
      const tagNote = layout.tag ? `  · tag ${layout.tag.text}` : '';
      console.log(`✓ ${path.relative(process.cwd(), file)}  ${h.lines} line(s) at ${h.size}px${note}${tagNote}`);
    } catch (err) {
      failed++;
      console.error(`✗ ${err.message}`);
    }
  }
  if (failed) {
    console.error(`\n${failed} of ${jobs.length} failed.`);
    process.exit(1);
  }
}

main().catch((err) => {
  console.error(err.message);
  process.exit(1);
});
