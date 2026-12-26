/* Thư Viện Câm Lặng • Native pixel grid. Scene and character layers are local to a match. */
const SilentLibraryArt = (() => {
  'use strict';
  const palettes = [
    ['#482179','#8646d7','#ca8bff','#ffe1ff'],
    ['#6c291c','#d66a27','#ffbd45','#fff3c1'],
    ['#690e3f','#c81d56','#ff547c','#ffddcc'],
    ['#153a66','#147d98','#52ebdc','#d9fffc']
  ];
  const ink='#100d22', dark='#20132f', violet='#463057', gold='#d28a42', sun='#ffe39a',
    paper='#fff1c4', page='#e6bb80', fold='#a06455', cyan='#83ffef';
  const {sin,cos,PI,round,floor,abs,sqrt}=Math;
  function layer(w,h) {
    const canvas=document.createElement('canvas');
    canvas.width=w; canvas.height=h;
    return canvas.getContext('2d');
  }
  function create(canvas,level,portrait=false) {
    const main=canvas.getContext('2d'), bg=layer(320,180), sprite=layer(96,96), hero=layer(48,48);
    main.imageSmoothingEnabled=false;
    let c=bg;
    const [shade,mid,light,white]=palettes[level%4];
    let seed=97;
    const rnd=n=>(seed=seed*16807%2147483647)%n;
    function box(x,y,w,h,color) {
      c.fillStyle=color; c.fillRect(round(x),round(y),round(w),round(h));
    }
    function dot(x,y,color){box(x,y,1,1,color)}
    function line(x,y,u,v,color,size=1) {
      const n=Math.max(1,Math.ceil(Math.max(abs(u-x),abs(y-v))));
      for(let i=0;i<=n;i++)box(x+(u-x)*i/n,y+(v-y)*i/n,size,size,color);
    }
    // Scanline fill avoids subpixel seams on sloping edges.
    function poly(color,...p) {
      let lo=Infinity,hi=-Infinity;
      for(let i=1;i<p.length;i+=2){lo=Math.min(lo,p[i]); hi=Math.max(hi,p[i])}
      for(let y=Math.ceil(lo);y<=hi;y++){
        const xs=[];
        for(let i=0,j=p.length-2;i<p.length;j=i,i+=2){
          const a=p[i+1],b=p[j+1];
          if((a>y)!==(b>y))xs.push(round(p[i]+(p[j]-p[i])*(y-a)/(b-a)));
        }
        xs.sort((a,b)=>a-b);
        for(let k=0;k+1<xs.length;k+=2)box(xs[k],y,xs[k+1]-xs[k]+1,1,color);
      }
    }
    function oval(x,y,w,h,color) {
      for(let i=-h;i<=h;i++){
        const r=round(w*sqrt(1-i*i/(h*h)));
        box(x-r,y+i,2*r+1,1,color);
      }
    }
    function glow(x,y,r,color,alpha=.4){
      const g=c.createRadialGradient(x,y,0,x,y,r);
      g.addColorStop(0,color);g.addColorStop(1,color+'00');
      c.save();c.globalAlpha*=alpha;c.fillStyle=g;c.fillRect(x-r,y-r,2*r,2*r);c.restore();
    }
    function star(x,y,r,color){
      line(x-r,y,x+r,y,color);line(x,y-r-1,x,y+r+1,color);dot(x,y,'#fff');
    }
    function gem(x,y,r,col){
      poly(ink,x,y-r-2,x+r+1,y,x,y+r+2,x-r-1,y);
      poly(col,x,y-r,x+r,y,x,y+r,x-r,y);
      line(x,y-r,x-1,y,col===light?white:sun);
    }
    function ring(x,y,r,h,col){
      for(let i=0;i<r*7;i++)dot(x+cos(i/r)*r,y+sin(i/r)*h,col);
    }
    function shelf(x,y,w,rows){
      const spines=['#713949','#423055','#343159','#734031','#4a2940','#275064','#635079','#3d2446'];
      box(x,y,w,rows*18,ink);
      for(let j=0;j<rows;j++){
        const b=y+j*18+15;
        for(let i=1;i<w-3;){
          const a=2+rnd(4),h=8+rnd(7),col=spines[rnd(8)];
          box(x+i,b-h,a,h,col);
          box(x+i,b-h,1,h,'#b188a144');box(x+i,b-h,a,1,'#d9a38155');
          if(rnd(3)){box(x+i,b-3,a,1,'#e5aa6955');box(x+i,b-h+2,a,1,'#e5aa6966')}
          i+=a+1;
        }
        box(x,b,w,3,'#342039');box(x,b,w,1,'#835057');
        box(x,b-3,w,3,'#160f2555');
      }
    }
    function pillar(x){
      box(x-7,0,15,141,ink);box(x-5,0,10,134,'#392240');
      box(x-4,0,2,135,'#673957');box(x+2,0,2,135,'#522b48');
      for(const y of [9,17,98,126,134]){
        box(x-9,y,19,5,ink);box(x-8,y,17,2,'#734157');box(x-6,y,12,1,'#ae6353');
      }
      gem(x,108,3,gold);
    }
    function scene(){
      box(0,0,320,180,'#110e20');
      // Moonlit lancet windows and receding city roofs
      const sky=['#211b47','#302658','#453373','#5d468b','#8264aa','#ae83be','#cb94ba'];
      for(let j=0;j<7;j++){
        box(75,8+j*16,170,17,sky[j]);
        for(let i=0;i<155;i++)dot(76+rnd(168),6+j*16+rnd(6),sky[j]);
      }
      for(let i=0;i<98;i++)dot(84+rnd(150),10+rnd(74),'#fce4ff');
      const mx=144;
      glow(mx,49,47,light,.65);oval(mx,49,20,20,'#d8c2fa');oval(mx,48,19,19,'#fff0dc');
      for(let i=0;i<25;i++)box(mx-14+rnd(25),36+rnd(24),1+rnd(6),1,'#e5d2e9');
      for(let i=0;i<40;i++)box(84+rnd(110),56+rnd(31),6+rnd(32),1+rnd(3),'#ad88cf99');
      for(let i=0;i<22;i++){
        const x=75+i*8,b=85+rnd(23);
        box(x,b,10,38,'#352954');poly('#352954',x-2,b,x+4,b-10-rnd(13),x+11,b);
        box(x+4,b+3,1,3,'#ce82a8');
      }
      for(const [x,w,top] of [[mx,26,3],[102,13,28],[186,13,28],[218,13,28]]){
        for(let i=-w;i<=w;i++){
          const y=top+round(w*(1-sqrt(1-(i/w)**2))*.85+abs(i)*.6);
          box(x+i,0,1,y,ink);dot(x+i,y,'#796089');dot(x+i,y+2,'#453260');
        }
        for(const s of [-1,1])box(x+s*w-2,top+w*1.4,5,110,ink);
        box(x-1,top+8,3,14,ink);
        gem(x,top+22,3,'#9772b9');
        for(const s of [-1,1])line(x,top+22,x+s*w,top+w*1.55,ink,2);
      }
      for(const y of [74,78,104])box(81,y,158,2,'#271941');
      box(77,106,160,40,'#271c38');
      for(let i=0;i<22;i++){
        box(77+i*8,100,3,13,ink);box(76+i*8,101,5,2,ink);
      }
      box(76,98,165,3,ink);box(76,98,165,1,'#91668e');
      for(let j=0;j<7;j++){
        const w=30+j*6;
        box(mx-w,111+j*5,w*2,5,'#392349');box(mx-w,111+j*5,w*2,1,'#745084');
        box(mx-w,113+j*5,w*2,2,'#21162f');
      }
      for(const [x,w] of [[0,43],[43,39],[231,47],[278,43]]){
        shelf(x,-5,w,8);
        box(x,0,w,139,'#110b2560');
        for(const y of [33,88]){
          box(x,y,w,8,ink);box(x,y,w,1,'#936052');box(x,y+3,w,1,'#643b48');
          for(let i=0;i<w;i+=8)gem(x+i,y+4,1,fold);
        }
      }
      for(const x of [7,44,82,232,276,316])pillar(x);
      for(const x of [18,67,208,292]){
        const len=x===67?30:18+(x%17);
        for(let i=0;i<len;i+=4){box(x,i,2,3,'#ad6e53');box(x+1,i+1,1,4,ink)}
        poly(ink,x,len-3,x+7,len+4,x+4,len+15,x,len+19,x-5,len+15,x-7,len+4);
        box(x-3,len+5,7,9,gold);box(x-2,len+5,5,7,sun);
        box(x,len+4,1,10,fold);box(x-5,len+13,11,1,gold);
        glow(x,len+9,29,'#ff8639',.5);
      }
      // Inlaid tiled floor
      box(0,140,320,40,'#1e162e');
      for(const [y,h,w] of [[140,4,16],[144,6,22],[150,9,31],[159,13,44],[172,9,57]]){
        for(let i=-11;i<11;i++){
          const x=147+i*w;
          box(x,y,w-1,h-1,['#3c2a48','#352541','#432c4b'][rnd(3)]);
          box(x,y,w-1,1,'#725071');box(x,y+1,1,h-2,'#5c405f');
          for(let j=0;j<5;j++)box(x+rnd(w-6),y+rnd(h-1),rnd(7),1,'#91648855');
        }
      }
      for(let i=0;i<84;i++)box(101+rnd(75),141+rnd(37),2+rnd(13),1,'#c191da45');
      for(const x of [65,246]){
        ring(x,148,44,8,'#ae769a');ring(x,148,40,6,'#815277');
        for(let i=0;i<12;i++)box(x+42*cos(i*PI/6),148+7*sin(i*PI/6),2,1,page);
      }
      for(const x of [16,105,186,306]){
        for(let j=0;j<(x===16||x===306?5:2);j++){
          const y=141-j*6,a=x-12+rnd(6);
          box(a,y,22,6,ink);box(a+1,y+1,20,4,fold);box(a+2,y+1,16,3,page);box(a+2,y+2,16,1,'#af7b63');
        }
      }
      for(const s of [0,1]){
        c.save();if(s){c.translate(320,0);c.scale(-1,1)}
        poly(ink,0,150,16,162,34,165,42,174,90,180,0,180);
        for(let j=0;j<3;j++){
          box(6+j*3,154+7*j,24,7,ink);box(8+j*3,155+7*j,20,3,'#864352');
          box(10+j*3,156+7*j,15,2,'#b78269');
        }
        c.restore();
      }
      for(const [x,y,h] of candles){
        box(x-2,y,5,h,fold);box(x-2,y,3,h,page);box(x-2,y,1,h,paper);box(x,y-3,1,4,ink);
        glow(x,y-3,18,'#ff8835',.5);
      }
      glow(145,72,83,light,.16);
    }
    const candles=[[14,100,12],[24,104,8],[99,120,10],[191,119,11],[299,97,15],[308,103,9],[34,157,12],[40,163,7],[281,163,11]];
    if(level<4 && !portrait)scene();
    function book(x,y,w){
      for(const s of [-1,1]){
        c.save();c.translate(round(x),round(y));c.scale(s,1);
        poly(ink,0,-3,w-4,-8,w+2,-5,w,4,3,8,0,7);
        poly('#983645',0,3,w,0,w,3,0,7);
        line(1,5,w-1,2,gold);
        poly(fold,0,-2,w-3,-7,w-1,1,1,4);
        poly(page,0,-2,w-4,-7,w-2,-1,1,3);
        poly(paper,0,-2,w-4,-8,w-3,-3,1,2);
        line(3,-2,w-6,-5,fold);line(3,0,w-6,-3,fold);
        c.restore();
      }
      gem(x,y+4,2,light);
    }
    function eye(x,y,r,t,col=sun){
      oval(x,y,r+2,r+1,ink);
      const h=(t%4>3.86)?1:r-1;
      oval(x,y,r,h,gold);oval(x,y,r-1,h,col);
      if(h>1){oval(x-1,y,1,h,ink);box(x-3,y-2,2,2,'#fff')}
    }
    function worm(t,cast,hurt){
      const bend=sin(t*2.8)*3;
      const spine=[[54,83],[68,79],[77,70],[78,58],[72,47],[60,40],[48,39],[35,37]];
      // Overlapping vellum plates follow a delayed wave down the spine.
      spine.forEach(([a,b],i)=>{
        const x=a+sin(t*2.8-i*.8)*i*.55-cast*i*.7,y=b+cos(t*2.8-i*.5)*2;
        c.save();c.translate(round(x),round(y));
        const r=10+floor(i*.8);
        poly(ink,-7,-5,13,-r-8,11,-3,17,-5,10,7,-4,11);
        poly(page,-5,-5,11,-r-5,6,0,14,-3,8,5,-3,9);
        poly(paper,-5,-5,10,-r-4,3,-3);
        oval(0,0,r,r,ink);oval(0,0,r-2,r-2,shade);
        oval(-2,1,r-5,r-4,mid);oval(-3,4,r-7,4,light);
        for(let j=0;j<3;j++){
          const yy=-r+2+j*5;
          if(hurt===2 && (i+j)%3===0)continue;
          poly(fold,-r,yy+4,-4,yy-2,r-5,yy,r,yy+7,4,yy+4,-4,yy+4,-r,yy+9);
          poly(j===0?paper:page,-r,yy+4,-4,yy-2,r-5,yy,r,yy+5,3,yy+2,-5,yy+3,-r,yy+7);
          line(-7,yy+2,0,yy,fold);line(2,yy+1,5,yy+1,fold);
        }
        box(-3,8,2,4+i%4,light);dot(-3,14+i%4,white);
        c.restore();
      });
      book(55,87,32);
      c.save();c.translate(round(31+bend-4*cast),round(34+cos(t*2.6)*3-cast*4));
      for(const s of [0,1]){
        const x=13+s*7,y=-26+s*5,d=round(sin(t*5+s)*3);
        poly('#751537',1,-8,x,y,x+17,y+d,x+27,y-4+d,x+20,y+4+d,x+25,y+6+d,x+11,y+5,4,-4);
        line(x,y,x+17,y+d,'#f0555d',2);
      }
      poly(ink,-18,-9,-9,-20,13,-17,24,-22,20,-10,26,-10,18,10,4,18,-16,21,-23,14,-11,7,-23,2);
      poly(mid,-16,-8,-6,-17,17,-13,16,7,6,15,-15,18,-6,8);
      poly(ink,-18,-2,0,4,10,1,7,13,-14,16,-9,8);
      for(let j=0;j<4;j++){
        const x=-18+j*5;
        poly(paper,x,0,x+5,2,x+3,8-j%2*2);
      }
      for(let j=0;j<3;j++){
        const y=-17+j*5;
        poly(fold,-21,y+11,-10,y,9,y-1,22,y-4,15,y+6,4,y+9,-12,y+6);
        poly(j===0?paper:page,-21,y+10,-10,y,9,y-1,22,y-4,14,y+3,3,y+7,-12,y+5);
        line(-12,y+2,-3,y+1,fold);line(9,y+2,15,y,fold);
      }
      poly(paper,-22,-2,-16,-6,-13,-1,-16,6);
      const jaw=round(4*cast+sin(t*4));
      poly(ink,-22,14+jaw,-8,12+jaw,10,9,5,18,-15,22+jaw);
      poly(page,-20,15+jaw,-5,15+jaw,8,11,2,17,-14,20+jaw);
      for(let i=0;i<4;i++)poly(paper,-18+5*i,15+jaw,-15+5*i,10+jaw-i,-14+5*i,16+jaw);
      eye(2,-4,8,t,hurt===2?'#ff8262':sun);
      line(-9,-13,3,-10,paper,2);line(4,-10,13,-14,paper,2);
      for(let i=0;i<3;i++){
        const y=(t*27+i*11)%33;
        box(-13+i*5,17+jaw,1,4+i,mid);box(-13+i*5,19+y,2,3,light);
      }
      c.restore();
    }
    function owl(t,cast,hurt){
      const f=round(sin(t*3.4)*5-cast*7);
      for(const s of [-1,1]){
        c.save(); c.translate(48,0);c.scale(s,1);
        for(let j=0;j<6;j++){
          const x=45-3*j,y=17+8*j+f;
          poly(ink,8,39,x,Math.max(1,y-12),x+2,y+8,x-2,y+26,17,58);
          poly('#71313b',10,40,x-1,y-7,x,y+6,x-4,y+21,17,55);
          poly(j%2?'#3d2236':'#573145',10,40,x-4,y,x-4,y+16,17,55);
          line(13,40,x-1,y-7,gold,2);line(x-1,y-6,x-2,y+10,light);
          if(hurt<2)line(x-3,y+6,x-5,y+13,page);
        }
        poly(ink,0,46,20,42,18,70,9,91,0,85);
        poly(gold,0,43,18,44,16,68,9,86,0,77);
        for(let i=0;i<3;i++)poly(i%2?fold:page,3+i*3,61,10+i*3,63,7+i*3,80-i*4);
        c.restore();
      }
      oval(48,57,19,20,ink);oval(48,57,17,17,gold);oval(48,57,15,15,dark);
      for(let j=0;j<12;j++){
        const a=j*PI/6;
        line(48+cos(a)*12,57+sin(a)*12,48+cos(a)*14,57+sin(a)*14,sun);
      }
      for(const a of [t*1.6,t*.3])line(48,57,48+cos(a)*11,57+sin(a)*11,light,2);
      gem(48,57,3,light);
      for(const s of [-1,1]){
        c.save();c.translate(48,0);c.scale(s,1);
        poly(ink,0,16,12,15,27,3,22,24,24,33,14,44,0,49);
        poly(gold,0,18,14,16,24,8,19,27,22,32,13,41,0,46);
        poly(paper,0,22,21,15,17,30,20,32,10,40,0,43);
        eye(10,30,7,t,light);
        poly(ink,0,30,3,21,21,18,13,25);
        line(1,26,19,19,sun,2);
        c.restore();
      }
      poly(ink,42,32,48,29,54,32,48,45);poly(light,44,33,48,31,52,33,48,41);
      gem(48,14,6,light);
    }
    function spider(t,cast,hurt){
      for(const s of [-1,1]){
        c.save();c.translate(48,0);c.scale(s,1);
        for(let i=0;i<4;i++){
          const a=13+i*9,b=round(9+i*11+sin(t*4+i)*5),u=[34,43,43,36][i],v=round(23+i*16+cos(t*4+i)*5-cast*12);
          for(const [col,w] of [[ink,5],[shade,3],[light,1]]){
            line(9,47+i*4,a,b,col,w);line(a,b,u,v,col,w);
          }
          gem(a+1,b+1,3,light);
          poly(ink,u,v-3,u+1,v+9,u-10,v+18,u-4,v);
          poly(page,u,v,u-1,v+8,u-8,v+15);
          if(i<2)line(u,v+4,u,0,'#fda1d17a');
        }
        c.restore();
      }
      oval(48,34,19,23,ink);oval(48,34,16,21,shade);
      for(let i=0;i<3;i++){
        const y=16+8*i;
        poly(mid,32,y+3,48,y+10,63,y+3,60,y+10,48,y+16,34,y+10);
      }
      gem(48,25,8,light);
      oval(48,56,22,18,ink);
      for(const s of [-1,1]){
        c.save();c.translate(48,0);c.scale(s,1);
        poly(page,0,45,14,43,23,32,19,57,8,68,0,72);
        poly(paper,0,45,16,45,20,38,13,58,0,68);
        poly(ink,1,59,16,50,13,59,7,62);
        line(5,59,13,54,light,2);
        poly(ink,6,65,16,60,15,75,4,85,9,73);
        poly(paper,10,66,14,64,13,74,7,81);
        for(let i=0;i<2;i++)gem(7+i*6,48-i*2,2,light);
        c.restore();
      }
      eye(48,43,5,t,light);
      if(hurt)line(51,47,58,54,fold);
    }
    function monarch(t,cast,hurt){
      for(let i=0;i<16;i++){
        const a=i*PI/8+t*.3;gem(48+cos(a)*35,41+sin(a)*35,i%2?1:3,light);
      }
      ring(48,41,32,32,mid);
      for(const s of [-1,1]){
        c.save();c.translate(48,0);c.scale(s,1);
        for(let i=0;i<6;i++){
          const x=8+i*6,y=round(82-i*3+sin(4*t+i)*6);
          poly(ink,0,32,24,42,x+6,y,0,89);
          poly(i%2?shade:mid,1,37,20,44,x+4,y,0,82);
          line(19,46,x+3,y,light);
        }
        poly(ink,0,40,30,36,21,52,3,74);
        poly(gold,0,45,27,38,18,49,2,69);
        poly(dark,0,47,19,44,0,66);
        for(let i=0;i<4;i++){
          const x=6+i*6,y=round(81-i*3+sin(t*4+i)*4);
          poly(i%2?'#162044':'#24517a',x-4,57,x,52,x+6,y,x,y-4,x-1,y+3);
          line(x+1,58,x+5,y-2,i%2?mid:light);
          dot(x+2,y-7,white);
        }
        line(2,58,19,44,mid);
        for(let j=0;j<4;j++)gem(7+j*4,55-j*4,1,light);
        poly(gold,16,38,26,30,24,40,16,44);
        gem(20,39,3,light);
        const y=round(55-cast*12+sin(t*3)*3);
        for(let i=0;i<4;i++)line(29+i*3,y-i,27+i*3,y-6-i,paper,2);
        gem(33,y,5,light);
        poly(ink,0,18,17,16,14,36,7,46,0,48);
        poly(page,0,21,14,19,12,35,6,42,0,44);
        poly(paper,0,21,11,22,8,36,0,41);
        poly(ink,1,30,11,26,9,34,4,35);
        line(4,32,9,29,light,2);
        box(3,38,1,6,ink);
        poly(ink,0,1,7,14,17,6,14,24,0,28);
        poly(gold,0,4,6,17,15,10,12,22,0,26);
        line(1,22,12,19,sun,2);
        c.restore();
      }
      gem(48,18,5,light);gem(48,51,6,light);
      for(let i=0;i<3;i++)gem(48,60+i*6,2,light);
      if(hurt)line(51,25,54,30,fold);
      if(hurt===2)line(54,30,53,40,fold);
      book(48,79,25);
    }
    function player(t,action){
      const bob=round(sin(t*3)),wave=round(sin(t*5)*2);
      box(12,39,10,6,ink);box(24,39,11,6,ink);
      box(14,40,6,2,fold);box(26,40,6,2,fold);
      c.translate(0,bob);
      poly(ink,16,18,29,19,34,39,21,43,10,39,1,40+wave,10,27);
      poly('#115368',16,19,28,21,31,38,19,41,11,37,4,38+wave,12,27);
      poly('#258889',17,22,23,24,14,36,6,37+wave);
      poly('#15364e',23,24,28,25,31,38,18,40);
      line(11,37,18,40,gold);line(18,40,31,38,sun);
      poly(ink,6,21,11,10,8,3,25,5,34,14,32,24,22,29,12,26);
      poly('#1e8883',8,20,13,9,10,5,24,7,32,15,30,23,22,27,13,24);
      poly('#5cdbba',11,6,24,7,31,14,22,11,14,11);
      poly('#14516b',9,21,14,12,23,10,16,21,22,26);
      oval(24,19,9,7,ink);
      line(16,16,22,11,gold);line(22,11,32,14,sun);
      for(const x of [21,28])box(x,17,2,4,cyan);
      box(13,24,15,3,'#b84548');box(17,24,11,1,'#ffac67');
      gem(20,27,2,cyan);
      line(24,33,32,29,fold,3);
      const y=round(9-action*6),x=round(42+action*4);
      line(30,34,x,y,gold);poly(cyan,34,25,36,y+5,x,y,x-1,y+10);
      line(35,24,x,y,paper);star(x,y,2,cyan);
      book(29,33,8);
    }
    function text(str,x,y,color,size){
      c.font='bold '+size+'px "Segoe UI", sans-serif';c.textAlign='center';
      c.lineWidth=2;c.strokeStyle=ink;c.strokeText(str,round(x),round(y));
      c.fillStyle=color;c.fillText(str,round(x),round(y));
    }
    // Each guardian casts a different projectile using the same impact deadline.
    function spell(x,y,t,r){
      if(level===0){
        for(let i=5;i>0;i--)oval(x+i*5,y-i*2,Math.max(1,r-i),Math.max(1,r-i),i%2?mid:shade);
        oval(x,y,r,r,shade);oval(x-1,y-1,r-2,r-2,mid);star(x,y,r-3,white);
      }else if(level===1){
        oval(x,y,r,r,dark);ring(x,y,r,r,light);
        for(let i=0;i<8;i++)dot(x+(r-2)*cos(i*PI/4),y+(r-2)*sin(i*PI/4),paper);
        line(x,y,x+cos(t*18)*r,y+sin(t*18)*r,sun);
        line(x,y,x+cos(t*7)*(r-3),y+sin(t*7)*(r-3),gold);
      }else if(level===2){
        for(let i=0;i<6;i++){
          const a=i*PI/3+t*4,b=a+PI/3;
          line(x,y,x+cos(a)*r*1.5,y+sin(a)*r*1.5,light);
          for(const k of [.6,1])line(x+cos(a)*r*k,y+sin(a)*r*k,x+cos(b)*r*k,y+sin(b)*r*k,white);
        }
        gem(x,y,3,light);
      }else{
        for(let i=-1;i<=1;i++){
          const u=x+abs(i)*9,v=y+i*r,d=r+3;
          poly(mid,u-d,v,u+2,v-3,u+d,v,u+2,v+3);
          line(u-d,v,u+d,v,light);line(u-d,v,u,v,white);
        }
      }
    }
    // Both chapters share the pixel grid, glyphs and the same animated librarian.
    function on(ctx,render){
      const prior=c;
      c=ctx;ctx.save();
      try{render()}finally{ctx.restore();c=prior}
    }
    const pen={layer,on,box,dot,line,poly,oval,glow,star,gem,ring,book,player,text};
    c=main;
    if(portrait){
      if(level<4)[worm,owl,spider,monarch][level](.8,0,0);
      else {
        main.translate(108,188);
        SilentLibraryBosses.draw(pen,main,level,{t:.8,ratio:1,cast:0,strike:0,phase:1,armor:3,entry:1,fall:0});
      }
      return;
    }
    if(level>=4)return SilentCitadel.create(pen,main,level);
    // Time is supplied by the game clock, never by independent effect timers.
    return function draw(time,ratio,charge,event,still,lite,info={}){
      const t=still?0:time/1000,dt=event?(time-event.at)/1000:5;
      const hit=event?.damage>0, dying=ratio===0, impact=dt-.32;
      const flash=hit && impact>=0 && impact<.11 && !still;
      const recoil=still?0:Math.max(0,1-abs(impact-.07)*5);
      const cast=still?0:Math.max(0,(charge-.58)/.42);
      const fall=dying?Math.min(1,Math.max(0,(dt-.47)*1.35)):0;
      c=main;c.drawImage(bg.canvas,0,0);
      if(!lite&&!still){
        for(let i=0;i<42;i++){
          const x=(i*79+sin(t+i)*5)%320,y=142-(i*47+t*(3+i%5))%131;
          if(sin(i+t*2)>.8)star(x,y,1,page);else dot(x,y,'#fbcb9299');
        }
      }
      for(const [x,y] of candles){
        const d=round(sin(t*7+x));
        line(x,y-2,x+d,y-6-d,gold,2);box(x,y-4,1,3,paper);
      }
      const bx=238+(hit?round(recoil*6):-round(recoil*12)),by=99+round(sin(t*2)*3);
      oval(66,149,19,3,ink);oval(243,149,33,4,ink);
      if(!lite){glow(bx,by,65,mid,.45);glow(77,122,25,'#23dcca',.19)}
      SilentLibraryEffects.aura(pen,66,149,t,info.combo||0,still,lite);
      c=hero;c.clearRect(0,0,48,48);c.save();player(t,hit&&dt<.45&&!still?sin(dt*7):0);c.restore();
      c=main;c.drawImage(hero.canvas,43-(hit?0:round(recoil*5)),104);
      c=sprite;c.clearRect(0,0,96,96);
      [worm,owl,spider,monarch][level](t,cast,ratio<.35?2:ratio<.7?1:0);
      if(flash){
        c.globalCompositeOperation='source-atop';box(0,0,96,96,'#fff4cd88');c.globalCompositeOperation='source-over';
      }
      c=main;
      if(dying&&!still){
        for(let i=0;i<96;i+=4){
          const f=Math.min(1,fall*(1+(i%7)*.16));
          c.globalAlpha=1-f;
          c.drawImage(sprite.canvas,0,i,96,4,bx-48+round(sin(i)*f*19),by-48+i+round(f*f*(96-i)),96,4);
        }
        c.globalAlpha=1;
        glow(146,80,180,'#ffba65',fall*.6);
        book(240,142,24);
      }else if(!dying)c.drawImage(sprite.canvas,bx-48,by-48);
      if(cast>0 && !dying){
        const r=3+round(cast*9);
        glow(190,100,30,light);ring(190,100,r+4,r+4,light);
        spell(190,100,t,r);
      }
      if(flash&&!lite){
        ring(222,91,round(6+impact*146),round(4+impact*118),light);
        for(let i=0;i<5;i++)star(222+cos(i*5)*21,91+sin(i*5)*17,2,white);
      }
      if(dt>1.5||!event)return;
      if(hit && dt<.55 && !still){
        const letters=event.letters,n=letters.length;
        letters.forEach((s,i)=>{
          const p=(dt-i*.17/n)/.32;
          if(p<0||p>1)return;
          const x=85+p*139,y=111-25*p-34*sin(p*PI)+sin(i*4)*6;
          const col=event.damage===150?sun:event.damage===100?cyan:paper;
          line(x-7,y+2,x,y,col);text(s,x,y,col,10);
        });
      } else if(!hit && dt<.36 && !still){
        const x=196-dt*345,y=96+dt*68;
        spell(x,y,t,8);
      }
      if(impact>=0 && impact<1.1){
        const x=hit?222:70,y=hit?91:120;
        if(!still){
          if(impact<.16){
            star(x,y,round(13-impact*65),hit?sun:light);
            if(hit&&event.damage===150){
              const r=round(impact*130);
              ring(x,y,r,r,sun);line(x-r,y+r,x+r,y-r,paper,2);
            }
          }
          const n=lite?6:dying?52:18;
          for(let i=0;i<n;i++){
            const p=impact*(28+(i*37)%70),u=x+cos(i*4)*p,v=y+sin(i*4)*p-53*impact+96*impact**2;
            if(v>152)continue;
            box(u,v,dying?5:3,2,hit?(i%2?paper:gold):light);
            if(dying)box(u+1,v+2,3,1,fold);
          }
        }
        text(hit?'−'+event.damage:'−1',x,hit?65-(still?0:impact*24):92,hit?sun:'#ff8294',14);
      }
    };
  }
  function portrait(canvas,level,locked){
    const size=level<4?96:216;
    const source=layer(size,size);
    create(source.canvas,level,true);
    const out=canvas.getContext('2d');
    out.imageSmoothingEnabled=false;
    out.drawImage(source.canvas,0,0,canvas.width,canvas.height);
    if(locked){
      out.globalCompositeOperation='source-in';
      out.fillStyle='#79768e';out.fillRect(0,0,canvas.width,canvas.height);
    }
  }
  return {create,portrait};
})();
