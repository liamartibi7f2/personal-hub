/* The crown comes down to the water. The cut is a pure function of arena time. */
const SilentObservedAwakening=(()=>{
  'use strict';
  const {sin,cos,PI,min,max}=Math;
  const ink='#0b081c',red='#ff4264',gold='#ffd27a',white='#fff9df';
  const lines=['Ta đã thử mọi tương lai.','Ta đã giết ngươi. Ta đã tha thứ cho ngươi.',
    'Ta đã chứng kiến cả ngày mà chính ta quỳ xuống cầu xin sự sống.',
    'Nhưng một vị thần không còn quyền năng…','Thì có khác gì một kẻ đã chết?',
    'Lần này, ta sẽ không nhìn trước kết quả.','Vậy thì cuối cùng… ngươi cũng chịu sống trong hiện tại rồi.'];
  function draw(ctx,s,field){
    const {p,c,weather,backdrop,mirror}=ctx,{t,dt:d,lite}=s;
    const {ease,sat}=SilentPalace,F=SilentClashEffects;
    const shrink=ease((d-1.6)/2.54),k=sat(d/14);
    const flash=ease((d-3.68)/.62)*(1-ease((d-4.3)/1.3));
    if(d<4.3){
      backdrop(4,t,lite,field);
      SilentObserved.draw(p,c,350,293-128*shrink,{t,phase:4,lite,scale:.81-.8*shrink,eyes:0,cast:shrink});
      for(let j=0;j<12;j++){
        const a=j*PI/6+t*.24+shrink*5,r=(1-shrink)*149,x=350+cos(a)*r*1.5,y=155+sin(a)*r*.76;
        if(d<j*.14+.32)SilentObserved.eye(p,x,y,14,t);
        else if(!lite||j%2===0)F.burst(p,x,y,d-j*.14-.32,true,.45);
      }
      if(shrink>0)F.vortex(p,350,157,121*sin(shrink*PI),d,lite);
      mirror(t,4,287,field);
    }else{
      backdrop(5,t,lite,field);weather.air(field);
      const build=sat((d-7.87)/3.22),track=ease((d-6.45)/1.84);
      const clash=ease((d-12.92)/.43)*(1-ease((d-13.52)/.48));
      const x=320+track*136-14*ease((d-12.66)/1.14)-29*clash;
      if(d<8.18){
        const r=1-ease((d-5.24)/1.96);
        p.oval(x-68,209,23,34,ink);p.ring(x-68,209,24,35,gold);
        p.box(x-80,169,24,12,ink);p.line(x-78,169,x-58,169,gold,3);
        p.oval(x-68,199,5,5,white);p.line(x-68,205,x-68,226,white,4);
        if(d>6.24)p.line(x-78,181,x-59,222,red,2);
        SilentObserved.draw(p,c,x,284-102*r,{phase:5,t,bare:true,scale:1.63,hit:r});
      }
      if(d>7.87){
        const pull=ease((d-11.4)/1.3);
        SilentObserved.draw(p,c,x,284,{phase:5,t,build,scale:1.24,angle:2.34+pull*.49+.4*clash,step:pull,drop:1-pull,attack:clash});
        if(d<11.2)for(let j=0;j<(lite?18:52);j++){
          const a=j*2.4+d*2,r=190*(1-(build*3+j*.17)%1);
          const m=x+r*cos(a),n=182+r*sin(a)*.66;
          p.poly(j%2?ink:red,m,n,m-9,n+4,m+9*cos(a),n+16*sin(a));p.dot(m,n,gold);
        }
        if(d>11.72)F.burst(p,x-155,287,d-12.08,lite,.62);
      }
      if(d>=12.92)SilentFinalHero.draw(p,c,154+63*clash,286,{rank:3,t,scale:1.23,lite,quiet:true,
        dash:clash,step:clash,swing:.42-1.18*clash,cast:clash,spread:clash*.78});
      else if(d>5.5)SilentFinalPhases.ascend(p,c,{...s,k:sat((d-5.5)/8.5),rank:3,home:154},ctx.echo);
      mirror(t,5,287,field);weather.surface(field);
      if(!lite)F.zoom(ctx,320,218,.24*(1-track),0);
      F.burst(p,306,195,d-13.35,lite);
    }
    if(flash>.01)p.fade(flash,()=>p.box(0,0,640,360,white));
    p.box(0,0,640,36,ink);p.box(0,316,640,44,ink);
    p.text(d<7.87?'V   /   TƯƠNG LAI CUỐI CÙNG':'VÔ THƯỢNG THẦN KHẢI',320,24,gold,15);
    p.text(lines[min(6,Math.floor(d/2))],320,342,d>=12?'#87ffde':white,15);
  }
  return {draw};
})();