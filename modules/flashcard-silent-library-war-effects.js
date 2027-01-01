const SilentWarEffects=(()=>{
  'use strict';
  const {sin,cos,round,min,max,PI,abs}=Math;
  const gold='#ffd278',ice='#7bfff4',white='#fff3d8',red='#ff4659',ink='#0b091b';
  function air(p,t,i,lite){
    for(let j=0;j<(lite?12:43);j++){
      const x=(j*193+t*(7+j%4))%576,y=(j*71+t*(17+j%9))%269;
      if(i===1)p.line(x,y,x-5,y+13,'#ceeff889');
      else p.box(x,y,1+j%2,2,i>2?ice:j%2?gold:red);
    }
    if(i===2||i===5)for(let j=0;j<4;j++){
      const u=(t*57+193*j)%741,v=20+u*.34;
      p.line(u,v,u-51,v-16,'#fb6c4879',3);p.star(u,v,3,gold);
    }
  }
  function rescue(p,s){
    const {death:f,t,i,x,y,ax,ay,lite}=s;
    const {line,gem,star,oval}=p;
    const q=SilentLiving.ease((f-.16)/.65);
    for(let j=0;j<(lite?9:37);j++){
      const a=j*2.4,d=(18+j*4)*sin(f*PI);
      const u=x+cos(a)*d,v=y+sin(a)*d*.63-f*116;
      if(i===0)p.poly('#ff9b9c',u,v,u-6,v-4,u+4,v-7);
      else if(i===1)line(u,v,u+cos(a)*13,v+8,gold,2);
      else if(i===4&&j%4===0)p.book(u,v,8);
      else star(u,v,2,j%2?gold:ice);
    }
    if(i===0){
      const u=x+(ax+26-x)*q,v=y+(ay-22-y)*q-49*sin(q*PI);
      oval(u,v-13,8,9,ink);oval(u,v-12,5,6,white);
      p.poly('#bf4558',u,v-8,u-9,v+11,u+8,v+11);star(u-5,v-17,3,gold);
      if(q>.91)line(ax+7,ay-36,u,v,ink,4);
    }else if(i===1){
      SilentGiants.bell(p,x,y+q*112,27);
      for(let j=0;j<3;j++)p.ring(x,259,q*128+j*13,10+6*j,gold);
    }else if(i===2)SilentGiants.people(p,344-q*161,256,t,11);
    else if(i===3)for(let j=0;j<6;j++)p.gem(x+(j-3)*31,y+111*q,10,white);
    else if(i===4)for(let j=0;j<7;j++)p.book(x-j*28,y+97*q,10);
  }
  function transition(p,s,k){
    const {e,t,i,lite}=s;
    const {line,poly,box,star,gem,ring}=p;
    const x=[405,401,394,396,390,382][i],y=145,phase=e.transition||s.b.phase;
    const f=sin(k*PI),cut=max(0,1-abs(k-.42)*5.5);
    if(i===5&&phase===4){
      SilentDecree.rupture(p,s,k);
      // Three speakers, with one short line per shot. The order is recalled
      // in the epilogue, so the 4.4s combat transition stays skippable.
      const message=k<.32?'OBSERVED   /   Ai chống lệnh ta?':k<.67?'TÔNG ĐÔ   /   Không thể định vị.':'KẺ LƯU TRỮ   /   Họ sẽ tự lựa chọn.';
      box(98,17,380,27,ink);p.text(message,288,36,k<.67?gold:ice,14);
    }
    else if(i===0){
      SilentSieges.hand(p,x,23+72*f,82,f,t,'#b9536d');
      for(let j=0;j<12;j++){
        const u=x-15+sin(j*7)*113*f,v=107+sin(j*2)*61*f+k*k*144;
        poly(j%2?white:'#d58a82',u-7,v,u+6,v-5,u+9,v+9,u,v+11);
      }
      for(let j=-2;j<=2;j++)line(x+j*36,53+93*f,x+j*52,219,white);
    }else if(i===1){
      const bellX=x-42-107*f,bellY=139-72*f+51*sin(2*PI*k);
      line(x-18,y,bellX,bellY-22,ink,11);line(x-17,y,bellX,bellY-22,gold,3);
      SilentGiants.bell(p,bellX,bellY,round(18+f*24));
      for(let j=0;j<4;j++){
        const r=round(46+((k*273+j*43)%183));
        ring(x,y,r,r,gold);ring(x,y,r-4,r-4,white);
      }
    }else if(i===2){
      for(let j=0;j<37;j++){
        const d=j%2?1:-1,u=x+d*(59+sin(j)*f*89),v=67+j*47%110+192*k*k-f*32;
        box(u,v,15,11,ink);box(u,v,14,2,gold);
        if(phase===3)line(u,v,x,y,red);
      }
    }else if(i===3){
      if(phase===3)for(let j=0;j<9;j++){
        const a=j*PI/4.5+k*PI,u=288+cos(a)*236,v=155+sin(a)*112;
        const dx=sin(PI*k)*44,dy=cos(PI*k)*44;
        line(u,v,u+dx,v+dy,ink,14);line(u+3,v,u+dx+3,v+dy,white,6);
        line(u-9*dy/44,v+9*dx/44,u+9*dy/44,v-9*dx/44,gold,4);
      }
      for(let j=0;j<6;j++){
        const a=j*PI/3+t*.6,u=x+cos(a)*145*f,v=y+sin(a)*107*f;
        poly(white,u-14,v-22,u+17,v-19,u+10,v+12,u,v+24,u-11,v+9);
        line(u-10,v-4,u+10,v-4,ink,3);gem(u,v-4,5,red);
      }
    }else if(i===4){
      if(phase===3)for(const d of [-1,1])SilentArchivist.draw(p,null,x+d*f*112,231,{t,impostor:true,cast:f,scale:1.5});
      for(let j=0;j<12;j++){
        const v=51+j*18,u=576-921*((k+j*.04)%1);
        box(u,v,139,5,white);p.book(u,v,13);
      }
    }else if(phase===2){
      for(let j=0;j<9;j++){
        const v=218+33*(j%3)+k*k*185,u=37+33*(j%3)+sin(j*4)*k*91;
        box(u,v,30,19,ink);line(u,v,u+31,v,gold,2);
      }
      for(let j=0;j<13;j++){
        const u=56+j*41,v=46+((k*391+j*47)%281);
        SilentSieges.pod(p,u,v,f,t+j);
        box(j*37,219+j%4*14+k*k*117,32,16,ink);
      }
    }else{
      for(let j=0;j<(lite?9:25);j++){
        const a=j*2.4+t,r=(397+j*7)*(1-k);
        p.book(x+cos(a)*r,y+sin(a)*r*.64,round(7+15*f));
      }
      if(cut) p.oval(x,y,206*cut,120*cut,ink);
    }
    if(cut&&!(i===5&&phase===4)){
      const col=[red,gold,red,ice,white,gold][i];
      for(let j=-5;j<=5;j++){
        const u=x+j*23*cut;
        line(x,y,u,y-j*17*cut,col,2);star(u,y-j*17*cut,4,white);
      }
    }
    p.fade(min(1,f*3),()=>{
      box(106,272,364,34,'#0a091df2');line(109,272,467,272,gold);
      p.text(e.scene.toUpperCase(),288,295,white,16);
    });
  }
  return {air,transition,rescue};
})();
