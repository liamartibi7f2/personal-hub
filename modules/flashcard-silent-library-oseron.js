/* Boundary god. Six keys orbit an hourglass on two interleaved ellipses. */
const SilentOseron=(()=>{
  'use strict';
  const {sin,cos,PI,abs}=Math;
  const ink='#102036',jade='#78ffdf',dark='#236479',gold='#f8b957',pearl='#fff5d7',silver='#a2bfd6';
  function gate(p,x,y,r,t){
    p.oval(x,y,r*.73,r,ink);
    for(let i=0;i<9;i++){
      const u=(i+t*2)%9/9;
      p.ring(x,y,r*u*.73,r*u,i%3?dark:jade);
    }
    for(let j=0;j<2;j++){
      const w=r*(.73+j*.11),h=r*(1+j*.09);
      p.ring(x,y,w,h,j?gold:pearl);
      for(let m=0;m<18;m++){
        const a=m*PI/9+t*(j?-.38:.5);
        p.gem(x+w*cos(a),y+h*sin(a),m%3?2:5,j?gold:jade);
      }
    }
    p.glow(x,y,r*.79,jade,.33);p.star(x,y,10,pearl);
  }
  function draw(p,c,x,y,t,size=1,raise=0){
    c.save();c.translate(x,y+sin(t*2)*4);c.scale(size,size);
    const {line,poly,oval,gem}=p;
    SilentObserved.dial(p,0,-155,55,t*.14,pearl);
    const key=(i)=>{
      const a=t*.96+i*PI/3,u=cos(a)*94,v=-79+sin(a)*26;
      p.ring(u,v,6,6,gold);p.ring(u,v,4,4,pearl);
      line(u,v+6,u,v+28,gold,3);line(u,v+22,u+6,v+22,gold,2);line(u,v+27,u+8,v+27,pearl,2);
    };
    for(let i=0;i<6;i++)if(sin(t*.96+i*PI/3)<0)key(i);
    for(const d of [-1,1]){
      for(let i=0;i<8;i++){
        const u=(32+i*6)*d+sin(t*3+i)*6,v=-23-i*12;
        poly(i%2?silver:pearl,d*11,-158,u,v,d*19,-77);
        line(d*16,-144,u,v,pearl);
      }
    }
    poly(ink,0,-161,44,-114,27,-75,61,-2,4,-15,-22,1,-54,-9,-23,-73,-41,-101);
    for(let d of [-1,1]){
      const u=d*(67+raise*13),v=-77-raise*52;
      poly(d===1?silver:pearl,d*7,-142,d*26,-107,d*18,-70,d*45,-10,d*19,-17,0,-9,0,-108);
      line(d*9,-129,d*19,-19,gold,3);line(d*12,-118,d*16,-29,dark,2);
      poly(dark,d*26,-128,d*45,-103,u,v,u-d*19,v+39,d*29,-77);
      line(d*24,-124,u,v,gold,3);line(u,v,u+d*11,v-5,pearl,5);
      for(let i=0;i<3;i++)gem(d*(23+i*8),-121+i*3,7,pearl);
    }
    poly(dark,-18,-177,14,-173,17,-145,-3,-131,-16,-145);
    poly(gold,-19,-166,0,-159,0,-133,-16,-145);
    poly(pearl,-24,-159,-13,-179,8,-181,20,-166,23,-137,6,-163,-4,-151,-4,-165);
    line(-14,-154,-7,-152,ink,2);line(1,-153,9,-156,jade,2);
    gem(0,-117,7,jade);
    for(let d of [-1,1]){
      const h=-79+21*d;
      line(-17,h,17,h,gold,3);poly(jade,-13,h,13,h,0,-79);
      line(-16,-101,-16,-58,gold);line(16,-101,16,-58,gold);
    }
    p.glow(0,-83,35,jade,.45);
    for(let i=0;i<6;i++)if(sin(t*.96+i*PI/3)>=0)key(i);
    c.restore();
  }
  return {gate,draw};
})();
