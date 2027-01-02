/* The same 26-second timeline drives combat, skip and the gallery replay. */
const SilentLastPage=(()=>{
  'use strict';
  const lines=[
    [0,'Observed','Ta đã nhìn thấy tất cả!','rumble'],
    [1350,'Observed','Không tồn tại tương lai nào mà ngươi có thể thay đổi!','metal'],
    [3200,'Kẻ Lưu Trữ','Ngươi đã nhìn thấy mọi kết quả…','water'],
    [4860,'Vương Điện','Đại kiếm dừng lại trước một bàn tay.','metal'],
    [6000,'Kẻ Lưu Trữ','…nhưng ngươi chưa từng hiểu vì sao ta vẫn tiếp tục.','wings'],
    [8200,'Kẻ Lưu Trữ','Vô Tự Thiên Thư.','paper'],
    [10000,'Thư viện vô tận','Năm chương sách trở về.','wind'],
    [13400,'Ký ức','Mỗi trang giấy giữ một điều từng được cứu.','shard'],
    [15000,'Trang cuối','Chiếc bút cũ. Một trang giấy trắng.','paper'],
    [16600,'Observed','Đó… là tương lai nào?'],
    [18400,'Kẻ Lưu Trữ','Một tương lai chưa từng được viết.'],
    [20000,'','', 'swish'],[21350,'','', 'metal'],
    [23000,'Observed','Thì ra… đây là cảm giác không biết ngày mai.','water']
  ];
  function draw(ctx,t,term,lite,words=[],deaths=0){
    const {p}=ctx,A=SilentUnwrittenScripture;
    if(t<6)A.bind(ctx,t,lite,words);
    else if(t<10)A.unseal(ctx,t,lite);
    else if(t<15)SilentArchiveWorld.memories(ctx,t,lite);
    else if(t<20)A.tome(ctx,t,term,lite);
    else if(t<23)A.stroke(ctx,t,lite);
    else A.dawn(ctx,t,lite);
    let row=lines.findLast(l=>l[0]<=t*1000);
    if(deaths>=10&&t>=.18&&t<8.2){
      if(t<5.86)SilentLastBreath.echoes(p,deaths,t,lite);
      row=t<2.18?[0,'Observed','Ta đã giết ngươi '+deaths+' lần.']:
        t<3.37?[0,'Kẻ Lưu Trữ','Ta nhớ.']:
        t<5.85?[0,'Observed','Vậy tại sao ngươi vẫn đứng trước mặt ta?']:
        [0,'Kẻ Lưu Trữ','Bởi vì ta chỉ cần thắng một lần.'];
    }
    if(row&&row[2]&&term){
      p.box(0,318,640,42,'#0a091cf3');p.line(218,318,422,318,'#ca9957');
      p.text(row[2],320,343,row[1]==='Observed'?'#ffd78a':'#e7fff9',16);
    }
  }
  return {draw,lines};
})();