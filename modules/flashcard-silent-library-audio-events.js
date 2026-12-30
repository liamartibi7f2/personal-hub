/* Cues use seconds measured from the same cast and contact points as the pixel renderer.
   Each row is bus, buffer, start, gain, playback rate, stereo pan, duration and low-pass Hz. */
const SilentAudioEvents=(()=>{
  'use strict';
  const assets=['paper','wind','depth','metal','stone','wings','shard','swish','flap','hiss','roar','groan','charge','burst','rumble','water'];
  const materials=[
    ['paper','water'],['metal','flap'],['swish','hiss'],['metal','rumble'],
    ['stone','flap'],['burst','charge'],['shard','swish'],['metal','roar'],
    ['stone','water'],['water','groan'],['shard','charge'],['rumble','shard'],
    ['hiss','stone'],['metal','shard'],['metal','rumble'],['shard','hiss'],['stone','burst'],['roar','metal'],
    ['paper','shard'],['metal','rumble'],['stone','metal'],['wings','shard'],['paper','hiss'],['depth','burst']
  ];
  const voices=['paper','wings','hiss','groan','stone','burst','shard','roar','groan','groan','hiss','rumble','roar','groan','metal','hiss','rumble','roar','groan','metal','rumble','wings','hiss','depth'];
  const casts={ink:['water',1.5],rune:['paper',1.12],pierce:['swish',1.35],
    barrage:['flap',1.38],blade:['metal',.84],genesis:['charge',.82],counter:['wings',1.25],
    dawn:['charge',.63],eternal:['paper',.76]};
  const variations=[1,.94,1.07,.98,1.04];
  let take=0;
  function entrance(l,len){
    const q=[],at=len*.55;
    q.push(['boss',voices[l],at,.83,l===11?.52:.92,.27,len-at]);
    if(l===4||l===1)for(let j=0;j<3;j++)
      q.push(['boss',l===1?'metal':'stone',len*(.05+j*.23),.54,l===1?1.8:.72,j%2?.19:-.19,.29]);
    if(l===9)q.push(['boss','roar',len*.24,.78,1.08,-.44,len*.49]);
    if(l===10||l===11){
      q.push(['boss','depth',0,.88,.8,-.24,len*.91],['boss',l===10?'shard':'stone',len*.3,.79,.61,.36,len*.52]);
    }
    return q;
  }
  function action(l,e,kill,lost){
    const q=[],[mat,tail]=materials[l],hit=e.contact,v=variations[take++%5];
    const clip=(bus,key,start,vol,rate=1,pan=0,len,hz)=>q.push([bus,key,start,vol,rate*v,pan,len,hz]);
    const fx=(...args)=>clip('magic',...args),boss=(...args)=>clip('boss',...args);
    if(e.ok){
      const [key,rate]=casts[e.kind]||casts.rune;
      const power=e.base===50?.57:e.reflect?1.1:e.fast?.95:.75;
      fx(key,0,power,rate,-.31,hit+.16);
      if(e.kind==='barrage')for(let j=1;j<=2;j++)fx(key,j*.09,.58,1.4+j*.07,-.3+j*.2,.16);
      if(e.reflect)boss(voices[l],.01,.59,1.43,.35,.26);
      if(e.kind==='eternal'||e.kind==='dawn'){
        fx('wings',hit*.32,.95,.86,-.16);
        fx('charge',hit*.62,1,.74,.1);
        fx('metal',hit-.17,.61,.72);
      }
      if(e.sourceRank>=2)fx('swish',Math.max(0,hit-.16),.48,1.38,.08,.21);
      boss(mat,hit,power,l===4?.74:1,.31,e.base===50?.33:.72);
      boss(tail,hit+.045,.61*power,1.21,.42,.41);
      if(e.fast||e.reflect)fx('burst',hit,.53*power,.86,.25,.43,2200);
      if(e.backlash)boss('water',hit+.08,1,.75,-.32);
      if(e.judgement){
        for(let j=0;j<6;j++)fx(j%2?'swish':'metal',.12+j*.113,.38,1.28+j*.052,(j-2.5)*.17,.24);
        fx('burst',1.02,.88,.82,.19);fx('shard',1.11,.55,1.12,.24);
      }
      if(e.ascend&&!kill){
        if(e.rank===5){
          fx('paper',.34,.9,1.1,-.3,.49);fx('charge',.63,.89,1.2,0,.45);
          fx('wings',1.3,1.2,1.13,-.28);fx('wings',1.37,.92,1.02,.28);
          fx('burst',1.34,.72,.68,0,.87);fx('shard',1.76,.38,.75,0,.63);
        }else{
          fx(['','paper','shard','metal','charge'][e.rank],hit+.06,.74,1.14,-.2,.4);
          if(e.rank>=3)fx('wings',hit+.07,.94,1.47,-.3,.71);
          if(e.rank===4)fx('wings',hit+.21,.74,1.68,.22,.6);
        }
      }
      if(e.transition&&!kill){
        const delay=e.rank===5?1.52:.61;
        boss(l===9?'groan':l===10?'shard':e.transition===3?'metal':'stone',delay,.85,.69,.3);
        boss(l===9?'water':l===10?'rumble':e.transition===3?'shard':'metal',delay+.35,.86,.77,-.12);
        if(l===11)boss(e.transition===2?'wings':'burst',delay+.85,1,.68,.18);
      }
      if(kill){
        boss(voices[l],hit+.09,1,.74,.2);
        boss(mat,hit+.47,.87,.6,.34);
        boss(l===0?'paper':l===6||l===10?'shard':l===9?'water':'rumble',hit+.82,.94,.79);
      }
    }else{
      boss(voices[l],0,.88,1.12,.36,.8);
      boss(l>=8&&l<12?'water':'swish',.13,.78,.94,.1,.35);
      fx('flap',hit,.87,.68,-.32);
      fx('shard',hit+.07,.51,.87,-.29,.5);
      if(e.transform)fx('wings',hit+.22,.53,.71,-.33,.85);
    }
    if(l>=18){
      if(e.awaken)fx('wings',.1,1,.76);
      if(e.warning)boss(l===19?'metal':'stone',.04,.66,l===19?.51:.7,.25);
      if(e.transition){boss(l===23?'depth':voices[l],1.05,.95,.65);fx('shard',1.56,.85,.7)}
      if(e.ultimate&&!e.short){fx('paper',.62,.85,.7);fx('wings',2.35,.9,.7);fx('burst',5.6,1,.59)}
    }
    if(e.master)fx('wings',hit,.84,.75);
    if(e.frenzy)boss('groan',hit,.71,.62);
    if(e.ultimate)fx('burst',hit+.11,1,.59);
    if(lost)fx('rumble',hit+.28,1,.72,-.14,1.1);
    return q;
  }
  return {assets,entrance,action};
})();
