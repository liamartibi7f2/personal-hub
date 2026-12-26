/* Optional single-deck sentence battle. No fetches or card mutations in this module. */
const SilentLibrary = (() => {
  'use strict';
  const levels = [
    {name:'Mọt Mực', count:8, pace:1, story:'Nó ăn mất những từ cuối cùng trong sách. Điền từ còn thiếu để lấy lại từng trang.'},
    {name:'Cú Đồng Hồ', count:10, pace:.9, story:'Đôi cánh đồng gõ nhịp giữa các giá sách. Mỗi câu chỉ còn 90% thời gian.'},
    {name:'Nhện Dệt Chữ', count:12, pace:.8, story:'Tơ đỏ đã giăng kín kho sách. Gõ đúng từ để cắt đứt từng sợi tơ.'},
    {name:'Vua Vô Danh', count:15, pace:.7, story:'Vị vua cuối cùng đã xóa tên mình khỏi sử sách. Phá lời nguyền trên cuốn sách của ông.'}
  ];
  const norm = s => s.normalize('NFC').trim().replace(/\s+/gu,' ').toLowerCase();
  const glyphs = s => Array.from(s.normalize('NFC')).filter(x=>/\S/u.test(x));
  const clock = ms => {
    const n=Math.ceil(Math.max(0,ms)/1000);
    return Math.floor(n/60)+':'+String(n%60).padStart(2,'0');
  };
  function shuffle(items){
    for(let i=items.length-1;i>0;i--){
      const j=Math.floor(Math.random()*(i+1));
      [items[i],items[j]]=[items[j],items[i]];
    }
    return items;
  }
  function question(card){
    if(typeof card.term!=='string')return null;
    const term=card.term.normalize('NFC').trim();
    if(!term || !/[\p{L}\p{N}]/u.test(term))return null;
    const pattern=term.replace(/[.*+?^${}()|[\]\\]/g,'\\$&').replace(/\s+/g,'\\s+');
    const edge=/\p{Script=Han}/u.test(term)?'':'[\\p{L}\\p{M}\\p{N}_]';
    const word=new RegExp(edge?'(?<!'+edge+')'+pattern+'(?!'+edge+')':pattern,'iu');
    for(const source of [card.clozeSentence,...card.examples]){
      if(typeof source!=='string')continue;
      let sentence=source.normalize('NFC').trim();
      if(!sentence.includes('___'))sentence=sentence.replace(word,'___');
      const parts=sentence.split('___');
      if(parts.length!==2 || /____/.test(sentence) || !/[\p{L}\p{N}]/u.test(parts.join(' ')) ||
        parts.some(p=>word.test(p)))continue;
      return {card,term,parts,letters:glyphs(term)};
    }
    return null;
  }
  function mount(host,deck,owner,hooks){
    const seen=new Set(),pool=[];
    for(const card of deck.cards){
      const q=question(card);
      if(q && !seen.has(norm(q.term))){seen.add(norm(q.term));pool.push(q)}
    }
    const storageKey='hub_fc_sl_v1:'+encodeURIComponent(owner)+':'+deck.id;
    let cleared=0;
    try{cleared=Math.min(levels.length,Math.max(0,parseInt(localStorage.getItem(storageKey),10)||0))}catch{}
    let level=Math.min(cleared,levels.length-1),config,draw,count,frame,previous,lastPaint;
    let state='ready',paused=false,elapsed=0,phaseEnd,remaining,duration,limit,startTime;
    let round,queue,retries,current,hearts,hp,total,attempts,correct,speed,hinted,event;
    let staticScene=false;
    const missed=new Map(), pending=new Set();
    const controls=new AbortController(),opts={signal:controls.signal};
    const motion=matchMedia('(prefers-reduced-motion: reduce)');
    const root=document.createElement('section');
    root.className='fc-sl';
    root.setAttribute('aria-label','Thư Viện Câm Lặng');
    root.setAttribute('aria-live','off');
    root.innerHTML=`
      <header><button data-do="exit">← Bộ thẻ</button><div><h2>Thư Viện Câm Lặng</h2><small data-el="deck"></small></div>
      <button data-do="pause" disabled>Tạm dừng</button></header>
      <div class="fc-sl-frame">
        <canvas width="320" height="180" aria-label="Sân đấu trong thư viện"></canvas>
        <div class="fc-sl-hud">
          <div><b data-el="hearts"></b><small data-el="turn"></small></div>
          <strong data-el="clock"></strong>
          <div><div class="fc-sl-line"><b data-el="boss"></b><span data-el="hp"></span></div>
          <div class="fc-sl-track"><i data-el="bar"></i></div></div>
        </div>
      </div>
      <div class="fc-sl-panel" data-el="panel"></div>
      <div class="fc-sl-cover" hidden><h2>Tạm dừng</h2><p>Đồng hồ đã dừng.</p>
        <button class="fc-sl-primary" data-do="resume">Tiếp tục</button><button data-do="exit">Về bộ thẻ</button>
      </div>`;
    host.replaceChildren(root);
    const $=s=>root.querySelector(s);
    const el=k=>$('[data-el="'+k+'"]');
    const action=k=>$('[data-do="'+k+'"]');
    const stage=$('canvas'),panel=el('panel'),cover=$('.fc-sl-cover');
    el('deck').textContent=deck.title;
    function resize(){
      const style=getComputedStyle(host);
      const available=host.clientWidth-parseFloat(style.paddingRight)-parseFloat(style.paddingLeft);
      const scale=Math.max(1,Math.min(4,Math.floor(available/320),Math.floor((innerHeight-(innerHeight<900?360:390))/180)));
      root.style.setProperty('--sl-width',scale*320+'px');
    }
    resize();
    const observer=new ResizeObserver(resize);
    observer.observe(host);
    window.addEventListener('resize',resize,opts);
    function save(){
      if(!pending.size)return;
      hooks.saveMisses(pending);
      pending.clear();
    }
    function hud(){
      el('hearts').textContent='♥'.repeat(hearts)+'♡'.repeat(5-hearts);
      el('hearts').setAttribute('aria-label',hearts+' tim');
      el('turn').textContent=state==='ready'?count+' từ':'Lượt '+(attempts+(state==='ask'?1:0));
      el('boss').textContent=config.name;
      el('hp').textContent=hp+' / '+total;
      el('bar').style.width=(total?100*hp/total:0)+'%';
      el('clock').textContent=clock(remaining);
    }
    function ready(index){
      cancelAnimationFrame(frame);
      state='ready'; level=index;config=levels[level];
      count=Math.min(pool.length,config.count);
      total=hp=count*100;hearts=5;elapsed=0;event=null;
      remaining=duration=count*15000*config.pace;
      draw=SilentLibraryArt.create(stage,level);
      root.dataset.level=level;
      root.dataset.state=state;
      action('pause').disabled=true;
      hud();
      panel.innerHTML=`<nav aria-label="Cấp đấu">${levels.map((l,i)=>
        `<button data-do="level" data-index="${i}" aria-pressed="${level===i}" ${i>cleared?'disabled':''}>
          <span>${i<cleared?'✓ ':''}Cấp ${i+1}</span>${l.name}</button>`).join('')}</nav>
        <div class="fc-sl-intro"><div><p>${config.story}</p>
          <small>${count} từ · ${Math.round(100*config.pace)}% thời gian · 5 tim</small></div>
          <button data-do="start" class="fc-sl-primary">Vào trận →</button></div>
        <p class="fc-sl-tips">Nhấn Enter để đánh · Đúng nhanh 150 · Đúng 100 · Có gợi ý 50</p>`;
      if(pool.length<8){
        panel.innerHTML=`<h3>Chỉ có ${pool.length}/8 từ hợp lệ</h3>
          <p>Hãy thêm câu có ___ hoặc ví dụ chứa từ cần học cho ít nhất ${8-pool.length} từ khác nhau.</p>
          <button data-do="exit">Về bộ thẻ</button>`;
      }
      if(root.getBoundingClientRect().top<0)root.scrollIntoView({behavior:'instant',block:'start'});
      (action('start')||panel.querySelector('button')).focus({preventScroll:true});
      animate();
    }
    function begin(){
      const now=Date.now();
      const due=pool.filter(q=>q.card.nextReviewDate<=now);
      const later=pool.filter(q=>q.card.nextReviewDate>now);
      round=shuffle(due).concat(shuffle(later)).slice(0,count);
      queue=round.slice();retries=[];current=null;missed.clear();
      hp=total;hearts=5;remaining=duration;
      correct=attempts=speed=elapsed=0;event=null;
      action('pause').disabled=false;
      panel.innerHTML=`
        <div class="fc-sl-line"><small data-el="questionNo"></small><b data-el="seconds"></b></div>
        <div class="fc-sl-track"><i data-el="timer"></i></div>
        <div class="fc-sl-sentence" aria-live="polite" data-el="sentence"></div>
        <div class="fc-sl-controls">
          <button data-do="hint">Gợi ý</button>
          <input autocomplete="off" autocapitalize="off" spellcheck="false" aria-label="Từ còn thiếu" placeholder="Gõ từ còn thiếu…" maxlength="500">
          <button class="fc-sl-primary" data-do="submit">Đánh ↵</button>
        </div>
        <div class="fc-sl-msg" role="status" data-el="message"></div>`;
      next();animate();
    }
    function next(){
      state='ask';root.dataset.state=state;
      // A failed word is reserved until exactly three other attempts have passed.
      if(retries.length && retries[0].after<=attempts)current=retries.shift().q;
      else {
        if(!queue.length){
          const eligible=round.filter(q=>!retries.some(r=>r.q===q));
          queue=shuffle(eligible.filter(q=>q!==current));
          if(eligible.includes(current))queue.push(current);
        }
        current=queue.shift();
      }
      hinted=false;startTime=elapsed;
      limit=(6000+600*current.letters.length)*config.pace;
      el('questionNo').textContent='Cấp '+(level+1)+'  ·  Điền từ còn thiếu';
      const gap=document.createElement('mark');gap.textContent='___';
      el('sentence').replaceChildren(current.parts[0],gap,current.parts[1]);
      el('sentence').scrollTop=0;
      el('message').textContent='';
      const input=$('input');
      input.value='';input.maxLength=Math.max(500,current.term.length*2);
      input.readOnly=action('hint').disabled=action('submit').disabled=false;
      input.focus({preventScroll:true});
      hud();timer();
    }
    function hint(){
      if(hinted)return;
      hinted=true;
      const n=current.letters.length,meaning=current.card.vietnamese;
      el('message').textContent=(n>1?current.letters[0]+'… · ':'')+n+' ký tự'+
        (typeof meaning==='string' && meaning && !norm(meaning).includes(norm(current.term))?' · '+meaning:'')+' · 50 sát thương';
      action('hint').disabled=true;$('input').focus();
    }
    function submit(timeout){
      const input=$('input'),answer=norm(input.value);
      if(!timeout&&!answer){input.focus();return}
      const spent=elapsed-startTime;
      const ok=!timeout && answer===norm(current.term);
      timer();
      const damage=ok?(hinted?50:spent<=limit*.4?150:100):0;
      event={damage,at:elapsed,letters:current.letters.slice(0,40)};
      attempts++;
      input.readOnly=action('hint').disabled=action('submit').disabled=true;
      if(ok){
        hp=Math.max(0,hp-damage);correct++;speed+=spent;
        el('message').textContent=(damage===150?'Đúng nhanh!':'Chính xác!')+'  −'+damage+' HP';
        state=hp?'hit':'win';phaseEnd=elapsed+(hp?510:1570);
      }else{
        hearts--;
        missed.set(current.card.id,current);pending.add(current.card.id);
        retries.push({q:current,after:attempts+3});
        el('message').textContent=(timeout?'Hết giờ! ':'Chưa đúng. ')+'Đáp án là '+current.term;
        state='miss';phaseEnd=elapsed+2000;
      }
      root.dataset.state=state;hud();staticScene=false;
    }
    function finish(won){
      state='result';root.dataset.state=state;
      action('pause').disabled=true;save();
      if(won && level>=cleared){
        cleared=level+1;
        try{localStorage.setItem(storageKey,String(cleared))}catch{}
      }
      const advance=won && level+1<levels.length;
      panel.innerHTML=`<div class="fc-sl-result"><div>
        <h2>${won?(advance?'Chiến thắng!':'Thư viện đã được giải cứu!'):(hearts?'Hết giờ trận':'Đã hết tim')}</h2>
        <p>${attempts?Math.round(correct/attempts*100):0}% chính xác (${correct}/${attempts}) · ${correct?(speed/correct/1000).toFixed(1)+' giây/câu đúng':'Chưa có câu đúng'}</p>
        </div><div class="fc-sl-buttons"><button data-do="retry">Đấu lại</button>
        <button class="fc-sl-primary" data-do="${advance?'advance':'levels'}">${advance?'Cấp '+(level+2)+' →':'Chọn cấp'}</button></div></div>
        <h3>${missed.size?'Từ cần ôn lại':'Không có từ sai'}</h3><ul></ul>`;
      for(const q of missed.values()){
        const item=document.createElement('li');
        const b=document.createElement('b');b.textContent=q.term;
        item.append(b,'  '+(q.card.vietnamese||''));$('ul').append(item);
      }
      hud();paint(true);
      action(advance?'advance':'retry').focus({preventScroll:true});
    }
    function timer(){
      const fraction=Math.max(0,1-(elapsed-startTime)/limit);
      el('seconds').textContent=(fraction*limit/1000).toFixed(1)+' s';
      el('timer').style.transform='scaleX('+fraction+')';
      el('timer').classList.toggle('urgent',fraction<.25);
    }
    function tick(now){
      const delta=Math.max(0,now-previous);previous=now;
      elapsed+=delta;
      if(state==='ready'||state==='result')return;
      if(state!=='win' && hearts){
        remaining=Math.max(0,remaining-delta);
        if(!remaining && state!=='miss'){finish(false);return}
      }
      if(state==='ask' && elapsed-startTime>=limit)submit(true);
      if(state!=='ask' && elapsed>=phaseEnd){
        if(state==='win'||!hearts||!remaining){finish(state==='win');return}
        next();
      }
    }
    function paint(force){
      const lite=document.body.classList.contains('perf-lite')||document.body.classList.contains('theme-optimized');
      const still=motion.matches||document.body.classList.contains('theme-optimized');
      if(!force && elapsed-lastPaint<(lite?66:32))return;
      lastPaint=elapsed;
      if(state==='ask')timer();
      if(el('clock').textContent!==clock(remaining))el('clock').textContent=clock(remaining);
      if(still && staticScene && !force)return;
      draw(elapsed,total?hp/total:1,state==='ask'?(elapsed-startTime)/limit:0,event,still,lite);
      staticScene=still;
    }
    function loop(){
      if(paused||state==='result'||state==='closed')return;
      tick(performance.now());
      if(state==='result')return;
      paint(false);frame=requestAnimationFrame(loop);
    }
    function animate(){
      cancelAnimationFrame(frame);
      previous=performance.now();paint(true);
      frame=requestAnimationFrame(loop);
    }
    function pause(){
      if(paused||state==='result'||state==='ready')return;
      tick(performance.now());
      if(state==='result')return;
      paused=true;cancelAnimationFrame(frame);cover.hidden=false;
      panel.inert=$('header').inert=true;action('resume').focus();
    }
    function resume(){
      if(!paused||document.hidden)return;
      paused=false;cover.hidden=true;panel.inert=$('header').inert=false;
      $('input').focus();animate();
    }
    function answer(kind){
      if(paused||state!=='ask')return;
      tick(performance.now());
      if(state==='ask')kind==='hint'?hint():submit(false);
    }
    root.addEventListener('click',e=>{
      const btn=e.target.closest('[data-do]');
      if(!btn||btn.disabled)return;
      switch(btn.dataset.do){
        case 'exit': hooks.exit();break;
        case 'level': if(+btn.dataset.index<=cleared)ready(+btn.dataset.index);break;
        case 'start': case 'retry': begin();break;
        case 'advance': ready(level+1);break;
        case 'levels': ready(level);break;
        case 'hint': case 'submit': answer(btn.dataset.do);break;
        case 'pause': pause();break;
        case 'resume': resume();break;
      }
    },opts);
    root.addEventListener('keydown',e=>{
      if(e.isComposing||e.keyCode===229)return;
      if(e.key==='Escape'||e.key==='Enter'&&(e.target.matches('input')||e.repeat)){
        e.preventDefault();
        if(e.repeat)return;
        if(e.key==='Escape')paused?resume():pause();
        else answer('submit');
      }
    },opts);
    document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()},opts);
    document.addEventListener('freeze',pause,opts);
    window.addEventListener('pagehide',pause,opts);
    ready(level);
    return {destroy(){
      cancelAnimationFrame(frame);controls.abort();observer.disconnect();
      state='closed';save();root.remove();
    }};
  }
  return {mount};
})();
