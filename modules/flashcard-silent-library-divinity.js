/* Story replay and the two resources belong to this deck only. */
const SilentDivinity=(()=>{
  'use strict';
  const films=['Ba năm','Chân Danh','Hai bờ chiến tuyến','Tông Đô','Mười một con mắt'];
  const relics=[
    ['Cuốn vở của Mai','Nét mực cuối trang vẫn còn ướt. Chữ i nở một bông hoa năm cánh.'],
    ['Mảnh chuông đồng thứ mười ba','Mười hai hồi vọng từ các thành phố. Tiếng cuối cùng vọng ra từ con mắt.'],
    ['Huy hiệu quân đội Asterion','Hai đạo quân đeo cùng một huy hiệu, chỉ khác mặt quay ra ngoài.'],
    ['Mảnh gương của thiên đường giả','Trong gương, dưới mỗi đôi cánh đều có một người bị trói.'],
    ['Danh sách những người mất tích','Bên cạnh mỗi cái tên là ngày người ấy cầu cứu.'],
    ['Mảnh ký ức của Tông Đô thứ nhất','Trên chiếc kệ bên kia bầu trời, mười một con mắt vẫn mở.']
  ];
  // The album is rendered once per menu, never in the battle loop.
  const stamps=[
    ['..ddddddd.','.daaaaaabd','.dadddddbd','.daddpddbd','.dadpppdbd','.daddpddbd','.dadaadabd','.dadddddbd','.daaaaaabd','.dbbbbbbbd','..ddddddd.'],
    ['....aa....','...abb....','..aabbb...','..abbb....','.aabb.b...','.abb..bb..','.aba.bbb..','aabbaabbb.','bbbbbbbbbb','....ba....','....bb....'],
    ['aa......aa','aabb..bbaa','.aabbbbba.','..abbbba..','..aaaaaa..','..abbbba..','..abccba..','..abbbba..','...abba...','....aa....'],
    ['.....aa...','...aacca..','..acccca..','.acccca...','.accca....','..accca...','...accca..','...acca...','....aa....','....b.....'],
    ['.aaaaaaaa.','abbbaaaaba','.aaaaaaba.','.abbbbaaa.','.aaaaaaba.','.abbbbaa..','.aaaaaapp.','.abbbbapp.','abaaaaaaa.','.bbbbbbb..'],
    ['....ac....','...accb...','..accccb..','.aabbbbbb.','abcpaapcbb','abcpaapcbb','.aabbbbbb.','..accccb..','...accb...','....ab....']
  ];
  function stamp(canvas){
    const ctx=canvas.getContext('2d');
    const colors={a:'#ffdf96',b:'#af7345',c:'#6adacd',d:'#463950',p:'#ff767f'};
    stamps[Number(canvas.dataset.relic)].forEach((row,y)=>{
      for(let x=0;x<row.length;x++)if(colors[row[x]]){
        ctx.fillStyle=colors[row[x]];ctx.fillRect(x+2,y+2,1,1);
      }
    });
  }
  function open(key){
    const id=key+':v';
    let raw;
    try{raw=JSON.parse(localStorage.getItem(id))}catch{}
    const data={seen:films.map((_,i)=>!!raw?.seen?.[i]),misses:Array.isArray(raw?.misses)?raw.misses.slice(-64):[],long:!!raw?.long,best:relics.map((_,i)=>Number.isSafeInteger(raw?.best?.[i])?Math.max(0,raw.best[i]):null)};
    function save(){try{localStorage.setItem(id,JSON.stringify(data))}catch{}}
    function menu(cleared){
      const count=Math.max(0,Math.min(6,cleared-18));
      return '<div class="iv-forge v-archive"><details><summary>Hồ Sơ Ký Ức · '+count+'/6 kỷ vật</summary>'+
        '<p>Ở nhân giới, ta chỉ có thể ghi lại câu chuyện của họ. Quyền năng của họ không thể được sao chép.</p>'+
        '<ol class="v-relics">'+relics.map(([name,line],j)=>'<li><small>CẤP '+(19+j)+'</small>'+
          (j<count?'<canvas aria-hidden="true" data-relic="'+j+'" width="14" height="15"></canvas><b>'+name+'</b><p>'+line+'</p>'+(data.best[j]==null?'':'<small>Cứu nhiều nhất · '+data.best[j]+' linh hồn</small>'):'<b>Chưa tìm thấy</b>')+'</li>').join('')+'</ol></details>'+
        '<details><summary>Chín chiêu cũ · Chương I–III</summary>'+
        '<p>↑ Nén lực tăng 18% sát thương. ↓ Feeling cứu một linh hồn cho mỗi từ đúng không gợi ý lần đầu ở thế này. Nhấn lại để hủy.</p>'+
        '<p>Đủ 85 mỗi bên, chọn ↓ và đúng không gợi ý để đạt Vô Tích. Với Tông Đô phải chờ phase cuối. Nếu Thần tính đạt 100 lúc Nhân tính dưới 30, Dư chấn khóa lựa chọn hai lượt. Azrakel có thể tạm khóa ba chiêu Chương III.</p>'+
        '<p>Ưu tiên Khúc Xạ khi có thể phản đòn. Nếu nhiều điều kiện cùng đạt, chiêu Chương III được ưu tiên tiếp theo. Vết rạn và mảnh kính chỉ xuất hiện trên chiến trường.</p>'+
        '<ol class="v-relics">'+SilentWarMatch.techniques.map(([name,rule],j)=>'<li><small>CHƯƠNG '+['I','II','III'][Math.floor(j/3)]+'</small><b>'+name+'</b><p>'+rule+'</p></li>').join('')+'</ol></details></div>'+
        '<div class="iv-replay">Xem lại '+films.map((s,i)=>cleared>=[18,19,21,23,24][i]?'<button data-do="film" data-iv="'+i+'">'+s+'</button>':'').join('')+'</div></div>';
    }
    return {data,menu,complete(i,n){data.best[i]=Math.max(data.best[i]??0,n);save()},mark(i){data.seen[i]=true;save()},record(e,q){
      if(!e.ok)data.misses=data.misses.filter(x=>x!==q.card.id).concat(q.card.id).slice(-64);
      if(e.ultimate){e.short=data.long;data.long=true;if(e.short)e.contact=1.31}
      if(!e.ok||e.ultimate)save();
    }};
  }
  function hud(root,b){
    const ui=root.querySelector('.v-gauge');
    ui.hidden=!root.matches('[data-state=ask],[data-state=miss],[data-state=hit]');
    ui.dataset.ready=!!(b.human>=85&&b.divine>=85&&!b.perfected&&!b.locks&&(root.dataset.level!=='23'||b.phase===4));
    for(const btn of ui.querySelectorAll('button')){
      const val=+btn.dataset.iv,n=val===1?b.divine:b.human;
      btn.disabled=!!b.excess||root.dataset.state==='miss';
      btn.setAttribute('aria-pressed',b.stance===val);
      btn.querySelector('b').textContent=n;
      btn.querySelector('i').style.transform='scaleX('+n/100+')';
    }
    ui.querySelector('span').textContent=b.excess?'Dư chấn '+b.excess:b.perfected?'Vô Tích':ui.dataset.ready==='true'?'↓ Vô Tích':b.shield?'Khiên':b.divine>=60&&b.human>=60?'Ổn định':'Bán Thần';
  }
  return {open,hud,relics,stamp};
})();