/* The sovereign, the three clocks, the scales and the unmasked swordsman.
   Joint coordinates are relative to the feet. The pupil tracks the player. */
const SilentObserved=(()=>{
  'use strict';
  const {sin,cos,PI,abs,max,round}=Math;
  const ink='#0b081b',shadow='#221534',fold='#43204a',wine='#861e48',blood='#fa375b',
    dark='#734132',bronze='#c17946',gold='#ffcf70',pale='#fff1bb',white='#fff9ef',hair='#baacc6';
  function eye(p,x,y,r,t,col=blood,open=1){
    const {poly,oval,line}=p,h=max(1,r*.51*open);
    poly(ink,x-r-4,y-2,x-r*.25,y-h-4,x+r*.29,y-h-4,x+r+5,y-5,x+r*.35,y+h+2,x-r*.32,y+h+2);
    poly(pale,x-r,y,x-r*.23,y-h,x+r*.18,y-h,x+r,y-1,x+r*.27,y+h,x-r*.3,y+h);
    const u=x-r*.16+sin(t*1.3)*r*.1;
    oval(u,y,h,h,col);oval(u,y,h*.32,h,ink);
    line(x-r-2,y-1,x-r*.3,y-h-3,gold);line(x+r*.28,y-h-3,x+r+3,y-5,gold);
    p.dot(u+1,y-h*.5,white);
  }
  function dial(p,x,y,r,t,col=gold,n=24){
    p.ring(x,y,r,r,col);p.ring(x,y,r-4,r-4,bronze);
    for(let j=0;j<n;j++){
      const a=t+j*2*PI/n,u=cos(a),v=sin(a),q=j%3?3:9;
      p.line(x+u*(r-q-4),y+v*(r-q-4),x+u*(r-4),y+v*(r-4),col);
      if(j%3===0)p.gem(x+u*r,y+v*r,3,col);
    }
  }
  function sword(p,x,y,a,l,col=white,w=4){
    const u=cos(a),v=sin(a),pt=(d,s)=>[x+d*u-v*s,y+d*v+u*s];
    p.line(...pt(-15,0),...pt(10,0),ink,4);
    p.poly(ink,...pt(4,-w-2),...pt(l*.78,-w-1),...pt(l+4,0),...pt(l*.78,w+1),...pt(5,w+2));
    p.poly(col,...pt(5,-w),...pt(l*.8,-w),...pt(l,0),...pt(9,w));
    p.poly(bronze,...pt(9,0),...pt(l,0),...pt(l*.79,w),...pt(8,w));
    p.poly(gold,...pt(11,-w*3),...pt(8,0),...pt(11,w*3),...pt(3,0));
    p.gem(...pt(7,0),4,blood);p.gem(...pt(-14,0),2,gold);
  }
  function crown(p,x,y,t){
    for(let i=-5;i<=6;i++){
      const d=i-.5,h=41-abs(d)*4+3*sin(i+t*2),u=x+d*5,v=y+abs(d)*.7;
      p.poly(d<0?bronze:dark,u-4,v,u+d*2,v-h,u+4,v);
      p.line(u-3,v,u+d*2,v-h,d<0?pale:gold);
      if(i%2===0)p.gem(u+d*2,v-h-4,2,gold);
    }
    p.poly(gold,x-30,y-8,x,y-3,x+30,y-8,x+19,y+5,x,y+10,x-21,y+4);
    p.gem(x,y,6,wine);
  }
  function mortal(p,t,cast,attack,hit,smile,bare){
    const {poly,line}=p,lean=hit*9-attack*13,u=lean,v=-79+sin(3*t)+cast*6;
    for(let i=0;i<8;i++){
      const w=sin(t*4+i)*5;
      poly(i%2?'#653348':ink,u+6,v+18,u+32+i*4+w,v+17+i*6+w,u+21,v+23+i*5,u+4,v+36);
    }
    for(const d of [-1,1]){
      const x=d*(15+attack*9);
      line(0,-37,x,-5,ink,8);line(0,-36,x,-8,shadow,5);
      line(x-6,-2,x+6,-2,ink,4);
    }
    poly(ink,u-11,v+13,u+13,v+10,17,-38,27,-9,9,-16,1,-30,-16,-18,-10,-46);
    poly('#502443',u-8,v+14,u+7,v+11,12,-37,-7,-40);
    line(u-7,v+16,8,-43,bronze,2);
    line(-10,-39,12,-42,wine,3);
    for(let j=0;j<11;j++){
      const x=u+j*2-11;
      poly(j%3?hair:white,x,v-10,x+12+sin(t*3+j)*4,v+20+j%4*5,x+4,v-3);
    }
    poly('#dd9c83',u-10,v-4,u+4,v-7,u+6,v+6,u-5,v+12,u-11,v+7);
    poly(white,u-16,v,u-7,v-13,u+7,v-12,u+14,v+2,u+1,v-5,u-4,v+5,u-5,v-4);
    line(u-10,v+2,u-6,v+2,ink,2);line(u-9,v+8,u-6,v+(smile?7:8),wine);
    const x=u-18-attack*18,y=-39-cast*21-attack*12;
    line(u-9,v+17,x,y,ink,7);line(u-9,v+17,x,y,bronze,3);
    if(!smile&&!bare)sword(p,x,y,2.77+cast*1.24-attack*.23,72,white,3);
  }
  function draw(p,c,X,Y,o){
    const {t,phase:f,hit=0,cast=0,attack=0,scale=1}=o;
    c.save();c.translate(round(X),round(Y));c.scale(scale,scale);
    if(f===5&&!o.smile&&!o.bare){SilentObservedArmor.draw(p,c,o);c.restore();return}
    if(f===5){mortal(p,t,cast,attack,hit,o.smile,o.bare);c.restore();return}
    if(f===4){SilentTrueForm.draw(p,c,o);c.restore();return}
    const A=SilentObservedAnatomy,tilt=Math.max(-17,Math.min(17,(o.gap||0)*.44));
    const {box,line,oval,poly,gem}=p,seat=f===1,law=f===3;
    const y=(seat?-151:law?-189:-175)+sin(t*2)*2+hit*5,x=hit*8-attack*8;
    if(seat){
      for(let i=-6;i<=6;i++){
        const a=abs(i),h=210-a*10+17*(i%2===0),u=i*13;
        poly(ink,u-10,-17,u-6,-h,u,-h-18,u+7,-h,u+12,-17);
        line(u-6,-h,u-6,-50,bronze,2);line(u-6,-h,u,-h-18,gold);
        gem(u,-h+5,3,wine);
      }
      box(-86,-44,172,45,ink);box(-86,-46,172,6,bronze);
    }
    dial(p,x,y,law?82:55,t*.12,gold,36);
    if(f===2)for(let j=0;j<3;j++){
      const a=t*.2+j*2.094,u=cos(a)*109,v=y+32+sin(a)*69;
      oval(u,v,34,34,shadow);dial(p,u,v,32,-a,pale);
      line(u,v,u+cos(t*3+j)*21,v+sin(t*3+j)*21,blood,2);
      line(u,v,u+cos(a)*13,v+sin(a)*13,white);
    }
    for(const d of [-1,1]){
      if(!seat)for(let j=0;j<(law?2:3);j++){
        const u=d*(100+j*13+cast*8),v=y-25+j*56+(law&&!j?d*tilt:sin(2*t+j+d)*8)-attack*17;
        const m=d*(64+j*13),n=y+45+j*27;
        A.arm(p,d*21,y+41,m,n,u,v,10);
        A.hand(p,u,v,12,d,t,law&&j?1:cast*.67,true);
        if(!law)line(u,v-20,cos(t*.2+j*2.094)*109,y+32+sin(t*.2+j*2.094)*69,'#b5eaff96');
        else p.ring(m,n,17,14,gold);
        if(law){
          if(j===1)sword(p,u,v,d>0?1.32:1.82,80,pale,7);
          else{
            if(d<0)line(-100,v,100,v+tilt*2,gold,3);
            for(const h of [-1,1])line(u,v,u+27*h,v+51,bronze);
            poly(gold,u-30,v+51,u+30,v+51,u+13,v+60,u-14,v+60);
            gem(u,v+44,7,d<0?'#68f8dc':blood);
          }
        }
      }
      for(let j=0;j<7;j++){
        const u=d*(50+j*8+sin(t*3+j)*5),v=-j*j*1.67-4;
        poly(j%2?fold:shadow,d*18,y+20,d*55,y+32,u+9*d,v-8,u,v,d*13,-20);
        line(d*51,y+36,u,v-3,j%3?wine:bronze);
      }
    }
    poly(ink,x-28,y+14,x+26,y+12,55,-37,87,0,-81,0,-54,-43);
    if(seat){
      A.leg(p,15,-67,27,-42,22,-3,14,1);
      A.leg(p,-17,-68,10,-47,-27,-18,15);
    }else for(const d of [-1,1])A.leg(p,d*10,-73,d*14,-36,d*17,-2,12,d);
    for(const d of [-1,1]){
      const u=x+d*27;
      poly(shadow,u,y+23,d*42,-50,d*61,-5,d*36,-10,d*9,-50);
      poly(wine,u,y+24,d*39,-60,d*45,-2,d*32,-9,d*16,-70);
      line(u,y+26,d*32,-8,gold,2);line(d*32,-8,d*52,-3,bronze,2);
      for(let j=0;j<9;j++){
        const v=y-11+j*4;
        poly(j%3?hair:white,x+d*14,v,x+d*(29+j*2+sin(t*3+j)*4),v+57-j*2,x+d*5,v+15);
      }
      A.hair(p,x,y+14,d,t,cast*.6);
      const h=seat?57:79,u2=law?d*(53-cast*36):seat&&d>0?21+hit*12:d*h-attack*20,
        v2=law?y+109-cast*16:seat&&d>0?y+29+sin(t*3)*2:y+90-(d<0?cast*55+12:0);
      A.arm(p,d*38,y+40,d*52,y+(seat&&d>0?68:76),u2,v2,13);
      for(let j=0;j<4;j++){
        const a=d*(18+j*9),b=y+17+j*4;
        poly(j%2?bronze:gold,a,b,a+d*24,b-9,a+d*13,b+15,a,b+19);
        line(a,b,a+d*23,b-9,pale);
        line(a+d*3,b+3,a+d*17,b-3,dark);
        poly(shadow,a+d*4,b+6,a+d*16,b+1,a+d*10,b+11);
        gem(a+d*9,b+6,2,j%2?gold:blood);
      }
      if(seat){
        box(d*62-17,-59,34,59,ink);box(d*62-15,-60,30,5,gold);
        for(let j=-1;j<=1;j++)line(d*62+j*9,-51,d*62+j*9,-7,bronze,3);
      }
      A.hand(p,u2,v2,10,d,t,seat&&d>0?.72:attack,law);
      if(d<0&&seat){
        const v=v2-23+3*sin(t*3);
        p.glow(u2,v,27,blood,.5);oval(u2,v,13,13,'#37184d');oval(u2-3,v-3,9,9,wine);
        p.ring(u2,v,20,4,gold);p.star(u2-6,v-6,3,pale);
      }
    }
    for(let j=0;j<4;j++){
      const v=y+33+j*8;
      for(const d of [-1,1])line(d*28,v,0,v+24,j%2?bronze:gold,2);
    }
    if(law){
      poly(ink,0,y+26,23,y+62,0,y+112,-25,y+62);
      eye(p,0,y+63,22,t,'#bc64fd');
      for(let j=-1;j<=1;j++)eye(p,j*13,y+84-abs(j)*7,6,t);
    }else gem(0,y+57,11,blood);
    poly(law?ink:gold,x-20,y-17,x+20,y-17,x+15,y+13,x,y+27,x-16,y+11);
    if(law){
      poly(gold,x-20,y-17,x,y-14,x-5,y+6,x+1,y+11,x-7,y+21,x-16,y+11);
      for(let j=0;j<9;j++)p.dot(x+2+j*7%11,y-9+j*5%23,j%2?white:blood);
    }
    if(!law)poly(bronze,x,y-14,x+19,y-17,x+13,y+12,x,y+26);
    crown(p,x,y-15,t);eye(p,x,y+2,16,t,blood,1-.92*max(0,cos(t*2)-.985)/.015);
    if(!seat)for(const d of [-1,1]){
      line(x+d*13,y+4,x+d*8,y+13,ink,2);line(x+d*8,y+13,x+d*12,y+29,gold);
    }
    if(hit)p.glow(x,y+32,75,white,hit*.65);
    c.restore();
  }
  return {draw,eye,dial,sword,crown};
})();
