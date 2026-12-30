/* The Archivist. Local origin at the feet, facing right. All motion follows match time. */
const SilentHero=(()=>{
  'use strict';
  const {sin,cos,round,min,max,abs,PI}=Math;
  const ink='#101025',deep='#102c45',sea='#145b69',jade='#209689',mint='#66e7c6',
    sun='#ffdc87',rim='#bd7637',ivory='#fff8da',red='#ca4955';
  function pose(s){
    const {b,t,dt,impact,hit,event,kill,still}=s;
    if(b.lost||(b.hearts===0&&impact>.25))return 'defeat';
    if(kill&&s.death>.67)return 'victory';
    if(!still && event){
      if(!hit&&impact>=0&&impact<.62)return 'hurt';
      if(hit&&dt<event.contact+.25){
        if(event.reflect)return 'counter';
        return dt<event.contact*.42?'casting':'attacking';
      }
    }
    if(b.hearts===1)return 'critical';
    if(b.typed)return 'typing';
    return b.asking&&t%4>2.45?'thinking':'idle';
  }
  function draw(p,c,s){
    const {t,hx,ground,dt,impact,b,still,lite,event}=s;
    const {box,poly,line,oval,star,glow,ring,gem,text}=p;
    const n=b.combo||0;
    const [sea,jade,deep,mint]=SilentAscension.palettes[s.skin||0];
    const mode=pose(s),down=mode==='defeat',won=mode==='victory';
    const hit=mode==='hurt'?max(0,1-impact*1.68):0;
    const weak=mode==='critical',look=mode==='thinking';
    const opening=s.level<4;
    const casting=opening&&event&&(mode==='casting'||mode==='attacking'||mode==='counter');
    const windup=casting?min(1,dt/event.contact/(event.reflect?.36:.2)):0;
    const fire=casting?windup===1:mode==='attacking';
    const ready=!fire&&(mode==='casting'||mode==='counter');
    const thrust=casting?(fire?1-SilentLiving.ease((impact+.02)/.27):-windup*.56):
      fire?sin(PI*min(1,dt/(event.contact+.25))):0;
    const bend=down?9:weak?4:look?1:0;
    const gold=n>=5?sun:mint;
    const x=round(hx-hit*8),y=ground;
    const sway=round(3*sin(4*t)+hit*7+thrust*(opening?8:3));
    p.on(c,()=>{
      c.translate(x,y);
      // Boots, rear hem and wind-blown folds
      box(-9,-6,10,6,ink);box(4,-6,10,6,ink);
      box(-7,-4,6,2,rim);box(7,-4,5,2,rim);
      const dx=round(thrust*4-hit*3),dy=bend+round(sin(t*(weak?6:3)));
      c.translate(dx,dy);
      const end=-22-sway,hem=-6-dy-round(hit*8);
      poly(ink,-10,-25,8,-25,13,-4-dy,-3,-2-dy,-14,-6-dy,end-4,hem,-15,-16);
      poly(sea,-9,-23,7,-24,10,-6-dy,-3,-4-dy,-15,-9-dy,end,hem-2,-14,-16);
      poly(jade,-9,-23,-4,-19,end+3,hem-4,-15,-16);
      poly(deep,0,-23,7,-22,9,-8-dy,-1,-4-dy,-9,-7-dy);
      line(end,hem-2,-12,-10-dy,gold);line(-12,-10-dy,-3,-5-dy,rim);
      line(-3,-5-dy,9,-8-dy,sun);line(0,-20,-2,-8-dy,rim);
      if(n>=5)line(-12,-18,end,hem-3,sun);
      // Hood, separate face opening, embroidery and scarf
      p.on(c,()=>{
        c.translate(look?2:down?3:0,look||down?3:0);
        poly(ink,-16,-23,-12,-35,-16,-44,0,-42,10,-37,15,-27,10,-20,0,-15,-10,-18);
        poly(sea,-14,-24,-10,-35,-13,-42,0,-40,9,-35,13,-27,8,-21,0,-18,-9,-20);
        poly(jade,-13,-41,2,-39,9,-34,-5,-35,-13,-23,-9,-35);
        line(-12,-41,1,-39,gold);line(1,-39,8,-35,mint);
        oval(4,-28,9,8,ink);poly(deep,-4,-25,3,-22,11,-24,5,-19,-5,-20);
        line(-6,-29,1,-36,rim);line(1,-36,11,-32,sun);gem(-9,-30,2,sun);
        if(!down){
          for(const eye of [1,8])box(eye,-29,2,hit||(!still&&t%4>.0&&t%4<.11)?1:4,weak?'#ff9a89':n>=10?sun:mint);
        }
        poly('#781e42',-10,-21,9,-22,5,-17,-11,-18,-21-sway,-16,-16,-20);
        line(-10,-21,8,-21,red,2);line(-6,-21,3,-21,'#ffad79');
        gem(-3,-18,2,ivory);
      });
      // Book hand, casting arm and crystal quill
      line(3,-15,10,-10,ink,4);line(3,-15,10,-10,jade,2);
      if(!down){
        const hand=round(10+thrust*7-hit*4),lift=round(-16-(ready?9:0)-thrust*7+(won?6:0));
        line(2,-16,hand,lift,ink,5);line(3,-15,hand,lift,sea,3);
        box(hand,lift,4,4,sun);
        if(casting&&fire&&!lite){
          for(let i=0;i<3;i++){
            const tail=round(8+thrust*7);
            line(end-2,hem-i*6,end-tail,hem-i*5-3,mint);
          }
        }
        const tipX=hand+(weak?4:fire?16:ready?1:9),tipY=weak?-dy:won?-5:ready?-43:fire?(opening?-34:-30):lift-18;
        line(hand-1,lift+4,tipX,tipY,ink,3);line(hand,lift+3,tipX,tipY,rim,2);
        if(!weak&&!won){
          const u=round((tipX+hand)/2),v=round((tipY+lift)/2);
          poly(gold,u-2,v-3,tipX,tipY-3,tipX+2,tipY+6,u,v+2);
          line(u,v,tipX,tipY,ivory);
          const power=ready||fire?5:1+min(3,Math.floor((b.typed||0)/2));
          if(!lite)glow(tipX,tipY,6+power*2,gold,.6);
          if(opening&&mode==='typing'&&!still){
            const n=min(6,b.typed);
            for(let j=0;j<n;j++){
              const a=t*3.5+j*PI/3;
              const u=tipX+9*cos(a),v=tipY+8*sin(a);
              if(j===n-1)star(u,v,1,mint);else box(u,v,2,2,sun);
            }
            if(n===6&&!lite)ring(tipX,tipY,10,9,mint);
          }
          star(tipX,tipY,power,gold);
        }
      }
    });
    const bx=round(x+(ready?22:14)),by=round(y+(down?-2:won?-12:ready?-28:-11+sin(t*3)*2));
    if(down||won){
      box(bx-7,by-4,16,6,ink);box(bx-6,by-3,13,3,ivory);box(bx-7,by-5,16,2,red);
      box(bx,by-5,2,6,rim);
      if(down)line(x-21,y-2,x-6,y-2,sun,2);
    }else{
      const w=8+Number(n>=2)*2+Number(ready)*2;
      p.book(bx,by,w);gem(bx,by+4,1,n>=10?sun:mint);
      const f=still?0:(t*(look?2:1))%1;
      if(f<.78){
        const u=round(bx+cos(f*4)*w*.72);
        poly(ivory,bx,by-2,u,by-6-5*sin(f*4),u,by-2,bx,by+1);
      }
    }
  }
  return {draw};
})();
