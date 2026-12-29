/* All shots are seekable. A pause, skipped scene or rematch owns no extra callbacks. */
const SilentDepthScenes=(()=>{
  'use strict';
  const {cos,sin,abs,round,min,max,floor,PI}=Math;
  const gold='#ffbf47',ice='#86fff8',white='#fffde4',dark='#090723',pink='#ff83ca';
  const clamp=x=>min(1,max(0,x)),ramp=(x,a,b)=>clamp((x-a)/(b-a));
  function sample(time,ratio,charge,event,still,lite,b,level,origin){
    const dt=event?(time-event.at)/1000:99;
    const impact=dt-(event?.contact||0),hit=!!event?.ok,kill=ratio===0,j=level-8;
    const stop=hit&&!still?(event.reflect?.075:event.fast?.05:event.base===50?0:.025):0;
    const hold=clamp(1-(impact-.12)/.62)*min(stop,max(0,impact));
    const t=still?0:time/1000-hold;
    const shift=b.morph&&!still?clamp(dt*1000/event.sceneMs):0;
    const phase=shift&&shift<.405?event.form:b.phase;
    const entry=still?1:b.entry??1;
    const death=kill?(still?1:clamp(dt*1000/SilentDeep.levels[j].end)):0;
    const kick=still||impact<0?0:clamp(1-(impact-hold)/.32)**2;
    const shake=lite||still?0:round(cos(t*102)*(kick*(event?.reflect?3:2)+2*max(0,1-abs(shift-.42)*12)));
    const recoil=hit?round(kick*(event.fast?8:5)):0;
    const cast=still?0:max(0,(charge-.5)*2,b.echo||b.storm?.63:0);
    const strike=still||hit?0:max(0,1-abs(dt-.29)*5);
    const drop=round([139,-165,-182,162][j]*(1-ramp(entry,.1,.71))**2);
    const target=dt<.8?event?.target??0:b.target||0;
    const x=[250,250,origin,phase===1?261:origin][j];
    const y=[136,phase===2?120:target?147:93,129,phase===1?114:phase===2?108:121][j];
    return {level,j,t,dt,event,impact,hit,kill,shift,phase,entry,death,kick,shake,recoil,cast,strike,drop,
      x,y,origin,still,lite,b,ratio,ground:211,hx:83};
  }
  function behind(p,c,s){
    const {j,t,origin:x,entry,shift,death:d,lite}=s;
    const {ring,oval,line,star,glow,box}=p;
    if(entry<1){
      if(j===0||j===3){
        oval(x,188,round(126*entry),11,'#160e3199');
        for(let i=0;i<5;i++)ring(x,187,round(106*entry)+i*5,8+i,ice);
      }else{
        for(let k=0;k<2;k++){
          const u=x+cos(entry*9+k*PI)*93*(1-entry),v=128+sin(entry*9+k*PI)*48;
          glow(u,v,101,k?ice:gold,.8);
          ring(u,v,round(entry*86),round(entry*83),k?ice:gold);
        }
      }
    }
    if(shift){
      const f=sin(shift*PI);
      box(-4,0,456,252,'rgba(6,4,30,'+f*.78+')');
      glow(x,119,162,j===2?pink:gold,f*.9);
      for(let i=0;i<(lite?10:45);i++){
        const a=i*2.4+t*.19,r=24+100*((i*.371+t*.94)%1);
        line(x+cos(a)*r,119+sin(a)*r,x+cos(a)*(r+52*f),119+sin(a)*(r+52*f),i%3?gold:white);
      }
    }
    if(j===3&&d>.76){
      c.save();c.globalAlpha=ramp(d,.76,.94);
      box(-4,0,456,252,'#141639');
      for(let i=0;i<13;i++)glow(i*41-12,173-i*9,76,i%2?'#595ccd':'#b047aa',.53);
      for(let i=0;i<180;i++){
        const a=i*109%449,h=i*71%192;
        if(i%13)box(a,h,1,1,white);else star(a,h,1+i%2,gold);
        box(a,190+i%15,2+i%7,1,i%2?ice:'#9375e7');
      }
      oval(338,95,42,42,'#ffecaa');oval(331,88,39,39,'#412765');
      c.restore();
    }
  }
  function reveal(p,c,s,sprite,x,y,zoom){
    const {j,entry:f,death:d,shift:m}=s;
    c.save();
    const fade=ramp(d,j===3?.62:.19,j===3?.88:.83);
    c.globalAlpha=ramp(f,.08,.37)*(1-fade);
    if(j===0&&f<1)c.bottom=192;
    // Pause on the reaction, then break apart. Keep the rebuilt silhouette
    // coherent while its wings open or the surviving twin absorbs the other.
    if(m>.29&&m<.55||fade>.01){
      const shatter=fade||(m<.405?ramp(m,.29,.405):1-ramp(m,.405,.55));
      for(let k=0;k<sprite.height;k+=4){
        const dx=round(shatter**2*sin(k*5)*64),dy=round(shatter**2*(k-152)*.87);
        c.blit(sprite,x+dx,y+dy,zoom,k,k+4);
      }
    }else c.blit(sprite,x,y,zoom);
    c.restore();
  }
  function debris(p,s,f,kind){
    const {origin:x,t,lite}=s;
    for(let i=0;i<(lite?12:60);i++){
      const a=i*2.4,r=(65+9*(i%12))*f;
      const u=x+cos(a)*r,v=122+sin(a)*r*.86+41*f*f;
      if(kind==='chain'){p.ring(u,v,3,5,gold);p.box(u-2,v-3,2,2,white)}
      else if(kind==='page')p.book(u,v,4);
      else if(kind==='shard')p.poly(i%2?gold:white,u,v,u+7*cos(t+i),v-9,u+6,v+6);
      else p.star(u,v,1+i%2,i%3?ice:pink);
    }
  }
  function mutation(p,c,s){
    const {shift:m,j,t,event:e,origin:x,phase}=s;
    const {box,line,poly,gem,ring,star,glow,text}=p;
    const k=ramp(m,.19,.68),h=ramp(m,.405,.84);
    const color=[ice,ice,pink,gold][j];
    if(m<.405){
      if(j===3&&phase===1){
        for(let i=0;i<7;i++){
          const a=i*PI/3+.37;
          line(x,128,x+cos(a)*117*k*2,128+sin(a)*95*k*2,dark,5);
          line(x,128,x+cos(a)*117*k*2,128+sin(a)*95*k*2,gold,2);
        }
      }else if(j===3){
        for(const d of [-1,1]){
          const u=x+d*k*80;
          poly(gold,u,62,u+d*24,84,u+d*17,106,u,125);
          line(u+d*3,93,u+d*19,82,dark,4);
        }
      }else if(j===1){
        const a=e.target?ice:gold;
        for(let i=0;i<20;i++)star(x+sin(i+t)*76*(1-k),130+(e.target?1:-1)*(55-95*k)+sin(i)*28,2,a);
      }else{
        const snap=ramp(m,.15,.37);
        for(let i=0;i<5;i++){
          const y=88+i*13;
          line(170,y,302-snap*60,y+sin(i)*42*snap,pink,2);
          line(302+snap*60,y-sin(i)*42*snap,430,y+7,pink,2);
        }
        line(270,147,298-snap*29,106+snap*27,white,3);
        line(298+snap*22,106-snap*16,331+snap*20,62+snap*14,gold,3);
        if(snap>0)star(298,106,round(12*(1-snap)),white);
      }
    }
    if(j===1&&m>.25&&m<.84){
      const transfer=ramp(m,.25,.84),dir=e.target?1:-1;
      const col=e.target?ice:gold;
      for(let i=0;i<18;i++){
        const a=i*.35+t*5,r=(1-transfer)*66;
        const u=x-44+cos(a)*r,v=122+dir*42*(1-transfer)+sin(a)*r*.48;
        star(u,v,i%3?1:3,col);
      }
    }
    if(m>.27&&m<.7){
      debris(p,s,k,j===3?(e.form===1?'chain':'shard'):'star');
      const w=round(max(0,1-abs(m-.405)*9)*33);
      if(w>0){box(x-w,0,2*w,226,color);box(x-w*.49,0,w,226,white);glow(x,111,98,white,.76)}
    }
    if(h>0&&h<1)for(let i=0;i<3;i++)ring(x,128,round(h*(124-i*16)),round(h*(99-i*15)),i?color:white);
    if(m>.46){
      c.save();c.globalAlpha=min(ramp(m,.46,.55),1-ramp(m,.91,1));
      box(0,8,448,31,'#0c071ec9');line(106,39,342,39,color);gem(102,39,3,color);gem(346,39,3,color);
      text(e.scene.toUpperCase(),224,30,white,16);c.restore();
    }
  }
  function eternal(p,c,s){
    const {t,dt,b,lite,death:d}=s,{book,text,glow,star,box,line,oval}=p;
    const words=b.words.slice(-12);
    if(dt<4.8){
      const r=1-ramp(dt,1.6,3.2),k=ramp(dt,1,3);
      if(dt>.68)words.forEach((w,i)=>{
        const a=i*2*PI/words.length+t*1.4;
        text(w.slice(0,12),133+cos(a)*108*r,104+sin(a)*63*r,i%2?gold:ice,10);
      });
      if(k){glow(132,105,72,gold,.65);book(132,105,round(8+58*k))}
      if(dt>2.8){
        const f=ramp(dt,2.8,4.7);
        const x=141+197*f**3,y=46+100*f**4;
        SilentSkills.sword(p,x,y,64+86*f,11+48*f,9+13*f,ice);
        for(let i=0;i<30;i++)star(x-i*5,y-i*1.6+sin(t*6+i)*7,1,gold);
      }
    }else if(d<.88){
      const f=ramp(dt,4.8,6.6);
      line(172,37,430,197,white,round(1+11*(1-f)));
      oval(309,125,round(87*(1-f)),max(1,round(86*(1-f))),dark);
      for(let i=0;i<(lite?13:68);i++){
        const a=t*4+i*2.4,r=(24+i%21*6)*(1-f);
        star(309+cos(a)*r,125+sin(a)*r,2,i%3?gold:white);
      }
      glow(309,125,134,white,ramp(dt,6.1,6.65));
    }
    if(d>.88)words.slice(-8).forEach((w,i)=>text(w.slice(0,15),54+i%4*108,62+92*floor(i/4)+sin(t+i)*8,white,10));
  }
  function front(p,c,s){
    const {j,entry:f,death:d,origin:x,t,shift,still,lite}=s;
    if(still)return;
    if(shift)mutation(p,c,s);
    if(f<1&&f>.13){
      if(j===0||j===3)for(let i=0;i<(lite?10:62);i++){
        const u=x+(i%2?1:-1)*(40+f*i*2),v=193-sin(ramp(f,.13,.95)*PI)*(40+i*1.8);
        p.line(u,193,u,v,i%2?'#7afcff73':'#ffffff78',2);p.star(u,v,1,white);
      }
      if(j===1||j===2)for(let i=0;i<16;i++){
        const a=i*PI/8+t*2;
        p.star(x+cos(a)*145*(1-f),112+sin(a)*90*(1-f),2,i%2?pink:ice);
      }
    }
    if(!d)return;
    if(j===3){eternal(p,c,s);return}
    if(d<.8&&d>.13)debris(p,s,ramp(d,.13,.81),j?'star':'page');
    if(j===0&&d>.45){
      const u=ramp(d,.45,.93);
      const words=s.b.words.slice(-7);
      if(u<1)p.fade(1-u,()=>words.forEach((word,i)=>{
        p.text(word.slice(0,10),x-15+cos(i*2.4)*(36+u*47),126-i*6-34*u,white,9);
      }));
      for(const side of [-1,1]){
        const m=x+side*round(48*u);
        p.poly('#135079',m,202,m,139,m+side*63,201);
        for(let i=0;i<9;i++)p.line(m+side*i*6,200,m+side*i*6,143+i*6,ice,2);
      }
      for(let i=0;i<round((d-.45)*21);i++){
        const w=38-i*2;
        p.box(x-w,200-i*7,w*2,7,'#333159');p.box(x-w,200-i*7,w*2,2,gold);
      }
    }else if(j===1){
      for(let i=0;i<44;i++){
        const a=i*.1+10*d,r=(1-d)*(84+i);
        p.star(x+r*sin(a),126+r*cos(a)*.7,2,ice);p.star(x-r*sin(a),126-r*cos(a)*.7,2,gold);
      }
      if(d>.54){
        const a=ramp(d,.54,.92),w=round(45*a);
        p.box(x-w,94,2*w,110,dark);p.oval(x,94,w,round(33*a)+1,dark);
        for(let i=0;i<3;i++)p.ring(x,94,w+i*2,round(33*a)+i, i===0?gold:'#648ca5');
        p.box(x-w,95,2*w,60,dark);
        for(const side of [-1,1]){
          p.box(x+side*w-6,94,12,111,'#263352');p.line(x+side*w,94,x+side*w,203,ice,2);
          for(let k=0;k<6;k++)p.gem(x+side*w,103+k*18,3,gold);
        }
        for(let i=0;i<16;i++)p.star(x+sin(i)*w*.76,84+(t*23+i*19)%118,1,i%2?gold:ice);
        p.glow(x,126,86,white,1-a);
      }
    }else if(j===2&&d>.38){
      const k=ramp(d,.38,.93);
      p.box(0,0,448,202,'rgba(4,3,20,'+k*.85+')');
      for(let i=0;i<(lite?24:156);i++){
        const u=(i*97)%448,v=205-(i*23+t*21)%199;
        if(i%13===0)p.glow(u,v,30,pink,.25);
        p.star(u,v,1,i%2?pink:white);
      }
      for(let i=0;i<84;i++){
        const a=i*.15+t*.38,r=i*2.13*k;
        p.star(x-64+cos(a)*r,98+sin(a)*r*.31,1,i%2?ice:gold);
      }
    }
  }
  return {sample,behind,reveal,front};
})();
