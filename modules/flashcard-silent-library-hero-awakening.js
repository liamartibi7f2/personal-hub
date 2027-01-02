/* Visual milestones. Nothing in this module mutates a card or resolves a hit. */
const SilentHeroAwakening=(()=>{
  'use strict';
  const {sin,cos,PI,min,max}=Math;
  const mint='#72ffdf',light='#fff8d9',gold='#ffd78a',violet='#b9a9ff',red='#ff476c';
  function wave(p,s,x,y,power){
    const {t,lite,b,impact}=s;
    if(power<.04||s.still)return;
    if(b.combo>=7)for(let j=0;j<6;j++){
      const a=j*PI/3+t*2;
      p.gem(x+cos(a)*68,y-54+sin(a)*37,3,j%2?violet:light);
    }
    if(b.combo>=10&&!lite&&power>.61){
      // Only the outline is visible through the live wings. Avoid drawing
      // a second articulated body and another 30 translucent feather layers.
      for(const d of [-1,1])for(let i=0;i<3;i++){
        const a=-1.14+.63*i+.046*sin(t*4-i),r=power*(181-i*8);
        const m=max(3,min(636,x+d*r*cos(a))),n=max(6,y-61+r*sin(a));
        const u=x+d*54,v=y-79+14*i;
        p.poly('#9986f434',x,y-59,u,v-12,m,n,u+d*34,v+13);
        p.line(u,v-12,m,n,'#ceb5ff98');
        p.line(u+d*34,v+13,m,n,'#9edfff90');
        p.star(m,n,3,light);
      }
    }
    for(const d of [-1,1]){
      const u=x+d*power*81;
      p.poly('#87d9ee89',x,288,u,288,u+d*24,266-12*power,u,281,u-d*20,278);
      p.line(x,287,u,282,mint);
    }
    for(let j=0;j<(lite?4:12);j++){
      const a=j*2.4+t*.6,u=x+cos(a)*power*102,v=y-36+sin(a)*power*42;
      p.line(u,v,u+cos(a)*11,v+sin(a)*5,j%2?gold:light);
    }
  }
  function rise(p,s,x,y,k,third){
    const {t,b,lite}=s;
    if(k<.08||k>.92)return;
    const z=SilentPalace.ease((k-.16)/.47);
    const a=sin(k*PI);
    if(!third&&k<.55){
      for(let j=0;j<8;j++){
        const h=j*PI/4+t*.08;
        p.line(x,286,x+cos(h)*92*a,286+sin(h)*24*a,mint);
        const term=b.words?.[j%b.words.length];
        if(term)p.text(Array.from(term)[0],x+cos(h)*(81-43*z),y+sin(h)*53+44-71*z,light,13);
      }
    }
    if(k>.38)for(let j=0;j<(lite?10:26);j++){
      const h=t*1.53+j*2.4,r=(.65+.35*cos(j))*115*a;
      const u=x+cos(h)*r,v=y+sin(h)*r*.61+42-53*z;
      p.poly(j%3?light:third?violet:mint,u-4,v-8,u+5,v-4,u+3,v+9,u-6,v+4);
      p.line(u-3,v-4,u+2,v-2,gold);
    }
  }
  function special(p,s,x,y){
    const {e,t,impact,lite}=s;
    if(!e?.awakening||impact<-.43||impact>.42)return;
    const z=SilentPalace.ease((impact+.43)/.85);
    p.fade(sin(z*PI)*.9,()=>{
      if(e.awakening===1){
        for(let j=0;j<7;j++){
          const h=66+j*31;p.line(524,h,x-84,h+(y-h)*.77,mint);
          p.gem(x+31+j*17,h,3,light);
        }
        SilentHeroTechniques.seal(p,x,y,64,t,mint);
      }else if(e.awakening===2){
        SilentFallen.chain(p,472,92,292+171*z,218-118*z,14,t,red,48);
        for(const d of [-1,1])SilentHeroTechniques.seal(p,x+d*39,y,81,d*t*2,d>0?red:mint);
        p.book(x,y,18);
      }else{
        for(let j=0;j<5;j++){
          const u=73+j*56,v=137-43*sin(j*.785);
          SilentFinalHero.shade(p,null,u+(x-u)*z,v+(y-v)*z,{t,scale:.64,cast:z,dash:z,swing:j*.65-z,pen:true});
          if(!lite)p.line(u,v,x,y,j%2?gold:violet);
        }
      }
    });
    const name=['','Feeling','Nghịch Nhân Thiên Quả','Vĩnh Hằng Thánh Thư'][e.awakening];
    p.text(name,320,s.phase===5?83:44,light,15);
  }
  return {rise,wave,special};
})();