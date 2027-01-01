/* The last combat frame and the film share the white key. All reels remain seekable. */
const SilentRebirth=(()=>{
  'use strict';
  const {sin,cos,PI,round}=Math;
  const {blade,loop,nova,stream,ripple,ease,ramp}=SilentSpellcraftIII;
  const {ink,blood,gold,ice,white,palette,burst,eye,arc,key}=SilentSpellcraftIV;
  function ending(p,c,s){
    const {dt:t,impact:h,lite,x,event:e}=s;
    const {poly,line,star,gem,fade}=p;
    if(h<0){
      const z=ease(ramp(t,.04,.82));
      for(let j=0;j<5;j++){
        const a=j*PI*.4+t*3,X=107+cos(a)*(64-57*z),Y=123+sin(a)*(58-48*z);
        gem(X,Y,9,ink);gem(X,Y,6,palette[j]);star(X,Y,3,white);
        if(!lite)line(X,Y,107,133,palette[j]);
      }
      if(t>.48)fade(ramp(t,.48,.86),()=>{
        for(const d of [-1,1])arc(p,107,135,59,t*3+d*PI*.5,6,d>0?gold:blood);
        blade(p,118+136*z,122-75*z,-.53,168,10,gold);
        key(p,128,129,-.53,39,white);
      });
      if(t>1.05)fade(ramp(t,1.05,1.35)*.76,()=>{
        p.box(0,0,448,218,ink);
        line(67,201,413,48,blood,2);
        nova(p,303,97,23,gold,lite);
      });
      SilentSkills.glyphs(p,s,104,161,303,97,t/e.contact,white,j=>-18+j%4*11);
    }else{
      if(h<.88){
        const f=ramp(h,0,.88);
        if(!lite)ripple(c,303,100,109,4*(1-f));
        fade(1-f,()=>{
          SilentMalareth.swords(p,x,115,91+20*f,t,f);
          const w=round(22*(1-f)**3);
          poly(gold,53,208,175,159-w,427,36,243,130+w);
          line(53,208,427,36,white,1+w*.5);
        });
        burst(p,303,98,f,142,white,lite);
      }
      if(t>2.25){
        const f=ease(ramp(t,2.25,3.12));
        fade(f,()=>{
          SilentFallen.draw(p,c,322,193,{down:true,form:2,t,lite});
          key(p,300,116+41*(1-f),PI*.5,31,white);
          if(!lite)p.glow(300,116,26,gold,.4);
        });
      }
    }
  }
  function passage(p,t,lite){
    const {line,gem,poly,star,fade}=p;
    if(t>=12&&t<24.4){
      const a=ease(ramp(t,12,17)),b=ease(ramp(t,16.1,21.3));
      fade(a*(1-ramp(t,22,24.4)),()=>{
        for(const d of [-1,1]){
          const x=224+d*115;
          loop(p,x,135,66,67,d*.37,-t*d,ice,12);
          for(let j=0;j<18;j++){
            const v=j*PI/9-d*t*.7;
            line(x+cos(v)*62,135+sin(v)*62,x+cos(v)*74,135+sin(v)*74,gold,4);
          }
          for(let j=0;j<7;j++){
            const X=224+d*(23+j*19)*b,Y=188-(145-j*9)*b;
            line(224,201,224+d*13,128,gold,3);
            line(224+d*13,128,X,Y,j%2?ice:gold,2);
            gem(X,Y,4,white);
          }
        }
      });
      if(t>20.2)for(let j=0;j<12;j++){
        const a=j*PI/6+t*.37;
        const X=224+cos(a)*186,Y=130+sin(a)*83;
        line(X,Y,224+cos(a+.524)*186,130+sin(a+.524)*83,'#ffdd8aaa');
        star(X,Y,5,gold);
      }
    }else if(t>=24.4&&t<28.2){
      const f=ease(ramp(t,24.4,28.2));
      fade(1-ramp(f,.68,1),()=>{
        const X=104+120*f,Y=121+sin(f*PI)*21;
        poly(ink,X-17,Y-27,X,Y-13,X+21,Y-21,X+14,Y+4,X+32,188,X-24,204);
        eye(p,X,Y,11,1-f,blood);
        stream(p,X,Y,224,148,-36,f,gold,4);
      });
    }else if(t>=28.2&&t<32.4){
      key(p,224,51,t*1.5,22,white);loop(p,224,112,93,76,0,t,gold,12);
      for(const d of [-1,1])p.book(224+d*106,128+sin(t*3)*7,17);
    }
  }
  return {ending,passage};
})();
