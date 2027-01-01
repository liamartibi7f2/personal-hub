/* Film cues have stable identities. Pausing and seeking sample the same timeline. */
const SilentFinalStory=(()=>{
  'use strict';
  const {sin,cos,PI,abs,min,max,round}=Math;
  const ink='#0b0a1c',gold='#ffcd75',white='#fff5db',red='#ed4b57',jade='#80ffe0';
  const opening=[
    [0,'Asterion','Ba ngày sau trận chiến với Tông Đô.','wind'],
    [5500,'Mai','Thầy ơi… mang theo bông hoa này nhé.'],
    [10500,'Mai','Thầy sẽ về chứ?'],
    [13900,'Kẻ Lưu Trữ','Thầy còn phải dạy em viết tiếp mà.','paper'],
    [18000,'Thánh Điện Asterion','Dưới chân Tế Đàn, sáu kỷ vật lần lượt sáng lên.','water'],
    [24900,'Kẻ Lưu Trữ','Khi Tông Đô chết, ta nghe hàng vạn người cùng ngừng cầu nguyện.'],
    [31800,'Oseron','Mười một con mắt còn lại vẫn ép họ gọi tên hắn.'],
    [37200,'Oseron','Mỗi lời cầu xin lại nuôi thêm một tương lai cho Observed.','metal'],
    [42000,'Oseron · Thần Ranh Giới','Khế ước cấm thần linh bước vào vương điện của nhau.','charge'],
    [48600,'Kẻ Lưu Trữ','Nhưng trong ta vẫn còn một nửa là người.'],
    [53500,'Oseron','Ừ. Nửa ấy có thể bước qua. Nửa kia, ngươi phải tự kéo theo.'],
    [60100,'Oseron','Từ khi ngươi giấu đi thần lực, hắn chỉ còn thấy những gì có thể xảy ra.','flap'],
    [67400,'Oseron','Hãy mang đến cho hắn một điều chưa từng được viết.','depth'],
    [75000,'Cánh cửa thứ nhất','Một con mọt. Một trang sách. Từ đầu tiên.','paper'],
    [79800,'Pháo đài','Vầng trăng nhường chỗ cho bình minh.','wind'],
    [84600,'Vực Thẳm Ký Ức','Biển sao của Aeternum vẫn còn đây.','water'],
    [89400,'Đọa Giới','Những mắt xích đã đứt. Tiếng Malareth vẫn cười.','metal'],
    [94200,'Nhân Giới','Một bông hoa, một lời hứa.','flap'],
    [99000,'Kẻ Lưu Trữ','Những người cầm kiếm ấy… đều là ta?','swish'],
    [105000,'Vương Điện · Observed','Ngươi đến muộn hơn lần trước mười bảy giây.','stone'],
    [109000,'Observed','Ta đã thử 1.728 tương lai. Ta chết 1.046 lần. Bị tước quyền 391 lần.'],
    [113700,'Observed','290 lần ta giết được ngươi. Chư thần vẫn phế truất ta.','shard'],
    [117900,'Kẻ Lưu Trữ','Còn một lần?']
  ];
  const closing=[
    [0,'Kẻ Lưu Trữ','Vô Tự Thiên Thư.','paper'],[3000,'Ký ức','Năm chương sách trở về.','wind'],
    [6000,'Vương Điện','Những tương lai bị giam cầm vỡ tung.','shard'],[10100,'Trang cuối','Nét mực thuộc về người vừa viết nó.'],
    [14400,'','', 'metal'],[16000,'Observed','Thì ra… đây là cảm giác không biết ngày mai.']
  ];
  function rows(id){return id===0?opening:id===1?SilentEpilogue.rows:closing}
  function cue(id,ms){
    const list=rows(id);let i=0;
    while(i+1<list.length&&ms>=list[i+1][0])i++;
    return list[i];
  }
  function mai(p,x,y,t){
    const {poly,line,oval}=p;
    line(x-4,y-19,x-4,y,ink,4);line(x+4,y-19,x+5,y,ink,4);
    poly('#943453',x-8,y-35,x+8,y-36,x+16,y-5,x-13,y-5);
    line(x-7,y-31,x+8,y-26,white,3);
    oval(x-1,y-44,12,13,'#682f34');oval(x+4,y-43,8,9,'#f4bd8a');
    poly('#713044',x-9,y-41,x-6,y-56,x+8,y-56,x+14,y-44,x+5,y-49);
    p.box(x+8,y-44,2,3,ink);p.gem(x-10,y-49,3,gold);
    line(x+5,y-27,x+19,y-33+sin(t*2),white,4);
  }
  function flower(p,x,y,t){
    p.line(x-4,y+21,x,y,'#428652',2);
    for(let j=0;j<6;j++)p.oval(x+cos(j*1.047+t*.2)*5,y+sin(j*1.047+t*.2)*5,4,3,white);
    p.gem(x,y,3,gold);
  }
  function memory(p,x,y,i,t,r=38){
    p.oval(x,y,r,r,ink);p.ring(x,y,r,r,gold);
    if(i===0){
      p.book(x,y+12,21);
      for(let j=0;j<6;j++)p.oval(x+sin(j*.71+t)*8,y+5-j*4,8,6,j%2?'#a567d7':'#b8a1ec');
      p.star(x+sin(3.55+t)*8+3,y-16,2,white);
    }else if(i===1){
      p.oval(x+5,y-7,18,18,white);
      for(let j=-2;j<3;j++){
        const u=x+j*9,v=y+abs(j)*6;
        p.box(u-4,v,8,17,'#77345b');p.poly(red,u-6,v,u,v-13,u+5,v);
      }
    }else if(i===2){
      for(let j=0;j<6;j++)p.ring(x,y,12+j*3,abs(sin(t+j))*14+2,j%2?jade:'#709aff');
      p.star(x,y,9,gold);
    }else if(i===3){
      SilentFallen.chain(p,x-25,y-16,x+25,y+16,7,t,red);
      p.gem(x,y,12,red);
    }else if(i===4)flower(p,x,y-7,t);
    else SilentFinalHero.shade(p,null,x,y+22,{t,scale:.62,kneel:.6,impostor:true});
  }
  function open(ctx,t,lite){
    const {p,c,backdrop,mirror}=ctx,{ease,sat}=SilentPalace;
    if(t<18){
      backdrop(3,t,lite);
      p.box(0,0,640,360,'#210c2c56');
      for(let i=0;i<8;i++){
        const x=(i*122+9*t)%790-75;
        p.fade(.69,()=>SilentArchivist.draw(p,c,x,254,{t,step:sin(t*7+i),scale:.38,down:i===3}));
      }
      p.box(0,264,640,96,ink);
      for(let i=0;i<90;i++)p.line(i*8,267,i*8+sin(i)*5,266-i%12,'#9a6450');
      const n=ease((t-1)/5),v=ease((t-11)/3);
      mai(p,91+n*157,275,t);
      SilentFinalHero.shade(p,c,369,279,{rank:1,t,scale:1.86,left:true,kneel:n,reading:true});
      flower(p,111+n*157+v*39,223-v*16,t);
      p.glow(264,216,52,gold,.48);
      if(t<5)p.text('A S T E R I O N',320,85,white,22);
    }else if(t<75){
      backdrop(0,t,lite);
      const n=ease((t-18)/19),x=54+158*n,show=ease((t-40)/4),g=ease((t-61)/11);
      if(g>0)SilentOseron.gate(p,328,164,9+111*g,t);
      if(show)p.fade(show,()=>SilentOseron.draw(p,c,457,278-50*(1-show),t,1.07,g));
      for(let i=0;i<6;i++){
        const a=i*1.047+t*.18,r=1-g*.76;
        const u=320+cos(a)*244*r,v=191+sin(a)*76*r;
        p.gem(u,v,9,i%2?jade:gold);p.glow(u,v,21,white,.45);
      }
      const leap=ease((t-72)/3);
      SilentFinalHero.draw(p,c,x+leap*109,284-118*leap,{rank:1,t,scale:1.22-leap,step:n<1?sin(t*6):0,pen:true,dash:leap,angle:leap*.72});
      for(let j=0;j<4;j++)p.ring(x-j*9,285,5+(t*17+j*12)%48,3,jade);
      mirror(t,0);
    }else if(t<105){
      const a=t-75,i=min(5,Math.floor(a/4.8)),z=(a-4.8*i)/4.8;
      c.sky(360,[[0,ink],[.55,['#553071','#52294f','#1e5872','#7c1834','#aa4c48','#341832'][i]],[1,ink]]);
      for(let j=0;j<(lite?49:156);j++){
        const h=j*2.4+a*.35,r=9+((a*.61+j*.157)%1)**3*427;
        p.line(346+cos(h)*r,181+sin(h)*r*.61,346+cos(h)*r*1.23,181+sin(h)*r*.74,j%4?'#ab96e4':white);
      }
      for(let j=0;j<8;j++)p.ring(346,181,9+((a*.5+j*.125)%1)**2*357,5+((a*.5+j*.125)%1)**2*208,'#d0bafe66');
      const u=337+168*sin(z*PI),v=161+cos(a)*54;
      memory(p,u,v,i,t,53);
      if(i===5)for(let j=0;j<7;j++)p.fade(.45,()=>SilentFinalHero.shade(p,c,84+j*83,153+sin(t+j)*66,{t,scale:.74,kneel:1}));
      const x=215+sin(a*1.44)*71,y=184+sin(a*2)*56;
      SilentFinalHero.draw(p,c,x,y,{rank:1,t,flight:1,roll:z,angle:1.13+.31*cos(a*2)+ease((z-.61)*3)*6.283,scale:1.52+sin(a)*.34,dash:.92,cast:.63,pen:true});
    }else{
      backdrop(1,t,lite);
      const a=t-105;
      SilentObserved.draw(p,c,449,282,{t,phase:1,cast:ease((a-4)/3)});
      for(let i=0;i<17;i++)SilentObserved.sword(p,i*18,231+sin(i)*19,1.2+cos(i)*.28,43,gold,2);
      const v=ease(a/.85);
      SilentFinalHero.draw(p,c,89+69*v,285*v,{t,rank:1,scale:1.36,kneel:1-ease((a-3)/3),pen:true});
      SilentFinalSkills.burst(p,156,274,(a-.85)/.78,gold,39);
      mirror(t);
      if(a>4){
        p.box(20,61,254,70,'#100a20dd');p.text('1.728  TƯƠNG LAI',147,90,gold,19);
        p.text(a<9?'1.046 lần chết   ·   391 lần bị phế':'290 lần giết ta   ·   0 chiến thắng',147,115,white,13);
      }
    }
    const k=max(0,...[18,75,105].map(s=>1-abs(t-s)*1.9));
    if(k>0)p.fade(k,()=>p.box(0,0,640,360,t<70?ink:white));
  }
  function paint(ctx,id,t,lite){
    if(id===0)open(ctx,t,lite);
    else if(id===1)SilentEpilogue.draw(ctx,t,lite);
    else SilentLastPage.draw(ctx,t,'',lite);
    ctx.p.box(0,0,640,16,ink);ctx.p.box(0,344,640,16,ink);
  }
  return {paint,cue,mai,memory,flower,length:id=>[120000,70000,18000][id]};
})();
