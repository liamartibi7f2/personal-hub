/* The king borrows the same five silhouettes in the order of his trials. */
const SilentCalamities=(()=>{
  'use strict';
  const {sin,cos,PI,abs}=Math;
  const {blade}=SilentSpellcraftIII;
  const {chain}=SilentFallen;
  const {ink,blood,coal,fire,gold,bone,ice,white,palette,eye,arc,skull}=SilentSpellcraftIV;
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
  return {behind,wheel,petals,knight,magma};
})();
