// Gives each Drive Mach 1 file an address that changes with its contents (drive.js?v=1a2b3c4d).
// Browsers keep these files for hours, so without it a visitor who came back after an update got
// the new page with the old code, and the 3D didn't start.
//
// Run after changing anything in assets/mach-1/: node .github/stamp.mjs
// npm test fails if an address is out of date.
import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
// Deepest first: stamping a file changes it, and so the address of whatever loads it.
const LOADS = [
  ['assets/mach-1/robot.js', ['shell.bin']],
  ['assets/mach-1/drive.js', ['robot.js', 'kiki.js', 'scan.splat']],
  ['mach-1.html', ['drive.js']],
];

export function stamp(write) {
  const stale = [], text = {};
  for (const [file, names] of LOADS) {
    const before = readFileSync(join(root, file), 'utf8');
    let after = before;
    for (const name of names) {
      const path = 'assets/mach-1/' + name;
      const v = createHash('sha256').update(text[path] ?? readFileSync(join(root, path))).digest('hex').slice(0, 8);
      const re = new RegExp(`((?:assets/mach-1|\\.)/${name.replace('.', '\\.')})(?:\\?v=[0-9a-f]+)?(['"])`, 'g');
      if (!re.test(after)) throw new Error(`${file} doesn't load ${name}. Update LOADS in .github/stamp.mjs.`);
      after = after.replace(re, `$1?v=${v}$2`);
    }
    text[file] = after;
    if (after !== before) { stale.push(file); if (write) writeFileSync(join(root, file), after); }
  }
  return stale;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const changed = stamp(true);
  console.log(changed.length ? 'Updated: ' + changed.join(', ') : 'Nothing to update.');
}
