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
    const {x,y,model:pose,hurt,dash}=SilentHeroTechniques.pose(s);
    const kick=x-home,lift=floor-y;
    if(!still&&dash>.11&&!s.lite){
      echo.data.fill(0);
      p.on(echo,()=>SilentFinalHero.shade(p,echo,120,131,{...pose,spread:0,lite:true,quiet:true}));
      for(let j=1;j<=3;j++){
        p.fade(.21/j,()=>c.blit(echo,home+kick*(1-j*.24)-120,floor-lift-131));
      }
    }
    SilentHeroAwakening.wave(p,s,x,y,pose.spread);
    p.oval(x,floor-1,37,4,'#100d2e83');
    if(b.stance&&b.asking)p.ring(home,floor-4,47+sin(t*6)*3,7,b.stance>0?gold:jade);
    SilentFinalHero.draw(p,c,x,y,pose);
    if(hurt>0)p.glow(x,y-51,47,red,hurt*.77);
  }
  function draw(p,s){
    const {e,impact,dt,x,y,t,home,floor,lite}=s;
    if(impact>.63)return;
    SilentHeroTechniques.draw(p,s);
    SilentHeroAwakening.special(p,s,x,y);
    const col=[null,jade,gold,violet][e.rank];
    burst(p,x,y,impact/.49,col,lite?12:24*e.rank);
    if(impact>=0&&impact<.58){
      const g=impact/.58;
      p.fade(min(1,(1-g)*3),()=>p.text('−'+e.damage,x-57,y-18-52*g,light,e.fast?22:17));
    }
  }
  return {hero,draw,burst};
})();
