/* Fixed masonry and distant haze are painted once per act. The foreground,
   weather and residents move in a different plane from the horizon. */
const SilentAsterion=(()=>{
  'use strict';
  const {sin,cos,abs,round,max,PI}=Math;
  const ink='#100f22',stone='#302338',sun='#ffcd78',paper='#ffefca',fire='#ff6140',mint='#8dffe5';
  function clock(p,x,y,r,t,col){
    p.ring(x,y,r,r,col);p.ring(x,y,r-4,r-4,col);
    for(let j=0;j<60;j++){
      const a=j*PI/30,l=r-(j%5?7:14);
      p.line(x+l*cos(a),y+l*sin(a),x+(r-4)*cos(a),y+(r-4)*sin(a),col,j%5?1:2);
    }
    for(const a of [t,t*.083-2]){
      const u=x+cos(a)*(r-9),v=y+sin(a)*(r-9);
      p.line(x,y,u,v,ink,4);p.line(x,y,u,v,col,2);p.gem(u,v,4,col);
    }
    p.gem(x,y,5,sun);
  }
  function landscape(p,g,i,phase){
    const {box,poly,oval,ring,line,gem,star,glow}=p;
    const sky=[
      ['#39203d','#ce6465','#ffce84','#693a54'],['#0e162a','#386582','#9db4be','#254058'],
      ['#261a38','#bd4541','#ffc75a','#61293f'],['#204969','#69abbb','#ffedca','#737197'],
      ['#120d28','#6e427e','#ffabb3','#432d61'],['#210d25','#a73946','#ff9944','#61253d'],
      ['#190e2f','#99416a','#ffae78','#613353'],['#0a0e24','#34325e','#ab6292','#2b1c41'],
      ['#281c36','#b67652','#fff6c8','#6f443f']
    ][i===5?phase+4:i];
    const [dark,mid,lit,far]=sky;
    g.sky(324,[[0,dark],[.49,mid],[.74,lit],[1,dark]]);
    const X=i===2?261:167,Y=i===3?100:126;
    glow(X,Y,133,lit,.5);oval(X,Y,46,46,lit);
    if(i===4||i===5&&phase===4)oval(X+8,Y-4,43,43,dark);
    for(let j=0;j<89;j++){
      const x=j*89%630,y=24+j*61%165;
      oval(x,y,17+j%8*7,1+j%7,j%3?dark+'30':lit+'30');
      if(j%4===0)line(x-35,y+4,x+7,y+4,lit+'77');
    }
    function spire(x,y,w,b,col,window){
      box(x-w,y,2*w,b-y,col);
      poly(col,x-w-3,y+2,x,y-w*2.6,x+w+3,y+2);
      line(x,y-w*3.3,x,y,col,2);line(x-w-2,y+1,x,y-w*2.6,window);
      for(let j=0;j<3;j++){
        box(x-w-2,y+j*19,2*w+4,2,ink);
        for(let a=-1;a<=1;a++)box(x+a*w*.56-1,y+6+j*19,2,9,window);
      }
    }
    if(i<3||i===5&&phase===1){
      for(let k=0;k<3;k++){
        const col=[far+'70',far,stone][k];
        for(let j=0;j<30;j++){
          const x=j*22-9,y=141+k*32+(j*71+k*29)%35;
          box(x,y,25,289-y,col);poly(col,x-4,y,x+11,y-7-j%3*4,x+26,y);
          if(j%5===0)spire(x,y-18,8,256,col,lit);
          for(let h=0;h<4;h++)for(let m=0;m<3;m++)
            box(x+4+m*6,y+4+h*9,3,5,(j*11+h+m)%5?dark+'99':lit);
        }
      }
    }
    if(i===0){
      for(let j=0;j<3;j++){
        const x=j===0?-50:j===1?294:467,y=107+j%2*45;
        box(x,y,176,144,'#543045');poly(stone,x-9,y,x+26,y-22,x+156,y-26,x+184,y);
        for(let k=0;k<15;k++){
          const u=x+7+k%5*34,v=y+7+Math.floor(k/5)*42;
          box(u,v,23,32,ink);box(u+2,v+2,18,26,k%4?'#b35e5b':lit);
          box(u+10,v,3,31,stone);box(u,v+13,21,3,stone);box(u-3,v+29,27,3,far);
          if(k%3)poly(ink,u+1,v,u+18,v,u+5,v+6,u+1,v+23);
        }
      }
      if(phase===2)box(0,0,620,324,'#68043146');
      for(let j=0;j<40;j++){
        const x=j*17;
        line(x,201,x,251,stone,2);gem(x,201,3,stone);
      }
      line(0,217,620,217,stone,3);
      for(let j=0;j<19;j++){
        const x=j*34,v=68+sin(j*.31)*22;
        line(x,v,x+34,68+sin((j+1)*.31)*22,ink);
        poly(j%2?'#aa3846':sun,x+6,v,x+20,v+3,x+12,v+14);
      }
      box(43,181,79,46,ink);box(46,184,73,40,'#214347');
      for(let j=0;j<5;j++)line(53,193+j*5,82+j*23%25,193+j*5,'#cab99c');
      for(const d of [-1,1])line(198,129,198+d*56,258,ink,5);
      box(179,128,43,6,ink);
    }
    if(i===1){
      for(const x of [24,84,264,515,577])spire(x,94+x%49,24,251,stone,'#ffd995');
      for(let j=0;j<4;j++){
        const x=j*151;
        ring(x,202,77,106,ink);ring(x,202,80,109,stone);
        line(x+73,167,x+73,253,ink,8);
      }
      box(140,114,91,128,stone);oval(185,122,64,64,ink);oval(185,122,59,59,'#324351');
      for(let j=0;j<8;j++)box(145+j*11,184,5,58,'#9d6243');
    }
    if(i===2){
      for(let j=0;j<2;j++){
        const x=76+j*450;
        for(let d=-1;d<=1;d+=2)for(let k=0;k<13;k++){
          const a=x+d*k*21,v=71+k*20-k*k*.74;
          line(a,v,a+d*21,v+19.26-k*1.48,ink,4);line(a,v,a,231,stone,2);
        }
        spire(x,87,19,231,stone,sun);
      }
      box(0,226,630,98,'#362341');
      for(let j=0;j<265;j++)box(j*127%620,226+j*31%98,j%29+1,1,j%5?mid:sun);
    }
    if(i===3){
      for(let j=0;j<7;j++){
        const x=j*101,y=168+j*39%81;
        poly(far,x-56,y,x+53,y,x+9,y+52,x-23,y+26);
        spire(x,y-74,16,y,far,lit);box(x-56,y,110,6,lit);
        for(let m=-1;m<=1;m+=2){
          const u=x+34*m;
          box(u-6,y-118,13,118,'#b99e91');box(u-6,y-117,5,115,lit);
          box(u-11,y-118,23,6,paper);box(u-11,y-5,23,6,paper);
        }
        ring(x,y-83,31,37,paper);
        for(let k=0;k<8;k++)gem(x+cos(k*.785)*23,y-83+sin(k*.785)*26,6,k%2?'#cf6885':mint);
      }
      SilentWarfront.masonry(p,i,phase);
      if(phase===3){
        g.data.reverse();
        box(0,0,620,324,'#42044870');
      }
    }
    if(i===4||i===5&&phase===3){
      for(let j=0;j<6;j++){
        const x=144+j*23;
        ring(x,174,110+j*28,82+j*19,'#ffd49d5a');
        for(let k=0;k<20;k++){
          const u=j*133-89+k*10,v=30+j%3*74+(j%2?1:-1)*k*6;
          box(u,v,11,6,stone);box(u,v,11,1,lit);
        }
      }
      for(let j=0;j<9;j++){
        const x=j*79-28,y=j%2?-125+j*23%82:145+j*41%132;
        if(i===4&&j%3){
          poly(ink,x-23,y,x+55,y,x+14,y+45);spire(x+13,y-45,13,y,far,sun);continue;
        }
        box(x,y,70,198,ink);
        for(let k=0;k<9;k++){
          for(let m=0;m<12;m++){
            const u=x+5+m*5,v=y+k*22+21,h=9+(k*17+m*7)%11;
            box(u,v-h,4,h,[far,'#80364f','#466073','#965357'][(k+m)%4]);box(u,v-5,3,1,sun);
          }
          box(x,y+21+k*22,70,2,'#a97560');
        }
      }
    }
    if(i===5&&phase===2){
      for(let j=0;j<79;j++){
        const x=j*67%610,y=193+j*41%116;
        oval(x,y,66,20,lit);oval(x,y+4,68,22,j%3?far:mid);
      }
      for(let j=0;j<6;j++)spire(j*109,247+j%3*13,15,324,dark,fire);
    }
    if(i===5&&phase===4){
      for(let j=0;j<13;j++){
        const x=j*53-16,y=162+j*71%82;
        poly(stone,x-18,324,x,y-80,x+26,324);line(x,y-80,x+9,324,lit,2);
        for(let k=0;k<6;k++)gem(x+2,y+k*11,3,sun);
      }
      for(let j=0;j<9;j++)line(0,j*9,608,143-j*15,lit+'80');
    }
    if(i!==3)SilentWarfront.masonry(p,i,phase);
    if(i<2||i===5&&phase===1){
      box(0,260,620,65,ink);
      for(let j=0;j<6;j++)for(let k=0;k<22;k++){
        const x=k*34-j%2*16,y=260+j*12;
        box(x,y,33,11,j<2?far:stone);box(x,y,31,1,j?mid:lit);
        box(x+3,y+3,7+k%11,1,dark);
      }
    }
  }
  function stage(p,c,s,bg){
    const {box,oval,line,poly,ring,gem,star}=p;
    const {t,phase,i,b,lite,impact,e,death,still}=s;
    const shift=round(12+9*sin(t*.31)),rage=phase>1;
    if(s.turnSky){
      // Rotate only the cathedral plane. The traveller and prompts stay upright.
      const a=PI*s.turnSky,C=cos(a),S=sin(a),z=1+.34*sin(a);
      const dx=C/z,dy=-S/z;
      for(let row=0;row<324;row++){
        let x=300-288*dx-(row-162)*dy,y=162-288*dy+(row-162)*dx;
        for(let col=0;col<576;col++,x+=dx,y+=dy){
          const u=round(x),v=round(y);
          c.data[row*576+col]=bg.data[abs(u<600?u:1199-u)+600*abs(v<324?v:647-v)];
        }
      }
    }else c.blit(bg,-shift,0);
    SilentWarfront.world(p,s,shift);
    if(i===0){
      const u=198-shift,v=sin(t*1.9)*19*(1-death)*(1-sin(s.k*PI));
      for(const d of [-1,1])line(u+d*13,132,u+d*13+v,218,ink,2);
      box(u-19+v,217,39,5,ink);box(u-18+v,217,37,2,sun);
      for(let j=0;j<4;j++){
        const x=169+j*25;
        box(x,267,23,1,paper);box(x,277,23,1,paper);line(x,267,x-4,277,paper);
      }
      for(let j=0;j<3;j++)gem(182+j*25,272,3,j<b.parts?mint:ink);
      for(let j=0;j<2;j++){
        const x=20+j*19;
        box(x,249,4,18,ink);box(10,247,41,5,stone);box(10,247,41,2,sun);
      }
      for(const d of [-1,1])oval(33+d*7,226,5,5,ink);
      oval(33,241,8,9,'#aa6443');oval(33,231,9,8,'#d38c57');oval(33,234,5,3,paper);
      for(const d of [-1,1])box(33+d*4,229,2,2,ink);
    }
    if(i===1){
      clock(p,185-shift,122,58,t*(rage?-.9:.35),sun);
      for(let j=0;j<8;j++){
        const x=j*79+17,y=279+j%3*13;
        oval(x,y,49,6,'#151629');line(x-30,y,x+40,y,'#697f99');
        ring(x+13,y,round(1+(t*21+j*3)%19),2,'#7693ad');
      }
    }
    if(i===2){
      for(let j=0;j<3;j++){
        const u=522-(t*14+217*j)%665,v=302+j*6;
        poly(ink,u-41,v,u+40,v,u+26,v+11,u-20,v+11);
        line(u,v,u,v-34,sun);poly(stone,u,v-35,u-24,v-4,u,v-7);
      }
      for(let j=0;j<6;j++){
        const x=j===0?-1:149+(j-1)*43,w=j===0?150:j===5?261:43;
        const prior=e?.prior?.bridge??b.bridge;
        const fall=prior>=(5-j)&&b.bridge<5-j;
        const f=still?1:SilentLiving.ease(impact/.58);
        const h=j>0&&j<5?(fall?f:b.bridge<5-j?1:prior<5-j?1-f:0):0;
        if(h===1)continue;
        const y=261+69*h;
        box(x,y,w,23,ink);box(x,y,w,5,'#ba6a50');box(x,y,w,1,sun);
        for(let k=3;k<w;k+=12)box(x+k,y+8,9,10,stone);
        if(j&&j<5)gem(x+20,y+11,4,mint);
      }
    }
    if(i<3||i===5&&phase===1){
      SilentGiants.giant(p,c,253+sin(t*.41)*24,247,i===5?20:59,i%3,t,stone);
      const bank=i===2&&b.bridge<4?18:169;
      SilentGiants.people(p,bank+sin(t*.7)*16,i===2?261:260,t,7,i>0);
      if(i===5&&s.k<.15){
        box(44,223,99,87,ink);box(54,231,77,61,stone);
        box(38,221,108,7,sun);SilentGiants.bell(p,92,283,31);
        for(let j=0;j<3;j++)box(155+j*22,248+j*3,19,4,ink);
      }
    }
    if(i>=3&&!(i===5&&phase===1)){
      for(let j=0;j<5;j++){
        const x=j?j*103+109:104,y=j?267+17*sin(j+t*.6):s.floor;
        const w=j?39:71;
        poly(ink,x-w,y,x+w,y,x+13,y+36,x-11,y+49);
        poly(stone,x-w,y,x+22,y+9,x-11,y+43);
        box(x-w,y,w*2,4,i===3?paper:sun);
        for(let h=-2;h<=2;h++){
          const u=x+w*h*.29,v=y+7+(2-abs(h))*6;
          line(u,y+5,u-5,v,ink,2);line(u,v,u+5,v+4,'#90646b');
          box(u-3,y+1,5,2,ink);
        }
        if(i===3){
          for(let h=-2;h<=2;h++){
            const u=x+h*9,v=y+16-abs(h)*3;
            line(u,v,u+sin(t+h)*4,v+14+abs(h),'#549884',2);gem(u,v,3,paper);
          }
        }
        if(phase===3&&i===5)p.book(x,y+9,22);
      }
    }
    if(i===4||i===5&&phase===3){
      for(let j=0;j<9;j++){
        const x=21+j*67+sin(t+j)*11,y=35+j*67%177+sin(t*1.5+j)*8;
        line(x,0,x,y,'#b27d8e');box(x-6,y,13,21,ink);box(x-4,y+3,9,16,'#79457e');
        box(x-6,y,13,2,sun);box(x-6,y+19,13,2,sun);star(x,y+10,3,mint);
      }
      if(i===4&&rage)for(let j=0;j<13;j++){
        const v=j*79%260,u=(t*28+j*71)%674-77;
        box(u,v,49,3,paper);box(u+6,v-6,27,6,ink);
      }
    }
    if(still)return;
    // Pause the drops, blow them back, then rejoin the normal rain clock.
    const k=s.k,seconds=(e?.sceneMs||0)*.001;
    const rain=i===1&&k?e.at*.001+seconds*(k<.18?k:k<.26?.18:k<.58?.44-k:
      k-(1-SilentLiving.ease((k-.58)/.42))*.72):t;
    for(let j=0;j<(lite?16:i===1?110:55);j++){
      const x=(j*193+t*(9+j%6))%576,y=(j*71+(i===1?201*rain:t*(16+j%12))+972)%324;
      if(i===1)line(x,y,x+(s.k?sin(PI*s.k)*23:(b.bell||e?.reflect)&&rage?6:-5),y+(s.k?13*cos(2*PI*s.k):13),'#b5e5ff8f');
      else if(i===0)poly(j%2?'#ff9b99':paper,x-3,y,x+2,y-2,x+4,y+sin(t*5+j)*3);
      else if(i===2||i===5&&phase===1){
        if(j%9)line(x,324-y,x-2,327-y,fire);
        else{line(x,y,x-35,y-19,'#ff61368b',2);star(x,y,3,sun)}
      }else if(j%4)box(x,y,2,2,j%2?paper:mint);
      else poly(paper,x,y,x+sin(t+j)*5,y-2,x+6,y+4,x+3,y+7);
    }
  }
  return {landscape,stage,clock};
})();
