import {assessment} from './assessment.js';
import {ensure} from './contracts.js';

export function menuFor(...args){ return defaultToolPlanningService.menuFor(...args); }

export function authorize(...args){ return defaultToolPlanningService.authorize(...args); }

export async function execute(...args){ return defaultToolPlanningService.execute(...args); }


/** Object-oriented service; original named functions remain compatibility delegates. */
export class ToolPlanningService {
  menuFor({ alert, approved }, external) {
    const menu = [{ checkId: 'correlate', purpose: 'Compare related logs in the 30-minute window.' }];
    const text = alert.title + ' ' + alert.message;
    const techniques = new Set([assessment(alert).reference.techniqueId,...(text.match(/\bT\d{4}(?:\.\d{3})?\b/g)||[])]);
    if (alert.category === 'Phishing') techniques.add('T1566');
    if (/brute force|multiple.*fail|repeated.*fail|password spray|crack_passwords/i.test(text)) techniques.add('T1110');
    if (/\b(?:ddos|dos)\b|denial of service|traffic flood/i.test(text)) techniques.add('T1498');
    if (/valid accounts|abuse of credentials/i.test(text)) techniques.add('T1078');
    for (const techniqueId of [...techniques].slice(0,4)) {
      menu.push({ checkId: 'attack-' + techniqueId, purpose: 'Check a possible ATT&CK mapping for ' + techniqueId + '.',
        tool: 'mitre_technique', args: { techniqueId } });
    }
    if (external) {
      const unique = new Map(approved.map(x => [x.value,x]));
      let index = 0;
      for (const i of unique.values()) {
        index++;
        menu.push({ checkId: 'reputation-' + index, purpose: 'Check existing reputation for the approved ' + i.type + '.',
          tool: 'virustotal_reputation', args: i });
  
      }
    }
    return menu;
  }

  authorize(plan, menu) {
    const ids = plan.steps.map(x => x.checkId);
    ensure(ids.includes('correlate') && ids.length <= 4 && new Set(ids).size === ids.length,
      'Include correlate and at most three other unique checks');
    const selected = ids.map(id => menu.find(x => x.checkId === id));
    ensure(selected.every(Boolean), 'Unknown check ID');
    return selected;
  }

  async execute(selected, evidence, mcp, trace) {
    const checks = [];
    const warnings = [];
    const references = [];
    for (const { checkId, tool, args } of selected) {
      if (!tool) {
        checks.push({ checkId, status: 'ok', evidenceIds: evidence.filter(x => x.kind === 'related_log').map(x => x.id) });
        continue;
      }
      let result;
      try { result = await trace.span(tool, () => mcp.call(tool, args), {args}); }
      catch { result = { status: 'unavailable' }; }
      const check = { checkId, tool, args, status: result.status };
      if (result.status !== 'ok') warnings.push(checkId + ' returned ' + result.status + '. This is an evidence gap.');
      else if (tool === 'mitre_technique') references.push({ ...result, checkId });
      else {
        const id = 'E' + (evidence.length + 1);
        evidence.push({ id, kind: tool, data: { indicator: args, result } });
        check.evidenceIds = [id];
      }
      checks.push(check);
    }
    return { evidence, checks, warnings, references };
  }
}
const defaultToolPlanningService=new ToolPlanningService();
