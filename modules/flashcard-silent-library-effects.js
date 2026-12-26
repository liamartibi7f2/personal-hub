/* Effects consume the paused game clock. They never own timers, DOM or input. */
const SilentLibraryEffects=(()=>{
  'use strict';
  const {PI,cos,sin,round,abs,min,max}=Math;
  const gold='#ffe390',ice='#82faff',white='#fffcea',fire='#ff6037',rose='#ffadf2';
  function bolt(p,x,y,u,v,t,color){
    for(let i=1,a=x,b=y;i<=12;i++){
      const f=i/12,j=i===12?0:sin(i*8+Math.floor(t*14))*8;
      const m=x+(u-x)*f+j,n=y+(v-y)*f+j*.7;
      p.line(a,b,m,n,color,2);p.line(a,b,m,n,white);
      if(i%4===0)p.line(m,n,m+j*2,n+9,color);
      a=m;b=n;
    }
  }
  function aura(p,x,y,t,n,still,lite){
    if(n<2)return;
    const col=n>=10?gold:ice;
    if(!lite)p.glow(x+19,y-36,13,col,.55);
    if(n>=3){p.ring(x,y,25,4,col);p.ring(x,y,28,6,col)}
    if(n>=5)for(let j=0;j<8;j++){
      const k=(t*22+j*7)%32;
      p.box(x-13+sin(j+k*.2)*6,y-7-k,1,2,col);
    }
    if(n>=7)for(let i=0;i<5;i++){
      const a=i*1.257+t*1.7;
      p.text('✦◇✧△✧'[i],x+cos(a)*30,y-17+sin(a)*12,col,7);
    }
    if(n>=10&&!lite)p.glow(x,y-22,43,gold,.35);
  }
  function combat(p,c,{level,t,dt,impact,hit,kill,final,fall,cast,event,b,still,lite}){
    const {box,line,star,glow,oval,ring,poly,gem,text}=p;
    const col=[ice,ice,rose,fire][level-4];
    const x=[253,225,254,303][level-4],y=[107,110,85,122][level-4];
    if(b.link&&!kill){
      for(let i=0;i<2;i++)gem(168+i*27,139,6,i===0&&b.link.first?.base?ice:rose);
      if(b.link.part===2)line(174,139,190,139,white);
    }
    if((cast||b.counter)&&!kill&&!still){
      const r=round(5+cast*12);
      ring(x-22,y+8,r,r,col);star(x-22,y+8,r-3,white);
      if(!lite)glow(x-22,y+8,28,col);
    }
    if(!event||still)return;
    if(final){
      // The last correct words spiral towards the quill, then form the solar blade.
      if(dt<1.55){
        const r=max(0,1-dt/1.47);
        b.words.slice(-9).forEach((word,i)=>{
          const a=t*2+i*2*PI/min(9,b.words.length);
          text(word.slice(0,13),105+cos(a)*79*r,137+sin(a)*48*r,gold,9);
        });
        ring(97,150,round(52*r),round(52*r),gold);glow(97,150,46,gold,.7);
      }
      if(dt>1.02&&dt<1.94){
        const u=min(307,97+max(0,dt-1.02)*480);
        poly(gold,89,145,u-12,110,u,121,u-12,134,89,157);
        line(97,150,u,121,white,5);line(119,129,124,167,gold,5);star(u,121,14,white);
      }
      if(impact>0&&impact<1.3){
        glow(x,y,94,gold,.65);
        for(let i=0;i<12;i++){
          const a=i*PI/6;
          bolt(p,x,y,x+cos(a)*75,y+sin(a)*75,t,gold);
        }
      }
    }
    if(kill&&fall>0&&fall<1){
      const n=lite?12:65;
      for(let i=0;i<n;i++){
        const u=288+sin(i*3.77)*fall*132,v=131+(level===4?58:-90)*fall+cos(i*4)*68*(1-fall);
        if(level===4)box(u,v,4,4,i%2?'#535b80':'#a9bad3');
        else if(level===5)line(u,184,u-6,v+65,ice);
        else star(u,v,i%3,final?gold:i%2?ice:rose);
      }
    }
    if(dt>1.55&&!final)return;
    if(hit&&dt<.52&&!final){
      const tone=event.fast?gold:event.base===50?white:ice;
      if(event.fast)ring(113,142,7,17,gold);
      event.letters.forEach((s,i)=>{
        const f=(dt-.16*i/event.letters.length)/.32;
        if(f<0||f>1)return;
        const u=96+f*(x-96),v=151+f*(y-151)+(event.base===50?0:sin(f*PI)*(i%2?16:-35));
        line(u-9,v+1,u,v,tone);text(s,u,v,tone,11);
      });
    }
    if(!hit&&dt<.52){
      const f=min(1,dt/.32),u=x+(76-x)*f;
      if(level===4){
        for(let i=0;i<4;i++)poly(i%2?ice:'#b1c4df',u+i*12,190,u+4+i*12,158+i*6,u+12+i*12,190);
        line(u,188,x,188,ice,2);
      }else if(level===5)bolt(p,120,0,76,165,t,ice);
      else if(level===6){
        for(let i=-2;i<=2;i++)gem(u,100+61*f+i*20*(1-f),4,rose);
      }else{
        poly('#ef392e',211,78,u,142,u,180);poly('#ff943f',211,78,u,152,u,175);
        line(211,78,u,161,gold,3);glow(u,163,38,fire);
      }
    }
    if(impact<0||impact>1.08)return;
    const a=hit?x:76,d=hit?y:166;
    if(impact<.45&&hit){
      if(event.counter){
        bolt(p,86,18,95,144,t,gold);bolt(p,95,144,x,y,t,level===5?ice:fire);
      }
      if(event.paired)for(let i=-2;i<=2;i++)line(171,139,x,y+13*i,i%2?ice:rose,2);
      if(event.break||event.fast){
        const r=round(8+impact*73);
        ring(a,d,r,r,gold);line(a-r,d+r,a+r,d-r,white,2);
      }
    }
    if(impact<.15)star(a,d,round(15-impact*85),white);
    for(let i=0;i<(lite?5:event.break?38:17);i++){
      const dist=impact*(47+(i*37)%94),u=a+dist*cos(i*5),v=d+dist*sin(i*5)+89*impact**2-51*impact;
      if(v<191)box(u,v,level===4?4:2,2,i%2?col:gold);
    }
    text(hit?(event.damage?'−'+event.damage:'✦'):'−1',a,max(44,d-29-impact*25),hit?gold:'#ff8294',15);
  }
  return {bolt,aura,combat};
})();
