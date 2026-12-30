/* Presentation only. The encounter has already resolved a single answer. */
const SilentSkills=(()=>{
  'use strict';
  const {PI,sin,cos,round,min,max,abs}=Math;
  const aqua='#7dffeb',blue='#46a4ff',sun='#ffd56d',paper='#fff6da',pink='#ff8fe9',fire='#ff6037',dark='#171331';
  const names={ink:'Đạn Mực',rune:'Cổ Ngữ Kích',pierce:'Tinh Tú Xuyên Phá',barrage:'Mưa Cổ Ngữ',blade:'Thiên Kiếm',genesis:'Khởi Nguyên'};
  const citadelNames={ink:'Tinh Mực Thiên Hà',rune:'Thiên Văn Cổ Ngữ',pierce:'Thần Thương Tinh Tú',
    barrage:'Vạn Tinh Giáng Thế',blade:'Thiên Không Trảm',genesis:'Khởi Nguyên Thiên Giới'};
  const counters=['Thanh Tẩy','Nghịch Chuyển','Đoạn Tơ','Chân Danh','Phá Thành','Phản Lôi','Khúc Xạ','Nhật Quang Phản Chiếu'];
  const clamp=v=>min(1,max(0,v));
  function choose(level,event,n,turn,kill,perfect){
    const reflect=event.ok && (level<4?event.fast&&turn%3===2:
      level===4?event.break:level===6?event.paired:event.counter);
    const kind=!event.ok?'miss':kill&&level===7?'dawn':event.base===50&&!reflect?'ink':
      kill&&perfect?'genesis':reflect?'counter':n>=10&&n%5===0?'genesis':n>=5?'blade':
      n>=3?'barrage':event.fast?'pierce':'rune';
    return {kind,reflect:kind==='counter',
      name:kind==='counter'?counters[level]:kind==='dawn'?'Bình Minh Khởi Nguyên':(level>=4&&level<8?citadelNames:names)[kind],
      contact:{ink:.22,rune:.29,pierce:.28,barrage:.34,blade:.35,genesis:.46,counter:.45,miss:.42,dawn:1.8}[kind]};
  }
  function circle(p,x,y,r,t,col,flat=1){
    const h=max(1,round(r*flat));
    p.ring(x,y,r,h,col);
    p.ring(x,y,r-3,max(1,h-3),paper);
    for(let i=0;i<8;i++){
      const a=t+i*PI/4;
      p.box(x+r*cos(a),y+h*sin(a),2,2,i%2?paper:col);
      if(i%2===0)p.line(x+r*cos(a),y+h*sin(a),x+r*cos(a+PI*.5),y+h*sin(a+PI*.5),col);
    }
  }
  function sword(p,x,y,dx,dy,w,col){
    // Keep the tip, guard, pommel and outline together. Move the blade's
    // starting pose into view, retaining its direction and final contact point.
    const length=Math.hypot(dx,dy),u=dy/length*w,v=-dx/length*w;
    const padX=max(6,abs(u)*2+3),padY=max(6,abs(v)*2+3);
    x=max(7+max(0,dx+padX,dx*1.24),min(p.width-8+min(0,dx-padX,dx*1.24),x));
    y=max(6+max(0,dy+padY,dy*1.24),min(p.height-7+min(0,dy-padY,dy*1.24),y));
    const x1=x-dx,y1=y-dy;
    p.poly(col,x,y,x1+u,y1+v,x1-u,y1-v);
    p.poly(paper,x,y,x1+u*.5,y1+v*.5,x1-u*.4,y1-v*.4);
    p.line(x1,y1,x1-dx*.24,y1-dy*.24,sun,3);
    p.line(x1-u*2,y1-v*2,x1+u*2,y1+v*2,sun,3);
    p.gem(x1,y1,4,aqua);
  }
  function glyphs(p,s,u,v,a,b,f,col,curve){
    const letters=s.event.letters;
    const count=min(s.lite?6:14,letters.length);
    const stagger=.44/max(1,count-1);
    for(let i=0;i<count;i++){
      const k=(f-stagger*i)/.56;
      if(k<=0||k>=1)continue;
      const t=k*(.78+.22*k);
      const x=u+(a-u)*t;
      const y=max(16,min(p.height-11,v+(b-v)*t+sin(PI*t)*curve(i)));
      const trail=round(2+5*sin(PI*t));
      p.fade(min(1,k*8,(1-k)*7),()=>{
        p.line(x-trail,y+1,x-2,y+1,col);
        p.text(letters[i],x,y,col,s.level<4?10:11);
      });
    }
  }
  function gear(p,x,y,r,t,col){
    p.oval(x,y,r,r,dark);p.ring(x,y,r,r,col);
    for(let j=0;j<12;j++){
      const a=j*PI/6;
      p.line(x+cos(a)*(r-2),y+sin(a)*(r-2),x+cos(a)*(r+1),y+sin(a)*(r+1),sun);
    }
    for(const a of [t*3,t*11])p.line(x,y,x+cos(a)*r*.8,y+sin(a)*r*.8,col);
    p.star(x,y,1,paper);
  }
  function web(p,x,y,r,t,col){
    for(let j=0;j<7;j++){
      const a=j*2*PI/7+t,b=a+2*PI/7;
      p.line(x,y,x+cos(a)*r,y+sin(a)*r,col);
      for(const k of [.45,.85])p.line(x+cos(a)*r*k,y+sin(a)*r*k,x+cos(b)*r*k,y+sin(b)*r*k,col);
    }
  }
  function enemy(p,s,f,parry){
    const {level,t,hx,ground,x,y,accent,bolt,lite}=s;
    const a=hx+(parry?33:0),b=ground-24;
    const k=clamp(f),u=x+(a-x)*k,v=y+(b-y)*k-12*sin(PI*k);
    if(level===0){
      for(let i=0;i<6;i++)p.oval(u+i*5,v-i,9-i,8-i,i%2?'#632499':'#391d61');
      p.star(u,v,3,accent);
    }else if(level===1)gear(p,u,v,14,t,sun);
    else if(level===2){
      web(p,u,v,11+round(19*k),t*.5,'#ff678e');
      for(let j=-1;j<=1;j++)p.line(x,y,u,v+j*17,'#ffa3ad');
    }else if(level===3){
      circle(p,a,b,22,t*3,accent);
      p.box(a-11*k,0,22*k,b+18,'#0a0726bd');p.line(a-10*k,0,a-10*k,b+18,accent,2);
      for(let i=0;i<5;i++)p.text('封',a-7+sin(i)*11,b+18-(f*100+i*12)%65,accent,9);
    }else if(level===4){
      for(let i=0;i<6;i++){
        const q=u+i*12,d=ground-3;
        p.poly(i%2?'#607392':accent,q,d,q+4,d-34+i*5,q+12,d);
      }
      p.line(u,ground,x,ground,accent,2);
    }else if(level===5){
      p.oval(a+12,51,39,8,'#253052');bolt(p,a+21,48,a,50+(b-50)*k,t,accent);
    }else if(level===6){
      for(let i=-3;i<=3;i++){
        const m=a+i*9,h=60+(b-60)*k-abs(i)*6;
        p.poly(i%2?pink:aqua,m,h+11,m-4,h,m+3,h-10,m+4,h);
        p.line(m,h,m+14,h-35,paper);
      }
    }else{
      const z=212,tip=z+(a-z)*k,ty=84+(b-84)*k;
      p.poly('#a42e3c',z,82,tip,ty-19,tip-8,ty+21);
      p.poly('#ff843f',z,82,tip,ty-14,tip,ty+16);
      p.line(z,83,tip,ty,sun,4);
      if(!lite)p.glow(tip,ty,35,fire,.65);
    }
  }
  function counter(p,s,f){
    const {level,t,x,y,hx,ground,bolt}=s;
    const a=hx+32,b=ground-27,k=clamp((f-.36)/.64);
    const u=a+(x-a)*k,v=b+(y-b)*k;
    if(f<.6&&level!==4&&level!==6)enemy(p,s,f*2.7,true);
    if(level===0){
      p.book(a,b,19);p.line(a,b-22,a,b+14,paper,3);
      glyphs(p,s,a,b,x,y,k,aqua,i=>-12+i%4*6);
    }else if(level===1){
      gear(p,u,v,17,-t,aqua);
      for(let i=0;i<3;i++)gear(p,u+23*cos(t*7+i*2),v+22*sin(t*7+i*2),5,-t,sun);
    }else if(level===2){
      web(p,u,v,33,t,'#f66180');
      for(let i=0;i<3;i++)if(f>.2*i){
        const m=a+15*i;
        p.line(m-22,b+23,m+23,b-23,aqua,2);p.line(m-24,b+24,m+22,b-22,paper);
      }
    }else if(level===3){
      circle(p,u,v,23,t*5,sun);
      p.text(s.event.letters.slice(0,9).join(''),u,v+3,paper,10);
      if(f>.75)p.line(x-10,y-22,x+4,y+15,sun,2);
    }else if(level===4){
      const m=x-55+56*f,h=y-76+73*f*f;
      p.line(m-34,h+36,m,h,sun,5);p.box(m-24,h-11,48,22,'#b35e2e');p.box(m-22,h-9,44,17,sun);
      p.gem(m,h,7,aqua);p.line(m-18,h-10,m-18,h+10,paper,3);
    }else if(level===5){
      bolt(p,a+17,0,a,b,t,aqua);
      if(k>0){bolt(p,a,b,177,37,t,sun);bolt(p,177,37,u,v,t,aqua)}
    }else if(level===6){
      for(const m of [143,177])p.gem(m,126,10,aqua);
      p.line(a,b,143,126,paper,2);p.line(143,126,177,126,aqua,2);
      ['#ff7178','#ffae71',sun,'#9df180',aqua,'#8abaff',pink].forEach((color,i)=>{
        p.line(177,126,177+(x-177)*k,126+(y-126)*k+12*(i-3)*sin(k*2.6),color,2);
      });
    }else{
      circle(p,a,b,25,-t*3,sun);
      p.line(a,b-21,a+9,b-8,paper);p.line(a+9,b-8,a,b+8,paper);
      glyphs(p,s,hx,b,a,b,f,aqua,i=>i%2?13:-13);
      if(k>0){p.poly(sun,a,b-14,a,b+14,u,v);p.line(a,b,u,v,paper,5);p.star(u,v,9,sun)}
    }
  }
  function cast(p,s){
    const {event:e,t,dt,impact,x,y,hx,ground,b,lite,still}=s;
    if(!e||still||impact>.64||e.kind==='dawn')return;
    const a=hx+20,h=ground-35,f=dt/e.contact,k=clamp(f);
    if(!e.ok){
      if(f>.24&&impact<.09)enemy(p,s,(f-.24)/.76,false);
      if(impact>=0){
        if(s.level===2)web(p,hx,h-2+16,27,0,'#ff678e');
        if(s.level===5)s.bolt(p,hx-11,h,hx+7,ground,t,aqua);
        if(s.level===3)circle(p,hx,h+10,22,-t,s.accent);
        if(s.level===0)for(let i=0;i<6;i++)p.box(hx-12+i*4,h+16+sin(i)*6,4,5,'#5c249a');
      }
      return;
    }
    if(e.reflect){
      if(f<1.19){
        counter(p,s,k);
        if(s.level!==0&&s.level!==3){
          glyphs(p,s,a,h,x,y,clamp((f-.22)/.8),paper,i=>-21+(i%3)*9);
        }
      }
      return;
    }
    if(impact>.19)return;
    const u=a+(x-a)*k,v=h+(y-h)*k;
    if(e.kind==='ink'){
      if(f<1){
        p.oval(u,v-12*sin(k*PI),6,5,blue);p.star(u,v-12*sin(k*PI),2,aqua);
        glyphs(p,s,a,h,x,y,k,aqua,()=>-13);
      }
    }else if(e.kind==='rune'||e.kind==='barrage'){
      const count=e.kind==='barrage'?3:1;
      for(let j=0;j<count;j++){
        const m=(j-(count-1)/2)*32;
        circle(p,a+10-abs(m)*.4,h+m,count===1?16:10,t*3,aqua,.95);
        const g=clamp(f*1.34-j*.16);
        if(g<1)p.line(a+10+(x-a-10)*g-12,h+m+(y-h-m)*g,u,h+m+(y-h-m)*g,aqua,2);
      }
      glyphs(p,s,a,h,x,y,k,aqua,i=>count===1?sin(i)*7:(i%3-1)*33);
    }else if(e.kind==='pierce'){
      circle(p,a+8,h,14,t*4,sun);circle(p,a+27,h-4,19,-t*4,sun);
      if(f<1.1){
        p.line(a,h,u,v,sun,3);p.line(a,h,u,v,paper);
        p.poly(paper,u-18,v-5,u+4,v,u-16,v+6);
        glyphs(p,s,a,h,x,y,k,sun,i=>12*sin(i*3));
      }
    }else if(e.kind==='blade'){
      const g=clamp((f-.22)/.78);
      const m=x-62+g*g*85,d=max(65,y-40)+(y+25-max(65,y-40))*g*g;
      p.line(x-62,max(65,y-40),m,d,aqua,3);sword(p,m,d,42,47,7,aqua);
      glyphs(p,s,a,h,x-42,y-46,f*1.5,sun,()=>-35);
    }else if(e.kind==='genesis'){
      const r=round(17+min(1,f)*13);
      for(let i=0;i<(lite?1:3);i++)circle(p,hx,h+7,r+i*7,t*(i%2?-4:4),sun);
      p.book(hx,h-29,15);
      b.words.slice(-6).forEach((word,i)=>p.text(word.slice(0,9),hx+cos(t*4+i)*43,h+sin(t*4+i)*38,sun,8));
      glyphs(p,s,hx,h-29,x,y,k,paper,i=>-20+(i%3)*8);
      if(k>.54){
        const w=round(19*clamp((k-.54)*3));
        p.box(x-w,0,2*w,ground,'#ffc94680');p.box(x-w*.5,0,w,ground,paper);
        p.ring(x,ground,37,6,sun);p.star(x,y,22,sun);
      }
    }
  }
  return {choose,cast,gear,web,sword,circle,glyphs};
})();
