/* Shared back and foreground layers. Wings fold at their roots before the feathers fan out. */
const SilentAscension=(()=>{
  'use strict';
  const {sin,cos,min,max,round,PI}=Math;
  const clamp=x=>min(1,max(0,x)),ramp=(x,a,b)=>clamp((x-a)/(b-a));
  const white='#fffdeb',gold='#ffca57',blue='#86eaff',ink='#100f36';
  const palettes=[
    ['#145b69','#209689','#102c45','#66e7c6'],
    ['#087d81','#55cebf','#10365a','#affff3'],
    ['#3d43ad','#9273ef','#28164c','#7ae7ff'],
    ['#7c9fc9','#e1fcff','#234a91','#5efaff'],
    ['#ffdf91','#fffbe3','#c37447','#fff099'],
    ['#512487','#faf7ff','#1c184e','#ffce61']
  ];
  function fan(p,s,x,y,pairs,k,shield){
    const {t,lite}=s,{line,poly,star}=p;
    // Include feather tips, shake and the last transformation's camera push.
    const span=min(x-17,y-39);
    const color=pairs===1?blue:gold,edge=pairs===1?'#4c80c1':'#bd663a';
    for(const side of [-1,1])for(let row=pairs-1;row>=0;row--){
      const open=clamp(k*1.5-row*.24),q=open*open*(3-2*open);
      if(!q)continue;
      const angle=(pairs===1?-.82:pairs===2?-.98+row*.91:-1.13+row*.62)+sin(t*3+row*.67)*.13;
      const base=x+side*6,v=y-6+row*4;
      const reach=span*(1-.12*row)*(.36+.64*q)*(1-shield*.42);
      for(let i=0;i<8;i+=lite?2:1){
        const a=angle+i*.067-(1-q)*.8;
        const u=base+side*cos(a)*reach*(1-i*.052)+shield*19,h=min(s.ground-14,v+sin(a)*reach*(1-i*.055));
        const w=base+side*reach*.34,d=v+sin(a)*reach*.65-4;
        poly(ink,base,v,w,d-6,u,h,u-side*10,h+12,w,v+8);
        poly(edge,base,v,w,d-5,u,h,u-side*12,h+11,w,v+6);
        poly(i%3?white:color,base,v,w,d-4,u,h,u-side*18,h+9,w,v+3);
        line(w,d-4,u,h,color,2);
        if(!i)star(u,h,2,white);
      }
      for(let j=0;j<4;j++){
        const a=angle+.45+j*.1;
        poly(color,base,v-7,base+side*(27-j*3)*q,v+sin(a)*22,base,v+6);
      }
    }
  }
  function draw(p,c,s,body){
    const {t,event:e,b,dt,impact,still,lite,hx:x,ground:g}=s;
    const {box,poly,line,oval,ring,star,glow,book,gem,text}=p;
    const scene=!still&&e?.transform&&!b.lost&&dt<SilentEvolution.duration(e)/1000;
    const final=scene&&e.ascend&&e.rank===5;
    const f=scene?clamp(dt*1000/SilentEvolution.duration(e)):1;
    const change=final?.54:.42;
    const n=b.lost?0:scene&&f<change?e.sourceRank:SilentEvolution.rank(b);
    const active=n>0&&!b.lost&&b.hearts!==0;
    const unfold=scene&&e.ascend&&f>=change?ramp(f,change,.84):1;
    const fold=scene&&e.ascend&&f<change?ramp(f,final?0:.22,change):0;
    const shield=!still&&e&&(!e.ok||e.reflect)?max(0,1-Math.abs(impact+.04)*4):0;
    const lift=active&&n>=2?round((n===5?12:6)+sin(t*3)*2):0;
    const y=g-lift,h=y-(s.level<8?24:29),color=palettes[n][3];
    const scale=final&&!lite?1+.065*sin(f*PI):1;
    c.save();
    if(final){
      box(-4,0,c.width+8,g+18,'rgba(6,4,28,'+(.54*sin(f*PI))+')');
      c.translate(x,h);c.scale(scale,scale);c.translate(-x,-h);
      if(f<.56)b.words.slice(-8).forEach((word,i)=>{
        const a=i*2.4+t*4,r=(1-ramp(f,.12,.55))*64;
        text(word.slice(0,9),x+cos(a)*r,h+sin(a)*r*.82,white,9);
      });
      if(f>.12&&f<.62){
        const r=round(9+29*sin(ramp(f,.12,.62)*PI));
        oval(x,h,r,r+7,'#ffda8799');ring(x,h,r,r+7,white);
        for(let i=0;i<6;i++)line(x,h,x+cos(i)*r,h+sin(i)*r,gold,2);
      }
      if(f>=.54&&f<.89){
        const r=round(ramp(f,.54,.89)*min(x-17,58));
        const height=round(r*.64);
        c.save();c.globalAlpha=1-ramp(f,.74,.89);
        ring(x,h,r,height,gold);ring(x,h,r+6,height+4,white);c.restore();
        if(!lite)glow(x,h,107,white,.65*(1-unfold));
      }
    }
    if(active){
      if(!lite)glow(x,h,29+n*9,color,.25+.045*n);
      ring(x,g,19+n*5,4+n,color);
      for(let i=0;i<3+n;i++)box(x+(16+n*5)*cos(i+t),g+sin(i+t)*(4+n),2,1,white);
      if(n>=2){
        SilentSkills.circle(p,x,h,21+n*3,t*.9,color);
        if(n>=3)ring(x,h,26+n*3,26+n*3,gold);
        if(n===5){
          book(x,h-38,32);
          for(let j=0;j<3;j++)ring(x,h-38-j*5,14+j*6,3+j,gold);
        }
        for(let j=0;j<2;j++){
          let a=x-10,v=h;
          for(let i=1;i<=18;i++){
            const u=x-10-i*2,z=h+5+i*.8+sin(t*3-i*.25)*i*.46-j*7;
            line(a,v,u,z,palettes[n][0],5);line(a,v,u,z,j?color:white);a=u;v=z;
          }
        }
      }
      if(n>=3)fan(p,s,x,h,n-2,unfold*(1-fold),shield);
      if(n===4&&e?.fast&&dt<.48&&!still){
        c.save();c.globalAlpha=.44;c.translate(25,-13);
        body(p,c,{...s,skin:n,ground:y});c.restore();
      }
    }
    body(p,c,{...s,skin:active?n:0,ground:y});
    if(active){
      const count=[0,0,2,2,3,6][n];
      for(let i=0;i<count;i++){
        const a=t*1.9+PI*2*i/count;
        const u=x+cos(a)*min(x-21,26+n*6),v=h+sin(a)*(9+n*2);
        book(u,v,5+n*.5);gem(u,v+2,2,color);
      }
      for(let i=0;i<3;i++){
        const a=i*2.09+t*1.4;
        text(['✦','◇','△'][i],x+cos(a)*(23+3*n),h+sin(a)*16,color,8);
      }
      if(n>=2){
        const a=x+19+(e?.ok&&impact<.2&&!still?7:0),v=h-16;
        line(x+10,h+17,a,v,ink,4);line(x+11,h+17,a,v,gold,2);
        gem(a,v,4+n*.5,color);
        if(n===5)SilentSkills.sword(p,a+10,v-21,10,-25,4,white);
      }
      if(n>=3){
        for(const d of [-1,1]){
          poly(ink,x+d*7,h+2,x+d*18,h+3,x+d*21,h+13,x+d*9,h+9);
          poly(white,x+d*7,h+3,x+d*16,h+4,x+d*19,h+10,x+d*9,h+7);
          line(x+d*9,h+7,x+d*19,h+10,color);
        }
        for(let i=-1;i<=1;i++)gem(x+i*7,h-17+Math.abs(i)*2,3,i?gold:color);
        if(n>=4)ring(x,h-30,16,3,gold);
        if(shield>.12)ring(x+15,h,round(shield*13),26,white);
      }
      if(n===5&&!lite)for(let i=0;i<22;i++){
        const a=i*2.3+t;
        star(x+cos(a)*min(x-12,61),g-((t*25+i*11)%89),1,i%3?white:gold);
      }
    }
    if(scene){
      const r=round(10+f*45);
      ring(x,g,r,6+round(5*f),e.ascend?color:'#b589bf');
      for(let i=0;i<(lite?4:15);i++){
        const a=i*2.4,r=14+f*26;
        star(x+cos(a)*r,h+sin(a)*r+(e.ascend?-1:1)*f*23,1+i%2,e.ascend?color:white);
      }
      if(f>.56&&f<.95&&!b.morph)text(SilentEvolution.names[e.rank],x,max(51,h-64),white,10);
    }
    c.restore();
  }
  return {draw,palettes};
})();
