/* The decree belongs to the eye. Only the signatures and the scales move.
   Both the first viewing and the replay resolve at the recorded contact. */
const SilentDecree=(()=>{
  'use strict';
  const {sin,cos,PI,min,max,abs,round}=Math;
  const ink='#0a0a1e',plum='#311c39',wine='#81263f',sun='#ffbf55',sand='#d68c58',
    page='#ffedc3',white='#fffdf0',blue='#75ffe1';
  const clamp=x=>max(0,min(1,x)),ease=SilentLiving.ease;
  function scales(p,x,y,w,t,b,prison){
    const {line,gem,ring,poly}=p;
    const tilt=((b.divine??20)-(b.human??20))*.004*w;
    line(x,y-53,x,y+18,ink,7);line(x+2,y-53,x+2,y+18,sun,2);
    for(const d of [-1,1]){
      const u=x+d*w,v=y-d*tilt,col=d<0?sun:blue;
      line(x,y,u,v,ink,6);line(x,y,u,v,page,2);
      line(u,v,u-27,v+37,col);line(u,v,u+27,v+37,col);
      poly(ink,u-32,v+35,u+32,v+35,u+19,v+49,u,v+56,u-19,v+49);
      line(u-31,v+36,u+31,v+36,col,3);gem(u,v,5,col);
      if(d<0){gem(u,v+21,11,col);gem(u,v+21,6,wine)}
      else for(let j=-1;j<=1;j++){
        p.oval(u+j*10,v+20+abs(j)*4,3,4,col);
        p.line(u+j*10,v+24+abs(j)*4,u+j*10,v+34,col,4);
      }
      if(prison)SilentFallen.chain(p,u,v+51,u+d*36,v+86,13,t,sand,6);
    }
    ring(x,y,16,16,sun);gem(x,y,11,ink);gem(x,y,6,page);
  }
  function rupture(p,s,k){
    const {t,x,y,e,lite}=s,{line,poly,box,gem,ring,star}=p;
    const a=k*4.4,f=ease((a-1.05)/.77),open=ease((a-1.84)/1.35);
    if(a<1.82){
      for(let j=0;j<(lite?6:12);j++){
        const r=j*PI/6,u=x+cos(r)*145,v=y+sin(r)*104;
        if(a<.62)p.book(u,v,15);
        else{box(u-5,v-15,11,29,ink);box(u-3,v-13,6,26,sun)}
      }
    }
    if(f>0&&open<1){
      const L=288*open,R=288*f;
      for(const d of [-1,1]){
        const u=288+d*L;
        box(d<0?288-R:u,0,max(0,R-L),324,page);
        for(let j=0;j<20;j++){
          const v=j*17;
          line(u,v,u+d*(5+abs(sin(j*3))*18),v+17,sand,3);
        }
        for(let j=0;j<6;j++)line(u+d*(j+2)*8,0,u+d*(j+2)*8,324,'#b2534738');
        SilentSieges.hand(p,u+d*39,138,49,1-open*.35,t,sand);
      }
      if(a>1.75)star(288,157,46*sin(open*PI),white);
    }
    if(a>2.64&&a<4.15){
      const q=sin(PI*(a-2.64)/1.51);
      ring(x,y,83*q,83*q,sun);
      for(let j=0;j<12;j++){
        const w=j*PI/6;
        gem(x+cos(w)*83*q,y+sin(w)*83*q,5,white);
      }
    }
  }
  function finale(p,c,s){
    const {e,t,dt,impact,lite}=s;
    // A reduced-motion victory is painted directly at sunrise.
    const {line,poly,box,oval,ring,gem,star,text}=p;
    const a=impact<0?dt/e.contact*5.65:5.65+impact/(e.short?1.79:2.45)*2.45;
    const gather=ease((a-2)/1.62),bind=ease((a-4)/1.28),tear=ease((a-5.65)/1.29),day=ease((a-6.28)/1.81);
    // Interpolate three sky stops rather than blending two fullscreen tints.
    const rgb=(r,g,b)=>'#'+[r,g,b].map(v=>round(v).toString(16).padStart(2,'0')).join('');
    c.sky(324,[[0,rgb(9+103*day,11+46*day,30+61*day)],
      [.52,rgb(70+178*day,33+122*day,57+52*day)],[1,rgb(18+237*day,15+220*day,33+127*day)]]);
    if(day>0){
      const v=264-99*day;
      oval(288,v,54,54,page);
      for(let j=0;j<26;j++){
        const x=j*73%576+t*2,y=118+j*37%103;
        oval(x,y,47,2,'#ffe2ac62');line(x-41,y+4,x+19,y+4,'#ffe2ac62');
      }
    }
    for(let j=0;j<35;j++){
      const u=j*17,v=209+j*89%57;
      box(u,v,17,324-v,plum);poly(plum,u-2,v,u+8,v-9,u+19,v);
      for(let k=0;k<4;k++)box(u+4+k%2*6,v+6+round(k/2)*9,2,4,sun);
    }
    if(a<2.6){
      scales(p,288,100,157,t,s.b,true);
      for(const d of [-1,1])SilentFallen.chain(p,288+d*122,0,288,72,22,t,sand,11);
    }
    if(a>2.22&&a<7.68){
      const f=ease((a-2.22)/1.15),g=ease((a-6.15)/1.6);
      SilentApostle.draw(p,c,288,147-294*ease((a-6.92)/.92),{t,phase:4,film:true,lite,open:f*(1-g),death:g,unfold:f});
    }
    if(a>1&&a<2.55){
      const u=336-61*ease((a-1)/1.4),v=92+116*ease((a-1)/1.4);
      poly(ink,u,v,u-32,v-39,u-26,v-58,u-11,v-42,u-9,v-21);
      line(u,v,u-25,v-48,sand);
    }
    for(const d of [-1,1]){
      for(let j=0;j<11;j++){
        const u=288+d*(53+21*j),v=289-(j%3)*6+round(80*(1-gather));
        box(u-6,v-26,13,35,ink);oval(u,v-31,6,7,ink);line(u-5,v-33,u-4,v-28,sand);
        line(u,v-22,u-9*d,v-36,ink,4);box(u-11*d,v-42,2,10,sun);
        star(u-11*d,v-46+sin(t*4+j),3,sun);
      }
    }
    if(a>3&&a<7.72){
      const close=ease((a-3)/1.76);
      for(let j=0;j<12;j++){
        const z=j*PI/6+t*.18,u=288+cos(z)*(238-169*bind),v=145+sin(z)*(106-57*bind);
        const X=u+tear*(j*46+24-u),Y=v+(1-close)*235+tear*(262-v);
        if(tear<.84){
          poly(page,X-9,Y-11,X+6,Y-12,X+10,Y+10,X-6,Y+13);
          for(let m=-1;m<=1;m++)line(X-4,Y+m*4,X+4,Y+m*4,wine);
          gem(X+4,Y+6,3,redSeal(j));
        }
        if(tear)star(X,Y,4,blue);
      }
    }
    if(a>3.94&&a<7.05){
      const w=round(131*ease((a-3.94)/.94)),v=146;
      for(const d of [-1,1]){
        const u=288+d*252*tear;
        poly(ink,u,v-39,u+d*w,v-57,u+d*w,v+37,u,v+55);
        poly(page,u,v-35,u+d*(w-3),v-51,u+d*(w-3),v+31,u,v+49);
        for(let j=0;j<5;j++)line(u+5*d,v+18+4*j,u+(w-9)*d,v+5+4*j,sand);
        for(let j=0;j<6;j++)poly(page,u,v-24+j*12,u+d*11,v-10+j*12,u,v+j*12,u-d*7,v-13+j*12);
      }
      if(a>4.8&&a<5.99){
        const letters=Array.from(e.term||'');
        text(letters.slice(0,Math.ceil(letters.length*clamp((a-4.8)/.78))).join(''),288,156,white,min(24,max(7,Math.floor(316/max(1,letters.length)))));
      }
    }
    if(a>=5.65&&a<7.6){
      for(let j=0;j<(lite?18:78);j++){
        const f=clamp((a-5.65-j%7*.066)/1.38),u=288+(j*179%567-284)*f,v=142-f*173*abs(sin(j*7))+f*f*240;
        line(u,v,u+(j%2?5:-6),v-9,j%2?blue:sun);
        if(j%4===0)star(u,v,4,white);
      }
    }
    box(0,288,576,36,ink);line(0,287,576,287,sand);
    SilentArchivist.draw(p,c,288,286,{t,scale:1.28,pen:true,cast:bind*(1-tear),kneel:1-gather+day*.5});
    box(172,12,232,27,ink);line(173,39,403,39,sand);
    const title=a<2?'SẮC LỆNH CÂN BẰNG':a<4?'NHỮNG NGƯỜI CÒN TÊN':a<6.6?'VẠN DANH QUY NHẤT':'ASTERION  ·  BÌNH MINH';
    text(title,288,33,page,15);
    if(!e.short)text(a<2?'Ta không thể sửa lại thế giới.':a<4?'Nhưng mỗi người có thể ký tên mình.':a<6.6?'Chúng tôi rút lại lời cầu nguyện.':'Không còn ai thuộc về ngươi.',288,311,page,14);
  }
  function redSeal(j){return j%2?wine:'#22685d'}
  return {scales,rupture,finale};
})();
