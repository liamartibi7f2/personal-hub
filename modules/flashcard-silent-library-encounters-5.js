/* Asterion. One resolution per submitted word. The camera never advances a fight. */
const SilentWarMatch=(()=>{
  'use strict';
  const levels=[
    ['Đứa trẻ bị đánh cắp','Elyra','Sân trường đổ nát',160,.66,[.55],['Những sợi dây trời'],'Khôi phục ba mảnh Chân Danh bằng ba câu đúng không gợi ý để cứu Mai.'],
    ['Người gác chuông','Bellgrim','Đại lộ Thánh Chuông',172,.63,[.52],['Đại chung thức tỉnh'],'Mỗi ba lượt, đúng nhanh để phản âm. Phản ba lần phá giáp đồng.'],
    ['Pháo đài biết đi','Vardras','Cầu sơ tán',188,.61,[.69,.34],['Thành quách sụp đổ','Trái tim chiến tranh'],'Đúng nhanh phá đại bác. Hai câu đúng liên tiếp dựng khiên. Nếu cầu sập, dùng ↓ và đúng để sửa.'],
    ['Thiên sứ giả mạo','Seraphiel','Thánh đường lơ lửng',198,.59,[.66,.32],['Mặt nạ sáu mảnh','Thiên thần nghịch đảo'],'Boss kháng phép vừa nhận. Đổi giữa ↑ Nén lực, ↓ Feeling và đòn thường để phá gương.'],
    ['Kẻ thu hoạch nhân danh','Azrakel','Tầng mây đứt gãy',212,.57,[.7,.35],['Xóa bỏ','Kẻ Lưu Trữ giả'], 'Nhớ lại từ từng sai. Từ phase 2, ba lần đúng không gợi ý trong lượt ký ức sẽ giải phong ấn.'],
    ['Tông Đô thứ nhất','Tông Đô · 100 m','Đỉnh tháp chuông',238,.55,[.75,.5,.2],['Khai sinh tai họa','Thư viện linh hồn','Ý chí của Observed'],'Phá ba neo bằng câu đúng không gợi ý. Ở phase cuối, cân bằng hai nguồn ≥85, chọn ↓ và đúng không gợi ý để phá Sắc Lệnh.']
  ].map(([name,title,place,life,pace,gates,phases,story],i)=>({name,title,place,life,pace,gates,phases,story,count:15,seconds:i===5?18:14,end:i===5?8100:3250}));
  // Existing techniques only, grouped by the chapter where they first appeared.
  // Neither the deck's highest clear nor a trophy can grant combat power here.
  const techniques=[
    ['Đạn Mực','Gợi ý hoặc Dư chấn','ink',.24],
    ['Cổ Ngữ Kích','Đúng thường','rune',.29],
    ['Thiên Kiếm','Chuỗi 5 câu đúng','blade',.39],
    ['Thần Thương Tinh Tú','Đúng nhanh','pierce',.30],
    ['Khúc Xạ','Đúng nhanh đúng lúc phản đòn','counter',.42],
    ['Thiên Không Trảm','↑ và chuỗi 3 câu đúng','blade',.35],
    ['Thủy Ấn','↓ và đúng không gợi ý','ink',.33],
    ['Tinh Tú Giao Hưởng','Cả hai nguồn đạt 60, mỗi 4 câu đúng','barrage',.38],
    ['Song Kiếm Nhật Nguyệt','Vô Tích và chuỗi 5 câu đúng','blade',.45]
  ];
  const spells=techniques.map(row=>row[0]);
  function technique(b,e,over){
    if(!e.ok)return -1;
    if(e.hint||over)return 0;
    if(e.refract)return 4;
    if(!b.locks){
      if(b.perfected&&b.combo%5===0)return 8;
      if(b.divine>=60&&b.human>=60&&(e.awaken||b.combo%4===0))return 7;
      if(e.stance===-1)return 6;
    }
    if(e.stance===1&&b.combo%3===0)return 5;
    if(b.combo%5===0)return 2;
    return e.fast?3:1;
  }
  const mirror=['thường','Nén lực','Feeling'];
  const clamp=x=>Math.min(100,Math.max(0,x));
  function encounter(level,total,_cleared,history){
    const i=level-18,cfg=levels[i];
    const b={phase:1,turns:0,combo:0,words:[],human:20,divine:20,stance:0,excess:0,shield:0,
      parts:0,bells:0,bridge:4,guns:3,mirror:-1,locks:0,rescued:0,perfected:false,scars:[]};
    const archive=[],past=history.slice(),missed=new Set(history.map(q=>q.card)),rescued=new Set();
    let regularMoves=0;
    function prepare(){
      const turn=b.turns+1;
      b.stance=0;
      b.bell=i===1&&turn%3===0;
      b.shell=i===2&&(b.guns>0||b.phase===3)&&turn%(b.phase===3?2:3)===0;
      b.echo=(i===4&&(turn%2===0||b.locks>0))||(i===5&&b.phase===3);
      b.prism=i===0&&b.phase===2&&turn%3===0||i===4&&b.echo||i===5&&b.phase===1&&b.parts<3;
      b.warn=b.bell||b.shell||(i===3&&b.phase===3&&turn%3===0)||(i===5&&b.phase===2&&turn%2===0);
    }
    function select(retries,turn,standard){
      if(retries[0]?.after<=turn)return retries.shift().q;
      if(b.echo){
        const free=q=>!retries.some(v=>v.q.card===q.card)&&q.card!==archive.at(-1)?.card;
        const n=past.findIndex(free);
        if(n>=0)return past.splice(n,1)[0];
        const a=archive.filter(free);
        if(a.length)return a[Math.max(0,a.length-3)];
      }
      return standard();
    }
    function describe(){
      if(i===0)return 'Chân Danh '+b.parts+'/3 · '+(b.prism?'Nhanh để phản tơ':'Đúng không gợi ý');
      if(i===1)return (b.bell?'Chuông! Đúng nhanh':'Chuông sau '+(3-b.turns%3)+' lượt')+' · Phản âm '+b.bells+'/3';
      if(i===2)return 'Cầu '+b.bridge+'/4 · '+(!b.bridge?'↓ Sửa cầu':b.shell?'Pháo kích · Đúng nhanh':'Pháo '+b.guns+'/3');
      if(i===3)return (b.mirror<0?'Gương trắng':'Kháng '+mirror[b.mirror])+(b.warn?' · Đúng nhanh để phản':' · Đổi thế');
      if(i===4)return (b.echo?'Ký ức · Không gợi ý':'Thu hoạch')+(b.locks?' · Khóa '+b.locks+'/3':'');
      if(b.phase===1)return 'Neo trời '+b.parts+'/3 · Đúng không gợi ý';
      if(b.phase===2)return b.warn?'Bọc rơi · Phản đòn nhanh':'Sơ tán trên không';
      if(b.phase===3)return 'Trả tên · Nhớ lại không gợi ý';
      return b.perfected?'Sắc Lệnh đã vỡ':'↓ Feeling · Đúng không gợi ý · Cần 85 / 85';
    }
    function resolve(base,hint,term,hp,maxHp,timeout,q){
      const ok=base>0,clean=ok&&!hint,fast=base===150,over=b.excess>0,mode=over?1:b.stance;
      const reflect=fast&&b.warn,kind=mode===-1?2:mode===1?1:0,repeat=missed.has(q.card);
      const e={base,ok,fast,hint,reflect,form:b.phase,contact:ok?.34:[.66,.79,.83,.72,.76,.88][i],stance:mode,term,warning:b.warn};
      // Freeze the cast before prepare() queues the next word. No new rolls.
      e.prior={guns:b.guns,bridge:b.bridge,parts:b.parts,locks:b.locks,mirror:b.mirror,bells:b.bells};
      // Cycle non-warning moves independently of a two- or three-turn alarm.
      e.move=b.warn?0:1+(regularMoves++%3);
      e.recall=b.echo;
      // Additional opportunities to redirect a spell are cosmetic. Only the
      // original warning windows grant the +40 counter and resource bonus.
      e.refract=fast&&!hint&&!over&&(reflect||b.prism);
      if(!ok&&!b.shield){
        b.scars.push({move:e.move,phase:b.phase,turn:b.turns});
        if(b.scars.length>5)b.scars.shift();
      }
      b.turns++;b.combo=ok?b.combo+1:0;
      if(ok){
        b.words.push(term);
        const old=archive.indexOf(q);if(old>=0)archive.splice(old,1);
        archive.push(q);
      }else missed.add(q.card);
      if(over)b.excess--;
      if(i===1&&reflect&&b.bells<3)e.break=++b.bells===3;
      if(i===2){
        if(fast&&b.guns)b.guns--;
        if(b.shell&&!ok)b.bridge=Math.max(0,b.bridge-1);
        if(ok&&mode===-1)b.bridge=Math.min(4,b.bridge+1);
      }
      if(i===4&&b.locks&&clean&&b.echo){b.locks--;e.break=true}
      if(clean&&!over){
        b.human=clamp(b.human+(mode===1?1:mode===-1?20:10)+(repeat?12:0));
        b.divine=clamp(b.divine+(fast?11:6)+(mode===1?16:mode===-1?2:0)+(reflect?8:0));
        if(repeat)missed.delete(q.card);
        if((mode===-1||b.echo)&&!rescued.has(q.card)){rescued.add(q.card);b.rescued++}
        if((i===0||i===5&&b.phase===1)&&b.parts<3){b.parts++;e.break=true}
        if(b.divine===100&&b.human<30){b.excess=2;e.frenzy=true}
        if(b.human>=85&&b.divine>=85&&mode===-1&&!b.locks&&!b.perfected&&(i!==5||b.phase===4)){
          b.perfected=true;e.awaken=true;
        }
      }
      if(over&&!b.excess){b.divine=50;b.human=Math.max(30,b.human)}
      if(!ok&&b.shield){e.guarded=true;b.shield=0}
      if(clean&&!over&&(i===2&&b.combo%2===0||b.human>=60&&b.combo%4===0))b.shield=1;
      if(clean&&b.human===100&&b.hearts<5&&!b.healed&&!over){e.heal=true;b.healed=true}
      const resist=i===3&&kind===b.mirror;
      if(i===3&&ok){e.break=!resist&&b.mirror>=0;b.mirror=kind}
      const skill=technique(b,e,over);
      const mastered=clean&&!over&&b.perfected&&(e.awaken||b.combo%5===0);
      const power=1+(mode===1?.18:0)+(b.divine>=60?.12:0)+(over?.25:0)+(b.perfected?.18:0);
      const armor=resist?.7:i===1&&b.bells<3?.84:i===2&&!b.bridge?.65:b.locks?.81:1;
      e.damage=Math.round((base+(reflect?40:0)+(e.break?18:0)+(mastered?50:0))*power*armor);
      e.note=e.frenzy?'Dư chấn · Khóa cứu rỗi 2 lượt':e.awaken?'Vô Tích · Phong ấn ổn định':resist?'Gương kháng phép':e.heal?'+1 ♥':reflect?'Phản đòn':'';
      const gate=cfg.gates[b.phase-1];
      const floor=gate?Math.ceil(maxHp*gate):0;
      const sealed=i===0&&b.parts<3||i===5&&(b.phase===1&&b.parts<3||b.phase===4&&!b.perfected);
      if(ok&&hp-e.damage<=floor){
        e.damage=Math.max(0,hp-(floor||Number(sealed)));
        if(sealed)e.note=describe();
        else if(gate){
          e.transition=++b.phase;e.scene=cfg.phases[b.phase-2];
          if(i===4&&b.phase===2)b.locks=3;
          if(i===5&&b.phase===4)b.human=Math.max(65,b.human);
        }
      }
      e.skill=skill;
      if(ok){
        const [name,,kind,contact]=techniques[skill];
        Object.assign(e,{name,kind,contact});
      }else e.kind='miss';
      if(ok&&e.damage>=hp&&i===5){
        // This is a one-off story action by the people of Asterion.
        Object.assign(e,{ultimate:true,skill:null,name:'Vạn Danh Quy Nhất',kind:'eternal',contact:5.65});
      }
      return e;
    }
    return {battle:b,prepare,resolve,select,describe,spell:()=>({}),stance:value=>{
      if(!b.excess)b.stance=b.stance===value?0:value;
    }};
  }
  return {levels,encounter,spells,techniques};
})();