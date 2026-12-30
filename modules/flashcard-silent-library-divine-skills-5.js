const SilentAuthority=(()=>{
  'use strict';
  const {sin,cos,PI,min,max,round,abs}=Math;
  const gold='#ffc05c',ice='#68fff4',white='#fff7db',red='#ff4055',night='#0a071b';
  const clamp=x=>max(0,min(1,x));
  const pages=new WeakMap();
  function ultimate(p,c,t,k,e,lite){
    const {line,box,gem,ring,book,text,star,glow}=p;
    const f=SilentLiving.ease((k-.24)/.37),collapse=SilentLiving.ease((k-.7)/.3);
    box(0,0,576,324,'#090719');
    for(let j=0;j<(lite?58:185);j++){
      const u=(j*173+sin(t+j)*6)%576,v=306-(j*31+t*23)%305;
      if(j%9)box(u,v,1,2,j%3?white:ice);else star(u,v,2,gold);
    }
    if(!pages.has(p)){
      const sprite=p.layer(30,24);
      p.on(sprite,()=>book(15,12,10));pages.set(p,sprite);
    }
    if(k>.09)for(let j=0;j<18;j++){
      const a=t*.48+j*PI/9,u=288+cos(a)*206,v=163+sin(a)*109;
      c.blit(pages.get(p),u-15,v-12+round((1-SilentLiving.ease((k-.1)/.25))*204));
    }
    for(const d of [-1,1]){
      const x=288+d*180*(1-collapse),y=153;
      const r=round(66*f),col=d>0?gold:ice;
      if(r>3){
        glow(x,y,r+14,col,.56);ring(x,y,r,r,col);
        SilentSkills.circle(p,x,y,r*.87,t*d,col);
        for(let j=0;j<30;j++){
          const a=d*j*PI/15+t*2;
          line(x+r*cos(a),y+r*sin(a),x+r*1.13*cos(a+.06),y+r*1.13*sin(a+.06),j%3?col:white);
        }
      }
    }
    SilentArchivist.draw(p,c,288,224,{t,cast:collapse,pen:true,pairs:k<.23?1:k<.4?3:6,spread:.48+.52*f});
    if(k>.55){
      text('VẠN DANH QUY NHẤT',288,49,gold,16);
      text(e.term,288,266,white,min(25,Math.floor(454/Math.max(1,e.term.length))));
    }
    if(collapse>.48){const w=round(164*(collapse-.48));box(288-w,0,2*w,324,'#ffe8a78d');star(288,147,w,white)}
  }
  function strike(p,c,s){
    const {x,y,e,dt,impact,t,lite,i}=s;
    if(!e||dt<0||impact>.86)return;
    const {poly,line,ring,star,gem,box,text,oval}=p;
    const k=clamp(dt/e.contact),u=142+(x-142)*k,v=208+(y-208)*k;
    if(!e.ok&&impact<.18){
      const a=x+(105-x)*k,h=y+(212-y)*k;
      if(i===0||i===4)SilentFallen.chain(p,x,y,a,h,34,t,red,26);
      if(i===1)for(let j=0;j<3;j++)ring(a+j*14,h,12+j*5,45,gold);
      if(i===2){line(a+44,h-22,a,h,red,5);oval(a,h,9,9,night);star(a,h,6,gold)}
      if(i===3)for(let j=-1;j<=1;j++)SilentSkills.sword(p,a+16,h+j*27,-38,9,6,'#d293ff');
      if(i===5){
        line(x,y,a,h,red,10);line(x,y,a,h,white,4);star(a,h,13,white);
        if(e.form===4)for(let j=0;j<4;j++)SilentFallen.chain(p,x-101+j*62,55,a,h,24,t,gold,9);
      }
    }else if(e.ultimate&&impact<.38){
      if(impact<0)return ultimate(p,c,t,k,e,lite);
      const w=round(66*(1-impact/.38));
      line(0,y-w*.5,575,y-w*.5,ice,w);line(0,y-w*.33,575,y-w*.33,white,round(w*.66));
    }else if(e.ok&&impact<.14){
      const col=e.stance===-1?ice:gold;
      if(e.skill===0){
        line(u-46,v+6,u,v,gold,3);SilentSkills.sword(p,u-19,v,31,-7,4,white);
      }else if(e.skill===1||e.skill===5){
        SilentSkills.circle(p,u,v,round(16+k*37),-t*2,ice);
        for(let j=0;j<7;j++)gem(u+sin(t*3+j)*37,v+cos(t*3+j)*32,3,white);
        if(e.skill===5)for(let j=0;j<5;j++)line(105,220,u,v+j*12-30,ice);
      }else if(e.skill===2){
        for(let j=0;j<4;j++)ring(u-12*j,v,11+j*5,59-j*5,gold);
      }else if(e.skill===3){
        for(let j=0;j<15;j++){
          const a=j*PI/15;
          SilentSkills.circle(p,106+cos(a)*88,244-sin(a)*99,15,t,ice);
        }
        line(144,210,u,v,ice,3);
      }else{
        const w=e.skill===6?12:6;
        for(let j=0;j<w;j++){
          const a=j*PI*2/w+t*3,r=(1-k)*59+19;
          SilentSkills.sword(p,u+cos(a)*r,v+sin(a)*r,-32*cos(a),-32*sin(a),4,j%2?gold:ice);
        }
      }
      for(let j=0;j<min(18,e.letters.length);j++){
        const m=clamp(k*1.35-j*.022);
        text(e.letters[j],129+(x-129)*m,210+(y-210)*m-sin(m*PI)*(19+j%5*10),col,12);
      }
    }
    if(impact<0)return;
    const a=e.ok?x:104,h=e.ok?y:206;
    p.fade(clamp((.83-impact)*3),()=>{
      if(impact<.28){ring(a,h,round(10+impact*140),round(10+impact*140),white);star(a,h,round(23-impact*78),white)}
      for(let j=0;j<(lite?7:24);j++){
        const r=impact*(39+j*4),m=a+cos(j*7)*r,n=h+sin(j*7)*r+impact*impact*51;
        if(n>40&&n<266)line(m,n,m+cos(j*7)*6,n+sin(j*7)*6,j%2?gold:ice,2);
      }
      text(e.ok?(e.damage?'−'+e.damage:'PHONG ẤN'):e.guarded?'KHIÊN':'−1 ♥',a,h-26-31*impact,e.ok?gold:red,19);
    });
  }
  return {strike};
})();