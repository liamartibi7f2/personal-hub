const SilentWarEffects=(()=>{
  'use strict';
  const {sin,cos,round,min,max,PI,abs}=Math;
  const gold='#ffd278',ice='#7bfff4',white='#fff3d8',red='#ff4659',ink='#0b091b';
  function air(p,t,i,lite){
    for(let j=0;j<(lite?12:43);j++){
      const x=(j*193+t*(7+j%4))%576,y=(j*71+t*(17+j%9))%269;
      if(i===1)p.line(x,y,x-5,y+13,'#ceeff889');
      else p.box(x,y,1+j%2,2,i>2?ice:j%2?gold:red);
    }
    if(i===2||i===5)for(let j=0;j<4;j++){
      const u=(t*57+193*j)%741,v=20+u*.34;
      p.line(u,v,u-51,v-16,'#fb6c4879',3);p.star(u,v,3,gold);
    }
  }
  function transition(p,s,k){
    const {e,x,y,t,i,lite}=s;
    const {line,ring,text,gem,poly,box,star}=p;
    const f=sin(k*PI),center=round(x),a=round(y);
    if(!lite)p.glow(center,a,130,i===4?ice:gold,.55*f);
    for(let j=0;j<(lite?9:31);j++){
      const angle=j*2.4+t*.56,r=(80+61*sin(j*5))*f,u=x+r*cos(angle),v=y+r*.73*sin(angle);
      if(i===0&&j<9)line(u,28,u,v,white);
      else if(i===1&&j<5)ring(center,a,round(f*(80+j*36)),round(f*(42+j*21)),gold);
      else if(i===2)poly(j%2?'#552441':ink,u,v,u+10,v-4,u+17,v+9,u,v+13);
      else if(i===3)poly(j%2?white:gold,u,v,u-15,v+7,u-4,v-14);
      else if(i===4&&j%3===0)p.book(u,v,9);
      else if(i===5&&e.transition===4&&j<4)SilentFallen.chain(p,46+j*151,45,107+(1-f)*325,199,31,t,gold,15);
      else if(i===5&&e.transition===3&&j<10)p.book(u,v,12);
      else star(u,v,3,j%2?ice:gold);
    }
    const w=round(45*max(0,1-abs(k-.42)*7));
    if(w)box(center-w,38,w*2,227,'#fff1c982');
    p.fade(min(1,f*3),()=>{
      box(104,11,368,36,'#0a091deb');line(108,46,468,46,gold);
      text(e.scene.toUpperCase(),288,35,white,16);
      if(i===5&&e.transition===4)text('OBSERVED  /  SẮC LỆNH CÂN BẰNG',288,298,gold,14);
    });
  }
  return {air,transition};
})();