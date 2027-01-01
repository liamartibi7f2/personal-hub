/* Repertoire of the first three chapters at Asterion's scale. Everything is
   sampled from the original hit clock, including the outward and return legs. */
const SilentRepertoire=(()=>{
  'use strict';
  const {sin,cos,PI,max,min,round}=Math;
  const ink='#0b0b20',jade='#5cffe2',cyan='#85dfff',silver='#e6fbff',sun='#ffba47',
    gold='#ffe596',red='#ff5266',blue='#4085cc',violet='#ac99ff',white='#fff9e8';
  const clamp=x=>min(1,max(0,x)),ease=SilentLiving.ease;
  function arc(p,x,y,r,h,a,span,col,weight){
    let u=x+r*cos(a),v=y+h*sin(a);
    for(let j=1;j<=22;j++){
      const q=j/22,w=a+span*q,l=x+r*cos(w),m=y+h*sin(w);
      const n=1+round(sin(q*PI)*weight);
      p.line(u,v,l,m,col,n);
      if(n>2)p.line(u,v,l,m,white);
      u=l;v=m;
    }
  }
  function mirror(p,s,k,g){
    const {line,gem,star,poly,ring,oval}=p;
    const {x,y,i,t,home,floor,lite}=s;
    const u=home+70,v=floor-70;
    const f=ease(k*2),z=ease((k-.5)*2);
    const a=x+(u-x)*f+(x-u)*z,b=y+(v-y)*f+(y-v)*z;
    // Three pieces of angled glass. The surface opens before the projectile arrives.
    for(let j=-1;j<=1;j++){
      const m=u-j*10+g*j*105,n=v+j*32+g*g*97;
      const w=12*ease(k*3)*(1-g);
      poly('#4295b6b9',m-w,n-16,m+w,n-25,m+w,n+8,m-w,n+21);
      line(m-w,n-16,m+w,n-25,white,2);line(m+w,n-25,m+w,n+8,cyan);
      line(m-w,n+21,m+w,n-9,jade);gem(m,n,4,white);
    }
    if(k>.36&&k<.77)star(u,v,13,white);
    const col=z?cyan:red;
    if(i===0){
      for(let j=-2;j<=2;j++){
        const X=x+j*32,Y=60+sin(t*3+j)*8;
        line(X,Y,a-j*20,b+j*5,col,2);
        if(z)line(a-j*20,b+j*5,x-j*37,73,jade);
      }
      if(g)for(let j=0;j<4;j++)ring(x,74+j*5,62-j*6,12,red);
    }else if(i===1){
      for(let j=0;j<5;j++){
        const w=a+(z?-1:1)*j*12;
        ring(w,b,8+j*2,23+j*8,j%2?gold:col);
      }
      if(z)for(let j=0;j<16;j++)line(a-6*j,108+j*7,a-6*j+12,105+j*7,silver);
    }else if(i===2){
      for(let j=-1;j<=1;j++){
        const endX=x-97+(j+1)*27,endY=112+18*s.phase;
        const X=endX+(u-endX)*(f-z),Y=endY+(v-endY)*(f-z)-sin((f-z)*PI)*(62+j*21)+j*6;
        line(X,Y,X+(z?-1:1)*35,Y+sin(k*6.28)*12,col,5);
        oval(X,Y,7,7,ink);ring(X,Y,7,7,gold);star(X,Y,3,white);
        if(g)star(endX,endY,round(17*(1-g)),sun);
      }
    }else if(i===3){
      line(x,y,a,b,gold,5);line(x,y,a,b,white);
      if(z)for(let j=0;j<6;j++){
        const w=j*PI/3+t*.37,l=x+112*cos(w),h=134+sin(w)*68;
        line(u,v,u+(l-u)*z,v+(h-v)*z,j%2?jade:violet,2);
        if(z>.9)star(l,h,6,white);
      }
    }else if(i===4){
      for(let j=0;j<(lite?4:10);j++){
        const X=a+cos(j*2.4+t*7)*39,Y=b+sin(j*2.4+t*7)*43;
        poly(white,X-7,Y-9,X+6,Y-7,X+9,Y+12,X-5,Y+7);
        for(let h=-1;h<=1;h++)line(X-3,Y+h*4,X+4,Y+h*4,ink);
        if(z)line(X,Y,a,b,violet);
      }
    }else{
      const X=382,Y=146;
      line(X,Y,X+(u-X)*f,Y+(v-Y)*f,red,8);
      line(X,Y,X+(u-X)*f,Y+(v-Y)*f,white,3);
      if(z)for(let j=-1;j<=1;j++){
        const l=u+(x-u)*z,h=v+(y-v+j*10)*z;
        line(u,v,l,h,j?cyan:white,j?2:4);star(l,h,8,white);
      }
    }
  }
  function draw(p,s){
    const {x,y,e,t,dt,impact,home,floor,lite}=s;
    const {line,star,box,gem,oval,ring,poly}=p;
    const k=clamp(dt/e.contact),g=clamp(impact/.48),q=ease((k-.19)/.81);
    if(g>=1)return;
    const a=home+32,h=floor-48,u=a+(x-a)*q,v=h+(y-h)*q;
    const col=[violet,jade,silver,sun,cyan,blue,jade,gold,sun][e.skill];
    p.fade(clamp((1-g)*2.7),()=>{
      if(e.skill===0){
        // Ink bead, then capillary streaks in the struck material.
        const z=v-32*sin(q*PI);
        for(let j=0;j<12;j++){
          const X=u-j*4,Y=z+sin(t*13+j*.65)*j*.6;
          oval(X,Y,5-j*.3,4-j*.25,j%4?ink:violet);
        }
        oval(u,z,9,8,ink);star(u-2,z-3,3,silver);
        if(g)for(let j=0;j<16;j++){
          const r=(9+j*3)*ease(g*2.6),m=x+cos(j*19)*r,n=y+sin(j*19)*r;
          line(x,y,m,n,ink,3);line(m,n,m,n+g*g*(6+j),ink,2);
          box(m,n,2,2,violet);
        }
      }else if(e.skill===1){
        const n=round(8+16*ease(3*k)+g*19);
        for(let j=0;j<2;j++)arc(p,u,v,n+j*6,n+j*6,t*3+j*PI,PI*1.84,j?gold:jade,1);
        for(let j=0;j<5;j++){
          const w=t*2+j*PI*.4;
          line(u+cos(w)*n,v+sin(w)*n,u+cos(w+2.51)*n,v+sin(w+2.51)*n,white);
          gem(u+cos(w)*n,v+sin(w)*n,3,sun);
        }
        if(k<1)line(a,h,u,v,jade);
        if(g)for(let j=-1;j<=1;j++)line(x-18,y+j*13,x+19,y+j*13-9,ink,4);
      }else if(e.skill===2){
        const cut=ease((k-.43)/.36),r=121*cut;
        if(r)line(x-115,y+46,x-115+2*r,y+46-.81*r,silver,1);
        if(g){
          const h=round(10*sin(g*PI));
          poly(ink,x-141,y+56,x-13,y-h,x+129,y-51,x+18,y+h);
          line(x-110,y+44,x+98,y-39,white,2);
          for(let j=-6;j<=6;j++)line(x+j*16,y-j*6,x+j*16+21*g,y-j*6+(j%2?1:-1)*45*g,silver);
        }
      }else if(e.skill===3){
        const dx=x-a,dy=y-h,len=Math.hypot(dx,dy),C=dx/len,S=dy/len;
        const w=96*ease(k*4);
        line(u-w*C,v-w*S,u,v,ink,6);line(u-w*C,v-w*S,u,v,sun,3);
        poly(gold,u+5,v,u-33,v-3,u-48,v+10,u-27,v+16);
        line(u-45,v-45*S,u,v,white,2);
        for(let j=0;j<3;j++)ring(u-C*(27+j*19),v-S*(27+j*19),5+j*3,14+j*8,j===1?white:sun);
        if(g)for(let j=-3;j<=3;j++)line(x,y,x+105*ease(g*2),y+j*20*g-22,gold,2);
      }else if(e.skill===4)mirror(p,s,k,g);
      else if(e.skill===5){
        for(let j=0;j<3;j++)arc(p,u-j*13,v,42+j*12,79+j*4,-1.32,2.71,j===0?white:cyan,j?1:6);
        for(let j=0;j<11;j++){
          const m=u-j*17,n=v+sin(j*7)*58;
          line(m,n,m-47,n+11,j%2?silver:cyan);
        }
        if(g)for(let j=0;j<10;j++){
          const m=x+(j-4)*34;
          poly(ink,m,floor,m-15,floor-19-g*26,m+11,floor-8);line(m-15,floor-19-g*26,m+9,floor-8,silver);
        }
      }else if(e.skill===6){
        const w=63*ease(k*3)+23*g;
        for(let j=0;j<3;j++)arc(p,home+15,floor-6,w+j*10,w+j*7,3.16,3.07,j?cyan:jade,j?1:4);
        for(let j=0;j<21;j++){
          const z=clamp(q-j*.018),m=a+(x-a)*z,n=h+(y-h)*z-sin(z*PI)*59+sin(t*12+j*.6)*10;
          oval(m,n,4-j*.12,6-j*.18,j%3?cyan:white);
        }
        ring(home+15,floor,w+19,8,jade);if(g)arc(p,x,y,49,49,g*7,5.7,cyan,6);
      }else if(e.skill===7){
        let X=a,Y=h;
        for(let j=1;j<=8;j++){
          const z=ease(k*8-j+1),m=a+(x-a)*j/8,n=h+(y-h)*j/8+sin(j*PI/2)*45;
          if(!z)break;
          line(X,Y,X+(m-X)*z,Y+(n-Y)*z,cyan,2);
          ring(m,n,round(z*9),round(z*9),gold);star(m,n,round(7*z),white);
          if(k>.75)line(m,n,m+(x-m)*ease((k-.75)*4),n+(y-n)*ease((k-.75)*4),gold);
          X=m;Y=n;
        }
      }else if(e.skill===8){
        const z=ease((k-.09)/.59),l=ease((k-.41)/.59);
        arc(p,x-29,y,113,73,2.25,3.9*z,cyan,6);
        arc(p,x+27,y,113,73,-.99,4.3*l,sun,6);
        if(l)for(const d of [-1,1]){
          line(x-78,y+d*64,x-78+156*l,y+d*(64-128*l),ink,6);
          line(x-78,y+d*64,x-78+156*l,y+d*(64-128*l),d>0?gold:silver,3);
        }
        if(g){
          const r=round(36*(1-g));oval(x,y,r+2,r+2,ink);ring(x,y,r+3,r+3,gold);
          for(let j=0;j<12;j++){
            const m=x+cos(j*2.4)*(r+g*83),n=y+sin(j*2.4)*(r+g*83)+g*24;
            poly(j%2?white:gold,m-4,n-8,m+4,n-5,m+3,n+7,m-3,n+5);
          }
        }
      }
      // No pre-answer glyphs. These are the submitted letters, never the next prompt.
      const letters=e.letters||[];
      if(impact<.05)for(let j=0;j<min(18,letters.length);j++){
        const z=clamp(k*1.22-j*.033);
        if(z>0&&z<1)p.text(letters[j],a+(x-a)*z,h+(y-h)*z-sin(z*PI)*(39+j%3*8),col,13);
      }
    });
  }
  return {draw};
})();
