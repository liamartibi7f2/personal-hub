/* Living scenery for the two opening chapters. Static detail is stamped into
   the match's own background layers. Motion follows the sampled combat clock. */
const SilentScenery=(()=>{
  'use strict';
  const {PI,sin,cos,abs,round,floor,min,max,sqrt}=Math;
  const tau=2*PI,ink='#100e23',brass='#b97948',gilt='#f2c77a',ivory='#fff3cc';
  // Separate the arrival of the shock wave at the scenery from the hit itself.
  function wave(s){
    if(s.still)return 0;
    const age=s.hit?s.impact:s.dt-.36;
    return age<0||age>1?0:sin(PI*sqrt(age))*(1-age);
  }
  // A travelling reflection on the floor links the strike to the environment.
  // Keep it underneath both actors, with no flashes in reduced motion.
  function reflection(p,s){
    if(s.still||s.lite||!s.event)return;
    const f=(s.hit?s.impact:s.dt-.36)/.84;
    if(f<0||f>1)return;
    const color=s.hit?s.accent:'#ff9667',x=s.hit?s.x:s.hx;
    const r=round(8+(1-(1-f)**2)*143),y=s.ground+3;
    p.fade((1-f)**2,()=>{
      p.glow(x,y,42,color,.54);
      for(const side of [-1,1]){
        for(let j=0;j<15;j++){
          const a=j*.1,u=x+side*r*cos(a),v=y+sin(a)*r*.18;
          p.line(u,v,x+side*r*cos(a+.09),y+sin(a+.09)*r*.18,color,2);
          if(j%2===0){
            p.box(u-5,v+2,9,1,ivory);
            p.line(u,v,u+side*2,v-sin(f*PI)*(4+j%5),color);
          }
        }
      }
    });
  }
  function archive(p,bg,i){
    const {dot,box,line,oval,poly,ring,star,glow,gem,fade}=p;
    const [deep,velvet,thread,light]=[
      ['#211541','#513579','#ab80c2','#d3b7ff'],
      ['#112338','#194360','#ad794b','#ffca70'],
      ['#310f2b','#642142','#a64a6b','#ff829d'],
      ['#101f36','#14505a','#c59656','#70ffde']
    ][i];
    let seed=359;
    const rand=n=>(seed=seed*16807%2147483647)%n;
    const cx=144,cy=53;
    const wicks=[];
    function dial(){
      // Astrolabe and rose window share a bronze frame, with different glasswork.
      box(88,0,113,100,deep);
      for(let x=88;x<201;x+=8)box(x,0,1,100,velvet);
      for(let y=0;y<100;y+=12)box(88,y,113,1,ink);
      for(const [r,col] of [[52,ink],[50,thread],[49,deep],[46,ink],[43,thread],[42,velvet],[40,ink],[38,deep]])
        oval(cx,cy,r,r,col);
      for(let j=0;j<60;j++){
        const a=j*PI/30,u=cos(a),v=sin(a),major=j%5===0;
        line(cx+45*u,cy+45*v,cx+48*u,cy+48*v,major?gilt:thread);
        if(i===1)line(cx+38*u,cy+38*v,cx+(major?31:36)*u,cy+(major?31:36)*v,major?gilt:thread,major?2:1);
        if(!major)continue;
        const x=cx+40*u,y=cy+40*v;
        gem(x,y,2,i===1?gilt:light);
        if(i===3){
          for(const side of [-1,1]){
            const b=a+side*.22;
            poly(side>0?'#197477':'#299a94',cx+9*u,cy+9*v,cx+26*cos(b),cy+26*sin(b),cx+35*u,cy+35*v);
            line(cx+9*u,cy+9*v,cx+26*cos(b),cy+26*sin(b),ink);
            line(cx+26*cos(b),cy+26*sin(b),cx+35*u,cy+35*v,thread);
          }
          line(cx+18*u,cy+18*v,cx+29*u,cy+29*v,'#7edbc1');
        }
      }
      if(i===1){
        for(const r of [12,21,27,29])ring(cx,cy,r,r,'#496589');
        for(let j=0;j<40;j++)dot(cx+rand(44)-22,cy+rand(44)-22,'#a5cdef');
        for(let j=0;j<8;j++){
          const a=j*PI/4;
          line(cx+12*cos(a),cy+12*sin(a),cx+27*cos(a+.4),cy+27*sin(a+.4),'#496589');
        }
      }else{
        oval(cx,cy,14,14,ink);ring(cx,cy,13,13,gilt);
        poly(gilt,133,47,139,52,144,43,149,52,155,47,151,59,137,59);
        box(137,60,15,2,brass);gem(cx,54,3,light);
        glow(cx,cy,42,'#49f8ca',.29);
      }
    }
    function moon(){
      box(88,0,113,99,i===2?'#3a0927af':'#26135b59');
      const moonlight=i===2?'#ffadc0':'#ffefd8';
      oval(144,49,19,19,moonlight);
      for(let j=0;j<35;j++){
        const a=j*2.4,r=rand(17);
        box(143+r*cos(a),49+r*sin(a),1+rand(3),1,'#bc7cd452');
      }
      if(i===2)oval(151,45,16,16,'#682444');
      glow(144,49,35,light,.26);
      // Distant candlelit spires, seen through the panes.
      for(let x=89;x<200;x+=7){
        const y=78+rand(14);
        box(x,y,7,99-y,deep);
        poly(deep,x-1,y,x+3,y-4-rand(7),x+7,y);
        for(let k=0;k<4;k++)if(rand(3))box(x+1+k%2*3,y+2+floor(k/2)*4,1,2,k%2?thread:brass);
      }
      for(const x of [115,173]){
        box(x-2,28,5,71,ink);box(x,29,1,70,thread);
        for(const y of [31,68,91]){box(x-4,y,9,3,ink);box(x-4,y,9,1,thread)}
      }
      for(const x of [101,186]){
        for(let k=0;k<4;k++){
          line(x-10,42+k*13,x+10,55+k*13,deep);
          line(x+10,42+k*13,x-10,55+k*13,deep);
        }
      }
      for(const d of [-1,1]){
        line(cx,6,cx+25*d,31,thread);
        line(cx,10,cx+25*d,35,deep,2);
        gem(cx+12*d,20,3,light);
      }
      gem(cx,14,4,gilt);
    }
    function carpet(){
      for(let y=111;y<180;y++){
        const w=13+floor((y-111)*.4)+max(0,y-139);
        const step=y<140?(y-111)%5:-1;
        box(cx-w,y,w*2+1,1,step===0?thread:step===3?deep:velvet);
        if(step===-1&&y%3===0)box(cx-w+4,y,w*2-7,1,'#100e2326');
        for(const d of [-1,1]){
          dot(cx+d*w,y,ink);dot(cx+d*(w-1),y,brass);
          dot(cx+d*(w-4),y,thread);
          if(step<0)box(cx+d*(w-8-abs(y%10-5)),y,3,1,thread);
        }
      }
      for(let k=0;k<8;k++){
        const a=k*PI/4;
        poly(thread,cx+cos(a)*24,162+sin(a)*9,cx+cos(a+.6)*7,162+sin(a+.6)*4,cx+cos(a-.6)*7,162+sin(a-.6)*4);
      }
      ring(cx,162,19,7,brass);ring(cx,162,28,11,thread);
      oval(cx,162,6,3,deep);box(cx-4,162,9,1,gilt);
    }
    function ivy(x,y,n){
      for(let j=0;j<n;j++){
        const side=j%2?1:-1,u=x+round(sin(j*.7)*2),v=y+j*4;
        line(u,v,x+round(sin((j+1)*.7)*2),v+4,ink,2);
        const len=side*(3+rand(5));
        poly(j%3?'#214354':'#306068',u,v,u+len,v-1,u+len*.6,v+4,u,v+2);
        line(u,v,u+len*.6,v+1,j%3?'#387070':'#65a190');
        if(!rand(6))box(u+len,v+2,2,2,light);
      }
    }
    function banner(x,y,h){
      for(let j=-10;j<=10;j++){
        const a=abs(j),len=h-a;
        box(x+j,y,1,len,a===9?thread:a>7||a===4?deep:velvet);
        dot(x+j,y+len-4,brass);
      }
      box(x-13,y-2,27,3,ink);box(x-13,y-2,27,1,gilt);
      line(x,y+10,x,y+h-11,gilt);
      for(const d of [-1,1])line(x+d*6,y+15,x,y+24,thread,2);
      gem(x,y+16,4,light);
    }
    function web(x,y,r){
      for(let j=0;j<11;j++){
        const a=j*tau/11,b=a+tau/11;
        line(x,y,x+cos(a)*r,y+sin(a)*r,'#dba2c79c');
        for(let k=9;k<r;k+=10){
          const u=x+cos(a+.285)*k*.8,v=y+sin(a+.285)*k*.8;
          line(x+cos(a)*k,y+sin(a)*k,u,v,'#da8ca680');
          line(x+cos(b)*k,y+sin(b)*k,u,v,'#da8ca680');
          if(!rand(5))dot(u,v,'#ffdbee');
        }
      }
    }
    p.on(bg,()=>{
      box(0,0,320,180,[ '#1a13552f','#021e3f52','#47092244','#05273452'][i]);
      if(i===1||i===3)dial();else moon();
      for(const x of [82,205]){
        box(x-3,0,7,109,ink);box(x-2,0,2,109,velvet);box(x+2,0,1,109,thread);
        for(const y of [15,52,92]){
          box(x-6,y-3,13,7,deep);box(x-6,y-3,13,1,brass);gem(x,y,3,light);
        }
      }
      for(const x of [44,276]){
        if(i===3)banner(x,9,82);
        if(i===0)banner(x,9,49);
        if(i===2)web(x,17,49);
      }
      if(i===2){web(101,14,57);web(189,6,49);web(17,165,32);web(304,164,38)}
      if(i===0||i===2)for(const x of [1,30,72,90,195,218,269,311]){
        ivy(x,-4,4+rand(11));
        if(i===0)ivy(x-6,-3,4+rand(6));
      }
      for(const x of [85,202])for(let j=0;j<4;j++){
        const y=105+j*6;
        box(x-9,y,20,6,deep);box(x-9,y,20,1,thread);box(x-8,y+2,17,1,velvet);
      }
      carpet();
      // Turned stone candle stands at the top of the book stacks.
      for(const x of [99,191]){
        box(x-2,130,5,6,ink);box(x-1,130,2,5,brass);
        box(x-5,134,11,2,ink);box(x-4,134,9,1,brass);
        box(x-5,129,11,2,brass);box(x-3,129,7,1,gilt);
      }
      for(const x of [0,319]){
        for(let j=0;j<9;j++)ivy(x+(x?-1:1)*rand(28),159+rand(18),6);
        if(i===1||i===3)for(let j=0;j<4;j++){
          const u=x+(x?-1:1)*(5+j*6),v=147+rand(20);
          box(u-2,v,5,180-v,brass);box(u-1,v,3,180-v,gilt);box(u,v-2,1,3,ink);
          wicks.push([u,v]);glow(u,v-4,16,'#ff8632',.42);
        }
      }
    });
    function gear(x,y,r,t){
      oval(x,y,r,r,ink);ring(x,y,r,r,brass);ring(x,y,r-3,r-3,thread);
      for(let j=0;j<12;j++){
        const a=t+j*PI/6,u=cos(a),v=sin(a);
        line(x+(r-1)*u-1,y+(r-1)*v-1,x+(r+2)*u-1,y+(r+2)*v-1,brass,3);
        if(j%2)line(x,y,x+(r-3)*u,y+(r-3)*v,thread,2);
        if(v<0)box(x+(r+2)*u-1,y+(r+2)*v-1,3,1,gilt);
      }
      oval(x,y,4,4,deep);ring(x,y,3,3,gilt);
    }
    function clock(t,frozen,lite){
      for(const x of [42,274]){
        gear(x,64,22,t*.29);
        if(!lite)gear(x+22,85,10,-t*.58);
      }
      for(const [a,r,col] of [[t*.09+4,18,gilt],[-t*.47,29,light],[floor(t*3)*PI/30,35,'#f88460']]){
        line(cx-6*cos(a),cy-6*sin(a),cx+cos(a)*r,cy+sin(a)*r,col,r===35?1:2);
      }
      gem(cx,cy,5,gilt);
      const x=cx+sin(t*3)*14,y=124-abs(x-cx)*.18;
      line(cx,94,x,y,ink,3);line(cx,94,x,y,gilt);
      oval(x,y,6,6,brass);ring(x,y,5,5,gilt);gem(x,y,3,light);
      if(frozen){ring(cx,cy,43,43,'#89ecff');glow(cx,cy,54,'#87efff',.34)}
    }
    function drift(t,k,lite){
      for(let j=0;j<(lite?4:10);j++){
        const a=j*2.4+t*(.28+.04*(j%4)),x=140+cos(a)*(70+k*21),y=74+sin(a*2)*27+sin(j*8)*13;
        const u=3+2*cos(t*4+j),v=sin(a*4+t)*3;
        poly(j%2?'#f1ceab':'#c2a0bd',x-u,y-v,x+u,y+v,x+u-2,y+v+6,x-u-1,y-v+5);
        line(x-u+1,y-v+2,x+u-2,y+v+2,'#945d76');
      }
    }
    function cocoons(t,k){
      for(const [u,h] of [[55,71],[113,88],[179,53],[273,39]]){
        const x=u+sin(t*1.7+u)*(3+12*k),y=h+2*sin(t+u);
        line(u,0,x,y,'#d69fb9');
        const f=(t*.43+u*.23)%1;
        star(u+(x-u)*f,y*f,1,'#ff6d90');
        oval(x,y,6,11,deep);oval(x,y,5,10,'#a05c85');
        for(let j=-6;j<=6;j+=3)line(x-4,y+j,x+4,y+j+(j%2?4:-4),'#ffc5c7');
        box(x-3,y-3,7,4,deep);dot(x-1,y-2,light);dot(x+2,y-2,light);
      }
    }
    function vigil(t,k,lite){
      for(let j=0;j<(lite?5:13);j++){
        const x=36+j*19+sin(t+j)*3,y=76+22*cos(j*2.4)+sin(t*1.4+j)*7-k*12;
        line(x-1,y,x-1,y+9,brass,3);line(x,y,x,y+7,ivory);
        line(x,y-1,x+sin(t*8+j),y-5,gilt);
        if(!lite)glow(x,y-3,10,light,.51);
      }
    }
    return s=>{
      const t=i===1?min(s.t,s.b.freezeAt??Infinity):s.t,k=wave(s),lite=s.lite;
      for(const [u,v] of wicks){
        const d=round(sin(t*7+u)+sin(t*4.2+v)*.6);
        line(u-1,v-5,u-1+d,v-9-d,'#ff8822',3);line(u,v-3,u+d,v-7-d,ivory);
      }
      if(i===1)clock(t,t<s.t,lite);
      if(i===2)cocoons(t,k);
      if(i===3)vigil(t,k,lite);
      if(!lite){
        // Project the window against the floor, including gaps between panes.
        for(let j=0;j<5;j++){
          const x=114+j*14,u=x-61+sin(t*.52+j*.2)*9;
          fade(.046+.034*sin(t*.8+j)+.12*k,()=>poly(light,x,40,x+8,40,u+23,151,u,151));
        }
        for(const [x,y] of [[18,28],[67,39],[208,31],[292,30]]){
          glow(x,y,24,'#ff973c',.21+.12*sin(t*5+x)+k*.3);
          box(x-2,y-2,2,3,ivory);
        }
        for(let j=0;j<32;j++){
          const x=(j*79+sin(t+j)*6+12)%320,y=144-(j*47+t*(3+j%5))%131;
          if(sin(j+t*2)>.87)star(x,y,1,gilt);else dot(x,y,'#fbcb92aa');
        }
      }
      if(i===0||i===2){
        // Thin drifting veils and a flock passing across the lit window.
        for(let j=0;j<6;j++){
          const x=122+(j*13+t*(1.7+j*.14))%45,y=39+j*5;
          box(x-6,y,12,1,'#bc76ad55');box(x-2,y-1,6,1,'#bc76ad55');
        }
        if(!lite)for(let j=0;j<4;j++){
          const x=196-(t*12+j*8)%140,y=48+sin(t*.9+j)*3+j*3;
          if(x<122||x>167)continue;
          const w=sin(t*7+j)*2;
          line(x-3,y+w,x,y+1,deep);line(x,y+1,x+3,y+w,deep);
        }
      }
      if(i===0){
        drift(t,k,lite);
        p.book(44,84+sin(t*1.6)*4,12);
      }
      reflection(p,s);
      for(let j=0;j<8;j++){
        const a=t*.54+j*PI/4;
        dot(cx+28*cos(a),162+11*sin(a),ivory);
      }
      if(k>0){
        fade(k,()=>{
          ring(cx,162,28,11,light);
          glow(cx,162,30,light,.5);
          for(const d of [-1,1])line(cx+16*d,112,cx+63*d,179,light);
        });
      }
    };
  }

  function ramparts(p,i){
    const {dot,box,oval,poly,line,ring,glow,star,fade}=p;
    const fire=i===7,bloom=i===6,storm=i===5;
    const hue=['#67ffef','#93daff','#ffb6d7','#ff823f'][i-4];
    // Rebuild only on a palette change, with stable placement as the sun rises.
    function terrain(front,rock,edge,peak,cloud,shadow){
      let seed=299;
      const rand=n=>(seed=seed*16807%2147483647)%n;
      function spire(x,y,r){
        box(x-r,y,r*2,168-y,front);box(x-r,y,r-2,168-y,rock);
        poly(front,x-r-2,y,x,y-r*3,x+r+2,y);
        line(x-r-2,y,x,y-r*3,edge);line(x,y-r*3,x,y-r*3-5,front);
        for(let j=y;j<161;j+=12){
          box(x-r-1,j,r*2+3,2,shadow);box(x-r-1,j,r*2+3,1,rock);
          for(let u=-r+2;u<r;u+=3)box(x+u,j+3,1,4,rand(3)?shadow:'#ffbf79');
        }
      }
      if(!storm){
        for(let j=0;j<21;j++){
          const x=j*11,y=124+rand(17),w=5+rand(6);
          box(x,y,w,161-y,rock);poly(rock,x-2,y,x+3,y-w,x+w+2,y);
          for(let k=0;k<6;k++)box(x+rand(w),y+rand(12),1,2,rand(3)?front:edge);
        }
        if(i===4){
          for(const [x,y,r] of [[64,99,7],[77,89,5],[90,75,9],[104,103,5],[114,96,5],[178,112,5],[190,99,6]])
            spire(x,y,r);
          // Arched viaduct to the keep.
          for(let x=0;x<211;x++){
            const y=116+round(5*sin(x*.076)),a=x%26-13;
            box(x,y,1,135-y+max(0,a*a-60)/3,front);
            dot(x,y,edge);if(x%6<3)box(x,y-3,1,4,front);
          }
        }
      }
      // Almost horizontal bands of reflected sky under the cloud sea.
      box(0,140,400,34,rock);
      for(let y=140;y<164;y++){
        const w=round(24+(y-140)*2+rand(17));
        box(137-w,y,w*2,1,y%3?peak:rock);
        for(let j=0;j<12;j++)box(rand(370),y,rand(28)+2,1,j%3?front:peak);
      }
      if(storm){
        for(const [x,y,w] of [[49,99,32],[156,118,23],[342,83,41]]){
          poly(front,x-w,y,x+w,y,x+7,y+37,x-8,y+29);
          poly(rock,x-w,y,x,y+30,x-10,y+4);
          for(let n=-w;n<w;n++)box(x+n,y-rand(4),1,5,rock);
          for(let n=-w+6;n<w-6;n+=9){
            const h=6+rand(16);
            poly(front,x+n-6,y,x+n,y-h,x+n+6,y);
          }
          for(let u=0;u<8;u++)box(x+u,y,1,162-y,u%3?peak:cloud);
        }
      }
      if(fire){
        for(const [x,y,r] of [[46,96,6],[65,113,7],[165,123,6],[184,113,5],[366,92,7]])spire(x,y,r);
        for(let j=0;j<24;j++){
          const x=rand(400),y=123+rand(20);
          poly(front,x-9,157,x,y,x+7,157);line(x-5,y+14,x,y,edge);
          if(j%2)box(x-1,y+8,2,12,'#ff7a3b');
        }
      }
      if(!bloom)return;
      // A wind-shaped cherry tree framing the west side of the garden.
      for(const side of [0,1]){
        const X=x=>side?400-x:x;
        for(const [x,y,u,v,w] of [[8,166,29,105,12],[28,109,17,64,9],[24,102,55,73,6],[54,73,95,59,4],[42,83,43,45,4],[21,93,3,57,6],[15,68,29,25,4],[58,72,65,44,3]]){
          if(side&&x>44)continue;
          line(X(x)-w/2,y,X(u)-w/2,v,shadow,w);
          line(X(x)+1,y,X(u)+1,v,rock,2);
        }
        for(const [x,y,r] of [[5,29,34],[32,25,27],[62,40,26],[86,53,18],[9,55,25],[41,54,15],[3,82,14]]){
          if(side&&x>44)continue;
          for(let k=0;k<44;k++){
            const u=X(x+rand(r*2)-r),v=y+rand(r)-r*.5;
            oval(u,v,4+rand(7),3+rand(5),'#642c54');
            oval(u,v-4,4+rand(5),3+rand(4),k%2?'#a34470':'#be5480');
            box(u-2,v-8,5,2,'#e98aa2');
          }
          for(let k=0;k<90;k++)box(X(x+rand(r*2)-r),y+rand(r)-r*.7,1+rand(3),2,k%2?'#ffb6b2':'#ed7498');
        }
      }
    }
    function sky(s,day){
      if(s.lite)return;
      const t=s.t;
      if(i===4){
        // Long sheets of light, with a brighter, sharply folded lower edge.
        for(let j=0;j<2;j++){
          for(let x=0;x<400;x+=2){
            const y=33+16*j+17*sin(x*.019+t*.24)+6*sin(x*.057-t*.41);
            const h=round(20+10*sin(x*.067+t*.69+j));
            const col=j?'#679cff':'#32dfcc';
            fade(.07+.05*cos(x*.11+t),()=>{
              box(x,y-h,2,h,col);box(x,y-h*.53,2,h*.53,col);box(x,y-4,2,4,col);
            });
          }
        }
      }
      if(storm){
        for(let j=0;j<21;j++){
          const x=(j*77+18*t)%510-55,y=15+18*cos(j*2.71)+10*sin(t*.8+j);
          oval(x,y,54,19,'#21204e66');oval(x+8,y-9,46,24,'#15193873');
          box(x-30,y+18,52,1,'#c3cffc4f');
        }
        if(!s.still&&t%5.5<.31&&day<1.98)glow(137,48,94,'#8cd0ff',.53*(1-t%5.5/.31));
      }
      if(fire&&s.fall<1){
        for(let j=0;j<7;j++){
          const n=(t*.23+j*.29)%1,x=52+j*65-n*120,y=8+n*133;
          fade((1-s.fall)*sin(PI*n),()=>{
            line(x,y,x+33,y-37,'#fe743a75',2);line(x,y,x+14,y-16,'#ffd380');
            glow(x,y,9,hue,.55);box(x,y,3,2,ivory);
          });
        }
      }
    }
    function distance(s,day){
      const t=s.t;
      if(storm)for(const [x,y] of [[49,99],[156,118],[342,83]]){
        for(let j=0;j<10;j++){
          const v=y+(j*19+t*52)%(155-y);
          box(x+j%8,v,1,5,'#c8eeffb8');
          if(j<4)oval(x+j*4-4,154+sin(t*3+j)*2,6,3,'#aed7ee85');
        }
      }
      const sun=day>2?179-(day-2)*18:161-32*day;
      for(let j=0;j<(s.lite?10:34);j++){
        const x=sun+(j*31%65-32)*(j%3*.34+.45)+sin(t*1.6+j)*5;
        if(sin(j+t*3)>.1)box(x,141+j*11%17,2+j%8,1,j%2?hue:'#fff4cebd');
      }
      if(fire)fade(1-s.fall,()=>{for(let j=0;j<14;j++){
        const x=sin(j*2.7)*91+92,y=144-17*abs(sin(j));
        const h=10+sin(t*6+j)*4;
        poly('#d24432',x-5,y,x-1,y-h,x,y-6,x+4,y-h+3,x+5,y);
        line(x,y,x+1,y-h*.6,gilt,2);
        if(!s.lite)glow(x,y,16,hue,.44);
      }});
    }
    function paving(rock,edge,front,shadow){
      // Broken mosaic in the near plane.
      for(const r of [69,63,47,43])ring(182,219,r,round(r*.26),r%3?rock:front);
      for(let j=0;j<32;j++){
        const a=j*PI/16;
        line(182+46*cos(a),219+12*sin(a),182+62*cos(a),219+16*sin(a),rock);
        box(181+66*cos(a),219+17*sin(a),3,1,edge);
      }
      for(let x=6;x<400;x+=22){
        const y=212+sin(x*7)*8;
        for(let j=0;j<6;j++)box(x+j*8,y+6*cos(j+x),3+j*2,1,j%2?rock:shadow);
      }
      let seed=87;
      const rand=n=>(seed=seed*16807%2147483647)%n;
      for(let j=0;j<92;j++){
        const a=rand(66),x=j%2?399-a:a,y=196+rand(26)+a*.33;
        if(bloom){
          line(x,y+7,x+3,y-4,shadow,2);
          oval(x,y,3,2,j%3?'#ae4067':'#f59cab');dot(x,y-1,ivory);
        }else if(fire){
          const h=2+rand(15);
          poly(shadow,x-5,y+12,x+4,y-h,x+6,y+12);
          line(x-3,y+8,x+4,y-h,rock);
        }else{
          line(x,y+9,x+sin(j)*6,y,shadow,2);
          if(j%3===0)box(x,y,2,2,storm?rock:edge);
        }
      }
    }
    function wind(s){
      const {t,lite,still}=s;
      const k=wave(s);
      reflection(p,s);
      if(i===4){
        for(let j=0;j<6;j++){
          const a=t*.8+j*PI/3;
          const x=92+cos(a)*31,y=53+sin(a)*11;
          line(x,y-3,x,y+2,hue);dot(x,y,ivory);
          if(!lite)glow(x,y,7,hue,.5);
        }
      }
      if(storm){
        // Puddles reflect the sky. Small splashes stay below the answer effects.
        for(let j=0;j<(lite?6:20);j++){
          const x=21+j*79%359,y=179+j*7%41,f=(t*1.8+j*.31)%1;
          box(x-9,y,13+j%8,1,'#87d3fa78');
          if(!still)fade(1-f,()=>{
            ring(x,y,round(2+f*9),1,hue);
            if(f<.4)for(const d of [-1,1])dot(x+d*f*14,y-4*sin(f*7),ivory);
          });
        }
      }else for(let j=0;j<(lite?9:36);j++){
        const a=j*1.79+t*2.7;
        const x=(j*137+t*(bloom?13:6)+sin(a)*4+12)%420-10;
        const y=(j*79+t*(bloom?12:9))%225;
        if(bloom){
          const u=sin(a)*3;
          line(x,y,x+u,y+1,hue,2);dot(x+u,y+1,ivory);
        }else{
          box(x,225-y,j%2+1,1,fire?gilt:hue);
          if(j%4===0&&!lite)glow(x,225-y,5,hue,.59);
        }
      }
      if(k>0)fade(k,()=>{
        ring(182,219,63,16,hue);
        for(let j=0;j<28;j++){
          const x=44+j*12,y=203-abs(sin(j*7))*k*27;
          line(x,y,x+sin(j*9)*4,y+2,hue,2);
        }
      });
    }
    return {sky,terrain,distance,paving,wind};
  }
  return {archive,ramparts};
})();
