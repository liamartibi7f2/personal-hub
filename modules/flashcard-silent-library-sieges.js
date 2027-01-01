/* Enemy choreography samples event age only. The encounter owns the hit,
   counter and shield decisions, including interrupted and skipped casts. */
const SilentSieges=(()=>{
  'use strict';
  const {sin,cos,PI,abs,max,min,round}=Math;
  const ink='#0c0c21',red='#fb3c56',rose='#ff94ac',sun='#ffbf4f',white='#fff2d9',ice='#7fffee',purple='#be8aff';
  const clamp=x=>min(1,max(0,x)),ease=SilentLiving.ease;
  function hand(p,x,y,w,reach,t,col){
    const {poly,line,gem,oval}=p;
    poly(ink,x-w*.63,-4,x+w*.64,-4,x+w*.51,y-64,x+w,y-31,x+w*.85,y+6,x+w*.56,y+17,x-w*.74,y+8,x-w,y-27,x-w*.56,y-61);
    for(const d of [-1,1]){
      const u=x+d*w;
      line(x+d*w*.45,-2,x+d*w*.32,y-61,col,3);
      line(x+d*w*.32,y-61,u,y-27,col,2);
      poly('#4c2644',u,y-26,x+d*28,y-34,x+d*13,y-19,x+d*32,y-7);
      line(u,y-19,u-d*6,y,col,2);
    }
    for(let k=0;k<3;k++){
      line(x-w*.61,y-64-k*8,x+w*.61,y-64-k*8,sun,2);
      gem(x,y-63-k*8,4,col);
    }
    for(let j=-2;j<=2;j++){
      const u=x+j*w*.4,m=u+j*6,v=y+(32-abs(j)*6)*reach+sin(t*3+j)*5;
      line(u-6,y-9,m-6,v,ink,14);line(u-3,y-9,m-4,v,col,7);
      line(m-4,v,m-9,v+18*reach,ink,9);line(m-2,v,m-7,v+15*reach,white,3);
      gem(u,y-7,3,sun);
    }
    oval(x,y-28,20,11,white);oval(x,y-28,6,11,ink);gem(x,y-28,4,red);
  }
  function pod(p,x,y,k,t){
    for(const d of [-1,1]){
      const u=x+d*(7+12*k),v=y-12+sin(t*16)*8;
      p.poly(ink,x,y,u,v,u+d*5,v+13,x,y+4);
      p.line(x,y,u,v,red);
    }
    p.oval(x,y,5,10,ink);p.ring(x,y,6,11,rose);p.gem(x,y,4,sun);
  }
  function attack(p,c,s){
    const {t,i,e,dt,impact,lite,phase,ax,ay,x,y}=s;
    if(!e||e.ok||impact>.52||dt<0)return;
    const {line,poly,box,star,oval,ring,gem}=p;
    const f=clamp(dt/e.contact),a=ease((f-.18)/.82);
    const h=ay-33,U=x+(ax-x)*a,V=y+(h-y)*a,fade=clamp(1-impact/.49);
    const m=e.move??0;
    // Reflected attacks have separate trajectories in the archive renderer.
    p.fade(fade,()=>{
      if(i===0){
        if(m===2){
          oval(ax,ay,45,6,ink);
          for(let j=-3;j<=3;j++){
            const u=ax+j*12,v=ay-a*(76-abs(j)*9);
            line(u,ay,u,v,ink,4);line(u,v,u+sin(t*9+j)*8,v-19,rose);
          }
        }else if(m===3){
          for(let j=0;j<17;j++){
            const u=U+sin(j*71+t)*57,v=V+sin(t*7+j)*36;
            poly(j%2?white:rose,u-12,v,u+6,v-4,u+12,v-13,u+8,v+5);
            line(u-8,v,u+8,v+3,red);
          }
        }else{
          for(let j=0;j<7;j++){
            const u=211-j*18,v=262-max(0,a*6-j+1)*8;
            poly(ink,u,v,u+15,v-4,u+24,v+8,u+4,v+11);line(u,v,u+18,v-4,rose,2);
            line(u,v,u+7,49,red);
          }
          if(phase>1)hand(p,ax,22+149*a,44,a,t,rose);
          else for(let j=0;j<4;j++)ring(U+16*j,V,8+j*3,25+j*8,rose);
        }
      }else if(i===1){
        if(m===1){
          const u=ax+(x-ax)*(1-a),v=h-164*(1-a);
          line(x-50,y,u,v,ink,11);line(x-50,y,u,v,sun,3);SilentGiants.bell(p,u,v+17,45);
        }else if(m===2){
          SilentAsterion.clock(p,ax,h,round(39+51*a),-dt*9,sun);
          for(let j=0;j<7;j++){
            const w=t+j*PI/3.5;
            line(ax+cos(w)*91,h+sin(w)*91,ax+cos(w)*91*(1-a),h+sin(w)*91*(1-a),white,3);
          }
        }else for(let j=0;j<5;j++){
          const u=U+j*17,r=37+j*13;
          ring(u,V,16+j*4,r,j%2?white:sun);ring(u+3,V,16+j*4,r,sun);
          for(let k=-4;k<=4;k++)line(u-9,V+k*12,u-29,V+k*12-4,white);
        }
      }else if(i===2){
        if(m===1){
          for(let j=0;j<6;j++){
            const u=U+16*j;
            SilentGiants.people(p,u,256,t,1,true);line(u,247,u-28,237,sun,2);
          }
        }else if(m===2){
          for(let j=0;j<13;j++){
            const u=U+cos(j)*27,v=268-abs(sin(j))*62*(1-abs(a-.74));
            poly('#447695',u-20,288,u,v,u+17,267);line(u,v,u-2,v+15,ice,3);
          }
        }else{
          const n=m===3?9:phase===3?1:3;
          for(let j=0;j<n;j++){
            const u=U+j*13,v=V-(m===3?153*(1-a):sin(a*PI)*(82-j*4))-j*6;
            const w=n===1?16:6;
            line(u+6,v-7,u+49,v-28,red,w);line(u,v,u+31,v-15,sun,4);
            oval(u,v,w,w,ink);ring(u,v,w,w,sun);star(u-3,v-3,w*.63,white);
          }
        }
      }else if(i===3){
        const n=m===1?3:6;
        for(let j=0;j<n;j++){
          const angle=j*PI*2/n+t*.37,u=x+cos(angle)*112,v=y+sin(angle)*68;
          const l=m===2?ax+cos(angle)*125:m===3?ax+j*15-39:u;
          const z=m===2?h+sin(angle)*92:m===3?308:v;
          const w=l+(ax-l)*a,r=z+(h-z)*a;
          if(m===1){
            poly('#afeafa88',w-14,r,w,r-39,w+17,r,w,r+32);line(w,r-39,w+17,r,purple,2);
          }else{
            line(l,z,w,r,ink,5);line(l,z,w,r,purple,3);line(l,z,w,r,white);star(w,r,5,sun);
          }
        }
      }else if(i===4){
        if(m===1){
          for(const d of [-1,1])SilentArchivist.draw(p,c,U+d*37,ay,{t,cast:a,impostor:true,left:d===1});
          line(U-52,V-58,U+51,V+23,red,4);
        }else if(m===2){
          for(let j=0;j<12;j++){
            const u=U+sin(j*7)*64,v=V+j*8-48;
            box(u,v,65,6,white);box(u+19,v+3,61,3,ink);
          }
        }else for(let j=0;j<12;j++){
          const r=125-87*a,u=ax+cos(j*PI/6+t)*r,v=h+sin(j*PI/6+t)*r;
          p.book(u,v,13);line(u,v,ax,h,purple);
        }
      }else if(phase===1){
        if(m===1)hand(p,ax,12+159*a,58,a,t,sun);
        else{
          const u=ax+(1-a)*(m===2?239:-83);
          line(x,y,u,ay,ink,14);line(x,y,u,ay,red,9);line(x,y,u,ay,white,3);
          line(ax,ay,u,ay,red,4);star(u,ay-5,13,sun);
        }
      }else if(phase===2){
        for(let j=0;j<(lite?4:9);j++){
          const u=U+sin(j*43)*58,v=V-(1-a)*94+j*8-31;
          if(m===1){gem(u,v,13,ice);gem(u,v,8,purple);line(u,v,u+4,v-30,white)}
          else if(m===2)SilentFallen.chain(p,x,y,u,v,15,t,red,27);
          else pod(p,u,v,a,t+j);
        }
      }else if(phase===3){
        if(m===2)SilentArchivist.draw(p,c,U,h+32,{t,scale:1.42,impostor:true,left:true,cast:1});
        else for(let j=0;j<10;j++){
          const u=ax+cos(j*2.4)*(195-168*a),v=h+sin(j*2.4)*(133-99*a);
          if(m===3){p.book(u,v,19);gem(u,v,4,red)}
          else{box(u-8,v-27,17,54,ink);for(let q=-2;q<=2;q++)box(u-7,v+10*q,15,2,sun)}
          line(u,v,ax,h,purple);
        }
      }else{
        for(let j=0;j<5;j++){
          const u=41+j*104;
          SilentFallen.chain(p,u,43,u+(ax-u)*a,45+(h-45)*a,22,t,sun,21);
        }
        hand(p,ax,12+a*153,51,a,t,white);
      }
      if(impact>=0){
        const w=12+impact*124;
        ring(ax,h,w,w,e.guarded?ice:red);star(ax,h,max(1,18-impact*49),white);
      }
    });
  }
  return {attack,hand,pod};
})();
