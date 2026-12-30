/* Effects consume the paused game clock. They never own timers, DOM or input. */
const SilentLibraryEffects=(()=>{
  'use strict';
  const {PI,cos,sin,round,abs,min,max}=Math;
  const gold='#ffe390',ice='#82faff',white='#fffcea',fire='#ff6037',rose='#ffadf2';
  function bolt(p,x,y,u,v,t,color){
    for(let i=1,a=x,b=y;i<=12;i++){
      const f=i/12,j=i===12?0:sin(i*8+Math.floor(t*14))*8;
      const m=x+(u-x)*f+j,n=y+(v-y)*f+j*.7;
      p.line(a,b,m,n,color,2);p.line(a,b,m,n,white);
      if(i%4===0)p.line(m,n,m+j*2,n+9,color);
      a=m;b=n;
    }
  }
  // A single time sample drives both chapters. Hit-stop is visual only.
  function sample(level,time,ratio,charge,event,still,lite,b){
    const dt=event?(time-event.at)/1000:100;
    const hit=!!event?.ok,kill=ratio===0;
    const impact=dt-(event?.contact||0);
    const tier=event?.reflect?3:event?.base===50?0:event?.fast?2:1;
    const stop=still?0:[0,.03,.055,.08][tier];
    const t=still?0:time/1000-max(0,min(stop,impact));
    const age=impact-max(0,min(stop,impact));
    const kick=still||age<0?0:max(0,1-age/.31)**2;
    const recoil=hit?kick*[2,4,7,10][tier]*(level===4?.55:1):0;
    const shake=lite||still?0:round(kick*[0,.5,1,2][tier]*cos(impact*84));
    const entry=still?1:(b.entry??1);
    const death=kill?(still?1:min(1,dt*1000/SilentCinematics.defeatMs[level])):0;
    const fall=kill?max(0,min(1,(death-.2)/.62)):0;
    const cast=still?0:max((b.warn||b.counter) ? .65 : 0,(charge-.58)/.42,!hit&&dt<.35?sin(9*dt):0);
    const strike=still||hit?0:max(0,1-abs(dt-.36)*5);
    const [x,y]=[[224,91],[238,103],[240,94],[240,99],[241,107],[208,110],[255,102],[291,134]][level];
    const accent=['#cd8aff',gold,'#ff618c',ice,ice,ice,rose,fire][level];
    return {level,ratio,charge,event,b,still,lite,t,dt,hit,kill,impact,tier,kick,recoil,shake,entry,death,fall,cast,strike,
      x,y,hx:level<4?66:76,ground:level<4?149:187,accent,bolt};
  }
  // Final pass keeps a hit readable above the spell. Movement and opacity use
  // the same paused clock as the blade, including when a new question unlocks.
  function feedback(p,s){
    const {event:e,impact:t,hit,hx,ground,still}=s;
    if(still||!e||t<0||t>=.82||e.kind==='eternal'||e.kind==='dawn')return;
    const deep=s.level>=8;
    const color=!hit?'#ff94a3':e.reflect?ice:e.fast||e.power?gold:white;
    const title=e.break?'VỠ GIÁP':e.reflect?'PHẢN ĐÒN':e.power?'THỨC TỈNH':e.fast?'HOÀN HẢO':'';
    const x=hit?s.x:hx;
    const lift=1-(1-t/.82)**3;
    const y=max(deep?84:69,(hit?s.y:ground-24)-12)-lift*16;
    const show=min(1,t*34,(.82-t)*4.5);
    p.fade(show,()=>{
      if(hit&&title)p.text(title,x,y-(deep?16:13),color,deep?10:9);
      if(!hit||e.damage)p.text(hit?'−'+e.damage:'−1 ♥',x,y+3,color,deep?17:14);
      if(e.backlash)p.text('−1 ♥',hx,ground-61-lift*16,'#ff94a3',14);
    });
  }
  function combat(p,c,s){
    const {b,t,dt,impact,event:e,still,lite,hit,kill,tier,hx,ground:g,level}=s;
    if(s.entry<1)SilentCinematics.intro(p,c,s);
    if(kill&&level!==7)SilentCinematics.defeat(p,c,s);
    SilentAscension.draw(p,c,s,SilentHero.draw);
    if(still)return;
    if(level>=4&&level<8){
      SilentSpellcraftII.cast(p,c,s);
      return;
    }
    if(level<4){
      SilentSpellcraft.cast(p,s);
      if(e&&impact>=0&&impact<.82){
        SilentLiving.impact(p,s);
        if(!hit&&e.lostCombo>=3)for(let j=0;j<9;j++)
          p.text('✧',hx+sin(j*5)*28,g-19+impact*35,ice,7);
        feedback(p,s);
      }
      return;
    }
    if((b.warn||b.counter||s.cast>.2)&&!kill&&b.asking&&dt>.62){
      const u=s.x-23,v=s.y+10;
      p.ring(u,v,9,9,s.accent);p.star(u,v,round(3+sin(t*6)*2),s.accent);
      if(!lite)p.glow(u,v,19,s.accent,.5);
    }
    if(!e)return;
    SilentSkills.cast(p,s);
    SilentDivine.draw(p,c,s);
    if(impact<0||impact>.9)return;
    const a=hit?s.x:hx,d=hit?s.y:g-22;
    const col=hit?(e.reflect?ice:e.base===50?white:e.fast?gold:ice):'#ff7482';
    if(impact<.2){
      p.star(a,d,round(14-impact*58),white);
      if(tier>0){
        const r=round(6+impact*(72+tier*33));
        p.ring(a,d,r,r,col);
        if(tier>=2)for(const side of [-1,1])p.line(a-r,d-r*side,a+r,d+r*side,white,2);
      }
    }
    SilentLiving.impact(p,s);
    const n=hit?0:lite?5:[4,10,18,28][tier];
    for(let j=0;j<n;j++){
      const u=a+cos(j*7)*impact*(62+j*4),v=d+sin(j*5)*impact*84-63*impact+137*impact**2;
      if(v>g+1||v<9||u<10||u>p.width-10)continue;
      if(level===1 && j<3)SilentSkills.gear(p,u,v,4,t+j,gold);
      else if(level===6&&j%3===0)p.gem(u,v,2,rose);
      else if(level===2)p.line(u,v,u+4,v+5,'#ff5084');
      else if(level===3&&j%3===0)p.text('✦',u,v,ice,9);
      else if(level===0)p.oval(u,v,2,1,j%2?'#702cc2':white);
      else p.box(u,v,level===4?4:2,level===4?3:2,j%2?col:s.accent);
    }
    if(!hit&&e.lostCombo>=3){
      for(let j=0;j<9;j++)p.text('✧',hx+sin(j*5)*28,g-19+impact*35,ice,7);
      p.line(hx-23,g,hx-3,g-3,ice);p.line(hx+3,g+1,hx+24,g,ice);
    }
    feedback(p,s);
  }
  return {sample,combat,feedback,bolt};
})();
