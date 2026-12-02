// Scans installed direct and transitive dependencies (node_modules/.pnpm) and
// reports incompatible (copyleft/non-permissive) or unknown licences.
import { readdirSync, readFileSync, existsSync } from 'fs';
import { join } from 'path';

const INCOMPATIBLE = /\b(GPL|AGPL|SSPL|EUPL|OSL|CDDL|GFDL|AGPL-3\.0|AGPL-1\.0|AGPL-3\.0-only)\b/i;
const pnpmStore = 'node_modules/.pnpm';
const seen = new Map(); // name@version -> license string
let errors = 0;

function licenseOf(j) {
  if (typeof j.licenseExpression === 'string' && j.licenseExpression.trim()) return j.licenseExpression.trim();
  if (typeof j.license === 'string' && j.license.trim()) return j.license.trim();
  if (j.license && typeof j.license === 'object' && typeof j.license.type === 'string') return j.license.type;
  if (Array.isArray(j.licenses) && j.licenses.length) return j.licenses.map(l => (l && l.type) || String(l)).join(' OR ');
  return null;
}

function isIncompatible(expr) {
  // Split SPDX expressions on OR/AND/WITH/+ and test each term.
  const terms = String(expr).split(/\s*(?:OR|AND|WITH|\+)\s*/i).filter(Boolean);
  return terms.some(t => INCOMPATIBLE.test(t));
}

for (const entry of readdirSync(pnpmStore, { withFileTypes: true })) {
  if (!entry.isDirectory()) continue;
  const nm = join(pnpmStore, entry.name, 'node_modules');
  if (!existsSync(nm)) continue;
  for (const top of readdirSync(nm, { withFileTypes: true })) {
    if (!top.isDirectory()) continue;
    const candidates = [];
    if (top.name.startsWith('@')) {
      // Scoped package: iterate scope subdirectories.
      const scopeDir = join(nm, top.name);
      for (const sub of readdirSync(scopeDir, { withFileTypes: true })) {
        if (sub.isDirectory()) candidates.push(join(scopeDir, sub.name));
      }
    } else {
      candidates.push(join(nm, top.name));
    }
    for (const pkgDir of candidates) {
      const pkgJson = join(pkgDir, 'package.json');
      if (!existsSync(pkgJson)) continue;
      let j;
      try {
        j = JSON.parse(readFileSync(pkgJson, 'utf8'));
      } catch (err) {
        console.error(`ERROR: could not parse ${pkgJson}: ${err.message}`);
        errors++;
        continue;
      }
      if (!j.name || !j.version) {
        console.error(`ERROR: ${pkgJson} missing name or version`);
        errors++;
        continue;
      }
      const key = `${j.name}@${j.version}`;
      if (seen.has(key)) continue;
      const lic = licenseOf(j);
      seen.set(key, lic || 'UNKNOWN');
    }
  }
}

let bad = 0, unknown = 0;
for (const [key, lic] of seen) {
  if (lic === 'UNKNOWN') { console.error(`UNKNOWN: ${key}`); unknown++; continue; }
  if (isIncompatible(lic)) { console.error(`INCOMPATIBLE: ${key}: ${lic}`); bad++; }
}
console.log(`Scanned ${seen.size} packages; ${bad} incompatible, ${unknown} unknown licence(s), ${errors} metadata error(s).`);
process.exit(bad || errors ? 1 : 0);
