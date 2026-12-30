/* Painted at 448 x 252. The masonry, distant cities and sky are baked once. */
const SilentHell=(()=>{
  'use strict';
  const {sin,cos,round,min,max,PI,abs}=Math;
  const clamp=x=>max(0,min(1,x)),ink='#100b1d',red='#fd4056',ice='#73ffea',gold='#ffc163',white='#fff5cf';
  const colors=['#fc6530','#5edfd2','#fa9c53','#ff4560','#ff892e','#da91ff'];
  function create(p,c,i){
    const {poly,box,line,oval,gem,ring,star,glow}=p;
    const col=colors[i],world=SilentWorlds.create(p,c,i+12);
    return function draw(time,ratio,charge,e,still,lite,b){
      if(b.film!=null)return SilentHellStory.paint(p,c,b.film,time,lite||still);
      const dt=e?(time-e.at)/1000:99,impact=dt-(e?.contact||0),hit=!!e?.ok;
      const entry=b.entry??1,kill=ratio===0,t=still?0:time/1000;
      const death=kill?(still?1:clamp((dt-e.contact)/(SilentHellMatch.levels[i].end/1000-e.contact))):0;
      const shift=!still&&b.morph?clamp(dt*1000/e.sceneMs):0;
      const phase=b.morph&&!still&&shift<.4?e.form:b.phase;
      const unfold=shift?SilentLiving.ease((shift-.39)/.43):SilentLiving.ease((entry-.13)/.6);
      const shock=still||impact<0?0:clamp(1-impact/.33)**2;
      const attack=still||hit?0:clamp(1-abs(dt-.38)*5);
      const cast=still?0:max(b.warn?.66:0,clamp((charge-.45)*2));
      const anchor=[305,313,308,312,303,306][i],y=205;
      const x=anchor+round((i===0?sin(t*2.5)*13:0)+shock*3);
      const a={t,phase,cast,hit:hit?shock:0,attack,death,entry,unfold,lite,b};
      const s={level:i+12,x:anchor-7,y:[171,135,130,107,129,116][i],event:e,dt,impact,hit,t,lite};
      const shake=lite?0:round(2*shock*sin(t*68));
      c.save();if(shake)box(0,0,448,252,ink);c.translate(shake,0);
      const scene={...s,phase,shift,still,b};
      world.backdrop(scene);
      if(phase>1){
        if(i===1)for(let j=0;j<9;j++){
          const u=24+j*48,h=187-(j*17+t*22)%95;
          glow(u,h,9,ice,.45);line(u,h,u+sin(t*4+j)*3,h+9,ice,2);
        }
        if(i===0||i===4)for(let j=0;j<18;j++){
          const u=6+26*j,v=197-((t*65+j*23)%66);
          poly('#fa492948',u-10,207,u+sin(t*4+j)*6,v,u+9,207);
        }
      }
      if(!still)for(let j=0;j<(lite?12:42);j++){
        const u=8+(j*193)%424+sin(t*2+j)*5,v=213-(j*43+t*(8+j%17))%197;
        if(i===4&&phase>1&&j%5===0)line(u,222-v,u-10,241-v,gold,2);
        else box(u,v,1+j%2,2,j%3?col:gold);
      }
      world.combat(scene);
      if(i===3)for(let j=0;j<3;j++)gem(151+j*23,phase===1?107:76,6,j<b.seal?white:ink);
      oval(anchor,209,i===0?42:70,6,ink);
      if(b.block)SilentFallen.chain(p,x-62,189,x+54,154,23,t,gold,0);
      const rise=round((1-unfold)*(shift?12:i===3?-72:56));
      if(death<.95)p.fade(clamp(entry*3)*(1-SilentLiving.ease((death-.14)/.81)),()=>{
        c.save();c.bottom=213;
        SilentInfernalBoss.draw(p,c,i,x,y+rise,a);
        c.restore();
      });
      if(shift||death){
        const f=shift||death,q=sin(f*PI);
        if(!lite)glow(x,128,111,col,.68*q);
        for(let j=0;j<(lite?9:36);j++){
          const v=j*2.4+t*.62,r=(22+j%11*8)*q;
          star(x+cos(v)*r,128+sin(v)*r*.75,j%3?1:3,j%3?col:white);
        }
        if(shift){
          // Each seal breaks along its own axis before the second silhouette resolves.
          for(let j=0;j<(lite?4:9);j++){
            const a=j*2.4+t*.48,u=x+cos(a)*117*q,v=127+sin(a)*74*q;
            if(i===0)poly('#ff7d305f',u-8,209,u,209-abs(v-209)*q,u+10,209);
            if(i===1)line(u,v,u+7,v-22,'#f3d4a1',3);
            if(i===2&&j<6)SilentFallen.chain(p,u,v,x,129,13,t,gold,9);
            if(i===3)line(u,v,x+cos(a+.2)*118*q,127+sin(a+.2)*74*q,red,3);
            if(i===4)line(u-26,v-51,u,v,j%2?red:gold,4);
            if(i===5){
              if(phase<3)p.book(u,v,round(12*q));
              else poly(gold,u,v,u-4,v+9,u+6,v+22);
            }
          }
          const w=round(32*clamp(1-abs(f-.4)*6));
          SilentWorlds.fracture(p,x,w,col,lite,[.68,-.45,0,.38,-.7,phase===3?0:.53][i]);
          ring(x,129,round(q*121),round(q*82),gold);
          p.fade(min(clamp(f*5),clamp((1-f)*5)),()=>{
            box(78,12,292,31,'#0f071edf');p.text(e.scene.toUpperCase(),224,33,white,15);
          });
        }else{
          const f=SilentLiving.ease((death-.36)/.55);
          const u=x+(78-x)*f,v=132+47*f-58*sin(PI*f);
          ring(u,v,14,14,col);gem(u,v,9,col);star(u,v,4,white);
        }
      }
      const controlled=b.control||0;
      // The shadow takes the strings for two answers. Mastery binds it in orbit.
      if(controlled<0){
        const h=109+sin(t*3)*4;
        for(const d of [-1,1]){
          const u=78+d*47,v=h+sin(t*3+d)*7;
          poly(ink,78,h+11,u,v-25,u-d*7,v-3,u+d*8,v+13,u-d*16,v+5,78,h+28);
          line(u,v-25,u-7*d,v-3,red,2);
          for(let j=0;j<3;j++){
            const q=u-j*d*7;
            line(q,v,q+d*4,v+11,red);
            line(q+d*4,v+11,78+d*(14+j*2),165+j*11,'#e5596fb5');
          }
        }
        oval(78,h,19,14,ink);oval(78,h,15,6,red);oval(78,h,3,9,ink);
        star(74,h-3,2,white);
      }else if(controlled>0){
        const f=t*.95;
        ring(78,157,56,56,'#78d2cfad');
        for(let j=0;j<6;j++){
          const a=f+j*PI/3,u=78+cos(a)*56,v=157+sin(a)*56;
          line(u,v,78+cos(a+.27)*56,157+sin(a+.27)*56,j%2?ice:gold,2);
          gem(u,v,4,ink);star(u,v,3,j%2?gold:ice);
        }
      }
      SilentFallen.draw(p,c,78,208,{t,lite,rot:b.rot,control:controlled,form:b.form,attack:hit?clamp(1-abs(impact+.11)*4):0,
        divine:b.form===6&&controlled>=0,down:b.lost,hurt:!hit||e?.backlash?shock:0});
      if(b.lock)SilentFallen.chain(p,52,174,105,155,13,t,gold,7);
      if(!still)SilentInfernalSkills.cast(p,c,s);
      if(!still&&e&&(e.master||e.frenzy)&&dt<.95){
        const col=e.master?ice:red;
        ring(78,166,round(16+dt*44),round(21+dt*53),col);p.text(e.master?'LÀM CHỦ':'ĐOẠT XÁ',79,102,col,12);
      }
      c.restore();
    };
  }
  return {create};
})();
