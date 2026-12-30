/* Sunlit sea → flooded city → midnight trench → inverted ocean. */
const SilentAbyss=(()=>{
  'use strict';
  const {sin,cos,round,abs,min,max,PI,floor}=Math;
  const dark='#090922',gold='#ffc968',ice='#84ffee',white='#fffadd';
  function create(p,c,level){
    const {layer,on,box,poly,line,oval,star,glow,ring,gem}=p;
    const j=level-8,accent=[ice,'#92faff','#ff8dfa',gold][j];
    const bg=layer(448,252),floorArt=layer(448,252),beast=layer(416,304),cache=new Map();
    const final=j===3?SilentApocalypse.create(p,c):null;
    const ghost=j===1?layer(416,304):null;
    // Fixed across phases. A changing pose must never cause the camera to pump.
    const origin=[311,291,306,309][j],ground=211;
    const zoom=[.9,.67,.79,.71][j],centerY=[127,117,124,121][j];
    bg.opaque=true;
    let seed=828;
    const rnd=n=>(seed=seed*16807%2147483647)%n;
    function cached(key,fn){
      if(!cache.has(key)){
        const a=layer(416,304);
        on(a,()=>{a.translate(208,152);fn()});cache.set(key,a);
      }
      beast.blit(cache.get(key),-208,-152);
    }
    function sky(colors){
      bg.sky(240,colors.map((col,i)=>[i/(colors.length-1),col]));
    }
    function coral(x,y,size,k,color,shade){
      const u=x+k*size,v=y-size;
      line(x,y,u,v,shade,round(size*.25)+1);line(x,y,u,v,color,max(1,round(size*.11)));
      if(size>5){
        coral(u,v,size*.68,k*.4-.57,color,shade);coral(u,v,size*.76,k*.3+.42,color,shade);
      }else box(u,v,2,2,accent);
    }
    function ruin(x,y,w,h,col,lit){
      box(x,y,w,h,col);box(x+2,y,2,h,lit);box(x+6,y,1,h,lit);box(x+w-4,y,1,h,lit);
      for(let i=0;i<3;i++){
        box(x-2-i,y-i*3,w+4+2*i,3,col);box(x-2-i,y-i*3,w+4+2*i,1,lit);
        box(x-1-i,y+h-2*i,w+2*i+2,3,col);
      }
      for(let i=0;i<5;i++)line(x+rnd(w),y+3,x+rnd(w),y+rnd(h),col);
      for(let i=0;i<6;i++)box(x-3+rnd(w+4),y-5,2,3+rnd(18),'#0c474f');
    }
    on(bg,()=>{
      sky([['#324d93','#fb8b7d','#ffdf96','#25acd0','#155572','#112444'],
        ['#68ecd9','#218db1','#19447a','#112448','#060e29'],
        ['#151541','#260d46','#421950','#120f31','#070921'],
        ['#080921','#2a1649','#702568','#dc7064','#401c57','#0d1234']][j]);
      if(j===0){
        glow(132,81,105,gold,.86);oval(132,81,33,33,'#ffcd75');oval(132,81,30,30,white);
        for(let i=0;i<36;i++){
          const x=rnd(480),y=24+rnd(79),w=7+rnd(34);
          oval(x,y,w,3+rnd(4),'#e68183');box(x-w,y+3,w*2,2,'#ffd79b');
          box(x-w-11,y+6,w,1,'#fff2be');
        }
        for(let k=0;k<3;k++)for(let i=0;i<22;i++){
          const x=rnd(490),h=12+rnd(27);
          poly(['#cd7e85','#9f6581','#6e5377'][k],x-52,124,x,126-h+k*8,x+57,124);
        }
        for(let i=0;i<11;i++){
          const x=4+i*7,h=12+rnd(26);
          box(x,122-h,9,h,'#574665');box(x+3,126-h,2,6,gold);
          poly('#7d3e62',x-2,123-h,x+3,107-h,x+10,123-h);
        }
        box(0,122,448,3,white);
        for(let i=0;i<760;i++){
          const x=rnd(448),y=126+rnd(79);
          box(x,y,rnd(23),1,abs(x-120)<rnd(53)?'#ffe8a1':['#45b2c5','#4790b2','#196e95'][i%3]);
        }
      }else{
        for(let i=0;i<620;i++){
          const x=rnd(448),y=rnd(204);
          if(j===3&&i%28===0)star(x,y,1,white);
          else box(x,y,1,1,i%3?'#a5d4fa73':'#ffebbe81');
        }
        if(j===1){
          for(let i=0;i<7;i++){
            const x=i*76;
            oval(x,125,47,72,'#25578a');oval(x,125,33,59,'#1e4774');
            box(x-33,125,66,68,'#1e4774');
            ruin(x+30,98,13,100,'#133660','#296281');
          }
          for(const [x,y,w] of [[-3,55,31],[57,134,22],[174,100,21],[224,70,25],[396,45,31]]){
            ruin(x,y,w,214-y,'#112448','#256281');
          }
          for(let i=0;i<450;i++)box(rnd(448),rnd(29),rnd(30),2,'#92fcee35');
        }else if(j===2){
          glow(259,114,145,'#803398',.6);
          for(let k=0;k<2;k++)for(let i=0;i<27;i++){
            const x=rnd(460),y=115+rnd(89)+k*22;
            poly(k?'#0b0c24':'#201234',x-36,231,x,y,x+9,y-4,x+26,231);
          }
          for(let i=0;i<18;i++){
            const x=rnd(448),y=149+rnd(50);
            box(x,y,2,205-y,'#395b8f');oval(x,y,6,3,'#2372a0');box(x-3,y-2,6,1,ice);
          }
        }else{
          glow(222,90,104,'#ff973c',.55);
          oval(222,90,49,49,'#fff6a9');oval(222,90,46,46,dark);
          for(let i=0;i<5;i++)ring(222,90,95-i*8,10+i*2,i%2?gold:'#ff916c');
          oval(222,89,44,40,dark);
          for(let i=0;i<20;i++){
            const x=rnd(460),y=rnd(107)+35,w=4+rnd(14);
            poly('#161130',x-w,y,x+w,y,x,y+w*2);
            box(x-w,y,w*2,2,'#d58e7d');box(x-w/2,y-23,w,23,'#231533');box(x-w/2,y-23,2,17,'#9d5572');
          }
          for(let i=0;i<8;i++){
            const x=rnd(448);
            box(x,10,4+rnd(11),170,'#f08dd735');
            line(x,11,x,174,'#ffd29c8c');
          }
          box(0,178,448,74,'#291740');for(let i=0;i<400;i++)box(rnd(448),179+rnd(47),rnd(31),1,'#e791bf5c');
        }
      }
      if(j===1||j===2)for(let i=0;i<9;i++){
        const x=rnd(520),d=32+rnd(75);
        poly(j===1?'#95fff32a':'#956aff0d',x,0,x+9,0,x+27-d,200,x-d-7,200);
      }
    });
    on(floorArt,()=>{
      const col=[['#d29575','#795073','#3f2d56'],['#5089a4','#255076','#16274d'],['#6c428f','#362758','#17122c'],['#bb7793','#5c346f','#251940']][j];
      for(let row=0;row<3;row++){
        for(let i=-1;i<12;i++){
          const x=i*42+(row%2)*20,y=205+row*10;
          box(x,y,42,12,dark);box(x+1,y+1,40,9,col[row]);box(x+1,y+1,40,1,col[max(0,row-1)]);
          for(let k=0;k<6;k++)box(x+2+rnd(32),y+2+rnd(7),rnd(7),1,'#150d2b55');
        }
      }
      box(0,228,448,24,dark);box(0,227,448,2,col[0]);box(0,231,448,1,gold);
      for(let x=0;x<456;x+=28){
        poly(col[2],x-12,234,x+12,234,x,254);line(x-12,234,x,246,col[0]);line(x,246,x+12,234,col[0]);
        gem(x,237,3,x%56?gold:accent);
      }
      for(let i=0;i<110;i++)box(rnd(448),204+rnd(7),rnd(7),1,col[1]);
      for(let i=0;i<3;i++)ring(83,ground,44-i*5,9-i*2,i%2?dark:gold);
      if(j===1||j===2)for(const x of [0,24,149,403,429]){
        coral(x,225,x===149?10:10+rnd(15),rnd(5)*.15,j===1?'#ff7c83':'#b952b4',j===1?'#8e3263':'#482067');
      }
    });
    const world=SilentWorlds.create(p,c,level,bg);
    // Bake the spotlight once. Blend both colour pairs in parallel on the
    // opaque scenery, before actors, type and particles are composited.
    const light=j?layer(448,252):null;
    if(light)on(light,()=>{
      box(0,0,448,252,'#070521');
      glow(origin,119,162,j===2?'#ff83ca':gold,.9);
    });
    function spotlight(shift){
      const k=round(210*sin(shift*PI)),a=256-k;
      if(!k)return;
      const dst=c.data,src=light.data,mask=0xff00ff;
      for(let i=0;i<dst.length;i++){
        const x=dst[i],y=src[i];
        const lo=(((x&mask)*a+(y&mask)*k)>>>8)&mask;
        const hi=(((x>>>8)&mask)*a+((y>>>8)&mask)*k)&0xff00ff00;
        dst[i]=lo|hi;
      }
    }
    // Cache the recoloured background for the current seal count, never recolour
    // the text, player, enemies or HUD. The original background stays intact.
    let faded,restored=-1;
    function memorySky(source,n){
      if(n>=3)return source;
      if(!faded){faded=layer(448,252);faded.opaque=true}
      if(restored===n)return faded;
      restored=n;
      const src=source.image.data,out=faded.image.data,f=.1+.3*n;
      for(let i=0;i<src.length;i+=4){
        const gray=(src[i]*3+src[i+1]*6+src[i+2])*.1;
        for(let k=0;k<3;k++)out[i+k]=gray+(src[i+k]-gray)*f;
        out[i+3]=src[i+3];
      }
      return faded;
    }
    function water(t,lite,impact,reverse){
      const amount=lite?12:60;
      if(j===0){
        for(let i=0;i<amount*2;i++){
          const x=i*83%456+sin(t*2+i)*6,y=126+i*17%75+sin(i+t)*2;
          box(x,y,4+i%17,1,abs(x-127)<34?white:'#81daec');
        }
        for(let i=0;i<5;i++){
          const x=184-i*12+sin(t*.65)*24,y=65+i*5;
          line(x-4,y+sin(t*5+i)*3,x,y+2,dark);line(x,y+2,x+4,y+sin(t*5+i)*3,dark);
        }
      }else if(j===3){
        for(let i=0;i<amount;i++){
          const x=i*97%451,y=190-(i*37+t*(4+i%7))%191;
          if(i%10===0)p.book(15+x%418,14+y*.91,5);else box(x,y,1,8,gold);
        }
      }else{
        for(let i=0;i<amount;i++){
          const x=(i*199+sin(i+t)*5)%452,rise=(i*41+t*(6+i%8))%205;
          const y=reverse?rise:204-rise;
          if(i%4===0)ring(x,y,2+i%3,2+i%3,'#94edff78');else box(x,y,1,2,'#afedff96');
        }
        if(j===1)for(let i=0;i<(lite?3:12);i++){
          const x=448-((i*31+t*21+26*impact)%520),y=63+i*7+sin(t*3+i)*8;
          oval(x,y,5,2,'#0e3b61');poly('#0e3b61',x+4,y,x+9,y-3,x+9,y+3);
        }
        if(j===2){
          if(t%11<3){
            const h=round(sin(t%11*PI/3)*10);
            if(h>0){oval(101,68,29,h,'#ae4479');oval(101,68,7,h,dark)}
          }
          for(let i=0;i<(lite?2:7);i++){
            const x=i*65+sin(t+i)*14,y=69+i*12+sin(t*1.5+i)*14;
            oval(x,y,6,5,'#8048be');box(x-6,y+2,13,1,pink);
            for(let u=-1;u<2;u++)line(x+u*3,y+4,x+u*3+sin(i+t)*4,y+11,'#a47ce1');
          }
        }
      }
    }
    const pink='#fbb8fb';
    let pressure=0,trim=false,lastTime=-1;
    return function draw(time,ratio,charge,event,still,lite,b){
      // Only shed background detail after sustained load. Never alter the game
      // clock, input, actor pose, contact or the timing of a transformation.
      const start=performance.now();
      if(time<lastTime||time-lastTime>500){pressure=0;trim=false}
      lastTime=time;
      const s=SilentDepthScenes.sample(time,ratio,charge,event,still,lite,b,level,origin);
      const {t,shake,death,entry,phase,shift}=s;
      if(final&&s.kill&&(still||s.dt>=6.5)){final.threshold(s);return}
      // During the phase shot the shared spotlight replaces large per-actor
      // halos. Keep full-rate poses, silhouettes, foreground shards and text.
      const actors=shift?{...s,lite:true}:s;
      actors.pose=s.pose=SilentLiving.pose(s);
      c.save();if(shake)box(0,0,448,252,dark);c.translate(shake,0);
      const before=!still&&s.impact<0?event?.before:null;
      const state=before?{...b,broken:before.broken,chains:before.chains,beat:before.beat}:b;
      const quiet=trim&&!still||lite;
      world.backdrop({...s,b:state,lite:quiet},source=>memorySky(source,state.broken||0));
      water(t,quiet,s.kick,j===2&&phase===2);
      if(shift&&light)spotlight(shift);
      if(!still&&!shift&&event){
        const active=event.kind==='genesis'||event.reflect||event.judgement;
        const k=active?min(1,s.dt*8)*max(0,min(1,(event.judgement?1.49:.79)-s.dt)*4):0;
        if(k>0)p.fade(.32*min(1,k),()=>box(-4,0,456,252,dark));
      }
      SilentDepthScenes.behind(p,c,s);
      const x=origin+round(s.recoil-s.strike*16+sin(t*1.2)*3);
      const y=round(centerY+sin(t*1.7)*4+s.drop);
      if(final&&s.kill&&final.cut(event)){
        final.sever(s,beast,x-208*zoom,y-152*zoom,zoom);
      }else if(entry>.05&&death<.91){
        beast.clear();
        on(beast,()=>{
          beast.translate(208,152);
          SilentBeasts.draw(p,beast,level,{...actors,b:state,cache:cached,ghost});
        });
        if(s.kick>.35&&s.hit||shift>.28&&shift<.41){
          beast.tint(shift?'#fff0b6bb':'#ffecbc70');
        }
        if(final&&s.kill&&s.dt>=4.7)final.sever(s,beast,x-208*zoom,y-152*zoom,zoom);
        else SilentDepthScenes.reveal(p,c,s,beast,x-208*zoom,y-152*zoom,zoom);
      }
      c.blit(floorArt,0,0,1,110);
      world.combat(quiet?{...s,lite:true}:s);
      if(!quiet&&!actors.lite&&!still&&b.combo>=3)for(const x of [17,165,427])glow(x,199,42,accent,.36);
      SilentLiving.impact(p,s);
      SilentTranscendence.draw(p,c,actors);
      SilentSpellcraftIII.cast(p,c,s);
      if(final&&s.kill)final.eternal(s);
      SilentDepthScenes.front(p,c,s);
      c.restore();
      if(!lite&&!still){
        const cost=performance.now()-start;
        pressure=min(24,max(0,pressure+(cost>15?4:cost<11?-1:0)));
        if(pressure>=16)trim=true;
        if(!pressure)trim=false;
      }
    };
  }
  return {create};
})();
