/* Every attack converges at event.contact. The reversed clock is purely visual. */
const SilentDivineLaw=(()=>{
  'use strict';
  const {sin,cos,PI,abs,min,max}=Math;
  const gold='#ffcf78',red='#ff4162',ice='#8ac9ff',ink='#1a0b25',white='#fff5d2';
  const names=[[],['Trọng lực hoàng gia','Lưỡi kiếm tiên tri','Thiên Mệnh Chỉ'],
    ['Máy chém thời gian','1.728 Khả Thể','Hồi quy','Kính tử thần'],['Xiềng ngôn từ','Cán cân máu','Quyền Uy Tuyệt Đối'],
    ['Thiên thể rơi','Thần nhãn','Bàn tay xóa sổ','Sụp Đổ Khởi Nguyên'],['Đoạn mệnh','Tàn kiếm','Thế cuối','Hoàn kích']];
  function mirrors(p,s){
    const {impact,e,t,b,lite}=s,n=impact<0?e.prior.mirrors:b.mirrors;
    for(let j=0;j<3;j++){
      const x=97+j*82,y=131+sin(t*2+j)*17;
      if(j<n){
        if(j===n-1)SilentFinalSkills.burst(p,x,y,impact*2,ice,20);
        continue;
      }
      p.poly('#28224ecc',x,y-56,x+26,y-34,x+21,y+31,x,y+51,x-25,y+24,x-22,y-32);
      p.line(x-22,y-32,x,y-56,ice);p.line(x,y-56,x+26,y-34,white);
      p.line(x+26,y-34,x+21,y+31,ice);p.line(x-25,y+24,x,y+51,ice);
      if(!lite)p.fade(.67,()=>SilentFinalHero.shade(p,null,x,y+23,{t,scale:.54,kneel:1,impostor:true}));
      p.line(x-23,y+8,x+21,y-22,ice);
    }
  }
  function warn(p,s,charge){
    const {home,t,phase,b}=s;
    const y=159+4*sin(t*5);
    p.ring(home,y,18,18,red);SilentObserved.eye(p,home,y,12,t);
    if(charge>.45)p.text(names[phase][b.turns%names[phase].length],home,y-25,white,13);
  }
  function attack(p,s){
    const {phase:f,t,e,home:x,dt,impact,lite}=s;
    if(impact>.85)return;
    const z=SilentPalace.ease(dt/e.contact),g=SilentPalace.sat(impact/.7),y=238,m=e.move;
    p.fade(1-g,()=>{
      if(f===1&&m===2){
        const u=s.x-77,v=150,h=u+(x-u)*z,k=v+(284-v)*z;
        p.line(u,v,h,k,'#ff932788',13);p.line(u,v,h,k,gold,5);p.line(u,v,h,k,white,2);
        p.star(h,k,12,white);p.ring(x,288,94*g,16*g,gold);
      }else if(f===1){
        for(let j=-3;j<=3;j++){
          const u=x+j*25+(m===1?152*(1-z):0),v=y-225+174*z+abs(j)*10;
          if(m===2)SilentObserved.eye(p,u,v,11,t);
          else SilentObserved.sword(p,u,v,m===1?2.25:1.57,65,gold,4);
          p.line(u,v-70,u,v,gold);
        }
        p.ring(x,280,73,9,red);
      }else if(f===2){
        const h=m===2?-dt:dt;
        SilentObserved.dial(p,x,y,80,h*4,ice);
        p.line(x,y,x+cos(h*9)*75,y+sin(h*9)*75,white,3);
        for(let j=0;j<6;j++){
          const a=j*1.047+h*3,r=(1-z)*157+34,u=x+cos(a)*r,v=y+sin(a)*r;
          if(m===1){
            const f=j?0:z;
            p.line(s.x,86,u,v,ice);
            SilentFinalHero.shade(p,null,u+(x-u)*f,v+(y-v)*f,{t,scale:.58+f*.48,impostor:true,swing:a+PI});
          }
          else SilentObserved.sword(p,u,v,a+PI,52,ice,5);
        }
      }else if(f===3){
        if(m===2){
          SilentObserved.eye(p,x,73,28,t);
          p.poly('#ff3b665c',x-8,89,x+8,89,x+55,89+197*z,x-55,89+197*z);
          p.line(x,89,x,89+197*z,red,5);
        }
        for(const d of [-1,1])for(let j=0;j<=m;j++){
          SilentFallen.chain(p,320+d*320,65+j*110,x+d*114*(1-z),y+(j-1)*27,23,t,red,25);
        }
        p.ring(x,y,100-59*z,100-59*z,gold);
      }else if(f===4&&m===3){
        const u=289-174*z,v=131+92*z;
        SilentClashEffects.vortex(p,u,v,107-z*57,t,lite);
        p.ring(u,284,211*g,32*g,white);
      }else if(f===4){
        for(let j=0;j<5;j++){
          const u=71+j*123,v=16+sin(j)*10,h=x+(u-x)*(1-z);
          if(m===1||m===2){
            p.line(u,v,h,v+(y-v)*z,red,6);p.line(u,v,h,v+(y-v)*z,white,2);
          }else{
            p.line(u,v,h,v+(y-v)*z,gold,2);
            p.oval(h,v+(y-v)*z,23,23,ink);p.ring(h,v+(y-v)*z,24,24,red);
          }
        }
      }else{
        for(let j=0;j<=m;j++){
          const a=j*1.2+z*2.4;
          p.line(x+cos(a)*119,y+sin(a)*119,x-cos(a)*90,y-sin(a)*90,ink,5);
          p.line(x+cos(a)*109,y+sin(a)*109,x-cos(a)*80,y-sin(a)*80,red,2);
        }
      }
      if(dt<.78)p.text(names[f][m],320,80,white,17);
    });
    SilentFinalSkills.burst(p,x,y,g,red,lite?14:42);
  }
  return {attack,warn,mirrors,names};
})();
