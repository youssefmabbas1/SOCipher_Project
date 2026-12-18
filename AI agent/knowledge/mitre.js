import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
export const bundledMitre = fileURLToPath(new URL('./enterprise-attack-9.0.json',import.meta.url));
const technique=/^T\d{4}(?:\.\d{3})?$/;
export function loadCatalog(path = bundledMitre) {
  const catalog = new Map();
  const bundle = JSON.parse(readFileSync(path, 'utf8'));
  for (const item of bundle.objects) {
    if (item.type !== 'attack-pattern' || item.revoked || item.x_mitre_deprecated) continue;
    const id = item.external_references?.find(x => x.source_name === 'mitre-attack')?.external_id;
    if (technique.test(id) && typeof item.name === 'string') catalog.set(id, item.name.slice(0,120));
  }
  if (!catalog.size) throw new Error('Empty ATT&CK catalog');
  return catalog;
}
export const techniques=Object.fromEntries(loadCatalog(bundledMitre));

/** MITRE ATT&CK lookup adapter over the same read-only STIX catalog. */
export class MitreAttackAdapter {
  constructor(path=bundledMitre) { this.catalog=loadCatalog(path); }
  lookup(techniqueId) {
    return this.catalog.has(techniqueId)
      ? {techniqueId,name:this.catalog.get(techniqueId)} : null;
  }
}
