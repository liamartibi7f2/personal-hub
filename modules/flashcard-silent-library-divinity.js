/* Story replay and the two resources belong to this deck only. */
const SilentDivinity=(()=>{
  'use strict';
  const films=['Ba năm','Chân Danh','Hai bờ chiến tuyến','Tông Đô','Mười một con mắt'];
  function open(key){
    const id=key+':v';
    let raw;
    try{raw=JSON.parse(localStorage.getItem(id))}catch{}
    const data={seen:films.map((_,i)=>!!raw?.seen?.[i]),misses:Array.isArray(raw?.misses)?raw.misses.slice(-64):[],long:!!raw?.long};
    function save(){try{localStorage.setItem(id,JSON.stringify(data))}catch{}}
    function menu(cleared){
      return '<div class="iv-forge"><details><summary>Thần quyền · '+(cleared-18)+'/6 phép đã mở</summary>'+
        '<p>↑ tăng 18% sát thương. ↓ cứu một linh hồn cho mỗi từ đúng không gợi ý lần đầu ở thế này. Nhấn lại để hủy. Đúng nhanh tăng Thần tính, sửa từ sai tăng Nhân tính.</p>'+
        '<p>Đạt 60 ở cả hai để mở sáu cánh. Đủ 85 mỗi bên, dùng ↓ và đúng không gợi ý để mở mười hai cánh. Với Tông Đô phải chờ phase cuối. Nếu Thần tính đạt 100 lúc Nhân tính dưới 30, mất quyền cứu rỗi hai lượt.</p>'+
        '<ol>'+SilentWarMatch.spells.map((name,i)=>'<li>'+(cleared>=18+i?'◆ ':'◇ Sau cấp '+(18+i)+' · ')+name+'</li>').join('')+'</ol></details>'+
        '<div class="iv-replay">Xem lại '+films.map((s,i)=>cleared>=[18,19,21,23,24][i]?'<button data-do="film" data-iv="'+i+'">'+s+'</button>':'').join('')+'</div></div>';
    }
    return {data,menu,mark(i){data.seen[i]=true;save()},record(e,q){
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
    ui.querySelector('span').textContent=b.excess?'Mất quyền · '+b.excess:b.perfected?'12 cánh':ui.dataset.ready==='true'?'↓ Thức tỉnh':b.shield?'Khiên':b.divine>=60&&b.human>=60?'6 cánh':'Bán Thần';
  }
  return {open,hud};
})();