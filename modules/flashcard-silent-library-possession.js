/* The same hands reach the hood in both branches. Who holds the strings changes at the beat. */
const SilentPossession=(()=>{
  'use strict';
  const {sin,cos,PI,round,min,abs}=Math;
  const {loop,clamp,ease,ramp}=SilentSpellcraftIII;
  const {chain}=SilentFallen;
  const {ink,blood,coal,gold,bone,ice,white,burst,eye}=SilentSpellcraftIV;
  function claw(p,x,y,d,r,col){
    const {line,poly}=p;
    poly(ink,x-13*d,y-23,x+8*d,y-12,x+10*d,y,x,y+5,x-8*d,y);
    line(x-10*d,y-19,x+5*d,y-8,col,2);
    for(let j=0;j<4;j++){
      const u=x+d*(j*5-9),v=y+13-j*2;
      const X=u+d*(r*9-3),Y=v+4;
      line(u,y-4,X,v,ink,5);line(u,y-3,X,v,col,2);
      poly(bone,X-2,v-2,X+2,v,X-d*(7-r*4),Y+3);
    }
  }
  function shadow(p,x,y,t,m,reach,lite){
    const {line,poly}=p;
    const col=m?ice:blood;
    if(!lite)p.glow(x,y,46,col,.41);
    for(const d of [-1,1]){
      const u=x+d*(49-36*reach),v=y+22+reach*33+sin(t*3+d)*4;
      poly(ink,x,y-15,x+d*24,y-8,x+d*32,y-34,x+d*35,y-8,x+d*15,y+15,x,y+27);
      line(x+d*32,y-30,x+d*16,y-1,col,2);
      poly(ink,x+d*8,y+8,x+d*47,y-4,u+d*10,v,u-d*8,v,x+d*35,y+12,x,y+22);
      line(x+d*20,y+4,x+d*41,y+2,coal,4);line(x+d*41,y+2,u,v,col);
      if(m)chain(p,u,v,x+d*12,166,10,t,gold,7);
      else for(let j=0;j<3;j++)line(u+d*j*4,v+9,78+d*(11+j*5),167+j*12,j===1?blood:'#d04b62a8');
      claw(p,u,v,d,reach,col);
      if(!m&&!lite)claw(p,x+d*58,y+54+sin(t*4+d)*6,d,.5,col);
      if(m)for(let j=0;j<6;j++){
        const X=x+d*(58-j*4),Y=y-23+j*8+sin(t*4+j)*3;
        poly('#23545e',x,y+16,X,Y,X-d*13,Y+16,x,y+27);
        line(x+d*17,y+14,X,Y,j%2?gold:ice);
      }
    }
    eye(p,x,y,20,.87+sin(t*4)*.1,col);
    for(let j=-2;j<=2;j++)p.gem(x+j*7,y-17-abs(j)*2,3,j?col:white);
    if(m)loop(p,x,y-22,30,7,-.12,t,gold);
  }
  function draw(p,c,s){
    const {event:e,t,b,dt,impact,hit,shock,lite,still,shift,kill}=s;
    const state=!still&&e&&impact<0?e.oldControl??b.control:b.control;
    const rot=!still&&e&&impact<0?e.oldRot??b.rot:b.rot;
    const change=!still&&!kill&&e&&(e.master||e.frenzy);
    const q=change?dt*(shift?2.05:1):3;
    const reach=ease(ramp(q,.18,.59))*(1-ease(ramp(q,.65,1.15)));
    const master=state>0||change&&e.master,lost=state<0;
    const col=master?ice:blood;
    const tremor=lost&&!lite&&t%1.29<.15?round(sin(t*100)*2):0;
    const X=78+tremor,Y=208-round(master?6+sin(t*4)*3:0);
    const {line,gem,star,poly}=p;
    if(!state&&rot>=50){
      const x=48+sin(t*2)*5,y=152-8*sin(t*3);
      poly(ink,78,206,x-13,y-22,x,y-6,x+8,y-18,x+13,y+5);
      eye(p,x,y,9,.65,blood);
      for(let j=-3;j<=3;j++)line(x+j*2,y+7-abs(j),x+j*2,y+10-abs(j),bone);
    }
    if(rot>=75&&!state){
      for(let j=-3;j<=3;j++){
        const a=j*.39+.08*sin(t*2),x=78+sin(a)*42,y=157-cos(a)*46;
        line(x,y,x+cos(a)*10,y+sin(a)*10,j%2?blood:gold,2);
      }
    }
    if(state||q<1.85){
      p.fade(ramp(q,0,.27),()=>shadow(p,X,96+sin(t*3)*4+reach*12,t,master,reach,lite));
      if(master){
        loop(p,X,155,62,46,-.67,t*1.7,ice);
        loop(p,X,154,62,46,.67,-t*1.7,gold);
      }
    }
    if(!still&&e?.oldControl&&!b.control&&impact>=0&&impact<.57){
      burst(p,78,146,impact/.57,67,e.oldControl>0?ice:blood,lite);
      for(const d of [-1,1])line(78+d*41,102,78+d*(28+impact*44),156-impact*84,bone);
    }
    if(b.stance&&!state){
      const open=b.stance>0;
      for(let j=0;j<9;j++){
        const f=(t*1.2+j/9)%1,r=12+f*33;
        gem(78+cos(j*2.4)*r,open?202-f*64:138+f*64,2,open?blood:ice);
      }
    }
    SilentFallen.draw(p,c,X,Y,{t,lite,battle:true,reaction:s.reaction,rot,control:state,form:b.form,attack:hit?clamp(1-abs(impact+.11)*4):0,
      divine:b.form===6&&!lost,down:b.lost,hurt:!hit||e?.backlash?shock:0,pairs:lost?1:master&&b.form<6?1:undefined});
    if(b.asking&&b.typed>0&&!still){
      const u=X+23,v=Y-(b.form>=3?50:32),n=min(8,b.typed);
      for(let j=0;j<n;j++){
        const a=t*2+j*PI/4;
        star(u+cos(a)*12,v+sin(a)*9,2,master?ice:lost?blood:gold);
      }
    }
    if(b.lock||e?.oldLock&&impact<0){
      chain(p,52,174,105,155,13,t,gold,7);
      gem(78,173,7,ink);gem(78,173,5,gold);
      if(b.chain===1)line(76,168,79,176,ink,2);
    }
    if(reach>.55)for(const d of [-1,1])claw(p,78+d*11,154,d,reach,col);
    if(s.kill&&e?.ultimate&&dt>.36&&dt<1.38&&!still){
      // The shadow mirrors the mage's reach and joins the fifth soul.
      p.fade(sin(PI*ramp(dt,.36,1.38)),()=>{
        poly(ink,96,203,116,142,103,110,124,128,140,109,136,151,159,182);
        eye(p,126,144,12,.9,gold);
        line(130,158,163,117,ink,9);line(130,156,163,116,blood,3);
        claw(p,162,116,1,.7,gold);
      });
    }
    if(q<1.85){
      burst(p,78,157,ramp(q,.62,1.43),79,col,lite);
      if(q>.6&&q<.92)star(78,162,round(22*sin(PI*ramp(q,.6,.92))),white);
      p.fade(ramp(q,.54,.73)*(1-ramp(q,1.45,1.85)),()=>{
        p.box(22,41,112,20,ink);p.text(master?'LÀM CHỦ':'ĐOẠT XÁC',78,56,col,13);
      });
    }
  }
  return {draw,shadow};
})();
