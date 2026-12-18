import { readFile } from 'node:fs/promises';
const files = {'Phishing':'phishing.json','Unauthorized Access':'unauthorized-access.json','Network Attack':'network-attack.json'};
/** Validates and loads the configured category playbook. */
export class PlaybookLoader {
  async load(category) {
  const file = files[category];
  if (!file) throw Error('Unsupported playbook category');
  const raw = await readFile(new URL(file, import.meta.url), 'utf8');
  if (Buffer.byteLength(raw) > 32768) throw Error('Playbook too large');
  const p = JSON.parse(raw);
  if (p.category !== category || typeof p.id !== 'string' || !Number.isInteger(p.version) || p.version < 1 || typeof p.enabled !== 'boolean' || !Array.isArray(p.steps) || !p.steps.length || p.steps.length > 30 || p.steps.some((s,i)=>s.order!==i+1 || typeof s.instruction !== 'string' || !s.instruction.trim() || s.instruction.length>500)) throw Error('Invalid playbook: '+file);
  return p.enabled ? {id:p.id,category:p.category,version:p.version,steps:p.steps.map(({order,instruction})=>({order,instruction}))} : null;
  }
  async loadAll(){return (await Promise.all(Object.keys(files).map(category=>this.load(category)))).filter(Boolean);}
}
const loader=new PlaybookLoader();
export const loadPlaybook=category=>loader.load(category);
export const loadAllPlaybooks=()=>loader.loadAll();
