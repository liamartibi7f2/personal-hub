/* Shoulder -> elbow -> wrist -> vanes. The tip follows a later sample of
   the same wingbeat. No simulation state to restore on pause or checkpoint. */
const SilentCelestialWings=(()=>{
  'use strict';
  const {sin,cos,max,min,PI}=Math,ink='#090b1e',gold='#ffd78a',ice='#ebfaff';
  const palettes=[null,['#0d2030','#193d4a','#327077','#80b7a7','#ffe1a3'],
    ['#102442','#267782','#87d7ce','#ffeac6','#fffdf0'],
    ['#171232','#382471','#7857cc','#c3a9ff','#f5f4ff']];
  const mix=(a,b,f)=>a+(b-a)*f;
  function pair(r,o,j,d){
    const {shape,stroke,a,b,wind,t,cast,dash}=r;
    const {rank,spread=0,hurt=0,lite,combo=0,guardWing=0,grand=0,scatter=0}=o;
    const dark=d>0,colors=palettes[rank],row=rank-1-j;
    const f=SilentPalace.ease((spread-.086*j)/(1-.086*j));
    const wave=t*4.35-j*.82+d*.12,beat=sin(wave),flutter=sin(wave-.89);
    const rootX=a-7+d*3,rootY=b-42+j*3;
    const sweep=(t*1.23-j*.16+7)%1,reach=dark?.46:1;
    const angle=(rank===3?[-1.14,-.46,.165][j]:rank===2?-.91+j*.92:-.68)+flutter*.059+hurt*.18;
    const range=(rank===3?[121,128,94][j]:rank===2?103:88)*(1+.46*grand);
    const heightLimit=j===0?o.roomT/max(.1,-sin(angle)):500;
    const span=min(range,heightLimit,d<0?(o.roomL??500):(o.roomR??500));
    const bend=f*(2-f);
    const X=rootX+d*mix((14+row*4)*reach,31+7*j,bend)-dash*6;
    const Y=rootY+mix(-10-row*7,-33+j*20,bend)+beat*(1.4+5*f)-cast*3;
    const W=X+d*mix(6,(20+j*2),f),V=Y+mix(6,-10+14*j,f)+flutter*3;
    const n=lite?5:8;
    for(let i=n-1;i>=0;i--){
      const q=i/(n-1),theta=angle+q*.5+.042*sin(wave-1.22-q);
      const len=span*(1-q*.31-.032*cos(wave-.4));
      const foldX=rootX+d*(30+row*10-18*q)*reach+wind*1.6-dash*18;
      const foldY=min(-8,rootY+34-row*22+q*(row?12:2)+beat*1.9-dash*17);
      const k=guardWing*(j===1?1:.23);
      const x=mix(mix(foldX,rootX+d*cos(theta)*len,f),rootX+42+q*13,k);
      const y=mix(mix(foldY,rootY+min(o.roomB,max(-o.roomT,sin(theta)*len)),f),rootY+q*80-43,k);
      const u=mix(W,rootX,q*.63),v=mix(V,rootY,q*.66);
      const dx=x-u,dy=y-v,inv=1/max(1,Math.sqrt(dx*dx+dy*dy));
      const nx=-dy*inv*d,ny=dx*inv*d,w=(dark?3.2:4)+f*(3.4+grand*2.2);
      const m=u+.51*dx-nx*w*.55,h=v+.51*dy-ny*w*.55;
      const tipX=x-.057*dx,tipY=y-.057*dy;
      if(scatter>(i+j*.7+1)/11)continue;
      shape(ink,u-nx*w,v-ny*w,m-nx*w,h-ny*w,x,y,m+nx*w,h+ny*w,u+nx*w,v+ny*w);
      const p=w-1.25;
      shape(colors[dark?1:2],u,v,m-nx*p,h-ny*p,tipX,tipY,m+nx*p,h+ny*p);
      shape(colors[dark?2:3],u,v,m-nx*p,h-ny*p,tipX,tipY,m,h);
      stroke(m,h,tipX,tipY,i%3?colors[4]:gold);
      if(f>.28&&(!lite||grand)){
        stroke(u,v,m,h,colors[2]);
        stroke(m+dx*.04,h+dy*.04,tipX,tipY,i%3?ice:gold);
        const w1=nx*p*.69,w2=ny*p*.69;
        stroke(m-w1,h-w2,m+dx*.11,h+dy*.11,colors[4]);
        if(rank===3){
          stroke(m+dx*.22-w1*.53,h+dy*.22-w2*.53,m+dx*.27,h+dy*.27,gold);
          stroke(m+dx*.27,h+dy*.27,m+dx*.22+w1*.53,h+dy*.22+w2*.53,colors[4]);
        }
      }
      if(!lite){
        if(f<=.28)stroke(u,v,m,h,colors[1]);
        if(f>.19){
          stroke(m+dx*.08,h+dy*.08,m+dx*.18+nx*p,h+dy*.18+ny*p,ink);
          stroke(m-nx*p,h-ny*p,m+dx*.07,h+dy*.07,i%2?gold:colors[3]);
        }
        if(combo>=5||grand){
          const z=(sweep+q*.43)%1;
          stroke(u+dx*z,v+dy*z,u+dx*z+nx*4,v+dy*z+ny*4,gold);
        }
        const g=sweep*1.6-q*.34;
        if(g>.14&&g<.92&&(combo>=3||f>.38)){
          const x=u+dx*g,y=v+dy*g;
          stroke(x,y,x+dx*.11,y+dy*.11,ice,2);
          if(!i){stroke(x-4,y,x+4,y,ice);stroke(x,y-4,x,y+4,ice)}
        }
      }
    }
    if(scatter>.8)return;
    stroke(rootX,rootY,X,Y,ink,8);stroke(X,Y,W,V,ink,6);
    stroke(X,Y,W,V,colors[3],3);
    for(let i=0;i<(lite?4:7);i++){
      const q=i/(lite?4:7),x=mix(rootX,X,q),y=mix(rootY,Y,q);
      const h=6+f*(8+3*sin(q*PI));
      shape(colors[1],x-3,y-4,x+d*9,y-4,x+d*h,y+8+j*2,x,y+5);
      stroke(x,y-4,x+d*8,y-4,i%2?gold:colors[3]);
      stroke(x,y,x+d*h,y+8+j*2,colors[2]);
    }
    stroke(rootX,rootY-4,X,Y-4,combo>=3?ice:gold);
    shape(ink,X-5,Y,X,Y-7,X+5,Y,X,Y+7);
    stroke(X,Y-3,X,Y+3,colors[3],2);stroke(X-2,Y,X+2,Y,ice);
  }
  function draw(r,o){
    for(let j=o.rank-1;j>=0;j--){
      pair(r,o,j,1);pair(r,o,j,-1);
    }
  }
  return {draw};
})();