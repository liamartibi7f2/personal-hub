/* Cinematic cues are sampled from elapsed match time. Seeking or skipping creates no callbacks. */
const SilentCinematics=(()=>{
  'use strict';
  const {sin,cos,round,min,max,abs,PI}=Math;
  const clamp=x=>min(1,max(0,x));
  const ramp=(v,a,b)=>clamp((v-a)/(b-a));
  const gold='#ffd584',ivory='#fff4cf',ice='#96ffff',ink='#151128',red='#ef4267';
  const titles=['The Ink Devourer','The Clockwork Owl','The Word Weaver','The Nameless King',
    'The Bellbound Sentinel','Leviathan of the Storm','The Prism Stag','The Eclipse Sovereign'];
  const introMs=[1800,2100,2200,2800,2500,3000,3000,4200];
  const defeatMs=[2200,2400,2300,3200,3000,3200,3500,6000];
  function crown(p,x,y){
    p.poly(gold,x-15,y-11,x-5,y-4,x,y-17,x+6,y-4,x+14,y-12,x+11,y,x-11,y);
    p.line(x-10,y-3,x+10,y-3,ivory);p.gem(x,y-5,3,ice);
  }
  function page(p,x,y,i){
    const d=round(3*sin(i));
    p.poly('#c78f61',x-5,y,x+4,y+d,x+5,y+7,x-4,y+6-d);
    p.poly(ivory,x-5,y-1,x+4,y+d,x+4,y+6,x-4,y+5-d);
    p.line(x-3,y+1,x+2,y+2+d,'#ab6e50');
  }
  function intro(p,c,s){
    const {t,level,entry:f,ground:g,lite}=s;
    if(f>=1)return;
    const x=239;
    if(level===0){
      p.oval(x,g-1,round(f*31),4,'#803ac4');p.book(x,g-6,round(10+f*20));
      for(let i=0;i<5;i++)page(p,x+cos(t*13+i)*19,g-14-abs(sin(t*9+i))*18,t+i);
    }else if(level===1){
      for(let i=0;i<9;i++){
        const a=i*2.4+f*3,r=(1-f)*89;
        SilentSkills.gear(p,x+r*cos(a),101+r*sin(a),6+i%4,t,gold);
      }
      SilentSkills.gear(p,x,105,18,t*3,gold);
    }else if(level===2){
      for(let i=0;i<8;i++){
        const u=x+sin(i*5)*41,v=min(116,f*230+i*3);
        p.line(u,0,u,v,'#d42b68');p.line(u,v,u+7,v+8,red,2);
      }
      if(f>.62&&f<.84)p.ring(x,g,round((f-.62)*246),4,ivory);
    }else if(level===3){
      p.box(0,0,320,180,'rgba(9,4,20,'+(.81*sin(f*PI))+')');
      if(f<.63)crown(p,x,68-20*(1-f));
      for(let j=0;j<17;j++){
        const a=t+2.4*j;
        p.text('◇✦△'[j%3],x+cos(a)*(1-f)*80,100+sin(a)*(1-f)*57,ice,9);
      }
    }else if(level===4){
      for(let i=0;i<4;i++){
        const h=(f*4+i)%1;
        if(f>.58)p.ring(331,70,round(h*33),round(h*23),gold);
      }
    }else if(level===5){
      const u=ramp(f,.17,.84);
      for(let j=0;j<(lite?8:21);j++)p.oval(272+sin(j*7)*(30+72*u),187-abs(cos(j*4))*sin(PI*u)*40,10+j%6,5,'#c6dffa99');
      if(f<.5)p.poly('#17192fb5',200-200*f,135,227-200*f,83,221-200*f,123,271-200*f,145);
    }else if(level===6){
      const points=[[242,183],[263,120],[324,123],[342,184],[254,83],[216,41],[305,40]];
      for(const [i,j] of [[0,1],[1,2],[2,3],[1,4],[4,5],[4,6]]){
        const [a,b]=points[i],[u,v]=points[j],k=ramp(f,.09,.5);
        p.line(a,g-(g-b)*k,u,g-(g-v)*k,ice,2);p.gem(a,g-(g-b)*k,4,ivory);
      }
    }else if(f>.25&&f<.75){
      for(const u of [206,353])for(let j=0;j<3;j++){
        p.poly(ink,u+j*9,180,u+j*9+3,148,u+j*9+9,180);
        p.line(u+j*9+4,149,u+j*9+7,169,gold,2);
      }
    }
  }
  function show(p,c,s,sprite,x,y,zoom=1){
    const {level:i,entry:f,death:d,still,hit,impact}=s;
    let alpha=1;
    if(f<1){
      if(i===0)y+=round(95*(1-ramp(f,.22,.77))**2);
      if(i===1)alpha=ramp(f,.35,.72);
      if(i===2)y-=round(155*(1-ramp(f,.16,.66)**2));
      if(i===3)alpha=ramp(f,.28,.81);
      if(i===6)alpha=ramp(f,.34,.76);
    }
    if(d>0)alpha*=1-ramp(d,[.15,.21,.18,.26,.21,.58,.26,.38][i],[.62,.68,.54,.68,.69,.85,.64,.83][i]);
    if(alpha<=0)return;
    if(hit&&!still&&impact>=0&&impact<.09){
      sprite.tint('#fff7d570');
    }
    c.save();c.globalAlpha=alpha;
    if(f<1||d>0)c.bottom=s.ground+4;
    if(i===3&&f<.8){
      for(let j=0;j<sprite.height;j+=4){
        const dx=round(sin(j*19)*75*(1-ramp(f,.2,.8)));
        c.blit(sprite,x+dx,y,1,j,j+4);
      }
    }else c.blit(sprite,x,y,zoom);
    c.restore();
  }
  function dawn(p,s){
    const {t,dt,b,death:d,impact,lite}=s;
    if(dt<1.95){
      const k=clamp(1-dt/1.55);
      const words=b.words.slice(-9);
      words.forEach((word,i)=>{
        const a=i*PI*2/words.length+t*2;
        p.text(word.slice(0,12),108+cos(a)*82*k,129+sin(a)*51*k,gold,9);
      });
      SilentSkills.circle(p,100,145,round(10+k*43),t*2,gold);
      p.glow(101,145,47,gold,.67);
    }
    if(dt>1.18&&dt<2.39){
      const x=115+ramp(dt,1.18,1.8)*210;
      SilentSkills.sword(p,x,121,150,-18,13,gold);
      p.star(x,122,19,ivory);
    }
    if(impact>=0&&d<.72){
      p.glow(291,134,96,gold,.56);
      const consume=ramp(d,.29,.47);
      for(let i=0;i<15;i++){
        const k=(consume+i/15)%1;
        const u=145+146*k,v=55+79*k+sin(PI*k)*sin(t*5+i)*21;
        p.star(u,v,i%2?2:1,ivory);
      }
      for(let i=0;i<(lite?4:12);i++){
        const a=i*2.4,r=round(20+120*ramp(d,.29,.56));
        s.bolt(p,291,134,291+cos(a)*min(r,84),134+sin(a)*min(r*.7,69),t,gold);
      }
    }
    if(d>.48&&d<.88){
      for(let j=0;j<(lite?9:55);j++){
        const a=j*2.4;
        p.star(279+cos(a)*j*2.05,165+sin(a)*43-260*(d-.48),j%3,gold);
      }
    }
  }
  function defeat(p,c,s){
    const {level,death:d,t,ground:g,still,lite}=s;
    const count=lite?9:32;
    if(level===7){if(!still)dawn(p,s);return}
    if(!d)return;
    const x=level<4?239:[277,272,284,280][level-4];
    const k=ramp(d,.16,.82);
    if(level===0){
      if(k<1){
        p.book(x,g-7,26);
        for(let i=0;i<(lite?4:13);i++){
          const a=t*4+i*2.4;
          page(p,x+(1-k)*54*cos(a),g-14-(1-k)*(54+42*sin(a)),a);
        }
      }else{
        p.box(x-21,g-9,42,9,'#682138');p.box(x-19,g-7,38,4,ivory);p.gem(x,g-6,4,gold);
      }
    }else if(level===1){
      if(d<.92)for(let i=0;i<10;i++){
        const v=clamp((d-i*.023-.16)*1.9);
        SilentSkills.gear(p,x+cos(i*4)*48*v,min(g-7,94+sin(i*3)*24+v*v*72),max(2,round(9*(1-v))),t+i,gold);
      }
      for(let i=0;i<count&&d<.95;i++)p.star(x+sin(i*37)*55,g-64*k*(i%5)/5,i%2,gold);
    }else if(level===2){
      for(let i=0;i<13&&d<.89;i++){
        const u=x+43*sin(i*7),v=clamp(k*1.6-i*.055);
        p.line(u,0,u,83*(1-v),red);p.line(u,95+v*38,x+v*59*cos(i),g,red);
        p.text('A語✦'[i%3],u,g-125*v,ivory,9);
      }
      if(d<.64)p.gem(x,91,round(9*(1-k)),red);
    }else if(level===3){
      const gate=round(34*ramp(d,.48,.96));
      if(gate){
        p.box(x-gate,51,gate*2,96,'#828ada');p.oval(x,51,gate,19,'#b4c9ff');
        p.oval(x,61,13,13,ivory);
        for(const side of [-1,1]){
          p.box(x+side*gate-3,41,6,106,'#664255');
          p.line(x+side*gate,43,x+side*gate,146,gold);
        }
        p.poly('#c2deff75',x-gate,g-3,x+gate,g-3,x+gate+17,180,x-2*gate,180);
        if(!lite)p.glow(x,95,92,'#e5e9ff',.7);
      }
      if(d>.16)crown(p,x+12,67+round(78*ramp(d,.16,.5)**2));
      if(d>.25&&d<.85)for(let i=0;i<(lite?4:12);i++){
        const k=ramp(d,.25,.85);
        p.text('ΣΞΔΩ'[i%4],x-33+(i%6)*12+cos(i)*k*25,117+17*Math.floor(i/6)-k*(44+i*2),ice,8);
      }
      if(d<.79)for(let j=0;j<16;j++)p.star(x+sin(j)*46,126-k*(j*6),1,ice);
    }else if(level===4){
      const h=ramp(d,.08,.48);
      p.box(332,86+h*89,33,12,'#65708a');p.gem(349,92+h*89,4,gold);
      if(d>.22)for(let j=0;j<count;j++){
        const u=x+cos(j*4)*(20+56*k),v=min(g-6,78+sin(j*2)*40+145*k*k);
        p.box(u,v-abs(sin(j))*15,10,10,'#465673');p.box(u,v-abs(sin(j))*15,9,2,'#94a9b8');
      }
      const bell=x-35*ramp(d,.5,.93);
      p.oval(bell,g-8,11,9,'#9b5535');p.box(bell-12,g-6,25,4,gold);p.line(bell-6,g-14,bell-6,g-7,gold,2);
    }else if(level===5&&d<1){
      for(let i=0;i<count;i++){
        const u=x+cos(i*5)*109*k,v=187-abs(sin(i))*48*sin(PI*k);
        p.oval(u,v,14,6,'#99c9e5b3');p.box(u-6,v-6,9,1,ivory);
      }
    }else if(level===6){
      if(k<1)for(let i=0;i<(lite?10:74);i++){
        const q=(i*13)%109;
        const u=x+65*cos(i*4)+34*sin(t+i)*k,v=155-q-172*k*k;
        if(i%3===0)p.gem(u,v,2,ice);else p.star(u,v,1,i%2?ivory:'#ffbfe8');
      }
      const z=ramp(d,.55,.95);
      p.gem(x-(x-90)*z,52+118*z*z,4,ice);
    }
  }
  return {intro,show,defeat,titles,introMs,defeatMs};
})();
