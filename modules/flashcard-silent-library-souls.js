/* Progress is private to the same profile and deck as the level unlocks. */
const SilentSouls=(()=>{
  'use strict';
  const branch=['Phẫn Nộ','Kiên Cường','Minh Triết'];
  const detail=['+2,5% sát thương mỗi bậc','Đỡ một lần mất tim mỗi trận','+0,1 giây mỗi câu và +5 khi phản đòn mỗi bậc'];
  const costs=[[45,85,130],[100],[40,70,110]];
  const clips=['Tước quyền','Chiếc bóng','Ngai vàng','Nghịch Nhân Thiên Quả'];
  function open(key){
    const id=key+':iv';
    let saved,volatile=false;
    try{saved=JSON.parse(localStorage.getItem(id))}catch{}
    const data={shards:Math.max(0,parseInt(saved?.shards)||0),
      stats:costs.map((c,i)=>Math.min(c.length,Math.max(0,parseInt(saved?.stats?.[i])||0))),
      seen:clips.map((_,i)=>!!saved?.seen?.[i]),
      misses:Array.isArray(saved?.misses)?saved.misses.slice(-64):[]};
    function write(){
      try{localStorage.setItem(id,JSON.stringify(data));volatile=false}catch{volatile=true}
    }
    function buy(i){
      const cost=costs[i]?.[data.stats[i]];
      if(!cost||data.shards<cost)return;
      data.stats[i]++;data.shards-=cost;write();
    }
    function record(b,miss,won,perfect){
      if(miss!=null)data.misses=data.misses.filter(v=>v!==miss).concat(miss).slice(-64);
      if(won)b.earned+=30+(perfect?20:0);
      const delta=b.earned-(b.banked||0);
      if(delta||miss!=null){b.banked=b.earned;data.shards+=delta;write()}
    }
    function menu(cleared){
      const n=Math.min(6,cleared-12);
      return `<div class="iv-forge"><div class="iv-head"><strong>◆ ${data.shards} mảnh linh hồn</strong>
      <small>${SilentHellMatch.forms[n]} · ${n}/6 hồn${volatile?' · Bộ nhớ tạm':''}</small></div>
      <div class="iv-branches">${branch.map((name,i)=>{
        const price=costs[i][data.stats[i]];
        return '<button data-do="upgrade" data-iv="'+i+'" '+(!price||price>data.shards?'disabled':'')+'><b>'+name+' '+data.stats[i]+'/'+costs[i].length+'</b> · '+(price?'◆ '+price:'Đã đủ')+'<small>'+detail[i]+'</small></button>';
      }).join('')}</div>
      <details><summary>Kỹ năng và cách chế ngự lời nguyền</summary>
      <p>Đúng +5 ăn mòn · Nhanh +10 · Phản +15 · Gợi ý +2 · Sai −10. Ba câu đúng liên tiếp không gợi ý cho 3 điểm Tỉnh.</p>
      <p>↑ Mở ấn tăng 18% sát thương và thêm 14 ăn mòn, kể cả lúc sai vẫn tăng 11. ↓ Trấn giảm 24 ăn mòn, mất 15% sát thương. Chọn lại để bỏ.</p>
      <p>Ở 75–99, đủ 3 Tỉnh, chọn ↓ rồi trả lời nhanh để làm chủ 3 lượt (+30%). Chạm 100 theo cách khác sẽ mất 1 tim, khóa phép cao và giảm 35% sát thương trong 2 lượt. Sau đó trở về 25.</p>
      <p>Kiếm 2 / 4 / 6 mảnh cho mỗi từ đúng / nhanh / phản lần đầu, +5 nếu sửa sai, +10 khi đạt chuỗi 5, thắng +30, toàn vẹn +20.</p>
      <ol>${SilentHellMatch.skills.map((s,i)=>'<li>'+(i<=n?'◆ ':'◇ Cấp '+(12+i)+' · ')+s+' — '+SilentHellMatch.tips[i]+'</li>').join('')}</ol></details>
      <div class="iv-replay">Xem lại ${clips.map((name,i)=>cleared>=[12,15,17,18][i]?'<button data-do="film" data-iv="'+i+'">'+name+'</button>':'').join('')}</div></div>`;
    }
    return {data,buy,record,menu,mark:i=>{data.seen[i]=true;write()}};
  }
  function hud(root,b){
    const ui=root.querySelector('.iv-gauge');
    ui.hidden=!root.matches('[data-state="ask"],[data-state="hit"],[data-state="miss"]');
    const can=b.rot>=75&&b.rot<100&&b.will===3;
    ui.dataset.mode=b.control>0?'master':b.control<0?'lost':can?'ready':'';
    const bar=ui.querySelector('span');
    let will=bar.querySelector('.iv-will');
    if(!will){
      will=document.createElement('small');
      will.className='iv-will';
      will.setAttribute('aria-hidden','true');
      bar.append(will);
    }
    will.textContent='◆'.repeat(b.will)+'◇'.repeat(3-b.will);
    // The additional 14 is guaranteed on a correct answer with the seal open.
    bar.style.setProperty('--intent',Math.max(0,Math.min(100,b.rot+(b.stance>0?14:b.stance<0?-24:0)))+'%');
    bar.dataset.intent=b.control||can&&b.stance<0?'0':String(b.stance);
    ui.querySelector('i').style.transform='scaleX('+b.rot/100+')';
    ui.querySelector('b').textContent=b.control?(b.control>0?'Làm chủ +30%':'Mất kiểm soát −35%')+' · '+Math.abs(b.control):
      'Ăn mòn '+b.rot+' · Tỉnh '+b.will+'/3';
    for(const btn of ui.querySelectorAll('button')){
      btn.disabled=!!b.control||root.dataset.state==='miss';
      btn.setAttribute('aria-pressed',b.stance===+btn.dataset.iv);
    }
    ui.querySelector('[data-iv="-1"]').textContent=can?'↓ Làm chủ · Đúng nhanh':'↓ Trấn −24';
  }
  return {open,hud};
})();
