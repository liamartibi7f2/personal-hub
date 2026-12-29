/* Painted at 448 x 252. The masonry, distant cities and sky are baked once. */
const SilentHell=(()=>{
  'use strict';
  const {sin,cos,round,min,max,PI,abs}=Math;
  const clamp=x=>max(0,min(1,x)),ink='#100b1d',slate='#312037',red='#fd4056',ice='#73ffea',gold='#ffc163',white='#fff5cf';
  const colors=['#fc6530','#5edfd2','#fa9c53','#ff4560','#ff892e','#da91ff'];
  function create(p,c,i){
    const {poly,box,line,oval,gem,ring,star,glow}=p;
    const col=colors[i],bg=p.layer(448,252);
    let seed=143+i*103;
    const rnd=n=>(seed=seed*16807%2147483647)%n;
    p.on(bg,()=>{
      bg.sky(210,[[0,'#0b091b'],[.49,['#63304b','#1c3e51','#402240','#591938','#75303a','#352058'][i]],
        [1,['#f68545','#648e82','#ae4e2a','#ad2949','#ffba42','#b65466'][i]]]);
      glow(184,98,105,col,.42);
      for(let j=0;j<100;j++)box(rnd(448),rnd(154),1,1,'#ffe9bc85');
      if(i===5){
        for(let j=0;j<9;j++){
          ring(185,95,38+j*3,38+j*3,j%2?'#e6ad7370':'#de89ec4f');
        }
        for(let j=0;j<12;j++){
          const a=j*PI/6;
          gem(185+cos(a)*48,95+sin(a)*48,5,gold);
        }
        oval(185,95,37,37,ink);
        poly('#ab5773',148,95,172,82,201,82,222,95,199,106,171,106);
        oval(185,95,10,14,gold);oval(185,95,3,14,ink);
      }else{
      const moon=i===3?53:31;
      oval(184,96,moon+2,moon+2,ink);oval(184,95,moon,moon,i===3?red:col);
      if(i!==3)oval(196,89,moon-3,moon-4,'#34152f');
      for(let j=0;j<23;j++)box(118+rnd(125),59+rnd(65),8+rnd(48),1+rnd(3),'#1c0e2f50');
      }
      for(let j=0;j<3;j++)for(let k=0;k<28;k++){
        const x=k*18-14,y=123+rnd(39)+j*19;
        const rock=['#582b497a','#361e37ba','#211329'][j];
        poly(rock,x-28,211,x+12,y-24,x+14,y,x+36,y+13,x+56,211);
        if(i===4||i===0)line(x+11,y-22,x+7,y+3,'#ff935354');
        else {box(x,y-33,14,65,rock);poly(rock,x-4,y-31,x+7,y-61,x+17,y-31)}
      }
      if(i===1)for(let j=0;j<19;j++){
        const x=j*25,y=158+rnd(37);
        box(x,y,7,44,ink);box(x-6,y+7,19,4,ink);line(x,y,x+6,y,col);
        oval(x+9,198,6,6,'#b78b79');box(x+5,196,3,3,ink);box(x+11,196,3,3,ink);
      }
      if(i===2)for(let j=0;j<6;j++){
        const x=29+73*j,y=54+rnd(57);
        SilentFallen.chain(p,x,0,x,y,round(y/5),0,'#9e634d',0);
        for(let k=-2;k<=2;k++)line(x,y,x+k*6,y+19,ink,3);
        for(let k=-2;k<=2;k++)box(x+k*6,y+19,3,29,ink);
        box(x-12,y+46,27,5,ink);gem(x,y+25,4,gold);
      }
      if(i===5)for(let j=0;j<14;j++){
        const x=102+j*9,y=143+j*5;
        box(x,y,173,6,ink);box(x,y,164,1,'#935672');
        box(x,y,10,3,gold);
      }
      if(i===3||i===5)for(const x of [18,92,267,375,425]){
        box(x-13,0,26,207,ink);box(x-9,0,9,206,slate);
        for(let j=0;j<5;j++){
          const y=9+j*43;box(x-14,y,28,5,'#56344d');box(x-13,y,25,1,'#ad635d');gem(x,y+13,4,col);
        }
        for(const d of [-1,1])for(let k=0;k<4;k++)line(x,87+k*7,x+53*d,12+k*7,ink,4);
      }
      if(i===4)for(const x of [46,179,344]){
        poly(ink,x-62,199,x-12,93,x+13,96,x+77,205);
        for(let j=-2;j<=2;j++){
          const u=x+j*9;
          line(x+j*6,96,u,122,red,4);line(u,122,u+13,151,gold,2);line(u+13,151,u-5,188,red,2);
        }
      }
      for(let j=0;j<3;j++)for(let k=0;k<14;k++){
        const x=k*37-18*(j%2),y=207+14*j;
        box(x,y,37,15,ink);box(x+1,y+1,35,11,slate);box(x,y,36,1,'#ae6257');
        for(let q=0;q<6;q++)box(x+rnd(33),y+2+rnd(9),1+rnd(5),2,'#1f1627');
      }
      for(let j=0;j<19;j++){
        const x=j*26;
        poly(ink,x-15,252,x,229+rnd(12),x+8,245,x+22,252);dotAsh(x,236,j);
      }
      function dotAsh(x,y,j){if(j%3===0)gem(x,y,3,col)}
      ring(78,210,47,9,'#95434d');ring(78,210,39,6,col);
    });
    bg.opaque=true;
    return function draw(time,ratio,charge,e,still,lite,b){
      if(b.film!=null)return SilentHellStory.paint(p,c,b.film,time,lite||still);
      const dt=e?(time-e.at)/1000:99,impact=dt-(e?.contact||0),hit=!!e?.ok;
      const entry=b.entry??1,kill=ratio===0,t=still?0:time/1000;
      const death=kill?(still?1:clamp((dt-e.contact)/(SilentHellMatch.levels[i].end/1000-e.contact))):0;
      const shift=!still&&b.morph?clamp(dt*1000/e.sceneMs):0;
      const phase=shift&&shift<.4?e.form:b.phase;
      const unfold=shift?SilentLiving.ease((shift-.39)/.43):SilentLiving.ease((entry-.13)/.6);
      const shock=still||impact<0?0:clamp(1-impact/.33)**2;
      const attack=still||hit?0:clamp(1-abs(dt-.38)*5);
      const cast=still?0:max(b.warn?.66:0,clamp((charge-.45)*2));
      const anchor=[305,313,308,312,303,306][i],y=205;
      const x=anchor+round((i===0?sin(t*2.5)*13:0)+shock*3);
      const a={t,phase,cast,hit:hit?shock:0,attack,death,entry,unfold,lite,b};
      const s={level:i+12,x:anchor-7,y:[171,135,130,107,129,116][i],event:e,dt,impact,hit,t,lite};
      const shake=lite?0:round(2*shock*sin(t*68));
      c.save();if(shake)box(0,0,448,252,ink);c.translate(shake,0);c.blit(bg,0,0);
      if(phase>1){
        box(-3,0,454,205,i===3?'#b5083157':'#eb3c1c27');
        if(i===3)ring(184,96,56,56,gold);
        if(i===1)for(let j=0;j<9;j++){
          const u=24+j*48,h=187-(j*17+t*22)%95;
          glow(u,h,9,ice,.45);line(u,h,u+sin(t*4+j)*3,h+9,ice,2);
        }
        if(i===0||i===4)for(let j=0;j<18;j++){
          const u=6+26*j,v=197-((t*65+j*23)%66);
          poly('#fa492948',u-10,207,u+sin(t*4+j)*6,v,u+9,207);
        }
      }
      if(!still)for(let j=0;j<(lite?12:42);j++){
        const u=8+(j*193)%424+sin(t*2+j)*5,v=213-(j*43+t*(8+j%17))%197;
        if(i===4&&phase>1&&j%5===0)line(u,222-v,u-10,241-v,gold,2);
        else box(u,v,1+j%2,2,j%3?col:gold);
      }
      if(i===3)for(let j=0;j<3;j++)gem(160+j*23,94,6,j<b.seal?white:ink);
      oval(anchor,209,i===0?42:70,6,ink);
      if(b.block)SilentFallen.chain(p,x-62,189,x+54,154,23,t,gold,0);
      const rise=round((1-unfold)*(shift?12:i===3?-72:56));
      if(death<.95)p.fade(clamp(entry*3)*(1-SilentLiving.ease((death-.14)/.81)),()=>{
        c.save();c.bottom=213;
        SilentInfernalBoss.draw(p,c,i,x,y+rise,a);
        c.restore();
      });
      if(shift||death){
        const f=shift||death,q=sin(f*PI);
        if(!lite)glow(x,128,111,col,.68*q);
        for(let j=0;j<(lite?9:36);j++){
          const v=j*2.4+t*.62,r=(22+j%11*8)*q;
          star(x+cos(v)*r,128+sin(v)*r*.75,j%3?1:3,j%3?col:white);
        }
        if(shift){
          // Each seal breaks along its own axis before the second silhouette resolves.
          for(let j=0;j<(lite?4:9);j++){
            const a=j*2.4+t*.48,u=x+cos(a)*117*q,v=127+sin(a)*74*q;
            if(i===0)poly('#ff7d305f',u-8,209,u,209-abs(v-209)*q,u+10,209);
            if(i===1)line(u,v,u+7,v-22,'#f3d4a1',3);
            if(i===2&&j<6)SilentFallen.chain(p,u,v,x,129,13,t,gold,9);
            if(i===3)line(u,v,x+cos(a+.2)*118*q,127+sin(a+.2)*74*q,red,3);
            if(i===4)line(u-26,v-51,u,v,j%2?red:gold,4);
            if(i===5){
              if(phase<3)p.book(u,v,round(12*q));
              else poly(gold,u,v,u-4,v+9,u+6,v+22);
            }
          }
          const w=round(32*clamp(1-abs(f-.4)*6));
          if(w)box(x-w,34,2*w,178,'#fff0c396');
          ring(x,129,round(q*121),round(q*82),gold);
          p.fade(min(clamp(f*5),clamp((1-f)*5)),()=>{
            box(78,12,292,31,'#0f071edf');p.text(e.scene.toUpperCase(),224,33,white,15);
          });
        }else{
          const f=SilentLiving.ease((death-.36)/.55);
          const u=x+(78-x)*f,v=132+47*f-58*sin(PI*f);
          ring(u,v,14,14,col);gem(u,v,9,col);star(u,v,4,white);
        }
      }
      const controlled=b.control||0;
      // The shadow takes the strings for two answers. Mastery binds it in orbit.
      if(controlled<0){
        const h=109+sin(t*3)*4;
        for(const d of [-1,1]){
          const u=78+d*47,v=h+sin(t*3+d)*7;
          poly(ink,78,h+11,u,v-25,u-d*7,v-3,u+d*8,v+13,u-d*16,v+5,78,h+28);
          line(u,v-25,u-7*d,v-3,red,2);
          for(let j=0;j<3;j++){
            const q=u-j*d*7;
            line(q,v,q+d*4,v+11,red);
            line(q+d*4,v+11,78+d*(14+j*2),165+j*11,'#e5596fb5');
          }
        }
        oval(78,h,19,14,ink);oval(78,h,15,6,red);oval(78,h,3,9,ink);
        star(74,h-3,2,white);
      }else if(controlled>0){
        const f=t*.95;
        ring(78,157,56,56,'#78d2cfad');
        for(let j=0;j<6;j++){
          const a=f+j*PI/3,u=78+cos(a)*56,v=157+sin(a)*56;
          line(u,v,78+cos(a+.27)*56,157+sin(a+.27)*56,j%2?ice:gold,2);
          gem(u,v,4,ink);star(u,v,3,j%2?gold:ice);
        }
      }
      SilentFallen.draw(p,c,78,208,{t,lite,rot:b.rot,control:controlled,form:b.form,attack:hit?clamp(1-abs(impact+.11)*4):0,
        divine:b.form===6&&controlled>=0,down:b.lost,hurt:!hit||e?.backlash?shock:0});
      if(b.lock)SilentFallen.chain(p,52,174,105,155,13,t,gold,7);
      if(!still)SilentInfernalSkills.cast(p,c,s);
      if(!still&&e&&(e.master||e.frenzy)&&dt<.95){
        const col=e.master?ice:red;
        ring(78,166,round(16+dt*44),round(21+dt*53),col);p.text(e.master?'LÀM CHỦ':'ĐOẠT XÁ',79,102,col,12);
      }
      c.restore();
    };
  }
  return {create};
})();
