/* Presentation in chapters I and II. Only chapter III multiplies damage. */
const SilentEvolution=(()=>{
  'use strict';
  const names=['Người Lưu Trữ','Thức Tỉnh Cổ Ngữ','Pháp Sư Tinh Tú','Thiên Tinh Kỵ Sĩ','Thiên Sứ Thức Tỉnh','Thánh Nhân Vạn Ngữ'];
  const bonus=[0,5,10,15,20,30];
  const rank=b=>b.awake?5:Math.ceil((b.energy||0)/2);
  function advance(b,e){
    const from=rank(b);
    e.sourceRank=from;
    if(from===5){
      if(!b.judged&&e.ok&&e.base!==50&&(e.fast||e.reflect)){
        b.judged=true;
        e.judgement=true;
      }
      if(!--b.awake)b.energy=3;
    }else{
      const gain=!e.ok?-1:e.base===50?0:e.fast||e.reflect?2:1;
      b.energy=Math.max(0,Math.min(9,(b.energy||0)+gain));
      if(b.energy===9){b.awake=3;b.judged=false}
    }
    e.rank=rank(b);
    e.ascend=e.rank>from;
    e.transform=e.rank!==from;
  }
  function duration(e){
    if(e.ascend&&e.rank===5)return 2400;
    if(e.judgement)return 1500;
    if(e.ascend)return [0,650,780,950,1120][e.rank];
    return 510;
  }
  function status(b,level){
    const n=rank(b);
    const label=b.awake?'V ✦ '+b.awake+' lượt':(n?['','I','II','III','IV'][n]+' · ':'')+(b.energy||0)+'/9';
    return label+(n&&level>=8?' · +'+bonus[n]+'%':'');
  }
  return {rank,advance,status,duration,names,bonus};
})();
