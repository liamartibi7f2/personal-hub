/* Three moves per infernal boss, sampled at the actor's actual strike point. */
const SilentInfernalArts=(()=>{
  'use strict';
  const {sin,cos,PI,min,max,abs,round,floor}=Math;
  const {blade,loop,stream,ease,ramp}=SilentSpellcraftIII;
  const {ink,blood,coal,fire,gold,bone,ice,lilac,white,burst,arc,skull}=SilentSpellcraftIV;
  const smooth=(x,a,b)=>ease(ramp(x,a,b));
  const {chain}=SilentFallen;
  const {magma,petals,wheel}=SilentCalamities;
  function hound(p,s,a){
    const {t,impact:h,lite}=s,{m,z,q,dx,dy}=a;
    const x=290+dx,y=168+dy;
    if(m===1){
      const u=303-218*smooth(z,.13,.83);
      p.oval(u,206,46,5,ink);
      for(let j=-4;j<=4;j++){
        const H=13+abs(sin(j+t*15))*24;
        p.poly(j%2?fire:coal,u+j*9-5,207,u+j*10,207-H,u+j*9+7,207);
      }
      if(z>.73)burst(p,u,187,ramp(z,.73,1)*.65+ramp(h,0,.37)*.35,84,fire,lite);
    }else{
      if(z<.38)for(let j=0;j<7;j++)p.line(270+j*6,203,281+j*6,197-9*sin(t*17+j),fire,2);
      if(m===2){
        for(const d of [-1,1]){
          const u=x+20+d*17,v=y-18+d*21;
          p.line(x+21,y,u,v,ink,16);skull(p,u,v,-1,fire,8+sin(t*21)*6);
          stream(p,u-13,v+6,77,201,d*16,z,blood,6);
        }
        loop(p,78,193,55*q,14,0,t*3,fire);
        for(let j=-5;j<=5;j++){
          const X=78+j*9;
          p.poly(j%2?blood:fire,X-4,207,X,201-abs(sin(j+t*7))*29*q,X+6,207);
        }
      }
      if(z>.81)for(let j=0;j<3;j++)p.line(46+j*16,195,82+j*16,187-58*ramp(z,.81,1),j===1?bone:blood,3);
    }
  }
  function rider(p,x,y,r,t,detail){
    if(x<-81||x>522)return;
    const X=u=>x+u*r,Y=v=>y+v*r;
    const step=t*15+x*.011;
    for(let d of [-1,1])for(let j of [-1,1]){
      const u=d*17,v=sin(step+j*2+d)*14;
      p.line(X(u),y,X(u+v),Y(14),ink,5*r);
      p.line(X(u+v),Y(14),X(u+v*1.61),Y(22+5*cos(step+j)),ice,3*r);
    }
    p.oval(x,y,25*r,10*r,ink);p.oval(x,Y(-3),22*r,5*r,'#32616d');
    p.poly(ink,X(-24),y,X(-30),Y(-22),X(-43),Y(-15),X(-29),Y(-28),X(-11),Y(-9),x,y);
    p.line(X(-33),Y(-20),X(-38),Y(-18),ice,3*r);
    p.poly('#2899a6',x,Y(-27),X(44),Y(-17),X(26),Y(-14),X(52),y,x,Y(-5));
    p.oval(x,Y(-25),8*r,11*r,ink);p.line(X(-5),Y(-26),X(1),Y(-26),bone,2*r);
    p.line(X(22),Y(-12),X(-62),Y(-15),bone,2*r);
    if(detail){
      p.poly(ice,X(-70),Y(-15),X(-52),Y(-19),X(-54),Y(-11));
      for(let j=-2;j<=2;j++)p.line(X(j*5),Y(-6),X(j*5+4),Y(3),bone,2);
      p.line(X(-7),Y(-29),X(10),Y(-42),ice,2);
    }
  }
  function knight(p,s,a){
    const {t,impact:h,lite}=s,{m,z,q,dx}=a;
    if(!m){
      const walk=z+.76*max(0,h);
      if(!lite)for(let j=0;j<7;j++)rider(p,379+j*58-walk*433,99+j%2*12,.55,t,false);
      for(let j=0;j<3;j++)rider(p,365+j*99-walk*344,162+j%2*9,.92,t,true);
      if(z>.44)rider(p,440-(walk-.44)*502,193,1.45,t,true);
    }else if(m===1){
      const u=279+dx,v=154;
      for(let j=0;j<4;j++)p.ring(292-31*j,206,round(19*ramp(z,j*.13,j*.13+.19)),4,ice);
      const swing=smooth(z,.63,1);
      const A=-1.22-swing*2.38;
      blade(p,u+cos(A)*93,v+sin(A)*93,A,96,9,ice);
      if(z>.66)arc(p,u,v,69,A+.35,7,ice);
      if(h>0)p.line(79,204,209,206,ice,3);
    }else{
      for(let j=0;j<3;j++){
        const k=smooth(z,.17+j*.23,.53+j*.23);
        if(k<=0)continue;
        const X=225-143*k,Y=60+119*k;
        blade(p,X,Y,2.22-j*.24,j===2?170:83,j===2?11:6,j===2?gold:ice);
        if(k>.63)p.line(X,Y,X+68,Y-98,white,2);
      }
      p.fade(.61,()=>rider(p,278-156*q,153,1.6,t,true));
    }
  }
  function gaol(p,s,a){
    const {z,m,hx,hy}=a,{t,impact:h,lite}=s;
    const x=78+hx,y=168+hy;
    if(m===1){
      for(let j=0;j<3;j++){
        const X=92+j*64,Y=133+sin(j*4)*21;
        loop(p,X,Y,26,47,j*.19,t*3,gold);
        p.oval(X,Y,13,34,'#230e25ad');
        if(j===min(2,floor(z*3)))burst(p,X,Y,(z*3)%1,52,fire,lite);
      }
    }
    for(let j=0;j<6;j++){
      const X=[27,175,17,167,316,346][j],Y=[28,25,208,208,77,179][j];
      const f=smooth(z,j*.043,.35+j*.035)*(1-smooth(h,.02,.41));
      const A=j*PI/3+t*1.2,U=X+(x+cos(A)*20-X)*f,V=Y+(y+sin(A)*22-Y)*f;
      chain(p,X,Y,U,V,lite?10:18,t,j%2?gold:bone,13*(1-f));
      p.gem(U,V,5,ink);p.gem(U,V,3,fire);
      if(m===2){
        if(j===1)p.box(U-12,V-7,24,14,coal);
        else if(j===2)for(let k=0;k<9;k++)p.gem(U+cos(k*.7+t*7)*12,V+sin(k*.7+t*7)*12,5,bone);
        else if(j===3)blade(p,U,V,A,34,5,fire);
        else if(j===5)p.ring(U,V,13,13,gold);
        else arc(p,U,V,14,A,5,bone);
      }
    }
    if(m===2){
      for(const d of [-1,1]){
        p.box(x+d*38-4,42,8,163,ink);p.line(x+d*38,42,x+d*38,205,gold,2);
      }
      const v=42+125*smooth(z,.77,1);
      p.poly(bone,x-33,v-9,x+33,v-9,x+33,v+12,x-33,v+35);
      p.line(x-33,v+35,x+33,v+12,white,3);p.gem(x,v,6,blood);
    }
  }
  function mirror(p,x,y,j,t){
    const col=[bone,blood,lilac][j];
    p.oval(x,y,28,52,ink);p.ring(x,y,27,51,gold);p.ring(x,y,23,47,col);
    p.poly(ink,x-22,y-31,x,y-67,x+22,y-31);
    p.line(x-23,y-31,x,y-67,gold,2);p.line(x,y-67,x+23,y-31,gold,2);
    p.gem(x,y-54,4,col);
    if(j===2)for(const d of [-1,1])p.poly(blood,x,y-11,x+d*20,y-30,x+d*13,y+6);
    p.poly(col,x,y-18,x-16,y+30,x,y+20,x+16,y+30);
    p.oval(x,y-18,9,12,j===2?ink:bone);
    if(j)for(let d=-1;d<=1;d++)p.line(x+d*6,y-25,x+d*9,y-37,gold,2);
    p.line(x-4,y-18,x+5,y-18,j===2?fire:ink,2);
    p.line(x-17,y+4,x+17,y-21,'#fff6e49c',2);
  }
  function queen(p,s,a){
    const {t,lite,impact:h}=s,{z,m,q}=a;
    if(!m){
      petals(p,312+a.dx,116+a.dy,t*3,19,87);
      if(z>.4)p.fade(.85,()=>{
        const X=94+cos(z*12)*47,Y=133+sin(z*12)*32;
        p.poly(ink,X,Y-21,X+6,Y+1,X+37,Y+21,X-21,Y+16);
        p.oval(X,Y-19,7,9,bone);
        p.line(X-7,Y-20,X+6,Y-20,blood,2);
        p.line(X,Y-2,X+16,Y-23,gold,2);arc(p,X+14,Y-16,20,t*5,4,bone);
      });
      for(let j=0;j<6;j++){
        const step=smooth(z,j*.115,.36+j*.115);
        if(!step)continue;
        const A=j*PI/3+t*.26,B=step*PI;
        loop(p,95+cos(A)*29,155+sin(A)*28,38*step,14,A,B,blood,4);
        if(step<1)arc(p,98,155,43,A+B,6,bone);
      }
    }else if(m===1){
      for(let j=0;j<3;j++){
        const x=78+j*68,y=121+sin(t*2+j)*9;
        p.fade(min(.87,ramp(z,j*.09,.29+j*.09)),()=>mirror(p,x,y,j,t));
        if(z>.6)stream(p,x,y,78,170,-33,ramp(z,.6,1),blood,4);
      }
    }else{
      const X=312,Y=84;
      for(let j=-5;j<5;j++){
        const x=X+j*8,y=Y+abs(j)*5;
        p.poly(j%2?blood:coal,X,Y-14,x,y,x+9,Y+abs(j+1)*5);
        p.line(X,Y-14,x,y,bone);
        p.gem(x,y,3,gold);
      }
      p.line(X,Y-14,X,Y+44,bone,2);
      for(let j=0;j<(lite?12:34);j++){
        const u=12+j*71%419,v=52+(j*7%3)*11+115*smooth(z,.62+j%6*.025,.91+j%5*.02);
        if(z>.64&&z<.99)p.line(u,v,u+6,v-33,'#ff456caa',2);
        p.poly(blood,u-4,v,u+4,v,u-8,v+21);p.line(u+4,v,u-8,v+21,'#ffb3b3');
      }
      if(h>=0)petals(p,113,176,t*3,18,89);
    }
  }
  function giant(p,s,a){
    const {z,m,q}=a,{t,impact:h,lite}=s;
    if(m===0){
      const X=220-123*smooth(z,.27,.93),Y=74+99*smooth(z,.63,1);
      p.poly(ink,258,81,271,118,X+16,Y+22,X-16,Y-22);
      p.poly(coal,252,85,262,112,X+9,Y+19,X-13,Y-19);
      for(let j=0;j<6;j++){
        const f=j*.121,u=248+(X-248)*f,v=101+(Y-101)*f;
        p.poly(ink,u+12,v-25,u+18,v+15,u-6,v+24,u-15,v-17);
        p.poly('#824053',u+10,v-21,u+14,v+13,u-3,v+20,u-10,v-16);
        p.line(u-10,v-16,u+10,v-21,fire,3);p.line(u-4,v-16,u+2,v+8,ink,4);
        p.gem(u+7,v+7,5,coal);p.gem(u+7,v+7,3,gold);
        if(!lite)p.line(u-6,v-18,u+1,v-40-j%2*12,fire,2);
      }
      p.oval(X,Y-8,41,33,ink);
      p.oval(X,Y-9,37,29,'#87334b');
      for(let j=-2;j<=2;j++){
        const u=X+j*15,v=Y+abs(j)*4;
        p.box(u-8,v-29,17,51,ink);p.box(u-6,v-25,12,39,coal);
        p.poly('#984953',u-5,v-23,u+4,v-26,u+5,v-8,u-4,v-3);
        p.gem(u,v-9,4,gold);p.line(u-6,v+2,u+6,v-2,fire,2);
        p.poly(bone,u-6,v+14,u+5,v+15,u+3,v+24);
        p.line(u-5,v-21,u+4,v-17,fire,3);p.line(u-6,v+13,u+5,v+13,gold,2);
      }
      if(h>=0)p.ring(X,198,round(31+154*h),13,gold);
    }else if(m===1){
      const f=smooth(z,.04,.63)*(1-smooth(z,.72,1));
      for(let j=0;j<18;j++){
        const x=21+(j*53)%397,y=204-(41+j*31%122)*f;
        p.poly(ink,x-9,y,x+6,y-8,x+12,y+5,x,y+10);
        p.line(x-7,y,x+6,y-8,fire,2);
        if(!lite)p.line(x,y+10,x,y+29*f,'#ffa36194');
      }
      loop(p,211,166,173,41*f,.05,t*3,gold);
      if(h>=0)burst(p,78,190,h/.52,103,fire,lite);
    }else{
      const f=smooth(z,.34,1),X=304-226*f,Y=122-57*sin(PI*z)+47*f;
      const r=round(18+27*smooth(z,.03,.54));
      if(!lite&&h<.04)p.glow(X,Y,48,fire,.63);
      for(let j=0;j<17;j++){
        const A=j*2.4+t*2;
        p.poly(j%2?fire:blood,X+cos(A)*r,Y+sin(A)*r,X+cos(A+.52)*r,Y+sin(A+.52)*r,X+cos(A+.62)*r*1.43,Y+sin(A+.62)*r*1.43);
      }
      magma(p,X,Y,r,t*1.6);
      loop(p,X,Y,r*1.42,10,-.46,t*3,white);
    }
  }
  function paint(p,s,a){
    const {i,impact:h}=s;
    if(!a.active||h>.52)return;
    p.fade(1-ramp(h,.05,.52),()=>{
      if(i===5)SilentFallOfKings.attack(p,s,a);
      else [hound,knight,gaol,queen,giant][i](p,s,a);
    });
  }
  return {paint,rider,mirror};
})();
