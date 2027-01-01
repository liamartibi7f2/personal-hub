const SilentFinalSkills=(()=>{
  'use strict';
  const {sin,cos,PI,abs,max,min}=Math;
  const light='#fff7cf',jade='#74ffdd',gold='#ffc15a',violet='#b893ff',red='#ff486c';
  function burst(p,x,y,g,col,n,r=84){
    if(g<=0||g>=1)return;
    p.fade((1-g)**1.5,()=>{
      for(let j=0;j<n;j++){
        const a=j*2.4,u=cos(a),v=sin(a),l=r*(.6+.4*sin(j*7))*g;
        p.line(x+u*l,y+v*l,x+u*(l+r*.22),y+v*(l+r*.22),j%3?col:light,j%3?1:2);
        if(j%6===0)p.star(x+u*l,y+v*l,3,light);
      }
      p.ring(x,y,3+g*r,3+g*r,col);
      p.glow(x,y,46,col,.7);
    });
  }
  function hero(p,c,s,echo){
    const {dt,impact,t,e,still,phase,home,floor,rank,attack,b}=s;
    if(s.k>.15&&(e.transition===3||e.transition===5)){
      SilentFinalPhases.ascend(p,c,s,echo);
      return;
    }
    const cast=still||!e?.ok?0:max(0,1-abs(impact+.053)*3.6);
    const slash=cast&&[2,4,5,8].includes(e.skill),dash=slash?cast:0;
    const kick=dash*(phase===5?165:193),lift=phase===5?5:34;
    const hurt=attack?max(0,1-abs(impact-.12)*3):0;
    // A short upsweep leads the weapon, with a softer return after contact.
    const beat=!still&&e?.ok&&rank>1?
      SilentPalace.ease((impact+.29)/.25)*(1-SilentPalace.ease((impact-.02)/.45)):0;
    const pose={t,rank,scale:1.23,spread:beat*(slash?.63:.46),lite:s.lite,cast,dash,hurt,down:b.lost,reading:cast&&!slash,pen:!slash&&rank<3,
      drawBack:cast*(impact<-.09?.54:0),swing:slash?-1.44+2.06*SilentPalace.ease((impact+.2)*4):rank===3?.42:null};
    if(!still&&dash>.11&&!s.lite){
      echo.data.fill(0);
      p.on(echo,()=>SilentFinalHero.draw(p,echo,120,131,{...pose,spread:0,lite:true,quiet:true}));
      for(let j=1;j<=3;j++){
        p.fade(.21/j,()=>c.blit(echo,home+kick*(1-j*.24)-120,floor-lift*cast-131));
      }
    }
    const x=home+kick-19*hurt,y=floor-lift*cast-beat*7;
    p.oval(x,floor-1,37,4,'#100d2e83');
    if(b.stance&&b.asking)p.ring(home,floor-4,47+sin(t*6)*3,7,b.stance>0?gold:jade);
    SilentFinalHero.draw(p,c,x,y,pose);
    if(hurt>0)p.glow(x,y-51,47,red,hurt*.77);
  }
  function draw(p,s){
    const {e,impact,dt,x,y,t,home,floor,lite}=s;
    if(impact>.63)return;
    SilentRepertoire.draw(p,s);
    const col=[null,jade,gold,violet][e.rank],z=SilentPalace.sat(dt/e.contact);
    if(e.rank>1&&impact<=.1){
      const u=home+(x-home)*z,v=floor-46+(y-floor+46)*z;
      for(let d of [-1,1]){
        const a=t*9+d*2.1;
        const q=u+sin(a)*12,h=v+cos(a)*23;
        p.line(q,h,q-50,h+cos(a-1)*21,d<0?col:light,2);
        p.gem(q,h,6,d<0?col:jade);
      }
      if(e.rank===3)SilentObserved.sword(p,u-23,v+10,-.21,65,violet,4);
    }
    burst(p,x,y,impact/.49,col,lite?12:24*e.rank);
    if(impact>=0&&impact<.58){
      const g=impact/.58;
      p.fade(min(1,(1-g)*3),()=>p.text('−'+e.damage,x-57,y-18-52*g,light,e.fast?22:17));
    }
  }
  return {hero,draw,burst};
})();
