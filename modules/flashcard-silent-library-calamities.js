/* The king borrows the same five silhouettes in the order of his trials. */
const SilentCalamities=(()=>{
  'use strict';
  const {sin,cos,PI,abs}=Math;
  const {blade,stream,clamp,ease,ramp}=SilentSpellcraftIII;
  const {chain}=SilentFallen;
  const {ink,blood,coal,fire,gold,bone,ice,white,palette,burst,eye,arc,skull}=SilentSpellcraftIV;
  function wheel(p,x,y,t,r,n){
    p.ring(x,y,r,r,'#cd7854');
    for(let j=0;j<n;j++){
      const a=t+j*PI/3,u=x+cos(a)*r,v=y+sin(a)*r;
      chain(p,x,y,u,v,10,t,gold,3);p.gem(u,v,8,ink);p.gem(u,v,5,fire);
      if(j===0||j===4)arc(p,u,v,14,a,5,j?bone:gold);
      if(j===1){p.box(u-12,v-8,24,16,ink);p.box(u-10,v-6,20,10,coal);p.line(u-9,v+4,u+10,v+4,gold,3)}
      if(j===2)for(let k=0;k<10;k++)blade(p,u+cos(k*.63)*16,v+sin(k*.63)*16,k*.63+.45,8,2,bone);
      if(j===3)blade(p,u+cos(a)*17,v+sin(a)*17,a,29,4,fire);
      if(j===5){p.ring(u,v,11,11,gold);p.ring(u,v,9,9,bone)}
    }
  }
  function petals(p,x,y,t,n,r){
    for(let j=0;j<n;j++){
      const a=j*2.4+t,R=r*(.5+.5*(j%5)/4),u=x+cos(a)*R,v=y+sin(a)*R*.61;
      p.poly(j%2?'#a61c52':blood,u-5,v+2,u,v-5,u+7,v-2,u+2,v+3);
      p.line(u,v+1,u+5,v-2,'#ffacb4');
    }
  }
  function knight(p,x,y,t){
    p.poly('#235460',x-11,y+3,x+12,y+1,x+26,y+19,x+51,y+34,x-8,y+27);
    p.oval(x,y,10,12,ink);p.gem(x,y,10,bone);p.line(x-8,y-1,x+7,y-1,ink,4);p.star(x-4,y-1,3,ice);
    for(const d of [-1,1])p.line(x+d*6,y-7,x+d*13,y-19,ice,3);
    blade(p,x-29,y+31,2.4,43,4,ice);
  }
  function magma(p,x,y,r,t){
    p.oval(x,y,r+3,r+3,ink);p.oval(x,y,r,r,fire);p.gem(x,y,r-1,white);
    for(let j=0;j<5;j++){
      const a=j*1.257+t;
      p.gem(x+cos(a)*r*.83,y+sin(a)*r*.83,r*.44,coal);
    }
  }
  function behind(p,s){
    const {x,y,phase,t,i,lite,b,cast,entry}=s;
    if(i===5)return SilentMalareth.throne(p,s);
    if(entry<.25)return;
    if(i===0&&(phase===2||b.warn)){
      for(let j=-1;j<=1;j++){
        const X=x+31+j*42,Y=104+abs(j)*17+4*sin(t*3+j);
        p.poly('#2a0b1ccc',X-21,Y,X+20,Y-5,x+72,184,x+7,175);
        skull(p,X,Y,-1,phase===2?fire:coal,5+4*sin(t*6+j));
      }
    }
    if(i===1&&b.challenge==='memory'){
      for(let j=-3;j<=3;j++){
        const X=x-78+abs(j)*6,Y=131+j*16;
        p.gem(X,Y,12,ink);p.gem(X,Y,9,bone);p.gem(X,Y,6,'#28566a');p.star(X,Y,3,ice);
      }
    }
    if(i===2&&phase===2)wheel(p,x+7,122,t*.4,72,6);
    if(i===3&&phase===2){
      for(let j=0;j<6;j++){
        const a=j*PI/3+sin(t)*.24;
        arc(p,x+cos(a)*60,117+sin(a)*54,29,a+.56,6,blood);
      }
    }
    if(i===4&&phase>1){
      for(const d of [-1,1]){
        const X=x+d*63;
        for(let j=0;j<(lite?3:8);j++){
          const f=(t*1.2+j*.326)%1;
          p.line(X+d*j*3,115-72*f,X+d*j*3+d*4,109-72*f,phase===2?fire:white,3);
        }
      }
    }
    if(b.asking&&(cast>.26||b.warn)){
      const col=palette[i];
      p.fade(.38+cast*.55,()=>{
        if(i===0)for(let j=0;j<3;j++)p.line(46+j*16,206,73+j*15,199,col,2);
        if(i===1)blade(p,78,113+cast*16,PI/2,53,5,ice);
        if(i===2)chain(p,129,201,222,145,19,t,gold,18);
        if(i===3)petals(p,83,161,t,9,52);
        if(i===4){
          if(b.challenge==='memory')magma(p,113,64+cast*21,10,t);
          else if(b.challenge==='fire')eye(p,187,143,23,cast,fire);
          else for(let j=0;j<2;j++)p.ring(78,206,29+j*16,4+j*2,b.streak>j?white:fire);
        }
      });
    }
  }
  function strike(p,s,i,z,kind){
    const {t,x,y,impact:h,lite}=s;
    const {line,poly,star}=p;
    const q=ease(z),u=x+(78-x)*q,v=y+(166-y)*q,fade=1-ramp(h,0,.38);
    switch(i){
      case 0:
        for(let j=2;j>=0;j--){
          const X=u+j*39,Y=v-sin(PI*z)*36+sin(j*2)*11;
          p.fade(1-j*.29,()=>{
            poly(ink,X-6,Y-6,X+49,Y-29,X+32,Y-5,X+56,Y+9,X+5,Y+12);
            line(X+13,Y-6,X+66,Y-20,fire,3);
            skull(p,X,Y,-1,j?fire:bone,14*sin(PI*z));
          });
          line(u+j*26,203,u+j*26+38,192,fire,3);
        }
        if(z>.72)for(let j=0;j<3;j++)line(46+j*16,190,82+j*16,133,j===1?white:blood,4);
        break;
      case 1:
        if(!lite)for(let j=0;j<3;j++)knight(p,u+47+j*51,v-58+j*19,t);
        blade(p,u,59+114*q,PI/2,96,10,ice);
        arc(p,u+26,132,44,PI*1.53-z*1.86,6,ice);
        break;
      case 2:
        for(let j=0;j<6;j++){
          const a=j*PI/3+t*.93,X=x+cos(a)*68,Y=124+sin(a)*63;
          const U=u+cos(a)*46*fade,V=v+sin(a)*39*fade;
          chain(p,X,Y,U,V,lite?8:19,t,j%2?gold:bone,6);
          blade(p,U,V,PI+a,18,4,blood);
        }
        break;
      case 3:
        petals(p,u,v-8,t*4,lite?9:27,77);
        for(let j=0;j<3;j++){
          const a=j*PI*2/3+t*6;
          arc(p,u+cos(a)*25,v+sin(a)*16,29,a+1,7,blood);
        }
        break;
      case 4:
        if(kind==='fire'){
          for(let j=-2;j<=2;j++)stream(p,x,y,77,164,j*17,z,fire,8,.92);
          magma(p,u,v,17,t*3);
        }else if(kind==='memory'){
          for(let j=0;j<3;j++){
            const X=u+j*42,Y=49+117*q-j*12;
            poly(blood,X-9,Y-9,X+49,Y-57,X+12,Y+7);magma(p,X,Y,19-j*4,t);
          }
        }else for(let j=0;j<8;j++){
          const X=u+36*j,H=63*clamp(1-j*.14)*fade;
          poly(ink,X-22,208,X+9,206-H,X+19,208);
          poly(fire,X-18,208,X+8,209-H,X-10,208);line(X,207,X+8,211-H,gold,2);
        }
    }
  }
  function attack(p,s){
    const {event:e,i,dt,impact:h,lite}=s;
    const z=clamp(dt/e.contact);
    p.fade(1-ramp(h,.04,.4),()=>{
      if(i===5&&e.form>1)SilentMalareth.attack(p,s,z);
      else strike(p,s,i===5?e.hazard??0:i,z,e.challenge);
    });
    if(h>=0){
      burst(p,78,168,h/.5,58,e.guarded?ice:palette[i],lite);
      if(e.guarded)arc(p,78,164,37,0,6,ice);
    }
  }
  return {behind,attack,wheel,petals,knight,magma};
})();
