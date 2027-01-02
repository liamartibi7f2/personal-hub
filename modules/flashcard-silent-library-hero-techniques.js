/* One silhouette and trajectory per answer, all sampled at e.contact. */
const SilentHeroTechniques=(()=>{
  'use strict';
  const {sin,cos,PI,max,min,abs}=Math;
  const ink='#0b0b25',ivory='#fffad6',jade='#72ffdf',gold='#ffcf78',blue='#75caff',lilac='#beacff';
  function seal(p,x,y,r,t,col,n=10){
    p.ring(x,y,r,r,col);p.ring(x,y,r-4,r-4,ivory);
    for(let j=0;j<n;j++){
      const a=t+j*PI*2/n,u=cos(a),v=sin(a);
      p.line(x+u*(r-8),y+v*(r-8),x+u*(r+3),y+v*(r+3),col,2);
      p.gem(x+u*(r+3),y+v*(r+3),j%2?2:3,ivory);
    }
  }
  function pose(s){
    const {t,b,rank,phase,impact,dt,home,floor,still,e}=s;
    const {ease,sat}=SilentPalace;
    const active=e?.ok&&!still&&dt>=0&&impact<.54;
    const id=active?e.skill:-1;
    const z=active?sat(dt/e.contact):0,wind=sin(z*PI);
    const release=1-ease((impact-.025)/.39);
    const cast=ease(z*1.57)*release,slash=[2,4,5,8].includes(id);
    const dash=slash?ease((z-.24)/.76)*release:0;
    const hurt=still||!e||e.ok?0:max(0,1-abs(impact-.11)*3);
    const flight=id===2?sin(z*PI)*75:id===7?cast*46:id===8?48*dash:id===5?dash*18:0;
    const leap=id===5?298:id===4?119:id===2?174:199;
    const swing=slash?(-1.76+[0,0,2.24,0,1.25,1.63,0,0,2.64][id]*ease((z-.43)/.57)):null;
    const x=home+dash*leap-19*hurt-(id===3?23*wind:0),y=floor-flight-6*dash;
    const spread=cast*(id===0?.16:id===4||id===7?1:id===6?.33:id===8?.87:.59);
    const model={t,rank,lite:s.lite,scale:1.23,spread,step:dash,cast,dash,hurt,down:b.lost,
      kneel:id===6?cast*.83:0,reading:id===7||id===1,pen:true,combo:b.combo,wounded:b.hearts===1,
      drawBack:id===3?wind:slash?.51*wind:0,spin:id===0?z*PI*2:id===1?wind*2:0,
      swing,offAngle:3.1+z*1.83,angle:id===5?-.22*wind:id===2?.34*wind:0};
    return {model,x,y,hurt,dash};
  }
  function letters(p,e,x,y,u,v,z){
    const a=e.letters||[],n=min(14,a.length);
    for(let j=0;j<n;j++){
      const k=(z*1.37-j*.024);
      if(k<=0||k>=1)continue;
      p.text(a[j],x+(u-x)*k,y+(v-y)*k-sin(k*PI)*(17+j%4*12),ivory,13);
    }
  }
  function draw(p,s){
    const {e,dt,impact,t,x,y,home,lite}=s;
    if(impact>.49||dt<0)return;
    const {ease,sat}=SilentPalace,{arc}=SilentClashEffects;
    const z=sat(dt/e.contact),q=ease(z),fade=1-ease(impact/.45);
    const u=home+37,v=231,X=u+(x-u)*q,Y=v+(y-v)*q;
    p.fade(fade,()=>{
      switch(e.skill){
        case 0:{
          p.line(X-53,Y+9,X,Y,ink,6);p.line(X-47,Y+9,X,Y,lilac);
          p.poly(ink,X-8,Y-3,X+24,Y-5,X-6,Y+6);p.gem(X,Y,4,jade);
          if(impact>0)for(let j=0;j<11;j++){
            const a=j*2.4,l=impact*(97+j*13),m=x+cos(a)*l,n=y+sin(a)*l;
            p.line(x,y,m,n,ink,3);p.line(m,n,m+7,n+sin(j)*13,lilac);
            p.oval(m,n+impact*impact*369,3,4,ink);
          }
          break;
        }
        case 1:{
          const r=26+15*q;
          seal(p,X,Y,r,t*2,gold);
          for(let j=0;j<6*z;j++){
            const a=j*2.094;
            p.line(X+cos(a)*r*.63,Y+sin(a)*r*.63,X+cos(a+2.094)*r*.63,Y+sin(a+2.094)*r*.63,jade,2);
          }
          p.line(X,Y-r*.77,X,Y+r*.77,ivory,3);
          if(impact>0)for(let j=0;j<5;j++)p.line(x,y,x+cos(j*7)*79,y+sin(j*7)*63,gold);
          break;
        }
        case 2:{
          const h=-108+(y+9)*q;
          p.line(x,19,x,288,gold);p.ring(x,285,101,13,ivory);
          SilentObserved.sword(p,x,h,PI/2,106,gold,12);
          for(let j=0;j<(lite?7:19);j++){
            const m=x+sin(j*7)*51*(1-q),n=h+j*5;
            p.poly(whitePaper(j),m-4,n,m+5,n-6,m+4,n+9);
          }
          if(impact>0)for(const d of [-1,1]){
            const w=x+d*78;
            p.poly('#8ce6ffac',w-26,287,w,287-sin(impact*7)*152,w+31,287);
            p.line(w,287,w,287-sin(impact*7)*131,ivory,3);
          }
          break;
        }
        case 3:{
          for(let j=1;j<=3;j++){
            const m=u+(x-u)*j/4,n=v+(y-v)*j/4;
            p.ring(m,n,11+j*2,46-j*5,j/4<z?ivory:blue);p.ring(m,n,8+j*2,40-j*5,blue);
          }
          const a=Math.atan2(y-v,x-u);
          p.line(u,v,X,Y,blue,7);p.line(u,v,X,Y,ivory,2);
          SilentObserved.sword(p,X-cos(a)*79,Y-sin(a)*79,a,83,jade,6);
          for(let j=0;j<6;j++)p.star(X-12*j,Y+sin(t*10+j)*7,3,ivory);
          break;
        }
        case 4:{
          for(let j=0;j<6;j++){
            const a=j*PI/3,b=a+PI/3;
            p.line(X+49*cos(a),Y+49*sin(a),X+49*cos(b),Y+49*sin(b),jade,3);
            p.line(X,Y,X+49*cos(a),Y+49*sin(a),ivory);
          }
          p.ring(X,Y,55,55,blue);p.star(X,Y,16,ivory);
          break;
        }
        case 5:{
          for(const d of [-1,1]){
            const n=y-110*d,m=v+47*d;
            p.line(u,m,u+419*q,m+(n-m)*q,ink,7);
            p.line(u,m,u+419*q,m+(n-m)*q,d<0?lilac:blue,3);
            p.line(u,m,u+419*q,m+(n-m)*q,ivory);
            p.line(330,288,330+d*276*q,288+17*d,jade,2);
          }
          break;
        }
        case 6:{
          const h=287-(287-y)*q;
          p.ring(home,288,30+q*143,6+q*17,jade);p.ring(x,287,90,18,ivory);
          if(z>.25)SilentFinalHero.shade(p,null,x-36,284,{t,scale:.77,pen:true,dash:q});
          for(let j=0;j<24;j++){
            const a=j*.36+t*6,m=x+cos(a)*(44+12*sin(a)),n=285-(285-h)*j/23;
            p.line(m,n,m-18*sin(a),n-6,j%2?jade:blue,3);
          }
          for(const d of [-1,1])SilentObservedAnatomy.hand(p,x+d*45,h+18,13,d,t,q*.6);
          break;
        }
        case 7:{
          let m,n;
          for(let j=0;j<7;j++){
            const a=j*PI*2/7+t*.6,k=ease((z-j*.056)/.66);
            const U=u+cos(a)*89,V=157+sin(a)*69;
            if(j)p.line(m,n,U,V,lilac);
            m=U;n=V;p.star(U,V,6,ivory);
            const w=U+(x-U)*k+sin(k*PI)*cos(a)*116,h=V+(y-V)*k+sin(k*PI)*sin(a)*71;
            p.line(U,V,w,h,j%2?gold:blue);p.star(w,h,8,ivory);
          }
          if(impact>=0)for(let j=0;j<3;j++)arc(p,x,y,31+impact*127+j*7,t*4+j*2.1,1.49,lilac);
          break;
        }
        case 8:{
          p.oval(X,Y,36,36,ink);p.ring(X,Y,38,38,gold);
          arc(p,X,Y,57,2.9+q*3,2.7,gold);arc(p,X,Y,65,-2.2-q*3,-2.7,lilac);
          p.star(X+cos(t*5)*35,Y+sin(t*5)*35,7,ivory);
          break;
        }
      }
      letters(p,e,u,v,x,y,z);
    });
  }
  const whitePaper=j=>j%2?ivory:gold;
  return {pose,draw,seal};
})();