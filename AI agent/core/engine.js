import {randomUUID} from 'node:crypto';
import {RunnableSequence,RunnableLambda} from '@langchain/core/runnables';
import {liveConfig} from '../config/config.js';
import {normalize} from '../utils/inputs.js';
import {connectMcp} from '../mcp/client.js';
import {createReliableTrace as createTrace} from '../providers/trace-reliability.js';
import {pinecone} from '../providers/pinecone.js';
import {OllamaProvider,OllamaEmbeddings} from '../providers/ollama.js';
import {InvalidOutput} from '../agents/contracts.js';
import {verified} from './response.js';
import {InvestigationDeadline} from './deadline.js';
import {stagesFor} from './pipeline.js';
export { InputError, ConfigError } from '../config/config.js';
export { normalize } from '../utils/inputs.js';

export class InvestigationEngine {
  #config;
  #connect;
  #onDraft;
  #budget;
  constructor(config, {connect=connectMcp,run,onDraft,budgetMs=180000}={}) {
    this.#config=config;
    this.#connect=connect;
    this.#onDraft=onDraft;
    this.#budget=budgetMs;
    this.run=run;
    this.store=config.store?pinecone({...config.store,run},new OllamaEmbeddings(config)):null;
  }
  async investigate(payload,progress,responsePolicy) {
    const config=this.#config;
    const input=normalize(payload);
    const runId=randomUUID();
    const budget=new InvestigationDeadline(this.#budget);
    const transport=budget.fetch.bind(budget);
    const trace=createTrace(config.tracing,runId);
    const provider=new OllamaProvider({...config,signal:budget.signal});
    const store=config.store?pinecone({...config.store,run:this.run},new OllamaEmbeddings({...config,timeout:Math.min(config.timeout,12000),signal:budget.signal}),transport):null;
    let mcp, report, collected, latestDraft, snapshot;
    const draftHistory=[];
    let qualityStage='start';
    const begin=Date.now();
    try {
      report=await budget.run(async()=>{
        await trace.start({alert:input.alert,evidence:input.evidence,correlation:input.correlation});
        budget.assert();
        mcp=await this.#connect({...config.tools,signal:budget.signal});
        if(budget.signal.aborted){mcp.close();budget.assert();}
        const stages=stagesFor({provider,trace,mcp,store,external:config.tools.external,runId,
          progress:async(...args)=>{budget.assert();await progress?.(...args);budget.assert();},
          responsePolicy,onDraft:d=>{budget.assert();latestDraft=d;draftHistory.push({attempt:d.attempt,stage:d.stage||'reflect',issues:d.review?.issues||[d.error||'Unverified']});this.#onDraft?.(d);},
          collected:result=>{budget.assert();collected=result;}});
        const nodes=stages.map(([name,fn])=>RunnableLambda.from(async state=>{
          qualityStage=name;
          budget.assert();
          const result=await fn(state);
          budget.assert();
          snapshot=result;
          return result;
        }).withConfig({runName:name}));
        const result=await RunnableSequence.from(nodes).invoke({input},{runName:'socipher_investigation',signal:budget.signal});
        if(!verified({...result,provider:'ollama',model:config.model,calls:provider.calls})){
          const error=new InvalidOutput('Final record validation failed');
          error.reviewHistory=result.reviewHistory;
          throw error;
        }
        return result;
      });
    } catch (error) {
      const rejected=error instanceof InvalidOutput;
      const failure=budget.signal.aborted?'Investigation deadline exceeded ('+this.#budget/1000+' seconds)':rejected?error.message:!mcp?'MCP unavailable':
        /timeout|aborted/i.test(error.name+' '+error.message)?'Ollama timeout':
        /not found|pull model/i.test(error.message)?'Ollama model unavailable':'Investigation interrupted. Check Ollama and local services.';
      const qualityKind=rejected?'validation':budget.signal.aborted?'deadline':!mcp?'mcp':/timeout|aborted/i.test(error.name+' '+error.message)?'timeout':'provider_or_pipeline';
      if(process.env.SOCIPHER_DIAG_LOGS!=='false') console.warn('[SOCipher investigation] unverified stage='+qualityStage+' kind='+qualityKind+' reason='+String(failure).slice(0,160));
      const {id,category,severity}=input.alert;
      report={runId,mode:'failed',sourceLogId:id,category,severity,evidence:collected?.evidence??input.evidence,
        checks:collected?.checks??[],references:collected?.references??[],reviewHistory:error.reviewHistory||draftHistory,
        fixedWorkflow:responsePolicy?.fixedWorkflow===true,
        unverifiedDraft:error.unverifiedDraft||latestDraft,
        plan:snapshot?.plan,playbook:snapshot?.playbook,
        status:'unverified',failure,failureStage:qualityStage,failureKind:qualityKind,degraded:true,warnings:[failure],
        verification:{status:rejected?'rejected':'incomplete'},
        oversight:{required:true,reviewer:['High','Critical'].includes(severity)?'SOC 2 Analyst':'SOC 1 Analyst',actionsExecuted:[]},
        incidentDraft:null};
    } finally { mcp?.close(); budget.close(); }
    const result={...report,elapsedMs:Date.now()-begin,provider:'ollama',model:config.model,calls:provider.calls};
    return {...result,tracing:await trace.finish(report.status,result)};
  }
}
export async function createInvestigator({mode='live'}={}) {
  if(mode!=='live')throw new TypeError('Only live analysis is supported');
  const engine=new InvestigationEngine(liveConfig());
  return engine.investigate.bind(engine);
}
