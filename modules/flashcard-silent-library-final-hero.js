/* The Chapter V traveller keeps the same hood, scarf, belt and joints.
   The feathers are drawn behind the cloak in the traveller's local space. */
const SilentFinalHero=(()=>{
  'use strict';
  const {sin,cos,min,max}=Math;
  const ink='#090d1b',gold='#efb960',paper='#fff2c2',jade='#8bffe2',lilac='#c0a8ff';
  const plumage=[
    ['#0b1a2c','#143449','#28596a','#578988','#a4c9ac'],
    ['#182540','#346477','#78b7b1','#ede5bb','#ffffe4'],
    ['#100d27','#28204b','#514089','#9484d9','#f1ddff']
  ];
  const mix=(a,b,k)=>a+(b-a)*k;
  // The visor is shadow under cloth. There is no uncovered face in any form.
  function veil({shape,stroke},x,y){
    shape(ink,x+1,y-1,x+7,y-6,x+14,y-4,x+13,y+4,x+3,y+6,x-1,y+4);
    stroke(x+7,y-7,x+13,y-5,'#55787b');
    stroke(x+3,y+6,x+12,y+4,'#b47543');
  }
  const disguise={wings(){},armor:veil};
  function shade(p,c,x,y,o){
    SilentArchivist.draw(p,c,x,y,{...o,regalia:disguise});
  }
  // Sweep the elbow first, then fan the primaries. Each vane has a dark
  // outline, a shaded underside and a fine shaft catching the edge light.
  function fan(r,rank,j,d,spread,lite){
    const {shape,stroke,a,b,t,wind,cast,dash}=r;
    const row=rank-1-j,far=d===1;
    const colors=plumage[rank-1],accent=rank===3?lilac:rank===2?jade:gold;
    const beat=t*4.4-j*.81;
    const breath=sin(t*2.9-j*.81)*1.7,rootX=a-8+d*3,rootY=b-41+j*3;
    const f=SilentPalace.ease((spread-.08*j)/(1-.08*j)),joint=1-(1-f)*(1-f);
    const reach=far?.48:1;
    const baseX=rootX+d*(14+row*5)*reach-dash*5,baseY=rootY-9-row*6+breath-cast*3;
    const elbowX=mix(baseX,rootX+d*(34+9*j),joint);
    const elbowY=mix(baseY,rootY-30+j*19+breath+sin(beat)*5,joint);
    const n=lite?5:7;
    const sweep=(t*1.23-j*.16+5)%1;
    const fluke=sin(beat-.71)*.087;
    const angle=(rank===2?-.77+j*.78:-.99+j*.59)+fluke;
    const span=rank===3?[116,121,93][j]:rank===2?104:81;
    for(let i=n-1;i>=0;i--){
      const q=i/(n-1),theta=angle+q*.42+.028*sin(beat-1.1-q*1.4);
      const len=span*(1-.29*q)+sin(t*3.5+q*2-j)*3-4*cos(beat-.4);
      const tx=rootX+d*cos(theta)*len,ty=rootY+sin(theta)*len;
      const foldX=rootX+d*(31+row*9-19*q)*reach+wind*1.4-dash*21;
      const foldY=min(-7-q*3,rootY+31-row*19+q*(row?14:3)+breath-dash*19);
      const x=mix(foldX,tx,f),y=mix(foldY,ty,f);
      const u=mix(elbowX,rootX,q*.68),v=mix(elbowY,rootY,q*.69)+q*5;
      const dx=x-u,dy=y-v,inv=1/max(1,Math.sqrt(dx*dx+dy*dy));
      const nx=-dy*inv*d,ny=dx*inv*d,w=(far?3:4)+f*3.6;
      const mx=u+dx*.56-nx*w*.48,my=v+dy*.56-ny*w*.48;
      shape(ink,u-nx*w,v-ny*w,mx-nx*w,my-ny*w,x,y,mx+nx*w,my+ny*w,u+nx*w,v+ny*w);
      const h=w-1,tipX=x-dx*.09,tipY=y-dy*.09;
      shape(colors[i%2?1:2],u,v,mx-nx*h,my-ny*h,tipX,tipY,mx+nx*h,my+ny*h);
      shape(colors[far&&f<.25?2:3],u,v,mx-nx*h,my-ny*h,tipX,tipY,mx,my);
      if(!lite||i%2===0){
        stroke(u,v,mx,my,colors[1]);
        stroke(mx,my,tipX,tipY,i%3?colors[4]:gold);
        if(f>.48&&rank>1){
          const X=mx-dx*.16,Y=my-dy*.16;
          stroke(X-nx*h*.67,Y-ny*h*.67,X+nx*h*.81,Y+ny*h*.81,i%2?colors[3]:gold);
          stroke(X+dx*.06-nx*h*.75,Y+dy*.06-ny*h*.75,X+dx*.06,Y+dy*.06,colors[4]);
          const glint=sweep*1.53-q*.37;
          if(glint>.14&&glint<.91){
            const m=u+dx*glint-nx*2,h=v+dy*glint-ny*2;
            stroke(m,h,m+dx*.08,h+dy*.08,paper,2);
            if(i===0&&glint>.72){
              stroke(m-4,h,m+4,h,paper);stroke(m,h-4,m,h+4,paper);
            }
          }
        }
        if(f>.24)stroke(mx+dx*.13,my+dy*.13,mx+dx*.21+nx*2,my+dy*.21+ny*2,ink);
      }
    }
    // Plates at the elbow hide the roots of the moving feathers.
    shape(ink,rootX,rootY-5,elbowX,elbowY-4,elbowX+2*d,elbowY+7,rootX,rootY+6);
    for(let i=0;i<4;i++){
      const m=mix(rootX,elbowX,i*.26),h=mix(rootY,elbowY,i*.26);
      shape(colors[i%2?2:1],m,h-3,m+10*d,h-5,m+d*(6+f*6),h+10,m,h+5);
      stroke(m,h-3,m+9*d,h-5,i%2?gold:colors[4]);
    }
    if(f>.2){
      for(let i=0;i<5;i++){
        const h=(i+.2)/5,m=mix(rootX,elbowX,h),v=mix(rootY,elbowY,h);
        const dx=d*(8+j+f*6),dy=j*4-6;
        shape(colors[2],m,v-2,m+dx,v+dy,m+dx*.65,v+dy+6,m,v+6);
        stroke(m,v-2,m+dx,v+dy,i%2?gold:colors[4]);
      }
    }
    stroke(rootX,rootY-4,elbowX,elbowY-5,rank===1?colors[3]:gold);
    if(rank>1){
      shape(ink,elbowX-4,elbowY,elbowX,elbowY-6,elbowX+4,elbowY,elbowX,elbowY+5);
      stroke(elbowX,elbowY-3,elbowX,elbowY+2,accent,2);
      if(f>.55)stroke(elbowX-3,elbowY,elbowX+3,elbowY,paper);
    }
  }
  function draw(p,c,x,y,o){
    const {rank=1,t,scale=1,spread=0,lite=false}=o;
    const accent=rank===3?lilac:jade;
    const regalia={
      wings(r){
        for(let j=rank-1;j>=0;j--){
          fan(r,rank,j,1,spread,lite);
          fan(r,rank,j,-1,spread,lite);
        }
      },
      armor(r,u,v){
        veil(r,u,v);
        if(rank===1)return;
        const {stroke,shape,a,b}=r;
        // A clasp and embroidered hood follow the original folds.
        stroke(u-14,v-8,u-4,v-17,gold);
        stroke(u-4,v-17,u+5,v-15,paper);
        stroke(u-10,v-6,u-5,v-11,accent);
        shape(ink,u-15,v+9,u-10,v+5,u-4,v+10,u-10,v+16);
        stroke(u-13,v+9,u-10,v+13,gold,2);
        stroke(u-10,v+13,u-6,v+10,gold);
        stroke(u-10,v+8,u-10,v+10,accent,2);
        stroke(a+6,b-40,a+9,b-32,gold);
        if(rank===3){
          for(let j=0;j<18;j++){
            if(j%6===0)continue;
            const h=t*.51+j*.349;
            stroke(u+19*cos(h),v-24+4*sin(h),u+19*cos(h+.32),v-24+4*sin(h+.32),j%3?gold:ink);
          }
        }
      }
    };
    SilentArchivist.draw(p,c,x,y,{...o,regalia,twin:rank===3&&o.swing!=null});
    if(rank>1&&!o.quiet&&spread<.25){
      const u=x+34*scale,v=y-(64+4*sin(t*3))*scale;
      p.fade(min(1,(.25-spread)*8),()=>{
        p.glow(u,v,20,accent,.36);p.book(u,v,12);
        p.line(u,v+2,u+sin(t*9)*8,v-12,gold);
        for(let j=0;j<rank*2;j++){
          const a=t*2+j*2.4;
          p.dot(u+cos(a)*17,v+sin(a)*11,j%2?accent:gold);
        }
      });
    }
  }
  return {draw,shade};
})();
