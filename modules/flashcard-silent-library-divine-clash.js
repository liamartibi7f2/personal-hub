/* Both rigs use the same approach and release curve. Slowing the blades
   at the bind never changes the answer clock or the time of damage. */
const SilentDivineClash=(()=>{
  'use strict';
  const {sin,cos,min,max,abs}=Math;
  const ink='#221528',white='#fff6da',gold='#ffcb74',jade='#65eddf',red='#fa315d';
  function draw(ctx,s,field,ratio){
    const {p,c,weather,mirror}=ctx,{t,lite,still,dt,e,b,impact}=s;
    const {ease,sat}=SilentPalace,F=SilentClashEffects;
    const action=!still&&e?.form===5&&dt>=0&&dt<(e.ok?1.15:1.86);
    const block=action&&e.reflect,fast=action&&e.fast,fail=action&&!e.ok;
    const id=action?(e.art??e.move??0):b.art??0;
    const approach=action?ease((dt/e.contact-.26)/.74):0;
    const wind=action?sin(sat(dt/e.contact)*Math.PI):0;
    // A short blade bind affects the pose, never the type-in or scene clock.
    const counterAge=impact-(block?.07:0);
    const release=action?ease((impact-(block?.105:.045))/(fail?.84:.47)):1;
    const lock=approach*(1-release),recoil=action?sin(sat(counterAge/(fail?.93:.46))*Math.PI):0;
    const moon=action&&e.skill===8,plunge=action&&e.skill===2;
    const guard=block&&SilentHeroCounter.school(id)==='guard';
    const jump=wind*(plunge?79:moon?43:block?14:fast?31:0);
    const cross=moon&&e.stage>0?recoil*95:0;
    const flip=moon&&e.stage>0?ease((impact-.025)/.46)*Math.PI*2:0;
    const evade=block&&e.stage===2?wind:0;
    const h=181+34*lock-17*wind-(fail?recoil*76:0)+cross+evade*55,v=286-jump-evade*68-recoil*(fail?26:moon?81:0);
    const x=451-10*lock+wind*53+(fail?-recoil*92:recoil*38);
    const y=284-((id===1||id===4||id===11)?wind*52:0);
    const hp=Math.round((action&&impact<0?e.hpBefore??ratio:ratio)*1000)/1000;
    const swing=-.52-(plunge?1.96:1.27)*wind+(moon?1.48:.64)*recoil;
    const angle=2.74+.54*lock+wind*1.52-recoil*.68;
    const stage=action?e.stage:b.stage;
    const cx=312,cy=208;
    if(action&&impact<.39){
      const z=ease(dt/e.contact);
      p.fade(.82*(1-ease(impact/.39)),()=>{
        SilentObservedArsenal.draw(p,s,id,cx,cy,z);
        if(stage===2&&!lite)SilentObservedArsenal.draw(p,s,id<17?28:16,cx,cy,z);
      });
      if(!lite&&wind>.25)for(let j=2;j>0;j--){
        p.fade(.13,()=>SilentFinalHero.shade(p,null,h-j*24,v+j*5,{t,scale:1.23,dash:lock,swing}));
      }
      if(wind>.18)for(let j=0;j<10;j++){
        const u=j%2?h:x,d=j%2?-1:1,n=167+j*13;
        p.line(u+d*50,n,u+d*(52+wind*(37+j*9)),n,j%2?'#77749d':'#b43e52');
      }
    }
    const open=block?lock:moon?lock*.86:plunge?wind*.83:fast?wind*.42:0;
    SilentHeroAwakening.wave(p,s,h,v,open);
    if(action)SilentHeroAwakening.special(p,s,h,v-59);
    SilentObserved.draw(p,c,x,y,{phase:5,t,hp,angle,step:lock,attack:lock,hit:fail?0:recoil,
      reach:fail?recoil:id>=1&&id<=5?wind:0,guard:id===4?lock:wind,void:stage===2});
    SilentFinalHero.draw(p,c,h-47*sin(flip),v-47*(1-cos(flip)),{t,rank:3,scale:1.23,pen:true,quiet:true,lite,step:lock,cast:lock,
      swing:action&&e.skill!==0?swing:undefined,offAngle:moon?3.41+wind*2-recoil*2.88:undefined,
      angle:plunge?.38*wind:moon?flip-.24*recoil:fail?-.38*recoil:0,combo:b.combo,wounded:b.hearts===1,
      dash:lock,spread:open,guardWing:guard?lock:0,hurt:fail?recoil:0,kneel:fail?ease(impact/.36)*(1-ease((impact-.9)/.34)):0});
    if(evade>.2&&!lite){
      p.line(153,218,h,v-53,jade);
      p.ring(h,v-54,41,9,gold);
    }
    if(action)SilentHeroCounter.draw(p,s,id,h,v,lock,wind,recoil);
    if(action&&impact>-.15&&impact<.29){
      const z=ease((impact+.15)/.44);
      p.fade(1-z,()=>{
        F.arc(p,x-72,y-71,105,4.81-z*1.71,-1.16,red);
        F.arc(p,h+51,v-54,61,-2.9+z*2.16,1.34,jade);
      });
    }
    mirror(t,5,287,field);weather.surface(field);
    if(action){
      F.burst(p,cx,cy,impact,lite,block?1.38:1);
      if(fail)F.burst(p,133,278,impact-.68,lite,.74);
      if(e.sunder||block)F.burst(p,x-17,y-80,impact-.18,lite,.83);
      if(e.ok&&impact>-.2&&impact<.36){
        const letters=e.letters||[];
        for(let j=0;j<min(12,letters.length);j++){
          const q=sat((impact+.2-j*.014)/.37);
          if(q>0&&q<1)p.text(letters[j],h+26+q*(x-h-29),212-sin(q*3.14)*(39+j%4*16),ink,14);
        }
      }
      if(!lite)F.zoom(ctx,cx,cy,lock*(block?.19:.1),impact>0?sin(impact*93)*max(0,1-impact*6)*4:0);
    }
    if(action||b.asking){
      const name=SilentObservedArsenal.title(id);
      const label=action&&block&&impact>=0?'PHẢN ĐÒN HOÀN HẢO':name;
      p.box(193,24,254,25,ink);
      for(const d of [-1,1]){p.line(320+d*130,36,320+d*155,36,ink);p.gem(320+d*132,36,4,red)}
      p.text(label,320,41,action&&block?jade:white,15);
      if(!action&&b.warn)p.text('Đúng nhanh để phản đòn',320,67,ink,13);
    }
  }
  return {draw};
})();