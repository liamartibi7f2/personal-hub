/* Chapter III. Every path and every ember can be sought on the battle clock. */
const SilentSpellcraftIII=(()=>{
  'use strict';
  const {sin,cos,PI,round,abs,min,max,sqrt}=Math;
  const tau=PI*2,white='#fffef1',sun='#ffdb76',mint='#79ffeb',blue='#499bff',rose='#ff87db',purple='#8e64ff',ink='#120e32';
  const clamp=x=>min(1,max(0,x)),ramp=(x,a,b)=>clamp((x-a)/(b-a));
  const ease=x=>x*x*(3-2*x);
  // A blade with a central ridge, two bevels and a hand guard. Tip is the collision point.
  function blade(p,x,y,a,len,w,col,trim=sun){
    const dx=cos(a),dy=sin(a);
    // Shorten the pommel end first. The impact point must stay on the target.
    const roomX=dx>0?x-6:p.width-6-x,roomY=dy>0?y-7:p.height-7-y;
    len=max(6,min(len,roomX/max(.001,abs(dx))-2.4*w,roomY/max(.001,abs(dy))-2.4*w));
    w=min(w,len*.22);
    const u=x-dx*len,v=y-dy*len;
    const {poly,line,gem}=p;
    for(const d of [-1,1]){
      const m=-dy*d*w,n=dx*d*w;
      poly(ink,x+dx*2,y+dy*2,u+1.3*m,v+1.3*n,u-3*dx,v-3*dy);
      poly(d>0?col:white,x,y,u+m,v+n,u,v);
      line(x,y,u+m,v+n,trim);
      poly(trim,u+m*.5,v+n*.5,u+m*2.4+dx*w,v+n*2.4+dy*w,u+m*.55-dx*w,v+n*.55-dy*w);
      line(u,v,u+m*2+dx*w,v+n*2+dy*w,white);
    }
    line(u,v,u-dx*w*2.3,v-dy*w*2.3,ink,4);
    line(u,v,u-dx*w*2.3,v-dy*w*2.3,trim,2);
    line(u,v,x,y,white);gem(u,v,max(2,round(w*.6)),col);
  }
  function nova(p,x,y,r,col,lite){
    if(!lite)p.glow(x,y,r*2,col,.52);
    p.poly(col,x-r*1.8,y,x-2,y-2,x,y-r,x+2,y-2,x+r*1.8,y,x+2,y+2,x,y+r,x-2,y+2);
    p.star(x,y,max(1,round(r*.6)),white);
  }
  function loop(p,x,y,w,h,a,t,col,n=6){
    const dx=cos(a),dy=sin(a);
    let u,v;
    for(let j=0;j<=36;j++){
      const f=j*PI/18+t,m=x+w*cos(f)*dx-h*sin(f)*dy,k=y+h*sin(f)*dx+w*cos(f)*dy;
      if(j)p.line(u,v,m,k,col);
      if(j&&j%(36/n)===0)p.gem(m,k,2,j%2?col:white);
      u=m;v=k;
    }
  }
  function seal(p,x,y,r,t,col,flat=1){
    const h=r*flat;
    p.ring(x,y,r,h,col);p.ring(x,y,r*.83,h*.83,white);
    for(let j=0;j<8;j++){
      const a=t+j*PI/4,u=x+r*cos(a),v=y+h*sin(a);
      p.line(u,v,x+r*cos(a+PI/2),y+h*sin(a+PI/2),col);
      p.gem(u,v,j%2?2:3,j%2?white:col);
    }
  }
  function stream(p,x,y,u,v,bend,z,col,w,tail=.4){
    let a,b;
    for(let j=0;j<=9;j++){
      const f=clamp(z-tail*(1-j/9)),m=x+(u-x)*f,n=y+(v-y)*f+bend*sin(PI*f);
      if(j){
        const r=round(w*j/9);
        p.line(a,b-r*.5,m,n-r*.5,col,max(1,r));p.line(a,b,m,n,white);
      }
      a=m;b=n;
    }
    p.star(a,b,3,white);
  }
  // Read the opaque scene in place, copying outwards from the shock front.
  function ripple(c,x,y,r,power){
    if(r<4||power<.35)return;
    const X=round(x),Y=round(y),R=round(r),w=c.width,data=c.data;
    for(let j=max(1,Y-R);j<min(c.height-1,Y+R);j++){
      const span=round(sqrt(max(0,R*R-(j-Y)**2)));
      const d=min(span,round(sin((j-Y)*.15)*power)),l=max(5,X-span),h=min(w-5,X+span);
      if(!d||h-l<12)continue;
      const off=j*w;
      data.copyWithin(off+l,off+l+d,off+h+d);
      // Split the light into two narrow fringes at the wave crest.
      const a=off+l,b=off+h;
      data[a]=(data[a]&0xffffff00)|(data[a-3]&255);
      data[b]=(data[b]&0xff00ffff)|(data[b+3]&0xff0000);
    }
  }
  function launch(p,s,f){
    const {x,y,t,event:e,lite,impact}=s;
    const {line,ring,oval,star,gem,poly,glow}=p;
    const u=118,v=159,a=u+(x-u)*f,b=v+(y-v)*f,rank=e.sourceRank||0;
    const col=rank>=4?sun:mint;
    if(e.kind==='ink'){
      stream(p,u,v,x,y,-26,f,blue,6);
      const n=b-26*sin(f*PI);
      oval(a,n,12,12,'#103383');ring(a,n,12,12,mint);oval(a-3,n-4,4,3,white);
      for(let j=0;j<3;j++){
        loop(p,a,n,18,6,j*PI/3,t*6,mint,3);
        const k=1-f;
        star(a+k*cos(j*2.1)*30,n+k*31,2,white);
      }
      p.text(e.letters[0],a,n+4,white,10);
    }else if(e.kind==='rune'){
      const d=20+sin(PI*f)*23+impact*6;
      for(let j=0;j<3;j++)loop(p,a,b,d-j*3,9+j*3,t*3+j*PI/3,t*7,[mint,sun,rose][j]);
      if(!lite)glow(a,b,27,blue,.65);
      for(let j=0;j<4;j++){
        const r=t*7+j*PI/2;
        poly(j%2?mint:purple,a,b-19,a+14*cos(r),b+5*sin(r),a,b+19);
        line(a,b-19,a+14*cos(r),b+5*sin(r),white);
      }
      nova(p,a,b,6,white,lite);
    }else if(e.kind==='pierce'){
      for(let j=1;j<=3;j++){
        const q=j*.25,m=u+(x-u)*q,n=v+(y-v)*q,h=24+j*5;
        if(f<q+.1)loop(p,m,n,10,h,-.22,t*7+j,j===3?sun:mint);
        else for(let k=0;k<(lite?4:10);k++){
          const z=f-q,w=k*2.4;gem(m+cos(w)*(10+z*16)+z*22,n+sin(w)*(h+z*14),2,k%2?sun:mint);
        }
      }
      for(const j of [-1,1])line(u,v+j*7,a,b+j*2,blue,2);
      blade(p,a,b,Math.atan2(y-v,x-u),40+71*f,7,mint);nova(p,a,b,11,sun,lite);
    }else if(e.kind==='barrage'){
      const n=lite?6:min(12,6+rank+(rank===5?1:0));
      for(let j=0;j<n;j++){
        const m=76+240*j/(n-1),h=47+sin(j*5)*22;
        const k=clamp((f-j*.025)/(1-j*.025)),z=k*k;
        if(j&&f<.7)line(m,h,m-240/(n-1),47+sin((j-1)*5)*22,'#a0edffaf');
        const bend=sin(j*2.4)*22;
        const U=m+(x-m)*z,V=h+(y-h)*z+bend*sin(z*PI);
        star(m,h,3,sun);stream(p,m,h,x,y,bend,z,j%2?purple:blue,j===n-1?11:5);
        if(f<.9&&j<e.letters.length)p.text(e.letters[j],U,V-3,white,9);
      }
    }else if(e.kind==='blade'){
      const k=ease(f),ang=-1.14+k*1.75;
      const m=u+28+(x-u-28)*k,n=116+(y-116)*k-35*sin(k*PI);
      for(let j=lite?0:3;j>=0;j--){
        p.fade(j?.24:1,()=>blade(p,m-j*9,n+j*9,ang-j*.21,94+22*k,10,j?purple:mint));
      }
      if(k>.45){
        const q=(k-.45)/.55,dx=76*q,dy=60*q;
        poly(ink,x-dx,y-dy,x+6*q,y-9*q,x+dx,y+dy,x-7*q,y+8*q);
        for(const d of [-1,1]){
          line(x-dx,y-dy,x+d*7,y-d*8,d>0?mint:rose,2);
          line(x+d*7,y-d*8,x+dx,y+dy,white);
        }
        for(let j=-3;j<=3;j++)star(x+dx*j/4,y+dy*j/4+sin(j*7)*3,1,sun);
      }
    }else if(e.kind==='genesis'){
      const m=151,n=96,k=clamp(f*1.7),collapse=1-ramp(f,.45,.83);
      SilentSpellcraftII.tome(p,m,n+25,t,k,lite);
      for(let j=0;j<3;j++){
        const r=10+(28+j*14)*collapse;
        loop(p,m,n,r,r*.39,j*PI/3,t*4,j===1?mint:sun,4);
        const d=t*4+j*2;oval(m+cos(d)*r,n+sin(d)*r*.5,5,5,j%2?rose:blue);
      }
      SilentSpellcraftII.sun(p,m,n,6+11*collapse,t,lite);
      const q=ramp(f,.58,1);
      if(q){
        const dx=m+q*(x-m),dy=n+q*(y-n);
        for(const d of [-1,1])poly(d>0?sun:mint,m,n,dx,dy-16*d,dx+25*q,dy);
        line(m,n-2,dx,dy-2,white,5);nova(p,dx,dy,17,sun,lite);
      }
    }
    if(e.kind!=='barrage'&&f<1)SilentSkills.glyphs(p,s,u,v,x,y,f,white,j=>-19+sin(j*5)*13);
  }
  function impact(p,c,s){
    const {impact:h,event:e,lite,hit,t}=s;
    if(h<0||h>.55)return;
    const x=hit?s.x:83,y=hit?s.y:174,k=clamp(h/.55),r=11+sqrt(k)*(e.reflect?82:58);
    const col=hit?e.reflect?sun:e.fast?mint:blue:rose;
    if(!lite&&(e.reflect||e.fast)&&k<.58)ripple(c,x,y,r,4*(1-k));
    p.fade(1-k,()=>{
      if(h<.13)nova(p,x,y,round(26*(1-h/.13)),col,lite);
      p.ring(x,y,r,r*.8,col);
      for(let j=0;j<(lite?6:e.reflect?22:12);j++){
        const a=j*2.4,m=x+r*cos(a),n=y+.79*r*sin(a);
        if(m<6||m>442||n<10||n>232)continue;
        p.line(m,n,m+cos(a)*11,n+sin(a)*11,j%2?white:col,2);
      }
      if(e.kind==='ink')for(let j=0;j<8;j++){
        const a=j*PI/4;
        loop(p,x+cos(a)*r*.58,y+sin(a)*r*.58,r*.48,6,a,0,mint,3);
      }
      if(e.kind==='blade'||e.kind==='genesis'){
        for(let j=0;j<3;j++){
          const a=h*2+j*PI/3;
          p.line(x-cos(a)*61,y-sin(a)*57,x+cos(a)*61,y+sin(a)*57,j?mint:white,j?1:3);
        }
      }
    });
  }
  function cast(p,c,s){
    const {event:e,impact:h,dt,hit,still}=s;
    if(still||s.entry<1)return;
    if(s.b.asking&&!s.kill)SilentAbyssalSkills.warning(p,s);
    if(!e||e.kind==='eternal'||dt<0)return;
    if(h<.24){
      const f=clamp(dt/e.contact);
      p.fade(1-ramp(h,0,e.reflect?.24:.14),()=>{
        if(hit){
          if(e.reflect)SilentAbyssalSkills.counter(p,c,s,f);
          else launch(p,s,f);
        }
        if(!hit||e.backlash)SilentAbyssalSkills.attack(p,c,s,e.backlash?clamp((dt-.2)/.31):f);
      });
    }
    impact(p,c,s);
    if(e.judgement&&!s.kill&&!s.shift)SilentTranscendence.judgement(p,s);
    if(!e.judgement||h<.39)SilentLibraryEffects.feedback(p,s);
  }
  return {cast,loop,seal,nova,stream,blade,ripple,clamp,ease,ramp};
})();
