/* Bonus visual passes only. All damage has already been resolved once by the encounter. */
const SilentDivine=(()=>{
  'use strict';
  const {sin,cos,PI,min,max,round}=Math;
  const clamp=x=>min(1,max(0,x));
  function draw(p,c,s){
    const {event:e,hx,ground:g,t,dt,x,y,impact,lite,still}=s;
    if(!e?.ok||still||!e.sourceRank||dt>1.5||e.kind==='eternal'||e.kind==='dawn')return;
    const {ring,line,star,text,glow,gem,book}=p;
    const {sword,circle}=SilentSkills;
    const rank=e.sourceRank,color=SilentAscension.palettes[rank][3];
    const f=clamp(dt/e.contact),u=hx+18,v=g-36;
    if(e.judgement){
      for(let j=0;j<6;j++){
        const a=PI*(j/5*.84+.08),m=x-min(82,p.width-x-20)*cos(a),n=y-min(56,y-61)*sin(a)-13;
        const k=clamp((dt-.12-j*.113)/.28);
        if(k===1)continue;
        const q=m+(x-m)*k*k,h=n+(y-n)*k*k;
        if(dt<.27)book(m,n,7);
        sword(p,q,h,cos(a)*19,sin(a)*24,4,j%2?color:'#99ffff');
        text(e.letters[j%e.letters.length],q,h-7,'#fff8cd',9);
      }
      if(dt>.8){
        const k=clamp((dt-.8)/.29);
        if(dt<1.17)sword(p,x-66+k*83,y+17-(1-k)*min(77,y-61),68,65,12,'#ffd767');
        if(dt>1){
          const r=round(12+clamp((dt-1)*3)*37);
          c.save();c.globalAlpha=clamp((1.5-dt)*3);
          circle(p,x,y,r,t,color);star(x,y,round(22*(1.5-dt)*2),'#fffdef');
          if(!lite)glow(x,y,76,color,.7);
          c.restore();
        }
      }
    }else if(impact<.22){
      for(let i=0;i<Math.min(rank,3);i++){
        const a=t*5+i*2.094;
        text('ᚱ✧ᛝ'[i],u+(x-u)*f+cos(a)*12,v+(y-v)*f+sin(a)*12,color,9);
      }
      if(rank>=2)for(const j of [0,1])ring(u+14*j,v,6+j*2,16+j*5,color);
      if(rank>=3&&e.base!==50){
        const d=clamp(f*1.4);
        const sign=rank>=4?-1:1;
        line(x-42,y-42*sign,x-42+d*84,y+sign*(d*84-42),color,2);
        if(rank>=4)line(x-42,y-42,x-42+d*84,y-42+d*84,'#fffbea',2);
        if(rank===5)for(let j=0;j<6;j++){
          const a=t+j*PI/3;
          gem(x+cos(a)*(1-f)*57,y+sin(a)*(1-f)*57,3,color);
        }
      }
    }
  }
  return {draw};
})();
