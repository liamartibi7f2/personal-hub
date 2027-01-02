/* The vanishing point stays on the spine of the book. Cache the carved
   galleries once per arena. Only dust, orrery, leaves and memories move. */
const SilentArchiveWorld=(()=>{
  'use strict';
  const {cos,sin,PI,max,min,floor}=Math;
  const ink='#09081d',wine='#63365b',oak='#492a47',bronze='#ad6947',gold='#ffcd7f',
    ivory='#fff4d3',lilac='#ac9cff',aqua='#75ffe4';
  function build(p,c){
    const {line,poly,box,ring,gem}=p;
    c.sky(360,[[0,ink],[.34,'#2e1c58'],[.67,'#6455aa'],[1,'#15142f']]);
    let seed=137;
    const rnd=n=>(seed=seed*16807%2147483647)%n;
    for(let i=0;i<690;i++){
      const x=rnd(640),y=rnd(360);
      if(i%35)p.dot(x,y,i%3?'#9987bf':ivory);else p.star(x,y,2,ivory);
    }
    p.glow(320,167,152,'#907cfc',.45);
    for(let j=0;j<6;j++){
      const r=75+j*27;
      ring(320,165,r,r,j%2?'#5c4279':'#b87b79');
      ring(320,165,r+2,r+2,j%2?oak:'#846691');
    }
    for(let j=0;j<48;j++){
      const a=j*PI/24,u=cos(a),v=sin(a);
      line(320+u*94,165+v*94,320+u*219,165+v*219,j%3?'#6d548f':bronze);
      gem(320+u*132,165+v*132,j%3?2:4,gold);
    }
    for(const d of [-1,1]){
      for(let j=0;j<5;j++){
        const a=320+d*[92,113,145,191,257][j],w=[21,32,46,66,85][j],b=a+d*w;
        const h=14+j*6;
        poly(ink,a,154-h*4,b,154-h*5,b,203+h*4,a,203+h*3);
        for(let i=-4;i<4;i++){
          const y=167+i*h;
          const slope=(y-168)/(Math.abs(a-320));
          for(let k=1;k<w-2;k+=3+j){
            const x=a+d*k,z=y+k*slope;
            const l=h*(.44+rnd(48)/100);
            box(x-(d<0?2+j:0),z-l,2+j,l,[oak,'#253656',wine,'#76506d','#2e5361'][rnd(5)]);
            line(x,z-3,x+d*(1+j),z-3,rnd(3)?bronze:gold);
          }
          line(a,y,b,y+w*slope,oak,4);line(a,y-2,b,y+w*slope-2,bronze);
          if(i%2===0)line(a,y-1,b,y+w*slope-1,gold);
        }
        const top=152-4*h;
        box(a-4,top,9,350-top,ink);box(a-2,top,4,350-top,oak);
        line(a-2,top,a-2,350,gold);line(a+2,top,a+2,350,bronze);
        for(let z=0;z<3;z++){
          const y=top+z*3*h;
          box(a-6,y,13,5,bronze);line(a-6,y,a+6,y,gold);gem(a,y+7,3,ivory);
        }
        const m=a+d*w*.5;
        poly(ink,a,top,m,top-51-j*9,b,top-14,b,top,a,top+8);
        line(a,top,m,top-51-j*9,gold);line(m,top-51-j*9,b,top-14,bronze);
        gem(m,top-24,5,lilac);
      }
      for(let j=0;j<4;j++){
        const u=320+d*(114+j*56),v=55+j%2*32;
        line(u,0,u,v,bronze);gem(u,v,10,ink);gem(u,v,7,gold);gem(u,v,4,ivory);p.glow(u,v,27,gold,.48);
      }
      for(let j=0;j<14;j++){
        const w=79+j*16,y=231+j*5+j*j*.41;
        poly(ink,320+d*w,y,320+d*318,y-59,320+d*318,y-46,320+d*w,y+11);
        line(320+d*w,y,320+d*318,y-59,bronze);
      }
    }
  }
  function scene(ctx,t,lite){
    const {p,c}=ctx;
    if(!ctx.archive){
      const image=p.layer(640,360);
      p.on(image,()=>build(p,image));image.opaque=true;ctx.archive=image;
    }
    c.blit(ctx.archive,0,0);
    for(let i=0;i<(lite?23:92);i++){
      const x=(i*213+t*9)%640,y=339-((i*137+t*(13+i%7))%331);
      if(i%8)p.dot(x,y,i%3?gold:lilac);
      else p.star(x,y,2+sin(t*3+i),ivory);
    }
    if(t<15.4)for(let j=0;j<3;j++){
      const radius=64+j*25;
      p.ring(320,161,radius,radius,gold);
      for(let i=0;i<12;i++){
        const a=i*PI/6+t*(j%2?.31:-.22);
        p.gem(320+cos(a)*radius,161+sin(a)*radius,i%3?2:4,j%2?ivory:aqua);
      }
    }
  }
  function leaves(p,t,k,lite){
    for(let i=0;i<(lite?34:123);i++){
      const a=i*2.4+t*(.41+i%3*.24),r=47+((i*37+k*256)%309);
      const x=320+cos(a)*r,y=167+sin(a)*r*.59;
      const m=sin(a*2.7)*7,n=cos(a*2.7)*7;
      p.poly(i%4?ivory:lilac,x-m,y-n,x+n*.76,y-m*.76,x+m,y+n,x-n*.76,y+m*.76);
      if(i%2===0)p.line(x-m*.46,y-n*.46,x+m*.54,y+n*.54,bronze);
    }
  }
  function memories(ctx,t,lite){
    const {p,c}=ctx,{ease}=SilentPalace;
    scene(ctx,t,lite);
    const gather=ease((t-13.25)/1.57);
    SilentFinalHero.draw(p,c,320,274-39*gather,{t,rank:3,scale:1.29,reading:true,empty:true,quiet:true,spread:.45*(1-gather),cast:.5,lite});
    for(let i=0;i<5;i++){
      const z=ease((t-10-i*.44)/.59);
      if(!z)continue;
      const a=PI*(1.04+.23*i)+gather*PI*2,r=(1-gather)*(229+18*sin(t+i));
      const x=320+cos(a)*r,y=191+sin(a)*r*.54;
      if(gather<.95)p.fade(z*(1-gather),()=>{
        p.ring(x,y,44,44,gold);p.ring(x,y,48,48,'#987198');
        SilentFinalStory.memory(p,x,y,i,t);
        for(let j=0;j<4;j++)p.gem(x+44*cos(j*PI/2+t),y+44*sin(j*PI/2+t),3,ivory);
      });
      if(gather>0)p.line(x,y,320,186,ivory);
    }
    if(gather>0){p.glow(320,174,110,ivory,gather*.76);p.book(320,195,12+56*gather)}
  }
  return {scene,leaves,memories};
})();