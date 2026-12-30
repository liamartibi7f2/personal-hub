/* Chapter III • Archivist body, staff, scarf and hand poses. */
const SilentAwakening=(()=>{
  'use strict';
  const {sin,cos,PI,min,max,round,abs}=Math;
  const ink='#0b0823',deep='#1d2451',sea='#135677',jade='#12a89d',aqua='#72fff0',
    gold='#ffc656',ivory='#fff4bf',white='#ffffff',amber='#b35e35',pink='#ff82d8';
  const clamp=x=>min(1,max(0,x));
  function hero(p,c,s){
    const {b,dt,event:e,impact,t,hx:x,ground:g,hit,kill,still,lite,death}=s;
    const {line,poly,box,oval,gem,star,glow,ring,book}=p;
    const last=kill&&s.j===3&&dt<6.3&&!still;
    const hurt=!still&&(!hit||e?.backlash)&&impact>=0?clamp(1-impact/.56):0;
    const weak=b.hearts===1,down=b.lost||!b.hearts&&impact>.26;
    const fire=!still&&hit&&impact<.23&&!last;
    const windup=fire?clamp(dt/e.contact):0;
    const thrust=fire?(windup<.26?-windup*1.8:windup<.67?-.47+(windup-.26)*3.58:1-clamp(impact/.23)):0;
    const y=round(g+sin(t*3)+(down?9:weak?3:0));
    const u=round(x-hurt*10+thrust*8);
    const bright=s.skin>=4,[base,mid,shade,aqua]=SilentAscension.palettes[s.skin||0];
    if(!s.skin)oval(x,g+1,21,3,ink);
    onBody();
    function onBody(){
      p.on(c,()=>{
        c.translate(u,y);
        const wind=round(sin(t*3)*3-thrust*7);
        const dragging=weak||down;
        box(-11,-8,10,8,ink);box(4,-8,11,8,ink);
        box(-10,-4,8,2,amber);box(6,-4,7,2,gold);
        c.translate(0,round(-hurt*3));
        for(let i=0;i<2;i++){
          const a=-32-i*6,h=-4-6*i+wind*(i?1:-1);
          poly(ink,-12,-32,8,-28,17,-6,1,-1,-11,-5,a,h,a+8,-14,-30,-19,-15,-24);
          poly(shade,-12,-29,7,-27,13,-7,2,-4,-9,-9,a+4,h-2,-18,-19);
          poly(base,-10,-30,0,-23,-9,-12,a+6,h-3,-16,-20);
          line(a+6,h-2,-9,-10,gold);line(-9,-10,3,-5,ivory);line(3,-5,13,-8,gold);
        }
        poly(mid,-5,-25,5,-25,9,-9,1,-6,-3,-14);
        line(-2,-21,-12,-10,ivory);gem(-6,-15,2,gold);
        c.translate(down?4:0,down?6:0);
        // Split hood, face recess, crest and trailing silk.
        poly(ink,-19,-32,-15,-42,-24,-55,-8,-52,5,-48,14,-40,16,-29,8,-21,-8,-20);
        poly(base,-16,-32,-12,-42,-20,-52,-4,-49,9,-43,14,-30,8,-23,-7,-23);
        poly(mid,-17,-50,-3,-48,9,-41,-4,-44,-12,-36,-11,-44);
        line(-19,-52,-3,-49,gold);line(-2,-49,8,-43,ivory);
        oval(4,-33,11,10,ink);poly(deep,-5,-31,5,-27,12,-30,6,-24,-4,-26);
        line(-8,-33,-1,-43,amber,2);line(0,-43,13,-38,gold);
        if(!down)for(const i of [1,9]){
          const h=hurt||!still&&t%4<.12?1:4;
          box(i,-35,2,h,weak?pink:bright?gold:aqua);box(i,-35,1,1,white);
        }
        poly(amber,-13,-36,-18,-48,-8,-40,-4,-47,-6,-35);
        gem(-10,-36,4,bright?pink:aqua);
        if(bright){ring(0,-58,15,3,gold);star(0,-55,3,white)}
        for(let i=0;i<2;i++){
          let a=-6,v=-25;
          for(let h=1;h<=19;h++){
            const m=-6-h*2,n=-25-i*7+sin(t*3-h*.33)*h*.36;
            line(a,v,m,n,i?'#842d61':'#be325f',4);line(a,v,m,n,i?pink:gold);a=m;v=n;
          }
        }
        poly('#9e1d49',-14,-28,11,-25,7,-20,-8,-21);
        line(-12,-27,9,-24,'#ff7966',2);gem(0,-22,3,gold);
        const a=round(13+thrust*8),v=round(-14-thrust*10-(last?15:0));
        line(2,-19,a,v,ink,6);line(3,-19,a,v,mid,3);
        const m=dragging?8:round(23+thrust*19),n=dragging?(down?-10:1):round(-39+thrust*13-(last?21:0));
        line(a-4,v+7,m,n,ink,4);line(a-3,v+7,m,n,gold,2);
        if(!dragging){
          poly(gold,m-5,n,m,n-11,m+5,n,m,n+7);
          gem(m,n,4,bright?pink:aqua);
          if(!lite)glow(m,n,16+min(b.typed||0,12),bright?gold:aqua,.55);
          star(m,n,1+min(4,b.typed||0),white);
        }
      });
    }
    if(!down){
      const a=u+22,h=round(y-14+sin(t*3)*2);
      book(a,h,12);line(a-11,h+1,a,h+5,gold,2);gem(a,h+5,2,aqua);
      poly(white,a,h,a+cos(t*5)*9,h-7,a,h-4);
    }
  }
  return {hero};
})();
