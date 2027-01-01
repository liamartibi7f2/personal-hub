/* The damaged librarian, shadow and two forms used by the story. Anchor at feet. */
const SilentFallen=(()=>{
  'use strict';
  const {sin,cos,round,min,max,PI}=Math;
  const night='#0b0919',violet='#3e2855',bone='#eed2ac',wine='#841535',red='#fa3549',
    gold='#ffbd64',white='#fff7dd',ice='#74fff2';
  function chain(p,x,y,u,v,n,t,col=bone,sag=6){
    for(let i=0;i<=n;i++){
      const f=i/n,a=x+(u-x)*f,b=y+(v-y)*f+sin(PI*f)*(sag+sin(t*3+i*.18)*2);
      p.oval(a,b,3,3,night);p.ring(a,b,i%2?3:1,2,col);p.dot(a-1,b-2,white);
    }
  }
  function wings(p,x,y,t,count,spread,divine=false){
    const {poly,line,gem}=p;
    for(const d of [-1,1])for(let j=count-1;j>=0;j--){
      const k=min(1,max(0,spread*1.35-j*.16));
      if(k<.04)continue;
      const a=-.94+j*.6+sin(t*3-j*.68)*.12;
      const w=(66-j*6)*k,h=y-j*2;
      const u=x+d*w*.57,v=h-27*k+j*9;
      const rim=divine?gold:'#ed495c',base=divine?'#bc793e':'#421530';
      for(let i=0;i<7;i++){
        const f=a+i*.105;
        const tx=x+d*(7+w*cos(f)*(1-i*.048)),ty=h+w*sin(f)*(1-i*.046)+sin(t*4-i*.4)*2;
        poly(night,x,h,u,v-4,tx,ty,tx-d*10,ty+12,x+d*12,h+10);
        poly(base,x+d*4,h,u,v-2,tx-d*2,ty+1,tx-d*12,ty+10,x+d*16,h+6);
        poly(divine?(i%2?white:'#ffe8af'):(i%2?'#902143':'#642043'),x+d*10,h,u,v,tx-d*4,ty+2,tx-d*18,ty+9);
        line(u,v,tx,ty,i%2?rim:divine?white:'#ff9663');
        if(!divine&&i%2===0)line(tx,ty,tx-d*7,ty+8,night,2);
      }
      line(x,h,u,v,night,4);line(x,h,u,v,rim,2);gem(u,v,3,divine?ice:red);
    }
  }
  function draw(p,c,x,y,s){
    const {line,poly,box,oval,star,gem,ring}=p;
    const {t,form=0,rot=0,control=0,attack=0,hurt=0,divine=false,spread=1}=s;
    const hot=control!==0,corrupt=!divine,ember=divine?ice:control<0?'#ff274b':hot?'#ffbe55':red;
    const fabric=divine?'#295580':form>=3?'#502341':violet;
    const trim=divine?gold:form>=2?bone:'#a56474';
    const pairs=s.pairs??(divine?3:form===6?3:form>=5?(hot?2:1):rot>=75?1:0);
    const rise=round((divine?12:pairs?6:0)+sin(t*3)*1.5);
    if(!s.float){
      oval(x,y,26,4,night);
      if(corrupt){
        const reach=12+rot*.32+sin(t*2)*6;
        poly('#130b21',x-5,y,x-reach,y-9,x-reach-10,y-19,x-reach+2,y-15,x-3,y-4);
        if(rot>=50||s.shadow)for(const d of [-1,1]){
          poly(night,x-reach,y-6,x-reach+d*10,y-14,x-reach+d*14,y-33,x-reach,y-18);
          box(x-reach+d*4-1,y-14,3,1,red);
        }
      }
    }
    p.on(c,()=>{
      c.translate(round(x+attack*6-hurt*5),round(y-rise+hurt*4));
      if(s.down){c.translate(4,6)}
      if(s.reaction?.land){
        const f=s.reaction.land;
        c.translate(0,round(f*8));
        line(-9,-12,-20*f,-6,night,9);
        line(-9,-12,-20*f,-6,trim,3);
      }
      if(pairs)wings(p,0,-31,t,pairs,spread,divine);
      if(divine){
        ring(0,-63,21,5,gold);ring(0,-67,14,4,ice);
        for(let j=0;j<5;j++)gem(cos(t+j*1.257)*24,-65+sin(t+j*1.257)*6,2,white);
      }
      for(let i=0;i<4;i++){
        const u=-17-i*6-attack*8,v=-3-i*5+sin(t*4+i*.73)*4;
        poly(night,-7,-39,4,-18,u+7,v-1,u-6,v+3,u-2,v-5,u-10,v-3,-17,-26);
        poly(i%2?fabric:divine?'#6887c5':'#271835',-9,-36,1,-17,u+7,v-4,u-3,v+1,u+1,v-8,-16,-27);
        line(-12,-27,u-1,v-3,i%2?trim:night);
      }
      for(const d of [-1,1]){
        box(d*7-4,-11,9,12,night);box(d*7-2,-9,5,5,fabric);box(d*7-3,-5,6,2,trim);
      }
      if(corrupt)chain(p,-7,-6,-27,1,5,t,'#977784',3);
      poly(night,-13,-32,9,-31,14,-5,1,-8,-12,-4,-8,-13);
      poly(fabric,-9,-32,6,-28,10,-10,0,-12,-8,-8,-6,-18);
      line(-9,-19,6,-13,trim,2);line(-6,-27,8,-9,night,2);
      // Sloped hood, torn peak, split mask and asymmetric eyes.
      const h=s.down?7:round(hurt*4+sin(t*2.7));
      const puppet=s.battle&&control<0;
      const lean=s.reaction?.lean||0;
      if(lean)c.translate(round(lean),round(Math.abs(lean)*.46));
      c.save();c.translate(puppet?5:0,h+(puppet?6:0));
      poly(night,-14,-29,-19,-41,-14,-50,-24,-60,-10,-56,0,-57,10,-52,15,-37,19,-31,4,-26);
      poly(fabric,-12,-32,-16,-41,-10,-50,-19,-57,-7,-53,0,-54,8,-50,12,-37,15,-33,2,-29);
      poly(divine?'#fff4d1':'#835077',-12,-49,-6,-52,4,-51,10,-43,0,-47,-10,-42);
      poly(night,-7,-34,-5,-43,3,-47,12,-40,13,-34,4,-29);
      line(-6,-44,3,-48,trim);line(4,-48,12,-41,trim);
      poly(bone,9,-47,12,-42,9,-39,6,-43);
      if(!s.down&&t%4.5<4.36){
        box(-1,-39,3,4,ice);box(8,-39,3,4,ember);box(9,-39,1,1,white);
        if(s.battle&&rot>=75){
          gem(3,-46,3,control>0?ice:red);line(3,-47,3,-45,night);
          if(puppet)line(-3,-37,11,-37,red,2);
        }
        if(hot||divine)star(9,-38,3,ember);
      }
      if(form>=4||rot>=50||divine)for(const d of [-1,1]){
        if(d===1&&form===4&&!hot&&rot<50&&!divine)continue;
        poly(night,d*6,-49,d*15,-53,d*20,-68,d*8,-59);
        poly(trim,d*8,-51,d*14,-55,d*18,-64,d*10,-58);
        line(d*8,-52,d*14,-55,ember);
      }
      c.restore();
      for(let i=0;i<2;i++){
        let u=-3,v=-29;
        for(let j=1;j<=16;j++){
          const a=-3-j*2.5,b=-30-i*3+sin(t*4-j*.32)*j*.45-j*.18;
          line(u,v,a,b,divine?'#358fa5':wine,4);line(u,v,a,b,divine?ice:'#df4855');u=a;v=b;
        }
      }
      line(-12,-31,11,-29,divine?gold:wine,5);line(-7,-30,10,-29,trim);
      gem(2,-24,4,ember);box(2,-26,1,4,night);
      const guard=s.reaction?.guard||0;
      const u=16+attack*9+guard*6,v=-13-attack*11-guard*16;
      line(6,-24,u,v,night,6);line(7,-23,u,v,trim,3);
      if(s.battle&&rot>=25){
        line(5,-25,10,-21,ember,2);line(10,-21,u,v,ember);
        line(-9,-34,-4,-27,ember);line(-4,-27,-9,-21,ember);
        if(rot>=50)line(-9,-21,1,-17,red);
      }
      const tip=form>=3||divine?31:17;
      line(u-4,v+11,u+6,v-tip,night,4);line(u-3,v+11,u+7,v-tip,trim,2);
      if(s.reaction?.land>.12){
        const reach=s.reaction.land;
        line(-8,-24,-19,-19+14*reach,night,7);
        line(-9,-24,-19,-19+14*reach,trim,4);gem(-19,-19+14*reach,3,bone);
      }
      if(guard>.13){
        line(u-9,v+12,u+19,v-12,night,5);line(u-9,v+12,u+19,v-12,ice,2);
        star(u+13,v-9,5,white);
      }
      if(form>=1||divine){
        gem(u+7,v-tip,5,ember);
        for(let i=0;i<7;i++)box(u+7+sin(t*6+i)*4,v-tip-(t*21+i*7)%14,2,2,i%2?ember:gold);
      }else poly(bone,u+5,v-tip,u+5,v-tip-6,u+8,v-tip-1,u+10,v-tip-4,u+8,v-tip+1);
      line(-12,-25,-6,-14,night,7);line(-10,-24,-5,-15,ember,4);
      if(form>=2||divine)for(let i=0;i<3;i++)line(-15+i*2,-27+i*4,-6+i*2,-30+i*4,trim,3);
      if(form>=3&&!divine)chain(p,-15,-22,-4,-13,4,t,gold,2);
      if(form>=4||divine)p.book(-23,-24+sin(t*3)*3,9);
      else {box(-15,-18,10,8,'#77323c');box(-14,-16,8,4,bone)}
      if(hot&&!s.lite)p.glow(-7,-20,21,ember,.47);
    });
  }
  return {draw,chain,wings};
})();
