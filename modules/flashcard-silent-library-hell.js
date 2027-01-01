/* Painted at 448 x 252. The masonry, distant cities and sky are baked once. */
const SilentHell=(()=>{
  'use strict';
  const {sin,round,min,max,abs}=Math;
  const clamp=x=>max(0,min(1,x)),ink='#100b1d',ice='#73ffea',gold='#ffc163',white='#fff5cf';
  const colors=['#fc6530','#5edfd2','#fa9c53','#ff4560','#ff892e','#da91ff'];
  function create(p,c,i){
    const {poly,box,line,oval,gem,glow}=p;
    const col=colors[i],world=SilentWorlds.create(p,c,i+12);
    const cache=p.layer(448,252);cache.opaque=true;
    let pressure=0;
    return function draw(time,ratio,charge,e,still,lite,b){
      if(b.film!=null)return SilentHellStory.paint(p,c,b.film,time,lite||still);
      const start=performance.now();
      // Hold the impact pose for a few frames without changing the quiz or sound clocks.
      const age=e?(time-e.at)/1000:99,contact=e?.contact||0,hit=!!e?.ok;
      const hold=e&&!hit&&!lite&&!still?min(.045,max(0,age-contact)):0;
      const dt=age-hold,impact=dt-contact;
      const entry=b.entry??1,kill=ratio===0,t=still?0:time/1000-hold;
      const death=kill?(still?1:clamp((dt-e.contact)/(SilentHellMatch.levels[i].end/1000-e.contact))):0;
      const shift=!still&&b.morph?clamp(dt*1000/e.sceneMs):0;
      const phase=b.morph&&!still&&shift<.4?e.form:b.phase;
      const unfold=shift?SilentLiving.ease((shift-.39)/.43):SilentLiving.ease((entry-.13)/.6);
      const shock=still||impact<0?0:clamp(1-impact/.33)**2;
      const attack=still||hit?0:clamp(1-abs(impact)*4);
      const cast=still?0:max(b.warn?.66:0,clamp((charge-.45)*2));
      const anchor=[305,313,308,312,303,306][i],y=205;
      const x=anchor+round((i===0?sin(t*2.5)*13:0)+shock*3);
      const before=!still&&e&&impact<0;
      const pose=before?{...b,keys:e.oldKeys??b.keys,seal:e.oldSeal??b.seal,chain:e.oldChain??b.chain}:b;
      const a={t,phase,cast,hit:hit?shock:0,attack,death,entry,unfold,lite,b:pose};
      const s={level:i+12,x:anchor-7,y:[171,135,130,107,129,116][i],event:e,dt,impact,hit,t,lite};
      const shake=lite?0:round((!hit&&i===4?3:2)*shock*sin(time*.068));
      c.save();if(shake)box(0,0,448,252,ink);c.translate(shake,0);
      const scene={...s,phase,shift,still,b,i,entry,kill,death,shock,cast,attack};
      const motion=SilentInfernalDuel.pose(scene);
      a.motion=motion;
      if(motion.active&&i===4)a.lite=true;
      // Drop distant particles before dropping frames in the foreground.
      const conserve=pressure>2||motion.active&&i===4;
      world.backdrop(conserve?{...scene,lite:true}:scene);
      if(phase>1){
        if(i===1)for(let j=0;j<9;j++){
          const u=24+j*48,h=187-(j*17+t*22)%95;
          glow(u,h,9,ice,.45);line(u,h,u+sin(t*4+j)*3,h+9,ice,2);
        }
        if(i===0||i===4)for(let j=0;j<18;j+=conserve?2:1){
          const u=6+26*j,v=197-((t*65+j*23)%66);
          poly('#fa492948',u-10,207,u+sin(t*4+j)*6,v,u+9,207);
        }
      }
      if(!still)for(let j=0;j<(lite||conserve?12:42);j++){
        const u=8+(j*193)%424+sin(t*2+j)*5,v=213-(j*43+t*(8+j%17))%197;
        if(i===4&&phase>1&&j%5===0)line(u,222-v,u-10,241-v,gold,2);
        else box(u,v,1+j%2,2,j%3?col:gold);
      }
      world.combat(scene);
      if(i===3)for(let j=0;j<3;j++)gem(151+j*23,phase===1?107:76,6,j<pose.seal?white:ink);
      SilentInfernalDuel.floorFX(p,c,scene,motion);
      oval(anchor+motion.dx,209,i===0?42:70,6,ink);
      if(death<.5&&!(motion.active&&(i===0||i===3)))p.fade(1-death*2,()=>SilentCalamities.behind(p,scene));
      const rise=round((1-unfold)*(shift?12:i===3?-72:56));
      if(death<.95)p.fade(motion.alpha*clamp(entry*3)*(1-SilentLiving.ease((death-.14)/.81)),()=>{
        c.save();c.bottom=213;
        SilentInfernalBoss.draw(p,c,i,x+motion.dx,y+rise+motion.dy,a);
        if(i===5&&entry>.8&&!rise)SilentMalareth.front(p,scene);
        c.restore();
      });
      if(!kill&&!before&&(b.block||b.challenge==='safe'))for(const d of [-1,1])
        SilentFallen.chain(p,x-62,164+d*21,x+54,164-d*21,23,t,gold,0);
      SilentFallOfKings.omen(p,scene);
      SilentInfernalDuel.hero(p,c,before?{...scene,b:pose}:scene,motion,cache);
      if(!still){
        SilentInfernalArts.paint(p,scene,motion);
        SilentInfernalDuel.response(p,scene);
        SilentInfernalDuel.finish(p,c,scene,motion,cache);
        SilentInfernalSkills.cast(p,c,scene);
        SilentFallOfKings.coronation(p,scene);
        if(shift)SilentHellPhases.paint(p,c,scene);
        if(death&&!e.ultimate)SilentHellPhases.defeat(p,scene);
      }
      c.restore();
      const ms=performance.now()-start;
      pressure=min(10,max(0,pressure+(ms>14?1:ms<10?-.3:0)));
    };
  }
  return {create};
})();
