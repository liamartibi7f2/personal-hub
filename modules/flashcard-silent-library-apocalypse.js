/* Chapter III transformation shots, evaluated from elapsed time, including seeks and skips. */
const SilentApocalypse=(()=>{
  'use strict';
  const {PI,cos,sin,round,abs,min,max}=Math;
  const {seal,loop,nova,blade,ripple,stream,ramp,ease,clamp}=SilentSpellcraftIII;
  const gold='#ffcb62',ivory='#fff4c4',white='#fffeee',pink='#ff70bd',ice='#7bfaff',violet='#9468eb',ink='#0b0924';
  function splinters(p,s,x,y,k,col){
    if(k<=0||k>=1)return;
    p.fade(1-k*k,()=>{
      for(let j=0;j<(s.lite?10:38);j++){
        const a=j*2.4+s.t*.4,r=19+k*(58+13*(j%6)),u=x+cos(a)*r,v=y+sin(a)*r*.68-27*sin(k*PI)+k*k*48;
        if(u>438||v<16||v>219)continue;
        p.poly(j%2?ink:violet,u-7,v+4,u+3,v-9,u+6,v+7);
        p.line(u-7,v+4,u+3,v-9,col,2);p.line(u+3,v-9,u+6,v+7,white);
      }
    });
  }
  function clock(p,x,y,r,t){
    p.ring(x,y,r,r,gold);p.ring(x,y,r-6,r-6,pink);
    for(let j=0;j<48;j++){
      const a=j*PI/24,h=j%4?r-4:r-13;
      p.line(x+h*cos(a),y+h*sin(a),x+r*cos(a),y+r*sin(a),j%4?pink:ivory,j%4?1:2);
    }
    for(const a of [t,3*t]){
      p.line(x,y,x+(r-17)*cos(a),y+(r-17)*sin(a),gold,3);
      p.line(x,y,x+(r-17)*cos(a),y+(r-17)*sin(a),white);
    }
    p.gem(x,y,6,pink);
  }
  function transformation(p,c,s){
    const {shift:m,j,t,event:e,b,lite,origin:x}=s;
    const {line,box,star,gem,ring,poly,fade,oval}=p;
    const col=[ice,b.pair?.[0]?gold:ice,pink,gold][j];
    const k=ease(ramp(m,.14,.405)),z=ease(ramp(m,.405,.78)),wave=ramp(m,.405,.75);
    if(m<.11)return;
    const alpha=ramp(m,.11,.2)*(1-ramp(m,.83,1));
    if(!lite&&wave>0&&wave<1)ripple(c,x,121,round(26+wave*118),4*sin(PI*wave));
    fade(alpha,()=>{
      if(j===0){
        const u=333,v=118;
        for(let i=0;i<8;i++){
          const a=i*PI/4+t*.72,r=30+52*(1-k+z);
          const h=u+cos(a)*r,y=v+sin(a)*r*.8;
          line(u,v,h,y,i%2?ice:gold);p.book(h,y,8);
        }
        for(let i=0;i<3;i++)loop(p,u,v,18+57*(1-k+z),19+i*12,t+i*PI/3,t*2,ice);
        splinters(p,s,u,v,ramp(m,.28,.81),ice);
        if(z)for(let i=0;i<8;i++){
          const y=195-123*z*abs(sin(i*3.7));
          line(177+33*i,y,177+33*i,193,ice,2);star(177+33*i,y,3,white);
        }
      }else if(j===1){
        const side=b.pair[0]?1:-1;
        const q=ramp(m,.18,.6);
        const u=250+38*q-70*sin(q*PI),v=116+side*(41-62*q);
        const hue=side===1?ice:gold;
        for(let i=0;i<18;i++){
          const a=i*.4+t*5,r=(1-q)*41;
          star(u+cos(a)*r,v+sin(a)*r,1+i%3,hue);
        }
        if(!lite)p.glow(u,v,45,hue,.59);
        if(m<.65)nova(p,u,v,13,hue,lite);
        if(m>.39){
          const a=249+39*z,h=116-54*z;
          oval(a,h,26,26,ink);ring(a,h,26,26,col);ring(a,h,29,29,hue);
          for(let i=0;i<12;i++){
            const w=i*PI/6+t;
            line(a+cos(w)*29,h+sin(w)*29,a+cos(w+.24)*39,h+sin(w+.24)*39,col,2);
          }
          for(const d of [-1,1])stream(p,288,103,288+d*106,166,-54,z,d>0?ice:gold,6,.78);
        }
      }else if(j===2){
        const h=ramp(m,.15,.36);
        for(let i=-2;i<=2;i++){
          line(155,104+i*9,x-51*h,104+i*9+i*31*h,pink,2);
          line(x+51*h,104+i*9-i*31*h,434,104+i*9,ice,2);
        }
        line(x-49,151,x-31*h,99+31*h,white,4);
        line(x+22*h,99-24*h,x+42,51,gold,4);
        if(m<.6)clock(p,x,116,round(36+55*k),-m*24);
        splinters(p,s,x,102,ramp(m,.32,.83),pink);
        for(let i=0;i<14;i++){
          const u=108+i*23,h=209-(m*313+i*47)%177;
          line(u,h,u,h+13,ice);star(u,h,2,white);
        }
      }else if(e.form===1){
        // Bands of broken chain trail behind the six wing roots of the seraph.
        for(let j=0;j<6;j++){
          const a=j*PI/3+.4,h=ramp(m,.16+j*.026,.46+j*.025);
          for(let n=0;n<8;n++){
            const r=22+n*14+h*36;
            const u=x+cos(a)*r,v=120+sin(a)*r*.77+h*h*(n*9+23);
            if(u>435||v>217||z>.74)continue;
            ring(u,v,n%2?7:4,n%2?4:7,gold);star(u-3,v-3,1,white);
          }
        }
        splinters(p,s,x,113,ramp(m,.3,.9),gold);
        if(m>.26&&m<.62){
          const f=sin(PI*(m-.26)/.36);
          SilentBeasts.hand(p,x-83*f,103-33*f,-1,t,k*.37);
          SilentBeasts.hand(p,x+83*f,103-33*f,1,t,k*.37);
        }
        if(z)for(const d of [-1,1]){
          const u=x+66*d,h=60+25*(1-z);
          line(x+6*d,52,u,h,ivory,2);line(u,h,u+32*d,h+26,gold,2);
          for(let l=0;l<6;l++)star(u+d*5*l,h+l*4,2,gold);
        }
      }else{
        if(m<.57){
          for(const d of [-1,1]){
            const u=x+d*68*k,h=97+35*k*k;
            poly(gold,u,h-26,u+d*21,h-12,u+d*14,h+9,u,h+25);
            poly('#a64a5e',u,h-18,u+d*13,h-5,u,h+21);
            line(u+4*d,h,u+d*14,h-9,ink,3);
            SilentBeasts.hand(p,u+d*17,h+16,d,t,.55);
          }
        }
        if(m>.26&&m<.74){
          const q=sin(PI*(m-.26)/.48);
          for(let n=0;n<8;n++){
            const a=n*PI/4+t*.12,r=q*112;
            const u=x+r*cos(a),v=120+r*sin(a)*.79;
            poly('#110821bb',x,120,u,v,u-33*sin(a),v+26*cos(a));
            line(x,120,u,v,pink);
          }
          oval(x,120,38*q,26*q,ink);oval(x,120,11*q,22*q,gold);
          star(x,120,7,white);
        }
        for(let i=0;i<(lite?8:22);i++){
          const a=t+i*2.4,r=18+94*(1-k+z);
          const u=x+cos(a)*r,v=118+sin(a)*r*.8;
          if(i%4===0)p.text('ΔΩΣΨ'[i%5%4],u,v,gold,10);else star(u,v,2,pink);
        }
        splinters(p,s,x,94,ramp(m,.27,.81),pink);
      }
      if(m>.28&&m<.58)SilentWorlds.fracture(p,x,round(37*(1-abs(m-.415)/.17)),col,lite,j===2?-.54:.27);
      if(wave>0&&wave<1)fade(1-wave,()=>{
        ring(x,119,24+wave*130,24+wave*88,ivory);ring(x,207,24+wave*184,7+wave*18,col);
      });
      if(m>.49){
        const label=j===1?(b.pair[0]?'NHẬT THỰC HỦY DIỆT':'NGUYỆT THỰC VĨNH HẰNG'):e.scene.toUpperCase();
        box(76,10,296,28,'#0b0823ed');line(81,38,367,38,col);
        gem(79,24,5,col);gem(369,24,5,col);p.text(label,224,30,white,15);
      }
    });
  }
  function create(p,c){
    const {ring,star,gem,poly,box,line,fade,oval,glow}=p;
    let sky,halves,splitEvent;
    function sever(s,sprite,x,y,zoom){
      if(splitEvent!==s.event){
        splitEvent=s.event;
        halves=[p.layer(sprite.width,sprite.height),p.layer(sprite.width,sprite.height)];
        // Bake the diagonal cut once, in local coordinates of the final pose.
        for(let i=0;i<sprite.width;i++){
          const cut=round(150+(i-208)*.375);
          for(let j=0;j<sprite.height;j++){
            const index=j*sprite.width+i,px=sprite.data[index];
            if(px)halves[Number(j>cut)].data[index]=abs(j-cut)<3?c.parse(white):px;
          }
        }
      }
      const k=ease(ramp(s.dt,4.7,6.32));
      fade(1-k*k,()=>{
        for(let j=0;j<2;j++){
          const side=j?1:-1;
          c.blit(halves[j],x-round(side*k*29),y+round(side*k*43),zoom);
        }
      });
    }
    function buildSky(){
      sky=p.layer(448,252);sky.opaque=true;
      sky.sky(251,[[0,'#0b092e'],[.44,'#422a82'],[.676,'#ff918c'],[.68,'#89538e'],[1,'#111531']]);
      p.on(sky,()=>{
        for(let j=0;j<15;j++)glow(22+j*29,143-j*8,58,j%2?'#4542ff':'#f257c0',.25);
        for(let j=0;j<320;j++){
          const x=j*73%448,y=j*107%163;
          if(j%13)box(x,y,1,1,white);else star(x,y,2,j%2?ice:gold);
        }
        oval(93,79,40,40,ivory);oval(102,72,37,37,'#593680');ring(93,79,43,43,'#fddaa680');
        for(const d of [-1,1])for(let j=0;j<136;j++){
          const x=d>0?447-j:j,y=round(163-(31+sin(j*.13)*9+sin(j*.37)*5)*(1-j/135));
          box(x,y,1,174-y,'#28204e');line(x,y,x,y+2,'#bb74b9');
        }
        for(let j=0;j<240;j++)box(j*73%442,176+j*47%77,3+j%14,1,j%4?'#ccb6ee83':'#ffa6ff');
      });
    }
    function threshold(s){
      if(!sky)buildSky();
      const {t,dt:d,still}=s;
      c.blit(sky,0,0);
      const f=still?1:ease(ramp(d,6.5,7.4)),w=round(f*37),y=round(164-93*f);
      if(w){
        glow(230,130,85,ivory,.66*f);
        for(let j=0;j<4;j++){
          const u=w+4*j;
          ring(230,y,u,u,j%2?gold:white);
          for(const a of [-1,1])line(230+u*a,y,230+u*a,169,j%2?gold:white,2);
        }
        oval(230,y,w,w,ivory);box(230-w,y,w*2,169-y,ivory);
        for(let j=0;j<14;j++){
          const x=230+cos(j*6+t)*w*(1-j/17);
          line(x,174+j*5,x+w*(1-j/17),174+j*5,ivory);
        }
        if(!still&&d>7.03&&d<7.69){
          const q=sin((d-7.03)*PI/.66);
          const h=round(13*q)+1;
          poly(ink,196,97,217,97-h,241,96-h,264,97,240,97+h,219,97+h);
          for(const d of [-1,1]){
            line(196,97,217,97+d*h,gold);line(217,97+d*h,241,97+d*h,ink);
            line(241,97+d*h,264,97,gold);
          }
          oval(230,97,round(h*.9),h,gold);oval(230,97,round(h*.65),h,'#ed602d');
          oval(230,97,3,h,ink);star(225,94,2,white);
        }
      }
      for(let i=0;i<16;i++)star(128+i*14,156+sin(t*2+i)*9,i%2?1:2,white);
      SilentAwakening.hero(p,c,{...s,hx:151,ground:198,skin:5,still:true});
      if(!still&&d<6.98)fade(1-ramp(d,6.5,6.98),()=>box(0,0,448,252,white));
    }
    function eternal(s){
      const {dt:d,t,lite,b}=s;
      const words=b.words.slice(-12);
      if(d<1.36){
        const f=sin(d*PI/1.36);
        for(let j=0;j<6;j++){
          const a=j*PI/3,r=140-f*80;
          const x=112+r*cos(a),y=139+r*sin(a)*.74;
          if(x>22&&y<199)SilentBeasts.hand(p,x,y,cos(a)>0?1:-1,t,f);
        }
        ring(89,162,34+f*18,34+f*18,ice);p.book(123,146,9+12*f);
      }
      if(d>.77&&d<4.9){
        const k=ease(ramp(d,.77,2.8)),r=1-ramp(d,1.68,3.47);
        if(r>0)for(let j=0;j<words.length;j++){
          const a=j*2.4+t*1.7,u=140+cos(a)*118*r,v=105+sin(a)*77*r;
          if(r>.43)p.text(words[j].slice(0,10),u,v,j%2?ice:ivory,10);
          else gem(u,v,3,white);
        }
        if(d>1.2&&d<3.22){
          for(let j=0;j<3;j++){
            const x=68+j*66,y=62+cos(t*2+j)*6;
            ring(x,y,23,23,gold);
            if(!j)for(let n=0;n<4;n++)ring(x+n*2,y,17-n*4,16-n*4,ice);
            if(j===1){oval(x-6,y-4,10,10,gold);oval(x+5,y+5,10,10,ice)}
            if(j===2)clock(p,x,y,20,t*4);
          }
        }
        if(d>2.42){
          const f=ramp(d,2.42,3.57);
          SilentTranscendence.wings(p,s,139,117,3,f,true);
          for(let j=0;j<3;j++)loop(p,140,103,34+j*21,21+j*17,t*.64+j,0,j%2?ice:gold);
        }
        if(!lite)glow(140,115,66,gold,.57);
        p.book(140,123,round(11+41*k));
        for(const side of [-1,1]){
          line(140,132,140+side*48*k,125,gold,2);
          for(let j=0;j<4;j++)line(140+side*8,119-j*2,140+side*41*k,112-j*2,ivory);
        }
        gem(140,127,7,ice);
        if(d>=2.8){
          const z=ease(ramp(d,2.8,3.72)),h=ease(ramp(d,3.72,4.7));
          const x=151+158*h,y=103-37*z+53*h;
          for(let j=0;j<3;j++)loop(p,155+j*58,91+j*10,11,26+8*j,-.32,t*4,j%2?ice:gold);
          const angle=-.67+1.04*h;
          blade(p,x,y,angle,43+103*z,7+7*z,ice);
          for(const side of [-1,1]){
            const u=x-98*z*cos(angle),v=y-98*z*sin(angle);
            const dx=-sin(angle)*side,dy=cos(angle)*side;
            poly(gold,u,v,u+dx*21,v+dy*21,u-16*cos(angle),v-16*sin(angle));
            line(u,v,u+dx*21,v+dy*21,white);
          }
          for(let i=0;i<words.length;i++){
            const a=angle,w=(i+1)*9*z;
            if(z>.4)p.text(words[i][0],x-w*cos(a),y-w*sin(a)+3,gold,8);
          }
          nova(p,x,y,13,ivory,lite);
        }
      }
      if(d>=4.7){
        const f=ramp(d,4.7,6.5),u=ramp(d,4.7,5.12);
        if(f<.65){
          fade(1-f/.65,()=>{
            poly(white,46,26,318,106,443,178,300,132);
            line(27,16,440,171,ice,3);
            ring(309,121,15+203*u,15+104*u,white);
          });
        }
        if(!lite)ripple(c,309,119,round(24+f*107),3*sin(f*PI));
        for(let j=0;j<(lite?28:110);j++){
          const a=t*2+j*2.4,r=(32+j%23*6)*(1-f);
          const x=309+r*cos(a),y=119+r*.76*sin(a);
          if(x<439&&y<223&&y>9)star(x,y,j%3?1:3,j%2?ivory:ice);
        }
        oval(309,119,round(19*(1-f))+1,round(17*(1-f))+1,ink);
        ring(309,119,44*(1-f),39*(1-f),gold);
        nova(p,309,119,10+42*f,gold,lite);
        if(f>.69)fade(ramp(f,.69,1),()=>box(-4,0,456,252,white));
      }
    }
    return {eternal,threshold,sever,cut:event=>splitEvent===event};
  }
  return {create,transformation};
})();
