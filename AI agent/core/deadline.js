export class InvestigationDeadline {
  #controller=new AbortController();
  #timer;
  constructor(ms=120000) {
    this.#timer=setTimeout(()=>this.#controller.abort(new Error('Investigation deadline exceeded')),ms);
  }
  get signal(){return this.#controller.signal;}
  assert(){this.signal.throwIfAborted();}
  fetch(url,init={}){
    const signal=init.signal?AbortSignal.any([this.signal,init.signal]):this.signal;
    return fetch(url,{...init,signal});
  }
  async run(work) {
    this.assert();
    let abort;
    const timeout=new Promise((_,reject)=>{
      abort=()=>reject(this.signal.reason);
      this.signal.addEventListener('abort',abort,{once:true});
    });
    try{return await Promise.race([Promise.resolve().then(work),timeout]);}
    finally{this.signal.removeEventListener('abort',abort);}
  }
  close(){clearTimeout(this.#timer);}
}
