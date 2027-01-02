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
    ['paper','shard'],['metal','rumble'],['stone','metal'],['wings','shard'],['paper','hiss'],['depth','burst'],['metal','depth']
  ];
  const voices=['paper','wings','hiss','groan','stone','burst','shard','roar','groan','groan','hiss','rumble','roar','groan','metal','hiss','rumble','roar','groan','metal','rumble','wings','hiss','depth','depth'];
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
  const palaceMaterials=[null,['stone','depth'],['vi_fracture','shard'],['metal','rumble'],['vi_gust','depth'],['metal','swish']];
  function action(l,e,kill,lost){
    const q=[],[mat,tail]=l===24?palaceMaterials[e.form]:materials[l],hit=e.contact,v=variations[take++%5];
    const clip=(bus,key,start,vol,rate=1,pan=0,len,hz)=>q.push([bus,key,start,vol,rate*v,pan,len,hz]);
    const fx=(...args)=>clip('magic',...args),boss=(...args)=>clip('boss',...args);
    if(e.ok){
      const [key,rate]=l>=18&&e.skill===4?['shard',1.19]:casts[e.kind]||casts.rune;
      const power=e.base===50?.57:e.reflect?1.1:e.fast?.95:.75;
      fx(key,0,power,rate,-.31,hit+.16);
      if(e.kind==='barrage')for(let j=1;j<=2;j++)fx(key,j*.09,.58,1.4+j*.07,-.3+j*.2,.16);
      if(e.reflect)boss(voices[l],.01,.59,1.43,.35,.26);
      if(e.kind==='eternal'||e.kind==='dawn'){
        fx(l>=18?'paper':'wings',hit*.32,.95,.86,-.16);
        fx('charge',hit*.62,1,.74,.1);
        fx('metal',hit-.17,.61,.72);
      }
      if(e.sourceRank>=2)fx('swish',Math.max(0,hit-.16),.48,1.38,.08,.21);
      boss(mat,hit,l===24?power*.79:power,l===4?.74:l===24&&e.form===3?.71:1,.31,e.base===50?.33:.72);
      boss(tail,hit+.045,.61*power,1.21,.42,.41);
      if(e.fast||e.reflect)fx('burst',hit,.53*power,.86,.25,.43,2200);
      if(e.backlash)boss('water',hit+.08,1,.75,-.32);
      if(e.judgement&&!(l>=8&&l<12&&(kill||e.transition))){
        for(let j=0;j<6;j++)fx(j%2?'swish':'metal',.12+j*.113,.38,1.28+j*.052,(j-2.5)*.17,.24);
        fx('burst',1.02,.88,.82,.19);fx('shard',1.11,.55,1.12,.24);
      }
      if(e.ascend&&!kill&&!(l>=8&&l<12&&e.transition)){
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
      if(e.transition&&!kill&&l!==7&&(l<12||l>=18)){
        const delay=l>=8&&l<12?l===11?1.02:.66:e.rank===5?1.52:.61;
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
    if(l>=8&&l<12){
      // Match the contact, then let the phase scene or final blow own the tail.
      if(e.kind==='eternal'){
        fx('paper',.74,.72,.93,-.34,.52);
        fx('wings',2.48,.87,.8,-.24,.9);
        fx('swish',4.37,.72,.64,.12,.54);
        boss('shard',4.73,.64,.63,.36);
        boss('depth',5.39,.68,.79,.13,.96);
        fx('water',6.48,.62,.85,0,1.18);
      }else{
        if(e.reflect){
          fx(['water','metal','shard','paper'][l-8],.11,.61,1.23,-.3,.4);
          fx('swish',.32,.45,.82,.19,.28);
        }
        if(!e.ok||e.backlash){
          const key=l===8?'water':l===9?(e.target?'shard':'hiss'):l===10?['depth','swish','burst'][e.tone??0]:'rumble';
          boss(key,.1,.64,.93,.22,.46);
        }
        if(e.transition&&e.sceneMs&&!kill){
          const cut=e.sceneMs*.000405;
          boss(['water','charge','metal',e.form===1?'shard':'depth'][l-8],cut,.74,.71,.28,.84);
          fx(l===11?'wings':'swish',cut+.41,.6,.81,-.19,.61);
        }
      }
    }
    if(l>=4&&l<=7){
      if(e.reflect){
        boss(['stone','charge','shard','hiss'][l-4],.04,.59,.93,.3,.28);
        fx(['metal','burst','shard','wings'][l-4],.17,.62,1.16,-.28,.42);
      }else if(!e.ok){
        boss(['rumble','charge','shard','hiss'][l-4],.11,.65,e.counter?.74:1.05,.11,.59);
      }
      if(l===4&&!kill&&e.before?.armor===0&&e.skill==='armor'&&e.reform)
        boss('stone',hit+.08,.62,1.38,.35,.44);
      if(l===7&&e.sceneMs){
        if(kill){
          fx('swish',1.57,.84,.71,-.24);
          fx('shard',1.83,.66,.64,.31);
          boss('wind',2.55,.64,.75,.15,1.46);
          boss('water',3.82,.73,.72,-.14,2.1);
        }else{
          boss(e.transition===2?'wind':'metal',.55,.74,.62,.25,.82);
          boss(e.transition===2?'roar':'burst',1.28,.93,.71,.25);
          boss(e.transition===2?'wings':'rumble',1.39,.74,.68,-.15,1.41);
          if(e.transition===3)boss('shard',1.62,.59,.77,.39);
        }
      }
    }
    if(l>=12&&l<18){
      if(!e.ok){
        const cues=[['hiss','stone','roar'],['flap','metal','swish'],['metal','wind','stone'],
          ['swish','shard','hiss'],['stone','depth','rumble'],['paper','groan','charge']];
        const cue=cues[l-12][(e.move||0)%3];
        boss(cue,Math.max(.02,hit-.42),.59,.86,.23,.57);
        boss(['roar','metal','metal','shard','rumble','depth'][l-12],hit,.7,.72,-.25,.74);
        if(l===13&&e.move===0)for(let j=0;j<3;j++)boss('stone',.2+j*.14,.32,1.23,.38-j*.21,.14);
      }
      if(e.transition&&e.sceneMs){
        const cut=e.sceneMs*.0004;
        boss(['roar','wings','metal','shard','stone','depth'][l-12],cut-.31,.63,.77,.35,.87);
        boss(e.transition===3?'rumble':'burst',cut,.65,.8,.11,1);
      }
      if(e.ok&&!e.ultimate&&e.skill)
        fx(['paper','hiss','stone','metal','swish','rumble','wings'][e.skill],.08,.49,1.16,-.22,.48);
      if(e.master||e.frenzy)fx(e.master?'metal':'hiss',e.transition?.33:.62,.6,.82,-.31,.73);
      if(e.ultimate){fx('charge',.14,.74,.74,-.22,.98);fx('swish',1.22,.78,.68,.28,.49);fx('shard',2.7,.47,.77,.22,.87)}
    }
    if(l===24){
      const air=(...args)=>clip('air',...args);
      if(e.ultimate){
        air('wind',.02,1.05,.72,.18,2.8);
        boss('rumble',.2,.77,.68,.23,2.25);
        for(let d of [-1,1])fx('metal',2.25+d*.09,.51,d>0?.76:1.36,d*.51,.68);
        for(let j=0;j<4;j++)fx('water',2.51+j*.46,.4,1.18-j*.063,-.46+j*.08,.41);
        boss('swish',3.89,.75,.73,.4,.87);fx('metal',4.86,.94,.69,-.15);
        air('vi_wake',4.88,1.89,.72,-.48,1.17);
        for(let j=0;j<3;j++){
          fx('wings',6.22+j*.41,.63,.79+j*.098,j%2?.31:-.31);
          air('vi_gust',6.28+j*.41,.91,.76+j*.09,0,1);
        }
        fx('charge',7.53,.8,.65);fx('paper',8.63,.85,.82);
        for(let j=0;j<5;j++)boss('shard',10.29+j*.44,.38,.7+j*.12,(j-2)*.36);
        fx('paper',13.72,.64,.8);fx('flap',15.03,.78,.83);
        for(let j=0;j<5;j++)fx('paper',16.15+j*.46,.29,1.41+j*.062,(j-2)*.14,.3);
        fx('swish',20.44,.6,.66,-.17,.68);
        fx('metal',21.35,.89,1.16);boss('depth',21.41,.9,.73);fx('vi_fracture',21.53,.76,.72,.27,1.46);
        fx('water',23.48,.48,.86);fx('water',25.5,.31,1.2,-.1,.44);
      }else{
        if(e.ok){
          fx('flap',.02,.3,.95,-.46,.34);
          if(e.skill===8){fx('metal',hit-.17,.42,1.42,-.43,.33);fx('metal',hit+.09,.42,.71,.18,.32)}
          if(e.skill===7)for(let j=0;j<4;j++)fx('shard',.04+j*.078,.22,.9+.14*j,-.32+j*.17,.31);
          if(e.skill===6)fx('water',hit,.54,.83,-.15,.55);
          if(e.awakening)fx('wings',hit,.57,.71,0,.69);
        }
        if(e.form===5){
          fx('metal',hit,e.reflect?.84:.55,e.reflect?1.34:.87,0,.57);
          if(e.sunder)boss('vi_fracture',hit+.18,.86,.87,.28,1.2);
          if(!e.ok)fx('water',hit+.68,.78,.81,-.5);
          if(e.cataclysm&&e.sceneMs){
            boss('rumble',1.08,.76,.67,0,2.6);
            fx('charge',3.7,.84,.72,.15,2.4);fx('vi_gust',5.7,.64,.86,0,1.57);
            fx('swish',6.34,.89,.72,.27);boss('depth',6.78,.92,.63);fx('metal',6.79,.84,.8,-.21);
            air('vi_wake',6.81,1.72,.68,-.16,1.4);
          }
        }
        if(e.transition===5&&e.sceneMs){
          for(let j=0;j<6;j++)boss('shard',.32+j*.28,.4,1.32-j*.12,j%2?.47:-.47);
          boss('depth',4.21,.81,.68);fx('water',6.81,.63,.8);
          for(let j=0;j<6;j++)boss('metal',8.12+j*.52,.65,.69+j*.095,.35,.55);
          fx('swish',12.93,.75,.91);fx('metal',13.35,.84,1.2);boss('vi_fracture',13.38,.62,.91);
        }
        boss(['','stone','shard','metal','depth','swish'][e.form],.06,.54,.84,.27,.55);
        if(e.ok)fx(e.rank===1?'paper':e.rank===2?'water':'metal',.11,.56,1.23,-.24,.55);
        // The first ripple is at the caster, the splash at the other bank.
        const dir=e.ok?1:-1;
        air('vi_wake',.01,1.42,1.26,-dir*.53,.41);
        air('wind',.04,.85,1.34,-dir*.27,.54);
        if(e.form===4||e.skill===8)fx('vi_gust',.03,.36,1.34,-dir*.28,.65);
        air('vi_wake',hit,e.hint ? .89 : e.form===4?2.24:1.92,e.form===4 ? .74 : 1.08,dir*.49,.94);
        air(['','paper','shard','metal','rumble','swish'][e.form],hit+.095,.95,1.09,dir*.57,.55);
        if(e.transition&&e.sceneMs){
          const cut=e.sceneMs*.00045;
          air('vi_wake',cut,1.86,.69,.35,1.15);
          boss('vi_fracture',cut-.11,.76,e.transition===4?.65:1.06,.23,1.83);
          if(e.transition===3||e.transition===5){
            fx('vi_gust',cut+.43,.87,.81,-.25,1.32);
            air('vi_wake',e.sceneMs*.00094,1.85,1.11,-.48,.68);
          }
          boss('depth',cut-.55,.75,.67);
          fx(['','','shard','metal','roar','paper'][e.transition],cut,.88,.7);
          fx(e.transition%2?'flap':'wind',cut+.64,.7,.66);
        }
      }
    }else if(l>=18){
      if(e.awaken)fx('paper',.1,.74,.8);
      if(e.warning)boss(l===19?'metal':'stone',.04,.66,l===19?.51:.7,.25);
      if(!e.ok)boss(['flap','metal','rumble','shard','paper','depth'][l-18],hit*.4,.64,.8,.28,.62);
      if(e.ok&&!e.ultimate){
        fx(['water','paper','swish','charge','shard','wind','water','metal','swish'][e.skill],.1,.46,1.1,.13,.4);
        if(e.skill===2)fx('metal',hit-.078,.47,1.47,.34,.38);
        if(e.skill===8)fx('metal',hit-.17,.46,1.22,.22,.28);
        if(e.skill===4)boss(['flap','metal','stone','shard','paper','depth'][l-18],.22,.51,.87,.23,.36);
      }
      if(e.transition){
        const cut=(e.sceneMs||2450)*.00042;
        boss(l===23?'depth':voices[l],cut-.45,.87,.65);
        fx(['shard','metal','rumble','shard','paper','depth'][l-18],cut,.79,.74);
        if(l===23&&e.transition===4){fx('flap',.62,.75,.82);fx('paper',2.39,.82,.67);boss('metal',3.64,.74,.58)}
      }
      if(e.ultimate&&!e.short){
        fx('metal',.62,.68,.7);fx('wind',1.3,.62,.86);fx('paper',3.12,.8,.7);
        fx('flap',4.13,.71,.78);fx('hiss',4.92,.48,1.13);fx('water',6.71,.51,.85);
      }
    }
    if(e.master)fx('wings',hit,.84,.75);
    if(e.frenzy)boss('groan',hit,.71,.62);
    if(e.ultimate)fx('burst',hit+.11,1,.59);
    if(lost)fx('rumble',hit+.28,1,.72,-.14,1.1);
    return q;
  }
  return {assets,entrance,action};
})();
