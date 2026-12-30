/* Chapter I • The Archivist's duel. The encounter owns contact, damage and
   recovery. Every trail is a short sample of the same path as its projectile. */
const SilentSpellcraft=(()=>{
  'use strict';
  const {PI,sin,cos,round,min,max,abs,hypot}=Math;
  const tau=2*PI,ink='#0e0b29',ivory='#fffbe4',gold='#ffcd61',mint='#73ffea';
  const clamp=x=>max(0,min(1,x)),ramp=(x,a,b)=>clamp((x-a)/(b-a));
  const ease=x=>x*x*(3-2*x),out=x=>1-(1-x)**3;
  const foe=['#d487ff','#ffc254','#ff567e','#53f9d9'];
  const shadow=['#571a9e','#a1421b','#96183c','#125582'];
  const attacks=['Hàm Mực','Giờ Tàn','Kén Huyết','Ấn Vô Danh'];
  const spells={
    ink:['#4f95ff','#2840ae'],rune:[mint,'#1276aa'],pierce:[gold,'#f46d2e'],
    barrage:['#aaaaff','#6741d5'],blade:['#82e8ff','#3279e8'],genesis:['#ffdd75','#ec7334']
  };
  const counters=[[mint,'#138add'],['#98f6ff','#3050d3'],['#91ffcc','#009d9c'],[gold,'#cd6031']];
  const portals=[[193,95],[202,107],[196,111],[194,103]];
  const palette=s=>!s.hit?[foe[s.level],shadow[s.level]]:s.event.reflect?counters[s.level]:spells[s.event.kind];

  // Let charge reach the jaw, wings and hands before the incoming missile.
  function pose(s){
    if(s.still||s.entry<1)return;
    const e=s.event;
    if(e&&(!s.hit||e.reflect)&&s.dt<e.contact){
      const f=s.dt/e.contact;
      const a=e.reflect?.15:.35;
      s.strike=sin(PI*clamp(f/(a*2)));
      s.cast=1-ramp(f,a,a+.38);
    }else if(s.hit&&s.dt<.62)s.cast=0;
  }
  function glint(p,x,y,r,col){
    const h=round(r*.68);
    p.poly(col,x-r,y,x-2,y-2,x,y-h,x+2,y-2,x+r,y,x+2,y+2,x,y+h,x-2,y+2);
    p.line(x-r*.6,y,x+r*.6,y,ivory);p.line(x,y-h*.65,x,y+h*.65,ivory);
  }
  function ray(p,x,y,u,v,w,col,edge){
    const q=w/max(1,hypot(v-y,u-x)),a=(v-y)*q,b=(x-u)*q;
    p.poly(edge,x,y,u+a,v+b,u-a,v-b);
    p.poly(col,x,y,u+a*.55,v+b*.55,u-a*.55,v-b*.55);
    p.line(x,y,u,v,ivory);
  }
  function crest(p,x,y,r,t,col,flat=1){
    r=round(r);
    if(r<4)return;
    const h=max(2,round(r*flat));
    p.ring(x,y,r,h,col);p.ring(x,y,r-3,max(1,h-2),ivory);
    for(let i=0;i<12;i++){
      const a=t+PI*i/6,u=cos(a),v=sin(a);
      const m=x+u*r,n=y+v*h;
      if(i%3===0){
        p.line(m,n,x-r*v,y+h*u,col);
        p.gem(m,n,2,gold);
      }else p.line(m,n,x+u*(r+3),y+v*(h+3),col);
    }
  }
  function wing(p,x,y,side,k,col,edge){
    for(let j=0;j<5;j++){
      const r=(31-j*3)*k,u=x+side*r,v=y-(26-j*8)*k;
      p.poly(ink,x,y,u,v,u-side*3,v+7,x,y+7);
      p.poly(edge,x,y+1,u,v+1,u-side*4,v+6,x,y+6);
      p.line(x,y+1,u,v,col,2);p.line(x+side*4,y+1,u,v,ivory);
    }
  }
  function under(p,s){
    if(s.still||!s.event||s.dt<0||s.impact>.6)return;
    const {impact,dt,event:e,level:i,lite}=s;
    const f=clamp(dt/e.contact),reflect=e.reflect&&f<.36;
    const [col]=palette(s);
    const color=reflect?foe[i]:col;
    const strength=clamp(dt*12)*(1-ramp(impact,.02,.57));
    const x=s.hit&&!reflect?s.x:s.hx;
    if(!lite){
      // Dim only the stage, not the casters, HUD or damage numerals.
      const weight=(e.kind==='genesis'||e.reflect) ? .44 : e.base===50 ? .12 : .28;
      p.fade(strength*weight,()=>p.box(0,0,320,180,'#090823'));
      p.glow(x,132,39,color,strength*(.24+.4*s.kick));
      // Light follows the missile. Reflections remain below both silhouettes.
      if(impact<0){
        const travel=e.reflect?abs(f-.36)/(reflect?.36:.64):s.hit?f:1-f;
        const m=98+travel*112,n=114-travel*17;
        p.glow(m,n,32,color,.43);
        p.oval(m,153,20,2,color+'45');
      }
      for(let j=0;j<18;j++){
        const v=152+j*7%24,u=x+sin(j*8)*v*.25;
        p.fade(strength*.43,()=>p.box(u,v,4+j%9,1,color));
      }
    }
    if(s.hit&&e.sourceRank>0&&impact<.19&&!e.judgement){
      const tint=SilentAscension.palettes[e.sourceRank][3];
      const n=min(5,e.sourceRank);
      const z=e.reflect?ramp(f,.36,1):f;
      p.fade(1-ramp(impact,0,.19),()=>{
        for(let j=0;j<n;j++){
          const a=s.t*6+j*tau/n,r=(12+n*2)*(1-z*.6);
          const u=100+(s.x-100)*z+r*cos(a),v=111+(s.y-111)*z+r*sin(a);
          p.line(u,v,u-8,v+sin(a)*5,tint);
          p.star(u,v,j===0?2:1,tint);
        }
      });
    }
    if(s.hit&&e.base!==50){
      p.fade(strength,()=>{
        crest(p,s.hx,149,round(17+22*out(f)),s.t*2,col,.21);
        if(!lite)for(let j=0;j<11;j++){
          const a=tau*j/11+s.t*1.2,u=s.hx+cos(a)*34,v=147+sin(a)*6;
          p.line(u,v,u,v-16*((j*.37+dt*2)%1),col+'8c');
        }
      });
    }
  }

  // Ink teeth, an escapement, blood silk and the royal seal. The warning,
  // released spell and reflected fragment use the same visual language.
  function dial(p,x,y,r,t,col){
    p.oval(x,y,r,r,ink);p.ring(x,y,r,r,col);p.ring(x,y,r-3,r-3,'#bc7e44');
    for(let j=0;j<12;j++){
      const a=j*PI/6+t*.3,u=cos(a),v=sin(a);
      p.line(x+u*(r-2),y+v*(r-2),x+u*(r+2),y+v*(r+2),gold,2);
      p.dot(x+u*(r-5),y+v*(r-5),ivory);
    }
    for(const a of [t*3,t*9])ray(p,x+(r-3)*cos(a),y+(r-3)*sin(a),x,y,2,col,gold);
    p.gem(x,y,3,col);
  }
  function silk(p,x,y,r,t,col){
    for(let j=0;j<8;j++){
      const a=t+j*PI/4;
      p.line(x,y,x+cos(a)*r,y+sin(a)*r,col);
      for(const k of [.51,.9]){
        const m=x+cos(a+.39)*r*k*.84,n=y+sin(a+.39)*r*k*.84;
        p.line(x+cos(a)*r*k,y+sin(a)*r*k,m,n,col);
        p.line(m,n,x+cos(a+PI/4)*r*k,y+sin(a+PI/4)*r*k,col);
      }
      p.dot(x+cos(a)*r,y+sin(a)*r,ivory);
    }
    p.gem(x,y,5,'#dc1448');
  }
  function crown(p,x,y,r,col){
    p.poly(ink,x-r-2,y-r*.62,x-r*.43,y-r*.28,x,y-r-2,x+r*.43,y-r*.28,x+r+2,y-r*.62,x+r*.64,y+r*.46,x-r*.64,y+r*.46);
    p.poly(col,x-r,y-r*.55,x-r*.36,y,x,y-r,x+r*.36,y,x+r,y-r*.55,x+r*.57,y+r*.35,x-r*.57,y+r*.35);
    p.line(x-r*.59,y+r*.35,x+r*.59,y+r*.35,gold,2);
    p.gem(x,y-1,3,gold);
  }
  function label(p,name,col,alpha){
    if(alpha<=0)return;
    const x=151,w=round(8+name.length*2.85);
    p.fade(alpha,()=>{
      p.poly('#100e28ef',x-w-6,39,x-w,31,x+w,31,x+w+6,39,x+w,46,x-w,46);
      for(const d of [-1,1]){
        p.line(x+d*4,46,x+d*w,46,col);p.gem(x+d*(w+5),39,2,col);
      }
      p.text(name,x,42,ivory,10);
    });
  }
  function warning(p,s){
    const {t,level:i,b,cast,lite}=s;
    if(!b.asking||s.kill||s.entry<1||s.impact<.55||s.event?.judgement&&s.dt<1.5||cast<.17)return;
    const [x,y]=portals[i],col=foe[i],r=round(7+cast*7);
    if(!lite)p.glow(x,y,r+13,col,.36);
    if(i===0){
      p.oval(x,y,r,r-2,ink);p.ring(x,y,r,r-2,col);
      for(let j=0;j<17;j++){
        const d=1-(t*1.9+j*1.61)%1,a=t*4+j*2.4;
        p.box(x+cos(a)*d*24,y+sin(a)*d*21,2,2,col);
      }
      glint(p,x,y,6,col);
    }else if(i===1)dial(p,x,y,r,t,col);
    else if(i===2)silk(p,x,y,r+3,t*.6,col);
    else{crest(p,x,y,r+3,t,col);crown(p,x,y,r*.77,col)}
    if(b.warn)label(p,attacks[i],col,.93);
  }
  function maw(p,x,y,k,t){
    const r=round(8+k*8),col=foe[0];
    for(let j=0;j<4;j++){
      const a=y+(j-1.5)*5;
      p.poly(j%2?'#48178c':'#8541db',x,a-6,x+12,a-7,x+36+j*4,a+sin(t*16+j)*8,x+9,a+6);
    }
    p.oval(x,y,r+2,r+2,col);p.oval(x,y,r+1,r+1,ink);
    p.oval(x+2,y,r-3,r-3,'#450a71');
    const open=round(5+k*5);
    p.poly(ink,x-r-4,y-open,x+7,y-2,x+8,y+2,x-r-4,y+open);
    for(let j=0;j<4;j++){
      const u=x-r+j*5,h=open-j*2;
      for(const d of [-1,1])p.poly(ivory,u,y+d*h,u+4,y+d*(h-1),u+1,y+d*(h-5));
    }
    p.oval(x+4,y-r*.42,6,4,col);p.oval(x+3,y-r*.42,2,4,ink);p.dot(x+2,y-r*.42,ivory);
  }
  function enemy(p,s,k,guard){
    const {level:i,t,lite,hx,ground}=s,[a,b]=portals[i];
    const x=guard?105:hx,y=guard?114:ground-24,col=foe[i];
    const f=k*k*(1.65-.65*k),u=a+(x-a)*f,v=b+(y-b)*f-20*sin(f*PI);
    if(!lite){
      p.glow(u,v,31,col,.56);
      if(i!==3)for(let j=0;j<12;j++){
        const z=sin(PI*f),m=u+13+j*4,n=v+sin(t*12+j*2.41)*(12+17*z);
        p.line(m,n,m+round(8*z),n-2,j%3?col:ivory);
      }
    }
    if(i===0){
      for(let j=0;j<14;j++){
        const m=u+14+j*3,n=v+sin(t*15+j*4)*(3+j);
        p.box(m,n,3+j%4,2,j%3?'#6426ab':col);
      }
      maw(p,u,v,k,t);
    }else if(i===1){
      for(let j=0;j<3;j++){
        const m=u+12+j*15,n=v+sin(t*6+j)*8;
        p.ring(m,n,9+j*3,11+j*3,'#ffd46a98');
      }
      for(let j=0;j<3;j++){
        const r=24+sin(PI*k)*8,angle=t*6+j*tau/3;
        ray(p,u+cos(angle)*r,v+sin(angle)*r,u,v,6,gold,'#d3792a');
      }
      dial(p,u,v,round(12+6*k),t,col);
    }else if(i===2){
      for(let j=-2;j<=2;j++){
        const m=(a+u)/2,n=(b+v)/2+j*12+sin(t*9+j)*6;
        p.line(a+19,b+j*8,m,n,'#d12664',2);
        p.line(m,n,u,v+j*9,foe[2],2);
        p.line(m,n,u,v+j*9,'#ffd3d7');
      }
      silk(p,u,v,round(12+18*k),t*1.4,col);
      for(const d of [-1,1]){
        p.poly(ink,u,v,u+d*14,v-11,u+d*9,v+10,u+d*3,v+16);
        p.line(u+d*12,v-8,u+d*4,v+12,col,2);
      }
      p.gem(u,v,7,'#ff2655');
    }else{
      // The warrant travels along a chain, then falls like a guillotine.
      const q=out(ramp(k,0,.67)),m=a+(x-a)*q,n=59+11*(1-q);
      for(let j=0;j<12;j++){
        const f=j/12,h=round(b+(n-b)*f+12*sin(PI*f));
        p.ring(a+(m-a)*f,h,5,j%2?2:4,j%2?col:gold);
      }
      if(!lite)p.glow(m,n,33,col,.58);
      crest(p,m,n,19,-t*2,col);crown(p,m,n,14,col);
      const d=ramp(k,.54,1),h=n+9+(y-n-9)*d*d;
      for(const side of [-1,1])for(let j=1;j<4;j++){
        const z=m+side*(13+j*5),w=clamp(d*1.6-j*.13);
        if(w>0)ray(p,z,n+4+48*w,z,n+2,3,col,shadow[3]);
      }
      if(h>n+11){
        p.poly('#060925',m-13,n+5,m+13,n+5,m+10,h-8,m,h+4,m-10,h-8);
        for(const side of [-1,1])p.line(m+side*12,n+6,m+side*10,h-7,col,2);
        ray(p,m,h+4,m,n+7,7,col,'#1195a7');
      }
      if(!guard)crest(p,hx,147,26,t*3,col,.24);
    }
  }

  // Curved comet with an outlined core and tapering wake.
  function comet(p,a,b,x,y,f,arc,col,edge,size){
    const u=a+(x-a)*f,v=b+(y-b)*f+arc*sin(f*PI);
    for(let j=6;j>0;j--){
      const k=max(0,f-j*.065),h=max(0,f-(j-1)*.065);
      const m=a+(x-a)*k,n=b+(y-b)*k+arc*sin(k*PI);
      const q=a+(x-a)*h,r=b+(y-b)*h+arc*sin(h*PI);
      const w=round(size*(7-j)/7);
      p.line(m,n-w,q,r-w,edge,w*2+1);
      p.line(m,n-w*.4,q,r-w*.4,col,w+1);
      p.line(m,n,q,r,ivory);
      if(j%2)p.dot(m,n-w-3,col);
    }
    p.oval(u,v,size+1,size+1,edge);p.oval(u,v,size,size,col);
    glint(p,u,v,size*2,ivory);
  }
  function seal(p,x,y,r,t,col){
    const h=round(r);
    p.ring(x,y,round(h*.41),h,col);
    p.ring(x,y,round(h*.32),h-3,ivory);
    for(let j=0;j<10;j++){
      const a=j*PI/5+t;
      const u=x+cos(a)*h*.4,v=y+sin(a)*h;
      p.line(u,v,x+cos(a)*(h+5)*.4,y+sin(a)*(h+5),j%2?gold:col,2);
    }
  }
  function glyphs(p,s,a,b,x,y,f,col,curve){
    SilentSkills.glyphs(p,s,a,b,x,y,f,col,curve);
  }
  function counter(p,s,k,col,edge){
    const {t,x,y,lite,level:i}=s;
    const a=105,b=114;
    if(k<.36)enemy(p,s,ramp(k,0,.36),true);
    const f=ramp(k,.36,1),u=a+(x-a)*f,v=b+(y-b)*f;
    const guard=clamp(k*7)*(1-ramp(k,.46,.88));
    if(guard>0)p.fade(guard,()=>{
      seal(p,a,b,30,t*6,col);
      if(!lite)p.glow(a,b,27,col,.58);
      if(k>.26)glint(p,a,b,round(21*sin(PI*ramp(k,.26,.61))),ivory);
      if(i===0)p.book(a-6,b-1,14);
      if(i===1)dial(p,a,b,13,-t,col);
      if(i===2)for(const d of [-1,1])ray(p,a+16,b-23*d,a-13,b+19*d,4,mint,edge);
      if(i===3)crown(p,a-4,b,12,col);
    });
    if(f<=0)return;
    if(i===0){
      for(const d of [-1,1]){
        comet(p,a,b,x,y,f,d*24,col,edge,4);
        wing(p,u,v,d,.74*sin(f*PI),col,edge);
      }
      p.book(u,v,12);
    }else if(i===1){
      for(let j=0;j<3;j++){
        const angle=j*tau/3-f*7,rad=round(25*sin(f*PI));
        const m=u+rad*cos(angle),n=v+rad*sin(angle);
        ray(p,m+13,n,m-16,n+7,4,col,edge);
        SilentSkills.gear(p,m,n,6,-t,gold);
      }
      dial(p,u,v,16,-t,col);
    }else if(i===2){
      for(let j=-2;j<=2;j++){
        const m=a+(x-a)*clamp(f*1.36-abs(j)*.15);
        const n=b+(y-b)*f+j*11*sin(f*PI);
        p.line(m,n,x,y+j*9,'#ff7b96');
        for(const d of [-1,1])ray(p,m+12,n+16*d,m-16,n-11*d,3,col,edge);
      }
    }else{
      ray(p,u,v,a,b,13,col,edge);
      crest(p,u,v,23,t*5,gold);crown(p,u,v-2,14,col);
      for(const d of [-1,1])wing(p,u,v,d,.76*sin(f*PI),col,edge);
    }
    glyphs(p,s,a,b,x,y,f,ivory,n=>-26+(n%4)*15);
  }

  function sword(p,x,y,angle,length,w,col,edge){
    const u=cos(angle),v=sin(angle),a=x-length*u,b=y-length*v;
    const m=a-u*11,n=b-v*11;
    p.line(a,b,m,n,ink,5);p.line(a,b,m,n,gold,3);
    p.poly(ink,x+2*u,y+2*v,a-v*(w+2),b+u*(w+2),m,n,a+v*(w+2),b-u*(w+2));
    ray(p,x,y,a,b,w,col,edge);
    for(const d of [-1,1]){
      const h=a+v*w*d*2.1,k=b-u*w*d*2.1;
      p.line(a,b,h,k,'#9a3a24',4);p.line(a,b,h,k,gold,2);
      p.line(h,k,h+u*5,k+v*5,ivory);
    }
    p.gem(a,b,4,col);p.gem(m,n,2,gold);
  }
  // Sweep a crescent from the same pivot as the sword. Sample each edge
  // independently so the upper face stays bright even mid-swing.
  function slash(p,x,y,f,col,edge){
    const pivot=x-61,base=y+15;
    const theta=z=>-1.42+1.18*z;
    for(let n=0;n<17;n++){
      const z=max(0,f-n*.057),k=max(0,z-.057);
      if(!z)break;
      const a=theta(z),b=theta(k);
      const r=63,w=round((1-n/17)*24);
      const u=pivot+r*cos(a),v=base+r*sin(a),m=pivot+r*cos(b),h=base+r*sin(b);
      p.poly(edge+'bb',u,v,m,h,m-w*cos(b),h-w*sin(b),u-w*cos(a),v-w*sin(a));
      p.line(u-3*cos(a),v-3*sin(a),m-3*cos(b),h-3*sin(b),col,4);
      p.line(u,v,m,h,ivory,2);
      if(n>3)p.line(u+6*cos(a),v+6*sin(a),m+6*cos(b),h+6*sin(b),col);
    }
  }
  function blade(p,s,f,col,edge){
    const {x,y,t}=s,q=ramp(f,.14,1),a=-1.42+1.18*q*q;
    const u=x-61+63*cos(a),v=y+15+63*sin(a);
    crest(p,x-61,y+15,round(10+17*sin(PI*f)),t*4,col);
    slash(p,x,y,q*q,col,edge);
    sword(p,u,v,a,52,8,col,edge);
    glint(p,u,v,8,gold);
  }
  function genesis(p,s,f){
    const {x,y,t,lite}=s,u=146,v=82-8*sin(f*PI);
    const open=out(ramp(f,0,.4));
    for(const d of [-1,1])wing(p,u,v,d,1.07*open,gold,'#e88932');
    if(!lite)p.glow(u,v,39,gold,.62);
    crest(p,u,v,round(8+20*open),t*2,gold);
    p.book(u,v,round(8+13*open));
    const a=ramp(f,.39,1);
    for(let j=0;j<3;j++){
      const h=(j-1)*31;
      comet(p,u,v,x,y,a,h,gold,'#da5e2b',j===1?5:3);
    }
    if(a>.24){
      const r=round(12+23*a);
      crest(p,x,y,r,-t*2,gold);
      for(let j=0;j<6;j++){
        const m=j*PI/3+t*.7,d=48-29*a;
        ray(p,x+cos(m)*d,y+sin(m)*d,x+cos(m)*(d+12),y+sin(m)*(d+12),4,gold,'#d95323');
      }
    }
  }
  function hero(p,s,k,col,edge){
    const {event:e,x,y,t,lite}=s,a=101,b=112;
    const f=ramp(k,.19,1),q=f*(.68+.32*f);
    if(!lite)p.glow(a,b,23,col,.57);
    if(k<.47){
      const r=round(5+10*sin(k*6));
      for(let j=0;j<8;j++){
        const z=t*7+j*PI/4;
        p.line(a+cos(z)*r,b+sin(z)*r,a+cos(z)*(r+4),b+sin(z)*(r+4),col);
      }
      glint(p,a,b,r,col);
    }
    switch(e.kind){
      case 'ink':
        comet(p,a,b,x,y,q,-25,col,edge,5);
        for(let j=1;j<4;j++){
          const h=max(0,q-j*.11);
          p.oval(a+(x-a)*h,b+(y-b)*h-25*sin(h*PI)+j*3,4-j,4-j,col);
        }
        break;
      case 'rune':{
        const u=a+(x-a)*q,v=b+(y-b)*q;
        seal(p,a,b,19,t*4,col);
        crest(p,u,v,16,-t*5,col);
        ray(p,u+5,v,u-17,v,6,col,edge);
        p.gem(u,v,7,col);
        for(let j=0;j<3;j++){
          const z=t*7+j*tau/3;
          p.gem(u+22*cos(z),v+22*sin(z),3,gold);
        }
        break;
      }
      case 'pierce':{
        const u=a+(x-a)*f,v=b+(y-b)*f;
        for(let j=0;j<3;j++)seal(p,a+j*14,b-j*2,12+j*5,t*(j%2?4:-4),gold);
        if(f>0){
          ray(p,a,b,u,v,8,col,edge);
          for(const d of [-1,1]){
            p.line(a+5,b+9*d,u,v+3*d,'#ff9b3c');
            p.poly(col,u,v,u-21,v-11*d,u-13,v,u-23,v+4*d);
            p.line(u-20,v-10*d,u,v,ivory);
          }
          glint(p,u,v,13,ivory);
        }
        break;
      }
      case 'barrage':
        for(let j=-1;j<=1;j++){
          const h=b-12+j*28,m=a+12-abs(j)*9;
          crest(p,m,h,10,t*4+j,col);
          const z=ramp(k,.08+(j+1)*.12,1);
          comet(p,m,h,x,y,z,j*25,col,edge,4);
        }
        break;
      case 'blade':blade(p,s,k,col,edge);break;
      case 'genesis':genesis(p,s,k);break;
    }
    glyphs(p,s,a,b,x,y,k,ivory,j=>e.kind==='barrage'?(j%3-1)*37:e.kind==='ink'?-14:-22+(j%4)*13);
  }

  function wound(p,s,f){
    const {hx:x,ground,level:i,t}=s,y=ground-23,col=foe[i];
    if(i===0){
      for(let j=-4;j<=4;j++){
        const v=149-abs(sin(j*3.7))*31*sin(PI*f);
        p.oval(x+j*6,v,3,4,j%2?col:shadow[i]);
        p.line(x+j*6,v,x+j*6,149,shadow[i],2);
      }
      p.oval(x,149,29,3,'#430767');
    }else if(i===1){
      const r=round(25+6*f);
      p.ring(x,y,r,r,col);
      for(let n=0;n<12;n++){
        const a=n*PI/6;
        p.line(x+r*cos(a),y+r*sin(a),x+(r-4)*cos(a),y+(r-4)*sin(a),col,2);
      }
      for(const a of [-PI/2,1.1-f*3])ray(p,x+cos(a)*r,y+sin(a)*r,x,y,3,gold,shadow[1]);
    }else if(i===2){
      silk(p,x,y+2,32,.25,col);
      for(let j=0;j<4;j++)p.line(x-24,y+16-j*7,x+25,y-9+j*7,'#ffb8c9');
    }else{
      for(const d of [-1,1])for(let k=0;k<9;k++){
        const u=x+d*(21+sin(k*.65+t*2)*3);
        p.ring(u,95+k*7,k%2?2:4,5,col);
      }
      crown(p,x,89,13,col);crest(p,x,149,32,-t,col,.23);
    }
  }
  function burst(p,s,col,edge){
    const {event:e,t,hit,hx,tier,lite,impact}=s;
    const x=hit?s.x:hx,y=hit?s.y:126;
    const f=clamp(impact/.62),k=out(f);
    const force=!hit?.73:e.kind==='genesis'?1.13:e.kind==='blade'?1:[.45,.66,.84,1][tier];
    if(!lite&&f<.52)p.glow(x,y,round(48*force),col,.84*(1-f*1.8));
    if(f<.36){
      const r=round((1-f/.36)*force*31);
      for(let j=0;j<8;j++){
        const a=PI*j/4+.26;
        ray(p,x+r*cos(a),y+r*sin(a),x,y,r*.22,col,edge);
      }
      glint(p,x,y,round(r*1.45),ivory);
    }
    p.fade(1-ease(f),()=>{
      const r=round(8+45*force*k);
      p.ring(x,y,r,r,col);
      if(!hit)wound(p,s,f);
      else if(e.kind==='blade'||e.kind==='pierce'||e.reflect&&s.level===2){
        const d=e.kind==='pierce'?-.13:.78;
        const w=round(7*(1-f));
        for(const side of [-1,1]){
          ray(p,x+r*side*1.21,y+r*side*d,x,y,w,col,edge);
          if(e.reflect)ray(p,x+r*side,y-r*side*d,x,y,w,mint,edge);
        }
      }else if(e.kind==='genesis'||e.reflect&&s.level===3){
        for(const side of [-1,1])wing(p,x,y,side,1.35*k,gold,edge);
        crest(p,x,y,r,t,col);
      }else if(e.reflect&&s.level===1){
        for(let j=0;j<5;j++)dial(p,x+r*cos(1.26*j+t),y+r*sin(1.26*j+t),8,-t,col);
      }else if(e.kind==='barrage'){
        for(let j=-1;j<=1;j++)glint(p,x-8+sin(t+j)*13,y+j*r*.7,12,col);
      }
      for(let j=0;j<(lite?6:18);j++){
        const a=j*2.4+s.level*.37,dx=cos(a),dy=sin(a);
        const h=force*(22+7*(j%7))*k;
        const u=x+dx*h,v=y+dy*h*.73+12*f*f;
        if(v<38||v>157||u<6||u>313)continue;
        if(j%4===0)p.star(u,v,2,col);
        else p.line(u,v,u-dx*10*(1-f),v-dy*9*(1-f),j%2?col:ivory,2);
      }
    });
  }
  function judgement(p,s){
    const {x,y,dt,t,event:e,lite}=s;
    if(dt<.29||dt>1.5)return;
    const color='#b799ff';
    const f=ramp(dt,.29,1.1);
    if(dt<1.08){
      for(let j=0;j<6;j++){
        const a=PI*(.04+j*.184);
        const u=x-56*cos(a),v=y-44*sin(a);
        const k=ramp(dt,.32+j*.085,.63+j*.085);
        if(k===1)continue;
        const m=u+(x-u)*k*k,n=v+(y-v)*k*k;
        ray(p,m,n,m-15*cos(a),n-12*sin(a),4,color,gold);
        if(k<.4)p.text(e.letters[j%e.letters.length],m,n-4,ivory,9);
      }
      for(let j=0;j<4;j++){
        const a=t*3+j*PI/2;
        p.gem(x+cos(a)*(53-16*f),y+sin(a)*(37-12*f),3,color);
      }
    }
    if(dt>.74){
      const k=ramp(dt,.74,1.08);
      p.fade(1-ramp(dt,1.08,1.48),()=>{
        crest(p,x,y,round(25+22*k),t*3,color);
        for(const d of [-1,1])wing(p,x,y-4,d,1.65*k,ivory,gold);
        if(k<1){
          const a=-1.42+1.18*k*k;
          slash(p,x,y,k*k,color,gold);
          sword(p,x-61+63*cos(a),y+15+63*sin(a),a,55,10,ivory,gold);
        }else{
          if(!lite)p.glow(x,y,62,color,.59);
          glint(p,x,y,43,ivory);
          for(let j=0;j<8;j++){
            const a=PI*j/4;
            ray(p,x+45*cos(a),y+45*sin(a),x,y,6,gold,color);
          }
        }
      });
      label(p,'Phán Quyết Thiên Giới',gold,min(ramp(dt,.74,.92),1-ramp(dt,1.2,1.46)));
    }
  }
  function cast(p,s){
    const {event:e,hit,dt,impact,level:i}=s;
    warning(p,s);
    if(!e||dt<0||(e.judgement?dt>1.5:impact>.84))return;
    const [col,edge]=palette(s);
    if(impact>=0&&impact<.16&&e.kind==='blade')p.fade(1-impact/.16,()=>slash(p,s.x,s.y,1+impact*2.7,col,edge));
    const k=clamp(dt/e.contact);
    if(impact<0){
      if(!hit)enemy(p,s,ramp(k,.18,1),false);
      else if(e.reflect)counter(p,s,k,col,edge);
      else hero(p,s,k,col,edge);
    }
    if(impact>=0&&impact<.62)burst(p,s,col,edge);
    // The six heavenly blades retain their delayed finishing stroke.
    if(e.judgement)judgement(p,s);
    if(impact<.54&&(!e.judgement||dt<.74)){
      const title=hit?e.name?.split(' · ')[0]:attacks[i];
      if(title)label(p,title,col,min(clamp(dt*14),1-ramp(impact,.24,.53)));
    }
  }
  return {pose,under,cast};
})();
