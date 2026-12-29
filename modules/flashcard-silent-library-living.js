/* Boss animation is sampled from the match clock. No private timers, damage or RNG. */
const SilentLiving=(()=>{
  'use strict';
  const {sin,cos,round,min,max,abs,PI}=Math;
  const clamp=x=>min(1,max(0,x));
  function ease(x){x=clamp(x);return x*x*(3-2*x)}
  const white='#fff7da',aqua='#96ffff',gold='#ffc65e',ink='#151329',pink='#fa76be';
  const tones=['#af6afa',gold,'#ff4873',aqua,'#78ebff','#91ffff','#ffbee9','#ff8038',aqua,gold,pink,gold];

  // Secondary motion accelerates with the combo without multiplying absolute
  // time by a changing speed. Returning from a flinch takes longer than impact.
  function pose(s){
    const {t,b,entry,cast,death,still,hit,impact,event:e}=s;
    const stress=clamp((b.combo||0)/6);
    const force=e?.judgement?1:e?.reflect?.94:e?.fast?.78:e?.base===50?.28:.52;
    const recoil=still||!hit||impact<0?0:force*(1-ease((impact-.055)/.36));
    const awake=still?1:ease((entry-.38)/.42);
    const breath=sin(t*2.4)+stress*.35*sin(t*4.8);
    const alert=clamp(cast+.32*stress+min(8,b.typed||0)*.035);
    const blink=still?0:max(0,1-abs(t%4.7-4.5)*8);
    const open=awake*(1-blink)*(1-.72*recoil)*(1-ease((death-.12)/.44));
    return {alert,breath,open,recoil,force,awake,stress};
  }
  const rest={alert:0,breath:0,open:1,recoil:0,force:0,awake:1,stress:0};

  function chamber(p,s,x,y){
    if(s.still||s.kill||s.entry<.65)return;
    const {t,level:i,cast,lite,ground:g}=s;
    const {line,box,star,oval,text,ring}=p;
    const a=s.pose.alert;
    // Pools of reflected light stay on the ground when an actor lifts off.
    if(!lite){
      const width=round(12+12*a+sin(t*2)*2);
      oval(x,g,width,2,['#983ffa62','#e7a03e60','#ff235064','#35efed64'][i]);
      line(x-width*.52,g,x+width*.6,g,'#ffedbc63');
    }
    if(i===0){
      oval(x-25,g,13,2,'#4a1d78');
      for(let j=0;j<3;j++){
        const k=(t*.68+j/3)%1;
        box(x-28+j*3,y+13+(g-y-16)*k*k,2,3,'#be73ff');
        if(k>.81)ring(x-28+j*3,g,round((k-.81)*33),1,'#ae70db');
      }
      if(a>.28)for(let j=0;j<(lite?2:6);j++){
        const k=(t*1.25+j/6)%1;
        const u=x-28-74*(1-k),v=y-3+sin(k*6+j)*26*(1-k);
        text('AΣΩ◇βZ'[j],u,v,white,8);
      }
    }else if(i===1&&cast>.35){
      for(let j=0;j<12;j++){
        const angle=j*PI/6-t*.47;
        line(x+cos(angle)*53,y+sin(angle)*49,x+cos(angle)*57,y+sin(angle)*53,gold,2);
      }
      line(x,y,x+cos(-t*6)*50,y+sin(-t*6)*46,'#ffcf7677');
    }else if(i===2){
      for(let j=-2;j<=2;j++){
        const u=x+j*20,h=33+abs(j)*3,v=y-12+sin(t*4+j)*5;
        const sag=sin(t*5+j)*3+sin(s.kick*18)*s.kick*8;
        const m=u-j*4+sag;
        line(u,h,m,(h+v)/2,'#ff8bbbaa');line(m,(h+v)/2,x+j*14,v,'#ff8bbbaa');
        if(!lite)star(m,(h+v)/2,1,pink);
      }
    }else if(i===3&&a>.24){
      for(let j=0;j<(lite?4:11);j++){
        const k=(t*.69+j*.27)%1;
        const u=121+(x-121)*k,v=65+sin(j*7)*32*(1-k)-14*sin(PI*k);
        text('ΓΔΨΣΩ'[j%5],u,v,aqua,8);
      }
      if(cast>.48)for(let j=-2;j<=2;j++){
        const u=x+j*21,v=43+abs(j)*5;
        p.gem(u,v,4,gold);
        if(j<2){line(u,v,u+11,v+10,aqua);line(u+11,v+10,u+21,43+abs(j+1)*5,gold)}
      }
    }
  }

  function fortress(p,s,x,y,phase){
    if(s.still||s.entry<.82||s.kill)return;
    const {t,level:i,event:e,impact,ground:g,b,lite}=s;
    const {ring,oval,line,box,star,gem}=p;
    if(i===4){
      const age=s.hit?impact:s.dt-.36;
      if(!b.armor)for(let j=-1;j<2;j++)line(x+j*17,g,x+j*20,g+7,'#6dfcff86');
      const reform=e?.before?.armor===0&&b.armor>0;
      if(age>=0&&age<.65){
        const k=age/.65;
        if(!s.hit||e.break)ring(x-18,g,round(12+70*k),round(3+6*k),'#ceb397');
        for(let j=0;j<(lite?4:13);j++){
          const u=x-44+cos(j*4)*(reform?55*(1-k):13+69*k);
          const v=g-4-(reform?k*(52+j%3*12):abs(sin(j))*24*sin(k*PI));
          box(u,v,5,4,'#424c69');box(u,v,4,1,'#aec4d5');
        }
      }
    }else if(i===5){
      const n=b.charge||0;
      if(!lite&&n)oval(x-30,g,18+n*7,3,'#78d4ff62');
      if(n>=3)for(let j=0;j<3;j++)oval(x-106+j*69,51+sin(t*3+j)*4,43,9,'#201d47ae');
      if(n>=5){
        if(!lite)p.glow(x-50,y-80,74,'#59bfff',.44);
        for(let j=0;j<2;j++)s.bolt(p,x-92+j*83,52,x-47+j*39,y-104,t+j,aqua);
      }
    }else if(i===6){
      const k=1-(t*.7)%1;
      ring(x-28,g,round(8+k*23),round(2+k*4),'#ffcfdd');
      const shattered=e?.paired&&impact>=0&&impact<.5;
      if(!b.link&&!shattered)return;
      const f=shattered?ease(impact*2):0;
      for(const d of [-1,1]){
        const u=x+d*(76+f*16),v=y-87;
        if(!f){
          // Two tiny mirrored deer masks in cut crystal, one for each prompt.
          const col=b.link?.part===(d<0?1:2)?white:aqua;
          p.poly('#bb85ef59',u,v-42,u+23,v,u,v+41,u-23,v);
          for(const side of [-1,1]){
            line(u,v-42,u+side*23,v,col);line(u+side*23,v,u,v+41,pink);
            line(u+side*5,v-5,u+side*12,v-19,col,2);
            line(u+side*7,v-10,u+side*15,v-12,col);
            line(u+side*8,v,u,v+12,white,2);
          }
          gem(u,v-3,4,col);line(x-19,y-88,u,v,'#fffac08c');
        }else for(let j=0;j<8;j++)gem(u+cos(j*5)*24*f,v+sin(j*5)*45*f+27*f*f,3,[white,pink,aqua][j%3]);
      }
    }else if(i===7){
      if(phase===3){
        oval(x+11,g-2,41,3,'#ff853960');
        for(let j=0;j<9;j++)line(x-17+j*7,g-1,x-14+j*7,g+2+sin(t*5+j)*2,'#ff963c96');
      }
      const pulse=e?.transition&&impact>0&&impact<.74?sin(PI*impact/.74):0;
      if(pulse){
        ring(x-14,y-63,round(105*pulse),round(58*pulse),gold);
        for(let j=0;j<16;j++)star(x-14+cos(j*7)*103*pulse,y-63+sin(j*7)*54*pulse,2,white);
      }
      if(b.counter||b.lastBreath){
        for(let j=0;j<11;j++){
          const a=t*4+j*PI/5.5;
          const u=x-64+cos(a)*31,v=y-74+sin(a)*26;
          star(u,v,j%2?1:2,gold);
        }
      }
      if(phase>1&&!lite)for(let j=0;j<15;j++){
        const f=(t*.65+j*.39)%1;
        box(x-98+j*13+sin(t+j)*5,g-102*f,2,3,j%3?gold:'#fa5938');
      }
    }
  }

  // A small deterministic burst at the actual contact point. Fragments keep
  // their material identity, including the pause and reduced detail paths.
  function impact(p,s){
    const {level:i,event:e,impact:age,x,y,still,lite}=s;
    if(still||!s.hit||age<0||age>.68||e.kind==='eternal'||e.kind==='dawn')return;
    const k=age/.68,f=s.pose.force,col=i===9&&e.target?aqua:tones[i];
    const {line,poly,box,ring,star}=p;
    const count=lite?4:round(5+f*8);
    p.fade(1-ease((k-.5)*2),()=>{
      for(let j=0;j<count;j++){
        const a=j*2.4+i*.37,dist=(10+f*(31+j*2))*(1-(1-k)**3);
        const u=x+cos(a)*dist,v=y+sin(a)*dist*.78-20*k+43*k*k;
        if(u<11||u>p.width-12||v<14||v>s.ground-9)continue;
        const dx=cos(a+k*7)*5,dy=sin(a+k*7)*5;
        if(i===0){
          if(j%2){p.oval(u,v,3,2,'#4f2282');box(u-1,v-1,2,1,col)}
          else {poly(white,u-4,v,u+3,v+dy,u+4,v+5,u,v+3,u-4,v+6);line(u-2,v+2,u+2,v+2,'#976747')}
        }else if(i===1){
          if(j%4===0)SilentSkills.gear(p,u,v,3,a+k*6,gold);
          else line(u,v,u-5*cos(a),v-5*sin(a),gold,2);
        }else if(i===2){
          line(u,v,u+dx,v+dy,col);line(u+dx,v+dy,u+dx+2,v-3,white);
        }else if(i===3||i===11){
          if(j%3===0)p.text('ΞΩΣ'[(j/3)%3],u,v,col,9);
          else {line(u,v,u+dx,v+dy,ink,3);line(u,v,u+dx,v+dy,col)}
        }else if(i===4){
          poly('#354269',u-4,v,u+3,v-4,u+5,v+3,u-2,v+4);
          line(u-4,v,u+3,v-4,'#cdd3df',2);
        }else if(i===5){
          line(u-4,v,u,v+dy,col,2);line(u,v+dy,u+5,v-4,white);
        }else if(i===6||i===7){
          const edge=i===6?['#83effd',pink,gold][j%3]:'#732c38';
          poly(edge,u-3,v+4,u+dx,v-6,u+4,v+2);line(u-3,v+4,u+dx,v-6,i===7?'#ff8432':white);
        }else if(i===8||i===9){
          ring(u,v,3,3,col);box(u-2,v-2,2,1,white);
          if(i===9&&j%2)star(u,v,2,col);
        }else if(j%2)p.text('♪♫'[j%4===1?0:1],u,v,col,11);
        else line(u,v,u+dx,v-6,white);
      }
    });
  }
  return {pose,rest,ease,chamber,fortress,impact};
})();
