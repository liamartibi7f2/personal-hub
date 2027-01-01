const SilentEpilogue=(()=>{
  'use strict';
  const {sin,cos,PI}=Math;
  const ink='#110e22',gold='#ffd178',white='#fff6d9',wood='#713b36',leaf='#6d9145';
  const rows=[
    [0,'Oseron','Trong tương lai cuối cùng, hắn từ bỏ ngai vàng. Sống hết đời như một con người.','wind'],
    [6100,'Kẻ Lưu Trữ','Hắn đã đập vỡ nó trước mặt ta.'],
    [10300,'Oseron','Vương Điện cần một người giữ chìa khóa. Ngươi có muốn ngồi lên đó?','metal'],
    [16400,'Kẻ Lưu Trữ','Thế giới này đã có quá đủ những kẻ muốn cai trị nó rồi.'],
    [22200,'Kẻ Lưu Trữ','Mở cửa đi. Trả những thế giới này về với bầu trời.','shard'],
    [26900,'Malareth','Đi đi, nhóc. Lần này nhớ tìm đúng đường về.','flap'],
    [31600,'Một năm sau · Asterion','Thư viện mở cửa trở lại.','ending'],
    [37100,'Kẻ Lưu Trữ','Tôi mang trả cuốn “Cẩm nang sửa gáy sách”.'],
    [41500,'Thủ thư','Quá hạn một năm, ba tháng và mười bảy ngày.'],
    [45600,'Kẻ Lưu Trữ','Tôi tưởng bà quên rồi.'],
    [48400,'Thủ thư','Tôi là thủ thư.'],
    [51300,'Mai','Thầy ơi, từ này đọc thế nào ạ?','paper'],
    [55100,'Kẻ Lưu Trữ','Để thầy xem… Ơ, ai vừa ăn mất một chữ thế này?'],
    [59400,'Thư Viện Câm Lặng','Mỗi từ được ghi nhớ là một thế giới được lưu giữ.'],
    [64300,'Hết','Và mỗi trang giấy trắng là một tương lai chưa được viết.']
  ];
  function stacks(p,c){
    c.sky(360,[[0,'#7ab2c8'],[.65,'#ffe7a0'],[1,wood]]);
    const {box,line,poly}=p;
    for(let j=0;j<60;j++)p.oval(140+(j*41)%390,46+sin(j)*52,28,12,j%2?leaf:'#a5b85a');
    for(let j=0;j<7;j++)box(174+j*49,0,5,244,wood);
    for(let d of [0,484]){
      box(d,0,156,290,ink);
      for(let j=0;j<6;j++){
        const y=j*47+36;
        for(let i=0;i<17;i++){
          const x=d+7+i*8,h=18+(j+i*7)%16;
          box(x,y-h,7,h,[wood,'#416569','#835271','#8e4a35'][(i+j)%4]);
          line(x+1,y-h+4,x+5,y-h+4,gold);
        }
        box(d,y,156,9,wood);box(d,y,156,2,gold);
      }
    }
    for(let i=0;i<6;i++)p.gem(194+i*49,53,8,i%2?gold:white);
    for(let j=0;j<9;j++){
      const y=239+j*14;
      box(0,y,640,14,j%2?wood:'#925343');line(0,y,639,y,'#4d2636');
    }
    poly('#fff6c333',249,0,377,0,292,329,102,329);
    p.glow(333,160,161,gold,.55);
  }
  function draw(ctx,t,lite){
    const {p,c,backdrop,cache,mirror}=ctx,{ease}=SilentPalace;
    if(t<31.6){
      backdrop(4,t,lite);
      const z=ease((t-21)/9);
      SilentOseron.draw(p,c,433,271,t,1.09,z);
      SilentFinalHero.draw(p,c,164,285,{rank:3,t,pen:true,scale:1.42,quiet:true});
      for(let j=0;j<29;j++){
        const a=j*2.4+t*.21,r=61+j%8*16+z*160,x=320+r*cos(a),y=151+r*.56*sin(a)-z*161;
        if(!z){p.oval(x,y,5,7,'#609ac2');p.box(x-2,y-9,5,3,gold)}
        else p.star(x,y,3,white);
      }
      if(t>26){
        const x=288+sin(t*3)*14,y=80+(t-26)*33;
        p.poly(ink,x-27,y+57,x,y,x+15,y-6,x+6,y+26);
        p.line(x-33,y+66,x+7,y+5,'#b4576a');
      }
      mirror(t);
    }else if(t<59.4){
      if(!cache.has(6)){
        const art=p.layer(640,360);p.on(art,()=>stacks(p,art));art.opaque=true;cache.set(6,art);
      }
      c.blit(cache.get(6),0,0);
      const x=246+ease((t-32)/6)*64;
      SilentFinalHero.shade(p,c,x,278,{t,scale:1.6,step:t<38?sin(t*6):0,reading:true});
      SilentFinalStory.mai(p,104+ease((t-48)/4)*125,276,t);
      p.oval(446,167,23,26,'#d9c9b2');p.oval(439,177,14,16,'#de9469');
      for(let j=0;j<2;j++)p.ring(428+13*j,174,6,6,ink);
      p.poly('#424569',416,192,459,191,472,262,407,256);
      p.box(335,235,210,74,wood);p.box(329,230,222,9,'#b17345');
      p.book(401,222,36);
      if(t>54)for(let j=0;j<7;j++)p.oval(399+sin(j+t*4)*5,216-j*2,5,4,j%2?'#b68ce7':'#60318e');
      for(let j=0;j<42;j++){
        const u=161+(j*61+t*8)%333,v=(j*22+t*17)%276;
        p.line(u,v,u+sin(t+j)*5,v+2,j%4?white:leaf);
      }
    }else{
      p.box(0,0,640,360,ink);
      for(let d of [-1,1]){
        p.poly('#ba8449',320,67,320+d*253,43,320+d*253,293,320,320);
        p.poly(white,320,65,320+d*244,38,320+d*244,282,320,310);
        p.line(320,65,320,310,'#d59d62');
      }
      SilentFinalStory.flower(p,319,122,t);
      p.text('THƯ VIỆN CÂM LẶNG',320,181,gold,24);
      p.text('VI   ·   Lần Quan Sát Cuối Cùng',320,211,white,15);
      if(t>63)p.text('H Ế T',320,261,white,16);
    }
  }
  return {rows,draw};
})();
