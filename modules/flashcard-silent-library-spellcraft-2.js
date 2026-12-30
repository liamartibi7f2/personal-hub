/* Chapter II • The six spells and four material counters share the encounter's contact clock. */
const SilentSpellcraftII=(()=>{
  'use strict';
  const {sin,cos,PI,min,max,abs,round}=Math;
  const clamp=x=>min(1,max(0,x)),tau=2*PI;
  const white='#fffdeb',gold='#ffda75',amber='#ff883c',red='#ff4c36',ice='#89faff',
    blue='#369aff',violet='#9772ff',pink='#ff94dd',dark='#181439';
  const spectrum=['#ff526b','#ff9f36','#fff995','#67ffc0','#63cdff','#c38bff'];
  const colors=[gold,ice,pink,amber];
  function flare(p,x,y,r,col){
    p.glow(x,y,r*2,col,.46);p.star(x,y,r,col);p.star(x,y,max(1,round(r*.65)),white);
  }
  function orbit(p,x,y,r,h,angle,col,n=6){
    p.ring(x,y,r,h,col);
    for(let j=0;j<n;j++){
      const a=angle+j*tau/n,u=x+r*cos(a),v=y+h*sin(a);
      p.line(u,v,x+r*cos(a+tau/n),y+h*sin(a+tau/n),col);
      p.gem(u,v,j%2?2:3,j%2?col:white);
    }
  }
  // Tapered, faceted ribbon. Its width stays perpendicular to the path even on tight bends.
  function ray(p,x,y,u,v,w,col,edge=white){
    const a=Math.atan2(v-y,u-x),dx=sin(a)*w,dy=-cos(a)*w;
    p.poly(col,x+dx,y+dy,u,v,x-dx,y-dy);
    p.poly(edge,x+dx*.38,y+dy*.38,u,v,x-dx*.38,y-dy*.38);
  }
  function comet(p,x,y,u,v,bend,f,col,w){
    const px=k=>x+(u-x)*k,py=k=>y+(v-y)*k+bend*sin(k*PI);
    for(let j=4;j>0;j--){
      const a=max(0,f-j*.09),b=max(0,f-(j-1)*.09);
      p.line(px(a),py(a),px(b),py(b),col,5-j);
      p.line(px(a),py(a),px(b),py(b),white);
    }
    const X=px(f),Y=py(f);
    ray(p,px(max(0,f-.12)),py(max(0,f-.12)),X,Y,w,col);
    p.star(X,Y,w+1,white);
  }
  function tome(p,x,y,t,f,lite){
    for(const d of [-1,1])for(let i=2;i>=0;i--){
      const a=-.88+i*.68+sin(t*5)*.08,span=(54-6*i)*f;
      const u=x+d*(12+cos(a)*span),v=y-9+sin(a)*span;
      p.poly(i===1?gold:ice,x+10*d,y,x+d*22,y-15,u,v-5,u-4*d,v+6,x+16*d,y+5);
      for(let j=0;j<4;j++){
        const k=j/4;
        ray(p,x+d*16,y-6+j*3,u-d*k*14,v+j*4,5,j%2?gold:'#b8ecff');
      }
    }
    if(!lite)p.glow(x,y,41,gold,.54);
    p.book(x,y,23);p.line(x-19,y+3,x,y+8,gold,2);p.line(x,y+8,x+19,y+3,gold,2);
    p.gem(x,y+6,5,ice);p.star(x,y-6,5,white);
  }
  function sun(p,x,y,r,t,lite){
    if(!lite)p.glow(x,y,r*3,amber,.72);
    for(let j=0;j<12;j++){
      const a=t+j*PI/6;
      ray(p,x+r*cos(a),y+r*sin(a),x+r*1.55*cos(a+.1),y+r*1.55*sin(a+.1),3,amber,gold);
    }
    p.oval(x,y,r,r,amber);p.oval(x,y,r*.82,r*.82,gold);p.oval(x,y,r*.57,r*.57,white);
    p.ring(x,y,r+3,r+3,gold);
  }
  function spell(p,s,f){
    const {t,x,y,event:e,lite,impact}=s,u=96,v=149,h=max(0,impact);
    const rank=e.sourceRank||0,a=u+(x-u)*f,b=v+(y-v)*f;
    if(e.kind==='ink'){
      const m=b-28*sin(f*PI);
      comet(p,u,v,x,y,-28,f,blue,5);p.glow(a,m,20,blue,.78);
      p.oval(a,m,8,8,'#322899');p.ring(a,m,8,8,ice);p.star(a,m,5,white);
      for(let j=0;j<3;j++){
        const q=t*13+j*tau/3;
        p.line(a+14*cos(q-.7),m+10*sin(q-.7),a+14*cos(q),m+10*sin(q),ice);
        p.star(a+14*cos(q),m+10*sin(q),3,gold);
      }
    }else if(e.kind==='rune'){
      const r=12+14*sin(PI*f)+h*67;
      orbit(p,a,b,r,r,t*5,ice);orbit(p,a,b,r+6,r+6,-t*4,violet);
      p.glow(a,b,23,blue,.66);
      for(const d of [-1,1]){
        p.poly(d>0?blue:ice,a,b-17,a+12*d,b,a,b+17);
        p.line(a,b-17,a+d*12,b,white);p.line(a+d*12,b,a,b+17,white);
      }
      p.line(a,b-16,a,b+16,white);p.star(a,b,5,white);
    }else if(e.kind==='pierce'){
      for(let j=1;j<=3;j++){
        const k=j/4,m=u+(x-u)*k,n=v+(y-v)*k,r=16+7*(1-abs(f-k))+h*36;
        orbit(p,m,n,r*.36,r,t*7+j,f>=k?gold:ice);
        if(f>k&&!lite)p.glow(m,n,20,amber,.48);
      }
      const len=min(78,26+f*89),dy=(v-y)*len/(x-u);
      p.line(a-len,b+dy,a,b,amber,3);p.line(a-len,b+dy,a,b,white);
      ray(p,a-len*.53,b+dy*.53,a+3,b-1,8,gold);
      for(const d of [-1,1])ray(p,a-len*.53,b+dy*.53,a-len*.8,b+dy*.8+11*d,4,amber,gold);
      flare(p,a,b,8,gold);
    }else if(e.kind==='barrage'){
      const count=lite?5:min(9,5+rank);
      for(let i=0;i<count;i++){
        const m=65+i*22,n=46+sin(i*4)*14;
        if(i&&f<.74)p.line(m-22,46+sin((i-1)*4)*14,m,n,'#bffaffac');
        p.star(m,n,3,i%2?ice:gold);
        const k=clamp((f-i*.025)/(1-i*.025));
        if(k>0)comet(p,m,n,x,y,(i%2?1:-1)*(14+i*1.6),k*k,i%2?blue:gold,3);
      }
    }else if(e.kind==='blade'){
      const k=f*f,m=x-93+93*k,n=y-55+55*k;
      const tilt=-.86+k*1.5;
      for(let j=lite?0:rank>=4?3:2;j>=0;j--){
        p.fade(j?.25:1,()=>SilentSkills.sword(p,m-j*8,n-j*9,99*cos(tilt-j*.22),99*sin(tilt-j*.22),j?7:11,j?ice:violet));
      }
      if(f>.68){
        const z=clamp((f-.68)*3.125+h*3);
        ray(p,x-83,y-65,x-83+z*167,y-65+z*127,7,ice);
        p.line(x-85,y-65,x-85+z*167,y-65+z*127,white,2);
        for(const d of [-1,1])p.line(x-60,y-44+d*8,x-60+121*z,y-44+d*8+89*z,violet);
      }
    }else if(e.kind==='genesis'){
      const m=131,n=83,k=clamp(f*2);
      for(let j=0;j<3;j++)orbit(p,m,n,20+j*11,15+j*9,t*(j%2?-3:4),j===1?ice:gold);
      tome(p,m,n+25,t,k,lite);sun(p,m,n-3,6+k*10,t,lite);
      const words=s.b.words||[];
      for(let j=0;j<min(4,words.length);j++){
        const a=t*3+j*PI/2;
        p.text(words[words.length-1-j].slice(0,10),m+cos(a)*58,n+sin(a)*45,white,8);
      }
      if(f>.48){
        const q=(f-.48)/.52;
        ray(p,m,n,m+(x-m)*q,n+(y-n)*q,13,amber);
        p.line(m,n,m+(x-m)*q,n+(y-n)*q,white,3);
        flare(p,m+(x-m)*q,n+(y-n)*q,12,gold);
      }
    }
  }
  function shield(p,x,y,t,col,solar){
    p.glow(x,y,33,col,.5);
    for(let j=0;j<(solar?3:1);j++)orbit(p,x,y,12+j*5,29+j*6,(j%2?-t:t)*4,col);
    p.star(x,y,7,white);
  }
  function thunder(p,s,k){
    const {t,lite}=s;
    // The coil clears the whale's face before diving into the charged plates.
    const point=f=>[108+91*f,141-32*f-57*sin(PI*f)+sin(f*PI*3-t*10)*12];
    if(!lite){
      p.oval(158,95,67,52,'#160d3e70');
      for(let j=0;j<4;j++)s.bolt(p,104+j*25,46,119+j*22,153,t+j,blue);
    }
    for(let j=16;j>=0;j--){
      const z=k-j*.046;
      if(z<0)continue;
      const [x,y]=point(z),r=11-j*.49;
      if(j%3===0)ray(p,x,y,x-10,y-r-10,4,blue);
      p.oval(x,y,r+2,r+2,dark);p.oval(x,y,r,r,'#483dcc');p.ring(x,y,r,r,ice);p.gem(x,y,r*.54,ice);
      if(j%3===0)p.line(x-2,y-5,x+4,y-1,white);
    }
    const [x,y]=point(k);
    p.glow(x,y,36,ice,.42);
    p.poly(dark,x-17,y-10,x-6,y-15,x+7,y-11,x+23,y-6,x+23,y+6,x+6,y+11,x-8,y+14,x-17,y+7);
    p.line(x-10,y-14,x+7,y-11,white,2);
    for(const d of [-1,1]){
      ray(p,x-1,y-7*d,x-32,y-23*d,6,gold);
      ray(p,x-3,y-5*d,x-21,y-10*d,6,blue);
      p.poly('#266fc8',x-13,y,x-6,y-11*d,x+4,y-8*d,x+18,y-4*d,x+20,y,x+8,y-2*d);
      p.line(x-6,y-11*d,x+16,y-4*d,ice,2);
      p.line(x+4,y-4*d,x+19,y-2*d,white);p.star(x+1,y-6*d,3,gold);p.line(x+8,y-5*d,x+7,y-1*d,white);
      p.line(x+12,y-3*d,x+7,y-15*d,ice);p.line(x+7,y-15*d,x-10,y-16*d,ice);
    }
    p.star(x+18,y,6,white);
  }
  function counter(p,s,f){
    const {level:i,t,x,y,lite}=s,k=clamp((f-.29)/.71);
    if(i===4){
      const m=137+104*f,n=93-38*sin(f*PI)+14*f;
      orbit(p,m,n,34,33,t*4,gold);
      p.line(m-58,n+55,m,n,dark,7);p.line(m-57,n+56,m,n,gold,4);
      for(const d of [-1,1]){
        p.poly('#304677',m,n-20,m+25*d,n-15,m+31*d,n+13,m,n+20);
        p.poly('#b07643',m+20*d,n-16,m+32*d,n-18,m+34*d,n+14,m+22*d,n+17);
        p.line(m+29*d,n-17,m+31*d,n+14,gold,3);
        p.line(m,n-20,m+24*d,n-14,gold,2);
        p.line(m,n+19,m+24*d,n+13,gold,2);
        p.line(m+d*12,n-9,m+d*17,n,ice);p.line(m+d*17,n,m+d*12,n+9,ice);
      }
      p.gem(m,n,12,gold);p.gem(m,n,8,ice);flare(p,m,n,5,white);
    }else if(i===5){
      if(k<.32)s.bolt(p,217,78,110,145,t,blue);
      shield(p,110,145,t,ice,false);
      if(k>0)thunder(p,s,k);
    }else if(i===6){
      const m=143,n=122;
      p.line(96,149,m,n,white,3);
      p.poly('#5143a4',m,n-25,m-21,n+16,m+21,n+16);
      p.poly(ice,m,n-25,m-21,n+16,m,n+7);
      p.poly(pink,m,n-25,m+21,n+16,m,n+7);
      p.line(m-21,n+16,m+21,n+16,white,2);flare(p,m,n,7,white);
      for(let j=0;j<6;j++){
        let u=m,v=n;
        for(let h=1;h<=16;h++){
          const z=h*f/16,a=z*6+t*5+j*PI/3,r=sin(PI*z);
          const X=m+z*(x-m)+cos(a)*r*19,Y=n+(y-n)*z+sin(a)*r*49;
          p.line(u,v,X,Y,spectrum[j],3);u=X;v=Y;
        }
        p.star(u,v,4,white);
      }
    }else{
      ray(p,236,108,116,143,12,red,gold);
      shield(p,116,143,t,gold,true);
      const a=116+(x-116)*k,b=143+(y-143)*k;
      if(k>0){
        ray(p,116,143,a,b,16,amber);
        p.line(116,142,a,b,gold,4);
        sun(p,a,b,12,t,lite);
      }
    }
  }
  function assault(p,s,f){
    const {level:i,t,event:e,lite}=s,k=clamp(f*1.5),h=max(0,s.impact);
    if(i===4){
      for(let j=0;j<7;j++){
        const q=clamp((f-j*.13)*4.4+h*5),x=222-j*24,y=187-sin(q*PI*.72)*(26+15*sin(5*j));
        p.poly('#303853',x-9,188,x-4,y+6,x+6,y,x+9,187);
        p.poly('#b98c6c',x-4,y+6,x+6,y,x+3,y+16,x-7,184);
        p.line(x-4,y+6,x+6,y,gold);p.line(x-11,188,x+9,188,amber);
      }
      const x=234-158*f,y=98+60*f-39*sin(PI*f);
      orbit(p,x,y,24,16,t*8,gold);p.oval(x,y,16,16,dark);
      for(let j=0;j<6;j++)p.gem(x+cos(j*5+t*7)*13,y+sin(j*5+t*7)*13,5,'#b29079');
      flare(p,x,y,7,amber);
    }else if(i===5){
      const x=214-138*f,y=68+90*f;
      s.bolt(p,215,90,x,y,t,blue);
      for(let j=0;j<(lite?2:5);j++){
        const u=76+(j-2)*(e.counter?19:10),v=26+(132+j*3)*clamp((f-.08*j)/(1-.08*j));
        if(e.counter||j===2)s.bolt(p,u-22,26,u,v,t+j,ice);
        else comet(p,u-21,43,u,158,-29,f,blue,3);
      }
      flare(p,x,y,e.counter?17:9,ice);
    }else if(i===6){
      for(let j=0;j<6;j++){
        const a=j*PI/3+t*.65,u=269+81*cos(a),v=101+58*sin(a);
        p.gem(u,v,8,spectrum[j]);p.line(250,103,u,v,white);
        ray(p,u,v,u+(76-u)*f,v+(159-v)*f,4,spectrum[j]);
      }
    }else{
      const a=e.before?.phase||1;
      if(a===1){
        for(let j=-1;j<=1;j++)comet(p,220+j*14,82,76+j*12,159,-18+j*8,f,amber,6);
      }else{
        if(a===3){
          for(const d of [-1,1])sun(p,76+d*56*(1-f),58+101*f,13,t+d,lite);
        }
        const x=232-156*f,y=98+61*f;
        for(let j=0;j<8;j++){
          const z=f*j/8;
          p.oval(232-156*z,98+61*z+sin(t*22+j)*4,10+j,6+j,red);
        }
        ray(p,x,y,234,97,e.counter?21:12,amber);flare(p,x,y,13,gold);
      }
    }
  }
  function field(p,s){
    const {t,b,level:i,lite,still,kill,entry,event:e,impact}=s;
    if(still||entry<.9||kill)return;
    const before=impact<0?e?.before:null;
    if(i===4&&e&&impact>=0&&impact<.58&&b.armor!==e.before?.armor){
      const k=impact/.58,z=b.armor>e.before?.armor?1-k:k;
      for(let j=0;j<(lite?6:14);j++){
        const a=j*2.4,x=268+cos(a)*(18+z*81),y=123+sin(a)*(16+z*62)+z*z*18;
        p.fade(1-z*z,()=>{
          p.poly('#485678',x-6,y-6,x+7,y-3,x+4,y+8,x-5,y+3);p.line(x-6,y-6,x+7,y-3,gold,2);
          p.line(x-3,y-2,x+3,y+3,ice);
        });
      }
    }
    if(i===6){
      const part=before?.link||b.link?.part;
      for(let j=0;j<6;j++){
        const a=j*PI/3+t*.65,u=269+81*cos(a),v=101+58*sin(a);
        const col=part?(j%2?pink:ice):spectrum[j];
        p.gem(u,v,6,col);p.line(u-2,v-3,u+2,v+2,white);
      }
      if(part===2&&b.link?.first?.base){
        p.line(207,64,214,90,white,2);p.line(214,90,202,106,ice,2);p.line(202,106,211,130,white);
      }
    }
    if(i===7&&b.phase===3&&b.link&&!b.morph){
      for(const d of [-1,1]){
        const active=(before?.link||b.link.part)===(d<0?1:2);
        // A new pair can already be queued while the last two suns collide.
        const k=e?.paired&&impact>-.23&&impact<.31?clamp(abs(impact)/(impact<0?.23:.31)):1;
        sun(p,287+d*62*k,82+sin(t*4+d)*6+40*(1-k),active?12:8,d*t,lite);
      }
    }
    if(b.asking&&(b.counter||b.warn||s.cast>.26)){
      const x=[236,207,248,226][i-4],y=[119,105,92,94][i-4],col=colors[i-4];
      orbit(p,x,y,14+s.cast*8,14,t*4,col);flare(p,x,y,6+s.cast*4,col);
      if(i===5&&b.counter)s.bolt(p,x,32,x,y,t,ice);
      if(i===7&&b.counter)sun(p,x,y,11,t,lite);
    }
  }
  function cast(p,c,s){
    const {event:e,dt,impact:h,hit,x,y,level:i,lite}=s;
    field(p,s);
    if(!e||dt<0||e.kind==='dawn'||h>1.5)return;
    const f=clamp(dt/e.contact),col=hit?(e.reflect?colors[i-4]:e.fast?gold:ice):red;
    const end=e.reflect||e.kind==='genesis'?.29:.16;
    if(h<end){
      p.fade(clamp(1-h/end),()=>{
        if(!hit)assault(p,s,f);
        else{
          if(e.reflect)counter(p,s,f);else spell(p,s,f);
          if(e.letters?.length)SilentSkills.glyphs(p,s,96,148,x,y,f,white,j=>-12-(j%3)*8);
        }
        if(!lite){
          const a=hit?96+(x-96)*f:x+(76-x)*f;
          for(let j=0;j<5;j++)p.line(a-20+j*3,194+j*3,a+22-j*4,194+j*3,col+'73');
        }
      });
    }
    if(e.judgement&&!e.transition)SilentDivine.draw(p,c,s);
    if(h<0||h>.82)return;
    const a=hit?x:76,b=hit?y:159;
    if(h<.48){
      const k=clamp((h-.035)/.445),r=(e.reflect?74:hit?47:35)*Math.sqrt(k);
      p.fade(1-k,()=>{
        if(!lite)p.glow(a,b,round(33+r*.54),col,.72);
        p.ring(a,b,r+5,r*.83+4,col);p.ring(a,187,r+7,3+r*.13,white);
        if(h<.16)flare(p,a,b,round((e.reflect?27:17)*(1-h/.16)),col);
        for(let j=0;j<(lite?6:e.reflect?26:14);j++){
          const u=cos(j*2.4),v=sin(j*2.4),d=r*(.67+.22*sin(j*8)+.4);
          ray(p,a+d*u,b+d*v+k*k*14,a+(d+12)*u,b+(d+12)*v+k*k*14,j%3?2:4,j%2?col:white);
        }
      });
    }
    SilentLiving.impact(p,s);SilentLibraryEffects.feedback(p,s);
  }
  return {cast,ray,orbit,flare,sun,tome};
})();
