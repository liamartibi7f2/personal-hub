/* Local space: y=0 is the street, not the centre of a sprite. */
const SilentWarBoss=(()=>{
  'use strict';
  const {sin,cos,round,abs,min,max,PI}=Math;
  const ink='#09091b',iron='#231a35',slate='#513553',gray='#94758b',bone='#f3c49b',white='#fff0c8',gold='#ffb740',rust='#9a423a',
    red='#ef3954',blue='#58dedf',violet='#bf81ff',wine='#6b2043';
  function draw(p,c,i,x,y,s){
    const {line,box,oval,gem,star,book,ring,poly,glow}=p;
    const {t,phase,hit,cast,attack,unfold,lite,b}=s;
    const rage=phase>=2,last=phase>=3,q=sin(t*2.1),shock=hit*8;
    if(i===5)return SilentApostle.draw(p,c,x,y-(s.portrait?139:116),s);
    const part=(u,v,fn,d=1)=>p.on(c,()=>{c.translate(round(u),round(v));if(d===-1)c.scale(-1,1);fn()});
    function plate(u,v,w,h,col,rim=gold){
      poly(ink,u-w-2,v-h,u+w+2,v-h,u+w,v+h*.6,u,v+h+2,u-w,v+h*.6);
      poly(col,u-w,v-h+2,u+w,v-h+2,u+w-2,v+h*.54,u,v+h-2,u-w+2,v+h*.54);
      poly('#08071a77',u,v-h+2,u+w,v-h+2,u+w-2,v+h*.54,u,v+h-2);
      line(u-w,v-h,u,v-h*.65,rim,2);line(u,v-h*.65,u+w,v-h,rim);
      line(u-w+2,v+h*.48,u,v+h-1,rim);
      if(h>12&&w>9){
        line(u-w+3,v-h+5,u-w+4,v+h*.42,rim);
        line(u+w-3,v-h+5,u+w-4,v+h*.43,ink);
        line(u,v+h-4,u+w-5,v+h*.46,gray);
        line(u-w*.7,v-h*.41,u-w*.45,v-h*.49,gray);
        line(u+w*.32,v+h*.26,u+w*.6,v+h*.12,ink);
      }
      for(const d of [-1,1])box(u+d*(w-5),v-4,2,2,bone);
    }
    function limb(x,y,u,v,w,color=slate,rim=gray){
      line(x,y,u,v,ink,w+4);line(x+2,y+1,u+2,v+1,color,w);line(x+2,y,u+2,v,rim,2);
    }
    function gear(u,v,r,a){
      oval(u,v,r+3,r+3,ink);ring(u,v,r,r,'#64928b');ring(u,v,r-4,r-4,gold);
      for(let j=0;j<10;j++){
        const m=a+j*PI*.2;
        line(u+cos(m)*(r-2),v+sin(m)*(r-2),u+cos(m)*(r+3),v+sin(m)*(r+3),j%2?rust:bone,3);
        if(j%2)line(u,v,u+cos(m)*(r-3),v+sin(m)*(r-3),'#779689',2);
      }
      gem(u,v,4,gold);
    }
    function flower(u,v,r){
      for(let j=0;j<5;j++)oval(u+cos(j*1.257)*r,v+sin(j*1.257)*r,r*.59,r*.69,white);
      gem(u,v,3,gold);
    }
    // Detached fingers, pulling from above the proscenium.
    function marionette(h,f){
      if(!f)return;
      const v=-225+round(17*f+4*q);
      poly(ink,-83,v-4,-47,v-22,-41,v-73,38,v-73,44,v-23,82,v+3,34,v+15,-30,v+14);
      for(let j=-2;j<=2;j++)line(j*17,v-39,j*32,v-4,wine,3);
      oval(0,v-9,21,9,white);oval(0,v-9,6,10,ink);gem(0,v-9,4,red);
      for(let j=-2;j<=2;j++){
        const m=j*43,n=v+24+7*sin(j*4+t*2)+attack*19;
        limb(j*26,v,m,n-12,10,wine,bone);limb(m,n-12,m-7,n,7,slate,bone);
        const end=j===0?h-55:h+(abs(j)===1?51:13)-attack*25;
        line(m-5,n+3,j*43,end,j%2?gold:red);
        gem(m-5,n+4,3,red);
      }
    }
    function elyra(){
      const f=rage?unfold:0,h=-131+q*4+shock+attack*12;
      marionette(h,f);
      for(const d of [-1,1]){
        limb(d*19,-66,d*24,-12,10);box(d*24-2,-11,20,10,ink);line(d*24,-9,d*24+15,-10,red);
        box(d*24+2,-36,11,7,bone);
      }
      part(0,h,()=>{
        // The scorched school satchel and its unfastened buckles.
        plate(43,26,33,43,wine,bone);
        for(let j=0;j<4;j++)line(46+j*7,-8,50+j*7,-19+sin(j)*6,white,4);
        box(23,17,48,4,ink);gem(56,18,5,gold);
        for(let j=-5;j<=5;j++){
          const u=j*9+sin(t*2+j*4)*6;
          poly(j%2?iron:'#392343',-15,4,15,6,u+9,72+sin(t*3+j)*8,u,67,u-8,76);
          line(j*2,16,u,68,j%3?slate:wine,2);
        }
        plate(0,17,21,31,slate,bone);
        for(const d of [-1,1])part(0,0,()=>{
          const u=43+20*cast+f*26+sin(t*2.5+d)*6,v=32-f*51-attack*24;
          limb(12,-4,u,v,12,iron);limb(u,v,u+15+attack*16,v+36,10,slate);
          const a=u+22+attack*16,z=v+44;
          oval(u+5,v+6,9,9,ink);oval(u+5,v+6,6,6,bone);ring(u+5,v+6,4,4,wine);
          line(u+2,v+6,u+8,v+6,ink,2);
          oval(a,z,13,16,ink);oval(a,z,10,13,slate);
          for(let j=-2;j<=2;j++)line(a+j*4,z+8,a+j*6-3,z+23+cos(j)*5,bone,3);
          flower(a,z,4);
          if(rage){
            line(a,z-8,108,-91,gold);line(a+3,z-9,113,-89,red);
            gem(a,z-11,5,red);
          }
        },d);
        for(let j=0;j<16;j++){
          let u=-4+j*2,v=-42;
          for(let k=1;k<=9;k++){
            const a=j*3+(sin(k*.61-t*2+j*.64)*12+f*24)*k/8+sin(k*.43)*22,z=-42+k*11-(f*j*.47)*k*.76;
            line(u,v,a,z,ink,6);line(u,v,a,z,j%3?slate:rage?red:gray);u=a;v=z;
          }
          box(u,v,3,6,ink);
        }
        part(-10,-30+sin(t*2)*3,()=>{
          oval(0,0,31,34,ink);oval(-6,3,21,25,bone);
          poly('#b0767a',-25,10,-11,22,14,12,6,24,-9,29);
          for(let j=0;j<6;j++){
            const u=-28+j*9;
            poly(j%2?iron:ink,-4,-31,u,-21,u-5,4+j*2,u+10,-7);
          }
          line(-24,6,-15,8,ink,4);line(-7,8,3,6,ink,4);
          if(rage){
            line(-12,-6,-10,8,ink);line(-10,8,-16,13,ink);line(-16,13,-9,22,ink);
            oval(-4,9,8,6,ink);oval(-3,9,4,5,red);star(-4,8,2,white);
            line(-20,11,-19,21,blue);gem(-19,19+(t*22)%31,2,blue);
            poly(white,6,5,13,9,11,20,4,23);
          }
          else line(-19,11,-19,18,blue);
          line(-24,14,-20,17,rust);line(-20,17,-22,21,rust);
          line(-6,19,-2,16,rust);line(-6,19,-3,25,rust);
          flower(21,-13,7);
        });
        poly(white,-15,1,0,11,15,1,7,18,0,12,-10,18);
        gem(0,14,6,rage?red:blue);
        for(let j=0;j<3;j++)gem(-11+11*j,38,4,j<b.parts?gold:ink);
      });
    }
    function bellgrim(){
      if(rage){
        const r=102*unfold;
        if(r>18)SilentAsterion.clock(p,13,-124,r,-t*.44,gold);
        for(const d of [-1,1]){
          const a=t*.83+d*1.64;
          const u=13+cos(a)*r*1.27,v=-124+sin(a)*r*1.05;
          line(13,-124,u,v,ink,7);line(13,-124,u,v,gold,3);gem(u,v,7,white);
        }
      }
      for(const d of [-1,1])part(0,0,()=>{
        limb(14,-67,30,-31,21);plate(37,-23,17,22,iron);box(16,-9,42,8,ink);
      },d);
      part(-6,-94+q*3+shock,()=>{
        for(let j=0;j<4;j++)plate(0,-5+j*12,47-j*4,24,iron,j%2?rust:gray);
        part(23,-46,()=>{
          for(const d of [-1,1]){
            const a=d*(26+(rage?unfold*34:0));
            box(a-6,-35,13,82,ink);box(a-4,-35,6,74,slate);
            for(let j=0;j<4;j++)box(a-9,-34+j*23,18,4,rust);
            poly(ink,a-20,-37,a,-75,a+17,-37);
            line(a-19,-38,a,-75,gold);
            line(a,-79,a,-92,bone,2);line(a-6,-86,a+6,-86,bone,2);
          }
          box(-37,-40,73,7,iron);box(-38,-41,76,2,gold);
          SilentGiants.bell(p,sin(t*2.3)*(4+cast*9),1,23);
        });
        for(const d of [-1,1])part(0,0,()=>{
          for(let j=0;j<(rage?2:1);j++){
            const u=62+17*j+attack*16,v=10-52*j+sin(t*2+d)*7;
            limb(22,-22,u,v,16);plate(u+8,v,14,12,iron);
            limb(u,v,u-7,v+39-attack*30,13,rust,bone);
            SilentFallen.chain(p,u+4,v+39-attack*30,11,28,14,t,gold,18);
          }
        },d);
        part(-35,-30,()=>{
          plate(0,0,20,26,slate);box(-19,-7,30,6,ink);line(-16,-6,5,-4,gold,2);
          for(let j=0;j<5;j++)line(-15+j*5,4,-15+j*5,15,ink,3);
        });
        for(let j=0;j<3;j++){
          const a=j*2.094+t*.6,u=cos(a)*42,v=sin(a)*36+13;
          if(j<(b.bells||0))continue;
          plate(u,v,11,13,rust,gold);gem(u,v,5,bone);
        }
        for(const d of [-1,1]){
          gear(d*38,-10,13,t*d*1.8);
          gear(d*48,13,9,-t*d*2.6);
        }
        if(rage){
          const u=-91-attack*30,v=2-cast*58+attack*53;
          limb(-54,-13,u,v-22,9,iron,gold);SilentGiants.bell(p,u,v,25);
          const r=21+round(3*sin(t*5));
          oval(0,9,r+7,r+9,ink);ring(0,9,r+4,r+5,gold);
          for(const d of [-1,1])oval(d*9,1,r*.57,r*.63,red);
          poly(red,-19,3,19,3,0,34);star(-4,6,8,white);glow(0,9,32,red,.49);
        }else SilentGiants.bell(p,-3,38,25);
      });
    }
    function vardras(){
      const base=-97-(last?unfold*26:0)+q*3+shock+attack*6;
      for(let j=0;j<4;j++){
        const v=(t*.64+j*.25)%1;
        oval(64+23*v,-155-50*v,12+v*12,7+v*7,'#4524388a');
      }
      for(const d of [-1,1])part(0,base,()=>{
        limb(27,29,43,-base-29,23);plate(52,-base-26,27,24,iron);
        for(let j=0;j<4;j++){
          const u=76+j*14+cast*9,v=-45+24*j-(last?unfold*37:0)+sin(t*2+j)*7;
          limb(32,j*14-27,u,v,15,last?wine:iron);
          const z=last?v-23+j*8:v+22-attack*21;
          limb(u,v,u+12,z,12);plate(u+14,z+5,14,15,iron);
          for(let k=0;k<3;k++)line(u+5+7*k,z+12,u+7*k,z+23,bone,3);
        }
        if(!last){
          const x=54+unfold*(rage?17:0),h=rage?-38:-79;
          box(x-22,h,45,92,ink);box(x-19,h,20,91,slate);
          for(let j=-2;j<=2;j++)box(x+j*10-3,h-9,7,14,iron);
          for(let j=0;j<3;j++){
            box(x-19,h+10+j*18,40,2,gray);box(x-10,h+j*18,5,10,ink);
          }
          if(!rage){
            line(x,h,x,h-32,gold,2);
            poly(wine,x,h-31,x+45,h-32+q*5,x+32,h-26,x+40,h-19+q*5,x,h-21);
          }
        }
      },d);
      part(0,base,()=>{
        plate(0,0,57,60,last?wine:slate,bone);
        for(const d of [-1,1])for(let k=0;k<4;k++){
          const u=d*43,v=k*17-31;
          line(u-7,v,u+8,v,ink,2);box(u-4,v+3,6,8,rust);
          line(u,v+4,u,v+8,last?red:gold,2);
        }
        oval(0,-9,33,33,ink);box(-33,-10,66,62,ink);
        if(rage)for(let j=0;j<19;j++){
          const u=-22+(j%5)*11,v=-17+Math.floor(j/5)*15;
          oval(u,v,5,6,bone);box(u-3,v-2,6,2,ink);box(u,v+2,2,3,ink);
        }
        if(last){glow(0,0,60,red,.82);gem(0,0,24,red);star(0,0,14,white)}
        else for(let j=-3;j<=3;j++)box(j*9,-24+abs(j)*4,4,round(73-abs(j)*4-(rage?46:0)),gray);
        if(rage&&!last)for(const d of [-1,1]){
          plate(d*65,4,20,51,iron,gray);plate(d*65,4,15,39,rust,bone);
          line(d*65,-24,d*65,32,gold,3);
        }
        if(last){
          for(let j=-3;j<=3;j++){
            const u=j*9,v=-93+abs(j)*7+q*3;
            limb(j*5,-49,u,v,6,iron,gold);gem(u,v,4,red);
          }
          for(const d of [-1,1]){
            oval(d*12,-49,10,16,bone);
            for(let j=0;j<5;j++)limb(d*19,-22+j*12,d*(43-j*3),-36+j*12,5,rust,bone);
          }
        }
        plate(0,-56,27,22,iron);box(-19,-62,39,6,ink);line(-15,-60,13,-60,red,3);
        if(last){
          for(const d of [-1,1])oval(d*11,-59,6,5,red);
          for(let j=-2;j<=2;j++)box(j*5-2,-44,4,9,bone);
          const u=-80+attack*22;
          limb(-19,2,u,13,21,iron,rust);
          oval(u,23,10,16,ink);ring(u,23,10,16,gold);gem(u,23,3+cast*5,red);
        }
        for(let j=0;j<(b.guns??3);j++){
          const x=-67+j*27+attack*16;
          limb(x,-40,x-43,-55-cast*10,10,iron,gold);oval(x-39,-50-cast*10,6,8,ink);
        }
      });
    }
    function angel(){
      part(0,(last?-126:-105)+q*6+shock,()=>{
        if(last)c.scale(1,-1);
        const col=last?violet:gold;
        for(const d of [-1,1])part(0,0,()=>{
          for(let j=0;j<3;j++){
            const a=-.66+j*.73+sin(t*2-j)*.1+(rage?unfold*.36:0);
            const u=45+j*8,v=-28+j*24;
            for(let k=0;k<10;k++){
              const r=83-5*k,f=a+.058*k;
              const x=u+cos(f)*r,y=v+sin(f)*r;
              poly(ink,11,0,u,v-9,x+3,y,x-7,y+14,20,24);
              poly(last?(k%2?slate:iron):k%2?bone:white,19,2,u,v-5,x,y,x-14,y+10,34,16);
              line(u,v-5,x,y,col);
            }
            limb(12,0,u,v,5,iron,col);gem(u,v,6,col);
            if(rage)for(let h=1;h<=4;h++){
              const X=u+cos(a+.1*h)*(14*h),Y=v+sin(a+.1*h)*(14*h);
              const w=1+3*abs(sin(t*2.1-h*.3+j));
              oval(X,Y,7,w,ink);oval(X,Y,5,w*.8,white);oval(X,Y,2,w*.9,red);
            }
          }
          limb(7,-17,34,18,7,slate);limb(34,18,58,4-cast*20,6,bone);
          star(60,6-cast*20,6+cast*5,col);
        },d);
        for(let j=-5;j<=5;j++){
          const u=j*7+sin(t*2.4+j)*8,v=78-abs(j)*4+sin(t*2+j)*9;
          poly(j%2?iron:slate,-12,-10,14,-10,u+8,v,u-2,v-8,u-9,v+7);
          line(0,0,u,v,col);
        }
        plate(0,0,22,29,iron,col);oval(0,-7,15,9,bone);oval(0,-7,4,9,red);
        ring(0,-62,33,33,col);ring(0,-62,37,37,white);
        for(let j=0;j<8;j++){
          const a=j*PI/4;
          line(cos(a)*28,-62+sin(a)*28,cos(a)*43,-62+sin(a)*43,col,3);
        }
        oval(0,-49,19,26,ink);
        for(let j=0;j<6;j++){
          const a=j*PI/3,u=(rage?unfold*21:0)*cos(a),v=-49+(rage?unfold*21:0)*sin(a);
          poly(j%2?white:bone,u,v,u+19*cos(a),v+24*sin(a),u+19*cos(a+1.05),v+24*sin(a+1.05));
          if(rage){oval(u,v,5,7,gray);line(u-4,v,u+3,v,ink,2)}
        }
        line(-12,-50,-4,-47,ink,2);line(5,-47,12,-50,ink,2);
        if(rage){
          star(0,-50,6,red);
          for(let j=0;j<6;j++){
            const a=j*PI/3+t*.37,u=cos(a)*112*unfold,v=-24+sin(a)*68*unfold;
            poly(ink,u-11,v+2,u,v-13,u+11,v+2,u+6,v+15,u,v+23,u-8,v+12);
            oval(u,v,8,11,white);line(u-6,v,u+6,v,ink,2);star(u,v,3,last?red:violet);
          }
        }
        if(b.mirror>=0)gem(0,-7,7,[white,gold,blue][b.mirror]);
        if(last)for(let j=0;j<5;j++)SilentSkills.sword(p,-111+j*51,-73+sin(j)*14,-14,45,4,col);
      });
    }
    function harvester(){
      part(0,-124+q*4+shock,()=>{
        const col=last?red:violet;
        for(let j=0;j<17;j++){
          let x=0,y=0;
          for(let k=1;k<8;k++){
            const u=(j-8)*k*1.7+sin(t*3-j+k*.6)*k*1.5;
            line(x,y,u,k*17,j%2?iron:slate,4);line(x,y,u,k*17,j%3?wine:col);
            x=u;y=k*17;
          }
        }
        ring(0,-22,73,73,col);ring(0,-22,77,77,gray);
        for(let j=0;j<28;j++){
          const a=j*PI/14+t*.26,u=cos(a)*75,v=-22+sin(a)*75;
          oval(u,v,6,4,bone);oval(u,v,2,4,ink);
        }
        for(const d of [-1,1])part(0,0,()=>{
          for(let j=0;j<6;j++){
            const a=-.94+j*.4+.1*sin(t*2+j);
            const u=46+cos(a)*32,v=sin(a)*55;
            const x=59+cos(a)*(68+cast*11),y=sin(a)*102-attack*12;
            limb(4,j*8-23,u,v,6,iron,col);limb(u,v,x,y,6,slate,gray);
            book(x+3,y,15);gem(x+3,y,4,red);
            for(let h=0;h<3;h++){
              const u=x-10+h*10,v=y+sin(t*3+j+h)*2;
              line(u,v+6,u+1,v,ink,3);line(u+1,v+5,u+2,v,bone);
            }
            if(rage&&j<3)line(x,y,0,26,col);
          }
        },d);
        if(last){
          SilentArchivist.draw(p,c,0,65,{t:t-.14,scale:2.04,impostor:true,cast:Math.max(cast,attack),step:q,
            swing:-1.2+attack*2.6+sin(t*1.5)*.3,drawBack:cast,reading:!attack});
          limb(35,-15,86,-84,6,wine,red);
          for(let j=0;j<7;j++)gem(42+j*7,-17-j*9,3,white);
        }else{
          for(let j=0;j<10;j++)plate(0,-28+9*j,29-j*2,9,iron,col);
          for(let j=0;j<11;j++)gem(0,-24+j*9,4,j%2?col:bone);
          poly(white,0,91,-10,55,0,43,10,55);line(0,51,0,88,ink);
          plate(0,-52,21,29,iron,col);
          for(let j=-2;j<=2;j++)line(j*7,-66,j*12,-97+abs(j)*6,gold,2);
          oval(0,-50,16,8,bone);oval(0,-50,5,8,ink);star(0,-50,3,col);
        }
      });
    }
    part(x+shock-attack*11,y,()=>[elyra,bellgrim,vardras,angel,harvester][i]());
  }
  return {draw};
})();