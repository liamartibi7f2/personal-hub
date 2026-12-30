/* Malareth replays five disasters, then the archivist's magic, then the three chains. */
const SilentMalareth=(()=>{
  'use strict';
  const {sin,cos,PI,round,abs}=Math;
  const {blade,loop,seal,stream,ease,ramp}=SilentSpellcraftIII;
  const {chain}=SilentFallen;
  const {ink,blood,gold,ice,lilac,white,palette,burst,eye}=SilentSpellcraftIV;
  function swords(p,x,y,r,t,fall){
    for(let j=0;j<12;j++){
      const a=j*PI/6+t*.32,X=x+cos(a)*r,Y=y+sin(a)*r*.66;
      blade(p,X,Y+fall*43,a+PI+fall*2.8,27,3,j%2?lilac:gold);
    }
  }
  function throne(p,s){
    const {t,b,x,phase,lite,entry,death,event:e,impact,dt}=s;
    if(entry<.24||death>.56)return;
    if(phase===2){
      for(let j=-1;j<=1;j++){
        loop(p,x,116,112,45,j*.52,t*(j||1),j?lilac:gold,4);
      }
      if(!lite)for(let j=0;j<7;j++){
        const a=j*.9+t*.6,X=x+cos(a)*112,Y=122+sin(a)*63;
        p.book(X,Y,12);p.line(X-9,Y-2,X+7,Y+1,ink,3);
      }
      if(b.challenge==='memory'){
        const y=b.control<0?166:143;
        p.poly(ink,162,196,167,y-14,154,y-29,174,y-21,186,y,179,y+9,203,198);
        p.line(164,y-3,179,y,b.control<0?blood:ice,2);
        p.book(177,y+21,11);
      }
    }else if(phase===3){
      const r=88+sin(t*2)*3;
      p.oval(x,121,r,r*.8,'#0a071bea');
      for(const d of [-1,1]){
        chain(p,x+d*19,115,x+d*112,21,22,t,gold,14);
        for(let j=0;j<3;j++){
          const X=x+d*(121-j*4),Y=44+j*68+sin(t*3+j)*7;
          p.poly('#843996',x,122,X-d*34,Y+5,X,Y,X-d*42,Y+27);
          p.line(X-d*56,Y+19,X,Y,j%2?lilac:gold,3);
        }
      }
      if(!death)swords(p,x,121,r,t,0);
    }
  }
  function front(p,s){
    const {x,t,phase,event:e,impact:h,b,death,lite}=s;
    if(death>.1&&!e?.ultimate)return;
    if(phase===1&&b.asking){
      // A row over the throne stays clear of both horns and the health bar.
      const index=b.turns%5;
      for(let j=0;j<5;j++){
        const u=248+j*29,v=40+abs(j-2)*3;
        if(j<4)p.line(u,v,u+29,40+abs(j-1)*3,gold);
        p.gem(u,v,9,ink);p.gem(u,v,j===index?7:4,palette[j]);
        if(j===index){p.ring(u,v,10,10,gold);p.star(u,v,4,white)}
      }
    }
    if(phase===3){
      if(death<.1)eye(p,x+7,120+sin(t*2)*2,11,.82,blood);
      if(b.keys>0&&!death)for(let j=0;j<b.keys;j++){
        const u=x+7+(j-1)*87;
        p.ring(u,198,7,6,ice);p.star(u,198,4,gold);
      }
      if(e?.break&&h>=0&&h<.64&&!s.still){
        const X=x+7+87*(e.oldKeys-1);
        burst(p,X,187,h/.64,56,gold,lite);
        p.fade(1-ramp(h,.28,.64),()=>{
          const u=148+e.oldKeys*28;
          p.gem(u,167,14,ink);
          p.poly(ink,u-9,171,u+9,171,u+18,202,u-23,202);
          p.line(u-6,167,u+7,167,ice,2);
          if(e.oldKeys===0)p.book(u+16,178,12);
          if(e.oldKeys===1)blade(p,u+29,145,-1.19,49,4,gold);
          if(e.oldKeys===2)SilentFallen.wings(p,u,181,t,1,.65,true);
          stream(p,X,191,u,168,-49,h/.64,ice,4);
        });
      }
    }
  }
  function attack(p,s,z){
    const {t,x,event:e}=s,q=ease(z),u=x-(x-78)*q;
    if(e.form===2){
      for(let j=0;j<6;j++){
        const a=t*3+j*PI/3;
        blade(p,u+cos(a)*34,115+q*43+sin(a)*32,a+PI,32,4,lilac);
      }
      blade(p,u,72+q*103,PI/2,100,8,blood);
      for(let j=0;j<4;j++){
        const X=u+20+j*24,Y=142+sin(t*6+j)*33;
        p.book(X,Y,16);p.line(X-12,Y-3,X+9,Y+1,ink,4);
      }
    }else{
      for(let j=-1;j<=1;j++)chain(p,x+7+j*87,194,u,166+j*19,22,t,blood,-58);
      seal(p,u,156,43,t*3,lilac);eye(p,u,156,22,z,blood);
    }
  }
  function morph(p,s,a,b){
    const {x,t,event:e}=s;
    if(e.transition===2){
      for(let j=0;j<12;j++){
        const A=j*PI/6+t*.27,X=x+cos(A)*(17+a*76),Y=122+sin(A)*(19+a*52)+b*23;
        p.poly(ink,X-11,Y-18,X+12,Y-9,X,Y+18);
        p.line(X-11,Y-18,X,Y+18,lilac,2);
        if(b>0)p.book(X,Y,round(16*b));
      }
      for(let j=-1;j<=1;j++)loop(p,x,119,109*a,37,j*.54,t,lilac);
    }else{
      for(let j=-4;j<=4;j++){
        const X=x+j*(14+a*12),Y=51+a*(67+abs(j)*14);
        p.poly(ink,X-11,207,X,Y-25,X+9,204);p.line(X,Y-25,X+7,200,gold);
      }
      swords(p,x,124,38+53*a,t,1-b);
      eye(p,x,116,12+38*a,1-b*.74,blood);
    }
  }
  return {throne,front,attack,morph,swords};
})();
