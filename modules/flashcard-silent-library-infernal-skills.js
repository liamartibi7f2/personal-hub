const SilentInfernalSkills=(()=>{
  'use strict';
  const {sin,cos,round,min,max}=Math;
  const gold='#ffbb59',ice='#81fff2',red='#fd2949',white='#fff2cf';
  function cast(p,c,s){
    const {event:e,dt,x,y,impact,lite,hit}=s;
    if(!e||dt<0)return;
    if(e.ultimate){SilentRebirth.ending(p,c,s);return}
    if(e.break&&impact>=0&&impact<.52){
      if(e.oldLock)SilentSpellcraftIV.burst(p,78,168,impact/.52,45,gold,lite);
      if(s.i===3)for(let j=0;j<3;j++)
        SilentSpellcraftIV.burst(p,151+j*23,e.form===1?107:76,impact/.52,32,red,lite);
    }
    if(impact>.84)return;
    const {star,box,ring}=p;
    if(impact<.48){
      if(hit){
        p.fade(1-SilentSpellcraftIII.ramp(impact,.22,.48),()=>SilentSpellcraftIV.cast(p,c,s));
        if(e.reflect&&impact<0){
          const k=dt/e.contact;
          SilentSpellcraftIII.stream(p,x,y,113,162,-39,Math.min(1,k*2),gold,4);
          SilentSpellcraftIV.arc(p,84,161,33,0,5,ice);
        }
      }else SilentCalamities.attack(p,s);
    }
    if(impact<0)return;
    if((e.backlash||e.guarded&&hit)&&impact<.5){
      ring(78,164,round(9+impact*67),round(9+impact*67),red);
      p.text(e.guarded?'KHIÊN':'−1 ♥',78,147-impact*60,e.guarded?ice:red,15);
    }
    const q=hit?x:78,n=hit?y:168;
    p.fade(max(0,min(1,(.83-impact)*3)),()=>{
      if(impact<.25){ring(q,n,round(9+impact*125),round(9+impact*125),gold);star(q,n,round(21-impact*70),white)}
      for(let j=0;j<(lite?5:19);j++){
        const f=impact*(55+j*3),m=q+cos(j*8)*f,h=n+sin(j*8)*f+51*impact*impact;
        if(m>7&&m<440&&h<208&&h>24)box(m,h,3,2,j%2?red:white);
      }
      p.text(hit?(e.damage?'−'+e.damage:'CÒN XÍCH'):e.guarded?'KHIÊN':'−1 ♥',q,n-18-22*impact,hit?gold:red,17);
    });
  }
  return {cast};
})();
