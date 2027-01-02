/* Reactions share the boss's art ID. No second roll during an attack. */
const SilentHeroCounter=(()=>{
  'use strict';
  const {cos,sin,min,max,PI}=Math;
  const gold='#ffca72',jade='#70ffdf',ice='#fffbe2',violet='#aa93ff',ink='#0c1030';
  function school(id){
    if([0,2,10,13,16,18,20,31,32,33].includes(id))return 'blade';
    if(id===1||id===11)return 'lance';
    if([3,4,12,29].includes(id))return 'guard';
    if(id===5||id===24)return 'chain';
    if([7,17,30].includes(id))return 'gravity';
    if(id===15||id===27)return 'star';
    return 'mirror';
  }
  function draw(p,s,id,h,v,lock,wind,recoil){
    const {e,t,impact,lite}=s;
    const {ease}=SilentPalace,F=SilentClashEffects;
    const x=312,y=208,mode=school(id);
    if(!e.ok){
      if(recoil>.01)for(let j=0;j<(lite?6:14);j++){
        const a=j*2.4,m=h+cos(a)*recoil*81,n=v-59+sin(a)*recoil*52;
        p.poly(j%2?ice:violet,m,n,m+12*cos(a),n-12,m-4,n+2);
      }
      if(impact>.52&&impact<1.09)p.line(h+23,280,h+78,286,ice,3);
      return;
    }
    const q=1-ease(impact/.38);
    if(e.skill===0){
      p.line(h+23,v-47,x,y,ink,3);p.gem(x,y,6,violet);return;
    }
    if(e.skill===8&&impact>-.33&&impact<.32){
      const z=ease((impact+.33)/.65);
      p.fade(q,()=>{
        F.arc(p,x,y,65,3.3+z*5,1.9,gold);
        F.arc(p,x,y,72,-.4-z*5,-1.9,violet);
        if(impact>0){p.oval(x,y,22,22,ink);p.ring(x,y,23,23,gold);p.star(x+19,y-12,6,ice)}
      });
    }else if(e.skill===2&&impact>-.29&&impact<.25){
      const k=ease((impact+.29)/.29);
      p.fade(q,()=>{p.line(x,64,x,288,gold);SilentObserved.sword(p,x,32+82*k,PI/2,94,ice,8)});
    }
    if(!e.reflect||impact<-.24||impact>.4)return;
    const r=24+lock*29;
    p.fade(q,()=>{
      if(mode==='blade'){
        SilentObserved.sword(p,x-39,y-35,.74,69,ice,4);
        SilentObserved.sword(p,x-34,y+34,-.74,69,gold,4);
      }else if(mode==='lance'){
        p.ring(x,y,14,61,jade);p.ring(x+80,y-31,14,40,violet);
        SilentObserved.sword(p,x+30,y-11,-.39,103,ice,6);
      }else if(mode==='guard'){
        for(let j=0;j<3;j++)p.ring(x-12+j*8,y,17,66-j*6,j%2?ice:jade);
      }else if(mode==='chain'){
        for(const d of [-1,1]){
          SilentFallen.chain(p,x+d*31,y-61,x+d*48*recoil,y-3,6,t,gold,6);
          F.arc(p,x,y,58,d*PI*.5,1.65,ice);
        }
      }else if(mode==='gravity'){
        for(let j=0;j<6;j++){
          const n=288-((t*203+j*41)%187);p.ring(x,n,41+j*6,8,jade);
          p.line(x+sin(j*8)*51,n,x+sin(j*8)*51,n-17,violet);
        }
      }else if(mode==='star'){
        for(let j=0;j<12;j++)p.star(x+cos(j*2.4)*r*1.6,y+sin(j*2.4)*r,5,gold);
      }else for(let j=0;j<6;j++){
        const a=j*PI/3,b=a+PI/3;
        p.poly('#629cf17a',x,y,x+r*cos(a),y+r*sin(a),x+r*cos(b),y+r*sin(b));
        p.line(x+r*cos(a),y+r*sin(a),x+r*cos(b),y+r*sin(b),ice,2);
      }
    });
  }
  return {draw,school};
})();