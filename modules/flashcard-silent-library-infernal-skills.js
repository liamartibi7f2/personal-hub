const SilentInfernalSkills=(()=>{
  'use strict';
  const {sin,cos,PI,round,min,max}=Math;
  const gold='#ffbb59',ice='#81fff2',red='#fd2949',white='#fff2cf',night='#160f23';
  function cast(p,c,s){
    const {event:e,dt,x,y,t,impact,lite,hit,level}=s;
    if(!e||dt<0||impact>.84)return;
    const {line,star,box,ring,gem,poly,oval}=p;
    const a=109,h=170,k=min(1,dt/e.contact),u=a+(x-a)*k,v=h+(y-h)*k;
    if(!hit){
      const q=x+(76-x)*k,n=y+(h-y)*k;
      if(impact<.13){
        if(level===17&&e.form===2){
          // Malareth remembers the librarian's old judgement.
          for(let j=-1;j<=1;j++)SilentSkills.sword(p,q+7,n+j*17,-35,11,4,j?gold:ice);
        }else if(level===13){
          SilentSkills.sword(p,q+18,n-14,-33,28,5,ice);
          for(let j=0;j<6;j++)box(q+j*6,n-j*4,3,2,ice);
        }else if(level===15){
          for(let j=0;j<7;j++)gem(q+sin(t*13+j)*13,n+cos(t*13+j)*14,4,red);
        }else if(level===14)SilentFallen.chain(p,x,y,q,n,30,t,gold,6);
        else if(level===16)SilentLibraryEffects.bolt(p,q,23,q,n,t,gold);
        else for(let j=-1;j<=1;j++)line(q+39,n+j*9-15,q,n+9*j,red,3);
        star(q,n,7,white);
      }
    }else if(e.ultimate){
      for(let j=0;j<6;j++){
        const a=PI*j/3+t;
        const w=round(60+14*cos(t*3));
        gem(77+cos(a)*w,138+sin(a)*56,6,j%2?gold:red);
      }
      if(k<.92)SilentSkills.glyphs(p,s,a,h,x,y,k,white,j=>-22+(j%4)*12);
      if(k>.31)for(let j=0;j<5;j++)SilentFallen.chain(p,222+j*43,209,x,y+(j-2)*19,20,t,gold,9);
      if(k>.69&&k<1)box(0,0,448,252,'#09051ade');
      if(k>.73)line(91,203,414,49,red,2);
      if(impact>=0)line(91,203,414,49,white,round(1+6*(1-impact)));
    }else if(impact<.13){
      SilentSkills.glyphs(p,s,a,h,x,y,k,white,j=>-22+(j%4)*12);
      if(!e.skill){
        if(!e.fast&&!e.hint)SilentSkills.circle(p,a,h,15,t*3,ice);
        oval(u,v,7,6,'#441350');star(u,v,5,ice);
      }else if(e.skill===1){
        for(let j=0;j<9;j++)oval(u-j*4,v+sin(t*24+j)*3,10-j,8-j*.73,j%2?night:red);
        star(u,v,6,gold);
      }else if(e.skill===2){
        for(let j=0;j<6;j++){
          const q=175+j*29,n=204-max(0,min(1,k*1.8-j*.14))*(56+9*j);
          poly(night,q-8,210,q+12,n-6,q+9,210);poly(white,q-5,208,q+12,n,q,206);
          line(q+6,n+19,q+13,n+26,gold,2);
        }
      }else if(e.skill===3){
        for(const d of [-1,1])SilentFallen.chain(p,a,h,u,v,26,t,gold,35*d);
      }else if(e.skill===4){
        for(let j=-21;j<=21;j++){
          const m=j*.061;
          line(u+cos(m)*42,v+sin(m)*45,u-14+cos(m)*52,v+sin(m)*51,red,4);
          box(u+cos(m)*42,v+sin(m)*45,3,3,white);
        }
      }else if(e.skill===6){
        SilentSkills.circle(p,u,v,round(14+18*k),-t*4,ice);
        for(let j=0;j<6;j++){
          const a=j*PI/3-t*3;
          const r=17+34*(1-k);
          SilentSkills.sword(p,u+cos(a)*r,v+sin(a)*r,-21*cos(a),-21*sin(a),3,j%2?gold:ice);
        }
      }else{
        for(let j=0;j<6;j++){
          const q=x-52+j*21,n=40+(y-37)*min(1,k*1.6-j*.11+.04);
          line(q-16,n-28,q,n,red,7);oval(q,n,8,7,night);gem(q,n,5,gold);
        }
      }
    }
    if(impact<0)return;
    if(e.backlash&&impact<.5){
      ring(78,164,round(9+impact*67),round(9+impact*67),red);
      p.text('−1 ♥',78,147-impact*60,red,15);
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
