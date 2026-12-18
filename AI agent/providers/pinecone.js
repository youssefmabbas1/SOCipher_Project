import {createHash} from 'node:crypto';
import {requestJson} from '../utils/http.js';
import {scrub} from '../utils/inputs.js';

/** Pinecone adapter with dependency-injected embedding and HTTP clients. */
export class PineconeMemoryProvider {
  constructor(config,embeddings,transport=fetch) {
    this.config=config;
    this.embeddings=embeddings;
    this.transport=transport;
  }
  namespace(kind) {
    const {config}=this;
    return 'socipher-'+config.scope+'-'+kind+'-nomic768-v2'+(kind==='memory'&&config.run?'-'+config.run:'');
  }
  post(path,body) {
    const {config,transport}=this;
    return requestJson('https://'+config.host+path,{
      headers:{'Api-Key':config.key,'X-Pinecone-Api-Version':'2025-10'},method:'POST',body,transport
    });
  }
  async embed(text) {
    const vector=await this.embeddings.embedQuery(text);
    if(!Array.isArray(vector)||vector.length!==768||!vector.every(Number.isFinite))
      throw new Error('Expected a 768 dimensional embedding');
    return vector;
  }
  async save(kind,id,text,metadata={}) {
    const values=await this.embed(text);
    const response=await this.post('/vectors/upsert',{namespace:this.namespace(kind),
      vectors:[{id,values,metadata:{...metadata,text}}]});
    if(response?.upsertedCount!==1)throw new Error('Pinecone did not confirm write');
  }
  digest(value) { return createHash('sha256').update(value).digest('hex'); }
  async recall(alert,cutoff=Date.now()) {
    const vector=await this.embed([alert.category,alert.title,alert.message].join(' ').slice(0,700));
    const priorId=this.digest(alert.id);
    const query=async kind=>{
      const body={namespace:this.namespace(kind),vector,topK:3,includeMetadata:true,includeValues:false};
      if(kind==='memory')body.filter={source:{$ne:priorId},availableAt:{$lte:cutoff}};
      const response=await this.post('/query',body);
      if(!Array.isArray(response?.matches))throw new Error('Invalid retrieval');
      return response.matches.filter(m=>m.score>=0.5&&m.id!==priorId&&m.metadata?.text)
        .slice(0,3).map(m=>({kind,text:scrub(m.metadata.text,700)}));
    };
    const results=await Promise.allSettled(['memory'].map(query));
    return {context:results.flatMap(r=>r.status==='fulfilled'?r.value:[]),
      partial:results.some(r=>r.status==='rejected')};
  }
  async remove(id) {
    await this.post('/vectors/delete',{namespace:this.namespace('memory'),ids:[id]});
  }
  async record(key,text,availableAt,confirmed,sourceId) {
    const id=this.digest(key);
    await this.save('memory',id,scrub(text,700),{source:this.digest(sourceId),availableAt,
      humanVerified:confirmed,origin:confirmed?'analyst':'automation'});
    return id;
  }
}

// Keep the existing factory API and return methods unchanged.
export function pinecone(config,embeddings,transport=fetch) {
  return new PineconeMemoryProvider(config,embeddings,transport);
}
