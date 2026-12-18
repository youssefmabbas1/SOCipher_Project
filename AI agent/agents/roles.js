import {checked, ensure, schemas, InvalidOutput} from './contracts.js';
import {auditSchema, readAudit, settleReview, needsEvidence, routeFor, checkRoute, urgent} from './review.js';
import {authorize} from './planner.js';
import {priorities} from '../utils/inputs.js';
import {validateSourceAddress} from './source-address.js';

const limits = (items,minItems=1,maxItems=4) => ({type:'array',items,minItems,maxItems});
const choices = values => ({type:'string',enum:values});
const floor = severity => choices(priorities.slice(Math.max(0,priorities.indexOf(severity))));

// Every role follows this template. Specializations narrow the output and check role-specific rules.
export class BaseAgent {
  #provider;
  #trace;
  constructor(provider,trace) { this.#provider=provider; this.#trace=trace; }
  get role() { throw Error('A concrete role is required'); }
  get schema() { return schemas[this.role]; }
  decode(raw) { return raw; }
  configure(fields, data, citations) {}
  validate(value, data) {}
  async execute(data, attempts=1) {
    const ids=data.evidence.map(e=>e.id);
    const schema=structuredClone(this.schema);
    this.configure(schema.properties,data,limits(choices(ids),1,Math.min(ids.length,5)));
    for(let i=1;;i++){
      try {
        const offset=this.#provider.calls?.length??0;
        const debug=this.#trace.fullDebug?{schemaFields:Object.keys(schema.properties)}:undefined;
        return await this.#trace.span(this.role,async()=>{
          const raw=await this.#provider.generate(this.role,data,schema,debug);
          const result=checked(this.role,this.decode(raw),ids);
          this.validate(result,data);
          if(data.fixedWorkflow)validateSourceAddress(this.role,result,data.evidence);
          return result;
        },{data,debug,attempt:i,metrics:()=>this.#provider.calls?.[offset],grades:()=>this.role==='reflect'?this.grades:undefined,rawGrades:()=>this.role==='reflect'?this.rawGrades:undefined});
      } catch(error) {
        if(!(error instanceof InvalidOutput)||i>=attempts)throw error;
        data={...data,corrections:[error.message]};
      }
    }
  }
}
export class SOC1Agent extends BaseAgent {
  validate(value,data) {
    if(data.fixedWorkflow)ensure(value.severity===data.evidence[0].data.severity,'Keep original alert severity');
  }
  get role() { return 'triage'; }
  configure(fields,data,citations) {
    fields.evidenceIds=citations;
    fields.severity=data.fixedWorkflow?choices([data.evidence[0].data.severity]):floor(data.evidence[0].data.severity);
  }
}
export class PlannerAgent extends BaseAgent {
  get role() { return 'plan'; }
  configure(fields,data) {
    fields.steps.items.properties.checkId=choices(data.menu.map(m=>m.checkId));
    fields.steps=limits(fields.steps.items,1,Math.min(4,data.menu.length));
  }
  validate(value,data) { authorize(value,data.menu); }
}
export class SOC2Agent extends BaseAgent {
  get role() { return 'investigate'; }
  configure(fields,data,citations) {
    fields.severity=data.fixedWorkflow?choices([data.evidence[0].data.severity]):floor(data.triage.severity);
    fields.findings.items.properties.evidenceIds=citations;
    fields.findings=limits(fields.findings.items,1,needsEvidence(data)?1:5);
    fields.recommendations=limits(fields.recommendations.items,1,needsEvidence(data)?1:4);
    if(needsEvidence(data)) {
      fields.confidence=choices(['low']);
      fields.gaps=limits(fields.gaps.items,1,3);
    }
  }
  validate(value,data) {
    if(data.fixedWorkflow)ensure(value.severity===data.evidence[0].data.severity,'Keep original alert severity');
    if(needsEvidence(data))ensure(value.confidence==='low' && value.gaps.length,
      'Describe missing corroboration in gaps and use low confidence.');
    if(value.gaps.length)ensure(value.confidence!=='high','Lower confidence for unresolved gaps');
  }
}
export class ManagerAgent extends BaseAgent {
  get role() { return 'manage'; }
  configure(fields,data,citations) {
    const route=routeFor(data);
    fields.evidenceIds=citations;
    fields.nextReviewer=choices([route.reviewer]);
    fields.disposition=choices(route.allow);
    fields.recommendations=limits(fields.recommendations.items,1,urgent(data.severity)?1:4);
  }
  validate(value,data) { checkRoute(value,data); }
}
export class ReflectionAgent extends BaseAgent {
  get role() { return 'reflect'; }
  get schema() { return auditSchema; }
  #grades;
  #rawGrades;
  #case;
  get rawGrades(){return structuredClone(this.#rawGrades);}
  get grades() { return structuredClone(this.#grades); }
  decode(raw) {
    this.#rawGrades=structuredClone(raw);
    this.#grades=settleReview(raw,this.#case);
    const review=readAudit(this.#grades);
    return review;
  }
  execute(data,attempts=1){
    this.#case=data;this.#grades=undefined;this.#rawGrades=undefined;
    return super.execute(data,attempts);
  }
}
