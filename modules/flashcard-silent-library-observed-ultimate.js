/* Omniscience comes only once, at 5%. Cache the prior forms as a frieze. */
const SilentObservedUltimate=(()=>{
  'use strict';
  const {sin,cos,PI,min,max}=Math;
  const ink='#08071a',wine='#66183a',red='#ff385e',gold='#ffc367',white='#fff9ea';
  function draw(ctx,s,field){
    const {p,c,mirror,weather}=ctx,{t,dt:d,lite}=s,{ease,sat}=SilentPalace;
    const F=SilentClashEffects,fall=ease((d-3.74)/2.18),rise=ease((d-.5)/1.48);
    if(!ctx.frieze){
      const a=p.layer(640,232);
      p.on(a,()=>{
        for(let i=0;i<4;i++)SilentObserved.draw(p,a,89+i*151,222,{phase:i+1,t:1.4,cast:.81,scale:[.69,.56,.59,.41][i],lite:true});
      });
      ctx.frieze=a;
    }
    const z=rise*(1-fall);
    if(z===1&&ctx.eclipse)c.data.set(ctx.eclipse);
    else {
      c.sky(360,[[0,ink],[.52,'#321433'],[.82,wine],[1,ink]]);
      if(z>.01){
        const scale=.45+.55*z;
        p.fade(.73*z,()=>c.blit(ctx.frieze,320*(1-scale),-17-(1-rise)*96,scale));
        if(z===1)ctx.eclipse=c.data.slice();
      }
    }
    const r=151*z;
    if(d<6)for(let j=0;j<12;j++){
      const a=j*PI/6+t*.41+fall*4,x=320+cos(a)*r*1.63,y=154+sin(a)*r*.69;
      if(j%3===0)SilentFallen.chain(p,j%4<2?0:640,j%2?275:40,x,y,17,t,gold,25);
      if(j%3===1)SilentObserved.eye(p,x,y,13,t);
      if(j%3===2)SilentObserved.sword(p,x,y,a+PI,67,white,4);
    }
    for(let j=0;j<(lite?13:49);j++){
      const q=(j*.618+d*.49)%1,x=(j*73+q*94)%640,y=q*306;
      p.line(x-28,y-89,x,y,j%3?wine:red,j%3?1:3);p.gem(x,y,2,gold);
    }
    const strike=ease((d-6.32)/.52),recover=ease((d-7.23)/1.26);
    const x=458-58*rise-34*strike+86*recover,y=285-rise*46*(1-strike);
    if(d>3.24&&d<6.48)F.vortex(p,307,146,100*sin(PI*(d-3.24)/3.24),t,lite);
    SilentObserved.draw(p,c,x,y,{phase:5,t,hp:.05,void:true,attack:strike*(1-recover),angle:4.39-strike*1.7,drop:rise*(1-strike),length:107+68*ease((d-4.5)/1.44)*(1-recover)});
    const h=159+49*strike-31*recover;
    SilentFinalHero.draw(p,c,h,285,{rank:3,t,quiet:true,scale:1.27,spread:strike*(1-recover),swing:-.44,cast:strike,lite});
    if(d>4.5&&d<7.72){
      const len=107+68*ease((d-4.5)/1.44)*(1-recover);
      if(strike>0)F.arc(p,x-76,y-69,len,4.71,-1.91*strike,red);
    }
    mirror(t,5,287,field);
    p.box(0,287,640,73,'#0c081bba');
    for(let j=0;j<5;j++)p.ring(285,288,60+((d*138+j*61)%330),4+j*5,j%2?wine:'#b0475c');
    weather.surface(field);
    F.burst(p,263,225,d-6.78,lite,1.62);
    if(!lite)F.zoom(ctx,285,219,.12*strike*(1-recover),max(0,1-Math.abs(d-6.86)*6)*sin(t*92)*5);
    p.box(0,0,640,40,ink);p.box(0,318,640,42,ink);
    p.text('OMNISCIENCE   ·   CHUNG KẾT VẠN KHẢ THỂ',320,26,gold,16);
    p.text(d<3.95?'Nếu mọi tương lai đều dẫn đến thất bại của ta…':d<7.25?'Vậy ta sẽ hủy diệt chính tương lai.':'Viết tiếp đi, Kẻ Lưu Trữ.',320,343,white,15);
  }
  return {draw};
})();