import {StrategyFactory} from '../factories/StrategyFactory.js';
import {SOC1Agent,PlannerAgent,SOC2Agent,ManagerAgent,ReflectionAgent} from '../agents/roles.js';
import {needsEvidence, routeFor} from '../agents/review.js';
import {sourceScope,reviewTarget} from '../agents/grounding.js';
import {InvalidOutput} from '../agents/contracts.js';
import {menuFor, authorize, execute} from '../agents/planner.js';
import {priorities} from '../utils/inputs.js';

const highest = (...levels) => priorities[Math.max(...levels.map(x => priorities.indexOf(x)))];


function proposal(alert, severity, triage, investigation, manager) {
  if (severity === 'Informational') return null;
  return {
    title: alert.title, severity, category: alert.category, summary: manager.summary,
    logId: alert.id, sourceLogId: alert.id, alertId: 'ALT-' + alert.id, asset: alert.hostname,
    ip: alert.sourceIp, user: alert.username, detectedAt: alert.timestamp, l1Notes: triage.summary,
    investigationNotes: investigation.findings.map(f => f.claim + ' [' + f.evidenceIds.join(', ') + ']').join('\n')
  };
}

/** The existing six-stage workflow, preserved in order and logic. */
export class InvestigationPipeline {
  constructor({provider,trace,mcp,store,external,runId,responsePolicy,onDraft,collected=()=>{},progress=async()=>{}}) {
    this.dependencies={provider,trace,mcp,store,external,runId,responsePolicy,onDraft,collected,progress};
    this.soc1=new SOC1Agent(provider,trace);
    this.planner=new PlannerAgent(provider,trace);
    this.soc2=new SOC2Agent(provider,trace);
    this.managerAgent=new ManagerAgent(provider,trace);
    this.reflection=new ReflectionAgent(provider,trace);
    this.fixedWorkflow=responsePolicy?.fixedWorkflow===true;
  }

  async prepare(state) {
    const {trace,mcp,store,external,runId,responsePolicy,onDraft,collected,progress}=this.dependencies;
    const {soc1,planner,soc2,managerAgent,reflection,fixedWorkflow}=this;
    const { alert, correlation, approved } = state.input;
    const warnings = [];
    const playbook = await StrategyFactory.create(alert.category).loadPlaybook();
    let early;
    if(fixedWorkflow){
      // Check real evidence even if the language model cannot produce a plan.
      const menu=menuFor(state.input,external);
      const required=[menu[0],menu.find(m=>m.tool==='mitre_technique'),...menu.filter(m=>m.tool==='virustotal_reputation')].filter(Boolean);
      early=await execute(required,[...state.input.evidence],mcp,trace);
      collected(early);
    }
    let context = [];
    if (store) {
      try {
        const found = await trace.span('pinecone_recall', () => store.recall(alert));
        context = found.context;
        if (found.partial) warnings.push('Part of the historical context is unavailable.');
      } catch { warnings.push('Pinecone retrieval unavailable.'); }
    }
    if (!alert.timestamp) warnings.push('Missing reliable alert time. Time correlation unavailable.');
    if (state.input.evidence.some(e => e.data.timeCaveat)) {
      warnings.push('SOCipher may assign display times to telemetry. Verify original event times before inferring sequence.');
    }
    if (approved.length && !external) warnings.push('External reputation lookups are disabled.');
    if (correlation.matched > correlation.included) warnings.push('Only the 12 closest matching logs were included.');
    return { ...state, early, context, warnings, playbook };
  }

  async triage(state) {
    const {trace,mcp,store,external,runId,responsePolicy,onDraft,collected,progress}=this.dependencies;
    const {soc1,planner,soc2,managerAgent,reflection,fixedWorkflow}=this;
    const data = { fixedWorkflow,evidence: state.input.evidence.slice(0,1), context: state.context, playbook: state.playbook };
    const first = await soc1.execute(data,2);
    await progress('triage',first);
    return { ...state, triage: first };
  }

  async plan(state) {
    const {trace,mcp,store,external,runId,responsePolicy,onDraft,collected,progress}=this.dependencies;
    const {soc1,planner,soc2,managerAgent,reflection,fixedWorkflow}=this;
    const menu = menuFor(state.input, external);
    const payload = { fixedWorkflow,evidence: state.input.evidence.slice(0,1), triage: state.triage, menu, playbook: state.playbook };
    const plan = await planner.execute(payload,2);
    const selected = authorize(plan, menu);
    // Required catalog context and opted-in reputation evidence must precede model review.
    for(const tool of ['mitre_technique','virustotal_reputation']){
      const item=menu.find(m=>m.tool===tool);
      if(item&&!selected.includes(item))selected.push(item);
    }
    await progress('investigating', plan);
    return { ...state, plan, selected };
  }

  async collect(state) {
    const {trace,mcp,store,external,runId,responsePolicy,onDraft,collected,progress}=this.dependencies;
    const {soc1,planner,soc2,managerAgent,reflection,fixedWorkflow}=this;
    const early=state.early;
    const pending=early?state.selected.filter(s=>!early.checks.some(c=>c.checkId===s.checkId)):state.selected;
    const result = await execute(pending, [...(early?.evidence||state.input.evidence)], mcp, trace);
    if(early){
      result.checks.unshift(...early.checks);
      result.references.unshift(...early.references);
      result.warnings.unshift(...early.warnings);
    }
    collected(result);
    return { ...state, ...result, warnings: [...state.warnings, ...result.warnings] };
  }

  async investigateAndReview(state) {
    const {trace,mcp,store,external,runId,responsePolicy,onDraft,collected,progress}=this.dependencies;
    const {soc1,planner,soc2,managerAgent,reflection,fixedWorkflow}=this;
    const {input,context,evidence,checks,references,triage,plan,warnings}=state;
    const common={fixedWorkflow,evidence,checks,references,triage,plan,warnings,sourceScope:sourceScope(evidence)};
    const limited=needsEvidence(common);
    const history=[];
    const baseSeverity=highest(input.alert.severity,triage.severity);
    let corrections=[],previous;
    await progress('verifying');
    for(let attempt=1;attempt<=2;attempt++){
      let stage='investigate',investigation,manager;
      try {
        investigation=await soc2.execute({...common,context,playbook:state.playbook,
          assessmentScope:limited?'Limited evidence: explicitly list missing corroboration as gaps, use low confidence, and request specific human follow-up. Distinguish a missing record from evidence that an event never occurred. Do not assert any unsupplied sender authorization, click outcome, MFA result, session confirmation or traffic baseline. No monitoring-only or containment recommendation.':'Assess available evidence.',
          previous:corrections.some(x=>x.includes('unsupported_claim'))?undefined:previous,corrections});
        const severity=fixedWorkflow?input.alert.severity:highest(baseSeverity,investigation.severity);
        const route=routeFor({...common,investigation,severity,responsePolicy});
        const eligible=route.allow.includes('monitor_only');
        // The raw database policy is not an action proposed by the model.
        const draft={...common,investigation,severity,route,
          responsePolicy:eligible?responsePolicy:undefined};
        stage='manage';
        manager=await managerAgent.execute({...draft,corrections});
        stage='reflect';
        // Do not show prior objections or unused automatic actions to a fresh reviewer.
        const audit={...draft,manager,route:{reviewer:route.reviewer,selected:manager.disposition},
          responsePolicy:manager.disposition==='monitor_only'?responsePolicy:undefined};
        const review=await reflection.execute({...(fixedWorkflow?{
          fixedWorkflow,evidence:evidence.filter(e=>e.id==='E1'||e.kind==='virustotal_reputation'),
          sourceScope:{observed:common.sourceScope.observed},route:audit.route,severity,
          manager:{disposition:manager.disposition,nextReviewer:manager.nextReviewer,recommendations:manager.recommendations},
          investigation:{gaps:investigation.gaps,confidence:investigation.confidence,recommendations:investigation.recommendations}
        }:audit),reviewTarget:reviewTarget(investigation,manager),reportScope:{
          question:'Are material unknowns disclosed in investigation.gaps with confidence matched to them, rather than resolved?',
          reportedGaps:investigation.gaps,reportedConfidence:investigation.confidence,
          analystFollowUp:manager.recommendations,
          noAutomaticAction:manager.disposition==='human_review'
        }});
        onDraft?.(structuredClone({attempt,investigation,manager,review}));
        history.push({attempt,stage,grades:reflection.grades,rawGrades:reflection.rawGrades,issues:review.issues});
        if(review.pass)return {...state,investigation,manager,severity,reflection:review,
          attempts:attempt,reviewHistory:history};
        corrections=review.issues;
      } catch(error) {
        if(!(error instanceof InvalidOutput))throw error;
        onDraft?.(structuredClone({attempt,investigation,manager,stage,error:error.message}));
        corrections=[error.message];
        history.push({attempt,stage,issues:corrections});
      }
      previous={investigation,manager};
    }
    const error=new InvalidOutput('Revision limit reached. '+history.at(-1).stage+' - '+corrections.join(' ').slice(0,450));
    error.reviewHistory=history;
    error.unverifiedDraft=previous;
    throw error;
  }

  async release(state) {
    const {trace,mcp,store,external,runId,responsePolicy,onDraft,collected,progress}=this.dependencies;
    const {soc1,planner,soc2,managerAgent,reflection,fixedWorkflow}=this;
    const { input, severity, warnings, context, triage, plan, investigation, manager,
      checks, references, evidence, attempts } = state;
    const { alert } = input;
    const report = {
      runId, fixedWorkflow, ...(fixedWorkflow?{sourceAddressValidation:'v1'}:{}), reviewHistory:state.reviewHistory, mode:'live', reflection:state.reflection, status: 'pending_human_review', sourceLogId: alert.id, category: alert.category,
      severity, slaHours: input.sla[severity] ?? null, degraded: warnings.length > 0,
      warnings, playbook: state.playbook, triage, plan, responsePolicy, correlation: input.correlation, checks, references, evidence,
      investigation, manager, verification: { status: 'passed', attempts,
        method: 'schema, citations, policy and separate review call on the same model' },
      oversight: { required: true, reviewer: manager.nextReviewer, actionsExecuted: [] },
      incidentDraft: proposal(alert, severity, triage, investigation, manager),
      retrieval: { enabled: Boolean(store), playbooks: context.filter(x => x.kind === 'knowledge').length,
        memories: context.filter(x => x.kind === 'memory').length, memoryWritten: false }
    };
    return report;
  }

  stages() {
    return [['retrieve', this.prepare.bind(this)], ['soc1', this.triage.bind(this)],
      ['soc2_plan', this.plan.bind(this)], ['collect', this.collect.bind(this)],
      ['soc2_manager_reflection', this.investigateAndReview.bind(this)], ['release', this.release.bind(this)]];
  }
}

// Backwards-compatible entry point for existing callers and tests.
export function stagesFor(dependencies) {
  return new InvestigationPipeline(dependencies).stages();
}
