/* Lines belong to the sovereign. A bar separates beats, never HTML.
   The row ID, not the answer text, is retained in the recent-line queue. */
const SilentObservedDialogue=(()=>{
  'use strict';
  const phases=[
    [
      ['Ta đã hy vọng ngươi sẽ khiến ta phải rời ngai vàng.','Ta còn chưa buông tay khỏi cằm.|Thế mà ngươi đã quỳ.','Oseron mở cả cổng trời…|Chỉ để đưa tới một kẻ như ngươi?'],
      ['Ngươi lại đến à?|Ta còn chưa kịp đổi tư thế ngồi.','Ngươi đến để đòi mạng ta hay để lau bậc thềm?','Gần hơn lần trước đấy.|Gần mặt đất hơn.'],
      ['Xem nào. Một kẻ hồi sinh vô hạn…|…với khả năng học hỏi hữu hạn.','Ta thuộc cả tiếng cây bút của ngươi rơi rồi.','Được. Ta sẽ dùng một ngón tay khác cho đỡ chán.'],
      ['Ngươi tự tìm chỗ nằm được chứ?','Ta biết. Ngươi biết.|Cứ thế mà làm đi.','Lại phải nhấc tay.'],
      ['Ngai vàng vẫn ở đây. Ngươi vẫn ở đây.|Vậy ai mới là kẻ bị giam?','Ta vừa ra lệnh cho thời gian dừng lại.|Sao ngươi vẫn có ngày mai?','Ngươi có nghe ta nói không?|Đừng quay lại nữa.']
    ],[
      ['Trong 1.728 khả thể…|Ngươi chọn đúng cái tệ nhất.','Ta cho ngươi xem tương lai.|Thế mà ngươi vẫn bước vào lưỡi kiếm.','Nhìn kỹ đi.|Chẳng có tấm gương nào chứa một vị anh hùng.'],
      ['Khoan đã.|Lần trước ngươi cũng chết như thế này mà?','Để ta đếm. Một ngươi. Hai ngươi.|Chừng ấy kẻ vô dụng.','Ta vừa thấy ngươi thắng trong gương.|À, gương vỡ rồi.'],
      ['Ta có thể nhìn trước tương lai.|Với ngươi thì phí công quá.','Chiếc đồng hồ ấy còn biết đi tới.|Ngươi thì sao?','Tấm nào đây? Thôi, chọn đại đi.'],
      ['Ta sẽ không lên dây cót nữa.','Cùng một kết cục. Từng ấy lần.','Lần này cứ để gương vỡ đi.|Ta chán sửa chúng rồi.'],
      ['Mọi tấm gương đều bảo ngươi đã chết.|Vậy thứ gì đang nhìn lại ta?','Ở lần tới, xin ngươi đừng nhìn vào gương.|Ta không muốn biết nữa.','Ta vừa thấy một tấm gương trống.|Lẽ ra không thể có chuyện đó.']
    ],[
      ['Sức mạnh của thần, sai lầm của người.|Đáng thương.','Ta cho ngươi đứng ngang hàng với thần.|Sao lại quỳ rồi?','Ta đã cân linh hồn ngươi.|Chiếc bút còn nặng hơn.'],
      ['Một Bán Thần à?|Nửa còn lại của ngươi trốn đâu rồi?','Chính ngươi cũng không tự cai quản nổi.|Vậy mà đòi phán xét ta.','Ta thu hồi ân huệ.|Hình như câu này quen lắm.'],
      ['Lại phải tước sức mạnh của ngươi.|Ta bắt đầu thương bọn cai ngục rồi.','Để xích ở đấy nhé.|Dù sao lát nữa cũng cần.','Ta thậm chí chẳng buồn đọc bản án nữa.'],
      ['Quỳ đi. Ta còn việc khác.','Tội cũ. Án cũ.','Đến cái cân cũng mòn vì ngươi.'],
      ['Mỗi lần lấy đi quyền năng của ngươi…|Ta lại thấy bên đĩa cân của mình nhẹ hơn.','Sợi xích vừa rung trước khi ta chạm vào nó.','Ta đã lấy hết rồi.|Ngươi còn đứng lên bằng thứ gì?']
    ],[
      ['Ngươi đã thấy chân thân của ta.|Hãy mang vinh dự ấy xuống mồ.','Ngươi gọi thứ ánh sáng bé nhỏ ấy là mặt trời sao?','Từ đây nhìn xuống, vương quốc của ngươi chỉ là một hạt bụi.'],
      ['Bay đi. Ta cho ngươi ba giây.|Ba… hai… Ta đổi ý rồi.','Ngươi vừa bay hết một đời người.|Vẫn chưa ra khỏi lòng bàn tay ta.','Bốn cánh. Mười hai bàn tay.|Ngươi có muốn đếm lại không?'],
      ['Mỗi lần ngươi trở lại, ta lại phải dựng cả vũ trụ.|Ngươi phiền thật đấy.','Ta nhắm mười một mắt rồi.|Có cần nhắm nốt không?','Lại một vì sao tắt.|Lại một cái tên phải gạch đi.'],
      ['Bay đủ chưa?','Ta sẽ dập luôn bầu trời cho nhanh.','Lần sau khỏi cần mang cánh.'],
      ['Ta vừa xóa cả thế giới chứa ngươi.|Tại sao ta vẫn nghe tiếng bút?','Bên ngoài bàn tay ta…|Còn có gì nữa?','Có thứ gì đó còn lớn hơn cả vũ trụ này.|Và nó cứ gửi ngươi trở về.']
    ],[
      ['Ngươi đã khiến ta khoác lại bộ giáp này.|Yên nghỉ đi, Kẻ Lưu Trữ.','Đã lâu rồi ta mới phải dùng cả hai tay.|Ngươi xứng đáng với nhát kiếm này.','Ngươi chạm được tới tim ta.|Tiếc là chỉ tới đó.'],
      ['Sáu cánh. Hai thanh thần kiếm.|Cuối cùng vẫn nằm dưới chân ta.','Ta tưởng giết một Bán Thần sẽ thú vị hơn.','Đừng với nữa.|Cây bút ấy không viết được đoạn kết cho ngươi đâu.'],
      ['Để ta đoán. Ngươi nhặt bút lên…|…rồi lại làm y hệt vừa rồi.','Ta nên để sẵn một chiếc ghế cho ngươi.|Dù sao ngươi cũng ghé thăm khá thường xuyên.','Ta đã thuộc từng đường kiếm.|Ít ra hãy đổi tay cầm bút đi.'],
      ['Đừng đứng dậy nữa.|Ta mệt rồi.','Ta đã chứng kiến vô số nền văn minh tàn lụi.|Chưa có gì tẻ nhạt bằng việc giết ngươi.','Ta sẽ không nói lời từ biệt nữa.'],
      ['Ta thắng rồi.|Sao tay ta vẫn còn run?','Có phải lần này…|Ta mới là người câu giờ không?','Ngươi chỉ cần thắng một lần.|Còn ta phải thắng mãi mãi.']
    ]
  ];
  const context={
    clock:['Thời gian của ta là vô tận.|Của ngươi thì vừa kết thúc.','Tiếng chuông cuối cùng.|Ta tưởng ngươi nghe thấy từ lâu rồi.','Ngươi đã dùng hết cả một tương lai để chần chừ.','Ta có thể cho ngươi thêm một thế kỷ.|Ngươi định làm gì khác đi?'],
    silence:['Im lặng?|Cuối cùng ngươi cũng hiểu tên thư viện rồi sao?','Ta có thể chờ hàng nghìn năm.|Có vẻ ngươi cần nhiều hơn thế.','Để trống à?|Thật vừa vặn với trang cuối đời ngươi.','Đến một chữ cũng không để lại sao?'],
    late:['Chậm một nhịp.|Đủ để mất một đời.','Ta nghe thấy tiếng bút.|Tiếc là chuông reo trước.','Ngươi vẫn còn viết dở à?','Cứ hoàn tất đi.|Khi nào có kiếp sau ấy.'],
    echo:['“{word}”. Lại từ này à?|Ngay cả ta cũng thuộc rồi đấy.','“{word}”.|Lần tới có cần ta viết hộ không?','“{word}”.|Ngươi và nó có thù riêng à?','Ta đã nghe trang này lật lại quá nhiều lần.|“{word}”.'],
    chain:['Ngươi đang cố giết ta…|Hay thử xem mình có bao nhiêu cách chết?','Ta đang chờ một đòn phản công.|Có vẻ ta đã kỳ vọng quá nhiều.','Đến đây là đủ.|Ngươi làm ta ngượng thay rồi.'],
    locked:['Chính ngươi còn chẳng giữ được cân bằng.|Định dạy ta cai trị sao?','Ta chỉ khóa phép.|Phần còn lại ngươi tự làm lấy.','Cán cân đã báo trước rồi mà.'],
    close:['À… ngươi đã thực sự tin rằng mình sắp thắng.','Một nét bút nữa thôi.|Ngươi sẽ nhớ nó bao lâu nhỉ?','Suýt nữa.|Hai chữ thật độc ác, phải không?','Ta vừa phải nín thở.|Đừng bắt ta làm thế lần nữa.'],
    advance:['Hôm nay ngươi đã đi xa hơn.|Một chút.','Ta phải sửa lại một dòng tiên tri vì ngươi.','Lần này lâu hơn ta dự tính.|Phiền phức thật.'],
    rival:['Lần tới… có lẽ kẻ nằm ở đây sẽ là ta.','Đòn vừa rồi làm ta đau đấy.|Hãy lấy đó làm niềm an ủi.','Ta sẽ nhớ đường kiếm ấy.'],
    rematch:['Ngươi từng thắng ta.|Hẳn lần đó là một tai nạn.','Ta nhớ kết cục ngươi đã viết.|Lần này đến lượt ta.','Hóa ra người chiến thắng cũng biết quỳ.']
  };
  const openings={
    quick:['Nhanh vậy? Ta còn chưa kịp lau kiếm.','Ta còn chưa dứt lời.','Chào mừng trở lại. Nhanh đến phát chán.'],
    away:['Ta tưởng ngươi đã từ bỏ. Thật đáng tiếc.','Lâu rồi nhỉ? Ta đã để nguyên trang ấy cho ngươi.','Bụi phủ kín bậc thềm rồi đấy.'],
    won:['Ta nhớ ngày ngươi thắng. Còn ngươi?','Đến lấy thêm một kết cục nữa sao?','Đừng tưởng một lần là mãi mãi.'],
    again:['Lại là ngươi.','Ta nghe tiếng bước chân quen thuộc.','Lật lại trang cũ nào.','Đã nhớ sai ở đâu chưa?','Ta vẫn chưa rời khỏi đây.','Lần này ngươi mang gì đến?','Còn bao nhiêu trang nữa?']
  };
  const milestones={1:'Ồ? Ngươi vẫn còn sống sao?',2:'Lại là ngươi.',3:'Chúng ta vừa mới chia tay mà.',
    5:'Lần này ngươi chuẩn bị kỹ hơn chưa?',8:'Ta có nên giả vờ ngạc nhiên không?',
    10:'Được rồi. Bỏ qua phần giới thiệu đi.',15:'…Ngươi thực sự không biết bỏ cuộc.',
    20:'Ta bắt đầu hiểu vì sao ta luôn thua.',25:'Ngươi vẫn ở đó. Sau đôi mắt của hắn.',
    30:'Có lẽ chính ta mới bị nhốt trong vòng lặp này.',50:'…Ta biết mà.'};
  const wall={
    15:['Không.','Kẻ quyết định trở lại… không phải ngươi.'],
    20:['Ngươi đã chết bao nhiêu lần rồi?','Ngươi còn muốn gì ở thế giới này?','Ngày mai.'],
    25:['Ta biết ngươi đang ở đó.','Kẻ đứng sau đôi mắt của hắn.'],
    50:['Ngươi còn bao nhiêu lần thử?','Bao nhiêu lần thất bại…','…trước khi ngươi chịu buông tay?']
  };
  function choose(data,key,items){
    const options=items.map((_,i)=>i).filter(i=>!data.recent.includes(key+i));
    const i=options.length?options[Math.floor(Math.random()*options.length)]:
      items.map((_,i)=>i).sort((a,b)=>data.recent.lastIndexOf(key+a)-data.recent.lastIndexOf(key+b))[0];
    data.recent=data.recent.slice(-11).concat(key+i);
    return items[i];
  }
  function death(data,d){
    if(wall[d.count])return wall[d.count];
    const cause=d.ratio<.02?(d.best>=7?'rival':'close'):d.reason==='clock'?'clock':
      d.reason==='silence'?'silence':d.reason==='late'?'late':d.repeated?'echo':
      d.locked?'locked':d.advanced?'advance':d.errors>=3?'chain':d.rematch?'rematch':'';
    // Alternate observations with phase-specific contempt on repeated failures.
    const style=d.mood;
    const special=cause&&!(cause==='chain'&&d.visit===1)&&data.lastTopic!==cause;
    const line=special?choose(data,cause,context[cause]):choose(data,'p'+d.phase+'m'+style,phases[d.phase-1][style]);
    data.lastTopic=special?cause:'';
    return line.split('|').map(l=>l.replace('{word}',()=>d.term));
  }
  function opening(data,age,won){
    if(won&&!data.streak)return choose(data,'won',openings.won);
    if(!data.count)return '';
    if(age>2*86400000)return choose(data,'away',openings.away);
    if(data.greeted!==data.count&&milestones[data.count])return milestones[data.count];
    return age<20000?choose(data,'quick',openings.quick):choose(data,'again',openings.again);
  }
  return {death,opening};
})();