/* Chapter IV. The renderer only samples the encounter, never resolves damage. */
const SilentHellMatch=(()=>{
  'use strict';
  const levels=[
    ['Khuyển Ngục','Garmor','Đồng Tro Tàn',105,.72,'Mỗi 3 lượt, Garmor vồ tới. Đúng nhanh để phản công. Dưới 40% máu, nó vồ sau mỗi 2 lượt.'],
    ['Kỵ Sĩ Vô Thủ','Dullahan','Nghĩa Địa Hài Cốt',115,.69,'Sau 3 lượt, nhớ lại một từ để phá khiên xương. Dưới nửa máu, kỵ sĩ đội lại đầu lâu.'],
    ['Cai Ngục Thiên Xích','Mordrek','Ngục Xích Vĩnh Hằng',125,.66,'Xích khóa kỹ năng mạnh nhất. Đúng liên tiếp hai câu để phá khóa. Dưới 45% máu, sáu tay cùng ra đòn.'],
    ['Nữ Hoàng Huyết Nguyệt','Vespera','Thánh Đường Huyết Nguyệt',135,.64,'Phá ba ấn bằng một câu đúng nhanh, một câu không gợi ý và một lần nhớ lại. Trăng máu mọc ở 50% HP.'],
    ['Cự Thần Tai Ách','Abaddra','Đại Vực Thiên Tai',145,.61,'Địa chấn cần hai câu đúng, hỏa ngục cần đúng nhanh, thiên thạch thử trí nhớ. Đổi dạng ở 65% và 30% HP.'],
    ['Địa Ngục Chi Vương','Malareth · Kẻ sa ngã đầu tiên','Ngai Vàng Địa Ngục',155,.59,'Vượt năm tai họa, gặp lại từ từng sai, rồi phá ba xích cuối bằng ba câu đúng không gợi ý.']
  ].map(([name,title,place,life,pace,story],i)=>({name,title,place,life,pace,story,count:15,seconds:12,end:i===5?4200:2600}));
  const phases=[['Hàm lửa'],['Kỵ sĩ hoàn chỉnh'],['Đại hình ngục'],['Huyết nguyệt thăng thiên'],['Thiên tai','Diệt thế'],['Người Lưu Trữ sa ngã','Chúa tể vực thẳm']];
  const thresholds=[[.4],[.5],[.45],[.5],[.65,.3],[.7,.35]];
  const skills=['Cổ Ngữ Kích','Hắc Hỏa Đạn','Cốt Mâu','Xích Tội Đồ','Huyết Nguyệt Trảm','Thiên Tai Hắc Viêm','Nghịch Thiên'];
  const forms=['Pháp sư sa ngã','Hỏa Hồn','Cốt Hồn','Kẻ phá xích','Huyết Hồn','Hành giả vực sâu','Bán Thần'];
  const tips=['Đạn Mực và Cổ Ngữ Kích','Đúng nhanh','Combo 3','Phản đòn, chặn một lần tích chiêu','Combo 5, đúng nhanh hồi 1 tim mỗi trận','Làm chủ Cuồng nộ','Làm chủ khi tái đấu'];
  // Branch once at submission. Drawing and audio must not see the next card's trial.
  function move(i,b,k){
    const n=b.turns,high=b.phase>1;
    switch(i){
      case 0:return high&&k==='pounce'?2:k==='pounce'||n%2===0?0:1;
      case 1:return high&&n%3===1?2:k==='memory'||n%2===0?0:1;
      case 2:return high&&n%3===1?2:n%2;
      case 3:return high&&n%3===0?2:k==='memory'||n%2?1:0;
      case 4:return k==='memory'||b.phase===3&&k==='fire'?2:k==='fire'||n%4===1?1:0;
      case 5:return b.phase===1?n%5:b.phase===2?n%3:b.keys;
    }
  }
  function encounter(level,total,form,stats,history){
    const i=level-12;
    const b={phase:1,combo:0,turns:0,words:[],form,rot:0,will:0,stance:0,control:0,seal:0,keys:0,
      lock:0,chain:0,shield:stats[1]>0?1:0,healed:false,earned:0,block:false,challenge:'',streak:0};
    const archive=[],paid=new Set(),failed=new Set(),past=history.slice();
    function prepare(){
      b.echo=b.key=false;b.stance=0;
      const turn=b.turns+1;
      let kind=['hunt','bone','lock','moon','ruin','king'][i];
      if(i===5)kind=b.phase===1?['hunt','bone','lock','moon','ruin'][b.turns%5]:b.phase===2?'memory':'last';
      if(kind==='hunt')kind=i===5||turn%(b.phase>1?2:3)===0?'pounce':'';
      if(kind==='bone')kind=i===5||turn%4===0?'memory':'';
      if(kind==='moon')kind=['fast','clean','memory'][i===5?0:b.seal];
      if(kind==='ruin')kind=['quake','quake','fire','memory'][i===5?3:b.turns%4];
      if(kind==='lock'&&!b.lock&&(i===5||turn%(b.phase===1?4:3)===1)){b.lock=2;b.chain=0}
      if(b.block&&kind&&kind!=='last'&&!(i===5&&b.phase===1)){b.block=false;if(kind==='lock')b.lock=0;kind='safe'}
      if(kind==='safe'&&i===5&&b.phase===2)b.sheltered=true;
      else b.sheltered=false;
      b.challenge=kind;b.warn=['pounce','fire'].includes(kind);
      b.key=kind==='last';
    }
    function select(retries,turn,standard){
      const free=q=>!retries.some(r=>r.q.card===q.card);
      const recall=b.challenge==='memory'||b.sheltered;
      if(retries[0]?.after<=turn){b.echo=recall;return retries.shift().q}
      if(recall){
        b.echo=true;
        if(i===5&&b.phase===2){
          const n=past.findIndex(free);
          if(n>=0)return past.splice(n,1)[0];
        }
        const choices=archive.filter(free);
        if(choices.length>1)return choices[Math.max(0,choices.length-3)];
      }
      return standard();
    }
    function describe(){
      const label={pounce:'Vồ · Đúng nhanh để phản',memory:i===5?'Quá khứ · Nhớ lại':'Ký ức · Phá khiên',fast:'Ấn tốc độ · Đúng nhanh',clean:'Ấn chính xác · Không gợi ý',
        quake:'Địa chấn · Đúng 2 lần',fire:'Hỏa ngục · Đúng nhanh',safe:'Đã trói boss',last:'Phá xích '+b.keys+'/3 · Không gợi ý'}[b.challenge]||'Đọa Giới';
      return (i===5&&b.phase===1?'Tai họa '+(b.turns%5+1)+'/5 · ':'')+label+(b.lock?' · Xích '+b.chain+'/2':'')+(i===3?' · Ấn '+b.seal+'/3':'');
    }
    function resolve(base,hint,term,hp,total,timeout,q){
      const ok=base>0,fast=base===150,clean=ok&&!hint,k=b.challenge;
      const e={ok,fast,hint,base,damage:base,form:b.phase,oldRot:b.rot,oldControl:b.control,oldKeys:b.keys,stance:b.stance,
        challenge:k,move:move(i,b,k),hazard:b.turns%5,oldLock:b.lock,oldSeal:b.seal,oldChain:b.chain};
      b.turns++;b.combo=ok?b.combo+1:0;
      if(ok){
        b.words.push(term);
        const old=archive.findIndex(x=>x.card===q.card);
        if(old>=0)archive.splice(old,1);
        archive.push(q);
      }else {failed.add(q.card);if(!past.includes(q))past.push(q)}
      const passed=k==='memory'||k==='clean'?clean:k==='quake'?ok&&b.streak>0:fast;
      b.streak=k==='quake'&&ok?b.streak+1:0;
      e.reflect=passed&&['pounce','fire','memory','quake','fast'].includes(k);
      if(i===3&&passed&&k!=='safe'&&++b.seal===3){b.seal=0;e.break=true;e.damage+=110}
      if(i===3&&k!=='safe'&&!passed)e.damage=Math.round(base*.75);
      if(k==='memory'&&hint)e.damage=Math.round(base*.6);
      if(b.lock){
        b.chain=ok?b.chain+1:0;
        if(b.chain>=2){b.lock=0;e.break=e.reflect=true}
      }
      if(k==='last'&&clean&&b.keys<3){b.keys++;e.break=true}
      if(k==='last'&&hint)e.chained=true;
      // Positive turns belong to the player, negative turns to the shadow.
      const berserk=b.control>0,possessed=b.control<0;
      if(b.control)b.control+=berserk?-1:1;
      else if(b.stance===-1){
        if(b.rot>=75&&b.will===3&&fast){
          b.control=3;b.will=0;b.rot=100;e.master=true;
        }else {b.rot=Math.max(0,b.rot-24);e.damage=Math.round(e.damage*.85)}
      }else{
        const gain=!ok?-10:hint?2:e.reflect?15:fast?10:5;
        b.rot=Math.max(0,b.rot+gain+(b.stance===1?ok?14:21:0));
        if(b.stance===1)e.damage=Math.round(e.damage*1.18);
        if(b.rot>=100){b.rot=100;b.control=-2;b.will=0;e.frenzy=true}
      }
      if(!b.control&&!berserk&&!possessed)b.will=clean?Math.min(3,b.will+1):0;
      if((berserk||possessed)&&!b.control)b.rot=25;
      const available=Math.max(0,b.form-(b.lock?1:0));
      let skill=0;
      if(clean&&!possessed){
        if(available>=1&&fast)skill=1;
        if(available>=2&&b.combo>=3)skill=2;
        if(available>=3&&e.reflect){skill=3;b.block=true}
        if(available>=4&&b.combo>=5&&b.combo%5===0){
          skill=4;if(fast&&!b.healed&&b.hearts<5){e.heal=true;b.healed=true}
        }
        if(available>=5&&(berserk||e.master))skill=available;
      }
      if(e.reflect)e.damage+=40+stats[2]*5;
      e.damage=Math.round((e.damage+skill*4)*(possessed?.65:berserk?1.3:1)*(1+stats[0]*.025));
      // Keep a real HP reserve for memory and the three final chains on small decks.
      if(i===5&&b.phase<3){
        const reserve=Math.floor(total*thresholds[i][b.phase-1]);
        const turnsLeft=b.phase===1?Math.max(1,6-b.turns):1;
        e.damage=Math.min(e.damage,Math.ceil((hp-reserve)/turnsLeft));
      }
      if(i===5&&b.phase===3)e.damage=b.keys===3?hp:Math.min(e.damage,hp-1);
      const threshold=thresholds[i][b.phase-1];
      if(ok&&threshold&&hp-e.damage<=total*threshold&&!(i===5&&b.phase===1&&b.turns<5)){
        e.damage=Math.min(e.damage,hp-1);
        e.transition=++b.phase;e.scene=phases[i][b.phase-2];
        if(i===5){b.lock=0;b.block=false}
      }
      if(e.frenzy&&ok&&e.damage<hp)e.backlash=true;
      if((!ok||e.backlash)&&b.shield){e.guarded=true;e.backlash=false;b.shield--}
      if(ok&&!paid.has(q.card)){
        paid.add(q.card);b.earned+=(e.reflect?6:fast?4:2)+(b.combo===5?10:0)+(failed.has(q.card)?5:0);
      }
      e.skill=skill;e.kind=['rune','ink','pierce','counter','blade','genesis','genesis'][skill];
      e.name=skill?skills[skill]:fast||hint?'Đạn Mực':'Cổ Ngữ Kích';
      e.contact=ok?.31:[.64,.78,.82,.74,.86,.88][i]+(e.move===2?.11:0);
      if(i===5&&e.damage>=hp){e.ultimate=true;e.name='Táng Thế Ma Pháp';e.contact=1.38}
      return e;
    }
    return {battle:b,prepare,describe,resolve,select,spell:()=>({}),budget:ms=>ms+stats[2]*100,
      stance:value=>{if(!b.control)b.stance=b.stance===value?0:value}};
  }
  return {levels,forms,skills,tips,encounter};
})();
