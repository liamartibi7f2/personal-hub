/* Skill cues read the resolved form, beat and target, even when the next card is already visible. */
const SilentAbyssalSkills=(()=>{
  'use strict';
  const {sin,cos,PI,min,max,round}=Math;
  const {seal,nova,stream,loop,blade,ramp,clamp,ripple}=SilentSpellcraftIII;
  const gold='#ffba49',lemon='#ffefaf',ice='#92fbff',white='#fffced',blue='#347aff',red='#ff5143',pink='#ff77d6',ink='#120e31',violet='#8c62f6';
  function crescent(p,x,y,r,a,col){
    for(let j=0;j<16;j++){
      const u=a+(j-8)*.182,v=u+.182,k=r*(1-.38*sin(j*PI/16));
      p.poly(col,x+r*cos(u),y+r*sin(u),x+r*cos(v),y+r*sin(v),x+k*cos(v),y+k*sin(v),x+k*cos(u),y+k*sin(u));
      p.line(x+r*cos(u),y+r*sin(u),x+r*cos(v),y+r*sin(v),white);
    }
  }
  function wave(p,x,y,z,col,n){
    for(let j=0;j<n;j++){
      const k=(z+j/n)%1;
      p.fade(1-k,()=>p.ring(x-k*88,y+k*18,6+k*25,12+k*53,col));
    }
  }
  function warning(p,s){
    const {j,b,x,y,t,cast:k,lite}=s;
    if(j===0&&b.echo){
      for(let i=0;i<6;i++)p.gem(334+cos(i*PI/3-t)*30,116+sin(i*PI/3-t)*28,4,pink);
      wave(p,279,115,t*.9,ice,3);
    }
    if(j===1&&b.storm){
      const d=sin(t*4)*15;
      SilentSpellcraftII.sun(p,185+d,96,15,t,lite);crescent(p,185-d,142,22,PI+t,ice);
      p.ring(185,119,38,45,pink);p.star(185,119,8,white);
    }
    if(j===3&&b.mode==='pair')for(let i=0;i<2;i++){
      const a=i?377:234,h=156+sin(t*2+i)*6,c=i?ice:gold;
      if(b.target===i)seal(p,a,h,24,t,c);
      p.book(a,h,16);p.gem(a,h+5,4,c);
    }
    if(j===2||j===3&&b.mode==='beat'){
      const id=b.order?.[b.beat]??b.beat;
      for(let i=0;i<3;i++){
        const u=143+i*24,v=76+sin(t*4+i)*5;
        p.ring(u,v,8,9,id===i?white:'#a185c7');
        p.gem(u,v,id===i?5:2,id===i?gold:pink);
      }
    }
    if(k>.24){
      const a=x-33,h=y-8;
      loop(p,a,h,10+17*k,9+14*k,t,t*3,j===0?ice:pink);
      nova(p,a,h,4+5*k,j===1&&!b.target?gold:ice,lite);
    }
  }
  function attack(p,c,s,f){
    const {x,y,j,event:e,t,lite}=s,{poly,line,ring,star,oval}=p;
    const m=x+(83-x)*f,n=y+(176-y)*f,form=e.form||1;
    if(j===0){
      if(e.before?.echo){
        p.fade(.58,()=>SilentAwakening.hero(p,c,{...s,hx:83+f*102,ground:203-32*f,skin:2}));
        for(let k=0;k<3;k++){
          const u=m+cos(k*2+t)*12,v=n+sin(k*2+t)*15;
          stream(p,330,114,u,v,35*sin(k*2+t),1,violet,9,1);
          ring(u,v,10,13,pink);
        }
      }else{
        for(let k=0;k<7;k++)ring(196+k*6,194-k*4,51-k*5,6,ice);
        stream(p,x,y,83,176,-42,f,blue,14);
        const v=n-42*sin(f*PI);
        oval(m,v,21,21,'#182582');ring(m,v,22,22,ice);
        for(let k=0;k<3;k++)loop(p,m,v,26,8,t*5+k,0,ice);
        nova(p,m,v,11,ice,lite);
      }
    }else if(j===1){
      const moon=e.target===1;
      if(!moon||e.backlash||form===2){
        SilentSpellcraftII.sun(p,x-18,y,18,t,lite);
        for(let i=-2;i<=2;i++)stream(p,x-18,y,83,176,(e.backlash?19:8)*i,f,i%2?gold:red,8,.96);
        nova(p,m,n,12,gold,lite);
      }
      if(moon||e.backlash||form===2){
        for(let i=-1;i<=1;i++){
          const h=n+i*47*sin(PI*f);
          crescent(p,m,h,20+i*6,PI+i*.5,moon?ice:violet);
          stream(p,x,y,83,176,i*47,f,blue,3);
        }
      }
      if(e.backlash||form===2){
        oval(m,n,14,14,ink);ring(m,n,16,16,gold);ring(m,n,19,19,ice);
      }
    }else if(j===2){
      const id=e.tone??0,dir=form===2?-1:1;
      if(id===0){
        wave(p,m,n,t*1.3,pink,4);
        for(let j=-2;j<=2;j++)ring(m+j*12,n,10,32+j*5,j?pink:white);
      }else if(id===1){
        for(let i=-2;i<=2;i++){
          const h=n+dir*i*28*sin(PI*f);
          stream(p,x,y,83,176,dir*i*28,f,pink,3,.8);
          blade(p,m,h,PI-.4+i*.21,28,4,violet);
        }
      }else{
        for(let i=0;i<7;i++){
          const u=46+i*13;
          line(u,46,u,55+132*f,pink,2);star(u,55+132*f,4,white);
        }
        SilentBeasts.hand(p,85,68+99*f,1,t,f);
        ring(83,201,68*f,13,white);
      }
    }else if(form===1){
      for(let i=0;i<16;i++){
        const a=i*2.4+t,r=(i*17+t*90)%100;
        line(x+cos(a)*r,y+sin(a)*r*.72,x+cos(a)*(r+16),y+sin(a)*(r+16)*.72,i%2?gold:ice);
      }
      oval(x-7,y+4,32,19,ink);ring(x-7,y+4,32,19,gold);
      for(let j=0;j<9;j++)p.gem(x-25+j*5,y+5+sin(j*4)*7,2,pink);
      line(x-7,y,m,n,gold,12);line(x-5,y+2,m,n+2,ink,8);
    }else if(form===2){
      if(e.mode==='pair')for(let j=0;j<6;j++){
        const u=j%2?377:234,k=clamp(f*1.4-.08*j);
        p.book(u,155,18);
        blade(p,u+(83-u)*k,155+21*k-16*j*sin(k*PI),PI-.45,36,5,j%2?ice:gold);
      }else for(let j=0;j<3;j++){
        const u=171+j*48,h=84+sin(t*5+j)*17;
        for(const d of [-1,1])poly('#b389f2',u,h,u+24*d,h-22,u+16*d,h+13,u,h+19);
        oval(u,h,9,13,ink);ring(u,h,9,13,gold);ring(u,h-16,14,3,white);
        wave(p,u,h,t,pink,3);
        stream(p,u,h,83,176,12*j,f,white,5,.87);
      }
    }else{
      // The rift eats only the pixels inside its own moving boundary.
      if(!lite)ripple(c,m,n,57,4);
      for(const side of [-1,1]){
        let a=x,h=y;
        for(let l=1;l<=12;l++){
          const z=l/12,u=x+(m-x)*z,v=y+(n-y)*z;
          const r=side*(8+21*z+sin(t*14+l*3)*6);
          poly(ink,a,h,u,v+r,u,v,a,y+(n-y)*(l-1)/12);
          line(a,h,u,v+r,l%2?gold:pink,2);
          if(l%3===0)star(u,v+r,3,white);
          a=u;h=v+r;
        }
      }
      oval(m,n,16,29,ink);ring(m,n,17,30,pink);
      oval(m,n,6,15,gold);oval(m,n,3,13,ink);
    }
  }
  function counter(p,c,s,f){
    const {event:e,j,x,y,t,lite,hx}=s;
    const {line,star,gem,ring}=p;
    if(j===0){
      const v=144-32*sin(f*PI);
      p.fade(.62,()=>SilentAwakening.hero(p,c,{...s,hx:126,ground:v,skin:2}));
      for(const d of [-1,1]){
        stream(p,d===1?113:157,d===1?169:v-27,332,118,d*48,f,d===1?ice:gold,9,.87);
      }
      seal(p,332,118,49-26*f,-t*4,ice);
    }else if(j===1){
      for(const d of [-1,1]){
        const a=100+144*f,h=135+d*(1-2*f)*51;
        p.fade(.78,()=>SilentAwakening.hero(p,c,{...s,hx:a,ground:h+25,skin:d===1?4:2}));
        stream(p,95,135+d*51,260,135-d*51,0,f,d===1?gold:ice,7,1);
        blade(p,a+27,h,d*-.52,64,8,d===1?gold:ice);
      }
      if(f>.42)nova(p,176,136,15*sin(PI*f),gold,lite);
    }else if(j===2){
      const words=s.b.words.slice(-3);
      for(let i=0;i<3;i++){
        const m=112+i*76,n=i===1?41:77;
        if(i<2)line(m,n,m+76,i?77:41,gold,2);
        star(m,n,7,white);p.text(words[i]?.slice(0,10)||'✦',m,n-11,lemon,9);
      }
      for(let j=0;j<9;j++){
        const k=clamp((f-.08*j)/(1-.08*j)),a=120+29*j;
        if(!k)continue;
        const u=a+(x+(j%3-1)*18-a)*k,h=73+(y-73)*k;
        blade(p,u,h,Math.atan2(h-32,u-a),38,4,j%2?ice:pink);
      }
      if(f>.71)for(let j=-1;j<=1;j++)blade(p,x+14*j,y,1.57,52,6,ice);
    }else{
      const color=e.mode==='pair'?ice:e.mode==='beat'?pink:gold;
      p.book(138,120,33);seal(p,139,101,27,t*5,color);
      if(e.mode==='seal'){
        const n=e.before?.broken||0;
        for(let j=0;j<3;j++)loop(p,x,y,23+j*13+f*16,13+j*9,t+j*PI/3,t*4,j<=n?gold:violet);
      }
      for(let j=0;j<3;j++)stream(p,138,109,x,y,44*(j-1),f,[ice,pink,gold][j],5,.9);
      blade(p,x,y-66*(1-f),1.57,50,8,color);
    }
    SilentSkills.glyphs(p,s,hx+31,164,x,y,f,white,i=>-24+sin(i*4)*13);
  }
  return {attack,counter,warning};
})();
