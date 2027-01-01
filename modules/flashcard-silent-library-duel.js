/* The attack, actor poses and camera all sample one contact clock.
   There is no gameplay delay: the complete move fits inside the existing miss window. */
const SilentInfernalDuel=(()=>{
  'use strict';
  const {sin,cos,PI,min,abs,round,floor}=Math;
  const {blade,stream,clamp,ease,ramp}=SilentSpellcraftIII;
  const {ink,blood,coal,fire,gold,bone,ice,lilac,white,palette,burst,arc,skull}=SilentSpellcraftIV;
  const smooth=(x,a,b)=>ease(ramp(x,a,b));
  const names=[
    ['LIỆP SÁT','ĐỊA NGỤC TIỀM HÀNH','TAM ĐẦU PHỆ HỒN'],
    ['VẠN KỴ VONG HỒN','LỜI THỀ HÀNH QUYẾT','VỊ VUA BỊ LÃNG QUÊN'],
    ['LỤC PHƯƠNG NGỤC','XIỀNG XÍCH KHÔNG GIAN','ĐÀI HÀNH QUYẾT'],
    ['VŨ ĐIỆU ĐỎ THẪM','HUYẾT KÍNH','HUYẾT NGUYỆT THỰC'],
    ['PHÁ TOÁI ĐẠI LỤC','NGHỊCH TRỌNG LỰC','THÁI DƯƠNG TRỤY LẠC']
  ];
  function pose(s){
    const {event:e,i,phase,impact:h,dt,hit,still,t}=s;
    const m=e?.move??0;
    const active=!!e&&!hit&&!still&&dt>=0&&h<.89;
    const z=active?clamp(dt/e.contact):0,recovery=smooth(h,.09,.79),q=z*(1-recovery);
    const a={active,m,z,q,dx:0,dy:0,alpha:1,hx:0,hy:0,lean:0,guard:0,veil:0,zoom:0};
    if(!active)return a;
    const hop=sin(PI*ramp(h,.01,.55)),push=smooth(h,0,.14)*(1-recovery);
    const strength=e.guarded?.24:1;
    a.land=(i===0||i===4||i===2)?sin(PI*ramp(h,.42,.79)):0;
    a.hx=-18*push;a.lean=-5*push;
    if(i===0){
      const lead=smooth(z,.23,.96)*(1-smooth(h,.12,.79));
      a.dx=-177*lead;
      a.dy=m===1?72*smooth(z,.07,.26)*(1-smooth(z,.69,.97))-39*hop:
        8*sin(PI*ramp(z,0,.36))-39*sin(PI*lead);
      a.hy=-(m===1?52:19)*hop;
      a.zoom=.075*lead;
    }else if(i===1){
      if(m===1){a.dx=-132*smooth(z,.05,.81)*(1-recovery);a.dy=-abs(sin(z*PI*3))*5*(1-recovery)}
      a.guard=smooth(z,.42,.88)*(1-recovery);a.hx=-25*push;
      a.zoom=.054*q;
    }else if(i===2){
      const lift=smooth(z,.21,.72)*(1-smooth(h,.01,.22));
      a.hy=-lift*58;a.hx=lift*(m===1?71+sin(z*18)*53:15+sin(t*25)*3)-push*14;
      a.lean=lift*5*sin(t*15);
    }else if(i===3){
      if(m===0){
        const beat=z*3.04,k=min(2,floor(beat));
        const f=sin(PI*clamp(beat-k));
        a.alpha=1-.91*f*(1-recovery);
        a.dx=[-91,-143,-108][k]*f*(1-recovery);a.dy=-25*f*(1-recovery);
      }else a.dy=-24*sin(PI*.5*z)*(1-recovery);
      a.hx+=16*sin(PI*z);a.lean+=9*sin(PI*2*z);
    }else if(i===4){
      if(m===1)a.hy=-71*smooth(z,.08,.55)*(1-smooth(z,.74,1));
      else a.hy=-55*hop;
      a.hx+=29*hop;a.lean+=9*hop;a.zoom=.043*q;
    }else{
      if(phase===2&&m===0)a.veil=smooth(z,.52,.96)*(1-recovery);
      if(phase===3){a.hx=67*q*q;a.lean=11*q;a.zoom=.068*q}
    }
    a.hx*=strength;a.hy*=strength;a.lean*=strength;
    if(s.lite){a.zoom=0;a.hx*=.55;a.hy*=.56}
    return a;
  }
  function floorFX(p,c,s,a){
    const {i,t,phase,event:e,impact:h,hit,lite}=s,{active,m,z,q}=a;
    if(i===4&&phase===3){
      // The bridge has broken up. Leave a small safe ledge at each combat anchor.
      p.box(0,196,448,27,'#751331');
      for(let j=0;j<16;j++){
        const u=j*30,v=211+sin(t*3+j)*4;
        p.poly(j%2?fire:blood,u-18,221,u,v-14,u+29,222);
      }
      for(let j=0;j<6;j++){
        const X=[69,159,215,286,359,417][j],Y=j?192+sin(t*2+j)*7:204,W=j?29:59;
        p.poly(ink,X-W,Y,X+W,Y-2,X+7,Y+20,X-W*.6,Y+10);
        p.line(X-W,Y,X+W,Y-2,gold,2);
        p.line(X-8,Y,X+2,Y+12,fire,2);
      }
    }
    if(!active)return;
    if(i===2&&m===1&&!lite){
      // Move opaque background tiles in place, before drawing either combatant.
      const stride=c.width;
      for(let j=0;j<6;j++){
        const off=round(27*q*sin(t*13+j));
        for(let y=30+j*29;y<59+j*29;y++){
          const n=y*stride+34;
          c.data.copyWithin(n,n+off,n+off+380);
        }
        p.line(35,30+j*29,414,30+j*29,'#e5895360');
      }
    }
    if(i===5)SilentFallOfKings.back(p,c,s,a);
    if((i===0&&m===1)||(i===4&&m===0)){
      const end=i===0?305-227*z:78;
      for(let j=0;j<17;j++){
        const x=end+13*j;
        if(x>437)break;
        p.line(x,203+sin(j*4)*5,x+14,203+sin((j+1)*4)*5,ink,5);
        p.line(x,203+sin(j*4)*5,x+14,203+sin((j+1)*4)*5,fire,2);
        if(i===4&&h>=0){
          const H=69*(1-ramp(h,.04,.82))*sin(PI*ramp(h,j*.011,j*.011+.38));
          p.poly(coal,x-15,210,x+6,202-H,x+16,209);
          p.line(x-10,207,x+6,202-H,gold,2);
        }
      }
    }
    if(i===0&&m!==1&&z>.3&&!lite){
      for(let j=1;j<=3;j++){
        const x=305+a.dx+j*29,y=164+a.dy+j*3;
        p.fade(.52-j*.11,()=>{
          p.poly(blood,x-29,y,x+39,y-18,x+66,y-34,x+36,y+9,x-13,y+14);
          skull(p,x-18,y,-1,fire,5);
        });
      }
    }
  }
  function hero(p,c,s,a,cache){
    const X=round(a.hx),Y=round(a.hy);
    if(a.veil>0)cache.data.set(c.data);
    c.save();c.translate(X,Y);
    SilentPossession.draw(p,c,a.active?{...s,reaction:a}:s);
    c.restore();
    if(a.veil>0){
      for(let j=0;j<64;j++){
        if((j*31%64)/64>a.veil)continue;
        const x=38+j%8*10,y=133+floor(j/8)*10;
        for(let k=0;k<10;k++){
          const n=(y+k)*448+x;c.data.set(cache.data.subarray(n,n+10),n);
        }
        if(j%3===0)p.text('AΩΣΔ'[j%4],x+13*sin(j)*a.veil,y-48*a.veil,lilac,10);
      }
    }
  }
  function finish(p,c,s,a,cache){
    if(!a.active)return;
    const {i,phase,dt,impact:h,lite,event:e}=s;
    const X=78+a.hx,Y=168+a.hy;
    if(h>=0&&h<.46){
      burst(p,X,Y,h/.46,64,e.guarded?ice:palette[i],lite);
      if(e.guarded)arc(p,X,Y,37,0,6,ice);
    }
    if(a.zoom>.002){
      cache.data.set(c.data);
      // Opaque, integer nearest-neighbour sampling. Avoid general RGBA blending on 113k pixels.
      const scale=1/(1+a.zoom),map=cache.cameraX||(cache.cameraX=new Uint16Array(448));
      for(let u=0;u<448;u++)map[u]=round(149+(u-149)*scale);
      for(let v=0;v<252;v++){
        const src=round(143+(v-143)*scale)*448,dst=v*448;
        for(let u=0;u<448;u++)c.data[dst+u]=cache.data[src+map[u]];
      }
    }
    const name=i===5?SilentFallOfKings.name(phase,a.m):names[i][a.m];
    const w=round(name.length*3.75+13);
    p.fade(ramp(dt,0,.09)*(1-ramp(h,.04,.36)),()=>{
      p.box(224-w,32,2*w,19,'#10091deb');
      p.line(224-w+6,51,224+w-6,51,palette[i]);
      p.text(name,224,46,white,12);
    });
  }
  function response(p,s){
    const {i,event:e,dt,impact:h,t,hit,lite}=s;
    if(!hit||!e||e.ultimate||s.still||h>.39||(!e.reflect&&!e.break&&!(i===3&&e.oldSeal===1&&!e.hint)))return;
    const f=clamp(dt/e.contact),v=1-ramp(h,.04,.39);
    p.fade(v,()=>{
      if(e.oldControl<0){
        for(const d of [-1,1])for(let k=0;k<4;k++){
          const x=127+k*5;
          p.line(78,116,x,166+d*(26-17*f),blood,3);p.line(x,166+d*12,x+9,166+d*5,bone,2);
        }
      }
      if(e.oldControl>0)stream(p,78,98,s.x,s.y,-38,f,gold,5);
      if(i===0)for(const d of [-1,1]){
        const y=166+d*(35-20*f);
        p.line(107,y,162,y-7*d,ice,3);
        for(let j=0;j<5;j++)p.poly(bone,112+j*10,y,120+j*10,y,118+j*10,y-12*d);
      }
      if(i===1){
        for(let j=0;j<3;j++)SilentCalamities.knight(p,135+j*35,181-j*11,t);
        blade(p,181,80,-1.2,115,8,ice);
      }
      if(i===2)for(let j=0;j<6;j++){
        const a=j*PI/3-t*3;
        SilentFallen.chain(p,309+cos(a)*71,123+sin(a)*68,309-cos(a)*43,123-sin(a)*42,14,t,gold,8);
      }
      if(i===3){
        const X=142+(e.oldSeal||0)*47;
        if(f<.8)p.fade(.69,()=>SilentInfernalArts.mirror(p,X,117,e.oldSeal||0,t));
        for(let j=0;j<12;j++){
          const u=X+cos(j*2.4)*57*f,y=118+sin(j*2.4)*50*f;
          p.poly(j%2?bone:blood,u-6,y+8,u,y-9,u+4,y+6);
        }
        arc(p,197,106,63,-.5+f,6,bone);burst(p,196,107,f,72,blood,lite);
      }
      if(i===4)for(let j=0;j<6;j++)stream(p,154+j*37,44,294,123,-9,f,ink,8);
    });
  }
  return {pose,floorFX,hero,finish,response};
})();
