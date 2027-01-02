/* The Chapter V traveller keeps the same hood, scarf, belt and joints.
   The feathers are drawn behind the cloak in the traveller's local space. */
const SilentFinalHero=(()=>{
  'use strict';
  const {sin,cos,min,max}=Math;
  const ink='#090d1b',gold='#efb960',paper='#fff2c2',jade='#8bffe2',lilac='#c0a8ff';
  // The visor is shadow under cloth. There is no uncovered face in any form.
  function veil({shape,stroke},x,y){
    shape(ink,x+1,y-1,x+7,y-6,x+14,y-4,x+13,y+4,x+3,y+6,x-1,y+4);
    stroke(x+7,y-7,x+13,y-5,'#55787b');
    stroke(x+3,y+6,x+12,y+4,'#b47543');
  }
  const disguise={wings(){},armor:veil};
  function shade(p,c,x,y,o){
    SilentArchivist.draw(p,c,x,y,{...o,regalia:disguise});
  }
  function draw(p,c,x,y,o){
    const {rank=1,t,scale=1,spread=0}=o;
    const accent=rank===3?lilac:jade;
    const pose={...o,rank,roomT:Math.max(34,(y-10)/scale-46),roomB:Math.max(30,(346-y)/scale+39),roomL:Math.max(32,(x-5)/scale-9),roomR:Math.max(32,(640-x-5)/scale)};
    const regalia={
      wings(r){SilentCelestialWings.draw(r,pose);SilentAscendantArmor.train(r,pose)},
      armor(r,u,v){SilentAscendantArmor.dress(r,u,v,pose)},
      hand(r,u,v){SilentDivineWeapons.hand(r,pose,u,v)},
      offhand(r,u,v){SilentDivineWeapons.sword(r,u,v,o.offAngle??3.7-o.swing,36,true)}
    };
    SilentArchivist.draw(p,c,x,y,{...o,regalia,twin:rank===3&&o.swing!=null});
    if(rank>1&&!o.quiet&&spread<.25){
      const u=x+34*scale,v=y-(64+4*sin(t*3))*scale;
      p.fade(min(1,(.25-spread)*8),()=>{
        p.glow(u,v,20,accent,.36);p.book(u,v,12);
        p.line(u,v+2,u+sin(t*9)*8,v-12,gold);
        for(let j=0;j<rank*2;j++){
          const a=t*2+j*2.4;
          p.dot(u+cos(a)*17,v+sin(a)*11,j%2?accent:gold);
        }
      });
    }
  }
  return {draw,shade};
})();
