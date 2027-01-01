/* The archivist borrows the city's bells, stone and signatures. Put the
   brightest pixels on the affected objects, never on the traveller. */
const SilentAuthority=(()=>{
  'use strict';
  const {sin,cos,PI,min,max,abs,round}=Math;
  const ink='#090b1a',sun='#ffbf52',white='#fff3ce',blue='#77ffdc',red='#ff5260',rose='#ff9eb2';
  const clamp=x=>min(1,max(0,x)),ease=SilentLiving.ease;
  function move(s){
    const {e,impact,lite,still,i,phase,k,b,t,death}=s;
    const skill=e?.ok&&!still?e.skill:-1;
    const f=skill>=0?clamp(s.dt/e.contact):0;
    const pulse=e&&!still?clamp(1-abs(impact)*2.8):0;
    const stride=lite||still?0:sin(t*.92)*6;
    const run=i===5&&phase===1?min(2,b.parts||0)*9:0;
    const base=103+run+stride;
    s.floor=i===5?phase===1?222:229:i>=3?246:263;
    s.home=base;
    const slide=skill===2||skill===8;
    const advance=slide?ease((f-.24)/.55)*(1-ease((impact-.035)/.38)):0;
    const push=e&&!e.ok&&impact>=0?pulse*(e.guarded?8:18):0;
    const retreat=skill===4?clamp(1-abs(f-.48)*3)*12:0;
    s.ax=base+(lite?0:advance*(s.x+42-base)-retreat-push);
    const vault=skill===8?sin(advance*PI)*78:slide?advance*14:0;
    s.ay=s.floor-(lite?0:vault+(k&&i>=3?sin(k*PI)*(i===5?71:50):0));
    s.advance=advance;s.skill=skill;s.progress=f;
    if(e?.prior?.parts<3&&e.break&&i===5&&e.form===1&&impact<.25){
      s.x=382+(e.prior.parts-1)*102;s.y=254;
    }
    if(death&&i===0)s.ax+=ease(death)*10;
  }
  function hero(p,c,s){
    const {ax,ay,t,b,e,impact,still,phase,i,lite,k,floor,home,skill,advance,progress:f,death}=s;
    const cast=skill<0?0:ease(f*2.5)*(1-ease(impact/.31));
    const hurt=still||e?.ok||e?.guarded?0:clamp(1-impact*3)*Number(impact>=0);
    const dash=advance;
    const close=skill===2||skill===5||skill===8;
    const guard=skill===4?cast:e?.guarded&&impact>=0?clamp(1-impact*3):0;
    p.oval(ax,floor+2,28-8*advance,4,ink);
    if(k&&i>=3&&k<.9)p.line(ax+12,ay-39,179,1,sun,2);
    if(b.shield||e?.guarded&&impact<.13){
      for(let j=0;j<3;j++){
        const v=ay-58+j*20,u=ax+(j===1?56:51);
        p.gem(u,v,10,ink);p.gem(u,v,7,blue);p.gem(u,v,4,ink);
      }
    }
    if(b.locks)for(let j=0;j<b.locks;j++)SilentFallen.chain(p,52,ay-84+j*17,142,ay-44,15,t,'#d89efb');
    if(b.excess||b.stance===1){
      // Only the abandoned street fractures when power leaks out.
      const x=i===5&&phase>1?196:213;
      for(let j=-2;j<3;j++){
        p.line(x,251,x+j*12,259,ink,3);p.line(x+j*12,259,x+j*15,268,b.excess?red:sun);
      }
      if(b.excess){
        const u=221+sin(t*3)*15;
        p.line(430,53,u,253,'#ff547477',2);p.ring(u,253,34,8,red);
      }
    }
    if(dash&&!lite)for(let j=1;j<=3;j++){
      const x=ax-42*j;p.line(x-44,ay-48+j*9,x+33,ay-51+j*9,ink,3);
    }
    const hurtPose=b.hearts<=2&&!death,finish=death?ease((death-.35)/.5):0;
    const ready=close?sin(PI*clamp(f*2.4)):0;
    const swing=skill===2?-1.6+2.22*ease((f-.22)/.51)+1.14*ease((f-.78)/.22):
      skill===8?1.29-3.7*ease((f-.1)/.5)+3*ease((f-.6)/.4):-1.48+2.1*ease(f);
    const pace=still||lite?0:sin(t*6)*abs(cos(t*.92))*.42;
    const arm=finish?1.4*finish-.5:close&&impact<.35?swing:guard?-.95:hurtPose?1.24:null;
    SilentArchivist.draw(p,c,ax,ay,{t,hurt,cast,dash,step:pace+cast,down:b.lost,
      wounded:hurtPose,guard,drawBack:ready,twin:skill===8&&impact<.26,
      swing:arm,reading:cast>.19&&[1,6,7,8].includes(skill),
      kneel:clamp(ready*.68+hurt*.64+(hurtPose?.32:0)+(skill===6?cast*.52:0)+finish*.17),
      pen:arm==null,feeling:b.stance===-1||b.perfected});
    if(!lite&&!still&&(dash||hurt||guard||abs(ax-home)>10)){
      for(let j=0;j<9;j++){
        const u=home+(j-6)*5,v=floor-abs(sin(8*t+j))*8;
        p.line(u,v,u-5,v+3,j%3?sun:white);
      }
    }
  }
  function strike(p,c,s){
    const {i,e,impact,t,lite}=s;
    if(!e||impact>.85||s.dt<0)return;
    if(e.ok)SilentRepertoire.draw(p,s);
    if(impact<0)return;
    const {line,star,ring,gem}=p;
    const x=e.ok?s.x:s.ax,y=e.ok?s.y:s.ay-42;
    const col=[rose,sun,'#ff743a',white,'#d98eff',sun][i];
    p.fade(clamp((.84-impact)*3),()=>{
      const f=clamp(impact/.68);
      if(impact<.23){
        const r=round(14+impact*155);
        ring(x,y,r,r,white);star(x,y,22-90*impact,white);
      }
      for(let j=0;j<(lite?6:23);j++){
        const a=j*2.4,r=(21+j*4)*ease(f*1.47),m=x+r*cos(a),n=y+sin(a)*r*.75+f*f*53;
        if(n<39||n>279)continue;
        if(i===0||i===3){
          p.poly(j%2?col:white,m-5,n,m+4,n-4,m+6,n+6);
          if(i===0&&j%4===0)line(m,n,m-5,n+18,red);
        }else if(i===1&&j%6===0){
          ring(m,n,6,6,sun);ring(m,n,3,3,ink);
          for(let k=0;k<6;k++)gem(m+cos(k*1.047+t)*6,n+sin(k*1.047+t)*6,2,sun);
        }else if(i===2&&j%3===0)p.poly(ink,m-5,n,m+2,n-5,m+7,n+5,m,n+7);
        else if(i===4&&j%6===0)p.book(m,n,6);
        else if(i===5&&j%3===0)gem(m,n,4,col);
        else line(m,n,m+cos(a)*10,n+sin(a)*10,j%2?col:white,2);
      }
      p.text(e.ok?(e.damage?'−'+e.damage:'PHONG ẤN'):e.guarded?'KHIÊN':'−1 ♥',x,max(72,y-28-31*impact),e.ok?sun:red,19);
    });
  }
  return {move,hero,strike};
})();
