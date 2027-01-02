/* 640 × 360. Cache stonework, glass, nebulae and shelves per visit.
   Reflections sample the completed scene above the waterline, never the HUD. */
const SilentPalace=(()=>{
  'use strict';
  const {sin,cos,PI,round,abs,min,max}=Math;
  const ink='#0a081c',purple='#39204d',brass='#a76a47',gold='#ffce79',ivory='#fff3cb',jade='#77ffde',red='#fd5875';
  const sat=v=>min(1,max(0,v)),ease=v=>sat(v)**2*(3-2*sat(v));
  function sky(p,c,f){
    const {box,line,poly,oval,ring,gem,glow}=p;
    let seed=1423;
    const rnd=n=>(seed=seed*16807%2147483647)%n;
    const altar=f===0,blank=f===5;
    const stops=[['#0e203e','#307983','#f6cb85'],['#090722','#40204e','#f18569'],['#090925','#29416c','#9980c3'],
      ['#16071c','#6c183d','#f78a51'],['#05051c','#251853','#cc3f61'],['#e4e0e6','#fffef2','#fae6d2']][f];
    c.sky(312,[[0,stops[0]],[.67,stops[1]],[1,stops[2]]]);
    if(blank){
      // The drowned capital is a low-contrast echo. Keep the centre luminous
      // so that the black primaries stay legible from tip to shoulder.
      const x=305,y=151;
      glow(x,y,155,'#fff2c6',.83);
      for(let j=0;j<48;j++){
        const a=j*PI/24,u=cos(a),v=sin(a),r=j%6?85:124;
        line(x+u*69,y+v*69,x+u*r,y+v*r,j%3?'#f3d6b2':'#dfaa84');
      }
      oval(x,y,67,67,'#fffff6');ring(x,y,69,69,'#e6b18d');ring(x,y,75,75,'#ebc5ac');
      for(let j=0;j<12;j++){
        const a=j*PI/6;
        oval(x+cos(a)*75,y+sin(a)*75,2,2,'#c69474');
      }
      for(let j=0;j<3;j++){
        const fill=['#f6e8dc','#efdbd3','#e5cecb'][j];
        for(let u=-50;u<700;u+=39){
          const v=177+j*27+rnd(33)-abs(u-320)*.11;
          poly(fill,u-51,265,u-18,v+16,u,v,u+27,v+31,u+65,265);
        }
      }
      for(const side of [-1,1]){
        // Receding aqueducts with a broken arch at each shore.
        for(let j=0;j<7;j++){
          const u=320+side*(299-j*39),v=167+j*12,h=70-j*7;
          const stone=j<2?'#c9b5b8':'#d8c3c2',lit='#fff1d6';
          box(u-7,v-h,15,264-v+h,stone);
          box(u-5*side,v-h+4,2,h+68,lit);
          box(u-10,v-h,21,4,stone);
          poly(stone,u-8,v-h,u,v-h-18,u+8,v-h);
          if(j%2===0)line(u,v-h-35,u,v-h,stone);
          if(j===2)continue;
          const a=u-39*side;
          poly(stone,u,v,u,v+40,u-14*side,v+18,a+12*side,v+21,a,v+47,a,v+12);
          line(u,v,a,v+12,lit,2);
          for(let i=0;i<4;i++)box(u-3,v-h+10+i*10,3,6,lit);
        }
      }
      for(let j=0;j<56;j++){
        const u=rnd(640),v=241+rnd(39);
        oval(u,v,14+rnd(50),3+rnd(10),'#f8ede3');
      }
      for(let j=0;j<84;j++){
        const u=rnd(640),v=268+rnd(19);
        line(u,v,u+rnd(21),v,j%2?'#e5bab0':'#fffaf2');
      }
      return;
    }
    for(let j=0;j<85;j++)glow(rnd(720)-40,round(123+sin(j*4)*65),15+rnd(55),j%2?'#8385f8':'#b833aa',.09);
    for(let j=0;j<1100;j++){
      const x=rnd(640),y=rnd(275);
      if(j%67)p.dot(x,y,j%3?'#b38eba':ivory);else p.star(x,y,1+rnd(3),ivory);
    }
    if(f===4){
      glow(413,145,221,'#fe5944',.5);
      for(let i=0;i<6600;i++){
        const r=rnd(380),a=r*.017+rnd(10)*.628+sin(i*12)*.19;
        const x=407+cos(a)*r,y=157+sin(a)*r*.42-(x-407)*.23;
        p.dot(x,y,[gold,ivory,red,'#a198fc'][i%4]);
      }
      for(let j=0;j<14;j++){
        const x=rnd(640),y=rnd(290),r=rnd(15)+5;
        oval(x,y,r,r,'#9d4676');oval(x-2,y-2,r-1,r-1,'#382559');ring(x,y,r+9,4,brass);
      }
      return;
    }
    // A vanishing point between the combatants.
    for(let i=0;i<3;i++)for(let j=0;j<75;j++){
      const x=rnd(640),y=204+i*24-rnd(75),h=290-y,w=5+rnd(10),col=['#483058','#281936','#150f29'][i];
      box(x,y,w,h,col);poly(col,x-1,y+3,x+w/2,y-22,x+w+1,y+3);
      for(let k=0;k<h-8;k+=7)box(x+2,y+k,2,3,k%3?brass:gold);
    }
    for(let d of [-1,1])for(let j=0;j<6;j++){
      const r=38+j*j*11,x=320+d*r,w=5+j*2,h=101-5*j*j,y=244+j*7;
      if(altar||f===2){
        const m=2*j*11+11,u=x+d*m*.5;
        poly(ink,x,y,x,h,u,h-63,x+d*m,h,x+d*m,y);
        for(let k=0;k<8;k++){
          const a=x+d*k*m/8,b=a+d*m/8,v=h-7*(4-abs(4-k));
          for(let i=0;i<8;i++){
            const l=v+i*30;
            poly(altar?['#47768d','#5fc4be','#c68859','#fdcf83'][(k+i)%4]:['#282446','#67426f','#415381'][(i+k)%3],a,l,b,l+11,b,l+37,a,l+26);
          }
        }
        if(f===2){line(x,h,x+d*m,y,gold);line(x+d*m,h-12,x,y,'#adccff')}
      }
      const stone=altar?'#a48472':'#21162f',light=altar?'#ffdfa1':'#70415a';
      box(x-w,h,w*2,y-h,ink);box(x-w+2,h,w*2-4,y-h,stone);
      for(let i=-w+4;i<w;i+=5)line(x+i,h,x+i,y,light,2);
      for(let i=0;i<5;i++){
        box(x-w-i,h-i*5,w*2+i*2,5,i%2?brass:stone);
        box(x-w-i,y+i*3,w*2+2*i,4,i%2?light:ink);
      }
      line(x-w*d,h,x-w*d,y,gold);
      gem(x,h+18,4,gold);
      poly(ink,x-w,h,x-4,h-44,x+w,h,x,h+12);
      line(x,h-39,x,h+4,brass);
      if(f===1&&j>=2){
        const u=x+12*d;
        for(let i=0;i<7;i++){
          box(u-13,54+i*31,26,30,ink);box(u-13,82+i*31,26,2,brass);
          for(let l=0;l<3;l++){
            const a=u-8+l*8,v=73+i*31;
            box(a-2,v-9,4,6,bronze);oval(a,v,4,5,purple);p.dot(a,v,ivory);
          }
        }
      }
    }
    if(f===1||f===3){
      // Silk banners carry the same split quill motif as the cloak.
      for(const x of [18,213,603]){
        const y=105+x%33;
        poly('#280f2d',x-16,0,x+16,0,x+15,y+26,x,y+43,x-15,y+26);
        poly(f===1?'#641a3b':'#782040',x-11,0,x+10,0,x+10,y+23,x,y+34,x-11,y+23);
        for(let d of [-1,1]){
          line(x+13*d,0,x+13*d,y+25,brass);
          line(x+13*d,y+25,x,y+39,brass);
          for(let j=0;j<5;j++)line(x,y-19+j*6,x+d*(8-j),y-30+j*7,brass);
        }
        line(x,y-35,x,y+11,gold);
        gem(x,y+14,4,gold);
      }
    }
    if(altar){
      const x=320,y=98;
      oval(x,y,78,78,ink);
      for(let i=0;i<24;i++){
        const a=i*PI/12,b=a+.25;
        poly(i%3?'#3cabaa':'#cf6150',x,y,x+74*cos(a),y+74*sin(a),x+74*cos(b),y+74*sin(b));
        line(x,y,x+75*cos(a),y+75*sin(a),gold);
      }
      SilentObserved.dial(p,x,y,76,0,ivory);
      oval(x,y,30,30,ivory);glow(x,y,125,gold,.63);
    }else{
      for(let i=0;i<11;i++)SilentFallen.chain(p,i*78-61,-30,247+i*19,205,21,i,brass,32);
      if(f===1)for(let i=0;i<8;i++){
        const a=333-i*17,v=227+i*8;
        box(a,v,640-a,8,i%2?'#695068':'#523958');box(a,v,640-a,2,'#e7af87');
        box(393-i*5,v,100+i*10,8,'#650f36');box(393-i*5,v,2,8,gold);
      }
    }
  }
  const bronze='#d18e53';
  function create(p,c){
    const cache=new Map();
    function backdrop(f,t,lite,field){
      const wind=field?.wind||0,shock=field?.shock||0;
      if(!cache.has(f)){
        const image=p.layer(640,360);
        p.on(image,()=>{
          sky(p,image,f);
          if(f>0&&f<4){
            image.glow(134,214,138,'#0b0a21',.84);
            image.glow(138,254,104,f===3?'#316679':'#3c305c',.4);
          }
          if(f===2)p.box(0,0,640,287,'#150d32a3');
          if(f===0)p.box(0,0,640,287,'#17163050');
        });
        image.opaque=true;cache.set(f,image);
      }
      c.blit(cache.get(f),0,0);
      const pale=f===5;
      if(f===4)for(let j=0;j<(lite?23:48);j++){
        const u=(j*127+t*(3+j%6))%701-30+wind*(18+j%6*6),v=245+sin(t+j)*27+j%7*9-shock*(21+j%5*8);
        p.poly(ink,u,v,u+12,v-6,u+23,v,u+16,v+9,u+9,v+18);
        p.line(u,v,u+12,v-6,brass);
      }
      for(let j=0;j<(lite?23:92);j++){
        const x=(j*227+t*(2+j%4))%654+wind*(18+j%8*5),y=293-(j*47+t*(4+j%11))%292-shock*(j%9)*5;
        const col=pale?'#b58677':j%3?ivory:gold;
        if(j%7===0)p.star(x,y,1+round(1+sin(t*3+j)),col);else p.dot(x,y,col);
      }
      if(f===3&&field){
        for(const d of [-1,1]){
          const u=320+d*256+wind*21,v=137+sin(t*2+d)*5-shock*31;
          SilentFallen.chain(p,u-76*d,-11,u,v,12,t*.39,brass,6+shock*27);
          p.gem(u,v,7,jade);p.line(u,v+8,u+wind*6,v+21,gold);
        }
      }
      if(f<4)for(let j=0;j<12;j++){
        const gust=wind*(9+sin(j+t*8)*4);
        const x=31+j*52+gust,y=191+sin(t*1.4+j*5)*18+cos(j*8)*32-shock*9;
        p.box(x-2,y,5,13,ivory);p.line(x+2,y,x+2,y+12,brass);
        if(f===1&&field?.waves.some(w=>w.power>.62&&abs(abs(w.x-x)-w.age*550)<71)){
          p.line(x,y-2,x+gust+sin(j)*3,y-17,'#aca2bc');
          continue;
        }
        p.glow(x+gust*.6,y,18,gold,.36);
        p.poly(gold,x-2,y,x+gust+sin(t*8+j),y-7+shock*2,x+3,y);
        p.line(x,y,x+gust*.64,y-4,ivory,2);
      }
      if(f===5){
        for(let j=0;j<9;j++){
          const x=(j*15+t*8)%811-139+wind*17,y=78-j*2+6*sin(j*4+t*.45)-shock*18;
          const h=sin(t*5+j*.65)*3;
          p.line(x-4,y+h,x,y,'#af8c91');p.line(x,y,x+4,y+h,'#af8c91');
        }
        for(let j=0;j<(lite?7:23);j++){
          const x=(t*17+j*133)%649-4+wind*(42+j%5*12),y=(t*10+j*71)%269+9+sin(t*2+j)*7-shock*(17+j%6*9);
          p.poly(j%3?'#d8a89e':'#b78476',x-3,y,x+sin(t*4+j)*3,y-2,x+4,y+1);
        }
      }
      if(f===5)for(let j=0;j<28;j++){
        const x=24*j+sin(j)*21,y=264+cos(j*4)*11;
        p.line(x,y,x-5,y-23,'#d5bbb5',2);p.line(x-10,y-16,x+2,y-19,'#c6a9a3');
      }
    }
    const weather=SilentPalaceWeather.create(p,c);
    function mirror(t,f=1,y=287,field=null){
      const data=c.data;
      if(!weather.reflect(field,y))for(let h=0;h<360-y;h++){
        const k=round(2*sin(t*3+h*.65)+2*cos(h*1.57+t)),a=(y+h)*640,b=(y-1-h)*640;
        data.copyWithin(a+3,b+3+k,b+637+k);
      }
      p.box(0,y,640,360-y,f===5?'#ffeae5ad':f===0?'#04303e92':'#10091fb4');
      p.line(0,y,639,y,f===5?'#d8b598':bronze);
      for(let i=0;i<60;i++){
        const x=(i*97+t*9)%640,v=y+2+(i*31)%(358-y);
        p.line(x,v,x+4+i%23,v,f===5?'#fff8ee':i%3?'#c3869b69':'#ffd58493');
      }
    }
    // Reuse the same joint pose for the translucent copies in a single frame.
    const echo=p.layer(224,160);
    const ctx={p,c,backdrop,mirror,cache,echo,weather};
    let pressure=0,trim=false;
    function measure(started){
      const cost=performance.now()-started;
      pressure=max(0,min(30,pressure+(cost>12.8?6:cost<9.7?-1:0)));
      if(pressure>=6)trim=true;
      else if(pressure===0)trim=false;
    }
    return (ms,ratio,charge,e,still,lite,b)=>{
      const t=ms/1000;
      if(b.execution){
        const started=performance.now();
        SilentDivineExecution.draw(ctx,b.execution,ms,lite||trim);
        if(!lite)measure(started);
        return;
      }
      if(b.defeat)return SilentRewriteFate.card(ctx,b.defeat,b.healed);
      // Reduced motion samples inside the shot, past the cut's flash frame.
      if(b.film!=null)return SilentFinalStory.paint(ctx,b.film,still?t+.95:t,lite||still);
      const started=performance.now();
      const dt=e?(ms-e.at)/1000:100,impact=dt-(e?.contact||0);
      if(e?.ultimate)return SilentLastPage.draw(ctx,still?26:dt,e.term,lite,b.words,e.pastDeaths);
      const k=!still&&b.morph?sat(dt*1000/e.sceneMs):0;
      const phase=b.morph&&k<.45&&!still?e.form:b.phase,rank=phase>=5?3:phase>=3?2:1;
      const home=phase===5?181:115,floor=286,x=phase===4?418:phase===5?451:445,y=[0,159,135,145,151,224][phase];
      const hit=e?.ok&&!still?max(0,1-abs(impact-.05)*3.8):0;
      const attack=e&&!e.ok&&!still?max(0,1-abs(impact)*2.8):0;
      const entry=b.entry??1;
      // Drop secondary particles when the last frames exceeded the budget.
      // Never skip a movement, impact, contact frame or interaction.
      const reduced=lite||trim||(!still&&k>.4&&k<.49);
      const s={x,y,i:5,t,dt,impact,home,floor,lite:reduced,e,phase,rank,hit,attack,still,k,b};
      const field=weather.frame(s,charge,entry);
      if(field&&phase===5&&e?.form===5){
        // The water under the bind is displaced before either fighter recoils.
        if(impact>=0&&impact<.85)field.waves.push({x:312,age:impact,power:.69,col:gold,height:208});
        if(e.cataclysm&&dt>=6.78&&dt<8.4)field.waves.push({x:263,age:dt-6.78,power:1.46,col:red,height:224});
      }
      if(!still&&b.morph&&e?.transition===5)SilentObservedAwakening.draw(ctx,s,field);
      else if(!still&&b.morph&&e?.cataclysm&&dt>=.87)SilentObservedUltimate.draw(ctx,s,field);
      else {
        backdrop(phase,t,reduced,field);
        weather.air(field);
        if(phase===5)SilentDivineClash.draw(ctx,s,field,ratio);
        else {
          const eyes=phase===4&&impact<0?e?.prior.eyes:b.eyes;
          if(phase===2)SilentDivineLaw.mirrors(p,s);
          SilentObserved.draw(p,c,x-attack*18+hit*9,283-(1-ease(entry*2))*38,
            {phase,t,hit,eyes,gap:b.divine-b.human,lite:reduced,attack,scale:phase===4?.84:phase===3?.9:phase===2?.95:1,cast:e&&!e.ok?max(0,1-abs(dt-.38)*3):charge*.7});
          SilentFinalSkills.hero(p,c,s,echo);
          mirror(t,phase,287,field);
          weather.surface(field);
          if(!still&&e&&dt<1.95){
            if(e.ok)SilentFinalSkills.draw(p,s);
            else SilentDivineLaw.attack(p,s);
          }else if(b.asking&&b.warn)SilentDivineLaw.warn(p,s,charge);
          if(k>0)SilentFinalPhases.draw(ctx,s);
        }
      }
      if(!still&&!lite)measure(started);
      if(entry<1){
        const r=round(320*(1-ease(entry*3)));
        if(r){p.box(0,0,r,360,ink);p.box(640-r,0,r,360,ink)}
        p.box(0,0,640,360,'#08051c56');
        if(b.greeting)SilentRewriteFate.intro(p,entry,b.greeting);
        else if(entry>.13&&entry<.63&&phase===1){
          const alpha=min(1,(entry-.13)*12,(.63-entry)*12);
          p.fade(alpha,()=>{
            p.text('Ở lần cuối, ta đã sống.',320,132,ivory,21);
            p.text('Cái giá là phải tự tay trao đi vương miện.',320,161,gold,16);
          });
        }
      }
    };
  }
  return {create,ease,sat};
})();
