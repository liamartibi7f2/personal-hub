/* World-space accents. All trajectories are sampled from the same contact time. */
const SilentClashEffects=(()=>{
  'use strict';
  const {sin,cos,abs,min,max,PI}=Math;
  const ivory='#fff8d8',gold='#ffbd54',red='#ff385b',ink='#100e26';
  function burst(p,x,y,age,lite,power=1){
    if(age<0||age>.61)return;
    const k=age/.61,h=1-k,r=(1-h*h)*power;
    for(let j=0;j<(lite?17:50);j++){
      const a=j*2.4,l=29+j*47%136,u=cos(a)*l,v=sin(a)*l*.8;
      const m=x+u*r,n=y+v*r+72*k*k;
      p.line(m,n,m+u*.25*h,n+v*.25*h+9*k,j%3?gold:red,j%4?1:2);
      if(j%3===0)p.gem(m,n,h*4,ivory);
    }
    if(k<.39){
      p.ring(x,y,138*r,108*r,ivory);
      p.glow(x,y,57,ivory,(1-k*2)*.81);p.star(x,y,28*(1-k*2),ivory);
    }
    for(let d of [-1,1]){
      const u=x+d*r*185;
      p.poly('#fffdfaaf',u,291,u+d*32,286,u+d*19,289-60*h*r,u,281,u-d*71*h,288);
      p.line(u-36,288,u+32,288,gold);
    }
  }
  function arc(p,x,y,r,a,span,col){
    let u=x+cos(a)*r,v=y+sin(a)*r;
    for(let i=1;i<=23;i++){
      const h=a+span*i/23,m=x+cos(h)*r,n=y+sin(h)*r;
      p.line(u,v,m,n,col,1+i*.34);p.line(u,v,m,n,ivory,1+i*.085);u=m;v=n;
    }
  }
  function vortex(p,x,y,r,t,lite){
    p.oval(x,y,r,r,ink);p.ring(x,y,r+2,r+2,red);
    for(let j=0;j<(lite?3:6);j++){
      const a=t*(j%2?2:-3)+j*2.4;
      arc(p,x,y,r*(.37+j*.114),a,2.5,j%2?red:gold);
    }
    SilentObserved.eye(p,x,y,r*.32,t);
  }
  function zoom(ctx,x,y,k,shake){
    if(k<.01)return;
    // The arena is already opaque. Re-sample without a full RGBA blend per pixel.
    const dst=ctx.c.data,src=ctx.lens??(ctx.lens=new Uint32Array(640*360));
    const cols=ctx.lensX??(ctx.lensX=new Uint16Array(640));
    src.set(dst);
    const a=1/(1+k),dx=Math.round(x*k-shake),dy=Math.round(y*k-shake*.37);
    for(let u=0;u<640;u++)cols[u]=max(0,min(639,Math.floor((u+dx+.5)*a)));
    for(let v=0;v<360;v++){
      const base=max(0,min(359,Math.floor((v+dy+.5)*a)))*640,row=v*640;
      for(let u=0;u<640;u++)dst[row+u]=src[base+cols[u]];
    }
  }
  return {burst,arc,vortex,zoom};
})();