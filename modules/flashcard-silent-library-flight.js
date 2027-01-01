/* Flight is posed in local coordinates. The shoulder turns first, the wing tips and scarf follow. */
const SilentFlight=(()=>{
  'use strict';
  const {sin,cos,PI,min,max,abs,round,floor}=Math;
  const {blade,loop,clamp,ease,ramp}=SilentSpellcraftIII;
  const {ink,blood,coal,fire,gold,bone,ice,lilac,white,burst,eye,arc}=SilentSpellcraftIV;
  const smooth=(x,a,b)=>ease(ramp(x,a,b));
  const dark='#0b0921',blue='#193257',teal='#1f94ae',amber='#ac582f',cream='#ffe8aa',violet='#493577';
  const tau=PI*2;
  // A continuous path with non-uniform key times. Tangents are shared across each cut.
  function path(keys,t){
    let i=0;
    while(i<keys.length-2&&keys[i+1][0]<t)i++;
    const a=keys[max(0,i-1)],b=keys[i],c=keys[i+1],d=keys[min(keys.length-1,i+2)];
    const h=c[0]-b[0],q=clamp((t-b[0])/h);
    return b.slice(1).map((v,k)=>{
      const j=k+1;
      return v+(c[j]-v)*ease(q)+q*(1-q)*h*((1-q)*(c[j]-a[j])/(c[0]-a[0])-q*(d[j]-v)/(d[0]-b[0]));
    });
  }
  // x, y, scale, pitch in screen space, extension, roll in turns, thrust
  const launch=[
    [37.4,224,117,1.05,0,1,0,0],[38,187,145,.88,.27,.3,.08,.1],
    [38.35,174,142,.83,.63,1,.07,.25],[38.89,297,84,.69,.65,.4,.03,1],
    [39.43,171,129,.76,.07,.56,-.08,.83],[40.21,116,135,.8,.25,.94,-.12,.22],
    [41.04,151,124,.89,.83,.66,.02,.42],[41.63,255,89,.73,1.19,.45,.23,.84],
    [42.33,178,138,.8,1.05,.79,.66,.47],[42.97,154,137,.78,1.04,.9,.97,.25],
    [43.64,300,105,.47,.89,.24,1.09,1],[44.6,343,94,.12,.4,.19,1,.84]
  ];
  const travel=[
    [0,115,222,.53,.7,.48,.09,.94],[1.18,269,116,.85,.79,.84,.08,.75],
    [2.28,421,184,1,-.2,.56,-.12,.53],[3.41,196,175,.84,-.84,.76,-.33,.77],
    [4.24,147,113,.6,.2,.52,-.03,.74],[5.5,374,171,.79,.89,.69,.17,.62],
    [6.94,173,186,.86,-.62,.58,-.14,.61],[8.46,357,107,.62,.49,.81,.08,.57],
    [9.75,229,185,.83,-.44,.81,-.07,.27],[10.49,346,203,.93,.86,.4,.16,.43],
    [11.15,252,153,.78,3.71,.27,.51,.12],[11.86,178,165,1.03,6.14,.98,1.04,.11],
    [12.52,187,168,1.23,6.65,.89,1.12,.18],[13.18,263,123,.92,7.43,.66,1.27,.62],
    [13.72,362,163,.77,7.68,.23,1.33,1],[14.63,428,123,.24,6.85,.15,1.02,1],
    [15,402,89,.36,3.03,.18,1,.73],[15.92,319,159,.97,3.42,.24,1.08,.92],
    [16.72,205,195,.88,4.14,.41,1.19,.51],[17.46,241,158,1.08,6.14,1,1.01,.08],
    [18.48,304,124,.86,6.41,.82,.95,.18],[19.93,297,147,.65,6.27,.91,1,.08],
    [20.95,278,136,.55,6.24,.75,.98,.16],[22.6,204,109,.67,6.05,.86,.95,.12],
    [24.3,161,124,.8,6.69,1,1.08,.16],[24.87,182,113,.78,7.79,.57,1.17,.52],
    [25.64,339,221,.26,8.36,.19,1.08,1],[26,387,316,.12,8.89,.17,1,.7]
  ];
  function flyer(p,t,pose,lite,slash=0){
    const [X,Y,S,A,span,roll,thrust]=pose;
    const C=cos(A)*S,D=sin(A)*S,R=cos(tau*roll),B=sin(tau*roll);
    // Roll the wing plane while preserving the volume of the torso.
    const x=(u,v)=>X+C*u-D*v,y=(u,v)=>Y+D*u+C*v;
    function shape(col,...xy){
      for(let j=0;j<xy.length;j+=2){
        const u=xy[j],v=xy[j+1];xy[j]=x(u,v);xy[j+1]=y(u,v);
      }
      p.poly(col,...xy);
    }
    function str(u,v,l,h,col,w=1){p.line(x(u,v),y(u,v),x(l,h),y(l,h),col,max(1,round(S*w)))}
    const gem=(u,v,r,col)=>p.gem(x(u,v),y(u,v),max(1,round(S*r)),col);
    if(S<.28){p.star(X,Y,round(22*S),white);return}
    const near=B>0?1:-1;
    function wing(d){
      const f=(.42+.58*abs(R))*(1+.22*d*B),w=d*f;
      const pulse=sin(t*6.4-d*.38);
      for(let k=2;k>=0;k--){
        const open=span*(1-k*.085),bend=sin(t*6.4-.7-k*.62);
        const elbow=23+open*(16+5*pulse),h=-21+14*k+12*(1-open)+bend*5;
        const length=52+open*(58-10*k);
        const sweep=-.66+(.39*k)+1.58*(1-open)+.15*bend;
        const count=lite?4:7;
        for(let j=count-1;j>=0;j--){
          const n=j/(count-1),a=sweep+n*.53;
          const u=w*(17+cos(a)*length*(1-.33*n)),v=h+sin(a)*length*.75+n*17+7*thrust;
          const m=w*elbow,z=h+n*12;
          const dx=-sin(a)*d*5,dy=cos(a)*7;
          if(!lite&&j===0){
            // Separate long spectral pinions leave a cyan trail under acceleration.
            const tip=u*1.13,high=v-8+thrust*24;
            shape(teal,m,z,tip,high,u,v+4);
            str(m,z-1,tip,high,ice,2);
            if(thrust>.35)str(tip,high,tip+sin(t*8+k)*5,high+52*thrust,'#78ffe99c',2);
          }
          shape(dark,6*d,-8+k*6,m-dx,z-dy,u,v,m+dx*2,z+dy*2,6*d,9);
          shape(j%2?amber:teal,d*8,-6+k*6,m-dx*.6,z-dy*.62,u,v,m+dx,z+dy,8*d,7);
          const root=d*(9+j*1.4);
          shape(k===0?'#267c9d':k===1?'#4c3c71':'#976033',root,-4+k*4,m,z-dy*.6,u,v,m+dx,z+dy*.55);
          shape(j%2?cream:white,m-dx*.68,z-dy*.65,u,v,m+dx*.7,z+dy*.71);
          str(root,-4+k*4,m,z,j%2?gold:ice);
          str(m,z,(m+u)*.5,(z+v)*.5,j%2?amber:teal,2);
          str(m,z,u,v,j%2?gold:ice);
        }
        str(d*8,-7,w*elbow,h,dark,7);str(d*8,-7,w*elbow,h,gold,4);
        str(d*9,-9,w*elbow,h-2,white);
        gem(w*elbow,h,5,dark);gem(w*elbow,h,3,ice);
      }
    }
    wing(-near);
    if(abs(B)<.86)wing(near);
    for(const d of [-1,1]){
      const u=d*(7+7*span)+sin(t*5)*3,v=33+d*6*B;
      str(d*5,8,u,v-9,dark,9);str(u,v-9,u+2*d,v+5,dark,7);
      str(u,v-7,u+2*d,v+3,cream,3);str(u,v-8,u+4*d,v-11,gold,3);
      for(let j=0;j<3;j++){
        const m=sin(t*5-j)*9+d*(j*7+8),n=29+10*j+thrust*18;
        shape(j===1?teal:blue,0,0,d*12,3,m,n,m*.54,n-13);
        str(d*9,5,m,n,j===1?ice:gold);
      }
    }
    shape(dark,-15,-12,0,-17,15,-12,9,16,-9,16);
    shape(blue,-12,-9,0,-12,12,-9,7,14,-7,14);
    for(const d of [-1,1]){
      const u=d*(14+span*9),v=11+thrust*11;
      const arm=d>0&&slash>0;
      const wrist=arm?28:18*d,level=arm?-13+slash*19:v;
      str(d*11,-8,u,0,dark,9);str(u,0,wrist,level,dark,8);
      str(u,0,wrist,level,gold,4);gem(wrist,level,3,white);
      shape(gold,d*5,-9,d*21,-16,d*15,-3,d*6,1);str(d*8,-8,d*20,-15,white,2);
      str(d*9,-1,0,10,ice,2);
      if(arm){
        const a=A-1.9+slash*2.3,L=65*S;
        blade(p,x(wrist,level)+cos(a)*L,y(wrist,level)+sin(a)*L,a,L,5*S,ice);
      }
    }
    gem(0,1,6,gold);gem(0,1,3,ice);
    // The mask turns toward the viewer on the roll. A loose lock of hair trails the head.
    shape(dark,-15,-10,-14,-23,-5,-31,8,-30,15,-20,12,-10,0,-5);
    shape(cream,-13,-14,-11,-24,0,-29,10,-25,12,-12,0,-7);
    for(let j=-2;j<=2;j++){
      const u=j*5;
      shape(j%2?white:gold,u-4,-22,u+3,-26,u+sin(t*6+j)*3-B*9,-7+abs(j)*2+thrust*6);
    }
    if(R<.2||slash>0){
      shape(blue,-8,-18,8,-18,6,-9,0,-6,-7,-10);
      str(-6,-15,-2,-14,ice,2);str(2,-14,6,-15,white,2);
    }
    if(abs(B)>=.86)wing(near);
    loop(p,x(0,-32),y(0,-32),S*19,S*5,A,t,gold,6);
    gem(0,-28,4,white);
  }
  function trail(p,keys,t,lite){
    const [X,Y,S,A,span,roll,speed]=path(keys,t);
    if(speed<.23)return;
    for(const d of [-1,1]){
      let x,y;
      for(let j=0;j<=(lite?5:11);j++){
        const [u,v,r,a,w]=path(keys,t-j*(lite?.059:.031));
        const m=u+r*(cos(a)*21*d-sin(a)*18),n=v+r*(sin(a)*21*d+cos(a)*18);
        if(j)p.line(x,y,m,n,d<0?'#61ffffbb':'#ffcc74bb',max(1,round((5-j*.5)*speed)));
        x=m;y=n;
      }
    }
  }
  const skies=new WeakMap();
  function horizon(p,c,t,lite){
    let sky=skies.get(p);
    if(!sky){
      sky=p.layer(448,252);sky.opaque=true;
      p.on(sky,()=>{
      p.box(0,0,448,252,dark);
      for(let i=0;i<10;i++)p.box(0,15+i*23,448,24,['#100c25','#231133','#391136','#481635','#631735','#892035','#b92c35','#ea5130','#ff8f42','#ffcc69'][i]);
      p.oval(132,118,54,54,'#f85d39');
      p.oval(132,118,47,47,'#ffb644');
      p.oval(144,112,44,44,'#6b1b36');
      for(let layer=0;layer<3;layer++)for(let j=0;j<18;j++){
        const u=j*28-19,v=159+layer*23+sin(j*2.3+layer)*14;
        const col=['#81233b','#54152c','#2d102a'][layer];
        p.poly(col,u-19,v+22,u+11,v-15,u+39,v+24);
        p.box(u-18,v+21,59,64,col);
        if(j%4===1){
          p.box(u,v-52,18,71,col);p.poly(col,u-2,v-52,u+9,v-81,u+20,v-52);
          for(let h=0;h<4;h++)p.box(u+6,v-46+h*13,3,7,fire);
        }
      }
      });
      skies.set(p,sky);
    }
    c.blit(sky,0,0);
    for(let j=0;j<(lite?19:37);j++){
        const k=j%3,u=((j*137+475-t*(9+9*k))%514+514)%514,v=(j*71+t*(35+k*61))%310-21;
        if(k===0){p.line(u,v,u+8,v-23,fire,2);continue}
        const w=8+k*8;
        p.poly(k===2?dark:coal,u-w,v,u+w,v-6,u+6,v+w,u-3,v+w*.6);
        p.line(u-w,v,u+w,v-6,fire,2);
        if(j%2)p.box(u-5,v-24,9,22,dark);
      }
      for(const d of [-1,1])for(let j=0;j<7;j++){
        const u=224+d*(186+sin(j)*22),v=(t*116+j*61)%350-50;
        p.box(u-11,v,22,62,ink);p.box(u-7,v,3,60,coal);p.box(u-16,v,32,6,ink);
        p.line(u-13,v+4,u+12,v+4,fire);p.gem(u,v+16,4,fire);p.gem(u,v+16,2,bone);
      }
    if(t<37.86){
      const f=1-smooth(t,37.5,37.86);
      for(let j=0;j<14;j++){
        const w=round(f*235);
        for(const d of [-1,1]){
          const x=224+224*d;
          p.poly(dark,x,j*18,x-d*w,j*18-6,x-d*(w+5),j*18+21,x,j*18+21);
          p.line(x-d*w,j*18,x-d*w,j*18+19,ice);
        }
      }
    }
    if(t<39){
      const q=smooth(t,38.23,38.96);
      burst(p,174,142,q,136,gold,lite);
      for(let j=0;j<3;j++)p.ring(174,154,round(q*125)+j*4,round(q*31)+j*2,ice);
    }
  }
  function gate(p,x,y,r,t){
    p.oval(x,y,r,r,dark);
    for(let j=0;j<4;j++)p.ring(x,y,r+j*3,r+j*3,j%2?gold:ice);
    for(let j=0;j<12;j++){
      const a=t*.7+j*PI/6,u=x+cos(a)*r,v=y+sin(a)*r;
      p.line(u,v,x+cos(a+.27)*r,y+sin(a+.27)*r,white,2);
      p.gem(u,v,4,gold);p.star(u,v,2,white);
      p.line(u,v,x+cos(a)*r*.4,y+sin(a)*r*.4,blue);
    }
    p.star(x,y,6,white);
  }
  function departure(p,c,t,lite){
    if(t<37.5){
      const q=smooth(t,32.4,36.7);
      for(let j=0;j<3;j++){
        const r=((t*1.1+j/3)%1)*83;
        p.ring(224,124,r,r*.84,j?ice:gold);
      }
      const x=224+112*q,y=117-48*q;
      p.line(224,127,x,y,gold,2);p.star(x,y,5+sin(t*9)*3,white);
      if(t>35){p.book(287,146,17);loop(p,x,y,37,19,-.3,t,ice)}
      return;
    }
    horizon(p,c,t,lite);
    const q=smooth(t,41.13,42.53),pose=path(launch,t);
    if(t>39.38){
      const cut=smooth(t,39.38,41.38);
      p.line(343-39*cut,94+60*cut,343+39*cut,94-60*cut,white,3);
      if(q>0)gate(p,343,94,round(65*q),t);
      if(t<41.65)p.line(pose[0],pose[1],343,94,gold);
      if(t>40.75&&t<41.82)arc(p,273,97,58,t*4,9,ice);
    }
    trail(p,launch,t,lite);
    flyer(p,t,pose,lite,t>40.48&&t<41.88?ramp(t,40.48,41.7):0);
    if(t>43.49){
      const f=smooth(t,43.49,44.6);
      for(let j=0;j<18;j++){
        const a=j*2.4;
        p.line(343+cos(a)*53,94+sin(a)*53,343+cos(a)*(54+277*f),94+sin(a)*(54+277*f),j%2?ice:white,2);
      }
      p.fade(f,()=>p.box(0,0,448,252,white));
    }
  }
  function memory(p,x,y,n,t,lite){
    // Small, self-contained fragments of the four worlds on torn pages.
    const {line,poly,box,gem}=p;
    const col=[gold,fire,ice,lilac][n];
    poly(dark,x-101,y-51,x-28,y-68,x+12,y-50,x+86,y-72,x+96,y+32,x+18,y+71,x-91,y+41);
    for(let d of [-1,1]){
      line(x+d*92,y-53,x+d*82,y+41,col,3);line(x+d*82,y+41,x,y+66,col,2);
      gem(x+d*85,y+39,5,white);
    }
    if(!n){
      for(let j=-2;j<=2;j++)for(let k=0;k<5;k++){
        const u=x+j*31+j*k*2,v=y-39+k*16;
        box(u-14,v,30,15,coal);
        for(let h=-2;h<=2;h++)box(u+5*h,v+abs(h),3,12-abs(h),[fire,amber,teal,gold,blue][h+2]);
        line(u-14,v+13,u+14,v+13,gold);
      }
      p.book(x,y+12,30);
    }else if(n===1){
      p.oval(x,y-8,37,37,fire);p.oval(x,y-8,29,29,gold);
      for(let j=-3;j<=3;j++){
        const u=x+j*20,v=y-16+sin(j*2)*14;
        box(u-10,v,21,y+34-v,blue);poly(violet,u-12,v,u,v-26,u+12,v);
        line(u-9,v,u-9,y+33,cream,2);box(u-3,v+5,6,12,gold);
      }
    }else if(n===2){
      for(let j=0;j<12;j++){
        const a=t*.4+j*PI/6,u=x+cos(a)*69,v=y+sin(a)*42;
        line(u,v,x+cos(a+2.6)*69,y+sin(a+2.6)*42,violet);
        p.star(u,v,5,ice);
      }
      eye(p,x,y,24,.87,gold);
    }else{
      for(let j=-3;j<=3;j++){
        const u=x+j*14;
        poly(coal,u-9,y+41,u,y-61+abs(j)*6,u+8,y+39);
        line(u,y-61+abs(j)*6,u+5,y+26,lilac,2);
      }
      const Y=y-8+smooth(t,8.84,9.39)*6;
      poly(ink,x-55,y+37,x-37,y-12,x,Y,x+42,y-14,x+54,y+35);
      gem(x,Y,24,bone);poly(blood,x,Y-24,x+23,Y,x,Y+24);
      line(x-10,Y,x+11,Y,ink,5);p.star(x-5,Y,3,ice);
      for(let j=-2;j<=2;j++)line(x+5*j,Y-14,x+8*j,Y-35+abs(j)*4,gold,3);
    }
    p.text(['I','II','III','IV'][n],x,y+55,white,16);
  }
  function passage(p,t,lite){
    const [x,y,z,a,w,r,speed]=path(travel,t);
    const danger=smooth(t,9.65,10.43)*(1-smooth(t,12.81,13.43));
    const U=309+sin(t*1.76)*84+74*smooth(t,12,14),V=140+cos(t*2.1)*36;
    if(danger)p.fade(danger,()=>p.box(0,0,576,324,'#87142b9c'));
    for(let j=0;j<(lite?44:108);j++){
      const a=j*2.4,d=(t*(.36+j%4*.15)+j*.117)%1,m=24+d*d*385;
      const u=U+cos(a)*m,v=V+sin(a)*m*.7,h=1+d*d*(.12+.21*speed);
      p.line(u,v,U+(u-U)*h,V+(v-V)*h,j%5?'#68518c':ice,j%9?1:2);
      if(j%11===0)p.star(u,v,2,white);
    }
    if(t<10||t>12.8)for(let j=0;j<3;j++){
      const f=(t*.56+j/3)%1,R=34+f*f*312;
      loop(p,U,V,R,R*.71,.18*sin(t+j),t*.32,j===1?gold:teal,12);
    }
    if(t<3.86){
      p.text('F E E L I N G',124,48,ice,16);
      p.text('NHÂN GIỚI    /    07 · 18 · 112 · 06',288,285,white,13);
    }
    if(t>3.7&&t<10.1){
      const n=min(3,floor((t-3.7)/1.6)),f=(t-3.7)/1.6-n;
      p.fade(ramp(f,0,.12)*(1-ramp(f,.81,1)),()=>memory(p,n%2?422:144,140+36*f,n,t,lite));
    }
    if(danger>0)p.fade(danger,()=>{
      const m=smooth(t,12.54,13.35);
      for(let j=-3;j<=3;j++){
        const X=415+j*31,Y=123+abs(j)*7;
        p.poly(ink,X,Y,X+j*9,Y-89,X+17,Y-20);
        p.line(X,Y,X+j*9,Y-74,blood,2);
      }
      eye(p,409,117,76,.92,blood);
      for(let j=0;j<3;j++){
        const u=473-j*31,v=52+j*86,d=u+(312-u)*(1-m),h=v+(169-v)*(1-m);
        SilentFallen.chain(p,u,v,d,h,24,t,j===1?gold:blood,34*(j-1));
        for(let k=-2;k<=2;k++)p.line(d+26,h+k*6,d,h+k*9,bone,3);
      }
      p.gem(312,169,8*(1-m),lilac);
      if(m>0)burst(p,312,169,m,67,lilac,lite)
    });
    if(t>12.92)gate(p,428,123,round(51*smooth(t,12.92,13.83)),t);
    if(t>9.13&&t<10.4){
      const f=smooth(t,9.13,10.4);
      p.gem(418-106*f,136+33*f,6,lilac);
    }
    SilentArchivist.flight(p,t,[x,y,z,a,w,r,speed]);
    if(!lite)for(let j=0;j<9;j++){
      const f=(t*.95+j*.247)%1,a=j*2.4;
      const u=U+cos(a)*(260+f*205),v=V+sin(a)*(146+f*159);
      p.poly(dark,u-28,v,u+11,v-22,u+39,v+8,u-34,v+22);p.line(u-28,v,u+11,v-22,lilac,2);
    }
    if((t>0&&t<.33)||t>14.21)p.fade(t<1?1-ramp(t,0,.33):smooth(t,14.21,15),()=>p.box(0,0,576,324,white));
  }
  function arrival(p,t,lite){
    const pose=path(travel,t);
    if(t<17.66){
      const f=smooth(t,15,17.66);
      for(let j=0;j<10;j++){
        const u=j*68-30,v=268+sin(j)*23-210*f;
        p.oval(u,v,82,29,'#ab84976e');
      }
      for(let j=0;j<3;j++){
        const r=round(166*ramp(t,15+j*.36,16.8+j*.36));
        p.ring(322,150-j*39,r,r*.23,cream);
      }
    }
    if(t>=21){
      const f=smooth(t,21,23.1),h=184-f*81;
      p.fade(ramp(t,21,21.54),()=>{
      for(let j=-4;j<=4;j++){
        const u=426+j*18;
        p.poly(dark,426,h,u-9,h+151,u+12,h+140);
        p.line(u,h+20,u+j*6,h+112,coal,5);
        const v=h+32+(j*93+t*65)%107;
        p.gem(426+j*7,v,4,blood);
      }
      for(let j=-4;j<=4;j++){
        const u=426+j*14;
        const x=u+j*9+sin(t*3+j)*7,v=h-68+abs(j)*6;
        p.poly(dark,u-9,h-15,x,v,u+14,h-10);
        p.line(u-3,h-21,x,v,j%2?blood:amber,2);
        const y=h+96+sin(t*4+j)*16;
        p.line(u,h+21,x,y,coal,5);p.line(x,y,x-7,y+13,blood,2);
      }
      p.oval(426,h,78,50,dark);eye(p,426,h,65,f,blood);
      for(let j=0;j<22;j++){
        const a=PI*j/11;
        p.line(426+69*cos(a),h+37*sin(a),426+78*cos(a+.13),h+46*sin(a+.13),j%2?blood:gold,2);
      }
      for(let j=0;j<6;j++){
        const u=389+j*14,v=h+31+(t*67+j*43)%92;
        p.poly(dark,u-9,v-6,u,v,u+9,v-6,u+5,v+7,u-6,v+7);
        p.star(u,v+2,2,fire);
      }
      });
    }
    if(t>17.2&&t<24.9){
      const u=pose[0],v=pose[1];
      p.line(u+9,v-21,480,-40,dark,2);
      p.line(u+10,v-21,481,-40,amber);
    }
    SilentArchivist.flight(p,t,pose);
    if(t>15&&t<15.42)p.fade(1-ramp(t,15,15.42),()=>p.box(0,0,576,324,white));
    if(!lite&&abs(t-17.4)<.55)burst(p,241,150,ramp(t,16.85,17.95),106,ice,lite);
  }
  return {departure,passage,arrival};
})();
