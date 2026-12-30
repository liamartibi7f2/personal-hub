/* Each transformation bridges the old and new pose at 40% of the scene. */
const SilentHellPhases=(()=>{
  'use strict';
  const {sin,cos,PI,round,min,abs}=Math;
  const {blade,loop,stream,ripple,clamp,ease,ramp}=SilentSpellcraftIII;
  const {chain}=SilentFallen;
  const {ink,blood,fire,gold,bone,ice,white,palette,burst,eye,arc,skull}=SilentSpellcraftIV;
  function split(p,s){
    const {x,t,i,lite,shift:f,event:e}=s;
    const {wheel,petals,knight,magma}=SilentCalamities;
    const {gem,line,poly,star}=p;
    const col=palette[i],a=ease(ramp(f,.12,.42)),b=ease(ramp(f,.4,.84)),q=sin(PI*b);
    if(i===0){
      for(let j=-4;j<=4;j++){
        const X=x+j*24,H=(125-abs(j)*17)*(1-b)*a;
        poly(j%2?fire:blood,X-17,209,X+7,205-H,X+19,209);
        line(X-10,204,X+7,206-H,gold,3);
      }
      for(const d of [-1,1]){
        chain(p,x+d*(4+71*b),158-b*54,x+d*55,196,10,t,fire,12);
        skull(p,x+d*(26+b*58),159-52*a+d*q*17,d,fire,15*a);
        for(let j=0;j<4;j++){
          const X=x+d*(18+j*6),Y=125+a*24;
          poly(bone,X,Y,X+5,Y,X+3,Y+8+j%2*4);
        }
      }
    }else if(i===1){
      for(const d of [-1,1]){
        knight(p,x+d*(99-a*34),157-b*53,t);
        blade(p,x+d*16,153-a*63,PI*.5-d*(.98-b*1.69),86,6,ice);
      }
      if(b<.37){
        const Y=182-115*a+21*b;
        p.oval(x,Y,20,19,ink);gem(x,Y,19,bone);
        for(const d of [-1,1]){p.oval(x+d*6,Y-1,5,4,ink);star(x+d*6,Y-1,3,ice)}
        for(let j=-2;j<=2;j++)line(x+j*3,Y+8,x+j*3,Y+15,ink);
      }
      loop(p,x,78,33,9,0,t*2,ice);
    }else if(i===2){
      wheel(p,x,123,t*.92,round(27+43*a),min(6,1+Math.floor(a*6)));
      for(let j=0;j<6;j++){
        const A=j*PI/3+t*.92;
        chain(p,x+cos(A)*69,123+sin(A)*69,x+cos(A)*111,123+sin(A)*90,9,t,gold,8*(1-b));
      }
    }else if(i===3){
      const Y=178-a*109;
      p.oval(x,Y,36,36,'#811432');p.ring(x,Y,35,35,bone);eye(p,x,Y,24,a,blood);
      for(let j=0;j<(lite?9:24);j++){
        const A=j*2.4,R=39+79*b;
        const X=x+cos(A)*R,V=123+sin(A)*R*.68;
        poly(j%2?'#fa5287':'#911654',X,V,X+9,V-14,X+16,V+11);
        line(X,V,X+9,V-14,bone);
        if(j%3===0)line(X,V,X,209,'#f227586f',3);
      }
      petals(p,x,121,t*2,19,100);
    }else if(i===4){
      const last=e.transition===3;
      for(let j=-4;j<=4;j++){
        const X=x+j*27,Y=204-(87+36*cos(j*4))*a;
        poly(ink,X-19,Y,X+16,Y-4,X+6,Y+22);
        line(X-19,Y,X+16,Y-4,last?white:fire,3);
        if(last)magma(p,X,34+b*(134+sin(j*4)*26),10+j%3*3,t+j);
        else line(X,Y,X-j*9,203,fire,2);
      }
      magma(p,x,128,round(14+17*a+9*q),t*2);
      if(last)for(const d of [-1,1])arc(p,x,126,68,t*3+d*PI/2,12,white);
    }else SilentMalareth.morph(p,s,a,b);
  }
  function paint(p,c,s){
    const {x,i,t,lite,shift:f,event:e}=s;
    const col=palette[i],pulse=clamp(1-abs(f-.4)*7);
    if(!lite&&pulse)ripple(c,x,125,93,4*pulse);
    p.fade(ramp(f,.09,.23)*(1-ramp(f,.62,.94)),()=>split(p,s));
    if(pulse>0)SilentWorlds.fracture(p,x,round(28*pulse),col,lite,[.68,-.45,0,.38,-.7,e.transition===3?0:.53][i]);
    burst(p,x,120,ramp(f,.4,.82),119,col,lite);
    p.fade(ramp(f,.11,.21)*(1-ramp(f,.79,.98)),()=>{
      p.box(95,11,258,24,'#11091ef0');
      for(const d of [-1,1]){
        p.line(224+d*119,34,224+d*40,34,col);
        p.gem(224+d*120,23,4,col);
      }
      p.text(e.scene.toUpperCase(),224,29,white,14);
    });
  }
  function defeat(p,s){
    const {x,i,t,lite,death:f}=s;
    const col=palette[i],k=ease(ramp(f,.33,.91)),u=x+(78-x)*k,v=132+42*k-58*sin(PI*k);
    p.fade(1-ramp(f,.39,.73),()=>{
      if(i===0)chain(p,x-39,159+49*f,x+37,159+48*f,14,t,fire,17);
      if(i===1)blade(p,x-42,207,1.56,121-45*f,7,ice);
      if(i===2)for(let j=-2;j<=2;j++)chain(p,x+43*j,204,x+j*9,122+78*f,12,t,gold,17);
      if(i===3)SilentCalamities.petals(p,x,96+99*f,t*2,25,109);
      if(i===4)for(let j=-3;j<=3;j++)SilentCalamities.magma(p,x+j*34*(1-f),114+sin(j*2)*38*(1-f),9,t);
    });
    burst(p,x,131,ramp(f,.1,.54),110,col,lite);
    if(k>0&&!lite)stream(p,x,132,78,174,-58,k,col,6);
    p.ring(u,v,14,14,col);p.gem(u,v,9,col);p.star(u,v,4,white);
  }
  return {paint,defeat};
})();
