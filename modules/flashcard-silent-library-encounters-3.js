/* Chapter III. Work with the selected card objects only. No deck writes or private clock. */
const SilentDeep=(()=>{
  'use strict';
  const levels=[
    {name:'Hải Thú Hồi Âm',place:'Biển Ký Ức',title:'Nautilus, Keeper of Memories',pace:.62,seconds:10.5,life:110,intro:3500,end:3400,
      story:'Nhớ lại từ đã trả lời sau hai câu khác. Đúng lượt hồi âm không gợi ý gây 200 sát thương.'},
    {name:'Song Vương Thủy Triều',place:'Thành Phố Chìm',title:'The Twin Sovereigns',pace:.60,seconds:10.5,life:120,intro:3900,end:3800,
      story:'Tự nhắm rồng nhiều máu hơn. Dùng ↑ ↓ để đổi mục tiêu. Chênh trên 200 HP phải cân lại ngay lượt sau. Ba lượt đúng cân bằng gọi Song Kiếm.'},
    {name:'Nhạc Trưởng Vực Sâu',place:'Vực Sâu Vô Thanh',title:'The Silent Symphony',pace:.59,seconds:10.2,life:125,intro:4000,end:4000,
      story:'Hai nhịp đầu dành tối đa 3 giây dư cho nhịp cuối. Đúng trọn bộ ba không gợi ý được thêm 100 sát thương. Dưới 40% máu, nhịp đảo chiều.'},
    {name:'Thực Thần Vạn Ngữ',place:'Thánh Đường Khởi Nguyên',title:'Aeternum, Devourer of All Words',pace:.58,seconds:11,life:140,intro:4600,end:7800,
      story:'Phá xích bằng hồi âm, cân hai thánh thư rồi theo nhịp. Cuối trận, nhớ lại ba từ để mở phong ấn. Mỗi phong ấn đã phá được giữ nguyên.'}
  ].map(x=>({...x,count:15}));
  const counters=['Phá Vỡ Ký Ức','Song Kiếm Nhật Nguyệt','Tinh Tú Giao Hưởng','Vĩnh Hằng Thánh Thư'];
  const names={ink:'Thủy Ấn',rune:'Thiên Văn Ấn',pierce:'Tinh Quang Xuyên Phá',barrage:'Mưa Sao Cổ Ngữ',blade:'Thánh Kiếm Thiên Thần',genesis:'Khởi Nguyên Tinh Tú'};
  function encounter(level,total){
    const twin=level===9,final=level===11;
    const b={phase:1,combo:0,words:[],energy:0,awake:0,turns:0,bank:0,beat:0,perfect:true,
      pair:[total/2,total/2],target:0,balance:0,storm:false,seals:[],broken:0,chains:0};
    let memory=null,echoAt=0,archive=[],echo=false;
    function mode(){
      if(level===8||final&&b.phase===1)return 'echo';
      if(twin)return b.phase===1?'pair':'rage';
      if(final&&b.phase===3)return 'seal';
      if(final&&b.turns%6<3)return 'pair';
      return 'beat';
    }
    function prepare(){
      b.mode=mode();echo=false;
      if(b.mode==='pair'||b.mode==='rage')b.target=Number(twin?b.pair[1]>b.pair[0]:b.pair[1]<b.pair[0]);
      b.order=level===10&&b.phase===2&&!b.reversePending?[2,1,0]:[0,1,2];
    }
    // Due retries have priority. A displaced recall stays pending until a free turn.
    function select(retries,turn,standard){
      let q;
      const free=item=>!retries.some(r=>r.q.card===item.card);
      if(retries.length&&retries[0].after<=turn)q=retries.shift().q;
      if(b.mode==='seal'&&b.seals.length){
        if(!q)q=b.seals.find(free);
        b.key=b.seals.some(x=>x.card===q?.card);
      }else b.key=false;
      if(b.mode==='echo'&&memory&&b.turns>=echoAt){
        if(!q&&free(memory))q=memory;
        if(q?.card===memory.card){echo=true;memory=null}
      }
      b.echo=echo;
      return q||standard();
    }
    function budget(ms){
      if(echo||b.mode==='rage')ms*=.85;
      if(b.mode==='beat')ms=ms*[1.15,.85,.75][b.order[b.beat]]+(b.beat===2?b.bank:0);
      return Math.max(4000,ms);
    }
    function describe(){
      switch(b.mode){
        case 'echo':return echo?'Hồi âm · Nhớ lại từ đã học':memory?'Hồi âm sau '+(echoAt-b.turns)+' câu':'Ghi nhớ từ này';
        case 'pair':return (b.storm?'⚠ Cân lại ngay! ':'')+(twin?['↑ Solarys','↓ Lunarys']:['↑ Nhật thư','↓ Nguyệt thư'])[b.target]+' · ↑ ↓ đổi đích · '+b.balance+'/3';
        case 'rage':return 'Cuồng nộ · '+(b.target?'Lunarys':'Solarys')+' · 85% thời gian';
        case 'beat':return b.order.map((n,i)=>i===b.beat?'【'+['Chậm','Nhanh','Cao trào'][n]+'】':['Chậm','Nhanh','Cao trào'][n]).join(' › ')+' · +'+(b.bank/1000).toFixed(1)+' s';
        case 'seal':return b.broken===3?'Đã mở cả ba ấn · Kết liễu':(b.key?'Phá ấn':'Ôn lại')+' · '+'◆'.repeat(b.broken)+'◇'.repeat(3-b.broken)+' · '+b.broken+'/3';
      }
    }
    function aim(i){
      if(b.mode!=='pair')return false;
      b.target=i;return true;
    }
    function resolve(base,hint,term,hp,maxHP,timeout,q,left){
      const ok=base>0,fast=base===150,power=b.awake>0;
      const e={base,ok,fast,damage:base,target:b.target,form:b.phase,mode:b.mode,power,previousPair:b.pair.slice()};
      if(b.mode==='beat')e.tone=b.order[b.beat];
      b.combo=ok?b.combo+1:0;
      if(ok){
        b.words.push(term);
        archive=archive.filter(x=>x.card!==q.card).concat(q);
      }
      b.turns++;
      if(b.mode==='echo'){
        if(echo){
          if(ok){b.chains++;if(!hint){e.damage=200;e.reflect=true}}
        }else if(!memory&&ok){memory=q;echoAt=b.turns+2}
      }
      if(b.mode==='beat'){
        if(!ok)b.bank=0;
        else if(b.beat<2)b.bank=Math.min(3000,b.bank+Math.max(0,left));
        b.perfect=b.perfect&&ok&&!hint;
        if(++b.beat===3){
          if(b.perfect){e.damage+=100;e.reflect=true}
          b.bank=0;b.beat=0;b.perfect=true;
        }
      }
      if(b.mode==='seal'&&b.key&&ok){
        b.seals=b.seals.filter(x=>x.card!==q.card);b.broken++;
        e.reflect=true;
      }
      // Snapshot the attacking form. A threshold crossed on this answer buffs the next one.
      const scale=hint?1:1+SilentEvolution.bonus[SilentEvolution.rank(b)]/100;
      e.damage=Math.round(e.damage*scale);
      if(b.mode==='pair'||b.mode==='rage'){
        const before=b.pair.slice(),i=b.target;
        // Trial the regular hit first. Only commit one result, including on a twin strike.
        if(twin)b.pair[i]=Math.max(0,b.pair[i]-e.damage);
        else b.pair[i]+=e.damage;
        const gap=()=>Math.abs(b.pair[0]-b.pair[1]);
        // A fast blow may cross the centre. Reward a balanced choice on either side of it.
        const priorGap=Math.abs(before[1]-before[0]);
        b.balance=ok&&!hint&&gap()<=200&&Math.min(gap(),priorGap)<=100?b.balance+1:0;
        if(b.balance===3&&b.mode==='pair'&&Math.min(...before)>0){
          b.balance=0;e.reflect=true;e.damage=Math.round(200*scale);
          b.pair=before.map(x=>twin?Math.max(0,x-e.damage/2):x+e.damage/2);
        }
        if(twin)e.damage=hp-b.pair[0]-b.pair[1];
        const over=gap()>200&&(!twin||Math.min(...b.pair)>0);
        e.backlash=b.storm&&over&&ok;
        b.storm=over&&!b.storm;
        if(twin&&b.phase===1&&Math.min(...b.pair)===0&&hp>e.damage)b.phase=2;
        if(final&&b.turns%6===3){
          // A judgement cannot remain armed through a rhythm sequence.
          b.pair=[0,0];b.storm=false;b.balance=0;
        }
      }
      // Visual threshold only. Keep memory, echoAt and the turn counter intact.
      if(level===8&&b.phase===1&&hp>e.damage&&hp-e.damage<=maxHP*.5)b.phase=2;
      if(level===10&&b.phase===1&&hp-e.damage<maxHP*.4){
        b.phase=2;
        // Complete an in-progress phrase in its original order.
        b.reversePending=b.beat!==0;
      }
      if(level===10&&!b.beat)b.reversePending=false;
      if(final){
        if(b.phase===1&&hp-e.damage<=maxHP*.7){
          b.phase=2;b.turns=0;b.pair=[0,0];memory=null;
        }else if(b.phase===2&&hp-e.damage<=maxHP*.35){
          b.phase=3;b.seals=archive.slice(-3);b.storm=false;b.bank=0;
        }
        if(b.phase===3&&b.broken<3)e.damage=Math.min(e.damage,hp-1);
      }
      if(b.phase!==e.form){
        e.transition=b.phase;
        e.scene=level===8?'Đại Hồi Âm':final?(b.phase===2?'Thiên Thần Sa Ngã':'Ngày Tàn Ngôn Ngữ'):twin?'Thủy Triều Cuồng Nộ':'Nghịch Tấu';
      }
      return e;
    }
    function spell(e,kill,perfect){
      const n=b.combo;
      const kind=!e.ok?'miss':kill&&final?'eternal':e.reflect?'counter':e.base===50?'ink':
        kill&&perfect||n>=10&&n%5===0?'genesis':n>=5?'blade':n>=3?'barrage':e.fast?'pierce':'rune';
      return {kind,name:kind==='eternal'||kind==='counter'?counters[level-8]:names[kind],
        contact:kind==='eternal'?4.7:kind==='counter'?.54:kind==='genesis'?.46:kind==='miss'?.43:.33};
    }
    return {battle:b,prepare,select,budget,resolve,describe,aim,spell};
  }
  return {levels,encounter,counters,names};
})();
