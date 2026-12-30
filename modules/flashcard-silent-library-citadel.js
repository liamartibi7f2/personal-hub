/* Chapter II. One continuous sky clock travels from midnight (0) to sunrise (4). */
const SilentCitadel = (() => {
  'use strict';
  const {round,sin,cos,PI,abs,min,max,floor}=Math;
  const clamp=x=>min(1,max(0,x));
  const ramp=(x,a,b)=>clamp((x-a)/(b-a));
  const colors=[
    ['101531','303375','9664a3','5c478a','343360','191930','404066','8796c0'],
    ['0c1835','304f85','bd9dbc','6477a7','354870','151d31','345471','83bbd7'],
    ['323358','8b719e','ffb397','c997ad','694f80','29243f','5a4567','da9a90'],
    ['64508a','fa8975','ffde8e','ffb186','9a577a','352237','76445a','ffbb81'],
    ['296ac4','75d4ed','fff3ac','ffe6b0','7196b3','483447','a86954','ffe296']
  ];
  const eclipse=['230d2b','7c2644','ff8048','c45055','632743','260f27','652537','fc7433'];
  function mix(a,b,f){
    let s='';
    for(let i=0;i<6;i+=2){
      const x=parseInt(a.slice(i,i+2),16),y=parseInt(b.slice(i,i+2),16);
      s+=round(x+(y-x)*f).toString(16).padStart(2,'0');
    }
    return s;
  }
  function create(p,c,level){
    const {box,dot,line,poly,oval,glow,ring,star,gem,on,layer}=p;
    const fx=SilentLibraryEffects,scenery=SilentScenery.ramparts(p,level);
    const dragon=level===7?SilentEclipse.create(p,c):null;
    const reflection=level===6?layer(224,158):null;
    function twinStags(s,x,y,link){
      const pair=s.event?.paired&&s.impact>=0;
      if(s.still||s.kill||s.entry<1||(!link&&!pair))return;
      const split=pair?1-ramp(s.impact,0,.36):1;
      if(!split)return;
      const scale=.58;
      for(const d of [-1,1]){
        const active=link?.part===(d<0?1:2);
        const u=x+d*66*split,v=y-12+sin(s.t*4+d)*4;
        const tint=d<0?'#7df6ff':'#ff85d8';
        if(!s.lite){
          reflection.clear();reflection.blit(boss,0,0,scale);reflection.tint(tint+'b4');
          p.fade((active?.75:.49)*split,()=>c.blit(reflection,u-192*scale,v-232*scale));
        }
        ring(u,v,29,5,tint);star(u,v-90,active?5:2,tint);
      }
    }
    const boss=layer(384,272),floorLayer=layer(400,225),hills=layer(400,225);
    const skyLayer=layer(400,225),vista=layer(400,225);
    vista.opaque=true;
    let lastTick=-1,lastLite;
    skyLayer.opaque=true;
    let seed=41;
    const rand=n=>(seed=seed*16807%2147483647)%n;
    const stars=Array.from({length:100},()=>[rand(400),rand(122),rand(30)]);
    const clouds=Array.from({length:32},(_,i)=>[rand(480),i<13?34+rand(75):119+rand(53),9+rand(27),rand(30)]);
    let last='',sky,rock,front,edge,shadow,cloud,peak,zenith,horizon;
    function tower(x,y,w,top,lit){
      const h=round(w*.8);
      box(x-w,y,w*2,185-y,front);box(x-w,y,w*.48,185-y,rock);
      box(x-w,y,1,185-y,edge);
      if(top){
        poly(front,x-w-4,y,x,y-3*w,x+w+4,y);
        poly(rock,x-w-4,y,x,y-3*w,x-3,y);
        line(x-w-3,y,x,y-3*w,edge);box(x,y-3*w-7,1,9,front);
        dot(x,y-3*w-7,edge);
      }else{
        for(let i=-w;i<=w-3;i+=5)box(x+i,y-4,3,5,front);
      }
      for(let i=y+1;i<182;i+=max(12,h*2)){
        box(x-w-2,i,2*w+4,3,front);box(x-w-2,i,2*w+4,1,rock);
        box(x-w-1,i,3,1,edge);
        for(let j=-w+3;j<w-1;j+=5){
          box(x+j,i+5,2,5,shadow);
          if(lit && (i+j)%3)box(x+j,i+6,1,3,'#ffc881');
        }
      }
    }
    function landscape(){
      // A serrated skyline behind the towers, with ridges of snow catching the sun.
      for(let i=0;i<2;i++){
        for(let x=0;x<400;x++){
          const y=round(119+16*i+11*sin(x/26+i)+6*cos(x/11)+2*sin(x*.8)+abs((x+i*22)%70-35)*.55);
          box(x,y,1,184-y,i?rock:peak);box(x,y,1,1+round(abs(sin(x*.24))*3),i?peak:cloud);
        }
      }
      for(const [x,y,w] of [[26,83,9],[43,103,6],[69,115,5],[209,125,6],[331,95,9],[357,111,6],[380,72,11]]){
        tower(x,y,w,true,true);
      }
      for(let x=0;x<400;x+=6)box(x,156+round(4*sin(x*.19)),5,15,front);
      if(level===4){
        // Twin gatehouses with buttresses and a portcullis behind the stone guardian.
        for(const x of [230,360]){tower(x,65,15,true,true);tower(x+14,99,9,false,true)}
        for(let i=-61;i<=61;i++){
          const a=abs(i),y=round(78+9*cos(i*.024)),b=round(92+.012*a*a);
          box(295+i,y,1,b-y,front);
          dot(295+i,b,edge);dot(295+i,b+3,rock);
          if(i%9===0)box(295+i,b,2,36,front);
          if(i%8<4)box(295+i,y-4,1,6,front);
        }
        for(const y of [119,129])box(238,y,114,2,front);
      }
      scenery.terrain(front,rock,edge,peak,cloud,shadow);
    }
    function masonry(){
      for(const x of [0,378]){
        tower(x+10,123,11,false,true);
        box(x,146,24,33,rock);box(x,149,24,2,front);
        for(let i=0;i<4;i++)box(x+3+i*5,154,2,17,front);
      }
      if(level===5){
        for(let x=0;x<400;x++){
          const y=round(104+58*sin(x*PI/400));
          box(x,y,1,3,front);dot(x,y,edge);
          if(x%17===0)box(x,y+3,2,175-y,rock);
        }
      }else{
        for(let i=0;i<400;i+=24){
          box(i,165,23,11,front);box(i,165,22,1,rock);
          box(i+2,158,13,10,front);box(i+2,158,13,2,edge);box(i+3,160,9,3,rock);
          box(i+2,166,5,8,rock);
        }
      }
      box(0,174,400,51,shadow);
      for(const [y,h,w] of [[174,5,23],[179,7,34],[186,10,46],[196,14,58],[210,15,75]]){
        for(let x=-w+(y%17);x<400;x+=w){
          box(x,y,w-1,h-1,rock);box(x,y,w-1,1,edge);
          box(x+1,y+2,w-3,h-4,front);box(x+1,y,1,h-1,peak);
          for(let j=0;j<7;j++){
            const k=abs(round(1221*sin(x+j*y)));
            box(x+k%(w-5),y+1+k%(h-2),1+k%5,1,j%3?rock:shadow);
          }
        }
      }
      for(const x of [78,289]){
        const r=x===78?42:78;
        oval(x,188,r,9,front);ring(x,188,r,10,edge);ring(x,188,r-6,8,rock);
        for(let j=0;j<24;j++)box(x+cos(j*PI/12)*(r-3),188+9*sin(j*PI/12),2,1,edge);
      }
      // Fallen blocks and broken foreground railings
      for(const side of [0,1]){
        floorLayer.save();if(side){floorLayer.translate(400,0);floorLayer.scale(-1,1)}
        for(let i=0;i<8;i++){
          const x=i*10,y=197+floor(i*3.6+sin(i*6)*5);
          poly(shadow,x-8,y+4,x+5,y,x+18,y+3,x+19,226,x-8,226);
          line(x-6,y+4,x+5,y,rock,2);line(x+5,y,x+18,y+3,front,2);
        }
        for(let i=0;i<15;i++){
          const x=i*4;line(x,217+i*.5,x+4*sin(i),199+i+9*cos(i),i%2?front:shadow,2);
        }
        floorLayer.restore();
      }
      scenery.paving(rock,edge,front,shadow);
    }
    // The masonry never moves. Store palette indices once so a change of sky
    // only recolors the existing pixels, preserving flowers, lights and windows.
    const markers=['#010101','#020202','#030303','#040404','#050505','#060606'];
    function indexed(surface,paint){
      on(surface,paint);
      const ids=new Uint8Array(surface.data.length);
      const swatches=markers.map(color=>c.parse(color));
      for(let i=0;i<ids.length;i++)ids[i]=swatches.indexOf(surface.data[i])+1;
      return palette=>{
        const data=surface.data;
        for(let i=0;i<ids.length;i++)if(ids[i])data[i]=palette[ids[i]-1];
      };
    }
    [cloud,peak,front,rock,edge,shadow]=markers;
    const tintHills=indexed(hills,landscape),tintFloor=indexed(floorLayer,masonry);
    // Distant cloud banks move at most about one pixel per tick. Keep
    // weather, flags, effects and characters on the full combat frame rate.
    function skyline(c,s,day,e,key){
      const {t,lite}=s;
      const k=min(3,floor(day)),f=day-k;
      const sx=179-(day-2)*18,sy=148-45*(day-2);
      if(key!==last){
        last=key;
        const pack=colors[k].map((a,i)=>'#'+mix(mix(a,colors[k+1][i],f),eclipse[i],e));
        [zenith,sky,horizon,cloud,peak,front,rock,edge]=pack;
        shadow='#'+mix('0c0b20','35213b',day/5);
        // The sky and halo follow the daylight palette.
        skyLayer.sky(150,[[0,zenith],[.59,sky],[1,horizon]]);
        if(day>1.05)skyLayer.glow(sx,sy,109,'#ffad57',.77);
        const palette=[cloud,peak,front,rock,edge,shadow].map(color=>c.parse(color));
        tintHills(palette);tintFloor(palette);
      }
      c.blit(skyLayer,0,0);
      scenery.sky(s,day);
      if(day<2.85){
        c.globalAlpha=clamp((2.85-day)*.75);
        for(const [x,y,a] of stars){
          if(a===3)star(x,y,1,'#fff9d9');else dot(x,y,sin(t*2+a)>0?'#e4edff':'#ffd5fc80');
        }
        const x=161-32*day,y=54+15*day+10*day*day;
        glow(x,y,64,'#ffddfe',.5);ring(x,y,24,24,'#ffdef744');
        oval(x,y,21,21,'#b3b9eb');oval(x-1,y-1,20,20,'#fffadd');
        for(let i=0;i<12;i++)box(x+11*cos(i*4),y+13*sin(i),2+i%4,1,'#e2d6ef');
        c.globalAlpha=1;
      }
      if(day>1.05){
        if(!lite)for(let i=0;i<13;i++){
          const a=i*.48+.06*t;
          poly('#ffdb7418',sx,sy,sx+150*cos(a),sy+150*sin(a),sx+150*cos(a+.08),sy+150*sin(a+.08));
        }
        oval(sx,sy,24,24,'#ffb064');oval(sx,sy,21,21,'#fffcca');
        if(e>.01){
          glow(sx,sy,41,'#ff4e17',.8);ring(sx,sy,23,23,'#fff099');
          if(!s.kill||s.dt<1.8)oval(sx+(1-e)*50,sy-(1-e)*14,20,20,'#1c1026');
        }
      }
      // Pixel cloud banks at three different velocities
      function mist(begin,end,rate){
        for(let i=begin;i<end;i++){
          const [a,y,r,b]=clouds[i],x=(a+t*rate*(1+b*.021))%490-45;
          const h=round(r*.26);
          oval(x,y,r,h,cloud);oval(x-r*.37,y-3,round(r*.38),h+1,cloud);
          oval(x+r*.35,y-2,round(r*.42),h,cloud);
          oval(x,y+2,r,h,peak);box(x-r-7,y+2,2*r+15,h,peak);
          box(x-r*.6,y-h-3,r*.44,1,horizon);box(x+r,y-1,r*.48,1,cloud);
        }
      }
      c.globalAlpha=level===5?.9:.54;mist(0,13,level===5?8:1.6);c.globalAlpha=1;
      c.blit(hills,0,0);
      c.globalAlpha=level===5?.53:.27;mist(13,23,3.5);mist(23,32,6);c.globalAlpha=1;
    }
    function backdrop(s,day,e){
      const {t,still,lite}=s;
      const key=round(day*24)*32+round(e*24);
      const tick=floor(t*(lite?10:15));
      // Rebuild the distant scenery at its own cadence even during an eclipse.
      // Foreground poses, lighting, wind and projectiles still update on every frame.
      if(tick!==lastTick||lastLite!==lite||still&&key!==last){
        on(vista,()=>skyline(vista,s,day,e,key));
        lastTick=tick;lastLite=lite;
      }
      c.blit(vista,0,0);
      scenery.distance(s,day);
      for(let i=0;i<4;i++){
        const x=110+i*12,y=94-abs(i-2)*4+sin(t+i)*2;
        line(x-3,y+sin(t*4+i)*2,x,y+1,front);line(x,y+1,x+3,y-1,front);
      }
      for(const [x,y] of [[15,64],[54,112],[382,74]]){
        box(x,y,2,171-y,shadow);box(x,y,1,171-y,edge);gem(x,y,2,'#ffc670');
        const cloth=['#a74058','#286090','#974771','#8c162b'][level-4];
        for(let j=1;j<28;j++){
          const v=round(sin(j*.26-t*(level===5?7:3))*j*.12);
          const h=18-floor(j*.24)-(j>18?(j%4)*2:0);
          box(x+j,y+5+v,1,h,cloth);dot(x+j,y+5+v,'#ffc971');
          if(j<18)dot(x+j,y+5+v+h-3,'#ffa854');
          if(j>6&&j<16)box(x+j,y+12+v-round((5-abs(j-11))*.5),1,5-abs(j-11),'#ffdf8d');
        }
      }
      c.blit(floorLayer,0,0,1,level===5?104:118);
      if(day<2.8)for(const x of [10,390,136]){
        box(x-1,154,3,23,shadow);box(x-4,153,9,4,rock);box(x-3,153,7,1,edge);
        c.globalAlpha=clamp(2.8-day);glow(x,147,24,'#ff8a38',.64);
        poly('#ff8638',x-3,152,x+sin(t*8)*4,139,x+4,151);box(x-1,146,3,6,'#ffeb88');c.globalAlpha=1;
      }
      if(level===6)for(const x of [18,36,123,350,375,387]){
        const y=175,h=15+round(14*abs(sin(x)));
        poly('#ab85dd',x-6,y,x-4,y-h+4,x,y-h-9,x+6,y-h+2,x+5,y);
        poly('#98f6ff',x,y-h-8,x+5,y-h+2,x,y);
        line(x-5,y-h+4,x,y-h-8,'#fff9dd');star(x,y-h-7,1,'#ffebbe');
        glow(x,y-h,16,'#ceadff');
      }
      if(level===5&&!still&&day<1.98){
        for(let i=0;i<(lite?20:88);i++){
          const x=(i*79+t*115)%419-9,y=(i*33+t*230)%211;
          line(x,y,x+3,y+7,'#d3f6ff62');
        }
        if(!lite&&t%5.5<.26)fx.bolt(p,146,0,128,125,t,'#c3edff');
      }
    }
    let freezeFrame,heldEvent;
    return function draw(time,ratio,charge,event,still,lite,b){
      const s=fx.sample(level,time,ratio,charge,event,still,lite,b);
      const {impact,entry,fall,kill,cast,strike,shake,recoil}=s;
      // Hold the old silhouette until the eclipse closes. Match resolution is already complete.
      const morph=dragon&&b.morph&&!still&&event?.transition;
      const age=morph?s.dt-1.28:10;
      if(dragon&&kill&&(still||s.dt>=4.28)){dragon.dawn(s);return}
      const frozen=dragon&&kill&&s.dt<1.8;
      if(frozen&&heldEvent===event&&freezeFrame){
        c.data.set(freezeFrame);dragon.dawn(s);return;
      }
      const t=s.t;
      s.pose=SilentLiving.pose(s);
      const before=!still&&impact<0?event?.before:null;
      const phase=age<0?event.before.phase:before?.phase??b.phase;
      const chargeCount=before?.charge??b.charge;
      const armor=age<0?event.before.armor:before?.armor??b.armor;
      const progress=event&&!still?event.previousRatio+(ratio-event.previousRatio)*ramp(impact,0,.62):ratio;
      const day=level-4+1-progress;
      const eclipseProgress=phase===1?.12:phase===2?1:.92;
      const darken=!still&&event?.transition===2?.12+.88*ramp(morph?age:impact,-.52,.24):eclipseProgress;
      const eclipse=level===7?ramp(entry,.12,.38)*(1-fall)*darken:0;
      c.save();if(shake)box(0,0,400,225,'#191628');c.translate(shake,0);
      backdrop(s,day,eclipse);
      scenery.wind(s);
      if(dragon)dragon.atmosphere(s,phase,age);
      const drift=round(16*cos(day*PI/4));
      oval(79+drift,188,24,3,'#0c0c2099');
      // Reserve room for the widest attack pose, shake and recoil. Keep feet pinned.
      const anchor=[277,272,284,280][level-4];
      const zoom=[1,1,.83,.82][level-4];
      if(!kill)oval(anchor+drift,188,61,6,'#0c0c2099');
      const rise=clamp((entry-(level===7?.37:.12))/(level===7?.44:.71));
      const depth=level===6?0:round((1-rise)**2*182);
      if(entry<.6){
        if(level===5||level===7)oval(450-entry*860,99,92,15,'#17132e99');
        if((level===4||level===7)&&entry>.22)for(const x of [212,356]){
          const y=201-30*ramp(entry,.24,.48);
          for(let j=0;j<3;j++)poly(rock,x+j*6,y+13,x+j*6-4,y,x+j*6+6,y-3,x+j*6+6,y+5);
        }
      }
      const x=round(anchor+recoil-strike*12);
      const y=round(187+depth+(level===5?sin(t*2)*5-32*sin(rise*PI):0)+fall*(level===5?154:level===6?0:20));
      const link=before?.link?{part:before.link}:b.link;
      SilentLiving.fortress(p,{...s,b:{...b,charge:chargeCount,link}},x,y,phase);
      if(fall<1&&!(dragon&&kill&&s.dt>=3.64)){
        // Keep the final pose immutable as the sword cleaves it into moving strips.
        if(!dragon||!kill||heldEvent!==event){
          boss.clear();
          on(boss,()=>{
            boss.translate(192,232);
            SilentLibraryBosses.draw(p,boss,level,{...b,t,cast,strike,fall,entry,ratio,phase,armor,charge:chargeCount,
              pose:s.pose,impact:morph?age:impact,transition:event?.transition,still,lite,kick:s.hit?s.kick:0});
          });
          if(dragon)heldEvent=kill?event:null;
        }
        if(reflection)twinStags(s,x,y,link);
        if(dragon&&kill&&s.dt>=1.8)dragon.shatter(s,boss,x-192*zoom,y-232*zoom,zoom);
        else SilentCinematics.show(p,c,s,boss,x-192*zoom,y-232*zoom,zoom);
      }
      if(level===7&&phase===3&&!kill)for(let i=0;i<6;i++){
        for(let j=0;j<8;j++)line(172+i*39+j*3,183+j*5,172+i*39+j*3+sin(j)*8,188+j*5,'#ff893e');
      }
      if(entry<1 && !lite && level!==6)for(let j=0;j<24;j++){
        const f=ramp(entry,.42,.91),u=290+(j%2?1:-1)*(38+j*3)*f;
        box(u,188-70*sin(PI*f)*abs(sin(j)),3,3,j%2?edge:rock);
      }
      fx.combat(p,c,s);
      c.restore();
      if(dragon){
        if(frozen)freezeFrame=c.data.slice();
        if(kill)dragon.dawn(s);
        else if(morph)dragon.change(s,age);
        else if(event?.reflect&&impact>=0)dragon.lens(s,257,.046*s.kick,s.kick);
      }
    };
  }
  return {create};
})();
