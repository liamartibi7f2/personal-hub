/* Long Đế • The sky, dragon and sea advance on the same pausable battle clock. */
const SilentEclipse=(()=>{
  'use strict';
  const {PI,round,floor,min,max,abs,cos,sin}=Math;
  const {sun,tome,orbit,flare,ray}=SilentSpellcraftII;
  const ramp=(x,a,b)=>min(1,max(0,(x-a)/(b-a)));
  const white='#fffce5',gold='#ffdf79',fire='#ff6435',lava='#ffac3e',night='#190e28',ice='#86fbff';
  function create(p,c){
    const {box,poly,line,fade,glow,star,gem,oval,ring}=p;
    const buffer=p.layer(400,225),columns=new Uint16Array(400);
    let sea;
    // A single optional post pass. Never sample outside the arena, even under recoil.
    function lens(s,focus,amount,wave){
      if(s.lite||s.still||amount<.004)return;
      const data=c.data,source=buffer.data,scale=1-amount;
      source.set(data);
      for(let i=0;i<400;i++)columns[i]=round(i*scale+focus*amount);
      for(let j=0;j<225;j++){
        const row=400*round(117+(j-117)*scale);
        const base=row+max(-columns[0],min(399-columns[399],round(wave*sin(j*.21-s.t*27))));
        for(let i=0;i<400;i++)data[400*j+i]=source[base+columns[i]];
      }
    }
    function ruins(s,k){
      const {t,lite}=s;
      for(let j=0;j<11;j++){
        const x=18+j*37,y=139+sin(j*5)*18+k*k*(16+j%4*6);
        const u=x+sin(j*7)*21*k;
        poly('#441e36',x-11,177,u-9,y,u+6,y+6,x+11,178);
        line(u-9,y,u+6,y+6,fire);
        line(u,y+5,u-4,y+16,lava);
        if(k<1)for(let h=0;h<3;h++){
          const v=y-abs(sin(j+h))*52*sin(k*PI);
          box(u-7+h*6,v,5,7,'#42213a');box(u-7+h*6,v,5,1,lava);
        }
      }
      for(let j=0;j<(lite?4:14);j++){
        const f=(t*.71+j*.37)%1,x=12+(j*83)%367-71*f,y=8+158*f;
        ray(p,x,y,x+24,y-49,4,fire,gold);star(x,y,3,gold);
      }
    }
    function atmosphere(s,phase,age){
      if(s.still||s.entry<1)return;
      const {t,lite,kill,dt}=s;
      if(kill&&dt>2.9)return;
      const z=kill?1-ramp(dt,1.8,2.9):1;
      if(phase===3)fade(z,()=>ruins(s,ramp(age,0,1.24)));
      if(phase>1)fade(z,()=>{
        const f=ramp(age,0,.65),r=round(42+f*28);
        for(let j=0;j<(lite?8:20);j++){
          const a=j*PI/10+t*.35;
          const m=291+cos(a)*r,n=122+sin(a)*r;
          ray(p,m,n,m+cos(a+.24)*25,n+sin(a+.24)*25,5,phase===3?lava:'#bd3241',fire);
        }
        ring(291,122,r,r,'#ffab487e');
        if(!lite)glow(291,125,71,fire,.39);
      });
    }
    function shatter(s,boss,x,y,zoom){
      // Separate the sprite at the exact scanline of the sword, then burn through both halves.
      const k=ramp(s.dt,1.8,3.64),cut=round((111-y)/zoom);
      if(k>=1)return;
      fade(1-k*k,()=>{
        for(let j=0;j<boss.height;j+=5){
          const side=j<cut?-1:1;
          const drift=side*(13*k+40*k*k*sin(j*3));
          c.blit(boss,x+round(drift),y+round(side*31*k-21*k*k),zoom,j,min(j+5,boss.height));
        }
      });
    }
    function change(s,age){
      const {dt,event:e,t,lite}=s;
      const firestorm=e.transition===3;
      const f=ramp(age,-.78,0),k=ramp(age,0,1.4),out=1-ramp(dt,2.54,e.sceneMs/1000-.04);
      if(f<=0||out<=0)return;
      const x=291,y=133;
      fade(out,()=>{
        const r=round(70-58*f+63*k);
        if(age<0){
          box(0,0,400,225,'#160b3040');
          orbit(p,x,y,r,r,t*3,firestorm?gold:fire);
          for(let j=0;j<(lite?10:32);j++){
            const a=j*2.4+2*f,u=cos(a),v=sin(a);
            ray(p,x+u*r,y+v*r,x+u*r*1.6,y+v*r*1.6,3,firestorm?gold:fire);
          }
          if(!firestorm){
            const m=153+(x-153)*f,n=85+(y-85)*f;
            glow(m,n,52,fire,.7);oval(m,n,24,24,night);ring(m,n,25,25,gold);
          }
        }else{
          if(k<.45)fade(1-k/.45,()=>{
            ring(x,y,26+k*320,16+k*240,gold);
            ring(x,186,41+410*k,7+86*k,fire);
            glow(x,y,80,fire,.75);star(x,y,round(38*(1-k/.45)),white);
          });
          if(firestorm){
            for(let j=0;j<(lite?9:26);j++){
              const a=j*2.4,u=x+cos(a)*(23+79*k),v=y+sin(a)*(26+72*k)-42*sin(PI*k)+65*k*k;
              if(v<17||v>204)continue;
              poly(night,u-7,v-7,u+6,v-3,u+3,v+9,u-4,v+5);
              line(u-7,v-7,u+6,v-3,gold,2);line(u+6,v-3,u+3,v+9,fire);
            }
            for(const d of [-1,1])for(let j=0;j<6;j++){
              const a=.32+j*.19;
              const m=x+d*(74+j*3)*cos(a),n=y-94*sin(a);
              ray(p,x+d*36,y-15,m,n,4,fire,gold);
              star(m,n,3,white);
            }
          }else{
            for(let j=0;j<3;j++)ring(x,y,32+7*j+45*k,18+6*j+37*k,j===1?gold:fire);
            if(!lite)for(let j=0;j<16;j++){
              const a=j*2.4+t*1.5;
              gem(x+78*cos(a),y+60*sin(a),3,j%2?lava:night);
            }
          }
        }
        box(0,0,400,round(10*f),night);box(0,225-round(10*f),400,round(10*f),night);
        if(age>.2)fade(ramp(age,.2,.52),()=>{
          box(77,179,246,26,'#170f26df');
          line(85,179,315,179,lava);line(101,204,299,204,gold);
          gem(86,192,4,fire);gem(314,192,4,fire);
          p.text(e.scene,200,197,white,14);
        });
      });
      lens(s,264,.072*f*out,age>=0&&age<.4?3*(1-age/.4):0);
    }
    function buildSea(){
      sea=p.layer(400,225);sea.opaque=true;
      sea.sky(224,[[0,'#544e99'],[.28,'#fa927e'],[.535,'#fff4b1'],[.55,'#e08881'],[.76,'#51709b'],[1,'#112348']]);
      p.on(sea,()=>{
        for(let j=0;j<32;j++){
          const x=j*83%400,y=17+j*23%83;
          oval(x,y,16+j%7*4,2+j%3,'#ffd1a254');line(x-24,y+3,x+17,y+3,'#ffddae85');
        }
        for(let j=0;j<2;j++)for(let x=0;x<400;x++){
          const y=round(120-(10+9*cos(x*.061)+4*sin(x*.15)+2*sin(x*.53))*abs(x-200)/160+j*6);
          box(x,y,1,127-y,j?'#80557b':'#bc7885');
        }
        for(const d of [-1,1])for(let i=0;i<83;i++){
          const y=round(143+i*.86+4*sin(i*.19)+3*cos(i*.4));
          box(d<0?i:399-i,y,1,226-y,'#14182f');
          box(d<0?i:399-i,y,1,3,'#8e627c');
        }
      });
    }
    function ocean(s,k){
      if(!sea)buildSea();
      const {t,lite}=s;
      c.blit(sea,0,0);
      const y=round(122-52*k);
      glow(200,y,78,'#ffda72',.81);oval(200,y,23,23,gold);oval(200,y,20,20,white);
      for(let j=0;j<9;j++){
        const v=127+j*3,span=16+j*2;
        line(200-span,v,200+span,v,'#ffefa1a3');
      }
      for(let j=0;j<(lite?52:170);j++){
        const x=(j*43+sin(t*2+j)*8)%400,z=(j*29)%97;
        const light=abs(x-200)<25+z*.34;
        if(x<70&&z>23||x>330&&z>23)continue;
        box(x,127+z,3+j%13,1,light?j%2?white:gold:'#bddfff74');
      }
      for(let j=0;j<7;j++){
        const x=85+j*12+t*7,v=50+abs(j-3)*5;
        line(x-4,v+sin(t*5+j)*2,x,v+2,night);line(x,v+2,x+4,v,night);
      }
      if(k>.36)fade(ramp(k,.36,1),()=>{
        const u=263,v=185;
        for(let j=0;j<3;j++)ring(u,v,19+j*15,3+j*3,'#89ffe4a6');
        glow(u,v,31,ice,.66);star(u,v,6,ice);
        p.book(u,v-4,10);
      });
    }
    function dawn(s){
      const {dt:d,t,lite,b,still}=s;
      if(still||d>=4.28){ocean(s,still?1:ramp(d,4.28,5.87));return}
      const focus=ramp(d,0,1.18),release=ramp(d,1.8,2.6);
      // The dark disk splits along the same cut as the dragon.
      if(d>=1.8&&d<2.75){
        const remain=s.event.previousRatio*(1-ramp(d,1.8,2.42));
        const sx=147+18*remain,sy=57+45*remain;
        const z=ramp(d,1.8,2.75);
        fade(1-z,()=>{
          for(const side of [-1,1]){
            for(let j=0;j<21;j++){
              const w=round(Math.sqrt(441-j*j)),x=sx+side*z*31,y=sy+side*(j+z*17);
              box(x-w,y,w*2+1,1,j?night:white);
              box(x-w,y,2,1,gold);box(x+w,y,2,1,gold);
            }
          }
          line(sx-33,sy,sx+33,sy,white,2);
        });
      }
      if(d<2.62){
        const m=103,n=101;
        fade(1-release,()=>{
          const words=b.words.slice(-9);
          for(let j=0;j<words.length;j++){
            const a=j*PI*2/words.length+t*2.1,r=1-ramp(d,.55,1.58);
            if(r>.12)p.text(words[j].slice(0,11),m+cos(a)*80*r,n+sin(a)*58*r,gold,9);
          }
          for(let j=0;j<3;j++){
            const r=(29+j*14)*focus;
            orbit(p,m,n,r,r,t*(j%2?-2:3),j===1?ice:gold,8);
          }
          tome(p,m,n+26,t,focus,lite);
          sun(p,m,n,5+focus*13,t,lite);
          if(d>1.1){
            const k=ramp(d,1.1,1.8),x=116+182*k*k+release*86;
            ray(p,111,110,x,110,15,lava);ray(p,114,110,x,110,10,gold);
            line(112,110,x,110,white,3);
            for(const side of [-1,1]){
              ray(p,126,110,111,110+side*35,6,gold);
              ray(p,126,110,108,110+side*23,5,ice);
            }
            gem(126,110,7,ice);flare(p,x,110,15,gold);
          }
        });
      }
      if(d>=1.8){
        const k=ramp(d,1.8,3.92);
        if(d<2.38){
          const z=ramp(d,1.8,2.38);
          fade(1-z,()=>{
            box(0,0,400,225,'#fff1b247');line(7,110,392,110,white,3);
            ring(287,110,13+z*137,13+z*90,gold);
            glow(287,110,97,gold,.98);star(287,110,38,white);
          });
        }
        for(let j=0;j<(lite?32:124);j++){
          const x=288+sin(j*9)*77+sin(t*3+j)*k*41-111*k*k;
          const y=119+cos(j*2.1)*61-(41+j%13*9)*k;
          if(y<9||x<6||x>393)continue;
          if(j%4===0)star(x,y,2,gold);else box(x,y,2,2+j%3,j%2?white:lava);
        }
      }
      if(d>3.35){
        const k=ramp(d,3.35,4.28);
        fade(k,()=>ocean(s,0));
      }
      lens(s,201,.061*focus*(1-release),release>0?sin(PI*release)*2:0);
    }
    return {lens,atmosphere,change,shatter,dawn};
  }
  return {create};
})();
