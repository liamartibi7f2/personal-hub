/* A single cut at 45% keeps boss geometry, costume and audio in lockstep. */
const SilentFinalPhases=(()=>{
  'use strict';
  const {sin,cos,abs,PI,max,min}=Math;
  const ink='#0a091c',gold='#ffd37b',white='#fff5dd',jade='#66ffda',red='#ff4168';
  const lines=[
    null,null,['Ở lần thứ 417, ngươi đã quỳ xuống.','Và rồi ta vẫn chết dưới tay ngươi.'],
    ['Ta đã từng tước đi sức mạnh của ngươi.','Và ta đã học được cách tự mình giành lại nó.'],
    ['Tại sao… trong mọi tương lai…','kẻ phải biến mất luôn là ta?'],
    ['Không ngai vàng… Ngươi gọi đó là sống sao?','Tương lai tiếp theo… ngay cả ta cũng không biết.']
  ];
  // Both awakenings are sampled from the existing phase clock. Gathering,
  // lift, extension and landing never enqueue work after a skip or pause.
  function ascend(p,c,s,echo){
    const {e,k,t,rank,home,floor,lite}=s,third=e.transition===5;
    const {ease,sat}=SilentPalace;
    const gather=ease((k-.15)/.19)*(1-ease((k-.38)/.09));
    const launch=ease((k-.405)/.185);
    const fold=ease((k-.745)/.155),land=ease((k-.805)/.17);
    const airborne=launch*(1-land);
    const spread=ease((k-.473)/.145)*(1-fold);
    const color=third?'#7755ad':jade;
    const x=home+(third?30:60)*airborne;
    const y=floor-(third?44:50)*airborne+sin(t*3.5)*airborne*3;
    const scale=1.23+.10*airborne;
    const cx=x,cy=y-53*scale;
    if(k<.45){
      if(!third&&gather>.012){
        for(let j=0;j<6;j++){
          const u=j%2?640:0,v=57+j*50;
          SilentFallen.chain(p,u,v,u+(x-u)*gather,v+(cy+24-v)*gather,lite?9:Math.max(4,Math.ceil(19*gather)),t,red,12);
        }
        p.glow(x,cy,69,red,.41*gather);
      }
    }else{
      const v=sat((k-.45)/.55);
      if(third&&v<.38&&!lite){
        // Lost futures collapse into the same hood, behind the living figure.
        const z=1-ease(v/.38);
        echo.data.fill(0);
        p.on(echo,()=>SilentFinalHero.shade(p,echo,120,131,{t,scale:1.2,dash:1-z,pen:true}));
        p.fade(z*.41,()=>{
          for(let j=-2;j<=2;j++)if(j)c.blit(echo,x-120+z*j*88,y-131-38*z*j*j);
        });
      }
      if(airborne>.01){
        const radius=28+airborne*(third?85:62);
        const tone=third?'#a7714c':'#ffc775';
        p.glow(cx,cy,radius+23,color,airborne*.36);
        p.ring(cx,cy,radius,radius,tone);
        p.ring(cx,cy,radius-5,radius-5,third?'#c3acc0':'#dc9266');
        const count=lite?12:36;
        for(let i=0;i<count;i++){
          const angle=i*2*PI/count+t*.28,u=cos(angle),w=sin(angle);
          const len=i%3?5:13;
          p.line(cx+u*(radius-len),cy+w*(radius-len),cx+u*radius,cy+w*radius,tone);
          if(i%3===0)p.gem(cx+u*radius,cy+w*radius,3,color);
        }
        for(let j=0;j<3;j++){
          const r=airborne*(48+j*21+3*sin(t*3+j));
          p.ring(x,282-j*2,r,2+r*.11,j===1?tone:color);
        }
      }
      // Chain links turn into quills at the peak, then drift into the water.
      for(let i=0;i<(lite?7:18);i++){
        const z=sat((v-.08-(i%7)*.019)/.69);
        if(z===0||z===1)continue;
        const d=i%2?1:-1,theta=i*2.4+z*5;
        const u=cx+d*(26+z*(102+i%6*18))+sin(theta)*12;
        const w=cy+sin(i*8)*63-64*sin(z*PI)+z*z*112;
        if(w>285||w<45)continue;
        const a=cos(theta)*(1-z)*8,b=sin(theta)*(1-z)*11;
        if(z<.22&&!third)p.ring(u,w,5,3,gold);
        else{
          p.poly(i%3?color:gold,u-a,w-b,u+b*.38,w-a*.38,u+a,w+b,u-b*.18,w+a*.18);
          p.line(u-a,w-b,u+a,w+b,i%2?white:gold);
        }
      }
    }
    SilentHeroAwakening.rise(p,s,cx,cy,k,third);
    p.oval(home,285,34-15*airborne,3,'#130e2388');
    const tier=k<.45?(third?2:1):(third?3:2);
    SilentFinalHero.draw(p,c,x,y,{rank:tier,t,scale,lite,spread,quiet:true,
      kneel:gather*.88+sin(land*PI)*.27,cast:airborne*.78,step:-airborne,
      swing:tier===3?.42-airborne*1.37:null,pen:tier!==3,reading:tier===2&&airborne>.2});
  }
  function draw(ctx,s){
    const {p,c}=ctx,{k,t,lite,home,floor,e}=s,f=e.transition;
    const u=SilentPalace.ease((k-.08)/.37),v=SilentPalace.sat((k-.45)/.55);
    const a=sin(k*PI),cut=max(0,1-abs(k-.45)*13);
    const {box,poly,text,ring,line}=p;
    if(f===2){
      for(let j=0;j<13;j++){
        const h=j*2.4,x=445+cos(h)*(75+v*245),y=121+sin(h)*(71+v*169);
        if(!v)line(444,129,444+(x-444)*u,129+(y-129)*u,gold,2);
        else p.fade(1-v,()=>poly('#9ce4ffab',x,y,x+cos(h)*45,y-34,x+sin(h)*22,y+14));
      }
      if(v>0&&v<.64){
        const z=v/.64;
        p.book(126,167,36);
        for(let j=0;j<12;j++){
          const h=j*.524+z*3;line(126,163,126+cos(h)*z*254,163+sin(h)*z*129,white);
        }
      }
    }else if(f===4){
      for(let i=0;i<11;i++){
        const h=i*.571+t*.8,r=263*(1-u)+v*312,x=413+r*cos(h),y=150+r*.56*sin(h);
        if(!v)SilentObserved.eye(p,x,y,20-u*9,t);
        else if(!lite)p.fade(1-v,()=>SilentObserved.sword(p,x,y,h,34,red,4));
      }
      if(v){
        SilentFinalSkills.burst(p,416,171,v,red,lite?25:84,300);
        const dawn=sin(PI*v),h=251-dawn*125;
        p.glow(home,h,96,gold,dawn*.67);
        ring(home,h,8+31*dawn,8+31*dawn,gold);
        for(let j=0;j<9;j++){
          const u=cos(j*.69+t*.36),w=sin(j*.69+t*.36);
          line(home+u*28,h+w*28,home+u*(30+89*dawn),h+w*(30+89*dawn),gold);
        }
      }
    }else if(f===5){
      if(k<.45){
        const x=320,y=171;
        p.glow(x,y,122,gold,u);
        p.oval(x,y,57,65,ink);ring(x,y,57,65,gold);box(303,95,34,13,gold);
        p.oval(x,y,48,49,'#ee895b');p.oval(x-13,y-12,17,17,white);
        box(315,170,32,26,ink);poly(ink,309,171,331,149,354,171);
        box(323,177,6,10,white);
        p.oval(302,174,4,4,ink);line(301,177,302,193,ink,4);
        for(let j=0;j<8;j++)line(x,y,x+cos(j*2.4)*u*58,y+sin(j*2.4)*u*62,white,2);
      }else{
        for(let j=0;j<12;j++){
          const h=j*PI/6,r=276*v,x=320+cos(h)*r,y=163+sin(h)*r;
          if(x>267||y<116||y>242)p.gem(x,y,6,gold);
        }
      }
    }
    if(cut>0){
      // Expand from the impact instead of compositing a full-screen wash.
      const r=320*cut;
      box(320-r,0,r*2,360,f===4?ink:white);
      line(320-r,0,320-r,359,gold,2);line(320+r,0,320+r,359,gold,2);
    }
    const h=43*min(1,5*a);
    box(0,0,640,h,ink);box(0,360-h,640,h,ink);
    if(k>.06&&k<.95){
      text(lines[f][+(k>=.45)],320,340,white,15);
      const art=f===2?'Vĩnh Hằng Thánh Thư':f===3?'Nghịch Nhân Thiên Quả':f===4?'Bình Minh Khởi Nguyên':'';
      if(k>.495){
        const evolving=f===3||f===5;
        if(evolving&&k<.845){
          const title=SilentFinalMatch.forms[f===3?1:2];
          text('◆   '+title.toUpperCase()+'   ◆',320,28,jade,16);
          if(f===3)text(art,174,294,white,14);
        }else{
          text('0'+f+'   /   '+e.scene.toUpperCase(),320,30,gold,15);
          if(art&&!evolving&&k<.84)text(art,138,84,white,15);
        }
      }
    }
  }
  return {draw,ascend};
})();
