/* Vô Thượng Thần Khải. The left gauntlet is the future he sacrificed. */
const SilentObservedArmor=(()=>{
  'use strict';
  const {sin,cos,PI,abs,max,min}=Math;
  const black='#090818',iron='#17142a',steel='#392f50',edge='#877b98',gold='#ffd582',
    amber='#b77a39',white='#fff3d6',red='#d92848',fire='#ff516c',wine='#701538';
  function blade(p,x,y,a,len,dark=false){
    const h=cos(a),k=sin(a),pt=(u,v=0)=>[x+u*h-v*k,y+u*k+v*h];
    p.line(...pt(-21),...pt(15),black,5);
    for(let i=-17;i<10;i+=4)p.line(...pt(i,-2),...pt(i+2,2),amber);
    p.gem(...pt(-21),4,gold);p.gem(...pt(-21),2,red);
    for(const d of [-1,1]){
      p.poly(black,...pt(9,0),...pt(20,d*10),...pt(len-19,d*5),...pt(len),...pt(20,0));
      p.poly(dark?black:d<0?steel:amber,...pt(14),...pt(21,d*8),...pt(len-18,d*4),...pt(len));
      p.line(...pt(20,d*9),...pt(len-18,d*5),dark?white:gold,2);
      p.line(...pt(len-18,d*5),...pt(len),white);
      p.poly(black,...pt(3),...pt(10,18*d),...pt(31,24*d),...pt(17,12*d),...pt(15));
      p.poly(gold,...pt(6),...pt(11,16*d),...pt(29,23*d),...pt(14,10*d));
      p.line(...pt(13,13*d),...pt(21,17*d),amber,2);
    }
    p.line(...pt(14),...pt(len-8),dark?white:red,2);
    for(let j=23;j<len-18;j+=10)p.gem(...pt(j),2,white);
    p.gem(...pt(12),10,black);p.gem(...pt(12),7,gold);p.gem(...pt(12),5,red);p.star(...pt(12),3,white);
  }
  function halo(p,x,y,t,hp){
    if(hp<=.02)return;
    const r=58+sin(t*2)*2;
    for(let j=0;j<12;j++){
      const a=j*PI/6+t*.24,b=a+.39,u=cos(a),v=sin(a),m=cos(b),n=sin(b);
      const k=r+(hp<=.06?sin(t*3+j)*8:0);
      p.poly(j%2?iron:steel,x+u*(k-3),y+v*(k-3),x+u*(k+5),y+v*(k+5),x+m*k,y+n*k,x+m*(k-3),y+n*(k-3));
      p.line(x+u*(k+5),y+v*(k+5),x+m*k,y+n*k,amber,2);
      p.line(x+u*k,y+v*k,x+u*(k+11),y+v*(k+11),black,3);
      p.gem(x+u*(k+7),y+v*(k+7),3,red);p.dot(x+u*(k+7),y+v*(k+7),white);
    }
  }
  function helm(p,x,y,hp,t){
    const {poly,line,gem}=p;
    poly(black,x-15,y-10,x-4,y-18,x+13,y-15,x+18,y-3,x+10,y+13,x-9,y+21,x-15,y+9);
    for(let j=0;j<5;j++){
      const a=x-14+7*j,b=y-19-(j===0||j===4?13:j===2?18:6);
      if(hp<=.08&&j<2)continue;
      poly(amber,a-3,y-5,a+j*2-4,b,a+5,y-8);
      line(a-3,y-6,a+j*2-4,b,gold,2);
      gem(a+j*2-4,b-2,1,fire);
    }
    poly(steel,x-15,y-10,x+2,y-14,x+14,y-10,x+7,y+1,x-6,y+4);
    poly(gold,x-17,y-12,x-6,y-6,x+15,y-14,x-7,y-1);
    gem(x-6,y-9,4,black);gem(x-6,y-9,2,fire);
    poly(hp<=.08?'#a56664':edge,x-14,y+4,x-5,y+8,x+10,y+2,x-9,y+18);
    poly(iron,x-6,y+8,x+16,y-4,x+8,y+12,x-8,y+20);
    for(let j=0;j<3;j++)line(x-4+j*4,y+10-j*2,x-6+j*4,y+15-j*2,amber);
    line(x-15,y+1,x+5,y-1,red,3);line(x-14,y+1,x+1,y,fire);
    p.star(x-10+sin(t*2)*2,y+1,3,white);
    if(hp<=.08){line(x-4,y-16,x-9,y-5,black,2);line(x-9,y-4,x-5,y,fire);line(x-10,y+6,x-12,y+14,red)}
  }
  function beast(p,x,y,t,broken){
    p.poly(black,x-22,y+7,x-15,y-13,x+4,y-18,x+23,y-8,x+14,y+10,x-13,y+19);
    for(let j=2;j>=0;j--){
      const a=x+j*7,b=y-j*3;
      p.poly(j===2?steel:amber,a-15,b-4,a+4,b-11,a+17,b-23+j*5,a+10,b,a-12,b+10);
      p.line(a-14,b-4,a+5,b-11,gold,2);
      p.line(a+5,b-11,a+17,b-23+j*5,white);
    }
    p.poly(iron,x-22,y+8,x-16,y-4,x+10,y-10,x+8,y+8,x-11,y+12);
    for(let j=0;j<3;j++)p.poly(gold,x-19+j*6,y+7,x-18+j*6,y+18-j*2,x-14+j*6,y+7);
    SilentObserved.eye(p,x-6,y,8,t);
    if(broken){p.line(x+7,y-15,x-2,y+2,fire,2);p.line(x-2,y+2,x+5,y+9,fire);p.gem(x+6,y+10,2,white)}
  }
  function draw(p,c,o){
    const {t,hit=0,attack=0,hp=.15,build=1,reach=0,step=0,drop=0,guard=0}=o;
    const A=SilentObservedAnatomy,{line,poly,gem}=p;
    const wind=attack+step*.35,lean=hit*13-attack*17;
    const y=-91+sin(t*3)*1.6+attack*12+hit*7,x=lean;
    const slide=i=>max(0,1-build*6+i)**2;
    if(build>.47)halo(p,x+9,y+4-slide(3)*9,t,hp);
    for(let j=0;j<7;j++){
      const v=y+j*4,w=sin(t*4-j*.54),len=(hp<=.1?53:91)+j*3+wind*15;
      const m=x+len*.51,n=v+17+w*7,u=x+len+cos(j*6.9)*8,z=v+21+j*6+w*10-wind*25;
      poly(j%2?wine:'#470e2c',x,v,m,n-8,u,z,u-22,z-5,m,n+16,x+6,v+49);
      line(x,v,m,n-7,red,2);line(m,n-7,u,z,j%2?red:fire);
      if(!j)line(m,n-8,u,z,gold);
    }
    const stride=step*10;
    A.leg(p,7,-47,21+stride,-26,27+stride,0,10,1);
    A.leg(p,-6,-47,-25-stride,-30,-24-stride,0,11);
    for(const d of [-1,1])for(let j=0;j<3;j++){
      const u=d*(17+j*6),v=-52+j*4,a=u+d*(19+step*9),b=-22+j*4;
      poly(j%2?iron:steel,0,v,u,v-8,a,b,u,b-6);
      line(u,v-8,a,b,amber,2);line(a,b,u,b-6,gold);
    }
    poly(black,x-23,y,x+24,y-3,15,-44,0,-29,-19,-44);
    for(let j=0;j<5;j++)for(const d of [-1,1]){
      const a=x*(1-j*.17),v=y+5+j*8,u=a+d*(23-j*2);
      poly(j%2?iron:steel,a,v+5,u,v-9,u,v+2,a,v+14);
      line(u,v-7,a,v+9,j%2?amber:edge);line(u,v-6,u,v+1,gold);
    }
    for(let j=0;j<12;j++){
      const a=j*PI/6,r=hp<=.06?17:12;
      line(x,y+13,x+cos(a)*r,y+13+sin(a)*r,hp<=.06?fire:red);
    }
    gem(x,y+13,10,black);gem(x,y+13,8,hp<=.06?fire:amber);gem(x,y+13,6,red);
    p.star(x,y+13,3+sin(t*6),white);
    if(hp<=.06)p.glow(x,y+13,21,fire,.42);
    gem(0,-44,6,gold);gem(0,-44,4,black);
    A.hair(p,x-3,y-16,1,t,wind);
    if(build>.1){
      const u=x+24+slide(1)*32,v=y+6;
      for(let j=0;j<4;j++){
        const w=u+15+j*7,h=v-36+j*10+sin(t*3+j)*4;
        poly(black,u-5,v+j*4,w+11,h,w,h+27,u+1,v+19+j*2);
        line(u-5,v+j*4,w+11,h,gold,2);line(w+7,h+8,u+5,v+13,edge);
      }
    }
    if(build<.46){
      p.oval(x-6,y-21,14,17,black);
      p.poly(white,x-21,y-21,x-15,y-40,x+7,y-37,x+15,y-17,x+4,y-23,x-12,y-15,x-11,y-25);
      p.line(x-17,y-19,x-9,y-20,fire,2);
    }
    helm(p,x-2,y-22-min(1,slide(2))*44,hp,t);
    const u=x-36-attack*24,v=y+37-attack*26-drop*26;
    A.arm(p,x-18,y+3,x-27,y+28,u,v,10);
    beast(p,x-23-slide(1)*27,y+9,t,hp<=.12);
    if(build>.58){
      const q=slide(4),a=x+43-reach*99+q*54,b=y+34+sin(t*4)*4-reach*32-q*41;
      for(let j=0;j<6;j++){
        const f=j/6,m=x+26+(a-x-26)*f+sin(t*4+j)*3,n=y+12+(b-y-12)*f+sin(f*PI)*10;
        gem(m,n,6-j%3,black);gem(m,n,4-j%3,j%2?red:amber);
      }
      A.hand(p,a,b,10+reach*8,1,t,guard,true,hp<=.04);
    }
    if(build>.83)blade(p,u-slide(5)*120,v,o.angle??2.73+sin(t*2)*.03,o.length??107,o.void);
    A.hand(p,u,v,7,-1,t,1);
    if(hit)p.glow(x,y+8,46,white,hit*.54);
  }
  return {draw,blade,halo};
})();