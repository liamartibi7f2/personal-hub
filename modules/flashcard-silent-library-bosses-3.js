/* The abyssal bestiary. Origin is the centre of the creature, on the native pixel grid. */
const SilentBeasts=(()=>{
  'use strict';
  const {sin,cos,abs,max,min,round,PI}=Math;
  const night='#0c0924',navy='#19153e',violet='#42336d',bronze='#97422f',amber='#dd843c',
    gold='#ffc658',lemon='#fff3b4',white='#fffdeb',aqua='#76ffed',sea='#108790',plum='#8d428f',pink='#ff88dd';
  const shell=[night,'#172347','#244a6b','#32889f','#6ce8d2'];
  const pearl=[night,'#633756','#bd7060','#ffc778','#fff4cf'];
  const moon=[night,'#291a55','#5141a3','#557dea','#a2faff'];
  // A tapered spine with articulated scales. Layer strokes from the silhouette inward.
  const taper=[1,.89,.7,.39,.14];
  function spine(p,pts,pal,scales=false,compact=false){
    for(let j=0;j<pal.length;j++){
      const k=taper[j];
      for(let i=0;i<pts.length;i++){
        const point=pts[i],r=point[2],w=max(1,round(r*k));
        if(r<3&&j>2)continue;
        // Dense rings of scales overlap heavily on the reduced 0.67× twins.
        // Preserve the outline, tips, highlights and all moving scale marks.
        if(compact&&i%2&&w>=6&&j>0)continue;
        p.oval(point[0],point[1]-r*j*.17,w,w,pal[j]);
      }
    }
    if(scales)for(let i=1;i<pts.length-1;i+=3){
      const [x,y,r]=pts[i];
      p.line(x-r*.3,y-r*.6,x+r*.22,y,pal[1]);p.line(x+r*.22,y,x-r*.18,y+r*.5,pal[1]);
      p.line(x-r*.24,y-r*.59,x+r*.22,y-1,pal[4]);
      p.box(x+2,y+1,2,2,pal[3]);
    }
  }
  function eye(p,x,y,r,col,t,angry=0,open=1){
    const h=max(1,round(r*(.63+.16*angry)*open*(t%5>4.89?.23:1)));
    const gaze=round(r*(.08*sin(t*1.7)-.1-.06*angry));
    p.oval(x,y,r+3,h+3,night);p.oval(x,y,r+1,h+1,gold);p.oval(x,y,r,h,night);
    if(h<2){p.line(x-r,y,x+r,y,gold);return}
    p.oval(x+gaze,y,round(r*.63),h,col);
    if(r>=10){
      for(let i=0;i<16;i++){
        const a=i*PI/8+t*.4;
        p.line(x+gaze+cos(a)*r*.38,y+sin(a)*h*.62,x+gaze+cos(a)*r*.58,y+sin(a)*h*.91,i%2?amber:lemon);
      }
    }
    p.oval(x+gaze,y,max(1,round(r*(.21-.09*angry))),h,night);
    p.box(x+gaze-2,y-h+1,3,2,white);
    if(r>=10)p.star(x+r*.4,y-h*.5,2,white);
  }
  function spire(p,x,y,r,color){
    p.poly(night,x-r,y,x-r*.68,y-r*2,x,y-r*4,x+r*.68,y-r*2,x+r,y);
    p.poly(color,x-r+2,y,x-r*.58,y-r*2,x,y-r*4+2,x+1,y);
    p.line(x,y-r*4,x-r*.64,y-r*2,lemon);p.box(x-r,y-2,r*2,2,amber);
    p.box(x-1,y-r*1.8,2,r,gold);
  }
  function nautilus(p,c,s){
    const {t,cast,strike,b}=s,{poly,box,line,oval,gem,ring,star}=p;
    const reach=14*strike+7*cast;
    const {pose}=s;
    function arm(i,front){
      const arr=[];
      for(let j=0;j<=47;j++){
        const f=j/47,a=f*(5.4+i*.34)+i*2.3+t*1.84;
        arr.push([-31+f*(i*45-116-reach)+sin(a)*19*f,24+f*(26+i*1.4)+sin(a+1.6)*f*17,13*(1-f)+2]);
      }
      spine(p,arr,front?shell:[night,'#182145','#223561','#264f70','#4393a1'],false,true);
      if(s.phase===2){
        for(let k=4;k<47;k+=4){
          const [u,v,r]=arr[k];
          star(u,v-r*.55,sin(t*5+k*.31)>0?2:1,k%8?white:aqua);
        }
      }
      if(front)for(let j=3;j<43;j+=5){
        const [x,y,r]=arr[j];oval(x,y+r*.48,2,2,bronze);box(x-1,y+r*.48-1,2,2,gold);
      }
    }
    for(let i=1;i<6;i+=2)arm(i,false);
    // Ridged coral spines behind the archive.
    for(let i=0;i<12;i++){
      const a=-2.6+i*.32,x=23+cos(a)*68,y=-7+sin(a)*65;
      const u=x+cos(a+.22)*(17+i%3*6),v=y+sin(a+.22)*(17+i%3*6);
      poly(night,x-9,y+9,u,v,x+10,y-2);poly(amber,x-5,y+4,u,v+3,x+8,y-2);
      line(x,y,u,v,lemon,2);
    }
    s.cache('shell',()=>{
      oval(24,-8,79,73,night);oval(24,-8,75,70,bronze);
      oval(24,-9,73,68,amber);oval(24,-9,71,66,navy);
      // Wedges of leather-bound books along a logarithmic scroll.
      for(let i=0;i<15;i++){
        const a=-.53-i*.17,b=a-.15;
        const tip=(k,r)=>[24+cos(k)*r,-9+sin(k)*r*.93];
        poly(['#1d777e','#8a3754','#534582'][i%3],...tip(a,70),...tip(b,70),...tip(b,36),...tip(a,36));
        line(...tip(a,69),...tip(a,37),amber,2);
        for(const r of [44,61,65])line(...tip(a,r),...tip(b,r),gold);
      }
      let a=-.55;
      for(let j=0;j<79;j++){
        const r=71*Math.exp(-j*.023),w=r*.47,d=.187;
        const xy=(u,v)=>[24+cos(u)*v,-9+sin(u)*v*.93];
        const color=['#127783','#b84a40','#31427c','#a74756','#087b81','#674178'][j%6];
        poly(color,...xy(a,r),...xy(a+d-.016,r-1),...xy(a+d-.016,w),...xy(a,w));
        for(const k of [.52,.64,.89,.98])line(...xy(a,r*k),...xy(a+d,r*k),k===.98?lemon:amber);
        line(...xy(a,w),...xy(a,r),night);
        if(j<34)line(...xy(a+.08,r*.81),...xy(a+.08,r*.88),gold,2);
        a+=d;
      }
      ring(24,-9,74,69,gold);
      for(let i=0;i<15;i++)gem(24+cos(i*.419)*74,-9+sin(i*.419)*69,3,i%3?aqua:gold);
    });
    // The archive has two counter-rotating tracks. Runes mark past successes
    // without exposing the answer while a recall is pending.
    const words=b.words||[],recall=b.echo||s.event?.before?.echo&&s.impact<.65;
    const slot=s.event?.before?.echo&&s.impact<.65?s.event.before.echoSlot:b.echoSlot;
    for(let j=0;j<8;j++){
      const a=t*.76+j*PI/4;
      star(24+cos(a)*42,-9+sin(a)*40,2,gold);
      const u=24+cos(a-t*1.35)*55,v=-9+sin(a-t*1.35)*51;
      if(j<words.length){
        const active=recall&&j===(slot??max(0,words.length-3))%8;
        oval(u,v,8,8,night);ring(u,v,7,7,active?white:gold);
        const word=words[words.length-1-(words.length-1-j)%8];
        p.text('ΔΨΩΣ◇✦'[word.charCodeAt(0)%6],u,v+4,active?pink:aqua,10);
        if(active)ring(u,v,11+round(sin(t*6)*3),11,pink);
      }else gem(u,v,2,amber);
    }
    if(s.death>.1){
      const spread=SilentLiving.ease((s.death-.1)/.48);
      for(let i=0;i<9;i++){
        const a=i*.696+t*.42,r=24+spread*62;
        const x=24+cos(a)*r,y=-9+sin(a)*r*.8;
        p.book(x,y,5);star(x,y-8,2,aqua);
      }
    }
    if(recall)for(let j=0;j<2;j++){
      const r=round(22+((t*32+j*19)%38));
      ring(24,-9,r,r-2,'#a9ffefbc');
    }
    if(!s.lite)p.glow(24,-9,34,aqua,.55);
    if(s.phase===2){
      const f=s.shift?SilentLiving.ease((s.shift-.405)/.38):1;
      for(let j=0;j<7;j++){
        const a=j*PI*2/7,u=24+cos(a)*62,v=-9+sin(a)*59;
        line(24,-9,24+cos(a+.18)*32,-9+sin(a+.18)*32,night,4);
        line(24+cos(a+.18)*32,-9+sin(a+.18)*32,u,v,aqua,2);
        eye(p,u,v,6,j%2?pink:gold,t+j,.2,.76+.24*sin(t*2+j));
      }
      const r=round(12+19*f);
      oval(24,-9,r,r,night);ring(24,-9,r,r,lemon);
      for(let i=0;i<14;i++){
        const a=i*2.4+t,r=9+f*i;
        star(24+cos(a)*r,-9+sin(a)*r,2,i%2?pink:aqua);
      }
      eye(p,24,-9,round(8+12*f),aqua,t,.6,pose.open);
    }else{gem(24,-9,12,aqua);star(24,-10,4,white)}
    for(let i=0;i<b.chains;i++)line(22,-5,25+i*14,54-i*5,night,2);
    for(let i=0;i<6;i+=2)arm(i,true);
    c.save();c.translate(round(pose.recoil*8-cast*3),round(pose.breath*3));
    // Armoured cephalopod head, golden antlers and folded beak.
    poly(night,-94,11,-80,-22,-48,-43,-9,-26,6,15,-19,47,-65,53,-84,39);
    poly(shell[2],-90,10,-77,-21,-46,-39,-14,-23,1,11,-21,39,-61,48,-80,37);
    poly(sea,-88,10,-70,-18,-47,-36,-18,-20,-45,-2,-55,28);
    for(let i=0;i<4;i++){
      const x=-40+i*11,y=11-i*6;
      poly(night,x,y,x+29,y-11,x+16,y+10,x-1,y+19);
      poly(shell[3],x+1,y+1,x+26,y-9,x+14,y+8,x,y+15);line(x,y,x+25,y-10,gold);
    }
    for(const [x,y] of [[-76,-13],[-45,-26]]){
      const pts=Array.from({length:29},(_,i)=>[x-i*.78+sin(i*.23)*8,y-i*1.8,10-i*.33]);
      spine(p,pts,pearl);
      line(x-7,y-19,x+11,y-40,amber,4);line(x-8,y-20,x+11,y-40,lemon);
    }
    poly(night,-85,20,-110,30,-98,55,-87,44,-58,35);
    poly(amber,-84,22,-106,31,-99,47,-92,36,-65,33);line(-106,30,-82,22,lemon,2);
    poly(gold,-97,8,-70,-15,-45,-17,-68,-8,-85,17);
    eye(p,-69,10,15,recall?pink:aqua,t,pose.alert,pose.open);
    gem(-47,-12,6,gold);line(-67,30,-47,26,gold,2);c.restore();
  }
  const solarRage=[night,'#25182d','#4a2535','#ae382a','#ffdc87'];
  const lunarRage=[night,'#1e093a','#452678','#9650be','#caffff'];
  function dragon(p,c,s,id,x,y){
    const {t,phase,strike}=s,{poly,line,oval,gem}=p;
    const rage=phase===2, pal=rage?(id?lunarRage:solarRage):id?moon:pearl,light=rage?(id?gold:'#fff8a1'):id?aqua:lemon;
    const focus=s.b.target===id;
    const wave=t*(rage?3:id?1.67:2.1)+id*PI;
    const flinch=s.event?.target===id?s.pose.recoil:0;
    const body=[];
    for(let j=0;j<=82;j++){
      const f=j/82;
      body.push([j*2.15,6+sin(f*7.3+wave)*(rage?26:17)+sin(f*4)*6,2+15*(1-f*f)]);
    }
    p.on(c,()=>{
      c.translate(round(x-17*strike+flinch*11),round(y+flinch*5));
      const [u,v]=body[82];
      for(const d of [-1,1]){
        poly(night,u-5,v,u+15,v+23*d,u+3,v+6*d,u-16,v+16*d);
        poly(pal[3],u-5,v,u+13,v+20*d,u+2,v+4*d,u-12,v+14*d);
        line(u-3,v,u+14,v+20*d,light);
      }
      for(let i=10;i<75;i+=4){
        const [a,h,r]=body[i];
        poly(pal[1],a-6,h-r*.6,a+13,h-r*1.9,a+4,h);
        line(a-4,h-r*.6,a+12,h-r*1.9,light);
      }
      for(const side of rage?[-1,1]:[id?1:-1]){
        for(let j=0;j<8;j++){
          const a=29+j*4,h=body[15+j*2][1],w=55+22*sin(j*.6);
          const q=a+w,z=h+side*((rage?76:40)-j*3+sin(wave)*10);
          poly(night,a-6,h,q,z,q-25,z+side*12,a+13,h+side*13);
          poly((rage&&side===(id?-1:1)?id?pearl:moon:pal)[3],a-4,h,q-3,z,q-25,z+side*8,a+12,h+side*11);
          line(a,h,q,z,light,2);
        }
      }
      spine(p,body,pal,true,s.lite);
      for(let i=3;i<74;i+=5){
        const [m,n,r]=body[i],glint=sin(wave*2-i*.23);
        const accent=rage&&i%2?(id?gold:aqua):light;
        line(m-2,n-r*.6,m+5,n-r*.16,accent,2);
        if(glint>.8)p.star(m,n-r*.58,2,white);
      }
      c.translate(-4,round(body[0][1]));
      for(let j=0;j<4;j++){
        const a=6+j*5,d=-17-j*5;
        poly(night,-14,-7,a,d,50+j*6,d-8,25,-3,40,1,7,9);
        poly(pal[3],-10,-6,a,d+3,48+j*6,d-7,20,-1,32,1,6,6);
        line(a,d,50+j*6,d-8,light);
      }
      poly(night,-48,1,-25,-6,-12,-22,11,-18,18,4,-7,20,-46,18);
      poly(pal[3],-45,3,-24,-4,-11,-19,8,-15,15,3,-9,14,-42,13);
      poly(pal[4],-44,3,-14,-10,-24,0,-39,7);
      poly(night,-46,9,-21,7,-8,3,-15,10,-39,15);
      for(let j=0;j<4;j++)poly(white,-39+j*6,8,-37+j*6,14,-35+j*6,7);
      line(-43,17,-18,16,light,2);line(-18,16,9,6,light);
      for(let j=0;j<3;j++){
        const a=-17+9*j;
        poly(amber,a,-12,a+17,-39+j*3,a+8,-16,a+17,-12);
        line(a,-13,a+17,-39+j*3,lemon,2);
      }
      for(let j=0;j<5;j++){
        line(3+j*6,-12-j*3,24+j*7,-21-j*3,pal[2],2);
        line(3+j*6,-13-j*3,24+j*7,-22-j*3,light);
      }
      if(rage){
        for(const side of [-1,1]){
          const d=side*18;
          poly(id?plum:bronze,-15,d*.4,5,d*2.35,22,d*1.7,-3,d);
          line(-15,d*.4,5,d*2.35,light,2);line(5,d*2.35,22,d*1.7,white);
        }
        for(let j=9;j<73;j+=5){
          const [a,h,r]=body[j];
          line(a-4,h-r*.6,a+3,h+3,light,2);
          line(a+3,h+3,a-1,h+r*.83,id?aqua:white);
        }
      }
      eye(p,-13,-4,6,rage?(id?gold:'#ff4055'):id?pink:gold,t,focus?.9:.16,s.pose.open);
      if(focus&&!rage){
        for(const d of [-1,1])line(-47,0,-54,d*6,light,2);
        p.star(-53,0,2,white);
      }
      gem(3,-14,4,light);
      for(let j=0;j<2;j++){
        const pts=Array.from({length:32},(_,i)=>[-40-i*.8,6+j*5+i*.68+sin(wave+i*.2)*i*.5,1]);
        for(let i=1;i<pts.length;i++)line(pts[i-1][0],pts[i-1][1],pts[i][0],pts[i][1],light);
      }
    });
  }
  function twins(p,c,s){
    if(s.b.storm&&s.phase===1){
      for(let i=0;i<5;i++){
        const r=23+i*14;
        p.ring(18+sin(s.t*4+i)*9,-10+i*6,r,5+i,i%2?gold:aqua);
        p.star(18+r*cos(s.t*5+i),-10+i*6+sin(s.t*5+i)*(5+i),2,white);
      }
    }
    for(let id=0;id<2;id++){
      const health=s.kill&&s.event?.previousPair?s.event.previousPair:s.b.pair;
      if(!health[id]&&s.phase!==1)continue;
      const w=s.t*(s.phase===1?.94:1.64)+id*PI;
      const pause=s.shift&&s.shift<.405?sin(s.shift/.405*PI):0;
      const glide=id?sin(w):Math.tanh(1.7*sin(w));
      const x=-55+glide*21-(id===s.b.target?6:0);
      const y=s.phase===2?-5:((id?1:-1)*(34-pause*8)+sin(w*2)*5);
      c.save();
      // Composite the vanishing twin once. Repeated translucent strokes on
      // overlapping scales otherwise make its silhouette nearly opaque.
      if(pause&&!health[id]){
        const ghost=s.ghost;
        ghost.clear();
        p.on(ghost,()=>{ghost.translate(208,152);dragon(p,ghost,s,id,x,y)});
        c.globalAlpha=1-pause*.84;
        c.blit(ghost,-208,-152);
        c.restore();
        continue;
      }
      if(s.phase===2){
        const fire=id?gold:aqua;
        if(id){
          for(let j=0;j<3;j++){
            const u=(j-1)*57;
            p.oval(u,-73,23,23,aqua);p.oval(u+6,-78,22,22,night);p.ring(u,-73,25,25,plum);
          }
        }else{
          p.oval(13,-57,41,41,night);p.ring(13,-57,43,43,gold);
          for(let i=0;i<22;i++){
            const a=i*PI/11+s.t;
            p.poly(i%2?amber:gold,13+cos(a)*42,-57+sin(a)*42,13+cos(a+.22)*56,-57+sin(a+.22)*56,13+cos(a+.12)*41,-57+sin(a+.12)*41);
          }
        }
        for(let k=0;k<2;k++){
          p.ring(7,-3,86+k*6,78+k*4,fire);
          for(let i=0;i<9;i++){
            const a=s.t*.7+i*PI/4.5+k*.3;
            p.gem(7+(86+k*6)*cos(a),-3+(78+k*4)*sin(a),k?4:2,k?fire:white);
          }
        }
        if(!s.lite)p.glow(7,0,92,fire,.42);
      }
      dragon(p,c,s,id,x,y);c.restore();
    }
  }
  function conductor(p,c,s){
    const {box,line,oval,poly,gem,ring,star}=p,{phase,t,strike,cast,b}=s;
    const fury=phase===2,neon=fury?'#ff699f':pink,cold=fury?gold:aqua;
    const beat=b.order?.[b.beat]??b.beat??0;
    const w=t*(fury?-2.55:1.6);
    const gesture=sin(w*2)*(.45+beat*.27)+cast*.7;
    const fan=s.shift?SilentLiving.ease((s.shift-.41)/.42):1;
    if(!s.lite)p.glow(0,-14,120,plum,.62);
    if(fury){
      // The broken halo unfolds into two fans of organ pipes.
      for(const side of [-1,1])for(let i=0;i<9;i++){
        const x=(49+(18+i*6)*fan)*side,y=(-91+i*7+round(sin(w+i)*6))*fan,z=side*(28+i*6);
        poly(night,z,43,x-6,y,x,y-9,x+6,y,z+side*12,53);
        poly('#9e2857',z,42,x-4,y,x,y-7,x+4,y,z+side*8,53);
        line(x,y,z,37,gold,2);gem(x,y+1,4,i%2?neon:lemon);
      }
    }
    for(let i=0;i<12;i++){
      const a=i*PI/6+w*.22;
      for(let j=0;j<6;j++){
        const d=a+j*.063;
        line(cos(d)*82,-15+sin(d)*76,cos(d+.064)*82,-15+sin(d+.064)*76,j%3?neon:gold,2);
      }
      gem(88*cos(a),-15+82*sin(a),i%3?2:4,cold);
    }
    for(let j=0;j<12;j++){
      const x=(j-5.5)*10,h=49+sin(j*4)*17;
      let u=x,v=-13;
      for(let i=0;i<=32;i++){
        const f=i/32,a=w*1.4-i*.19+j;
        const q=x*(1+f*.77)+sin(a)*f*25,r=-13+f*(h+21)+sin(a*.8)*f*10;
        line(u,v,q,r,plum,4);line(u+1,v,q+1,r,j%3?neon:cold,1);
        if(i%7===6)box(q,r,2,3,white);
        u=q;v=r;
      }
      if(j%3===1)gem(u,v,4,cold);
    }
    for(const side of [-1,1]){
      for(let j=fury?0:1;j<(fury?3:2);j++){
        const a=side*21,k=side*(51+j*8),h=-7+j*19+sin(w+j)*9;
        const u=side*(81+j*9+strike*17+gesture*4),v=-34+j*33+cos(w+j)*9-cast*8-gesture*(j===beat?16:4);
        for(const [x,y,m,n] of [[a,j*6,k,h],[k,h,u,v]]){
          line(x-3,y-3,m-3,n-3,night,8);line(x-2,y-2,m-2,n-2,plum,6);
          line(x-1,y-2,m-1,n-2,lemon,2);line(x,y+1,m,n+1,neon);
        }
        gem(k,h,5,cold);gem(u,v,4,gold);
        for(let i=0;i<4;i++){
          const tip=v-14+i*2+sin(w*3+i+j)*4+gesture*3;
          line(u,v,u+i*3*side,v-7,white,2);
          line(u+i*3*side,v-7,u+(i*4-2)*side,tip,neon,2);
          if(j===beat)box(u+(i*4-2)*side,tip,2,2,white);
        }
        if(j===1||fury){
          const tip=u-side*(18+gesture*12),high=v-(fury?20:36)+gesture*5;
          line(u,v,tip,high,lemon,2);star(tip,high,j===beat?5:3,cold);
          if(fury)line(tip+side*4,high-4,tip+side*13,high-14,neon,2);
        }
      }
    }
    // Cathedral bell, stained glass ribs and a visible suspended skeleton.
    const pulse=round(sin(w*2)*4);
    oval(0,-24,68+pulse,53-pulse,night);oval(0,-26,65+pulse,50-pulse,'#40226d');
    oval(-1,-32,61+pulse,42-pulse,'#6833a4');oval(-6,-38,53+pulse,34-pulse,'#884bd2');
    oval(-12,-49,34,15,'#b468dc');oval(-21,-51,16,6,'#dc9aef');
    for(let j=-4;j<=4;j++){
      const x=j*(14+pulse*.23),y=-20+abs(j)*2;
      poly('#211544',x-10,y,x-8,-40,x,-59+abs(j)*5,x+8,-40,x+9,y);
      poly('#432073',x-7,y,x-6,-37,x,-52+abs(j)*5,x+6,-37,x+7,y);
      line(x,-57+abs(j)*5,x-8,-37,cold);line(x,-57+abs(j)*5,x+8,-37,neon);
      const active=(j+4)%3===beat;
      const bend=active?sin(w*8+j)*4:0;
      line(x,-50+abs(j)*5,x+bend,-34,active?white:plum);
      line(x+bend,-34,x,-16,active?white:plum);
      gem(x+bend,-33,active?5:3,active?white:neon);
    }
    for(let i=-7;i<=7;i++){
      const x=i*9,y=-7+round(9*cos(i*.43))+pulse;
      oval(x,y,8,6,navy);oval(x,y,7,4,neon);box(x-4,y-1,7,2,white);
      if(i%2===0)line(x,y+4,x,y+15,cold);
    }
    c.save();c.translate(round(gesture*2+s.pose.recoil*5),round(s.pose.breath*2));
    oval(0,-15,20,24,night);
    poly('#bd91bb',-14,-20,-9,-35,7,-35,15,-23,11,-12,7,-9,6,1,-6,1,-8,-8,-13,-10);
    poly(lemon,-13,-21,-7,-32,5,-33,6,-23,1,-18,-4,-9,-10,-11);
    for(const side of [-1,1]){
      oval(6*side,-16,5,6,night);star(6*side,-16,beat+1,neon);
      for(let k=0;k<5;k++){
        const x=side*(23-k*3),y=4+7*k;
        line(0,y,x,y-5,night,4);line(x,y-5,x*.6,y+4,night,4);
        line(0,y,x,y-5,lemon,2);line(x,y-5,x*.6,y+4,neon,2);
      }
    }
    for(let i=0;i<6;i++)box(-7+i*3,-7,2,6,night);
    if(fury)for(let i=-2;i<=2;i++){
      const u=i*14,v=-61+abs(i)*4;
      spire(p,u,v,9-abs(i),gold);gem(u,v-5,4,neon);
    }
    spire(p,0,-34,8,gold);gem(0,-32,5,cold);
    line(0,0,0,45,lemon,2);
    if(fury){
      oval(0,15,16,16,navy);ring(0,15,16,16,gold);
      for(let j=0;j<12;j++)star(13*cos(j*PI/6),15+13*sin(j*PI/6),1,gold);
      for(const a of [w,w*4])line(0,15,11*cos(a),15+11*sin(a),white,2);
    }else gem(0,15,round(9+sin(w*3)*2),neon);
    if(!s.lite)p.glow(0,14,24,neon,.82);
    c.restore();
    for(let i=0;i<3;i++){
      const x=(i-1)*26,y=54+sin(w+i)*4;
      ring(x,y,9,9,i===b.beat?white:plum);p.text(['♩','♪','♫'][i],x,y+5,i===b.beat?cold:neon,14);
    }
  }
  function whale(p,c,s){
    const {poly,box,line,oval,star,gem}=p,{t,cast,b}=s;
    const rise=sin(t*1.65)*14;
    for(const d of [-1,1]){
      const y=rise+52*d;
      poly(night,59,2,88,rise,101,y,136,y+6*d,122,rise+9*d,111,rise,81,rise-9*d);
      poly(violet,76,1,98,rise+6*d,103,y-d*5,131,y,114,rise+6*d);
      line(107,y,130,y+4*d,gold,2);line(98,rise,107,y,aqua);
      for(let i=0;i<4;i++)line(94,rise,111+i*5,y-d*i*6,'#9179cd');
    }
    s.cache('whale',()=>{
      for(let i=0;i<13;i++){
        const x=-88+i*12,y=-30-abs(sin(i))*11;
        spire(p,x,y,round(5+abs(cos(i*5))*8),violet);
        box(x-7,y-3,15,12,navy);box(x-6,y,10,1,gold);
      }
      poly(night,-135,-5,-116,-30,-77,-47,-7,-46,57,-28,98,-6,99,17,55,25,2,52,-70,64,-109,56,-131,36);
      poly('#333067',-130,-4,-114,-26,-70,-44,-8,-43,49,-25,94,-5,96,12,43,21,-4,44,-72,58,-110,49,-127,31);
      for(let j=0;j<3;j++)for(let i=0;i<9;i++){
        const x=-114+i*22+j*4,h=-36+abs(i-3)*5+j*17;
        poly(night,x,h,x+22,h-4,x+31,h+9,x+9,h+17);
        poly(j===1?'#4d4982':'#40376c',x+3,h,x+21,h-2,x+28,h+8,x+9,h+14);
        line(x,h,x+20,h-4,j===0?'#ffde89':'#8e82c5');
        if(i%2===0)gem(x+14,h+4,3,gold);
      }
      poly(night,-135,2,-91,7,-39,0,15,-3,-30,34,-88,52,-126,42);
      poly('#180d37',-131,8,-90,13,-37,6,-6,4,-35,29,-89,48,-123,39);
      for(let i=0;i<60;i++)box(-119+i*53%86,15+i*13%16,1+i%2,1,i%3?pink:gold);
      for(let j=0;j<11;j++){
        const x=-127+j*10,h=6+sin(j*.45)*5;
        poly(lemon,x,h,x+6,h+1,x+2,h+8+j%4);
        if(j<8)poly('#cf91aa',x,41-j,x+6,42-j,x+4,33-j);
      }
      line(-130,43,-95,55,gold,3);line(-95,55,-33,38,gold,3);
      line(-128,41,-98,51,lemon);
    });
    for(let j=0;j<6;j++)eye(p,-103+j*19,-9-11*sin(j*.6),j===2?9:5,gold,t,cast);
    // The bound eye stays in the armoured whale until its chains come off.
    const close=s.shift?SilentLiving.ease(s.shift/.32):0;
    for(let i=0;i<16;i++){
      const a=i*PI/8+t*.44;
      gem(32+cos(a)*33,-2+sin(a)*27,i%2?2:3,i%3?gold:aqua);
    }
    eye(p,32,-2,26,gold,t,s.pose.alert,s.pose.open*(1-close));
    if(close)for(const d of [-1,1])hand(p,32+d*(69-close*55),12-close*17,d,t,close);
    for(let i=0;i<3-b.chains;i++){
      for(let j=0;j<14;j++){
        const x=-69+56*i+j*3,y=-44+j*7+sin(t+j*.3)*4;
        oval(x,y,5,6,night);oval(x,y,j%2?4:2,5,amber);box(x-1,y-2,2,5,navy);box(x-2,y-5,3,2,lemon);
      }
    }
    const y=75+sin(t*2)*10;
    poly(night,-15,14,30,17,76,y-10,40,y,12,y-12);
    poly(violet,-11,18,27,20,69,y-12,38,y-4,15,y-17);
    for(let j=0;j<5;j++)line(-3+j*6,22,20+j*10,y-16+sin(j)*5,j===0?gold:'#968bdd',2);
    star(-85,24,round(3+cast*6),aqua);
  }
  function hand(p,x,y,side,t,grip=0){
    const {poly,line,gem}=p;
    poly(night,x-17,y-4,x+18,y-3,x+11,y+17,x+18*side,y+34,x-8*side,y+33,x-16,y+13);
    for(let i=0;i<5;i++){
      const u=x+(i-2)*7,v=y-13-10*cos(i-2)+grip*12+sin(t*2+i)*3;
      const k=u+(i-2)*4+sin(t+i)*4-side*grip*9;
      const tip=v-11+grip*16;
      line(u-3,y,k-3,v,night,7);line(k-3,v,k-side*6,tip,night,7);
      line(u-2,y,k-2,v,violet,4);line(k-2,v,k-side*6,tip+1,gold,2);
      gem(u,v+6,2,pink);
    }
    eye(p,x,y+6,7,gold,t);
  }
  function seraph(p,c,s){
    const {t,cast,b}=s,{poly,oval,line,ring,gem,star}=p;
    for(let i=0;i<4;i++)ring(0,-26,63+i*3,63+i*3,i%2?bronze:gold);
    for(let i=0;i<18;i++)gem(73*cos(i*PI/9+t*.3),-26+73*sin(i*PI/9+t*.3),4,i%2?lemon:pink);
    for(const d of [-1,1]){
      const col=d===-1?lemon:'#ae8aec',shadow=d===-1?'#c47356':'#342967';
      // Three pairs unfurl from the shoulder. Primaries lag the leading edge.
      for(let i=2;i>=0;i--){
        const open=s.shift?SilentLiving.ease((s.shift-.41-i*.065)/.33):1;
        const a=-.93+i*.72+sin(t*2+i*.63)*.15-(1-open)*.7;
        const len=(132-i*9+s.pose.alert*5-s.pose.recoil*18)*(.38+.62*open);
        for(let j=0;j<10;j++){
          const f=a+j*.057+sin(t*3-j*.32)*.032;
          const x=d*(12+cos(f)*(len-j*4)),y=-19+i*11+sin(f)*(len*.69-j*3);
          const u=d*(19+j*2),v=-24+i*12+j;
          poly(night,d*8,-21+i*11,x,y,x-d*21,y+16,u,v+9);
          poly(shadow,d*10,-21+i*11,x-d*3,y+2,x-d*22,y+14,u,v+8);
          poly(col,u,v,x-d*5,y+3,x-d*27,y+10,u+d*14,v+6);
          line(u,v,x,y,j%2?gold:white);
          if(j%3===0){
            const q=(1+sin(t*1.8-j*.4+i))*.44;
            star(u+(x-u)*q,v+(y-v)*q,2,white);
          }
        }
      }
      for(let i=0;i<2;i++){
        const x=d*(53+i*19),y=-5+i*38+sin(t*2+i)*7;
        line(0,i*12,x*.62,y+15,night,10);line(x*.62,y+15,x,y,night,9);
        line(0,i*12,x*.62,y+15,shadow,6);line(x*.62,y+15,x,y,gold,4);
        gem(x*.62,y+15,6,col);p.book(x,y,16);
        if(b.mode==='pair'&&b.target===Number(d>0))star(x,y-12,5,aqua);
      }
      poly(night,0,-32,33*d,-14,18*d,22,47*d,86,0,69);
      poly(shadow,0,-27,29*d,-12,13*d,19,41*d,80,0,60);
      poly(col,0,-23,19*d,-11,8*d,21,28*d,64,0,58);
      line(11*d,15,32*d,74,gold,2);line(3*d,24,13*d,61,white);
    }
    oval(0,-34,23,28,night);
    poly(gold,-17,-43,0,-62,17,-43,13,-26,0,-12,-13,-26);
    poly(amber,0,-55,15,-42,12,-28,0,-15);
    for(const d of [-1,1]){
      poly(night,2*d,-32,14*d,-42,10*d,-33,4*d,-29);
      line(4*d,-33,10*d,-36,white);
      poly(gold,6*d,-50,31*d,-73,18*d,-41);
      line(10*d,-50,31*d,-73,white);
    }
    gem(0,-47,6,pink);gem(0,4,11,aqua);line(0,14,0,65,gold,2);
    star(0,4,round(4+cast*7),white);
  }
  function voidGod(p,c,s){
    const {t,cast,b}=s,{line,oval,ring,gem,star}=p;
    if(!s.lite)p.glow(0,-4,133,'#f13e94',.6);
    for(let i=0;i<26;i++){
      const a=i*PI/13+t*.14,r=90+sin(i*5+t)*19;
      line(0,-4,r*cos(a),r*sin(a),i%2?plum:gold,2);
    }
    oval(0,-3,81,81,night);
    for(let j=0;j<6;j++)ring(0,-3,81-j*2,81-j*2,[gold,amber,lemon,night,plum,gold][j]);
    for(let i=0;i<36;i++){
      const a=i*PI/18-t*.41;
      gem(75*cos(a),-3+75*sin(a),i%3?2:5,i%3?pink:gold);
    }
    for(let i=b.broken||0;i<3;i++){
      const a=i*PI/3+t*.28;
      let x=0,y=0;
      for(let j=0;j<=72;j++){
        const u=cos(j*PI/36)*116,v=sin(j*PI/36)*37;
        const m=u*cos(a)-v*sin(a),n=(v*cos(a)+u*sin(a))*.78-4;
        if(j>0)line(x,y,m,n,i%2?gold:'#ee86e9');
        if(j===22)gem(m,n,7,white);
        x=m;y=n;
      }
    }
    oval(0,-3,55,45,night);
    for(let i=0;i<52;i++){
      const a=i*2.4+t*.32,r=42+i%26;
      if(i%7===0)star(r*cos(a),r*sin(a)-3,1,white);
      else p.box(r*cos(a),r*sin(a)-3,2,1,i%3?gold:pink);
    }
    for(const d of [-1,1])for(let i=-3;i<=3;i++){
      const a=i*.24,r=36+cos(i)*4;
      const u=48*sin(a),v=d*r*cos(a)-3;
      line(u,v,u*1.29,v*1.45,i%2?amber:gold,2);
      gem(u*1.29,v*1.45,3,pink);
    }
    // Lost faces are caught between the outer rings of the final iris.
    for(let j=0;j<6;j++){
      const a=j*PI/3-t*.27,u=cos(a)*60,v=sin(a)*56-4;
      oval(u,v,9,12,violet);line(u-6,v-4,u,v,lemon,2);
      line(u+6,v-4,u,v,lemon,2);p.box(u-1,v+3,3,5,night);
    }
    const grasp=s.kill?SilentLiving.ease((s.dt-3.4)/1.38):0;
    const shut=s.kill?SilentLiving.ease((s.dt-4.25)/.53):0;
    eye(p,0,-4,46,gold,t,s.pose.alert,(1-shut)*(1-.52*s.pose.recoil));
    if(shut<.45)for(let i=0;i<24;i++){
      const a=i*PI/12+t*.18;
      line(21*cos(a),-4+23*sin(a),27*cos(a),-4+27*sin(a),i%2?amber:lemon);
    }
    for(const d of [-1,1]){
      const grip=max(grasp,s.pose.alert*.63);
      hand(p,(103-grasp*68)*d,-48+sin(t*1.73+d)*9+grasp*21,d,t+2,grip);
      hand(p,(104-grasp*74)*d,22+sin(t*2+d)*12-grasp*24,d,t,grip);
      hand(p,(69-grasp*48)*d,64+cos(t*2)*9-grasp*39,d,t+1,grip);
      if(grasp)for(let j=0;j<16;j++){
        const f=(t*.9+j*.71)%1;
        star(d*(24+f*48),18-j*2-f*49,j%2?1:2,gold);
      }
    }
    for(let i=0;i<3;i++){
      const x=(i-1)*28;
      gem(x,49,10,i<b.broken?aqua:plum);
      if(i===b.broken&&b.key)ring(x,49,14,14,gold);
      if(i<b.broken)star(x,49,4,white);
    }
  }
  function draw(p,c,level,s){
    if(!s.pose)s.pose=SilentLiving.rest;
    if(!s.cache)s.cache=(_,fn)=>fn();
    [nautilus,twins,conductor,s.phase===1?whale:s.phase===2?seraph:voidGod][level-8](p,c,s);
  }
  return {draw,hand};
})();
