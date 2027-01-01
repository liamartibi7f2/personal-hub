/* Segmented regalia in local joint coordinates. The thumb opposes four curling fingers. */
const SilentObservedAnatomy=(()=>{
  'use strict';
  const {sin,cos,abs,hypot,max}=Math;
  const ink='#100d20',shade='#302343',silver='#79677b',brass='#b77a39',gold='#ffd582',ivory='#fff3d6',red='#d92848';
  function bone(p,x,y,u,v,w,r,lit=false){
    const dx=u-x,dy=v-y,L=max(1,hypot(dx,dy)),a=-dy/L,b=dx/L;
    p.poly(ink,x-a*w,y-b*w,u-a*r,v-b*r,u+a*r,v+b*r,x+a*w,y+b*w);
    p.poly(lit?brass:shade,x-a*(w-2),y-b*(w-2),u-a*(r-1),v-b*(r-1),u,v,x+a*w,y+b*w);
    p.line(x,y,u,v,lit?gold:silver,2);
    for(let i=1;i<=3;i++){
      const t=i*.24,m=x+dx*t,n=y+dy*t,h=w+(r-w)*t;
      p.line(m-a*h,n-b*h,m+dx*.08,n+dy*.08,i===1?gold:brass);
      p.line(m+dx*.08,n+dy*.08,m+a*h,n+b*h,i===1?ivory:silver);
    }
    p.line(x-a*w,y-b*w,u-a*r,v-b*r,gold);
  }
  function arm(p,x,y,a,b,u,v,w){
    bone(p,x,y,a,b,w,w*.65);bone(p,a,b,u,v,w*.88,w*.55,true);
    p.oval(a,b,w,w,ink);p.ring(a,b,w-2,w-2,brass);p.gem(a,b,w*.55,gold);p.gem(a,b,w*.32,red);
  }
  function hand(p,x,y,r,d,t,grip=0,eye=false,lost=false){
    const w=max(2,r*.32);
    for(let j=0;j<4;j++){
      const k=j-1.5,h=(1.26-abs(k)*.23+.07*sin(t*3+j))*r;
      const a=x+d*k*r*.43,b=y-r*.45,u=a+d*k*r*.27,v=b-h*(1-grip*.54);
      const end=u+d*r*(.15*k-.32*grip),tip=v-h*(.64-1.32*grip);
      if(lost&&j>1){p.gem(a,b,2,red);continue}
      p.line(a,b,u,v,ink,w+1);p.line(a,b,u,v,brass,w*.58);
      p.line(u,v,end,tip,ink,w);p.line(u,v,end,tip,gold,w*.48);
      p.gem(u,v,max(1,w*.43),ivory);
    }
    p.poly(ink,x-r,y-r*.54,x+r,y-r*.61,x+r*.71,y+r,x-r*.59,y+r);
    p.poly(shade,x-r*.8,y-r*.4,x+r*.78,y-r*.5,x,y+r*.77);
    p.line(x-d*r*.47,y+r*.5,x-d*r*1.36,y-r*.18,ink,w*1.4);
    p.line(x-d*r*1.36,y-r*.18,x-d*r*(1.43-grip),y-r*.95,gold,w*.69);
    if(eye)SilentObserved.eye(p,x,y,r*.68,t,'#ff476a');
    else p.gem(x,y,r*.55,gold);
  }
  function leg(p,x,y,a,b,u,v,w,d=-1){
    bone(p,x,y,a,b,w,w*.74);
    bone(p,a,b,u,v,w*.86,w*.52);
    p.poly(ink,a-w,b-4,a,b-w,a+w,b-2,a,b+w*1.4);
    p.poly(brass,a-w*.83,b-3,a,b-w,a+w*.8,b-2,a,b+w);
    p.poly(gold,a-w*.83,b-3,a,b-w,a,b+w);
    p.gem(a,b,w*.36,shade);
    p.poly(ink,u-w*.63,v-9,u+w*.62,v-8,u+w*.73,v,u+d*w*1.88,v,u+d*w*1.36,v-5);
    p.line(u,v-7,u+d*w*1.66,v-2,gold,2);
    p.line(u-w*.59,v-1,u+w*.59,v-1,brass);
  }
  function hair(p,x,y,d,t,flow=0){
    for(let j=0;j<8;j++){
      const a=x+d*(9+j),b=y+j*2-10,h=33+j*3,m=a+d*(16+flow*16),n=b+h*.6;
      const u=m+d*(7+flow*18+sin(3*t+j*.45)*7),v=b+h+cos(4*t+j)*4-flow*14;
      p.poly(j%3?'#baafcb':'#786487',a-6,b,m+4,n,u,v,m-6,n+4);
      p.line(a,b,m,n,ivory,2);p.line(m,n,u,v,j%2?ivory:'#e4def1');
    }
  }
  return {bone,arm,hand,leg,hair};
})();