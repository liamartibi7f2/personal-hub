/* Deck-scoped journal. The last word and submitted text never enter this log. */
const SilentObservedMemory=(()=>{
  'use strict';
  const count=n=>Number.isSafeInteger(n)&&n>=0?n:0;
  function open(key){
    const id=key+':vi:observed';
    let old;
    try{old=JSON.parse(localStorage.getItem(id))}catch{}
    const data={count:count(old?.count),streak:count(old?.streak),highest:Math.min(5,count(old?.highest)),
      visits:Array.from({length:5},(_,i)=>count(old?.visits?.[i])),best:count(old?.best),
      lastAt:count(old?.lastAt),greeted:count(old?.greeted),lastTopic:old?.lastTopic||'',
      recent:Array.isArray(old?.recent)?old.recent.filter(v=>typeof v==='string').slice(-12):[],
      last:old?.last||null};
    const save=()=>{try{localStorage.setItem(id,JSON.stringify(data))}catch{}};
    let run;
    function start(b,won){
      run={rematch:won,prior:data.highest,errors:0,best:0,wrong:false,done:false};
      const greeting=SilentObservedDialogue.opening(data,Date.now()-data.lastAt,won);
      b.greeting=greeting;b.priorDeaths=data.count;b.streak=data.streak;
      data.greeted=data.count;data.highest=Math.max(data.highest,b.phase);save();
    }
    function answer(b,e,repeated){
      run.errors=e.ok?0:run.errors+1;run.wrong=!e.ok&&repeated;
      run.best=Math.max(run.best,b.combo);
      if(b.phase>data.highest||run.best>data.best){
        data.highest=Math.max(b.phase,data.highest);data.best=Math.max(run.best,data.best);save();
      }
      if(e.ultimate){
        e.pastDeaths=data.count;run.done=true;data.streak=0;save();
      }
    }
    function lose(b,reason,ratio,term){
      if(run.done)return run.loss;
      const phase=b.phase,visit=++data.visits[phase-1];
      data.count++;data.streak++;data.lastAt=Date.now();
      const pressure=Math.max(data.streak,Math.min(data.count,visit));
      const mood=pressure>=20?4:pressure>=10?3:pressure>=5?2:pressure>=2?1:0;
      const count=data.count,wall=[15,20,25,50].includes(count);
      const short=visit>=3&&!wall;
      const duration=short?[0,2200,2400,2600,2800,3000][phase]:Math.max(wall?7200:0,[0,5000,6000,7000,8000,10000][phase]);
      const d={phase,rank:b.rank,count,visit,reason,mood,short,wall,duration,ratio,best:run.best,
        errors:run.errors,repeated:run.wrong,advanced:run.prior>0&&phase>run.prior,rematch:run.rematch,
        locked:phase===3&&b.locks>0,term:Array.from(term||'').slice(0,28).join('')};
      d.lines=SilentObservedDialogue.death(data,d);
      data.last={phase,reason,ratio,best:run.best};
      run.loss=d;run.done=true;save();return d;
    }
    return {start,answer,lose,data};
  }
  return {open};
})();