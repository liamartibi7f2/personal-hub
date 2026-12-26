/* Ascended Archivist and Chapter III spell choreography. Pure rendering. */
const SilentAwakening=(()=>{
  'use strict';
  const {sin,cos,PI,min,max,round,abs}=Math;
  const ink='#0b0823',deep='#1d2451',sea='#135677',jade='#12a89d',aqua='#72fff0',
    gold='#ffc656',ivory='#fff4bf',white='#ffffff',amber='#b35e35',pink='#ff82d8';
  const clamp=x=>min(1,max(0,x));
  function wings(p,x,y,t,k){
    const {line,poly,star}=p;
    for(const d of [-1,1])for(let row=2;row>=0;row--){
      const lift=sin(t*3+row*.4)*9;
      for(let j=0;j<8;j++){
        const a=-.87+.61*row+.073*j;
        const r=(85-5*j-10*row)*k;
        const u=x+d*(9+cos(a)*r),v=y-6+sin(a)*r+lift;
        const h=x+d*(5+row*2),b=y+row*4;
        poly('#794d68',h,b-6,u,v,u-d*14,v+17,h+d*10,b+8);
        poly(j%2?gold:'#f2925b',h,b-5,u,v,u-d*12,v+15,h+d*12,b+6);
        poly(j%3?white:ivory,h,b-4,u,v,u-d*15,v+10,h+d*13,b+4);
        line(h,b,u,v,ivory);
        if(j===0)star(u,v,2,aqua);
      }
    }
  }
  function hero(p,c,s){
    const {b,dt,event:e,impact,t,hx:x,ground:g,hit,kill,still,lite,death}=s;
    const {line,poly,box,oval,gem,star,glow,ring,book}=p;
    const last=kill&&s.j===3&&dt<6.3&&!still;
    const awaken=(!still&&e?.ascend&&dt<1.28);
    const active=b.awake||last||e?.power&&impact<.42;
    const k=last?clamp((dt-1.6)*.95):awaken?clamp((dt-.41)/.58):active?1:0;
    const hurt=!still&&(!hit||e?.backlash)&&impact>=0?clamp(1-impact/.56):0;
    const weak=b.hearts===1,down=b.lost||!b.hearts&&impact>.26;
    const fire=!still&&hit&&impact<.23&&!last;
    const thrust=fire?sin(PI*clamp(dt/(e.contact+.23))):0;
    const flying=last?clamp((dt-1.6)/1.5)*clamp((6.3-dt)/1.4):k*.17;
    const y=round(g-56*flying+sin(t*3)*(k?3:1)+(down?9:weak?3:0));
    const u=round(x-hurt*10+thrust*8);
    const bright=k>.3,base=bright?'#ffe0a0':sea,mid=bright?white:jade,shade=bright?'#bf7962':deep;
    oval(x,g+1,21,3,ink);
    if(k||b.combo>=3){
      if(!lite)glow(x,y-28,70,k?gold:aqua,.43);
      for(let i=0;i<2;i++)ring(x,g,42+i*7,8+i*2,k?gold:aqua);
      for(let i=0;i<9;i++)star(x+cos(t+i*.7)*45,g+sin(t+i*.7)*9,1,white);
    }
    if(k&&!down){
      SilentSkills.circle(p,u,y-34,round(29+k*12),t,gold);
      wings(p,u,y-25,t,k);
      for(let i=0;i<2;i++)book(u+(i?1:-1)*35,y-41+sin(t*3+i*3)*9,7);
      for(let i=0;i<(lite?5:22);i++)star(u+sin(t+i*7)*53,y-(t*25+i*9)%75,1,gold);
    }
    onBody();
    function onBody(){
      p.on(c,()=>{
        c.translate(u,y);
        const wind=round(sin(t*3)*3);
        const dragging=weak||down;
        box(-11,-8,10,8,ink);box(4,-8,11,8,ink);
        box(-10,-4,8,2,amber);box(6,-4,7,2,gold);
        c.translate(0,round(-hurt*3));
        for(let i=0;i<2;i++){
          const a=-32-i*6,h=-4-6*i+wind*(i?1:-1);
          poly(ink,-12,-32,8,-28,17,-6,1,-1,-11,-5,a,h,a+8,-14,-30,-19,-15,-24);
          poly(shade,-12,-29,7,-27,13,-7,2,-4,-9,-9,a+4,h-2,-18,-19);
          poly(base,-10,-30,0,-23,-9,-12,a+6,h-3,-16,-20);
          line(a+6,h-2,-9,-10,gold);line(-9,-10,3,-5,ivory);line(3,-5,13,-8,gold);
        }
        poly(mid,-5,-25,5,-25,9,-9,1,-6,-3,-14);
        line(-2,-21,-12,-10,ivory);gem(-6,-15,2,gold);
        c.translate(down?4:0,down?6:0);
        // Split hood, face recess, crest and trailing silk.
        poly(ink,-19,-32,-15,-42,-24,-55,-8,-52,5,-48,14,-40,16,-29,8,-21,-8,-20);
        poly(base,-16,-32,-12,-42,-20,-52,-4,-49,9,-43,14,-30,8,-23,-7,-23);
        poly(mid,-17,-50,-3,-48,9,-41,-4,-44,-12,-36,-11,-44);
        line(-19,-52,-3,-49,gold);line(-2,-49,8,-43,ivory);
        oval(4,-33,11,10,ink);poly(deep,-5,-31,5,-27,12,-30,6,-24,-4,-26);
        line(-8,-33,-1,-43,amber,2);line(0,-43,13,-38,gold);
        if(!down)for(const i of [1,9]){
          const h=hurt||!still&&t%4<.12?1:4;
          box(i,-35,2,h,weak?pink:bright?gold:aqua);box(i,-35,1,1,white);
        }
        poly(amber,-13,-36,-18,-48,-8,-40,-4,-47,-6,-35);
        gem(-10,-36,4,bright?pink:aqua);
        if(bright){ring(0,-58,15,3,gold);star(0,-55,3,white)}
        for(let i=0;i<2;i++){
          let a=-6,v=-25;
          for(let h=1;h<=19;h++){
            const m=-6-h*2,n=-25-i*7+sin(t*3-h*.33)*h*.36;
            line(a,v,m,n,i?'#842d61':'#be325f',4);line(a,v,m,n,i?pink:gold);a=m;v=n;
          }
        }
        poly('#9e1d49',-14,-28,11,-25,7,-20,-8,-21);
        line(-12,-27,9,-24,'#ff7966',2);gem(0,-22,3,gold);
        const a=round(13+thrust*8),v=round(-14-thrust*10-(last?15:0));
        line(2,-19,a,v,ink,6);line(3,-19,a,v,mid,3);
        const m=dragging?8:round(23+thrust*19),n=dragging?(down?-10:1):round(-39+thrust*13-(last?21:0));
        line(a-4,v+7,m,n,ink,4);line(a-3,v+7,m,n,gold,2);
        if(!dragging){
          poly(gold,m-5,n,m,n-11,m+5,n,m,n+7);
          gem(m,n,4,bright?pink:aqua);
          if(!lite)glow(m,n,16+min(b.typed||0,12),bright?gold:aqua,.55);
          star(m,n,1+min(4,b.typed||0),white);
        }
      });
    }
    if(!down){
      const a=u+22,h=round(y-14+sin(t*3)*2);
      book(a,h,12);line(a-11,h+1,a,h+5,gold,2);gem(a,h+5,2,aqua);
      poly(white,a,h,a+cos(t*5)*9,h-7,a,h-4);
    }
    if(awaken){
      const f=clamp((dt-.28)/.96);
      ring(x,y-25,round(f*92),round(f*92),gold);
      if(f<.62&&f>0){
        const w=round(22*sin(f*5));
        box(x-w,0,w*2,g,'#ffee8c80');line(x,0,x,g,white,3);
      }
      if(f>.37&&f<.98)p.text('THỨC TỈNH',x,y-79,ivory,12);
    }
  }
  function spell(p,c,s){
    const {t,dt,event:e,impact,j,hit,x,y,hx,ground,lite,b}=s;
    const {line,poly,star,box,ring,glow,gem,oval,text}=p;
    const {circle,sword}=SilentSkills;
    const bolt=SilentLibraryEffects.bolt;
    if(s.cast>.2&&!s.kill&&b.asking){
      circle(p,x,y,round(12+s.cast*8),-t*3,pink);
    }
    if(!e||impact>.95||e.kind==='eternal')return;
    const f=clamp(dt/e.contact),u=hx+28,v=ground-38;
    const a=u+(x-u)*f,h=v+(y-v)*f;
    const col=e.power?gold:e.reflect?pink:e.fast?ivory:aqua;
    if(hit&&impact<.1){
      if(e.kind==='ink'){
        circle(p,a,h,11,t*3,aqua);oval(a,h,5,5,'#398be1');star(a,h,3,white);
      }else if(e.kind==='rune'){
        for(let i=0;i<3;i++)circle(p,u+i*18,v,11+i*4,t*4+i,aqua,.85);
        line(u,v,a,h,aqua,2);star(a,h,6,white);
      }else if(e.kind==='pierce'){
        for(let i=-1;i<=1;i++)line(u,v+i*6,a,h+i*2,i?gold:white,i?2:4);
        bolt(p,u,v,a,h,t,aqua);star(a,h,12,gold);
      }else if(e.kind==='barrage'){
        for(let i=0;i<6;i++){
          const k=clamp(f*1.5-i*.09),q=x-100*(1-k)+sin(i*3)*40,m=y*k;
          line(q-35,m-56,q,m,'#ff703d',5);line(q-28,m-51,q,m,gold,3);gem(q,m,7,ivory);
          text(e.letters[i%e.letters.length],q,m+4,white,9);
        }
      }else if(e.kind==='blade'){
        sword(p,x-89+116*f*f,y-90+112*f*f,82,82,11,gold);
        for(let i=0;i<6;i++)line(x-83+i*9,y-83,x-42+i*8,y-89+i*6,ivory);
      }else if(e.kind==='genesis'){
        circle(p,x,y,round(12+f*64),-t*4,pink);
        glow(x,y,85,gold,.9);star(x,y,round(8+44*f),white);
        for(let i=0;i<12;i++)star(x+cos(i+t)*90*(1-f),y+sin(i+t)*80*(1-f),3,gold);
      }else if(j===0){
        for(let i=0;i<9;i++){
          const q=a-7*i,w=h+sin(i+t*20)*4;
          ring(q,w,3+i,3+i*2,i%2?gold:aqua);line(q,w-2,q+11,w,white,3);
        }
      }else if(j===1){
        for(const d of [-1,1]){
          const k=clamp((f-.19)*1.3),m=u+k*176,n=v+d*(1-k)*44-k*35;
          const color=d>0?aqua:gold;
          oval(m-5,n,11,13,ink);ring(m-5,n,12,14,color);
          poly(color,m-10,n+9,m+4,n+10,m-6,n+25,m-34,n+23);
          box(m-6,n,3,3,color);box(m+1,n,3,3,color);
          sword(p,m+18,n+d*56,69,68*d,8,color);
        }
      }else if(j===2){
        for(let i=0;i<3;i++){
          const q=149+i*73,m=64+sin(i*4)*21;
          if(i<2)line(q,m,q+73,64+sin((i+1)*4)*21,gold);
          star(q,m,7,pink);text(b.words.slice(-3)[i]?.slice(0,12)||'✧',q,m-12,white,11);
        }
        for(let i=0;i<9;i++)sword(p,213+i*15+44*f,45+106*f-abs(i-4)*8,18,42,4,iceColor(i));
      }else{
        p.book(u+24,v-39,30);circle(p,x,y,round(65-48*f),t*4,gold);
        bolt(p,u,v-38,x,y,t,gold);sword(p,x,y*f,0,81,9,white);
      }
      e.letters.slice(0,lite?7:18).forEach((letter,i)=>{
        const k=clamp(f*1.34-i*.018);
        text(letter,u+(x-u)*k,v+(y-v)*k-26*sin(k*PI)+sin(i*4)*8,white,11);
      });
    }
    if((!hit||e.backlash)&&impact<.22){
      const k=e.backlash?clamp((dt-.24)/.27):f;
      const q=x+(hx-x)*k,d=y+(v-y)*k;
      if(j===0){
        for(let i=0;i<34;i++){
          const r=i/34;
          oval(q+(x-q)*r,d+(y-d)*r+23*sin(r*PI),5+round(r*6),7,sea);
          box(q+(x-q)*r,d+(y-d)*r+23*sin(r*PI)-4,4,3,aqua);
        }
      }else if(j===1){
        for(const sign of [-1,1]){
          const m=d+sign*51*(1-k);
          line(x,128+sign*41,q,m,sign>0?aqua:gold,5);star(q,m,11,white);
        }
      }else if(j===2){
        for(let i=0;i<4;i++)ring(q+13*i,d,9+i*2,32+i*9,pink);
        text('♫',q,d,white,23);
      }else{
        circle(p,q,d,24,t*6,pink);oval(q,d,16,16,ink);bolt(p,x,y,q,d,t,pink);
      }
    }
    if(impact<0)return;
    const m=hit?x:hx,n=hit?y:v,color=hit?col:'#ff7888';
    if(impact<.25){
      const r=round(7+impact*(e.reflect?280:176));
      ring(m,n,r,r,color);star(m,n,round(23-impact*83),white);
      if(!lite)glow(m,n,48,color,.64);
    }
    for(let i=0;i<(lite?6:e.power?37:22);i++){
      const z=m+cos(i*7)*impact*(71+5*i),o=n+sin(i*7)*impact*120+82*impact*impact;
      if(o>210)continue;
      if(i%4)box(z,o,3,2,i%2?color:white);else gem(z,o,3,color);
    }
    if(impact<.74){
      const r=max(57,n-33-impact*34);
      if(e.reflect||e.power||e.fast)text(e.reflect?'PHẢN ĐÒN':e.power?'THỨC TỈNH':'PERFECT',m,r-13,color,10);
      text(hit?'−'+e.damage:'−1 ♥',m,r+4,color,17);
      if(e.backlash)text('−1 ♥',hx,139,'#ff8399',14);
    }
  }
  function iceColor(i){return i%2?gold:aqua}
  return {hero,spell};
})();
