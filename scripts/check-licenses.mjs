// Fails if any installed package carries an incompatible (copyleft/non-permissive) license.
import { readdirSync, readFileSync, existsSync } from 'fs';
import { join } from 'path';

const INCOMPATIBLE = /\b(GPL|AGPL|SSPL|EUPL|OSL|CDDL|GFDL)\b/i;
const pnpmStore = 'node_modules/.pnpm';
const seen = new Set();
let bad = 0;

for (const entry of readdirSync(pnpmStore, { withFileTypes: true })) {
  if (!entry.isDirectory()) continue;
  const nm = join(pnpmStore, entry.name, 'node_modules');
  if (!existsSync(nm)) continue;
  for (const pkg of readdirSync(nm, { withFileTypes: true })) {
    if (!pkg.isDirectory()) continue;
    const name = pkg.name;
    const pkgJson = join(nm, name, 'package.json');
    if (!existsSync(pkgJson)) continue;
    try {
      const j = JSON.parse(readFileSync(pkgJson, 'utf8'));
      const key = j.name + '@' + j.version;
      if (seen.has(key)) continue;
      seen.add(key);
      const lic = j.license || (j.licenses && j.licenses.map(l => l.type).join('/')) || 'UNKNOWN';
      if (INCOMPATIBLE.test(String(lic))) { console.error(`INCOMPATIBLE: ${key}: ${lic}`); bad++; }
    } catch {}
  }
}
console.log(`Scanned ${seen.size} packages; ${bad} incompatible.`);
process.exit(bad ? 1 : 0);
