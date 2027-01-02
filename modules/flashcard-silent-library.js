/* Optional single-deck sentence battle. No fetches or card mutations in this module. */
const SilentLibrary = (() => {
  'use strict';
  const levels = [
    {name:'Mọt Mực', count:8, pace:1, story:'Nó ăn mất những từ cuối cùng trong sách. Điền từ còn thiếu để lấy lại từng trang.'},
    {name:'Cú Đồng Hồ', count:10, pace:.9, story:'Đôi cánh đồng gõ nhịp giữa các giá sách. Mỗi câu chỉ còn 90% thời gian.'},
    {name:'Nhện Dệt Chữ', count:12, pace:.8, story:'Tơ đỏ đã giăng kín kho sách. Gõ đúng từ để cắt đứt từng sợi tơ.'},
    {name:'Vua Vô Danh', count:15, pace:.7, story:'Vị vua cuối cùng đã xóa tên mình khỏi sử sách. Phá lời nguyền trên cuốn sách của ông.'},
    {name:'Thạch Vệ Cổ Thành',count:15,pace:.68,seconds:10.5,intro:2500,place:'Cổng thành',story:'Phá 3 lớp giáp bằng đòn đúng (1 lớp) hoặc đúng nhanh (2 lớp). Lõi lộ trong 3 lượt rồi hồi 2 giáp. Gợi ý không phá giáp.'},
    {name:'Kình Ngư Bão Tố',count:15,pace:.66,seconds:10.2,intro:2900,place:'Cầu mây',story:'Đúng nhanh giảm 1 điện tích. Đúng thường tăng 1, sai hoặc gợi ý tăng 2. Đủ 5, trả lời trong 70% thời gian để phản sét.'},
    {name:'Bạch Lộc Nhật Kính',count:15,pace:.64,seconds:9.9,intro:3000,place:'Vườn nhật kính',story:'Sau 3 lượt, hai câu dùng chung 85% tổng thời gian. Đúng cả hai gây 300 sát thương, hoặc 150 nếu dùng gợi ý.'},
    {name:'Long Đế Thực Nhật',count:15,pace:.62,seconds:9.6,intro:4200,place:'Đỉnh thiên thành',story:'Phá giáp. Dưới 70% máu, phản lửa sau mỗi 3 lượt. Từ 35%, giải cặp câu liên kết. Đòn không gợi ý mạnh thêm 25%.'}
  ].concat(SilentDeep.levels,typeof SilentHellMatch==='undefined'?[]:SilentHellMatch.levels,typeof SilentWarMatch==='undefined'?[]:SilentWarMatch.levels,SilentFinalMatch.level);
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
  function question(card,previous){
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
      if(previous&&parts.join('___')===previous.parts.join('___'))continue;
      return {card,term,parts,letters:glyphs(term)};
    }
    return null;
  }
  // Pure match state. Neither reviews nor saved chapter progress are touched here.
  function encounter(index,total){
    if(index>=8)return SilentDeep.encounter(index,total);
    const battle={armor:index===4?3:index===7?2:0,open:0,charge:0,phase:1,turns:0,
      combo:0,words:[],link:null,counter:false};
    function mode(){
      if(index===7)return battle.lastBreath?'fire':['','armor','fire','mirror'][battle.phase];
      return ['armor','storm','mirror'][index-4];
    }
    function prepare(){
      battle.counter=(mode()==='storm'&&battle.charge>=5)||(mode()==='fire'&&battle.turns>=3);
      if(mode()==='mirror'&&!battle.link&&battle.turns>=(index===7?0:3)){
        battle.link={part:1,first:null,left:0};
      }
    }
    function describe(){
      switch(mode()){
        case 'armor': return battle.armor?'Giáp đá  '+('◆ '.repeat(battle.armor))+' · Giảm 30%':
          'Lộ lõi · +50% sát thương · '+battle.open+' lượt';
        case 'storm': return battle.counter?'Thiên Lôi · Phản sét 200':'Điện tích  '+battle.charge+'/5'+(battle.charge>=5?' · Sắp có sét!':'');
        case 'fire': return battle.counter?'Hơi thở nhật thực · Phản lửa 200':'Nhật thực · Phun lửa sau '+(3-battle.turns)+' lượt';
        case 'mirror': return (battle.link?'Liên kết '+battle.link.part+'/2 · Chung giờ':'Liên kết sau '+(3-battle.turns)+' lượt')+(index===7?' · +25%':'');
        default:return 'Điền từ còn thiếu';
      }
    }
    function resolve(base,hint,term,hp,total,expired){
      const skill=mode(),ok=base>0,fast=base===150;
      const event={base,skill,ok,fast,counter:battle.counter,link:battle.link?.part,damage:base};
      battle.combo=ok?battle.combo+1:0;
      if(ok)battle.words.push(term);
      battle.turns++;
      if(skill==='armor'){
        if(battle.armor){
          event.damage=Math.round(base*.7);
          battle.armor=Math.max(0,battle.armor-(fast?2:base===100?1:0));
          if(!battle.armor){battle.open=3;event.break=true}
        }else{
          event.damage=base*1.5;
          if(--battle.open===0){battle.armor=2;event.reform=true}
        }
      }else if(battle.counter){
        battle.lastBreath=false;
        battle.charge=battle.turns=0;
        if(ok)event.damage=200;
      }else if(skill==='storm'){
        battle.charge=Math.max(0,Math.min(5,battle.charge+(fast?-1:base===100?1:2)));
      }else if(skill==='mirror'){
        const link=battle.link;
        if(link){
          if(link.part===1&&!expired){
            link.first={base,hint};link.part=2;
          }else{
            if(ok && link.first?.base){
              // The first hit was already paid. Only award the balance of the pair.
              event.damage=(hint||link.first.hint?150:300)-link.first.base;
              event.paired=true;
            }
            battle.link=null;battle.turns=0;
          }
        }
        if(index===7&&!hint)event.damage=Math.round(event.damage*1.25);
      }
      if(index===7){
        const left=(hp-event.damage)/total;
        const phase=left>.70?1:left>.35?2:3;
        if(phase!==battle.phase){
          // A fire charge earned on the threshold hit must resolve before the mirrors.
          battle.lastBreath=battle.phase===2 && battle.turns>=3;
          battle.phase=phase;battle.turns=battle.lastBreath?3:0;
          battle.armor=battle.open=0;
          event.transition=phase;
        }
      }
      return event;
    }
    return {battle,prepare,describe,resolve};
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
    let level=Math.min(cleared,levels.length-1),config,draw,count,frame,previous,nextPaint=0;
    let state='ready',paused=false,elapsed=0,phaseEnd,remaining,duration,limit,startTime;
    let round,queue,retries,current,hearts,hp,total,attempts,correct,speed,hinted,event;
    let staticScene=false,match,reserved,introStart,introDuration,perfect;
    const souls=SilentSouls.open(storageKey);
    const war=SilentDivinity.open(storageKey);
    const finale=SilentFinalMatch.open(storageKey);
    const observed=SilentObservedMemory.open(storageKey);
    let loss=null,executionStart=0,spoken=-1;
    let resumeFrom=1;
    const story=()=>level===24?SilentFinalStory:level>=18?SilentWarStory:SilentHellStory;
    const journal=()=>level===24?finale:level>=18?war:souls;
    let film=null;
    const createMatch=()=>level===24?SilentFinalMatch.encounter(
      pool.filter(q=>q.card.lapses>0||finale.data.misses.includes(q.card.id)||war.data.misses.includes(q.card.id)),resumeFrom):level>=18?SilentWarMatch.encounter(level,total,cleared,
      pool.filter(q=>q.card.lapses>0||war.data.misses.includes(q.card.id)||souls.data.misses.includes(q.card.id))):level<12?encounter(level,total):SilentHellMatch.encounter(level,total,
      Math.max(0,Math.min(6,cleared-12)),souls.data.stats,pool.filter(q=>souls.data.misses.includes(q.card.id)));
    const seenIntros=new Set();
    const liteMode=()=>document.body.classList.contains('perf-lite');
    const stillMode=()=>motion.matches||document.body.classList.contains('theme-optimized');
    const missed=new Map(), pending=new Set();
    const controls=new AbortController(),opts={signal:controls.signal};
    const motion=matchMedia('(prefers-reduced-motion: reduce)');
    const root=document.createElement('section');
    root.className='fc-sl';
    root.setAttribute('aria-label','Thư Viện Câm Lặng');
    root.setAttribute('aria-live','off');
    root.innerHTML=`
      <header><button data-do="exit">← Bộ thẻ</button><div><h2>Thư Viện Câm Lặng</h2><small data-el="deck"></small></div>
      <span class="fc-sl-actions"><button data-do="sound" aria-label="Âm thanh" aria-haspopup="dialog">
        <svg viewBox="0 0 24 24" width="19" height="19" stroke="currentColor" fill="none" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 9h4l5-4v14l-5-4H3Z"/><path class="waves" d="M16 8q4 4 0 8M19 5q7 7 0 14"/><path class="cross" d="m16 9 6 6m0-6-6 6"/></svg>
      </button><button data-do="pause" disabled>Tạm dừng</button></span></header>
      <dialog class="fc-sl-mixer" data-el="mixer" aria-label="Âm thanh"></dialog>
      <div class="fc-sl-frame">
        <canvas width="320" height="180" aria-label="Sân đấu trong thư viện"></canvas>
        <div class="fc-sl-title" data-el="title" hidden></div>
        <div class="v-gauge" hidden>
          <button data-do="stance" data-iv="1" title="Nén lực · tăng 18% sát thương">↑ Thần tính <b></b><i></i></button>
          <span></span><button data-do="stance" data-iv="-1" title="Feeling · trả tên cho linh hồn">↓ Nhân tính <b></b><i></i></button>
        </div>
        <div class="iv-gauge" hidden>
          <div><b></b><span><i></i></span></div>
          <button data-do="stance" data-iv="1" title="Thêm 14 ăn mòn, tăng 18% sát thương">↑ Mở ấn +14</button>
          <button data-do="stance" data-iv="-1">↓ Trấn −24</button>
        </div>
        <div class="fc-sl-hud">
          <div><b data-el="hearts"></b><small data-el="turn"></small><small data-el="energy" hidden></small></div>
          <strong data-el="clock"></strong>
          <div><div class="fc-sl-line"><b data-el="boss"></b><span data-el="hp"></span></div>
          <div class="fc-sl-track"><i data-el="trail"></i><i data-el="bar"></i></div>
          <div data-el="pair" hidden></div></div>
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
    const mixer=el('mixer'),audio=SilentAudio.mount(root,controls.signal);
    mixer.remove();
    let resumeMix=false;
    function openMixer(){
      audio.unlock();
      resumeMix=!paused;
      if(resumeMix)pause();
      root.append(mixer);mixer.showModal();
    }
    mixer.addEventListener('close',()=>{
      mixer.remove();
      if(resumeMix&&paused&&!document.hidden)resume();
      else if(!paused)action('sound').focus();
    },opts);
    function resize(){
      const style=getComputedStyle(host);
      const available=host.clientWidth-parseFloat(style.paddingRight)-parseFloat(style.paddingLeft);
      const outdoor=stage.width>=400;
      const overhead=stage.width>=448?(innerHeight<=820?215:282):outdoor?(innerHeight<820?254:330):(innerHeight<900?360:390);
      const scale=Math.max(1,Math.min(4,Math.floor(available/stage.width),Math.floor((innerHeight-overhead)/stage.height)));
      root.style.setProperty('--sl-width',Math.min(available,scale*stage.width)+'px');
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
      el('hearts').innerHTML=Array.from({length:5},(_,i)=>'<span>'+(i<hearts?'♥':'♡')+'</span>').join('');
      root.classList.toggle('fc-sl-danger',hearts===1);
      el('hearts').setAttribute('aria-label',hearts+' tim');
      el('turn').textContent=state==='ready'||state==='intro'?count+' từ':'Lượt '+(attempts+(state==='ask'?1:0))+(match.battle.combo>=2?'  ·  ×'+match.battle.combo:'');
      const b=match.battle,rank=SilentEvolution.rank(b);
      el('energy').hidden=state==='ready';
      el('energy').title=SilentEvolution.names[rank]+' · Đúng +1, nhanh hay phản đòn +2, sai −1';
      el('energy').textContent='Tinh lực · '+SilentEvolution.status(b,level);
      if(level===24){
        el('energy').textContent='Phase '+b.phase+'/5 · '+['I','II','III'][b.rank-1];
        el('energy').title=SilentFinalMatch.forms[b.rank-1];
        SilentFinalMatch.hud(root,b);
      }else if(level>=18){
        el('energy').textContent='Phase '+b.phase+'/'+(config.gates.length+1)+' · '+b.rescued+' hồn';
        el('energy').title='Ẩn danh · ↑ Nén lực / ↓ Feeling';
        SilentDivinity.hud(root,b);
      }else if(level>=12){
        el('energy').textContent=SilentHellMatch.forms[b.form]+' · ◆ '+b.earned+(b.shield?' · Khiên':'');
        el('energy').title=SilentHellMatch.tips[b.form];
        SilentSouls.hud(root,b);
      }
      root.classList.toggle('fc-sl-awake',rank===5);
      root.dataset.form=rank;
      el('pair').hidden=level!==9&&!(level===11&&b.mode==='pair');
      el('bar').parentElement.hidden=level===9;
      if(!el('pair').hidden){
        const names=level===9?['Solarys','Lunarys']:['Nhật thư','Nguyệt thư'];
        el('pair').innerHTML=b.pair.map((value,i)=>'<div class="'+(b.target===i?'aim':'')+'"><span>'+
          (b.target===i?'▸ ':'')+names[i]+' '+value+'</span><b style="width:'+Math.min(100,value*100/(level===9?total/2:450))+'%"></b></div>').join('');
      }
      el('boss').textContent=level===24||level<12?config.name:config.title.split(' · ')[0];
      el('hp').textContent=hp+' / '+total;
      for(const id of ['trail','bar'])el(id).style.transform='scaleX('+(total?hp/total:0)+')';
      el('clock').textContent=clock(remaining);
    }
    function ready(index){
      cancelAnimationFrame(frame);
      state='ready'; level=index;resumeFrom=1;loss=null;
      root.classList.toggle('fc-sl-final',level===24);
      $('.v-gauge [data-iv="-1"]').title=level===24?'Tăng Nhân tính · cân bằng với Thần tính':'Feeling · trả tên cho linh hồn';config=levels[level];audio.prepare(level);
      root.classList.toggle('fc-sl-hell',level>=12&&level<18);
      root.classList.toggle('fc-sl-war',level>=18);
      $('.v-gauge').hidden=$('.iv-gauge').hidden=true;
      el('title').hidden=true;
      count=Math.min(pool.length,config.count);
      total=hp=count*(config.life||100);hearts=5;elapsed=0;event=null;
      remaining=duration=count*(config.seconds?1000*config.seconds:15000*config.pace);
      match=createMatch();
      stage.width=level<4?320:level<8?400:level<18?448:level===24?640:576;stage.height=stage.width*9/16;
      root.classList.toggle('fc-sl-deep',level>=8);root.classList.remove('fc-sl-awake');
      root.dataset.skill='';
      root.classList.toggle('fc-sl-outdoor',level>=4);
      stage.setAttribute('aria-label',(config.place||'Thư viện')+' · '+config.name);
      resize();
      draw=SilentLibraryArt.create(stage,level);
      root.dataset.level=level;
      root.dataset.state=state;
      action('pause').disabled=true;
      hud();
      const path=(start,title,size=4)=>`<details class="fc-sl-path" ${level>=start&&level<start+size||start<12&&cleared<start+size?'open':''}><summary>${title} · ${Math.min(size,Math.max(0,cleared-start))}/${size}</summary>
        <nav aria-label="${title}">${levels.slice(start,start+size).map((l,j)=>{
          const i=j+start;
          return `<button data-do="level" data-index="${i}" aria-pressed="${level===i}" ${i>cleared?'disabled':''}
            title="${l.name} · ${i>cleared?'Thắng cấp '+i+' để mở':i<cleared?'Đã vượt':'Đã mở'}">
            <canvas width="48" height="48" aria-hidden="true"></canvas>
            <div><span>${i<cleared?'✓ ':i>cleared?'◇ ':'◆ '}Cấp ${i+1}</span>${l.name}</div></button>`;
        }).join('')}</nav></details>`;
      panel.innerHTML=`<div class="fc-sl-intro"><div><p>${config.story}</p>
          <small>${count} từ · ${total} HP · ${Math.round(100*config.pace)}% thời gian · 5 tim · Đánh bằng Enter</small></div>
          <button data-do="start" class="fc-sl-primary">${level===24?'Bước vào Tế Đàn':'Vào trận'} →</button></div>
        ${level===24?'<small>↑ Thần tính · ↓ Nhân tính · Ba lần phá gương, ba lần cân bằng, bốn lần phá mắt. Dùng gợi ý chỉ gây sát thương.</small>':level>=18?'<small>↑ Nén lực · ↓ Feeling · Đủ 85 mỗi bên, chọn ↓ và đúng không gợi ý để đạt Vô Tích.</small>':level>=12?'<small class="iv-tip">↑ Mở ấn +18% sát thương · ↓ Trấn −24 ăn mòn · Đạt 75–99 và 3 Tỉnh, bấm ↓ rồi đúng nhanh để làm chủ. 100 sẽ mất kiểm soát.</small>':''}
        ${path(0,'I · Thư viện cổ')}${path(4,'II · Pháo đài đón bình minh')}${path(8,'III · Vực Thẳm Ký Ức')}${path(12,'IV · Đọa Giới',6)}${path(18,'V · Tiếng chuông thứ mười ba',6)}${path(24,'VI · Lần Quan Sát Cuối Cùng',1)}
        ${level===24?finale.menu(cleared):level>=18?war.menu(cleared):level>=12?'<div data-el="forge">'+souls.menu(cleared)+'</div>':''}
        <p class="fc-sl-tips">Đúng nhanh 150 · Đúng 100 · Có gợi ý 50 · Esc tạm dừng</p>`;
      if(level>=18&&level<24)panel.querySelectorAll('canvas[data-relic]').forEach(SilentDivinity.stamp);
      panel.querySelectorAll('nav canvas').forEach((canvas,i)=>SilentLibraryArt.portrait(canvas,i,i>cleared));
      if(pool.length<8){
        panel.innerHTML=`<h3>Chỉ có ${pool.length}/8 từ hợp lệ</h3>
          <p>Hãy thêm câu có ___ hoặc ví dụ chứa từ cần học cho ít nhất ${8-pool.length} từ khác nhau.</p>
          <button data-do="exit">Về bộ thẻ</button>`;
      }
      if(root.getBoundingClientRect().top<0)root.scrollIntoView({behavior:'instant',block:'start'});
      (action('start')||panel.querySelector('button')).focus({preventScroll:true});
      animate();
    }
    function movie(id,after){
      cancelAnimationFrame(frame);audio.clear();action('pause').disabled=false;
      film={id,after,start:elapsed,row:-1};
      state=root.dataset.state='film';$('.v-gauge').hidden=$('.iv-gauge').hidden=el('title').hidden=true;
      panel.innerHTML='<div class="iv-film"><div><small data-el="speaker"></small><p data-el="line" aria-live="polite"></p></div><button data-do="skip">Bỏ qua ↵</button></div>';
      action('skip').focus({preventScroll:true});animate();
    }
    function endFilm(){
      if(!film||paused)return;
      const {id,after}=film;film=null;audio.clear();journal().mark(id);after();
    }
    function stance(value){
      if(level<12||paused||!['ask','hit'].includes(state))return;
      interruptHit();
      if(state!=='ask')return;
      match.stance(value);hud();staticScene=false;
      $('.fc-sl-controls input').focus({preventScroll:true});
    }
    function begin(){
      if(level===24&&!finale.data.seen[0])return movie(0,begin);
      if(level===18&&!war.data.seen[0])return movie(0,begin);
      if(level===23&&!war.data.seen[3])return movie(3,begin);
      if(level===12&&!souls.data.seen[0])return movie(0,begin);
      if(level===17&&!souls.data.seen[2])return movie(2,begin);
      const now=Date.now();
      const due=pool.filter(q=>q.card.nextReviewDate<=now);
      const later=pool.filter(q=>q.card.nextReviewDate>now);
      round=shuffle(due).concat(shuffle(later)).slice(0,count);
      queue=round.slice();retries=[];current=null;missed.clear();
      hp=total;hearts=5;remaining=duration;
      correct=attempts=speed=elapsed=0;event=null;
      action('pause').disabled=false;
      match=createMatch();reserved=null;loss=null;
      if(level===24)observed.start(match.battle,finale.data.won);
      if(level===24&&resumeFrom>1){
        hp=Math.ceil(total*config.gates[resumeFrom-2]);
        remaining=duration*(resumeFrom===3?.65:.3);
      }
      root.dataset.skill='';
      perfect=true;
      introDuration=seenIntros.has(level)?750:audio.tracks[level]*1000;
      if(liteMode())introDuration=Math.min(introDuration,1080);
      if(level===24&&match.battle.greeting)introDuration=Math.max(2800,introDuration);
      seenIntros.add(level);
      if(!stillMode()){
        state='intro';root.dataset.state=state;introStart=elapsed;audio.intro(introDuration);
        panel.innerHTML=`<div class="fc-sl-intro"><div><small>Chương ${level<4?'I':level<8?'II':level<12?'III':level<18?'IV':level===24?'VI':'V'} · ${config.place||'Thư viện cổ'}</small><h2>${config.name}</h2></div><button data-do="skip">Bỏ qua →</button></div>`;
        el('title').innerHTML=`<small>✦　CẤP ${level+1}　✦</small><b>${config.name}</b><span>${config.title||SilentCinematics.titles[level]}</span>`;
        el('title').hidden=level===24&&!!match.battle.greeting;
        action('skip').focus({preventScroll:true});
        hud();animate();
      }else play();
    }
    function play(){
      audio.combat(match.battle.phase);
      el('title').hidden=true;
      panel.innerHTML=`
        <div class="fc-sl-line"><small data-el="questionNo"></small><b data-el="seconds"></b></div>
        <div class="fc-sl-track"><i data-el="timer"></i></div>
        <div class="fc-sl-sentence" aria-live="polite" data-el="sentence"></div>
        <div class="fc-sl-controls">
          <button data-do="hint">Gợi ý</button>
          <input autocomplete="off" autocapitalize="off" spellcheck="false" aria-label="Từ còn thiếu" placeholder="Gõ từ còn thiếu…" maxlength="500">
          <button class="fc-sl-primary" data-do="submit">Đánh ↵</button>
        </div>
        <div class="fc-sl-msg" role="status" data-el="message"></div><button data-do="scene" hidden>Bỏ qua ↵</button>`;
      next();
      if(level===24&&match.battle.greeting&&stillMode())el('message').textContent='Observed · '+match.battle.greeting;
      animate();
    }
    function take(turn,exclude){
      if(retries.length && retries[0].after<=turn)return retries.shift().q;
      if(!queue.length){
        const eligible=round.filter(q=>!retries.some(r=>r.q.card===q.card));
        queue=shuffle(eligible.filter(q=>q!==exclude));
        // Keep the original refill order. Only omit an unanswered first half of a pair.
        if(turn===attempts && eligible.includes(exclude))queue.push(exclude);
      }
      return queue.shift();
    }
    function budget(q){
      const ms=(6000+600*q.letters.length)*config.pace;
      return level>=4?Math.max(4000,ms):ms;
    }
    function next(){
      if(level===24)audio.score(match.battle.phase);
      state='ask';root.dataset.state=state;
      match.prepare();
      action('scene').hidden=true;
      const standard=()=>take(attempts,current);
      current=match.select?match.select(retries,attempts,standard):reserved||standard();
      reserved=null;
      hinted=false;startTime=elapsed;
      const b=match.battle;
      limit=budget(current);
      if(match.budget)limit=match.budget(limit);
      if(b.counter)limit=Math.max(4000,limit*.7);
      if(b.link){
        if(b.link.part===1){
          reserved=take(attempts+1,current);
          limit=.85*(limit+budget(reserved));
        }else limit=b.link.left;
      }
      root.dataset.skill=b.counter?'counter':b.link?'link':'normal';
      if(level<12)b.warn=level<4 && (attempts+1)%3===2;
      el('questionNo').textContent='Cấp '+(level+1)+'  ·  '+(b.warn&&level<12?'Đang niệm chú · Đúng nhanh để phản đòn':match.describe());
      const gap=document.createElement('mark');gap.textContent='___';
      const q=(b.echo||b.key)&&question(current.card,current)||current;
      el('sentence').replaceChildren(q.parts[0],gap,q.parts[1]);
      el('sentence').scrollTop=0;
      el('message').textContent='';
      const input=$('.fc-sl-controls input');
      input.value='';input.maxLength=Math.max(500,current.term.length*2);
      input.readOnly=action('hint').disabled=action('submit').disabled=false;
      input.focus({preventScroll:true});
      hud();timer();
    }
    function hint(){
      if(hinted)return;
      hinted=true;perfect=false;
      const n=current.letters.length,meaning=current.card.vietnamese;
      el('message').textContent=(n>1?current.letters[0]+'… · ':'')+n+' ký tự'+
        (typeof meaning==='string' && meaning && !norm(meaning).includes(norm(current.term))?' · '+meaning:'')+' · 50 sát thương';
      action('hint').disabled=true;$('.fc-sl-controls input').focus();
    }
    function submit(timeout){
      const input=$('.fc-sl-controls input'),answer=norm(input.value);
      if(!timeout&&!answer){input.focus();return}
      const spent=elapsed-startTime;
      const ok=!timeout && answer===norm(current.term);
      timer();
      const base=ok?(hinted?50:spent<=limit*.4?150:100):0;
      const link=match.battle.link;
      if(link?.part===1){
        link.left=Math.max(0,limit-spent);
        if(timeout){queue.unshift(reserved);reserved=null}
      }
      const lostCombo=match.battle.combo;
      if(!ok)perfect=false;
      // Keep the visual pose until the strike lands, even though combat resolves now.
      const {armor,charge,phase,chains,beat,broken,echo}=match.battle;
      const before={armor,charge,phase,chains,beat,broken,echo,link:link?.part,
        echoSlot:echo?match.battle.words.lastIndexOf(current.term):-1};
      if(level>=12)match.battle.hearts=hearts;
      event=match.resolve(base,hinted,current.term,hp,total,timeout,current,limit-spent);
      if(level===24){
        observed.answer(match.battle,event,finale.data.misses.includes(current.card.id));
        finale.record(event,current,match.battle);
      }
      else if(level>=18)war.record(event,current);
      event.before=before;
      event.at=elapsed;event.letters=current.letters.slice(0,40);event.previousRatio=hp/total;
      const {damage}=event;
      event.lostCombo=lostCombo;
      Object.assign(event,match.spell?match.spell(event,ok&&damage>=hp,perfect):SilentSkills.choose(level,event,match.battle.combo,attempts+1,ok&&damage>=hp,perfect));
      if(level<12)SilentEvolution.advance(match.battle,event);
      // The eclipse and final sword replace the normal judgement cut-in.
      if(level===7&&(event.transition||event.kind==='dawn'))event.judgement=false;
      if(event.judgement&&!(level>=8&&level<12&&(event.transition||damage>=hp)))event.name+=' · Phán Quyết Thiên Giới';
      attempts++;
      input.readOnly=action('hint').disabled=action('submit').disabled=true;
      if(ok){
        hp=Math.max(0,hp-damage);correct++;speed+=spent;
        if(event.heal)hearts=Math.min(5,hearts+1);
        if(event.backlash)hearts--;
        if(level>=18&&level<24&&!hp)war.complete(level-18,match.battle.rescued);
        if(level>=12&&level<18)souls.record(match.battle,null,!hp,perfect&&hearts===5);
        if(level===7&&event.transition)event.scene=event.transition===2?'Hắc Nhật Giáng Lâm':'Diệt Thế Long Thần';
        const morph=level>=7&&(event.transition||event.cataclysm)&&!stillMode()&&hp&&hearts;
        const label=event.name+(event.break?(level>=18?[' · Chân Danh',' · Vỡ giáp!','',' · Vỡ gương',' · Mở khóa',' · Đứt neo'][level-18]:' · Vỡ giáp!'):event.paired?' · Liên kết hoàn tất!':'');
        // Reveal the next prompt immediately. First input may cut the recovery short.
        if(hp&&hearts&&!morph)next();
        else if(!hp&&level>=cleared){
          // The final blow earns the unlock, even if the player leaves during the cutscene.
          cleared=level+1;
          try{localStorage.setItem(storageKey,String(cleared))}catch{}
        }
        const warning=level>=18?(event.note?' · '+event.note:event.scene?' · '+event.scene:''):level>=12?(event.chained?' · Cần đúng không gợi ý':event.master?' · Làm chủ +30%':event.frenzy?' · Bóng chiếm quyền'+(event.backlash?' −1 ♥':''):event.guarded?' · Khiên':event.heal?' · +1 ♥':event.scene?' · '+event.scene:''):level>=8?(event.backlash?' · Sóng đánh −1 tim':event.scene?' · '+event.scene:''):match.battle.charge>=5?' · Sắp có sét!':event.transition===2?' · Nhật thực':match.battle.lastBreath?' · Sắp phun lửa!':event.transition===3?' · Lộ lõi mặt trời':'';
        const evolution=event.ascend&&hp?' · '+SilentEvolution.names[event.rank]:'';
        el('message').textContent=label+(damage?'  −'+damage+' HP':'')+warning+evolution;
        state=!hp?'win':!hearts?'miss':morph?'morph':'hit';
        const recovery=morph?(level===24?event.cataclysm?8500:SilentFinalMatch.shifts[event.transition]:level===7?3200:level===23?4400:level===11||level===17?3400:2450):!hearts?2000:
          Math.max(level===24&&event.form===5&&!stillMode()?1130:event.transition?1050:510,stillMode()?0:SilentEvolution.duration(event));
        phaseEnd=elapsed+(hp?recovery:(stillMode()?300:event.short?3100:config.end||SilentCinematics.defeatMs[level]));
        if(morph||!hp&&level>=7&&!stillMode()){
          event.sceneMs=phaseEnd-elapsed;
          action('scene').hidden=false;
          el('questionNo').textContent=morph?(event.cataclysm?'Observed · ':'Biến hình · ')+event.scene:level>=18?event.name:level===17?'Táng Thế Ma Pháp':level===11?'Vĩnh Hằng Thánh Thư':level===7?'Bình Minh Khởi Nguyên':'Kết liễu';
          el('seconds').textContent='';
        }
      }else{
        if(!event.guarded)hearts--;
        if(level>=12&&level<18)souls.record(match.battle,current.card.id,false,false);
        missed.set(current.card.id,current);pending.add(current.card.id);
        if(level>=8)queue=queue.filter(q=>q.card!==current.card);
        retries.push({q:current,after:attempts+3});
        el('message').textContent=(timeout?'Hết giờ! ':'Chưa đúng. ')+'Đáp án là '+current.term+(event.guarded?' · Khiên đỡ đòn':'');
        state='miss';phaseEnd=elapsed+2000;
        if(level===24&&!hearts){
          const reason=timeout?(answer?'late':'silence'):'wrong';
          loss=observed.lose(match.battle,reason,hp/total,current.term);
        }
      }
      root.dataset.state=state;hud();staticScene=false;
      audio.answer(event,!hp,!hearts);
      if(state==='hit')el('turn').textContent='Lượt '+(attempts+1)+(match.battle.combo>=2?'  ·  ×'+match.battle.combo:'');
    }
    function executeLoss(){
      // A battle timeout never submits an extra card. A fatal miss was
      // already recorded when the last heart fell, before its 2 s feedback.
      loss??=observed.lose(match.battle,'clock',hp/total,'');
      save();
      if(stillMode()){finish(false);return}
      state=root.dataset.state='execution';executionStart=elapsed;spoken=-1;
      event=null;staticScene=false;
      panel.innerHTML='<div class="iv-film vi-execution"><div aria-live="polite"><small data-el="speaker"></small><p data-el="line"></p></div><button data-do="skip">Bỏ qua ↵</button></div>';
      hud();audio.execution(loss);action('skip').focus({preventScroll:true});
    }
    function repaintLoss(healed){
      if(level===24&&state==='result'&&loss)draw(0,hp/total,0,null,true,true,{defeat:loss,healed});
    }
    function finish(won){
      audio.clear();
      state='result';root.dataset.state=state;
      action('pause').disabled=true;save();
      if(won&&level===24&&!finale.data.seen[1])return movie(1,()=>summary(true));
      if(won&&[18,20,23].includes(level)){
        const id=level===18?1:level===20?2:4;
        if(!war.data.seen[id])return movie(id,()=>summary(true));
      }
      if(won&&(level===14||level===17)){
        const id=level===14?1:3;
        if(!souls.data.seen[id])return movie(id,()=>summary(true));
      }
      if(won && (level===7||level===11)){
        state='dawn';root.dataset.state=state;
        panel.innerHTML=level===11?
          '<div class="fc-sl-intro"><div><small>Chương III hoàn thành</small><h2>Biển sao ký ức</h2><p>Không một từ ngữ nào thực sự biến mất, chừng nào vẫn còn người nhớ đến nó.</p></div><button class="fc-sl-primary" data-do="summary">Xem kết quả →</button></div>':
          '<div class="fc-sl-intro"><div><small>Chương II hoàn thành</small><h2>Bình minh đã trở lại.</h2><p>Nhưng dưới đáy đại dương, những ký ức bị lãng quên đang thức giấc.</p></div><button class="fc-sl-primary" data-do="summary">Xem kết quả →</button></div>';
        hud();paint(true);action('summary').focus({preventScroll:true});return;
      }
      summary(won);
    }
    function summary(won){
      state='result';root.dataset.state=state;
      $('.v-gauge').hidden=$('.iv-gauge').hidden=true;
      const advance=won && level+1<levels.length;
      panel.innerHTML=`<div class="fc-sl-result"><div>
        <h2>${won?(level===24?'Thư Viện Câm Lặng · Hết':level===23?'Tông Đô đã gục · 01 / 12':level===17?'Bán Thần · Đã định vị nhân giới':level===11?'Vực thẳm đã được giải phóng!':level===3?'Thư viện đã được giải cứu!':level===7?'Pháo đài đã được giải phóng!':advance?'Chiến thắng!':'Pháo đài đã được giải phóng!'):(hearts?'Hết giờ trận':'Đã hết tim')}</h2>
        ${level===24?'<p>'+SilentFinalMatch.forms[match.battle.rank-1]+(won&&match.battle.from===1?' · ◆ Trọn một hành trình':'')+'</p>':level>=18?'<p>'+match.battle.rescued+' linh hồn được cứu'+(won?' · Kỷ vật · '+SilentDivinity.relics[level-18][0]:'')+'</p>':level>=12?'<p>◆ +'+match.battle.earned+' mảnh'+(won?' · '+SilentHellMatch.skills[level-11]:'')+'</p>':''}
        <p>${attempts?Math.round(correct/attempts*100):0}% chính xác (${correct}/${attempts}) · ${correct?(speed/correct/1000).toFixed(1)+' giây/câu đúng':'Chưa có câu đúng'}</p>
        </div><div class="fc-sl-buttons">${level===24&&!won?finale.resume():''}<button data-do="retry">Đấu lại</button>
        <button class="fc-sl-primary" data-do="${advance?'advance':'levels'}">${advance?'Cấp '+(level+2)+' →':'Chọn cấp'}</button></div></div>
        <h3>${missed.size?'Từ cần ôn lại':'Không có từ sai'}</h3><ul></ul>`;
      if(level===24&&!won&&loss)SilentRewriteFate.panel(panel,loss,finale.data.checkpoint);
      for(const q of missed.values()){
        const item=document.createElement('li');
        const b=document.createElement('b');b.textContent=q.term;
        item.append(b,'  '+(q.card.vietnamese||''));$('ul').append(item);
      }
      hud();paint(true);
      if(level===24&&won)draw(61500,1,0,null,true,true,{film:1});
      if(level===23&&won)draw(17600,1,0,null,true,true,{film:4});
      if(level===17&&won)draw(30100,1,0,null,true,true,{film:3});
      action(advance?'advance':'retry').focus({preventScroll:true});
      if(level===24&&loss)repaintLoss(false);
    }
    function timer(){
      const fraction=Math.max(0,1-(elapsed-startTime)/limit);
      const seconds=el('seconds'),label=(fraction*limit/1000).toFixed(1)+' s';
      if(seconds.textContent!==label)seconds.textContent=label;
      el('timer').style.transform='scaleX('+fraction+')';
      el('timer').classList.toggle('urgent',fraction<.25);
    }
    function tick(now){
      const delta=Math.max(0,now-previous);previous=now;
      elapsed+=delta;
      if(film){
        if(elapsed-film.start>=story().length(film.id))endFilm();
        return;
      }
      if(state==='ready'||state==='result'||state==='dawn')return;
      if(state==='execution'){
        if(stillMode()||elapsed-executionStart>=loss.duration)finish(false);
        return;
      }
      if(state==='intro'){
        if(stillMode()||elapsed-introStart>=introDuration)play();
        return;
      }
      if(level===24&&state==='morph'&&elapsed-event.at>=event.sceneMs*.45){
        audio.score(match.battle.phase);
      }
      if(state==='ask'){
        remaining=Math.max(0,remaining-delta);
        if(!remaining){if(level===24)executeLoss();else finish(false);return}
      }
      if(state==='ask' && elapsed-startTime>=limit)submit(true);
      if(state!=='ask' && elapsed>=phaseEnd){
        if(level===24&&!hearts&&state!=='win'){executeLoss();return}
        if(state==='win'||!hearts||!remaining){finish(state==='win');return}
        if(state==='hit')unlock();else next();
      }
    }
    function unlock(){
      state='ask';root.dataset.state=state;
      startTime=elapsed;staticScene=false;
    }
    function paint(force,stamp=performance.now()){
      const lite=document.body.classList.contains('perf-lite')||document.body.classList.contains('theme-optimized');
      const still=motion.matches||document.body.classList.contains('theme-optimized');
      // Follow rAF timestamps. Carry fractional frame time through refresh jitter,
      // but never replay missed frames or let rendering advance the game clock.
      const step=1000/(lite?30:60);
      if(!force&&stamp+1<nextPaint)return;
      nextPaint=force||stamp-nextPaint>=step?stamp+step:nextPaint+step;
      if(film){
        const ms=elapsed-film.start;
        const cue=story().cue(film.id,ms);
        if(film.row!==cue){
          film.row=cue;el('speaker').textContent=cue[1];el('line').textContent=cue[2];
          if(cue[3])audio.scene(cue[3]);
        }else if(still&&!force)return;
        draw(still?cue[0]:ms,1,0,null,still,lite,{film:film.id});
        return;
      }
      if(level===24&&loss&&state==='result'){repaintLoss(false);return}
      if(state==='execution'){
        const ms=elapsed-executionStart;
        const cue=SilentDivineExecution.cue(loss,SilentDivineExecution.progress(loss,ms));
        if(spoken!==cue.index){
          spoken=cue.index;
          el('speaker').textContent=cue.speaker;el('line').textContent=cue.line;
        }
        draw(ms,hp/total,0,null,false,lite,{execution:loss});return;
      }
      if(state==='ask')timer();
      if(el('clock').textContent!==clock(remaining))el('clock').textContent=clock(remaining);
      const entry=state==='intro'?Math.min(1,(elapsed-introStart)/introDuration):1;
      if(state==='intro')el('title').style.opacity=Math.min(1,Math.max(0,(entry-.52)*6));
      if(state==='miss'||event?.backlash&&hearts<5){
        const heart=el('hearts').children[hearts];
        const d=(elapsed-event.at)/1000-event.contact;
        if(heart)heart.className=!still&&d<.47?(d<0?'full':d<.05?'white':d<.16?'crack':'split'):'';
        if(heart)heart.style.setProperty('--fall',Math.max(0,Math.min(1,(d-.16)/.31)));
      }
      if(still && staticScene && !force)return;
      draw(elapsed,total?hp/total:1,state==='ask'?(elapsed-startTime)/limit:0,event,still,lite,
        {...match.battle,hearts,entry,
         echoSlot:match.battle.echo&&current?match.battle.words.lastIndexOf(current.term):-1,
         freezeAt:state==='ask'?(startTime+limit*.74)/1000:null,morph:state==='morph',typed:$('.fc-sl-controls input')?.value.length||0,asking:state==='ask',
         lost:state==='result'&&hp>0});
      staticScene=still;
    }
    function loop(stamp){
      if(paused||state==='result'||state==='dawn'||state==='closed')return;
      const wasFilm=film,wasIntro=state==='intro';
      tick(performance.now());
      if(wasFilm!==film||state==='result'||state==='dawn'||(wasIntro&&state==='ask'))return;
      paint(false,stamp);frame=requestAnimationFrame(loop);
    }
    function animate(){
      cancelAnimationFrame(frame);
      previous=performance.now();paint(true);
      frame=requestAnimationFrame(loop);
    }
    function pause(){
      if(paused||state==='result'||state==='ready'||state==='dawn')return;
      tick(performance.now());
      if(state==='result'||state==='dawn'||state==='ready')return;
      paused=true;audio.pause();cancelAnimationFrame(frame);cover.hidden=false;
      panel.inert=$('header').inert=true;action('resume').focus();
    }
    function resume(){
      if(!paused||document.hidden)return;
      paused=false;audio.resume();cover.hidden=true;panel.inert=$('header').inert=false;
      (action('skip')||$('.fc-sl-controls input')).focus();animate();
    }
    function skipScene(){
      if(paused||level<7)return;
      audio.cut();
      if(state==='execution'){finish(false);return}
      if(state==='win'){elapsed=phaseEnd;finish(true)}
      else if(state==='morph'){event=null;next();animate()}
    }
    function interruptHit(){
      if(!paused&&state==='hit'){
        tick(performance.now());
        if(state==='hit'){
          if(event.transform||event.judgement){event=null;audio.cut()}
          unlock();
        }
      }
    }
    root.addEventListener('beforeinput',e=>{if(!mixer.open)interruptHit()},opts);
    root.addEventListener('input',()=>{if(!mixer.open){interruptHit();staticScene=false}},opts);
    function answer(kind){
      interruptHit();
      if(paused||state!=='ask')return;
      tick(performance.now());
      if(state==='ask')kind==='hint'?hint():submit(false);
    }
    for(const type of ['pointerover','pointerout','focusin','focusout']){
      panel.addEventListener(type,e=>{
        if(!loss||state!=='result'||!e.target.closest('[data-do="retry"]'))return;
        repaintLoss(type==='pointerover'||type==='focusin'&&e.target.matches(':focus-visible'));
      },opts);
    }
    root.addEventListener('click',e=>{
      const btn=e.target.closest('[data-do]');
      if(!btn||btn.disabled)return;
      switch(btn.dataset.do){
        case 'sound': openMixer();break;
        case 'mixClose': mixer.close();break;
        case 'exit': hooks.exit();break;
        case 'level': if(+btn.dataset.index<=cleared){ready(+btn.dataset.index);audio.ui()}break;
        case 'checkpoint': if(level===24&&finale.data.checkpoint){resumeFrom=finale.data.checkpoint;begin()}break;
        case 'start': case 'retry': resumeFrom=1;begin();break;
        case 'skip': if(film)endFilm();else if(state==='intro')play();else if(state==='execution')skipScene();break;
        case 'film': movie(+btn.dataset.iv,()=>ready(level));break;
        case 'stance': stance(+btn.dataset.iv);break;
        case 'upgrade': souls.buy(+btn.dataset.iv);el('forge').innerHTML=souls.menu(cleared);audio.ui();break;
        case 'summary': summary(true);break;
        case 'scene': skipScene();break;
        case 'advance': ready(level+1);break;
        case 'levels': ready(level);break;
        case 'hint': case 'submit': answer(btn.dataset.do);break;
        case 'pause': pause();break;
        case 'resume': resume();break;
      }
    },opts);
    root.addEventListener('keydown',e=>{
      if(mixer.open||e.isComposing||e.keyCode===229)return;
      if(!paused&&film&&e.key==='Enter'){e.preventDefault();if(!e.repeat)endFilm();return}
      if(!paused&&level>=12&&e.target.matches('input')&&['ArrowUp','ArrowDown'].includes(e.key)){
        e.preventDefault();if(!e.repeat)stance(e.key==='ArrowUp'?1:-1);return;
      }
      if(!paused&&level>=7){
        if(e.key==='Enter'&&(state==='win'||state==='morph'||state==='execution')){
          e.preventDefault();if(!e.repeat)skipScene();return;
        }
        if(e.target.matches('input')&&(state==='ask'||state==='hit')&&match.battle.mode==='pair'&&
          (e.key==='ArrowUp'||e.key==='ArrowDown')){
          e.preventDefault();interruptHit();
          if(state==='ask'&&match.aim(Number(e.key==='ArrowDown'))){
            el('questionNo').textContent='Cấp '+(level+1)+' · '+match.describe();hud();staticScene=false;
          }
          return;
        }
      }
      if(!paused && state==='intro' && e.key==='Enter'){
        e.preventDefault();if(!e.repeat)play();return;
      }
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
      state='closed';audio.destroy();mixer.close();save();root.remove();
    }};
  }
  return {mount};
})();
