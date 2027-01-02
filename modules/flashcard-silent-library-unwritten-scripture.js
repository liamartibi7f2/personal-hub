/* The last word exists only in the live fight. Replays keep Mai's flower. */
const SilentUnwrittenScripture=(()=>{
  'use strict';
  const {sin,cos,PI,min,max,abs,ceil,floor}=Math;
  const night='#09081d',violet='#a985fb',gold='#ffd78a',bronze='#b56d3f',ice='#fdf7db',mint='#72ffdf';
  function bind(ctx,t,lite,words){
    const {p,c,mirror,weather,backdrop}=ctx,{ease}=SilentPalace;
    const field=weather.finale(t,lite);
    const fall=ease((t-3.74)/1.14),dark=ease(t/1.75);
    backdrop(5,t,lite,field);
    p.fade(dark*.88,()=>p.box(0,0,640,287,night));
    for(let i=0;i<(lite?9:23);i++){
      const x=(647+i*173-((t*21)%680))%680,y=49+(i*89)%125;
      p.fade(.44*dark,()=>{
        p.poly('#492c53',x-24,y-39,x+15,y-23,x+22,y+24,x-16,y+29);
        p.line(x-24,y-39,x-16,y+29,bronze);
        if(i%3===0)SilentFinalHero.shade(p,null,x,y+18,{t,scale:.43,kneel:i%2,swing:-.4});
        else SilentObserved.eye(p,x,y,10,t);
      });
    }
    const gait=ease((t-2.5)/2.25),x=128+85*gait;
    if(t>2.5)for(let j=0;j<4;j++){
      const k=(t-2.51-j*.46)/1.41;
      if(k<0||k>=1)continue;
      const u=128+j*21,r=8+k*74;
      p.ring(u,293,r,r*.15,mint);
      const word=words[words.length-2-j];
      if(word)p.fade(1-k,()=>p.text(Array.from(word).slice(0,14).join(''),u,312+k*18,ice,13));
    }
    const drop=ease((t-1.45)/.89);
    if(drop>0)for(const d of [-1,1]){
      const a=1.5+d*drop*1.5;
      SilentObserved.sword(p,130+d*(33+drop*62),229+drop*53,a,56,d>0?gold:violet);
    }
    SilentObserved.draw(p,c,478-17*fall,284,{t,phase:5,hp:.01,void:true,angle:4.46-1.47*fall,
      attack:fall,step:fall,drop:1-fall,length:126});
    SilentFinalHero.draw(p,c,x,285-abs(sin(t*7))*3*sin(gait*PI),{rank:3,t,step:sin(t*7)*sin(gait*PI),
      scale:1.37,empty:drop>.01,swing:drop===0?-.53:undefined,quiet:true,cast:fall,spread:.22*fall,lite});
    mirror(t,5,287,field);weather.surface(field);
    if(t>4.73){
      const z=ease((t-4.73)/.67);
      for(let j=0;j<(lite?8:21);j++){
        const m=199-j*9,n=283-z*(90+sin(j*7)*41+j*3);
        p.poly('#6fcff991',m+8,288,m-24,n,m+2,n+37,m+24,287);
        p.line(m-24,n,m-9,n+43,ice);
      }
      p.star(254,231,11+sin(t*9)*4,ice);
      SilentClashEffects.burst(p,254,231,t-4.86,lite,1.26);
    }
    if(!lite)SilentClashEffects.zoom(ctx,270,218,.16*fall,0);
  }
  function unseal(ctx,t,lite){
    const {p,c}=ctx,{ease}=SilentPalace;
    const rise=ease((t-6)/1.48),full=ease((t-6.29)/1.67),breakup=ease((t-8.43)/1.5);
    c.sky(360,[[0,night],[.5,'#292253'],[.87,'#9368bc'],[1,'#ffccac']]);
    for(let i=0;i<(lite?58:170);i++){
      const x=i*97%640,y=(i*31+392-t*28)%360;
      p.line(x,y,x,y+rise*(i%7),i%2?violet:ice);
    }
    const y=286-44*rise+sin(t*4)*3;
    for(let j=0;j<3;j++){
      const r=38+full*(72+j*32);
      p.ring(320,168,r,r,j===1?gold:'#9973cc');
      p.ring(320,288,r+31,11+j*7,j===1?mint:ice);
      for(let i=0;i<12;i++){
        const a=i*PI/6+t*(j%2?.49:-.41);
        p.gem(320+cos(a)*r,168+sin(a)*r,i%3?2:4,gold);
      }
    }
    p.glow(320,175,133,'#e6bcff',.4);
    SilentFinalHero.draw(p,c,320,y,{rank:3,t,quiet:true,empty:true,reading:true,cast:rise,
      scale:1.49,spread:full,grand:full,scatter:breakup,combo:10,lite});
    if(full>.5&&!lite){
      // Thread the three constellations through the moving feathers.
      for(const d of [-1,1])for(let j=0;j<3;j++){
        const a=-1.01+j*.69+.032*sin(t*4.35-j*.82);
        for(let i=0;i<7;i++){
          const r=(59+i*24-j*4)*full,m=320+d*cos(a)*r,n=y-61+sin(a)*r*.87+sin(i+t*3)*6;
          if(i%3)p.dot(m,n,ice);else p.star(m,n,2+sin(t*5+i),gold);
        }
      }
    }
    if(breakup>0)p.fade(breakup,()=>SilentArchiveWorld.leaves(p,t,breakup,lite));
    if(full>.95&&t>8.2)p.text('V Ô   T Ự    T H I Ê N   T H Ư',320,312,ice,19);
  }
  function tome(ctx,t,term,lite){
    const {p,c}=ctx,{ease,sat}=SilentPalace,{line,poly}=p;
    SilentArchiveWorld.scene(ctx,t,lite);
    const k=ease((t-15)/.78),w=41+192*k,progress=sat((t-16.13)/2.43);
    p.glow(320,170,126,gold,.38);
    for(const d of [-1,1]){
      const x=320+d*w;
      poly(night,320,81,x+14*d,39,x+14*d,271,320,303);
      poly('#852542',320,86,x+9*d,45,x+9*d,265,320,299);
      for(let j=0;j<7;j++){
        const m=x-j*d*1.7,v=66-j*3;
        poly(j===6?ice:j%2?'#e1ad64':'#ffe2a3',320,v+32,m,v,m,v+193,320,v+223);
        line(320,v+223,m,v+193,bronze);
      }
      for(let j=0;j<8;j++)line(320+d*j,81,320+d*j,270,j%2?'#deb176':'#f5dba7');
      const a=x-24*d;
      for(const h of [69,220]){
        const l=h===69?1:-1;
        line(a,h,a-d*37,h+5,bronze,2);line(a,h,a,h+l*34,bronze,2);
        line(a-d*4,h+l*19,a-d*19,h+l*4,bronze);
        p.gem(a-d*10,h+l*10,4,'#866356');
      }
      line(a-d*4,80,320+18*d,107,bronze);
      line(a-d*4,209,320+18*d,239,bronze);
      for(let j=0;j<5;j++)p.gem(320+d*(34+j*17),108-j*2,2,bronze);
    }
    if(k>.95){
      const letters=Array.from((term||'').normalize('NFC'));
      const n=letters.length,lines=max(1,ceil(n/34)),size=min(35,max(10,floor(370/min(34,max(1,n)))));
      const count=ceil(n*progress),height=min(size+4,117/min(9,lines));
      const current=max(0,ceil(count/34)-1),first=max(0,current-8);
      for(let i=first;i<=current;i++){
        const str=letters.slice(i*34,min(count,i*34+34)).join('');
        if(str)p.text(str,320,167+height*(i-first-(min(9,lines)-1)/2), '#543056',size);
      }
      if(!n)SilentFinalStory.flower(p,320,169,t);
      const span=min(370,max(64,n*size*.62)),x=320+span*(progress-.5),y=190+3*sin(progress*PI*14);
      if(progress===1&&n){
        for(const d of [-1,1]){
          const m=320+d*(span/2+9);
          p.gem(m,191,5,bronze);p.gem(m,191,3,mint);
        }
      }
      if(n&&lines===1)line(320-span/2,191,x,191,night,2);
      if(t<19.46){
        const lift=ease((t-18.63)/.83);
        SilentDivineWeapons.quill({stroke:line,shape:poly},x+13,y-17-lift*88,-.91+sin(t*5)*.14,2.27);
        p.star(x,y-lift*88,4,gold);
      }
    }
  }
  function stroke(ctx,t,lite){
    const {p,c}=ctx,{ease}=SilentPalace;
    const swing=ease((t-20.23)/1.12),k=ease((t-21.35)/1.58);
    c.sky(360,[[0,night],[.6,'#311945'],[1,'#754055']]);
    const x=450+34*k;
    if(k<1){
      SilentObserved.draw(p,c,x,282,{t,phase:5,hp:.01,hit:k,scale:1.43,angle:2.87,build:1-k});
      SilentFinalHero.draw(p,c,139+56*swing,281,{t,rank:3,scale:1.55,quiet:true,lite,pen:true,
        cast:swing,spread:.77*(1-k),spin:-1.1+2.4*swing});
    }
    for(let j=0;j<12;j++){
      const a=PI*j/6+t*.36,r=88+k*313,m=x+cos(a)*r,n=146+sin(a)*r;
      p.poly(gold,m-7,n,m+cos(a)*29,n+sin(a)*29,m+7,n+6);p.gem(m,n,4,ice);
    }
    p.line(45,237,45+swing*592,237-118*swing,ice,3);
    p.star(45+swing*592,237-118*swing,12,ice);
    if(t>=21.35){
      SilentClashEffects.burst(p,x,163,t-21.35,lite,1.6);
      SilentFinalSkills.burst(p,x,163,k,gold,lite?40:105,373);
      for(let j=0;j<(lite?24:61);j++){
        const a=j*2.4+t*.22,r=(56+j*31%368)*k,m=x+cos(a)*r,n=169+sin(a)*r*.61;
        p.poly(j%2?gold:night,m,n,m+sin(a)*15,n-12,m+14,n+6);
        p.line(m,n,m+14,n+6,ice);
      }
      p.fade(k,()=>p.box(0,0,640,360,'#ffecc9'));
    }
  }
  function dawn(ctx,t,lite){
    const {p,c,backdrop,mirror}=ctx,{ease}=SilentPalace;
    const v=ease((t-23.48)/1.85),feather=ease((t-23.2)/2.69);
    backdrop(5,t,lite);
    p.fade(1-v,()=>SilentObserved.draw(p,c,407,286,{phase:5,t,scale:2.21,smile:true}));
    SilentFinalHero.draw(p,c,193,285,{rank:3,t,scale:1.28,quiet:true,spread:1-v,pen:true,lite,left:true});
    for(let j=0;j<92;j++)p.dot(399+sin(j*23)*v*175,107+j*2-v*153,bronze);
    const x=310+sin(feather*11)*25,y=68+feather*216;
    p.poly(ice,x-6,y-17,x+6,y-8,x+2,y+4,x-3,y-3);
    p.line(x-6,y-17,x+3,y+5,bronze);
    mirror(t,5,287);
    if(feather>.94)p.ring(x,289,(feather-.94)*650,4,gold);
    if(t<23.47)p.fade(1-ease((t-23)/.47),()=>p.box(0,0,640,360,'#ffecc9'));
  }
  return {bind,unseal,tome,stroke,dawn};
})();