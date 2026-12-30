/* Articulated feather fans and the Archivist's five forms. No combat state is written here. */
const SilentTranscendence=(()=>{
  'use strict';
  const {sin,cos,PI,abs,round,min,max}=Math;
  const {blade,loop,nova,seal,ramp,clamp,ease}=SilentSpellcraftIII;
  const gold='#ffcc60',cream='#fff7c5',white='#fffef7',sky='#67f9ff',rose='#ff86cb',ink='#100d32';
  // The root follows the shoulder. A second, delayed joint drives the pinions.
  function wings(p,s,x,y,pairs,open,spirit=false){
    const {t,lite,impact,hit,still}=s;
    const {line,poly,star}=p;
    const impulse=still?0:hit?1-clamp(abs(impact+.025)/.29):0;
    for(let j=pairs-1;j>=0;j--)for(const d of [-1,1]){
      const f=ease(clamp((open-j*.145)/.71));
      if(f<.02)continue;
      const angle=(pairs===1?-.84:.17-j*.64)-.16*sin(t*3.6-j*.82)-impulse*.32;
      const length=(spirit?87:55)+j*7;
      const base=x+d*9,h=y-j*3;
      const m=base+d*length*.42*f*cos(angle-.26),n=h+length*.49*f*sin(angle-.26);
      const c=spirit?rose:[gold,sky,'#cbaaff'][j],shade=spirit?'#872a9f':['#a74b39','#266bcc','#5836bb'][j];
      const count=lite?5:7;
      for(let k=count-1;k>=0;k--){
        const z=k/(count-1),a=angle+z*.66+.09*cos(t*4-j-z*3);
        const r=length*(.63-.34*z)*f;
        const u=m+d*cos(a)*r,v=n+sin(a)*r+z*14;
        const b=base+(m-base)*(1-z*.91),l=h+(n-h)*(1-z*.91)+z*10;
        const w=4+f*3;
        poly(ink,b,l-w,u+d*2,v,u-d*7,v+5,b,l+w);
        poly(shade,b,l-w+2,u,v,u-d*8,v+4,b,l+w-1);
        poly(k%2?c:white,b,l-w+2,u,v,b,l+3);
        line(b,l,u,v,j===2?sky:cream);
        if(!lite&&k%3===0)star(u,v,1+(k===0?1:0),white);
      }
      line(base,h,m,n,ink,4);line(base,h,m,n,c,2);
      p.gem(m,n,4,c);line(m,n,m+5*d,n-9,cream);
      if(j===2)for(let i=0;i<7;i++)star(m+d*cos(i*4+t)*12,n+sin(i+t)*10,1,white);
    }
  }
  function halo(p,x,y,t,rank,col,lite){
    const r=rank===5?53:rank===4?43:32;
    if(!lite)p.glow(x,y,r+16,col,.34);
    p.ring(x,y,r,r,col);
    if(rank>=4)p.ring(x,y,r-4,r-4,cream);
    if(rank===5)seal(p,x,y,r+6,-t*.48,gold);
    const count=rank===5?12:6;
    for(let j=0;j<count;j++){
      const a=t*.7+j*PI*2/count;
      p.line(x+cos(a)*r,y+sin(a)*r,x+cos(a)*(r+6),y+sin(a)*(r+6),col);
      if(j%2===0)p.star(x+cos(a)*r,y+sin(a)*r,2,white);
    }
  }
  function crown(p,s,x,y,f){
    const {line,gem,star,poly}=p;
    for(let j=-2;j<=2;j++){
      const u=x+j*5,v=y-47+abs(j)*2,h=(j?9:15)*f;
      poly(j%2?cream:gold,u-4,v+2,u+j*2,v-h,u+4,v+2);
      gem(u,v,2,j?sky:rose);
      if(j===0)star(u,v-h,3,white);
    }
    line(x-12,y-44,x+12,y-44,cream);
  }
  function draw(p,c,s){
    const {b,dt,t,event:e,hx:x,still,lite,ground:g}=s;
    const final=s.kill&&s.j===3;
    // The extra set of wings belongs to the finisher; it cannot grant a turn or bonus.
    const rank=b.lost||!b.hearts?0:final&&!still&&dt>=2.42?5:SilentEvolution.rank(b);
    const scene=!still&&!s.kill&&e?.transform&&dt<SilentEvolution.duration(e)/1000;
    const f=scene?clamp(dt*1000/SilentEvolution.duration(e)):1;
    const asc=scene&&e.ascend&&rank===5;
    const change=asc?.555:.41;
    const n=scene&&f<change?e.sourceRank:rank;
    const fold=scene&&e.ascend?f<change?1-ramp(f,.05,change):ramp(f,change,asc?.84:.87):1;
    const lift=n>=2?5+(n-2)*2+sin(t*3)*2:0;
    const y=round(g-lift-(asc?15*sin(PI*f):0)-(final&&!still?13*sin(PI*clamp(dt/6)):0)),h=y-30;
    const color=SilentAscension.palettes[n][3];
    const expanded=asc&&!s.shift;
    if(asc&&s.shift&&f>.31&&f<.93){
      // Compact the overlapping ascension to the player half of the arena.
      const z=ramp(f,.31,.93);
      p.fade(sin(PI*z),()=>{
        loop(p,x,h,67,47,t*2,t*4,gold);loop(p,x,h,67,39,-t*2,t*4,sky);
        nova(p,x,h,17*sin(z*PI),cream,lite);
        for(let i=0;i<6;i++)p.star(x+cos(i*PI/3+t)*60,h+sin(i*PI/3+t)*48,3,white);
      });
    }
    if(expanded){
      const q=sin(f*PI);
      p.fade(q*.68,()=>p.box(-4,0,456,252,ink));
      if(f<.59){
        const words=b.words.slice(-8);
        const r=1-ramp(f,.24,.57);
        for(let i=0;i<words.length;i++){
          const a=i*2.4+f*11;
          if(f<.36)p.text(words[i].slice(0,10),x+67*r*cos(a),h+62*r*sin(a),cream,9);
          else p.text(words[i][0],x+67*r*cos(a),h+62*r*sin(a),white,11);
        }
        for(let i=0;i<3;i++)loop(p,x,h,34+i*11,19+i*8,t+i*PI/3,t*3,i===1?sky:gold);
      }
      if(f>.53&&f<.9){
        const k=ramp(f,.53,.86);
        p.fade(1-k,()=>{
          p.poly('#fff4b999',x-21,0,x+21,0,x+45,205,x-45,205);
          p.ring(x,h,32+k*112,32+k*96,cream);
          for(let i=0;i<(lite?8:30);i++){
            const a=i*2.4,u=x+cos(a)*(21+74*k),v=h+sin(a)*(21+80*k);
            p.gem(u,v,3,i%2?sky:gold);
          }
        });
      }
    }
    if(n){
      if(n>=2)halo(p,x,h,t,n,color,lite);
      if(n>=3)wings(p,s,x,h,n-2,fold);
      p.ring(x,g,20+n*7,4+n*1.1,color);
      if(n>=4)for(const d of [-1,1]){
        let a=x,v=h;
        for(let i=1;i<=15;i++){
          const u=x+d*i*3,w=h+i*1.9+sin(i*.47+t*4)*7;
          p.line(a,v,u,w,color);a=u;v=w;
        }
      }
      if(n===5)p.ring(x,h-44,26,5,gold);
    }
    SilentAwakening.hero(p,c,{...s,skin:n,ground:y});
    if(n){
      if(n>=3)for(const d of [-1,1]){
        const u=x+d*12;
        p.poly(ink,u-6,y-24,u+d*12,y-35,u+d*9,y-16,u,y-18);
        p.poly(cream,u,y-26,u+d*10,y-32,u+d*6,y-19,u,y-21);p.gem(u+d*4,y-24,3,color);
      }
      if(n===5)crown(p,s,x,y,fold);
      const count=final&&dt>2.4?0:[0,0,2,2,4,6][n];
      for(let j=0;j<count;j++){
        const a=t*1.7+j*PI*2/count;
        const u=x+cos(a)*(30+5*n),v=h+sin(a)*(18+n*3);
        p.book(u,v,7);p.gem(u,v+3,2,color);
      }
      if(n===3||n===4)blade(p,x+38,h-25+sin(t*4)*4,-1.4,28,4,color);
      if(!still)for(let j=0;j<min(6,1+(b.typed||0));j++){
        const a=t*3+j*PI/3;
        p.star(x+21+cos(a)*12,y-39+sin(a)*9,1+n%2,color);
      }
    }
    if(scene&&e.ascend&&!s.shift){
      p.ring(x,209,18+67*f,4+12*f,cream);
      if(f>.69&&f<.97){
        const label=SilentEvolution.names[rank];
        p.text(label,rank===5?117:94,rank===5?54:79,cream,rank===5?14:10);
      }
    }
  }
  function judgement(p,s){
    const {dt:d,x,y,t,lite,event:e}=s;
    if(d<0||d>1.5)return;
    const symbols=['◇','✦','◴','✧','△','✶'];
    const a0=-PI/2;
    p.fade(1-ramp(d,1.13,1.49),()=>{
      for(let j=0;j<6;j++){
        const a=a0+j*PI/3,u=x+cos(a)*73,v=y+sin(a)*57;
        const k=ramp(d,.12+j*.113,.41+j*.113),z=ramp(d,.82,1.06);
        const m=u-28*cos(a)*(1-k),n=v-26*sin(a)*(1-k);
        if(d<.22+j*.113)p.book(m,n,10);
        p.ring(m,n,12,8,j%2?sky:gold);
        p.text(symbols[j],m,n+3,white,9);
        if(k){
          blade(p,m-15*k*cos(a),n-15*k*sin(a),a+PI,26,4,j%2?sky:rose);
          if(k===1)p.line(u,v,x+73*cos(a+PI/3),y+57*sin(a+PI/3),gold,2);
        }
        if(z)p.line(u,v,u+(x-u)*z,v+(y-v)*z,sky,2);
      }
      if(d>.8){
        const k=ramp(d,.8,1.04);
        blade(p,x-76+76*k,y-70+70*k,.73,108,13,sky);
        if(d>=1.02){
          const f=ramp(d,1.02,1.49);
          nova(p,x,y,32*(1-f),gold,lite);p.ring(x,y,10+85*f,9+74*f,white);
          for(let j=0;j<(lite?6:19);j++){
            const a=j*2.4,r=17+f*(44+j*2);
            p.poly(j%2?cream:sky,x+cos(a)*r,y+sin(a)*r,x+cos(a)*r+5,y+sin(a)*r+2,x+cos(a)*r+8,y+sin(a)*r+10);
          }
        }
      }
    });
  }
  return {draw,judgement,wings,halo};
})();
