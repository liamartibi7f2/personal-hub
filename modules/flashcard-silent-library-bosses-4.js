/* Infernal bestiary. All parts pivot around a fixed ground anchor. */
const SilentInfernalBoss=(()=>{
  'use strict';
  const {sin,cos,round,PI,abs}=Math;
  const ink='#0e091b',coal='#24162e',slate='#48304b',edge='#86506a',gold='#ec9e43',sun='#ffdf85',
    fire='#ff5326',red='#ba1a42',blood='#641637',bone='#f3d4a1',white='#fff7cf',ice='#6cfce4',blue='#23748f';
  function draw(p,c,i,x,y,s){
    const {poly,line,box,oval,gem,ring,glow,star,dot}=p;
    const {t,phase,cast,attack,hit,death:d,unfold,lite,b}=s;
    const rage=phase>1,final=phase===3,breath=sin(t*(rage?3.5:2.45));
    const chain=(x,y,u,v,n,h=6)=>SilentFallen.chain(p,x,y,u,v,n,t,edge,h);
    const part=(x,y,fn,side=1)=>p.on(c,()=>{c.translate(round(x),round(y));c.scale(side,1);fn()});
    function spike(x,y,u,v,w,col,hi=bone){
      poly(ink,x-w-1,y,u,v,x+w+1,y+2);
      poly(col,x-w,y,u,v+2,x+1,y+1,x+w,y);
      line(x-w,y,u,v,hi);
    }
    function plate(x,y,w,h,col,rim){
      poly(ink,x-w-2,y-h,x+w+2,y-h,x+w,y+h*.52,x,y+h+2,x-w,y+h*.52);
      poly(col,x-w,y-h+2,x+w,y-h+2,x+w-2,y+h*.42,x,y+h,x-w+2,y+h*.42);
      poly('#0f091c72',x,y-h+2,x+w,y-h+2,x+w-2,y+h*.4,x,y+h);
      line(x-w,y-h,x,y-h*.63,rim,2);line(x,y-h*.63,x+w,y-h,rim);
      line(x-w+2,y+h*.45,x,y+h,rim);
    }
    function flame(x,y,w,h,a,col=fire){
      const q=sin(t*7+a)*w*.72;
      poly(col,x-w,y,x-w*.6,y-h*.6,x-2,y-h*.35,x+q,y-h,x+w*.4,y-h*.6,x+w,y,x,y+3);
      poly(white,x-w*.4,y,x+q*.6,y-h*.61,x+w*.42,y);
    }
    function skull(x,y,r,col){
      oval(x,y,r,r,ink);oval(x,y,r-2,r-2,bone);box(x-r*.52,y+3,r,round(r*.8),bone);
      for(const a of [-1,1]){
        oval(x+a*r*.4,y+1,r*.32,r*.3,ink);dot(x+a*r*.4,y+1,col);
        line(x+a*r*.7,y-r*.27,x+a*2,y-1,'#aa6959',2);
      }
      for(let j=-1;j<=1;j++)line(x+j*3,y+r*.68,x+j*3,y+r*1.2,ink);
    }
    function blade(x,y,u,v,w,col){
      const len=Math.hypot(u-x,v-y),a=(v-y)/len*w,h=-(u-x)/len*w;
      const m=x*.2+u*.8,n=y*.2+v*.8;
      poly(ink,x-a,y-h,x+a,y+h,m+a,n+h,u,v,m-a,n-h);
      poly(slate,x,y,x+a*.84,y+h*.84,m+a*.84,n+h*.84,u,v);
      line(x-a,y-h,m-a,n-h,col,2);line(m-a,n-h,u,v,white);
      line(x,y,m,n,col);line(x-a*2,y-h*2,x+a*2,y+h*2,gold,3);gem(x,y,5,col);
    }
    function hound(){
      const stride=s.motion?.active?sin(t*26)*12:sin(t*4)*4,low=cast*7+hit*5;
      let u=21,v=-28;
      for(let j=0;j<15;j++){
        const a=22+j*2.2,h=-29-j*1.45+sin(t*5-j*.4)*j*.42;
        line(u,v,a,h,ink,6);line(u+1,v+1,a,h,fire,3);
        if(j%3===0)flame(a,h,3,9+j*.4,j);
        u=a;v=h;
      }
      for(const a of [-1,1])for(const j of [-1,1]){
        const x=a*18+j*6,m=x+a*7+stride*j,n=x-4+stride*j;
        line(x,-25+low,m,-13,ink,8);line(m,-13,n,-4,ink,6);
        line(x+2,-23+low,m+2,-13,edge,2);line(m+2,-12,n+2,-4,slate,3);
        box(n-5,-5,11,5,ink);for(let k=0;k<3;k++)line(n-4+k*3,-4,n-7+k*3,-1,bone);
      }
      part(0,-28+low+breath*2,()=>{
        oval(0,0,30,15,ink);oval(2,-3,25,11,blood);
        for(let j=0;j<7;j++){
          const a=-15+j*6;
          spike(a,-10,a+8,-20-abs(sin(j))*7,5,slate,edge);
          if(rage)flame(a,-14,4,12+6*sin(t*6+j),j);
          line(a,-9,a+3,2,ink,5);line(a,-9,a+4,1,bone,2);line(a+4,1,a,9,edge,2);
        }
        if(!lite)glow(-6,0,18,fire,.6);
        for(let j=0;j<4;j++)box(-11+j*6,-4,2,7,sun);
        chain(-22,-13,-18,12,6,3);
        part(-24-attack*8,-10+sin(t*4)*2+cast*6,()=>{
          spike(-5,-8,-12,-29,7,slate);spike(7,-8,17,-25,7,slate);
          poly(ink,-23,2,-14,-4,-10,-15,6,-18,19,-9,10,9,1,14,-19,10);
          poly(slate,-21,3,-11,-3,-8,-13,9,-14,2,-4,-5,4);
          const jaw=round(4+cast*5+attack*6);
          poly(ink,-20,7+jaw,1,6,3,11,-16,11+jaw);
          line(-19,7+jaw,-2,7,red,2);
          for(let k=0;k<5;k++)spike(-17+k*3,5,-16+k*3,10+k%2*3,1,white,white);
          for(let k=0;k<4;k++)line(-11+k*5,-3-k*.9,-8+k*5,-4-k*.9,k%2?fire:sun,2);
          star(-9,-4,2,fire);
        });
      });
    }
    function knight(){
      const col=rage?fire:ice;
      for(let j=0;j<8;j++){
        const a=-20+j*8,u=a+14+sin(t*3+j*.55)*7;
        poly(j%2?blood:'#431530',a,-83,a+12,-85,u+11,-10,u,-17,u-7,-5);
        line(a,-82,u,-17,red);
      }
      for(const a of [-1,1])part(0,0,()=>{
        plate(13,-33,11,19,slate,edge);plate(18,-16,10,14,coal,bone);
        box(9,-6,22,6,ink);line(10,-6,28,-4,gold,2);
      },a);
      part(0,-71+breath*2+hit*9,()=>{
        plate(0,5,25,27,slate,bone);
        for(let j=0;j<4;j++)plate(0,j*8,20-j,8,coal,edge);
        for(const a of [-1,1])part(0,0,()=>{
          plate(24,-4,16,13,slate,gold);spike(26,-14,35,-30,6,edge);
          line(27,3,33,26,ink,12);line(28,3,34,26,edge,6);plate(35,23,9,14,coal,bone);
        },a);
        for(let j=-2;j<=2;j++)flame(j*4,-18,5,16+sin(t*5+j)*6,j,col);
        const k=rage?unfold:0;
        part(40*(1-k),31-62*k-19*sin(PI*k),()=>{
          skull(0,0,14,col);
          plate(0,-9,16,7,slate,bone);
          for(const a of [-1,1])spike(a*11,-12,a*20,-31,5,slate,gold);
          if(rage)line(-8,0,7,0,col,2);
        });
        gem(0,-4,6,col);
        const lift=rage?unfold:cast*.36;
        if(!(s.motion?.active&&s.motion.m===1))blade(-30-attack*11,31-lift*11,-72+attack*19,67-126*lift+attack*54,9,col);
        if(b.challenge==='memory')for(let j=0;j<5;j++)skull(-39+cos(j*1.26+t)*23,4+sin(j*1.26+t)*24,6,col);
      });
    }
    function jailer(){
      const r=65,angle=t*(rage?1.3:.26);
      ring(0,-80,r,r,ink);ring(0,-80,r-2,r-2,gold);ring(0,-80,55,55,edge);
      for(let j=0;j<16;j++){
        const a=angle+j*PI/8;
        line(0,-80,cos(a)*r,-80+sin(a)*r,ink,4);
        gem(cos(a)*r,-80+sin(a)*r,4,j%2?red:gold);
      }
      for(const a of [-1,1])part(0,0,()=>{
        plate(21,-21,17,21,slate,edge);
        chain(17,-13,48,-5,8,3);
        if(!rage)chain(46,-6,80,-3,7,2);
        for(let j=0;j<3;j++){
          const u=56+j*10+cast*9+(rage?unfold*(23-j*4):0),v=-115+j*39+sin(t*3+j+a)*9-attack*12-(rage?unfold*(14-j*5):0);
          line(20,-79,u,v,ink,15);line(21,-77,u,v,slate,9);line(22,-77,u,v,gold,2);
          plate(u,v,11,12,slate,bone);gem(u,v,4,fire);
          chain(u,v,u+7,v+21,5,2);
          line(u+7,v+19,u+4,v+28,bone,3);line(u+4,v+28,u-3,v+23,gold,3);
        }
      },a);
      plate(0,-75,40,44,coal,edge);
      for(let j=-3;j<=3;j++)flame(j*6,-49,6,28+sin(t*7+j)*8,j,fire);
      const spread=rage?unfold:0;
      for(let j=-3;j<=3;j++){
        const dx=j===0?0:Math.sign(j)*spread*24;
        line(j*8+dx,-96,j*8+dx*1.45,-46,ink,4);
        if(spread&&j)line(j*8+dx,-96,j*8+dx*1.45,-46,gold);
      }
      if(rage){
        const z=round(spread*22);
        oval(0,-73,z,round(z*.77),ink);ring(0,-73,z,round(z*.77),fire);
        oval(0,-73,round(z*.8),round(z*.48),gold);
        oval(round(3*sin(t*2)),-73,4,round(z*.53),blood);
        star(-5,-77,3,white);
        for(const a of [-1,1])flame(34*a,-109,11,42+breath*8,a);
      }
      box(-29,-50,59,5,gold);box(-29,-97,59,4,gold);
      if(!rage)for(const a of [-1,1])chain(a*39,-104,-a*28,-39,18,14);
      part(0,-114+breath*3+hit*6,()=>{
        plate(0,1,21,24,slate,bone);line(-12,-5,11,-5,ink,6);line(-10,-3,10,-3,fire,2);
        for(let j=-2;j<=2;j++)box(j*5,4,3,11,ink);
        for(const a of [-1,1])spike(a*12,-14,a*24,-36,6,edge);
      });
    }
    function queen(){
      const h=-79+breath*4+hit*6;
      for(const side of [-1,1])part(0,h,()=>{
        for(let j=0;j<(rage?2:1);j++){
          const w=(j?79:98)*(j?unfold:1),v=-56+j*64+sin(t*3+j)*7;
          if(w<3)continue;
          poly(ink,5,0,w*.49,v-10,w,v-3,w*.8,v+51,w*.56,v+41,w*.4,v+61,6,13);
          for(let k=1;k<=4;k++){
            const u=w*(1-k*.15),d=v+22+(k%2)*23;
            poly(k%2?blood:'#941435',w*.5,v-7,u+w*.12,d-16,u,d,10,9);
            line(w*.5,v-7,u,d,ink,3);line(w*.5,v-7,u,d,red);
          }
          line(7,0,w*.48,v-10,ink,5);line(w*.48,v-10,w,v-4,bone,2);
          spike(w*.49,v-6,w*.57,v-22,5,blood,gold);
        }
      },side);
      part(0,h,()=>{
        for(let j=-5;j<=5;j++){
          const u=j*7+sin(t*2+j)*6;
          poly(j%2?'#b487ad':'#ecd7de',0,-53,j*4,-27,u,20+sin(t+j)*9,j*3,1);
          line(j*2,-37,u,16,white);
        }
        for(let j=-4;j<=4;j++){
          const u=j*13+sin(t*2+j)*6,v=69-abs(j)*6+sin(t*3+j)*5;
          poly(j%2?blood:ink,-10,-10,12,-9,u+9,v,u-3,v-9,u-14,v+3);
          line(j*2,-6,u,v-5,red,2);gem(u,v-9,3,gold);
        }
        for(const a of [-1,1]){
          line(7*a,-29,24*a,-13,ink,7);line(24*a,-13,41*a,-25-cast*14,bone,4);
          star(42*a,-26-cast*14,3+round(cast*4),fire);
        }
        plate(0,-14,14,18,blood,gold);gem(0,-19,6,red);
        oval(0,-44,13,16,ink);oval(0,-44,10,13,'#efd0c7');
        for(const a of [-1,1]){
          line(3*a,-43,8*a,-45,ink,2);dot(5*a,-42,red);
          poly(white,a,-57,12*a,-55,16*a,-28,9*a,-43);
          spike(8*a,-55,17*a,-74,6,gold,sun);
        }
        ring(0,-63,10,11,gold);gem(0,-56,5,red);
        if(rage){
          line(-40,-31,-62,55,ink,5);line(-40,-31,-62,55,gold);
          poly(red,-41,-27,-72,-39,-95,-24,-105,8,-84,-13,-65,-20);
          line(-72,-39,-95,-24,white,2);line(-95,-24,-105,8,white);
        }
      });
      for(let j=0;j<6;j++){
        const a=j*PI/3+t*.7,u=79*cos(a),v=h+sin(a)*34;
        spike(u,v,u-10-attack*12,v+21,4,red,pink);gem(u,v,3,j<b.seal?ink:gold);
      }
    }
    function giant(){
      const hot=final?white:fire,core=final?sun:'#ee3827';
      const h=-77+breath*3+hit*9;
      for(const a of [-1,1])part(0,h,()=>{
        for(let j=0;j<(rage?2:1);j++){
          const u=70+j*24,v=-22-j*12,reach=j?unfold:1;
          const m=72+38*reach,w=45-j*96*reach+sin(t*3+j)*9+attack*16;
          line(30,-9,u,v,ink,28);line(u,v,m,w,ink,26);
          line(u,v,m,w,slate,19);line(u+4,v,m+5,w,hot,3);
          plate(u,v,21,17,coal,gold);plate(m,w,19,18,slate,edge);
          for(let k=0;k<4;k++)plate(m-13+k*8,w+10,5,9,coal,hot);
        }
        for(let j=0;j<4;j++){
          const u=28+j*14,v=-58+sin(j*6)*16;
          box(u-6,v,14,36,ink);box(u-4,v,5,26,slate);
          spike(u,v,u+4,v-12-j%2*9,7,coal,edge);
          for(let k=0;k<3;k++)box(u-2,v+6+k*6,2,3,hot);
        }
        plate(51,-26,38,24,coal,edge);
        for(let j=0;j<5;j++)spike(35+j*11,-30,48+j*12,-48-j%2*13,7,slate,core);
      },a);
      plate(0,h+21,59,56,final?blood:coal,edge);
      for(let j=-3;j<=3;j++)flame(j*9,h+27,10,68+sin(t*5+j)*12,j,core);
      for(const a of [-1,1])for(let j=0;j<6;j++){
        const v=h-8+j*13,u=a*(58-j*3);
        poly(ink,u,v-11,u*.44,v,u*.28,v+11,u*.8,v+9);
        line(u,v-10,u*.44,v,final?bone:slate,6);line(u*.44,v,u*.28,v+10,hot,2);
        line(u,v,u*.93,v+13,core,2);
      }
      oval(0,h+9,21,21,ink);oval(0,h+9,17,17,core);star(0,h+9,13,white);
      for(const a of [-1,1])spike(a*16,h-56,a*44,h-85,12,slate,hot);
      skull(0,h-42,26,hot);line(-16,h-42,15,h-42,hot,3);
      if(!lite)glow(0,h+9,54,hot,.53);
    }
    function king(){
      const col=final?sun:rage?'#bb9efa':fire;
      const seated=s.motion&&!rage;
      const h=-81+breath*3+hit*8+(seated?9:0);
      if(seated)for(const d of [-1,1]){
        box(37*d-12,-57,24,55,ink);box(37*d-9,-49,18,41,slate);
        line(37*d,-48,37*d,-7,gold,2);gem(37*d,-50,8,fire);
      }
      if(final){
        const r=round(78*unfold);
        ring(0,-84,r,r,gold);ring(0,-84,r+3,r+3,blood);
        for(let j=0;j<12;j++){
          const a=j*PI/6+t*.41;
          const u=cos(a)*r,v=-84+sin(a)*r;
          gem(u,v,6,gold);gem(u,v,4,ink);star(u,v,2,white);
        }
      }else{
        for(let j=-4;j<=4;j++){
          const u=j*(10+(rage?unfold*13:0));
          box(u-5,-134+abs(j)*8,10,133-abs(j)*8,ink);
          if(rage)flame(u,-130+abs(j)*8,6,22+8*sin(t+j),j,'#985bfd');
          spike(u,-134+abs(j)*8,u,-157+abs(j)*9,5,coal,gold);
        }
      }
      for(const a of [-1,1])part(0,h,()=>{
        for(let j=2;j>=0;j--){
          const width=(final?118:rage?103:91)-j*5;
          const f=-.72+j*.72+sin(t*2.4-j*.53)*.12-(1-unfold)*.39;
          const u=width*.6,v=-49+j*28+breath*3;
          for(let k=0;k<8;k++){
            const m=9+cos(f+k*.061)*(width-k*4),w=-11+sin(f+k*.061)*(width*.64-k*2);
            poly(ink,0,0,u,v-6,m,w,m-9,w+20,u-18,v+33);
            poly(final?(k%2?'#db6a34':blood):rage?(k%2?'#7745a1':'#37215e'):k%2?slate:blood,3,0,u,v,m-2,w+2,m-14,w+14,u-17,v+28);
            line(u,v,m,w,k%3?edge:col);line(m,w,m-10,w+10,k%3?ink:gold,2);
          }
          line(12,0,u,v,coal,7);line(12,0,u,v,col,2);spike(u,v,u+9,v-17,5,blood,gold);
        }
        for(let k=0;k<3;k++){
          const u=22+k*13+sin(t*3+k)*5;
          poly(k%2?blood:ink,1,-14,26,-13,u+12,75,u,64,u-17,78,4,28);
          line(10,8,u,68,k%2?gold:edge);
        }
        if(seated){
          line(9,21,26,32,ink,16);line(26,32,21,63,slate,12);
          plate(26,32,11,10,coal,gold);box(12,60,22,8,ink);
        }else {plate(14,46,13,29,slate,gold);box(5,70,24,8,ink)}
        line(23,-11,45,14,ink,14);plate(28,-12,19,16,slate,col);plate(45,14,11,15,coal,gold);
        for(let k=0;k<3;k++)spike(20+k*9,-21,30+k*11,-37-k*4,6,slate,col);
      },a);
      part(0,h,()=>{
        for(let j=0;j<4;j++)plate(0,-10+j*11,28-j*3,15,coal,j%2?gold:edge);
        oval(0,-4,14,14,col);oval(0,-4,11,11,ink);gem(0,-4,6,red);
        if(final)for(let j=0;j<14;j++){
          const a=j*PI/7+t;
          line(14*cos(a),-4+14*sin(a),23*cos(a+.18),-4+23*sin(a+.18),sun);
        }
        for(const a of [-1,1]){
          poly(ink,a*5,-44,a*21,-49,a*33,-77,a*36,-52,a*11,-26);
          poly(edge,a*7,-43,a*21,-47,a*32,-71,a*29,-49,a*14,-37);
          line(a*10,-42,a*32,-70,gold,2);
        }
        oval(0,-37,17,21,ink);
        poly(rage?bone:slate,-13,-47,0,-55,0,-18,-10,-27);
        poly(blood,0,-55,14,-45,11,-28,0,-18);
        if(rage)poly('#96728e',-13,-38,-20,-57,-28,-63,-8,-59,9,-55,16,-42,-3,-49);
        for(let j=-2;j<=2;j++)spike(j*6,-47,j*9,-62-(j%2?1:8),5,ink,gold);
        line(-12,-39,-3,-35,ink,4);line(-11,-38,-4,-36,ice,2);line(4,-35,12,-40,fire,2);
        gem(0,-51,4,col);
        if(seated){
          const y=14-27*(s.motion.q||0);
          line(-45,16,-61,y,ink,8);line(-61,y,-72,y-8,bone,3);
          star(-72,y-8,3+cast*4,'#bc93ff');
        }else blade(-43,15,-94-attack*25,final?-58+attack*84:57-cast*79,10,col);
        const u=61,v=14+sin(t*3)*7;
        p.book(u,v,20);chain(43,v-4,76,v-5,7,9);gem(u,v,5,col);
        if(final){
          for(let j=b.keys;j<3;j++){
            const u=(j-1)*87;
            chain(0,-4,u,76,16,3);
            gem(u,73,6,gold);gem(u,73,4,red);
          }
          for(let j=-2;j<=2;j++)flame(j*7,-55,5,17+sin(t*6+j)*6,j);
          line(-13,-39,0,-36,white,2);line(0,-36,14,-40,sun,2);
        }else if(rage){
          for(let j=-1;j<=1;j++)p.book(-72+j*23,-21+sin(t*2+j)*9,10);
        }
      });
    }
    const pink='#ff92ba';
    part(x+hit*6-attack*(s.motion&&i===0?0:i===0?38:10),y+(i<2?12:16)*d,()=>{
      [hound,knight,jailer,queen,giant,king][i]();
    });
  }
  return {draw};
})();
