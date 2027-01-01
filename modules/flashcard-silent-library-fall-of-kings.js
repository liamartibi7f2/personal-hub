/* Three laws of Malareth. The archive, the former selves and the void are part of
   the scene, never the DOM text used for the actual question. */
const SilentFallOfKings=(()=>{
  'use strict';
  const {sin,cos,PI,round}=Math;
  const {blade,loop,stream,ripple,ease,ramp}=SilentSpellcraftIII;
  const {ink,blood,coal,fire,gold,bone,ice,lilac,white,palette,eye,skull}=SilentSpellcraftIV;
  const smooth=(x,a,b)=>ease(ramp(x,a,b));
  const {chain}=SilentFallen;
  const calamities=['SĂN BÓNG','TỬ KỴ TỪ TRANG SÁCH','PHONG ẤN CỔ NGỮ','GƯƠNG ĐOẠT XÁC','HẮC TINH'];
  const laws=['CẤM THUẬT CẢI BIÊN','DƯ ÂM QUÁ KHỨ','HẮC ÁM KHỞI NGUYÊN'];
  const name=(phase,m)=>phase===1?calamities[m]:phase===2?laws[m]:'TUYỆT ĐỐI XÓA BỎ';
  function tome(p,x,y,w,t,cross){
    for(const d of [-1,1]){
      const u=x+d*w,v=y-w*.39+sin(t*6+d)*2;
      p.poly(ink,x,y-w*.26,u,v-7,u,y+w*.31,x,y+w*.44);
      p.poly('#75476c',x,y-w*.27,u,v,u,y+w*.24,x,y+w*.38);
      p.poly(bone,x,y-w*.26,u-d*6,v,u-d*6,y+w*.18,x,y+w*.29);
      for(let j=-2;j<=2;j++)p.line(x+d*6,y+j*w*.082,u-d*(9+j%2*6),y+j*w*.082-w*.102,coal,2);
      p.line(x,y+w*.4,u,y+w*.26,gold,2);
      if(cross>0)p.line(x,y,x+d*w*cross,y-w*.1*cross,blood,4);
    }
    p.gem(x,y+w*.33,5,gold);
  }
  function self(p,x,y,j,t,q){
    const col=[lilac,gold,ice][j],u=x-(x-78)*q;
    p.poly(ink,x-7,y-14,x-16,y-26,x+4,y-22,x+13,y-12,x+8,y+1,x+21,y+25,x,y+16,x-13,y+21,x-8,y+1);
    p.line(x-9,y-17,x+7,y-12,lilac,2);p.line(x-6,y-8,x+2,y-8,blood,2);
    p.gem(x,y+3,4,col);
    if(!j){
      p.book(x-16,y+8,17);
      if(q)stream(p,x,y,75,168,-22,q,lilac,6);
    }
    if(j===1)blade(p,u,y-29+q*(191-y),2.51,49,5,gold);
    if(j===2){
      for(let k=-1;k<=1;k++)for(const d of [-1,1]){
        p.poly('#62358b',x+d*4,y+7,x+d*34,y+k*16-13,x+d*21,y+k*16+2);
        p.line(x+d*6,y,x+d*34,y+k*16-13,lilac,2);
      }
      if(q)for(let k=-1;k<=1;k++)blade(p,u,71+q*93+k*17,2.67,37,4,lilac);
    }
  }
  function singularity(p,x,y,r,t,lite,col){
    for(let j=0;j<(lite?14:42);j++){
      const f=(t*1.3+j*.73)%1,a=j*2.4+f*2,R=r+70*(1-f);
      p.box(x+cos(a)*R,y+sin(a)*R*.72,2+j%4,2+j%3,j%2?col:bone);
    }
    p.oval(x,y,r+4,r+4,col);p.oval(x,y,r+2,r+2,'#05030e');
    loop(p,x,y,r*1.55,r*.34,-.48,t*3,gold,6);
    p.oval(x,y,r*.75,r*.75,'#05030e');
  }
  function back(p,c,s,a){
    const {phase,t,lite,impact:h}=s,{z,q,m}=a;
    if(phase===2&&m===0){
      const cut=smooth(z,.31,.88)*(1-smooth(h,.16,.62));
      for(let j=0;j<13;j++){
        const w=round(cut*(166+56*sin(11*j)));
        if(w<=0)continue;
        const y=37+j*13;
        p.box(4,y,w,13,'#060410');p.line(w,y,w,y+12,lilac,2);
        for(let k=0;k<4;k++)p.box(w+sin(t*8+k+j)*15,y+3*k,6,2,white);
      }
    }else if(phase===2&&m===2&&!lite&&h>=0&&h<.17){
      // Desaturate the courtyard only, leaving the blade and the hero in colour.
      for(let j=31*448;j<212*448;j++){
        const rgb=c.data[j],l=((rgb&255)+((rgb>>>8)&255)*2+((rgb>>>16)&255))>>2;
        c.data[j]=0xff000000|l*65793;
      }
    }else if(phase===3){
      const r=round(16+61*q);
      if(!lite)ripple(c,208,126,r+27,3*q);
      singularity(p,208,126,r,t,lite,lilac);
    }
  }
  function omen(p,s){
    if(s.i!==5||s.kill||s.entry<.92||s.shift||!s.b.asking)return;
    const {phase,t,b,lite}=s;
    const turn=b.turns??0;
    if(phase===1){
      const j=turn%5,X=216+16*sin(t),Y=95+9*cos(t*1.6);
      loop(p,X,Y,21,31,.32,t,palette[j],4);
      if(!j)skull(p,X,Y,-1,fire,5);
      if(j===1)p.book(X,Y,18);
      if(j===2)chain(p,X-12,Y-10,X+12,Y+6,6,t,gold,5);
      if(j===3)eye(p,X,Y,12,1,blood);
      if(j===4)p.gem(X,Y,10,ink);
    }else if(phase===2){
      const m=turn%3;
      if(!m)tome(p,196,98,39,t,0);
      if(m===1)self(p,188,96,2,t,0);
      if(m===2)for(let j=0;j<3;j++)blade(p,148+j*23,105+j%2*12,PI/2,47,4,lilac);
    }else if(!lite)loop(p,185,122,35,12,-.51,t*2,lilac);
  }
  function attack(p,s,a){
    const {phase,t,lite,impact:h}=s,{z,m,q,hx}=a;
    if(phase===1){
      const X=209,Y=110;
      p.oval(X,Y,33,51,ink);loop(p,X,Y,32,49,.12,t*3,palette[m]);
      if(!m){
        for(let j=0;j<3;j++){
          const x=X-(117+j*11)*z,y=Y+83*z-j*19;
          p.poly(ink,x-21,y+4,x+60,y-27,x+37,y+5,x+3,y+12);
          skull(p,x,y,-1,j?fire:lilac,10*sin(z*PI));
        }
      }else if(m===1){
        tome(p,X,Y,53,t,0);
        for(let j=0;j<3;j++)SilentInfernalArts.rider(p,224-154*z+j*42,144+j*17,.86,t,true);
      }else if(m===2){
        for(let j=0;j<5;j++){
          const u=78+cos(j*1.257+t)*43,v=141+sin(j*1.257+t)*42;
          chain(p,X,Y,X+(u-X)*z,Y+(v-Y)*z,15,t,gold,15);
          p.text(['Ω','Σ','Δ','Θ','Λ'][j],u,v,white,15);
        }
      }else if(m===3){
        SilentInfernalArts.mirror(p,177,134,2,t);
        eye(p,177,123,18,1,blood);
        for(let j=0;j<5;j++)p.line(176,144,177-99*z,122+j*18,blood,2);
      }else singularity(p,202-112*z,105+53*z,round(16+29*z),t,lite,fire);
    }else if(phase===2){
      if(!m)tome(p,217,98,79,t,smooth(z,.29,.63));
      if(m===1)for(let j=0;j<3;j++)self(p,134+j*60,94+j%2*67,j,t,smooth(z,.09+j*.22,.55+j*.22));
      if(m===2){
        tome(p,204,74,98,t,.9);
        for(let j=0;j<6;j++){
          const u=43+26*j,v=102+sin(j*2)*26+64*smooth(z,j*.07,.39+j*.07);
          blade(p,u,v,PI/2,63,5,lilac);
        }
        loop(p,113,190,88,17,0,t*5,lilac);
        if(z>.54){
          const Y=73+127*smooth(z,.54,1);
          blade(p,79,Y,PI/2,152,13,blood,gold);
          eye(p,79,Y-42,13,1,blood);
        }
      }
    }else{
      for(let j=0;j<3;j++){
        const x=78+hx+8*j;
        p.line(62+j*10,206,x,186,coal,4);
        if(j>=s.b.keys)chain(p,x,171,206,126,14,t,j%2?blood:gold,(j-1)*24);
      }
      eye(p,208,126,11+q*18,1,lilac);
    }
  }
  function coronation(p,s){
    const f=s.shift;
    if(!f||s.i!==5||s.event.transition!==3)return;
    p.fade(.78*smooth(f,0,.14)*(1-smooth(f,.23,.48)),()=>p.box(0,0,448,214,ink));
    if(f>.16&&f<.57)for(let j=0;j<18;j++){
      const a=smooth(f,.16+j%3*.04,.57),x=198+j*13,y=192-184*a+sin(4*j)*14;
      p.poly(coal,x-8,y+5,x,y-21,x+14,y-10,x+8,y+17);
      p.line(x,y-21,x+14,y-10,lilac,2);
    }
    if(f>.81)for(let j=0;j<3;j++){
      const v=smooth(f,.81+j*.035,.93+j*.035);
      if(v<1)chain(p,306,122,306+(j-1)*87*v,122+74*v,16,s.t,gold,10);
    }
  }
  return {name,attack,back,omen,coronation};
})();