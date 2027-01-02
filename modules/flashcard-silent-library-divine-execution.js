/* Five judgements, driven entirely by the arena clock. Short repeats cut
   straight to the anticipation, then retain the point of impact. */
const SilentDivineExecution=(()=>{
  'use strict';
  const {sin,cos,abs,max,min,PI}=Math;
  const ink='#09081a',night='#1e1231',gold='#ffca77',ivory='#fff2cc',red='#ff4163',blue='#93d9ff',lilac='#c0a2ff';
  const titles=['','Thiên Mệnh Chỉ','Vạn Kiếp Luân Hồi','Phán Quyết Thần Quyền','Xóa Sổ Tồn Tại','Đoạn Tuyệt Nhân Quả'];
  const hits=[0,.56,.67,.69,.72,.78];
  function progress(d,ms){
    const q=SilentPalace.sat(ms/d.duration);
    if(!d.short)return q;
    const hit=hits[d.phase];
    return q<.45?hit-.19+.19*q/.45:hit+(1-hit)*(q-.45)/.55;
  }
  function cue(d,q){
    const m=d.lines.length;
    const index=m===1?0:m===2?+(q>=(d.wall?.67:.48)):q<.34?0:q<.75?1:2;
    return {index,line:d.lines[index],speaker:d.count===20&&index===2?'Kẻ Lưu Trữ':'Observed'};
  }
  function sound(d){
    const f=d.phase,len=d.duration/1000,impact=len*(d.short?.45:hits[f]);
    const a=[['air','wind',0,.93,.64,0,len],['boss',['','paper','shard','metal','rumble','swish'][f],.04,.61,.8,.22,.78],
      ['boss',['','metal','vi_fracture','depth','burst','metal'][f],impact,.89,f===4?.54:.87,-.23,1.26],
      ['air','vi_wake',impact+.055,1.25,.69,-.43,.91],['magic','water',len*.91,.53,.9,-.28,.52]];
    if(!d.short){
      if(f===2)for(let j=0;j<5;j++)a.push(['magic','shard',len*(.26+j*.069),.39,1.2-j*.09,(j-2)*.31,.33]);
      if(f===3)for(let j=0;j<4;j++)a.push(['boss','metal',len*(.14+j*.119),.58,.92-j*.07,(j%2?1:-1)*.53,.45]);
      if(f===4)a.push(['air','vi_gust',len*.28,.86,.78,-.25,1.9]);
      if(f===5)a.push(['magic','metal',.98,.75,1.27],['magic','shard',1.66,.63,.89],['magic','water',2.84,.8,.75],['boss','stone',5.52,.57,.7],['boss','swish',impact-.47,.82,1.13]);
    }
    return a;
  }
  function throne(ctx,d,k,t,lite){
    const {p,c}=ctx,{ease}=SilentPalace,B=SilentLastBreath;
    const hand=ease((k-.24)/.24)*(1-ease((k-.6)/.21)),q=ease((k-.56)/.32);
    SilentObserved.draw(p,c,448,283,{phase:1,t,cast:hand*.69,attack:hand*.3,lite});
    const x=132,u=385-hand*7,v=187-hand*29;
    B.hero(ctx,d,t,x,285,{kneel:.46+.54*ease(k*3),cast:.17,spread:.18*(1-q)},q,lite);
    if(k>.25&&k<.66){
      p.glow(u,v,43,gold,hand*.73);p.star(u,v,5+hand*9,ivory);
      for(let j=0;j<4;j++)p.ring(u,v,hand*(13+j*7),hand*(9+j*5),j%2?gold:ivory);
    }
    const h=ease((k-.48)/.08);
    if(k>.48&&k<.71){
      const m=u+(x-u)*h,n=v+(238-v)*h;
      p.line(u,v,m,n,'#ffa04087',13);p.line(u,v,m,n,gold,5);p.line(u,v,m,n,ivory,2);
      if(h===1)p.poly(gold,x,237,0,259,x+16,233);
      p.star(m,n,13,ivory);
    }
    if(k>.56)B.quill(p,x+21+q*71,244+q*39,4.8+q*4.56,1.36);
  }
  function hall(ctx,d,k,t,lite){
    const {p,c}=ctx,{ease}=SilentPalace,B=SilentLastBreath;
    const lift=ease(k*3),q=ease((k-.67)/.27),x=166,y=284-lift*62;
    SilentObserved.draw(p,c,483,283,{phase:2,t:t*(1-ease(k*3))+.1,cast:lift,attack:q,lite});
    const layer=ctx.ghostGlass??(ctx.ghostGlass=p.layer(76,94));
    layer.data.fill(0);
    p.on(layer,()=>SilentFinalHero.shade(p,layer,38,82,{t,scale:.82,kneel:.38,pen:true}));
    for(let j=0;j<10;j++){
      const a=j*PI/5+lift*.43,r=lift*(1-q*.81),u=x+cos(a)*125*r,v=164+sin(a)*88*r;
      const broken=(k-.25-j*.046)*8;
      if(broken>0){B.debris(p,u,v,broken,2,true);continue}
      p.line(455,107+j*9,u,v,'#8fbdff6f');
      p.poly('#282453',u-21,v-31,u,v-42,u+20,v-30,u+19,v+27,u,v+42,u-22,v+24);
      p.line(u-21,v-31,u,v-42,blue);p.line(u,v-42,u+20,v-30,ivory);
      p.line(u-21,v-31,u-22,v+24,blue);p.line(u+20,v-30,u+19,v+27,gold);
      c.blit(layer,u-30,v-42,.77);
      p.line(u-18,v+21,u+18,v-17,'#cceaff99');
    }
    B.hero(ctx,d,t,x,y,{empty:true,spread:.37*lift,cast:lift*.63},q,lite);
    if(k>.5&&k<.86){
      const a=ease((k-.5)/.17);
      p.ring(x,y-53,119-67*a,125-57*a,blue);
      for(let j=0;j<6;j++){
        const h=j*PI/3,m=x+cos(h)*(131-a*75),n=y-53+sin(h)*(131-a*75);
        p.line(m,n,x,y-53,blue);p.gem(m,n,6,ivory);
      }
    }
  }
  function scales(ctx,d,k,t,lite){
    const {p,c}=ctx,{ease}=SilentPalace,B=SilentLastBreath;
    const x=143,q=ease((k-.69)/.24),bind=ease(k*4),lean=ease((k-.4)/.27);
    SilentObserved.draw(p,c,457-70*lean,284,{phase:3,t,scale:.9,gap:50*lean,cast:bind,attack:lean,lite});
    const y=285-57*bind*(1-lean);
    B.hero(ctx,d,t,x,y,{spread:.83*(1-lean),kneel:lean,empty:true,reading:!lean,scatter:lean},q,lite);
    for(let j=0;j<4;j++){
      const m=j%2?405:2,n=j<2?52:280,u=x+(j%2?23:-23),v=y-(j<2?68:28);
      const z=ease((k-.06*j)/.21)*(1-q);
      if(z>0)SilentFallen.chain(p,m,n,m+(u-m)*z,n+(v-n)*z,lite?10:19,t,red,29*(1-lean));
    }
    const h=62+lean*12;
    p.line(x-74,h+26*lean,x+74,h-26*lean,gold,3);p.gem(x,h,7,ivory);
    for(const a of [-1,1]){
      const m=x+a*74,n=h-a*26*lean;
      for(const j of [-1,1])p.line(m,n,m+j*19,n+30,gold);
      p.poly(gold,m-20,n+30,m+20,n+30,m,n+39);p.gem(m,n+22,8,a<0?red:'#6dffec');
    }
    if(lean>0){
      const m=306-157*lean,n=154+55*lean;
      SilentObservedAnatomy.arm(p,337,170,302-63*lean,174+41*lean,m,n,14);
      SilentObservedAnatomy.hand(p,m,n,17,-1,t,lean,true);
      for(let j=0;j<4;j++)p.ring(x,284,lean*(61+j*17),10+j*3,j%2?gold:red);
    }
    if(k>.63&&k<.81)p.poly('#ff416c89',x-13,26,x+13,26,x+41,287,x-41,287);
  }
  function cosmos(ctx,d,k,t,lite){
    const {p,c}=ctx,{ease}=SilentPalace,B=SilentLastBreath;
    const seize=ease((k-.37)/.29),crush=ease((k-.66)/.064),q=ease((k-.72)/.22);
    const x=162+sin(k*16)*51*(1-seize)+seize*51,y=273-ease(k*4)*76+sin(k*21)*24*(1-seize);
    SilentObserved.draw(p,c,472,285,{phase:4,t,scale:.748,cast:seize,lite,eyes:12});
    if(k>.18){
      const r=98-67*seize-28*crush;
      p.oval(213,166,r,r,'#18133bc0');p.ring(213,166,r,r,lilac);
      p.ring(213,166,r*1.31,r*.23,gold);
      for(let j=0;j<12;j++){
        const a=j*PI/6+seize*1.34,u=213+cos(a)*(r+25),v=166+sin(a)*(r+10);
        const m=213+cos(a+.12)*(r+41),n=166+sin(a+.12)*(r+21);
        p.line(213+cos(a+.47)*(r+37),166+sin(a+.47)*(r+20),m,n,lilac);
        p.line(m,n,u,v,night,11);p.line(m,n,u,v,gold);
        p.gem(m,n,4,red);
        SilentObservedAnatomy.hand(p,u,v,9+seize*3,cos(a)<0?-1:1,t,crush,true);
      }
    }
    B.hero(ctx,d,t,x,y,{scale:.91-seize*.54,spread:.75+.25*sin(t*8),angle:cos(k*16)*.24*(1-seize),dash:.5},q,lite);
    if(crush>.5){p.glow(213,151,119,lilac,1-q);p.star(213,151,(1-q)*76,ivory)}
    if(k>.81)p.fade(ease((k-.81)/.12),()=>{p.box(0,0,640,360,ink);SilentObserved.eye(p,320,157,87,t,red)});
  }
  function duel(ctx,d,k,t,lite){
    const {p,c}=ctx,{ease}=SilentPalace,B=SilentLastBreath;
    const lunge=ease(k/.11),fall=ease((k-.125)/.17),walk=ease((k-.31)/.29);
    const swing=ease((k-.715)/.065),q=ease((k-.78)/.15);
    const x=151+lunge*83-fall*81,y=284-38*sin(fall*PI),u=456-lunge*48-walk*117;
    const cut=k>.749&&k<.808;
    if(cut)p.box(0,0,640,360,ivory);
    const step=sin(walk*PI*5);
    const actor=(sheet)=>{
      SilentObserved.draw(p,sheet,u,284-abs(step)*5,{phase:5,t,hp:d.ratio,lite,reach:lunge*(1-fall),guard:lunge,
        step:step*.73,drop:walk*(1-swing),angle:2.76+1.74*walk-1.93*swing,attack:swing,void:true});
      B.hero(ctx,d,t,x,y,{swing:k<.135?-.74:undefined,empty:k>=.135,spread:(1-fall)*lunge,scatter:fall,step:lunge,
        cast:lunge*(1-fall)+walk*.73,angle:-.36*sin(fall*PI),kneel:fall,scale:1.31},q,lite);
    };
    if(cut){
      const sheet=ctx.silhouette??(ctx.silhouette=p.layer(640,360));sheet.data.fill(0);
      p.on(sheet,()=>actor(sheet));
      const data=sheet.data;
      for(let i=48*640;i<286*640;i++)if(data[i])data[i]=0xff1a080a;
      c.blit(sheet,0,0);
    }else actor(c);
    if(walk>0&&walk<1){
      const m=u-98,n=283-abs(step)*3;
      for(let j=0;j<9;j++){
        const a=(t*3+j*.16)%1;
        p.line(m+j*4,n,m+j*4+13*a,n-17*a,gold);
      }
      p.ring(u,287,17+abs(step)*31,4,gold);
    }
    if(k>.115&&fall<1){
      for(const a of [-1,1])SilentObserved.sword(p,237+a*(24+fall*119),217+fall*68,fall*6+a,49,a<0?gold:lilac);
    }
    if(fall>.18&&fall<1)B.debris(p,x,y-58,fall,5,lite);
    if(fall>.72){
      B.quill(p,218,285,-.14,1.39);
      if(walk>.93&&k<.86){
        p.poly(ink,u-18,263,238,269,206,284,u-13,284);p.line(209,282,u-22,281,gold,2);
      }
    }
    if(cut){p.line(446,46,71,298,red,7);p.line(446,46,71,298,ink,2)}
  }
  const shots=[null,throne,hall,scales,cosmos,duel];
  function draw(ctx,d,ms,lite){
    const {p,backdrop,mirror}=ctx,f=d.phase,k=progress(d,ms),t=ms/1000;
    const fadeOut=k>=.98,covered=d.wall&&k>=.83;
    if(!covered&&!fadeOut){
      const dt=(k-hits[f])*(d.short?4.3:d.duration/1000);
      if(f!==5||k<=.749||k>=.808){
        backdrop(f,t,lite);
        if(f===5)p.box(0,0,640,360,'#47173238');
      }
      shots[f](ctx,d,k,t,lite);
      if(!(f===4&&k>.81)){
        mirror(t,f,287);
        SilentLastBreath.wave(p,[0,135,166,143,213,160][f],dt/1.36,red);
      }
      if(dt>=0&&dt<.64){
        SilentClashEffects.burst(p,[0,137,166,143,213,165][f],[0,227,168,242,151,241][f],dt,lite,1.23);
        if(!lite)SilentClashEffects.zoom(ctx,213,204,.09*(1-dt/.64),sin(dt*104)*max(0,3-dt*18));
      }
    }
    const fade=SilentPalace.ease((k-.84)/.14);
    if(fade>0&&!covered){
      p.fade(fade,()=>p.box(0,0,640,360,ink));
      if(f===5){
        const y=105+108*fade;
        p.oval(320,y,3,5,red);p.ring(320,219,58*fade,7*fade,gold);
        if(fade>.4)SilentLastBreath.quill(p,303,211,-.91,1.97*fade);
      }
    }
    if(d.wall&&k>.51){
      const a=SilentPalace.ease((k-.51)/.32);
      p.fade(a,()=>{p.box(0,0,640,360,ink);
        // The iris stops tracking the hero and turns directly to the reader.
        const y=157,h=18+a*43,x=320-(1-a)*44,r=h*.94;
        p.glow(320,y,143,red,.22);
        for(let j=0;j<3;j++)p.ring(320,y,141+j*8,83+j*6,j===1?'#8e4056':'#542845');
        for(const side of [-1,1]){
          const to=320+side*131;
          p.poly('#882849',320,y-h-9,320+side*50,y-h,to+side*13,y,320+side*36,y+h+6,320,y+h+7);
          p.poly(ivory,320,y-h,320+side*40,y-h+3,to,y,320+side*43,y+h-4,320,y+h);
          p.line(to,y,320+side*49,y-h-3,gold,2);
          p.line(to,y,320+side*48,y+h,gold);
          p.gem(320+side*151,y,6,gold);
        }
        p.oval(x,y,r,r,'#571431');p.oval(x,y,r-4,r-4,red);
        for(let j=0;j<48;j++){
          const az=PI*j/24+t*.13,dx=cos(az),dy=sin(az),q=r*(j%4?.75:.54);
          p.line(x+dx*q,y+dy*q,x+dx*(r-5),y+dy*(r-5),j%4?'#aa1d4a':gold);
        }
        p.ring(x,y,r,r,gold);p.ring(x,y,r*.68,r*.68,'#ff9974');
        const w=10+6*(1-a)+2*sin(t*5);
        p.oval(x,y,w+2,r-2,'#74102d');p.oval(x,y,w,r-3,ink);
        p.star(x+10,y-r*.32,6,ivory);p.star(x-11,y+r*.46,3,gold);
        for(let j=0;j<24;j++){
          const h=j*PI/12+t*.31;
          p.line(320+cos(h)*153,157+sin(h)*101,320+cos(h)*162,157+sin(h)*109,j%2?gold:red);
        }});
    }
    p.box(0,0,640,35,ink);p.box(0,321,640,39,ink);
    p.text('0'+f+'    /    '+titles[f].toUpperCase(),320,24,gold,16);
    p.text('VƯƠNG ĐIỆN     ◆     LẦN THỨ '+String(d.count).padStart(2,'0'),320,346,ivory,13);
  }
  return {draw,cue,progress,sound,titles};
})();