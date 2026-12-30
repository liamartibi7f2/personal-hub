/* Three joint pinions, cloth and the two counter-rotating orbits share a foot anchor. */
const SilentArchivist=(()=>{
  'use strict';
  const {sin,cos,round,max,min,PI}=Math;
  const night='#090c1e',cloth='#20294a',blue='#425486',gold='#ffc567',light='#fff5d7',ice='#65ffee',shade='#a76944';
  function pinion(p,d,j,t,spread,flight,astral){
    const {line,poly,star,gem}=p;
    const beat=sin(t*3-j*.66),a=-.98+j*.78+beat*.12+flight*.8;
    const reach=(91-j*10)*(astral?1.55:1)*spread;
    const u=d*(15+reach*.32),v=-35+sin(a)*reach*.49+beat*3-9;
    const x=u+d*reach*.3,y=v+sin(a+.52)*reach*.23;
    const rim=astral?ice:gold;
    for(let k=8;k>=0;k--){
      const r=reach*(.57-.033*k),f=a+.099*k+sin(t*3-k*.21-j)*.083;
      const ax=x-d*k*reach*.05,ay=y+k*2;
      const tx=ax+d*(r*cos(f)+7),ty=ay+sin(f)*r+flight*r*.36;
      poly(night,ax-d*9,ay-10,tx+d*2,ty-2,tx-d*5,ty+7,ax,ay+4);
      poly(astral?'#17728c':k%2?'#c88648':'#ffe09b',ax-d*6,ay-7,tx,ty,tx-d*8,ty+5,ax,ay+2);
      line(ax-d*4,ay-6,tx,ty,k%2?rim:light);
      if(k%3===0)star(tx,ty,astral?2:1,light);
    }
    line(0,-32,u,v,night,6);line(0,-33,u,v,rim,3);line(u,v,x,y,night,5);line(u,v,x,y,light,2);
    gem(u,v,4,rim);gem(u,v,2,ice);
  }
  function draw(p,c,x,y,s){
    const {box,line,poly,oval,ring,gem,star,book}=p;
    const {t=0,pairs=1,spread=1,flight=0,cast=0,hurt=0,scale=1,still=false,pen=false,back=false}=s;
    const hover=round(sin(t*2.7)*1.7)+(pairs?4:0);
    p.on(c,()=>{
      c.translate(round(x),round(y-hover));c.scale(scale,scale);
      if(s.left)c.scale(-1,1);
      if(pairs===6)for(const d of [-1,1])for(let j=0;j<3;j++)pinion(p,d,j,t,spread,flight,true);
      if(pairs)for(const d of [-1,1])for(let j=min(3,pairs)-1;j>=0;j--)pinion(p,d,j,t,spread,flight,false);
      else for(let j=0;j<6;j++)line(-9-j*3,-32,-12-j*4,-10+sin(t+j)*4,j%2?ice:gold);
      c.translate(round(cast*6-hurt*5),round(hurt*3));
      for(let j=0;j<3;j++){
        const w=22+flight*22+cast*8+j*5,v=-8-j*6+sin(t*4-j)*4;
        poly(night,7,-34,-14,-32,-w-5,v-5,-w,v+1,-w-10,v+5,-12,-1,5,-4);
        poly(j%2?blue:cloth,-3,-32,-16,-28,-w,v-4,-w+4,v,-w-5,v+3,-8,-6);
        line(-10,-9-j*6,-w-4,v+3,j===1?gold:blue);
      }
      for(const d of [-1,1]){
        const u=d*6;
        box(u-3,-13,7,14,night);box(u-2,-12,5,8,cloth);box(u-2,-6,5,2,gold);
        line(0,-30,12*d,-12,night,6);line(0,-30,12*d,-12,light,3);
      }
      poly(night,-11,-34,11,-33,7,-21,12,-6,1,-12,-12,-6,-8,-21);
      poly(blue,-8,-32,7,-30,4,-19,9,-10,0,-15,-8,-10,-5,-22);
      for(let j=0;j<3;j++)line(-7,-28+4*j,6,-25+4*j,j===2?gold:cloth,2);
      for(let j=0;j<3;j++){
        const a=t*.4+j*PI/3;
        line(-6*cos(a),-26-6*sin(a),6*cos(a),-26+6*sin(a),gold,2);
      }
      star(0,-26,3,ice);
      const reach=15+cast*18;
      line(9,-29,reach,-18-cast*14,night,7);line(9,-29,reach,-18-cast*14,light,4);
      if(!back){
        const tip=pen?17:32,ax=reach+5+cast*18,ay=-17-cast*14;
        line(reach-2,ay+5,ax,ay-tip,night,4);
        line(reach-1,ay+4,ax+1,ay-tip,pen?gold:ice,2);
        if(pen)poly(light,ax,ay-tip,ax+7,ay-tip-8,ax+4,ay-tip+2,ax-2,ay-tip+7);
        else {line(reach-4,ay-9,reach+10,ay-6,gold,2);gem(reach+2,ay-8,3,gold)}
        line(-10,-29,-15,-16,night,6);line(-11,-28,-14,-15,'#df3558',3);
        book(-20,-19+sin(t*2.9)*3,10);
      }
      for(let j=0;j<2;j++){
        let u=-6,v=-32;
        for(let k=1;k<=12;k++){
          const a=-5-k*(3+flight),b=-32+sin(t*4-k*.52+j)*k*.36-j*4;
          line(u,v,a,b,j?gold:'#277f99',j?2:4);u=a;v=b;
        }
      }
      const nod=still?0:round(sin(t*2.3));
      c.translate(0,nod);
      poly(night,-14,-31,-19,-43,-14,-52,-25,-61,-5,-56,5,-57,15,-47,14,-40,19,-33,8,-29);
      poly(cloth,-13,-32,-16,-44,-10,-51,-20,-58,-2,-53,5,-54,12,-47,14,-35);
      poly(blue,-15,-44,-9,-50,-14,-55,2,-52,-5,-48);
      line(-17,-56,3,-52,gold);line(3,-52,13,-42,light,2);
      if(!back){
        poly(night,-10,-34,-4,-44,4,-48,12,-42,14,-34,6,-30,-2,-32);
        line(-10,-35,4,-48,gold);line(4,-48,13,-42,gold);
        if(t%4.4<4.28&&!s.down){box(-1,-40,3,5,ice);box(8,-40,3,5,gold);star(9,-39,2,light)}
        gem(5,-48,3,ice);
      }
      const f=sin(t*5)*2;
      poly(night,-10,-29,-22,-36+f,-21,-30,-26,-31,-20,-26);line(-24,-32+f,-11,-28,'#8a4869');
      if(s.feeling)star(-23,-33+f,3,ice);
      if(pairs)for(let j=0;j<2;j++){
        const r=16+j*6,h=-64+j*4,a=(j?-1:1)*t*1.8;
        ring(0,h,r,4,j?gold:ice);
        gem(cos(a)*r,h+sin(a)*4,2,j?ice:gold);
      }
    });
  }
  return {draw};
})();