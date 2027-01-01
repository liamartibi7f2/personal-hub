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
  function create(canvas,level,portrait=false){
    const raster=SilentRaster.create(),main=raster.layer(canvas.width,canvas.height);
    const out=canvas.getContext('2d');
    const render=build(raster,main,level,portrait);
    if(portrait){out.putImageData(main.image,0,0);return}
    return function draw(time,ratio,charge,event,still,lite,info){
      render(time,ratio,charge,event,still,lite,info);
      out.putImageData(main.image,0,0);
    };
  }
  function build({layer,parse,label},main,level,portrait){
    const library=level<4&&!portrait;
    const bg=library?layer(320,180):null,sprite=library?layer(128,128):null;
    let c=bg||main;
    const [shade,mid,light,white]=palettes[level%4];
    let seed=97;
    const rnd=n=>(seed=seed*16807%2147483647)%n;
    function box(x,y,w,h,color) {
      c.rect(round(x),round(y),round(w),round(h),parse(color));
    }
    function dot(x,y,color){box(x,y,1,1,color)}
    // Write fully opaque, unscaled strokes directly when safely inside the surface.
    function stroke(x,y,u,v,n,size,col){
      const {x:ox,y:oy,data,width}=c;
      const dx=u-x,dy=v-y;
      for(let j=0;j<=n;j++){
        let offset=(oy+round(y+dy*j/n))*width+ox+round(x+dx*j/n);
        if(size===1)data[offset]=col;
        else for(let h=0;h<size;h++,offset+=width)for(let k=0;k<size;k++)data[offset+k]=col;
      }
    }
    // Large limbs in the throne room use one clipped span per scanline.
    // This avoids stamping the same 28 x 28 brush on every pixel of a stroke.
    function palaceStroke(x,y,u,v,size,col){
      let a=round(c.x+x*c.sx),b=round(c.y+y*c.sy);
      let m=round(c.x+u*c.sx),n=round(c.y+v*c.sy);
      const w=Math.max(1,round(size*c.sx)),h=Math.max(1,round(size*c.sy));
      if(b>n){let tmp=a;a=m;m=tmp;tmp=b;b=n;n=tmp}
      const D=c.data,W=c.width;
      if(w<=2&&h===w){
        const len=Math.max(1,abs(m-a),n-b);
        for(let j=0;j<=len;j++){
          const X=round(a+(m-a)*j/len),Y=round(b+(n-b)*j/len);
          if(X<0||Y<0||X+w>W||Y+h>c.bottom)continue;
          const i=Y*W+X;D[i]=col;
          if(w===2)D[i+1]=D[i+W]=D[i+W+1]=col;
        }
        return;
      }
      const slope=(m-a)/Math.max(1,n-b);
      for(let j=Math.max(0,b);j<Math.min(c.bottom,n+h);j++){
        const x0=n===b?a:a+Math.max(0,j-b-h+.5)*slope;
        const x1=n===b?m:a+Math.min(n-b,j-b+.5)*slope;
        const l=Math.max(0,round(Math.min(x0,x1))),r=Math.min(W,round(Math.max(x0,x1))+w);
        if(l<r)D.fill(col,j*W+l,j*W+r);
      }
    }
    function line(x,y,u,v,color,size=1) {
      const n=Math.max(1,Math.ceil(Math.max(abs(u-x),abs(y-v))));
      const col=parse(color);
      if(level===24&&c.globalAlpha===1&&color.length===7&&c.sx>0&&c.sy>0){
        palaceStroke(x,y,u,v,size,col);return;
      }
      if(c.globalAlpha===1&&c.sx===1&&c.sy===1&&color.length<=7&&Number.isInteger(size)&&
          Number.isInteger(c.x)&&Number.isInteger(c.y)&&Math.min(x,u)+c.x>=0&&Math.min(y,v)+c.y>=0&&
          Math.max(x,u)+c.x+size<=c.width&&Math.max(y,v)+c.y+size<=c.bottom){
        stroke(x,y,u,v,n,size,col);return;
      }
      for(let i=0;i<=n;i++)c.rect(round(x+(u-x)*i/n),round(y+(v-y)*i/n),size,size,col);
    }
    // Scanline fill avoids subpixel seams on sloping edges.
    const xs=new Int32Array(64);
    function poly(color,...p) {
      const col=parse(color);
      const direct=level>=4&&c.globalAlpha===1&&c.sx===1&&c.sy===1&&color.length<=7&&
        Number.isInteger(c.x)&&Number.isInteger(c.y);
      let lo=Infinity,hi=-Infinity;
      for(let i=1;i<p.length;i+=2){lo=Math.min(lo,p[i]); hi=Math.max(hi,p[i])}
      for(let y=Math.ceil(lo);y<=hi;y++){
        let count=0;
        for(let i=0,j=p.length-2;i<p.length;j=i,i+=2){
          const a=p[i+1],b=p[j+1];
          if((a>y)===(b>y))continue;
          const x=round(p[i]+(p[j]-p[i])*(y-a)/(b-a));
          let k=count++;
          while(k>0&&xs[k-1]>x){xs[k]=xs[k-1];k--}
          xs[k]=x;
        }
        if(direct){
          const v=c.y+y;
          if(v<0||v>=c.bottom)continue;
          const row=v*c.width;
          for(let k=0;k+1<count;k+=2){
            const l=Math.max(0,c.x+xs[k]),r=Math.min(c.width,c.x+xs[k+1]+1);
            if(l<r)c.data.fill(col,row+l,row+r);
          }
        }else for(let k=0;k+1<count;k+=2)c.rect(xs[k],y,xs[k+1]-xs[k]+1,1,col);
      }
    }
    // Adjacent dragon scales repeatedly stamp the same small pixel discs.
    // Reuse their integer span widths and skip the general transformed path.
    const discs=[];
    function oval(x,y,w,h,color) {
      if(level>=4&&level<12&&w===h&&Number.isInteger(w)&&w>0&&w<=32&&
        color.length<=7&&c.globalAlpha===1&&c.sx===1&&c.sy===1&&
        Number.isInteger(c.x)&&Number.isInteger(c.y)){
        const u=c.x+round(x),v=c.y+round(y);
        if(u>=w&&v>=w&&u+w<c.width&&v+w<c.bottom){
          const spans=discs[w]??=Array.from({length:w*2+1},(_,k)=>round(w*sqrt(1-(k-w)**2/(w*w))));
          const col=parse(color);
          for(let k=0,row=(v-w)*c.width+u;k<spans.length;k++,row+=c.width){
            c.data.fill(col,row-spans[k],row+spans[k]+1);
          }
          return;
        }
      }
      for(let i=-h;i<=h;i++){
        const r=round(w*sqrt(1-i*i/(h*h)));
        box(x-r,y+i,2*r+1,1,color);
      }
    }
    function glow(x,y,r,color,alpha=.4){
      c.glow(x,y,r,color,alpha);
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
      const color=parse(col);
      if(level===24&&c.globalAlpha===1&&col.length===7&&r>0&&h>0){
        const X=round(c.x+c.sx*x),Y=round(c.y+c.sy*y);
        const R=Math.max(1,round(abs(c.sx*r))),H=Math.max(1,round(abs(c.sy*h)));
        const W=c.width,D=c.data,B=c.bottom;
        // Sweep both axes for continuous outlines, including very flat ellipses.
        for(let i=-R;i<=R;i++){
          const u=X+i;if(u<0||u>=W)continue;
          const q=round(H*sqrt(1-i*i/(R*R)));
          if(Y+q>=0&&Y+q<B)D[(Y+q)*W+u]=color;
          if(Y-q>=0&&Y-q<B)D[(Y-q)*W+u]=color;
        }
        for(let j=-H;j<=H;j++){
          const v=Y+j;if(v<0||v>=B)continue;
          const q=round(R*sqrt(1-j*j/(H*H)));
          if(X+q>=0&&X+q<W)D[v*W+X+q]=color;
          if(X-q>=0&&X-q<W)D[v*W+X-q]=color;
        }
        return;
      }
      if(c.globalAlpha===1&&c.sx===1&&c.sy===1&&col.length<=7&&Number.isInteger(c.x)&&Number.isInteger(c.y)&&
          x+c.x>=r&&y+c.y>=h&&x+c.x+r<c.width-1&&y+c.y+h<c.bottom-1){
        const {x:ox,y:oy,data,width}=c;
        for(let i=0;i<r*7;i++)data[(oy+round(y+sin(i/r)*h))*width+ox+round(x+cos(i/r)*r)]=color;
        return;
      }
      for(let i=0;i<r*7;i++)c.rect(round(x+cos(i/r)*r),round(y+sin(i/r)*h),1,1,color);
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
    if(library){scene();bg.opaque=true}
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
      const h=Math.max(1,round((r-1)*pose.open));
      const gaze=round(-1-pose.alert+sin(t*1.57)*.75);
      oval(x,y,r,h,gold);oval(x,y,r-1,h,col);
      if(h>1){oval(x+gaze,y,1,h,ink);box(x+gaze-2,y-2,2,2,'#fff')}
    }
    let kick=0,death=0,attack=0,pose=SilentLiving.rest;
    function worm(t,cast,hurt){
      const bend=sin(t*2.8)*3+kick*6-attack*4;
      const spine=[[54,83],[68,79],[77,70],[78,58],[72,47],[60,40],[48,39],[35,37]];
      // Overlapping vellum plates follow a delayed wave down the spine.
      spine.forEach(([a,b],i)=>{
        const x=a+sin(t*2.8-i*.8)*i*.55-cast*i*.7+kick*i*.8,y=b+cos(t*2.8-i*.5)*2;
        c.save();c.translate(round(x),round(y));
        if(death>.16+i*.05){c.restore();return}
        const r=10+floor(i*.8);
        const flutter=round(3*sin(t*4-i*.72)+pose.alert*3);
        poly(fold,-3,-9,6,-r-7,15+flutter,-r-9,9,-1);
        poly(paper,-2,-8,6,-r-6,13+flutter,-r-7,7,-3);
        line(6,-r-4,10+flutter,-r-5,gold);
        poly(ink,-7,-5,13,-r-8,11,-3,17,-5,10,7,-4,11);
        poly(page,-5,-5,11,-r-5,6,0,14,-3,8,5,-3,9);
        poly(paper,-5,-5,10,-r-4,3,-3);
        oval(0,0,r,r,ink);oval(0,0,r-2,r-2,shade);
        oval(-2,1,r-5,r-4,mid);oval(-3,4,r-7,4,light);
        for(let j=0;j<3;j++){
          const yy=-r+2+j*5+round(sin(t*3.1+i*.9+j)*1.4);
          if(hurt===2 && (i+j)%3===0)continue;
          poly(fold,-r,yy+4,-4,yy-2,r-5,yy,r,yy+7,4,yy+4,-4,yy+4,-r,yy+9);
          poly(j===0?paper:page,-r,yy+4,-4,yy-2,r-5,yy,r,yy+5,3,yy+2,-5,yy+3,-r,yy+7);
          line(-7,yy+2,0,yy,fold);line(2,yy+1,5,yy+1,fold);
        }
        box(-3,8,2,4+i%4,light);dot(-3,14+i%4,white);
        c.restore();
      });
      if(death<.18)book(55,87,32);
      c.save();c.translate(round(31+bend-4*cast),round(34+cos(t*2.6)*3-cast*4-kick*4-death*18));
      for(const s of [0,1]){
        const x=13+s*7,y=-26+s*5,d=round(sin(t*5+s)*3);
        poly('#751537',1,-8,x,y,x+17,y+d,x+27,y-4+d,x+20,y+4+d,x+25,y+6+d,x+11,y+5,4,-4);
        line(x,y,x+17,y+d,'#f0555d',2);
      }
      poly(ink,-18,-9,-9,-20,13,-17,24,-22,20,-10,26,-10,18,10,4,18,-16,21,-23,14,-11,7,-23,2);
      poly(mid,-16,-8,-6,-17,17,-13,16,7,6,15,-15,18,-6,8);
      poly(ink,-18,-2,0,4,10,1,7,13,-14,16,-9,8);
      // The throat expands backwards as it draws the loose letters in.
      const jaw=round(7*cast+sin(t*4)+attack*4);
      oval(-6,10,12,5+Math.max(0,jaw),ink);
      if(cast>.15)for(let i=0;i<13;i++){
        const a=i*.59-t*7;
        dot(-6+cos(a)*i*.68,10+sin(a)*i*.42,i%3?light:white);
      }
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
      const clock=t*1.6-6*cast+kick*2;
      const swivel=round(3*Math.tanh(4*sin(t*1.48))-pose.alert*2);
      for(const s of [-1,1]){
        c.save(); c.translate(48,0);c.scale(s,1);
        for(let j=0;j<6;j++){
          const x=44-3*j+round(3*cast+sin(t*3-j*.54)),y=17+8*j+f+round(s*kick*9+death*36+sin(t*3.4-j*.71)*3);
          poly(ink,8,39,x,Math.max(1,y-12),x+2,y+8,x-2,y+26,17,58);
          poly('#71313b',10,40,x-1,y-7,x,y+6,x-4,y+21,17,55);
          poly(j%2?'#3d2236':'#573145',10,40,x-4,y,x-4,y+16,17,55);
          line(13,40,x-1,y-7,gold,2);line(x-1,y-6,x-2,y+10,light);
          if(hurt<2)line(x-3,y+6,x-5,y+13,page);
          box(x-4,y+1,2,2,sun);line(x-5,y+4,x-8,y+10,'#ac6032');
          if(sin(t*3-j)>.72)line(x-9,y+3,x-4,y+6,white);
        }
        poly(ink,0,46,20,42,18,70,9,91,0,85);
        poly(gold,0,43,18,44,16,68,9,86,0,77);
        for(let i=0;i<3;i++)poly(i%2?fold:page,3+i*3,61,10+i*3,63,7+i*3,80-i*4);
        c.restore();
      }
      oval(48,57,19,20,ink);oval(48,57,17,17,gold);oval(48,57,15,15,dark);
      for(const d of [-1,1])SilentSkills.gear(pen,48+d*11,60,6,clock*d,gold);
      ring(48,57,16,16,'#ffbf62');
      for(let j=0;j<12;j++){
        const a=j*PI/6;
        line(48+cos(a)*12,57+sin(a)*12,48+cos(a)*14,57+sin(a)*14,sun);
      }
      for(const a of death>.21?[0,-1.57]:[clock+death*50,t*.3+death*18])line(48,57,48+cos(a)*11,57+sin(a)*11,light,2);
      gem(48,57,3,light);
      c.save();c.translate(swivel,round(pose.breath*2+pose.recoil*4));
      for(const s of [-1,1]){
        c.save();c.translate(48,0);c.scale(s,1);
        poly(ink,0,16,12,15,27,3,22,24,24,33,14,44,0,49);
        poly(gold,0,18,14,16,24,8,19,27,22,32,13,41,0,46);
        poly(paper,0,22,21,15,17,30,20,32,10,40,0,43);
        eye(10,30,7,t,death>.17?ink:light);
        ring(10,30,8,7,'#af532f');
        if(pose.open>.6){
          line(10,30,10+cos(clock*s)*5,30+sin(clock*s)*5,ink);
          dot(10,30,white);
        }
        poly(ink,0,30,3,21,21,18,13,25);
        line(1,26,19,19,sun,2);
        c.restore();
      }
      poly(ink,42,32,48,29,54,32,48,45);poly(light,44,33,48,31,52,33,48,41);
      gem(48,14,6,light);c.restore();
    }
    function spider(t,cast,hurt){
      for(const s of [-1,1]){
        c.save();c.translate(48,0);c.scale(s,1);
        for(let i=0;i<4;i++){
          const step=t*4+i*1.4+s*.86;
          const a=13+i*9-kick*6+sin(step)*2,b=round(9+i*11+sin(step)*5+death*38),
            u=[34,43,43,36][i]-kick*(i+3),v=round(23+i*16+cos(step)*5-cast*12+kick*sin(i*5)*10);
          for(const [col,w] of [[ink,5],[shade,3],[light,1]]){
            line(9,47+i*4,a,b,col,w);line(a,b,u,v,col,w);
          }
          gem(a+1,b+1,3,light);
          poly(ink,u,v-3,u+1,v+9,u-10,v+18,u-4,v);
          poly(page,u,v,u-1,v+8,u-8,v+15);
          if(i<2&&death<.12){
            const bend=sin(step*2)*2+kick*9;
            line(u,v+4,u+bend,v*.5,'#fda1d17a');
            line(u+bend,v*.5,u,0,'#fda1d17a');
          }
        }
        c.restore();
      }
      c.save();c.translate(round(pose.recoil*4),round(pose.breath*2-cast*5));
      oval(48,34,19,23,ink);oval(48,34,16,21,shade);
      for(let i=0;i<3;i++){
        const y=16+8*i;
        poly(mid,32,y+3,48,y+10,63,y+3,60,y+10,48,y+16,34,y+10);
      }
      for(let i=0;i<6;i++){
        const u=48+sin(i*3+t*.7)*12,v=31-(i*8+t*9)%18;
        line(u-2,v,u+2,v-2,'#ff8198');line(u,v-2,u+1,v+2,'#ffdece');
      }
      ring(48,29,15,17,'#ef386e');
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
        for(let i=0;i<2;i++){
          const u=7+i*6,v=48-i*2;
          const shut=hurt<2&&sin(t*4+i*2+s)>.94;
          oval(u,v,3,shut?1:3,ink);
          if(!shut){oval(u,v,2,2,light);dot(u-1,v-1,white)}
        }
        c.restore();
      }
      eye(48,43,5,t,light);
      if(hurt)line(51,47,58,54,fold);
      c.restore();
    }
    function monarch(t,cast,hurt){
      for(let i=0;i<16;i++){
        const a=i*PI/8+t*.3;gem(48+cos(a)*35,41+sin(a)*35,i%2?1:3,light);
      }
      ring(48,41,32,32,mid);
      const levitate=round(sin(t*2.6)*2-2*cast),kneel=round(10*SilentLiving.ease((death-.08)/.32));
      c.save();c.translate(0,kneel);
      for(const s of [-1,1]){
        c.save();c.translate(48,0);c.scale(s,1);
        for(let i=0;i<6;i++){
          const x=8+i*6+kick*7,y=round(82-i*3+sin(4*t+i)*6-kick*9);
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
        poly(ink,0,44,12,49,10,64,17,75,0,83);
        for(let j=0;j<9;j++){
          const u=2+j*7%10,v=74-(t*7+j*13)%22;
          if(sin(j+t*3)>.8)star(u,v,1,white);else dot(u,v,light);
        }
        line(2,58,19,44,mid);
        for(let j=0;j<4;j++)gem(7+j*4,55-j*4,1,light);
        poly(gold,16,38,26,30,24,40,16,44);
        gem(20,39,3,light);
        const y=round(55-cast*12+sin(t*3)*3);
        poly(ink,23,44,29,y-3,38,y-4,37,y+6,30,y+8,21,52);
        line(23,46,31,y+3,gold,3);
        for(let i=0;i<4;i++){
          const u=29+i*3,h=y-5-i+sin(t*4+i)*2;
          line(u,y-i,u-1,h,gold,3);line(u,h,u-4,h-2-cast*3,paper,2);
        }
        gem(33,y,5,light);
        poly(ink,0,18,17,16,14,36,7,46,0,48);
        poly(page,0,21,14,19,12,35,6,42,0,44);
        poly(paper,0,21,11,22,8,36,0,41);
        poly(ink,1,30,11,26,9,34,4,35);
        if(pose.open>.23)line(4,32,9,29,light,2);
        box(3,38,1,6,ink);
        c.translate(round(kick*4+cast*2),levitate-round(kick*6));
        if(death>.16){c.restore();continue}
        poly(ink,0,1,7,14,17,6,14,24,0,28);
        poly(gold,0,4,6,17,15,10,12,22,0,26);
        line(1,22,12,19,sun,2);
        c.restore();
      }
      if(death<=.16)gem(48,18+levitate-kick*6,5,light);gem(48,51,6,light);
      if(kick||death){line(47,25,49,31,sun);line(49,31,45,40,sun)}
      for(let i=0;i<3;i++)gem(48,60+i*6,2,light);
      if(hurt)line(51,25,54,30,fold);
      if(hurt===2)line(54,30,53,40,fold);
      c.restore();
      book(48,79+levitate,25);
    }
    function text(str,x,y,color,size){
      label(c,str,x,y,color,size);
    }
    // Both chapters share the pixel grid, glyphs and the same animated librarian.
    function on(ctx,render){
      const prior=c;
      c=ctx;ctx.save();
      try{render()}finally{ctx.restore();c=prior}
    }
    function fade(opacity,paint){
      const prev=c.globalAlpha;
      c.globalAlpha*=opacity;paint();c.globalAlpha=prev;
    }
    const pen={fade,width:main.width,height:main.height,layer,on,box,dot,line,poly,oval,glow,star,gem,ring,book,text};
    c=main;
    if(level===24){
      if(!portrait)return SilentPalace.create(pen,main);
      SilentObserved.draw(pen,main,194,354,{phase:1,t:1,scale:1.4});
      return;
    }
    if(level>=18){
      if(!portrait)return SilentRealm.create(pen,main,level-18);
      SilentWarBoss.draw(pen,main,level-18,192,318,{t:.7,phase:1,cast:0,hit:0,attack:0,unfold:1,lite:true,b:{},portrait:true});
      return;
    }
    if(level>=12){
      if(!portrait)return SilentHell.create(pen,main,level-12);
      SilentInfernalBoss.draw(pen,main,level-12,main.width/2,main.height*.84,
        {t:.7,phase:1,cast:0,hit:0,attack:0,death:0,entry:1,unfold:1,lite:true,b:{}});
      return;
    }
    if(level>=8){
      if(!portrait)return SilentAbyss.create(pen,main,level);
      main.translate(187,154);
      SilentBeasts.draw(pen,main,level,{t:.9,phase:1,entry:1,hit:0,strike:0,cast:0,lite:true,b:{pair:[1,1],chains:0,target:0}});
      return;
    }
    if(portrait){
      if(level<4){main.translate(8,8);[worm,owl,spider,monarch][level](.8,0,0)}
      else {
        main.translate(175,250);
        SilentLibraryBosses.draw(pen,main,level,{t:.8,ratio:1,cast:0,strike:0,phase:1,armor:3,entry:1,fall:0});
      }
      return;
    }
    if(level>=4)return SilentCitadel.create(pen,main,level);
    const scenery=SilentScenery.archive(pen,bg,level);
    // Time is supplied by the game clock, never by independent effect timers.
    return function draw(time,ratio,charge,event,still,lite,info={}){
      const s=SilentLibraryEffects.sample(level,time,ratio,charge,event,still,lite,info);
      SilentSpellcraft.pose(s);
      const {t,cast,shake,entry}=s;
      pose=s.pose=SilentLiving.pose(s);
      kick=s.hit?s.kick:0;death=s.death;attack=s.strike;
      c=main;c.save();if(shake)box(0,0,320,180,ink);c.translate(shake,0);c.blit(bg,0,0);
      scenery(s);
      for(const [x,y] of candles){
        const d=round(sin(t*7+x));
        line(x,y-2,x+d,y-6-d,gold,2);box(x,y-4,1,3,paper);
      }
      SilentSpellcraft.under(pen,s);
      const bx=238+round(s.recoil-attack*12);
      const by=99+round(sin(t*2)*3+death*(level===2?55:14));
      oval(66,149,19,3,ink);
      if(death<.56)oval(bx,149,round(31+(by-99)*.35),4,ink);
      SilentLiving.chamber(pen,s,bx,by);
      if(!lite&&entry>.5&&death<.48)glow(bx,by,65,mid,.45);
      if(death<.85){
        sprite.clear();
        on(sprite,()=>{sprite.translate(16,16);[worm,owl,spider,monarch][level](t,cast,ratio<.35?2:ratio<.7?1:0)});
        SilentCinematics.show(pen,main,s,sprite,bx-64,by-64);
      }
      SilentLibraryEffects.combat(pen,main,s);
      c.restore();
    };
  }
  function portrait(canvas,level,locked){
    const size=level>=18?384:level>=12?[126,180,206,222,276,276][level-12]:level<4?112:level<8?312:358;
    const source=document.createElement('canvas');
    source.width=source.height=size;
    create(source,level,true);
    const out=canvas.getContext('2d');
    out.imageSmoothingEnabled=false;
    out.drawImage(source,0,0,canvas.width,canvas.height);
    if(locked){
      out.globalCompositeOperation='source-in';
      out.fillStyle='#79768e';out.fillRect(0,0,canvas.width,canvas.height);
    }
  }
  return {create,portrait};
})();
