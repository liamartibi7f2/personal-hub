/* End card and return stroke. Hover repaints once, never starts a new loop. */
const SilentRewriteFate=(()=>{
  'use strict';
  const {sin,cos,PI,min,max}=Math;
  const ink='#0b081a',gold='#efbe76',paper='#fff3d7',red='#fa5274',jade='#78f3d4';
  const reason={clock:'Hết giờ trận',silence:'Đã hết tim · bỏ trống',late:'Đã hết tim · hết giờ câu',wrong:'Đã hết tim · sai đáp án'};
  function feather(p,x,y,healed){
    for(let j=0;j<2;j++){
      const dx=healed||!j?0:11,dy=healed||!j?0:8;
      for(let i=j*6;i<j*6+6;i++){
        const m=x+i*4+dx,n=y-i*4+dy,h=5+sin(i*PI/12)*10;
        for(const d of [-1,1]){
          p.poly(d<0?'#78577d':healed?'#62a89b':'#c68983',m,n,m+d*h,n+d*h-8,m+5,n-5);
          p.line(m,n,m+d*h,n+d*h-8,i%3?gold:paper);
        }
      }
      p.line(x+j*24+dx,y-j*24+dy,x+j*24+24+dx,y-j*24-24+dy,healed?jade:gold,2);
    }
    p.line(x-13,y+13,x,y,gold,2);
    if(healed){p.glow(x-13,y+13,24,jade,.5);p.star(x-13,y+13,6,paper)}
    else p.gem(x+26,y-16,3,red);
  }
  function card(ctx,d,healed){
    const {p,c}=ctx;
    c.sky(360,[[0,ink],[.52,'#231532'],[.77,'#522239'],[1,ink]]);
    for(let i=0;i<140;i++){
      const x=(i*173)%640,y=(i*97)%289;
      if(y>110&&y<259&&x>107&&x<533)continue;
      if(i%11)p.dot(x,y,i%3?'#93606b':gold);else p.star(x,y,2,gold);
    }
    for(const a of [-1,1]){
      for(let j=0;j<6;j++){
        const u=320+a*(228+j*18),v=119-j*12;
        p.poly(ink,u-6,286,u-4,v,u,v-34,u+6,v,u+10,286);
        p.line(u-4,v,u,v-34,'#955767');p.gem(u,v+7,2,gold);
      }
      p.line(320+44*a,83,320+143*a,83,'#865164');p.gem(320+147*a,83,3,gold);
    }
    p.ring(320,74,46,46,healed?'#679b99':'#8b485e');
    p.ring(320,74,42,42,'#633d55');
    feather(p,298,93,healed);
    p.text('TƯƠNG LAI ĐÃ ĐƯỢC VIẾT',320,164,paper,28);
    p.text('LẦN THỨ '+String(d.count).padStart(2,'0')+'     /     PHASE '+d.phase+'     /     OBSERVED',320,194,gold,14);
    p.text(healed?'“Cứ thử viết lại đi.”':'“'+d.lines[d.lines.length-1]+'”',320,238,healed?jade:paper,16);
    p.line(0,287,639,287,'#8b4761');
    for(let i=0;i<51;i++){
      const u=320+cos(i*39)*(i*5),v=291+i*1.3;
      p.line(u-11,v,u+19,v,i%4?'#874460':'#d6927a');
    }
    for(let i=0;i<4;i++)p.ring(320,305,54+i*43,6+i*4,i%2?'#583348':'#995770');
    p.gem(320,303,5,healed?jade:red);
  }
  function intro(p,entry,line){
    const q=SilentPalace.ease(entry/.46),a=1-SilentPalace.ease((entry-.78)/.21);
    if(q<1){
      p.fade(1-q,()=>{p.box(0,0,640,360,ink);p.text('TƯƠNG LAI ĐÃ ĐƯỢC VIẾT',320,170,paper,26)});
      p.line(95,174,95+q*438,174-25*q,'#281337',9);
      p.line(95,174,95+q*438,174-25*q,jade,2);p.star(95+q*438,174-25*q,7,paper);
    }
    p.fade(a,()=>{
      p.box(0,285,640,75,'#0b081af5');p.text('O B S E R V E D',320,307,gold,12);
      p.text(line,320,336,paper,17);
    });
  }
  function panel(root,d,from){
    const q=s=>root.querySelector(s);
    const result=q('.fc-sl-result');
    result.classList.add('vi-defeat');
    result.querySelector('h2').textContent=reason[d.reason];
    const ratio=d.ratio>0&&d.ratio<.001?'< 0,1':(100*d.ratio).toLocaleString('vi-VN',{maximumFractionDigits:1});
    result.querySelector('p').textContent='Observed còn '+ratio+'% HP · Chuỗi tốt nhất '+d.best;
    const retry=q('[data-do=retry]'),checkpoint=q('[data-do=checkpoint]');
    retry.textContent='Viết lại tương lai';retry.classList.add('fc-sl-primary');
    if(checkpoint)checkpoint.textContent='Tiếp tục từ phase '+from;
    q('[data-do=levels]').classList.remove('fc-sl-primary');
    q('[data-do=levels]').textContent='Chọn cấp';
    const back=document.createElement('button');back.dataset.do='exit';back.textContent='Về thư viện';
    result.querySelector('.fc-sl-buttons').append(back);
  }
  return {card,intro,panel};
})();