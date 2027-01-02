/* The palace owns no clock. One call to resolve per answer, even during Rewind. */
const SilentFinalMatch=(()=>{
  'use strict';
  const titles=['Vị vua trên ngai vàng','Một nghìn tương lai','Thần của sự cân bằng','Kẻ nuốt chửng những thế giới','Tương lai cuối cùng'];
  const forms=['Bán Thần Ẩn Danh','Thiên Khải Lưu Trữ','Kẻ Không Thể Được Viết Trước'];
  const level={name:'Observed',title:'Đấng Quan Sát Vạn Khả Thể',place:'Vương Điện',life:360,seconds:30,count:15,
    pace:.55,story:'Đổi thế để phá dự đoán. Trả lại tên cho những thế giới bị giam trong Vương Điện.',
    gates:[.8,.6,.4,.15],phases:titles.slice(1),end:26000};
  const armorStops=[[13,11,10],[8,6,5],[2,0]];
  const shifts=[0,0,5000,6000,7000,14000];
  const cap=n=>Math.max(0,Math.min(100,n));
  const count=n=>Number.isSafeInteger(n)&&n>=0?n:0;
  const stanceName=n=>n===1?'↑':n===-1?'↓':'thường';
  function open(key){
    const id=key+':vi';
    let saved;
    try{saved=JSON.parse(localStorage.getItem(id))}catch{}
    const data={seen:[0,1,2].map(i=>!!saved?.seen?.[i]),misses:Array.isArray(saved?.misses)?saved.misses.slice(-64):[],
      checkpoint:[3,5].includes(saved?.checkpoint)?saved.checkpoint:0,won:!!saved?.won,whole:!!saved?.whole,
      correct:count(saved?.correct),turns:count(saved?.turns)};
    const save=()=>{try{localStorage.setItem(id,JSON.stringify(data))}catch{}};
    function record(e,q,b){
      data.turns++;
      if(e.ok)data.correct++;
      else data.misses=data.misses.filter(x=>x!==q.card.id).concat(q.card.id).slice(-64);
      if(e.transition===3||e.transition===5)data.checkpoint=Math.max(data.checkpoint,e.transition);
      if(e.ultimate){data.won=true;if(b.from===1)data.whole=true}
      save();
    }
    function resume(){
      return data.checkpoint?'<button data-do="checkpoint">Từ phase '+data.checkpoint+' · 5 tim</button>':'';
    }
    function menu(cleared){
      const replay=['Tế Đàn Asterion','Một năm sau','Vô Tự Thiên Thư'];
      return '<div class="vi-log">'+resume()+'<details><summary>Hồ sơ hành trình · '+cleared+'/25</summary>'+
        '<p>Chương VI · '+data.correct+'/'+data.turns+' lượt đúng · '+data.misses.length+' thẻ từng sai trong nhật ký</p>'+
        '<p>'+(data.whole?'◆ Trọn một hành trình · Thắng từ đầu':'◇ Thắng từ phase 1 để nhận huy hiệu')+'</p>'+
        '<p>Điểm lưu sau phase 2 và 4. Khi tiếp tục, bạn có 5 tim và thời gian tương ứng với phần trận còn lại. ↑ tăng lực, ↓ tăng Nhân tính, nhấn lại để về thế thường.</p>'+
        '<p>Nếu lệch trên 18 điểm, dùng thế đối diện để lấy lại cân bằng. Lệch trên 28 điểm trong phase 3 sẽ khóa phép Chương III. Hai lượt đúng sau khi ổn định sẽ mở lại phép.</p>'+
        '<p>Phase 2 cần phá ba gương. Phase 3 cần ba câu cân bằng. Phase 4 cần phá bốn cụm mắt. Các mốc này đều cần câu đúng không gợi ý. Phase 5 cần ít nhất 8 câu đúng để phá ba lớp giáp. Đúng nhanh khi có cảnh báo để phản đòn.</p></details>'+
        '<div class="iv-replay">'+replay.map((name,j)=>j&&cleared<25?'':'<button data-do="film" data-iv="'+j+'">'+name+'</button>').join('')+'</div></div>';
    }
    return {data,record,resume,menu,mark(i){data.seen[i]=true;save()}};
  }
  function encounter(history,from=1){
    const b={from,phase:from,rank:from===5?3:from===3?2:1,stance:0,prior:null,turns:0,combo:0,words:[],
      mirrors:0,balance:0,eyes:0,locks:0,divine:from===1?25:65,human:from===1?25:65,echo:false,layerHits:0,stage:0,duelTurn:0};
    const memory=history.slice(),used=new Set();
    const arsenal=SilentObservedArsenal.deck();
    function prepare(){
      if(b.phase===5)b.art=arsenal(b.duelTurn);
      b.stance=0;b.warn=b.turns%3===1||b.phase===5&&b.turns%2===0;
      b.echo=b.phase===2&&b.mirrors<3;
    }
    function select(retries,turn,standard){
      if(retries[0]?.after<=turn)return retries.shift().q;
      if(b.echo){
        const q=memory.find(a=>!used.has(a.card)&&!retries.some(r=>r.q.card===a.card));
        if(q){used.add(q.card);return q}
      }
      return standard();
    }
    function describe(){
      if(b.phase===1)return b.prior==null?'Đổi thế để tránh dự đoán':'Đã đoán '+stanceName(b.prior)+' · Đổi thế';
      if(b.phase===2)return 'Gương '+b.mirrors+'/3 · Không gợi ý';
      if(b.phase===3){
        const d=b.divine-b.human;
        return 'Cân bằng '+b.balance+'/3 · '+(Math.abs(d)>18?(d>0?'↓ Tăng Nhân tính':'↑ Tăng Thần tính'):'Đúng không gợi ý');
      }
      if(b.phase===4)return 'Thần nhãn '+b.eyes+'/12 · Đúng không gợi ý';
      return ['Thần Khải','Vỡ Giáp','Thần Tàn'][b.stage]+' · '+Math.min(armorStops[b.stage].length,b.layerHits)+'/'+armorStops[b.stage].length+' · '+SilentObservedArsenal.title(b.art);
    }
    function resolve(base,hint,term,hp,total,timeout,q){
      const ok=base>0,clean=ok&&!hint,fast=base===150,phase=b.phase,stance=b.stance;
      const read=!hint&&phase===1&&b.prior===stance,reflect=fast&&b.warn&&!read;
      const e={base,ok,hint,fast,term,stance,form:phase,rank:b.rank,reflect,move:b.turns%[0,3,4,3,4,4][phase],
        prior:{eyes:b.eyes,mirrors:b.mirrors,balance:b.balance},warning:b.warn,contact:phase===5?.54:.81};
      if(phase===5){
        e.art=b.art??arsenal(b.duelTurn);e.stage=b.stage;e.turn=b.duelTurn++;e.hpBefore=hp/total;
      }
      b.turns++;b.combo=ok?b.combo+1:0;b.prior=stance;
      if(!ok){
        if(!memory.includes(q))memory.push(q);
        e.kind='miss';return e;
      }
      b.words.push(term);
      if(clean){
        const d=b.divine-b.human;
        b.divine=cap(b.divine+5+(stance===1?14:stance===-1?-4:d>0?-6:0));
        b.human=cap(b.human+5+(stance===-1?14:stance===1?-4:d<0?-6:0));
        if(phase===2)b.mirrors=Math.min(3,b.mirrors+1);
        if(phase===3){
          const gap=Math.abs(b.divine-b.human);
          if(gap<=18)b.balance=Math.min(3,b.balance+1);
          b.locks=gap>28?2:Math.max(0,b.locks-1);
        }
        if(phase===4)b.eyes=Math.min(12,b.eyes+3);
      }
      let skill=hint?0:reflect?4:stance===-1?6:stance===1&&b.combo%3===0?5:
        b.combo>0&&b.combo%5===0?8:b.combo%4===0?7:b.combo%3===0?2:fast?3:1;
      if(phase===5&&!hint)skill=reflect?4:b.combo%2?8:2;
      if(b.locks&&skill>5)skill=1;
      const [name,,kind,contact]=SilentWarMatch.techniques[skill];
      Object.assign(e,{skill,name,kind,contact});
      // Existing abilities, shown as variants of the same resolved answer.
      if(clean){
        if(phase===3&&b.balance===2&&e.prior.balance===1)e.awakening=2;
        if(phase===4&&b.eyes===9&&e.prior.eyes===6)e.awakening=3;
        if(phase===5&&e.stage===0&&b.layerHits===0)e.awakening=1;
      }
      const factor=hint?1:(stance===1?1.18:1)*(1+.1*(b.rank-1))*(read?.73:1);
      e.damage=Math.round((base+(reflect?40:0))*factor);
      e.note=read?'Đã bị đoán thế':reflect?'Phản đòn':b.locks?'Khóa phép III · '+b.locks:'';
      if(phase===5){
        // Integer floors are exact even for small decks. Slow hits can extend a stanza.
        const stops=armorStops[b.stage];
        const stop=stops[Math.min(b.layerHits++,stops.length-1)];
        e.damage=Math.min(e.damage,Math.max(0,hp-Math.ceil(total*stop/100)));
        const left=hp-e.damage;
        e.contact=reflect?.55:fast?.46:.52;
        e.hpAfter=left/total;
        if(clean&&e.stage>0&&b.layerHits===1)e.awakening=e.stage===1?2:3;
        if(b.stage<2&&left<=Math.ceil(total*(b.stage?5:10)/100)){
          e.sunder=true;b.stage++;b.layerHits=0;
          e.note=b.stage===1?'Vỡ giáp':'Thần tàn';
          if(b.stage===2){e.cataclysm=true;e.scene='Chung Kết Vạn Khả Thể'}
        }
      }
      // Don't advance a health gate until its clean-answer objective is met.
      const sealed=phase===2&&b.mirrors<3||phase===3&&b.balance<3||phase===4&&b.eyes<12;
      const floor=Math.ceil(total*(level.gates[phase-1]||0));
      if(hp-e.damage<=floor){
        e.damage=Math.max(0,hp-floor);
        if(sealed)e.note=describe();
        else if(phase<5){
          e.transition=++b.phase;e.scene=titles[b.phase-1];b.locks=0;
          if(b.phase===3||b.phase===5)b.rank++;
          e.note=b.phase===3||b.phase===5?forms[b.rank-1]:e.scene;
        }else Object.assign(e,{name:'Vô Tự Thiên Thư',skill:null,kind:'eternal',ultimate:true,contact:21.35,note:''});
      }
      return e;
    }
    return {battle:b,prepare,select,describe,resolve,spell:()=>({}),stance:v=>{b.stance=b.stance===v?0:v}};
  }
  function hud(root,b){
    const ui=root.querySelector('.v-gauge');
    ui.hidden=!['ask','hit','miss'].includes(root.dataset.state);
    ui.dataset.ready=b.warn;
    ui.querySelector('span').textContent=b.locks?'Khóa III':b.warn?'Phản đòn':'◆'.repeat(b.rank)+'◇'.repeat(3-b.rank);
    for(const button of ui.querySelectorAll('button')){
      const value=+button.dataset.iv,n=value===1?b.divine:b.human;
      button.disabled=root.dataset.state==='miss';button.setAttribute('aria-pressed',value===b.stance);
      button.querySelector('b').textContent=n;
      button.querySelector('i').style.transform='scaleX('+n/100+')';
    }
  }
  return {level,forms,titles,shifts,open,encounter,hud};
})();
