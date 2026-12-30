/* Asterion. Distances in the long shot: 2 logical pixels per metre. */
const SilentGiants=(()=>{
  'use strict';
  const {sin,cos,round,abs,PI}=Math;
  const ink='#100e21',iron='#312235',ash='#685168',fire='#ff733d',sun='#ffce73',ivory='#ffe5ac';
  function giant(p,c,x,y,h,k,t,col=ink){
    const {line,oval,box,poly,gem}=p;
    const a=sin(t*1.6),s=h/100;
    p.on(c,()=>{
      c.translate(round(x),round(y));c.scale(s,s);
      for(const d of [-1,1]){
        const u=d*10+d*a*11,v=-5-Math.max(0,cos(t*1.6)*d)*9;
        line(d*6,-40,u-4,-23,col,10);line(u-4,-23,u,v,col,7);box(u-6,v,13,5,col);
      }
      c.translate(-3,round(-43+abs(a)*3));
      poly(col,-18,-32,6,-40,19,-26,9,4,-9,4);
      oval(-10,-37,9,12,col);
      for(let j=0;j<4;j++)line(2,-26+j*6,13,-29+j*5,iron,2);
      if(k!==4)box(-17,-40,3,2,sun);
      if(k===0){
        box(4,-51,20,33,col);box(8,-46,11,14,ash);
        poly(col,1,-50,12,-62,26,-50);box(12,-66,2,7,col);
        oval(13+a*2,-38,4,7,iron);line(6,-32,21,-32,sun);
      }else if(k===1){
        for(let j=-1;j<2;j++){box(j*15-4,-49,13,26,col);box(j*15-5,-53,4,6,col);box(j*15+4,-53,4,6,col)}
      }else if(k===2){
        for(let j=0;j<4;j++)line(4+j*3,-31,8+j*5,23+j*3,ash);
      }else if(k===4)oval(-11,-37,7,9,ash);
      for(const d of [-1,1])for(let j=0;j<(k===3?3:k===1?2:1);j++){
        const u=18*d+5*a+j*6*d;
        line(d*12,-27,u,-9+j*8,col,7);line(u,-9+j*8,k===3?-21:u+d*8*a,k===3?-31+j*6:k===2?34:9+j*7,col,6);
      }
    });
  }
  function people(p,x,y,t,n,guard=false){
    for(let j=0;j<n;j++){
      const u=x+j*11,v=y-j%3*2+sin(t*6+j);
      p.oval(u,v-11,2,2,ink);p.box(u-2,v-9,5,6,ink);
      for(const d of [-1,1])p.line(u,v-4,u+d*sin(t*7+j)*3,v,ink,2);
      if(guard){p.line(u+3,v-16,u+3,v-3,ash);p.box(u+1,v-10,4,6,'#993840')}
    }
  }
  function bell(p,x,y,w,col=sun){
    const {poly,line,oval}=p;
    poly(ink,x-w,y,x-w*.69,y-w*.38,x-w*.61,y-w*1.2,x,y-w*1.55,x+w*.61,y-w*1.2,x+w*.69,y-w*.38,x+w,y);
    poly(col,x-w*.88,y-2,x-w*.55,y-w*.45,x-w*.52,y-w*1.14,x,y-w*1.43,x+w*.52,y-w*1.14,x+w*.55,y-w*.4,x+w*.88,y-2);
    poly('#834035',x,y-3,x,y-w*1.43,x+w*.52,y-w*1.14,x+w*.55,y-w*.4,x+w*.88,y-2);
    line(x-w*.5,y-w*.35,x+w*.53,y-w*.35,ivory,2);
    oval(x,y,w,round(w*.2),ink);oval(x,y+1,round(w*.18),round(w*.24),col);
  }
  function city(p,c,i,day=false){
    let seed=402+i*3;const rand=n=>(seed=seed*16807%2147483647)%n;
    const {box,line,poly,oval,glow,ring,gem}=p;
    const cap=day?'#356490':['#201328','#0e1a32','#391c37','#171634','#171032','#0b0719'][i];
    const light=day?'#ffebb3':['#ff995e','#9f98ac','#ffb052','#e56762','#9d6eff','#ffa575'][i];
    c.sky(324,[[0,cap],[.34,day?'#88d9dc':['#ac4a4c','#365074','#c23834','#583553','#50356f','#682b53'][i]],[.68,light],[1,ink]]);
    const sx=i===3?303:212;
    glow(sx,117,118,light,.6);oval(sx,117,43,43,day?ivory:light);
    if(i===3||i===5){oval(sx,117,41,41,ink);ring(sx,117,48,48,sun)}
    for(let j=0;j<110;j++){
      const x=rand(576),y=rand(158),w=rand(58)+6;
      box(x,y,w,1+rand(4),j%3?'#33163439':'#ffc58a42');
      if(j%5===0)oval(x,y,w,rand(8)+1,'#24122b32');
    }
    for(let j=0;j<6;j++){
      const x=rand(576);
      for(let k=0;k<13;k++)oval(x+sin(k*.88+j)*10+k*4,207-k*11,9+k*1.4,9+j,day?'#ffffff24':'#23142927');
    }
    for(let layer=0;layer<3;layer++){
      const wall=(day?['#827284','#534661','#2e2b49']:['#5b314574','#402339ce','#241729'])[layer];
      for(let x=-13;x<592;){
        const w=13+rand(25),h=rand(39)+11,y=186+layer*32-h;
        box(x,y,w,310-y,wall);
        poly(wall,x-2,y,x+w*.46,y-9-rand(16),x+w+3,y);
        if(rand(3)===0){
          box(x+3,y-29,9,34,wall);poly(wall,x,y-28,x+7,y-48,x+14,y-28);
          line(x+7,y-54,x+7,y-39,wall);
        }
        for(let j=0;j<12;j++)if(rand(3))box(x+4+(j%3)*5,y+3+Math.floor(j/3)*7,2,4,rand(4)?'#140d245f':day?ivory:fire);
        x+=w+rand(5);
      }
    }
    for(let j=0;j<12;j++){
      const x=rand(576),y=174+rand(62);
      if(!day)glow(x,y,26,fire,.37);
      for(let k=0;k<5;k++)box(x-5+rand(14),y+rand(12),3,2,day?ivory:fire);
    }
    if(i===0){
      for(const x of [-8,493]){
        box(x,119,103,149,iron);
        for(let j=0;j<3;j++){
          box(x,120+j*45,103,4,ash);
          for(let k=0;k<4;k++){
            const u=x+9+23*k,v=130+j*45;
            box(u,v,13,25,ink);box(u+2,v+1,4,9,rand(2)?fire:ash);line(u,v+11,u+13,v+11,ash);
          }
        }
        for(let j=0;j<6;j++)line(x+11*j,119,x+11*j-7,114-rand(22),iron,4);
      }
    }
    if(i===1||i===3||i===5)for(const x of [18,135,472,562]){
      box(x-12,20,25,260,ink);box(x-9,20,8,260,iron);line(x-10,50,x-10,256,ash);
      for(let j=0;j<5;j++){box(x-16,33+50*j,33,5,iron);box(x-14,34+50*j,30,1,'#b5856b')}
      for(const d of [-1,1])for(let j=0;j<4;j++)line(x,118+j*7,x+95*d,20+j*4,ink,6);
    }
    if(i===2){
      for(let j=0;j<8;j++){box(j*89,230,14,47,ink);line(j*89,230,j*89+75,248,ink,5)}
      box(0,240,576,6,iron);
    }
    if(i===4)for(let j=0;j<14;j++){
      const x=rand(576),y=rand(209);
      poly('#47214d',x-25,y,x+26,y-5,x,y+40);line(x-25,y,x+26,y-5,'#d68ede',2);
      box(x-7,y-25,9,23,iron);
    }
    for(let j=0;j<3;j++)for(let k=0;k<16;k++){
      const x=k*43-19*(j%2),y=268+j*19;
      box(x,y,44,20,ink);box(x+1,y+1,41,16,j%2?'#281b32':'#312339');box(x,y,42,1,'#a36862');
      for(let q=0;q<6;q++)box(x+rand(36),y+rand(16),rand(8)+1,2,rand(2)?ink:iron);
      if(j===0)line(x,y,x-5,y+6,ink,2);
    }
  }
  return {city,people,giant,bell};
})();