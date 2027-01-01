/* The hands frame inhabited planets. Each seal extinguishes three eyes. */
const SilentTrueForm=(()=>{
  'use strict';
  const {sin,cos,PI}=Math;
  const ink='#080719',night='#251747',violet='#692f80',rose='#fc4372',gold='#ffbf63',light='#fff3c9';
  function palm(p,x,y,r,d,t,close){
    SilentObservedAnatomy.hand(p,x,y,r,d,t,close,true);
  }
  function draw(p,c,o){
    const {t,cast=0,attack=0,hit=0,eyes=0,lite}=o;
    const {line,poly,oval,ring,gem}=p,f=sin(t*1.6)*6;
    const y=-229+f+hit*9;
    SilentObserved.dial(p,0,y+52,143,t*.06,gold,48);
    for(const d of [-1,1])for(let j=0;j<6;j++){
      const a=j*.53-1.36+.08*sin(t*1.8+j),u=d*(83+cos(a)*106),v=-160+sin(a)*119-cast*11;
      const x=d*(67+j*12),h=-128+j*15;
      line(0,-94,x,h,ink,28);line(x,h,u,v,ink,21);line(x,h,u,v,night,14);line(x,h,u,v,violet,4);
      SilentObservedAnatomy.bone(p,x,h,u,v,10+j%3,7);
      gem(x,h,11,violet);
      if(j%3===1){
        const k=v-34+sin(t*3+j)*4;
        oval(u,k,18,18,night);oval(u-3,k-3,14,14,j===1?'#50328e':wine);
        for(let n=0;n<8;n++)line(u-11+n,k-8+n*2,u+7+n,k-9+n*2,n%2?rose:violet);
        ring(u,k,27,5,gold);
      }
      if(j*2+(d===1?1:0)>=eyes)palm(p,u,v,10+j%3*2,d,t,attack);
      else {gem(u,v,6,night);line(u-7,v+6,u+7,v-7,violet)}
    }
    for(const d of [-1,1]){
      poly(ink,0,y,d*54,y+35,d*136,-153,d*86,-60,d*153,22,0,34);
      for(let j=0;j<8;j++){
        const u=d*(39+j*11),v=-33-j*13;
        poly(j%2?violet:night,d*26,-118,u,v-38,u+d*23,v-51,u,v,d*6,-55);
        line(u,v,u+d*23,v-51,j%3?rose:gold);
      }
      for(let j=0;j<9;j++){
        const u=d*(42+sin(t*2+j)*8+j*6),v=y+107-j*9;
        poly(j%2?night:'#3c2365',d*21,y-5,u,v,d*45,y+69);
        line(d*21,y-5,u,v,violet);
      }
    }
    if(!lite)for(let j=0;j<125;j++)p.dot(sin(j*33)*75,-148+(j*73+t*13)%157,j%5?gold:light);
    const h=-91+f;
    for(let i=0;i<7;i++){
      const r=29+i*5;ring(0,h,r,r*.87,sin(i-t*4)>0?violet:rose);
    }
    oval(0,h,30,30,ink);p.glow(0,h,57,rose,.47+cast*.42);
    ring(0,h,29,29,light);ring(0,h,84,9,gold);
    poly(ink,0,y-48,49,y,32,y+39,0,y+68,-32,y+39,-49,y);
    for(const d of [-1,1]){
      poly(gold,d*28,y-4,d*70,y-47,d*41,y+14,0,y+65,d*18,y+11);
      line(d*34,y+17,d*65,y-39,light,2);
    }
    SilentObserved.crown(p,0,y-23,t);
    SilentObserved.eye(p,0,y+5,38,t,rose);
    p.glow(-6,y+6,51,rose,.39+hit*.5);
    if(attack>.01)palm(p,-199-attack*147,-100+attack*47,15+attack*57,-1,t,attack);
  }
  const wine='#982654';
  return {draw,palm};
})();
