/* Everything is sampled from the encounter clock. Position zero is the staff, one is contact. */
const SilentSpellcraftIV=(()=>{
  'use strict';
  const {sin,cos,PI,round,max}=Math;
  const {blade,loop,seal,nova,stream,ripple,clamp,ease,ramp}=SilentSpellcraftIII;
  const {chain}=SilentFallen;
  const ink='#10091d',blood='#f83452',coal='#482036',fire='#ff712d',gold='#ffc164',bone='#ffdfb0',ice='#73fbe5',lilac='#c185ff',white='#fffbe1';
  const palette=[fire,ice,gold,blood,fire,lilac];
  function burst(p,x,y,f,r,col,lite){
    if(f<=0||f>=1)return;
    const d=r*(1-(1-f)**3);
    p.fade(1-f*f,()=>{
      for(let j=0;j<(lite?8:24);j++){
        const a=j*2.4,u=cos(a),v=sin(a)*.74,m=d*(.5+j%7*.085);
        const X=x+m*u,Y=y+m*v+f*f*22;
        if(Y<22||Y>210||X<5||X>442)continue;
        p.line(X,Y,X-u*(1-f)*r*.24,Y-v*(1-f)*r*.24,j%3?col:white,j%4?1:3);
        if(j%5===0)p.star(X,Y,3,white);
      }
    });
  }
  function eye(p,x,y,r,a,col){
    const h=max(1,r*.48*a);
    p.oval(x,y,r+3,h+3,ink);p.oval(x,y,r,h,col);
    if(h>2){
      p.oval(x,y,h*.64,h,white);p.oval(x,y,h*.31,h+1,ink);p.star(x-h*.46,y-h*.51,2,white);
    }
  }
  // A swept crescent, with a sharpened, luminous leading edge.
  function arc(p,x,y,r,a,w,col){
    let X,Y;
    for(let j=0;j<=24;j++){
      const b=a+(j-12)*.112,u=x+cos(b)*r,v=y+sin(b)*r;
      if(j){
        const m=round(w*sin(j*PI/24));
        p.line(X,Y,u,v,ink,m+2);p.line(X,Y,u,v,col,max(1,m));
        p.line(X+cos(b)*m*.46,Y+sin(b)*m*.46,u+cos(b)*m*.46,v+sin(b)*m*.46,white,2);
      }
      X=u;Y=v;
    }
  }
  function skull(p,x,y,d,col,bite){
    const {poly,line,box}=p;
    poly(ink,x-20*d,y-16,x-6*d,y-10,x+5*d,y-9,x+8*d,y-4,x+18*d,y-2,x+16*d,y+5,x-4*d,y+3,x-14*d,y+9);
    poly(col,x-18*d,y-14,x-2*d,y-7,x+5*d,y-7,x+7*d,y-2,x+16*d,y,x+15*d,y+2,x-2*d,y,x-9*d,y+4);
    line(x-7*d,y-6,x+5*d,y-3,ink,4);line(x-4*d,y-5,x+2*d,y-3,white,2);
    line(x-7*d,y+3,x+13*d,y+5+bite,ink,5);line(x-4*d,y+4,x+14*d,y+5+bite,col,2);
    for(let j=0;j<4;j++){
      const u=x+(j*3+4)*d;
      poly(white,u,y+1,u+2*d,y+1,u+d,y+4+j%2*2);
      box(u,y+3+bite,1,2,bone);
    }
  }
  function key(p,x,y,a,r,col){
    const u=cos(a),v=sin(a);
    p.line(x,y,x+u*r,y+v*r,ink,6);p.line(x,y,x+u*r,y+v*r,col,3);
    for(const f of [.74,.96])p.line(x+u*r*f,y+v*r*f,x+u*r*f-v*7,y+v*r*f+u*7,col,3);
    p.ring(x,y,7,7,gold);p.ring(x,y,6,6,col);p.star(x,y,4,white);
  }
  function cast(p,c,s){
    const {event:e,t,x,y,lite,impact:h,dt}=s;
    const {line,poly,star,gem,oval}=p;
    const z=clamp(dt/e.contact),k=ease(z),f=ramp(h,0,.48);
    const col=e.oldControl<0?blood:[lilac,fire,bone,gold,blood,fire,ice][e.skill];
    const u=105+(x-105)*k,v=167+(y-167)*k-22*sin(PI*k);
    const a=105,b=167;
    if(h<.21){
      p.fade(1-ramp(h,0,.21),()=>{
        if(!lite)p.glow(u,v,24,col,.58);
        if(!e.skill){
          if(e.fast||e.hint){
            for(let j=-1;j<=1;j++)stream(p,a,b,x,y,-22+j*16,k,j?col:ink,j?3:11,.52);
            oval(u,v,11,9,ink);gem(u,v,7,col);star(u,v,5,white);
          }else{
            seal(p,a,b,24,t*2,col);
            for(let j=0;j<6;j++){
              const r=16+16*(1-z),m=j*PI/3-t*4;
              const X=u+cos(m)*r,Y=v+sin(m)*r;
              line(X,Y,u+cos(m+1)*r,v+sin(m+1)*r,j<z*6?blood:bone,2);
              gem(X,Y,3,white);
            }
            blade(p,u,v,-.16,31,4,blood);
          }
        }else if(e.skill===1){
          for(let j=e.oldControl>0?-1:0;j<=(e.oldControl>0?1:0);j++){
            const Y=v+j*24;
            for(let l=1;l<=9;l++){
              const X=u-6*l,H=Y+sin(t*31-l)*l;
              poly(l%2?fire:blood,X+5,H+8,X-16,H-9-l%4*4,X-6,H+5);
              oval(X,H,8,8-l*.7,ink);
            }
            for(const d of [0,1]){
              const X=u-16-d*27,F=sin(t*36+d*3)*11;
              line(X,Y,X+F,Y+10,coal,5);line(X+F,Y+10,X+F-6,Y+17,fire,3);
            }
            skull(p,u,Y,1,fire,10*sin(z*PI));
          }
        }else if(e.skill===3){
          for(const d of [-1,1]){
            const X=a+(x-a)*k,Y=b+(y-b)*k+d*21;
            chain(p,a,b,X,Y,max(3,round(29*k)),t,gold,d*32);
            arc(p,X,Y,10,d*.65,5,bone);
          }
        }else if(e.skill===4){
          for(let j=3;j>=0;j--){
            const X=u-j*19,Y=v+j*5;
            p.fade(1-.23*j,()=>{
              poly(ink,X-7,Y-20,X+7,Y-10,X+4,Y+3,X-32,Y+16,X-14,Y-5);
              line(X-5,Y-8,X+4,Y-10,blood,2);
              arc(p,X-9,Y,43-j*5,-.77+z*1.18,j?4:10,blood);
            });
          }
        }
      });
    }
    if(e.skill===2){
      if(!lite&&h<.04){
        skull(p,u-35,v-28,1,ice,4);
        blade(p,u+24,v+2,.26,69,4,bone);
        poly('#65e5c388',u-46,v-26,u-26,v-18,u-21,v+8,u-82,v+17);
      }
      for(let j=0;j<7;j++){
        const X=146+j*25,H=(40+j*9)*ease(ramp(z,.06+j*.112,.32+j*.112))*(1-f*f);
        if(H<1)continue;
        const Y=207-H;
        p.oval(X,207,12,3,ink);
        poly(ink,X-11,208,X+16,Y-4,X+11,208);
        poly(bone,X-8,207,X+16,Y,X+1,207);
        line(X+15,Y+3,X+6,207,gold,2);
        for(let l=1;l<=3;l++)line(X+13-l*3,Y+H*l*.22,X+19-l*3,Y+H*l*.22+4,white,2);
      }
    }
    if(e.skill===3&&h>=0){
      for(let j=0;j<6;j++){
        const X=x-76+j*29,Y=207-(j%2?0:154);
        chain(p,X,Y,x+(X-x)*f,y+(Y-y)*f,13,t,gold,5);
        gem(X,Y,6,ink);gem(X,Y,4,gold);
      }
    }
    if(e.skill===4&&e.heal&&h>=0){
      stream(p,x,y,78,171,-73,f,ice,4);
      if(f>.74)for(const d of [-1,1])line(78,156,78+d*6,149,blood,7);
    }
    if(e.skill===5){
      for(let j=0;j<6;j++){
        const X=x-55+j*21,Y=y+sin(j*2)*16,w=ease(ramp(dt,.08+j*.024,.31+j*.024));
        if(h>.025*j+.18)continue;
        const U=X-63*(1-w),V=36+(Y-36)*w;
        poly(blood,U-41,V-38,U+7,V-6,U-6,V+7);
        line(U-16,V-25,U,V,fire,8);gem(U,V,12,fire);gem(U,V,9,ink);line(U-5,V+1,U+3,V-5,gold,2);
        if(h<0)gem(X,204-w*31,4,coal);
      }
      if(h>=0)for(let j=-3;j<=3;j++)poly(j%2?fire:ink,x+j*13-13,y+29,x+j*18,y-39*(1-f)-j%2*14,x+j*13+13,y+29);
    }
    if(e.skill===6){
      loop(p,x,y,74,21,-.4,-t*3,ice);
      for(let j=0;j<9;j++){
        const m=2*PI*j/9-t*3,r=67*(1-z)+f*46;
        stream(p,x+cos(m)*75,y+sin(m)*64,x,y,0,z,ice,2);
        gem(x+cos(m)*r,y+sin(m)*r,4,gold);
      }
      blade(p,x,y+61-99*z,-PI*.5,96,9,ice);
      key(p,x,y-28,2*PI*z-PI*.5,29,white);
    }
    if(h<0)SilentSkills.glyphs(p,s,a,b,x,y,z,white,j=>-22+j%4*12);
    if(h>=0){
      if(!lite)ripple(c,x,y,round(55*f),3*(1-f));
      burst(p,x,y,f,63,col,lite);
      if(h<.105)nova(p,x,y,round(25*(1-h/.12)),col,lite);
    }
  }
  return {cast,ink,blood,coal,fire,gold,bone,ice,lilac,white,palette,burst,eye,arc,skull,key};
})();
