/* Chapters III and IV. Bake geometry once per encounter, including the
   transformed worlds. Only moving pieces and the phase boundary are live. */
const SilentWorlds=(()=>{
  'use strict';
  const {sin,cos,round,abs,max,min,floor,PI,sqrt}=Math;
  const tau=PI*2,ink='#0c0b21',gold='#f6b85e',cream='#fff4cb',aqua='#84ffec';
  const clamp=x=>max(0,min(1,x)),ramp=(x,a,b)=>clamp((x-a)/(b-a));
  const phases=[2,2,2,3,2,2,2,2,3,3];
  function create(p,c,level,base){
    const {on,box,dot,line,oval,poly,star,gem,glow,ring,fade}=p;
    const j=level-8,hue=['#85faff','#67ffdf','#f291ff','#ffd073','#ff742e','#59edcc','#ffa84c','#ff486d','#ff973e','#ca89ff'][j];
    let seed,up,last;
    const rnd=n=>(seed=seed*16807%2147483647)%n;
    function spire(x,y,w,bottom,wall,edge,lit){
      box(x-w,y,w*2+1,bottom-y,wall);
      box(x-w,y,2,bottom-y,edge);
      poly(wall,x-w-3,y,x,y-3*w,x+w+3,y);
      line(x-w-2,y,x,y-3*w,edge);line(x,y-3*w-6,x,y-3*w,wall);
      for(let h=y;h<bottom-5;h+=14){
        box(x-w-2,h,w*2+5,3,wall);box(x-w-2,h,w*2+5,1,edge);
        for(let a=-w+3;a<w-1;a+=4)box(x+a,h+4,1,5,rnd(4)?lit:edge);
      }
    }
    function wheel(x,y,r,col,edge,n){
      for(const d of [0,3,10])ring(x,y,r-d,r-d,d===3?edge:col);
      for(let a=0;a<n;a++){
        const u=cos(a*tau/n),v=sin(a*tau/n);
        line(x+u*(r-9),y+v*(r-9),x+u*(r-4),y+v*(r-4),edge);
        if(a%4===0)gem(x+u*(r-6),y+v*(r-6),3,col);
      }
    }
    function port(){
      if(up){
        box(0,0,448,202,'#2517557f');
        for(let i=0;i<12;i++){
          const x=76+i*34,y=71+round(31*sin(i*3.6));
          spire(x,y,8,154,'#263568','#4a81a7','#7efedf');
          for(let j=0;j<7;j++)box(x-7,155+j*5,14-j,2,'#91fff159');
        }
        for(let j=0;j<3;j++)ring(329,114,80+j*7,73+j*6,'#9bfff66b');
      }
      // The promontory and beacon sit just in front of the last sunset ridge.
      for(let k=0;k<24;k++){
        const x=rnd(98),y=92+rnd(27);
        spire(x,y,3+rnd(4),124,'#623c5e','#b56168','#ffe599');
      }
      for(let k=0;k<20;k++){
        const x=rnd(100);
        poly('#332e53',x-23,132,x,115+rnd(11),x+23,132);
        box(x-9,132,21,1,'#ffe7b6');
      }
      poly('#442943',25,121,32,54,45,54,51,121);
      for(let k=0;k<4;k++){
        box(32-k,60+k*15,9+k,15,k%2?'#e7906c':'#fff2c6');
        box(41,62+k*15,3,7,ink);
      }
      box(24,55,28,4,ink);box(29,41,18,14,'#682849');box(32,42,12,11,cream);
      poly(ink,25,42,38,30,51,42);line(38,21,38,32,ink);
      for(let k=0;k<13;k++)box(31+rnd(17),134+rnd(32),1+rnd(11),1,'#ffe1a278');
      for(let k=0;k<5;k++){
        const x=170+k*12,y=109+rnd(11);
        poly('#7e4962',x-13,125,x,y,x+11,125);box(x-9,125,19,1,cream);
      }
    }
    function palace(){
      box(0,0,448,205,up?'#081435a4':'#082e4a55');
      for(let k=0;k<26;k++){
        const x=rnd(448);
        spire(x,125+rnd(49),4+rnd(6),207,'#113454','#235976','#48a498');
      }
      for(const [x,y,w] of [[110,109,13],[162,107,12],[136,74,19],[51,134,12],[395,93,14]]){
        const edge=up?'#4e67a1':'#4597a4',stone='#122948';
        oval(x,y,w,w,edge);oval(x+3,y,w-4,w,stone);
        for(let a=-2;a<=2;a++)line(x,y-w,x+a*w*.45,y,edge);
        box(x-w,y,2*w,195-y,stone);
        for(let h=y;h<192;h+=20){
          box(x-w-3,h,2*w+6,4,edge);box(x-w,h+1,2*w,1,stone);
          for(let u=x-w+3;u<x+w-2;u+=6){
            box(u,h+7,3,10,edge);box(u+1,h+8,1,9,aqua);dot(u+1,h+6,cream);
          }
        }
        line(x,y-w-10,x,y-w,edge,2);gem(x,y-w-9,3,gold);
      }
      for(let k=0;k<85;k++){
        const x=rnd(447),y=195+rnd(12);
        poly('#0b213f',x-7,208,x,y-rnd(16),x+6,208);
      }
      if(up){
        glow(136,58,95,'#4095ff',.48);
        for(let k=0;k<18;k++){
          const y=16+5*k,r=round(104/(1+k*.23));
          oval(136,y,r,7,k%3?'#2275a9a8':'#2d9fc4a1');
          if(k%2===0)ring(136,y,r,6,k%4?'#4b92c0':'#5ad6df');
          if(k%3===0)oval(136,y,r-1,4,'#164978');
        }
      }
    }
    function organ(){
      box(0,0,448,205,up?'#430d4647':'#07042552');
      // A submerged cathedral organ. The second score hangs from the ceiling.
      for(const [x,n] of [[0,10],[144,8],[382,9]]){
        for(let k=0;k<n;k++){
          const u=x+k*8,h=32+round(88*abs(cos(k*.29+x)))+rnd(20);
          const y=up?0:205-h,v=up?h:205-h;
          box(u,y,8,h,ink);box(u+1,y,5,h,'#40235e');box(u+2,y,1,h,'#a466ac');
          box(u+1,v-2,6,4,'#884980');box(u+2,v-1,4,2,ink);
          for(const a of [9,16,24])box(u,v+(up?-a:a),7,1,a===16?gold:'#b467a1');
        }
      }
      wheel(101,68,43,'#a162ac','#593376',36);
      for(let k=0;k<14;k++){
        const u=k*36;
        line(u,0,u,15+rnd(27),'#4d3460');gem(u,17+rnd(4),2,hue);
      }
      for(let k=0;k<68;k++){
        const x=rnd(448),y=168+rnd(37);
        line(x,205,x+4,y,'#262042',2);oval(x+4,y,4,2,'#426ab0');dot(x+3,y-1,aqua);
      }
    }
    function heavens(){
      // Inverted towers ascend into the ocean above the eclipse.
      box(0,0,448,205,up?'#230b3699':'#150b305e');
      for(let k=0;k<26;k++){
        const x=rnd(448),y=12+rnd(up?78:48),w=4+rnd(11);
        box(x-w,0,w*2,y,'#241538');
        poly('#241538',x-w-3,y,x,y+w*3,x+w+3,y);
        line(x-w-3,y,x,y+w*3,'#e49387');
        for(let u=-w+2;u<w;u+=4)box(x+u,y-14,1,12,'#ac5e77');
        box(x-w-2,y,w*2+4,1,gold);
      }
      const x=174,y=100;
      glow(x,y,94,up?'#ee6cac':'#f79641',.56);
      wheel(x,y,up?74:61,'#eb9473','#974e75',52);
      oval(x,y,47,47,last?'#fffde4':'#fff1a1');oval(x,y,44,44,ink);
      for(let k=0;k<6;k++)ring(x,y,91-k*6,8+k*2,k%2?'#bb567b':gold);
      oval(x,y-10,37,31,ink);
      for(let k=0;k<36;k++)dot(x-24+rnd(48),y-23+rnd(33),cream);
      if(up){
        for(const d of [-1,1])for(let a=0;a<8;a++){
          const u=x+d*(22+a*6),v=y+11-a*5;
          poly(last?'#aa7796':'#f5ac83',u,v,u+d*7,v-4,u+d*3,v+18,u-d*4,v+29);
          line(u,v,u-d*4,v+29,cream);
        }
      }
      for(let k=0;k<24;k++){
        const u=rnd(448);
        spire(u,164+rnd(20),4+rnd(6),198,'#1a1236','#844267','#da8f80');
      }
    }
    function hellSky(dst){
      const middle=['#834155','#17424f','#653044','#7c1b48','#a1392a','#4f2a71'][j-4];
      const low=['#ffb257','#71bca7','#d67137','#ff456a','#ffcf69','#e87e8d'][j-4];
      dst.sky(200,[[0,ink],[.62,middle],[1,low]]);
      for(let k=0;k<230;k++)dot(rnd(448),rnd(156),'#fff1cd78');
      if(up)box(0,0,448,207,[ '#9a1e134b','#04234461','#37050667','#9a022746','#cf270e6d','#2c024966'][j-4]);
      for(let a=0;a<3;a++){
        const col=['#2b153f55','#3717338c','#1d112fd1'][a];
        for(let x=0;x<448;x++){
          const y=round(131+a*19+14*sin(x*.038+a)+9*cos(x*.091+a)+rnd(6));
          box(x,y,1,207-y,col);
        }
      }
    }
    function lava(y,edge){
      box(0,y,448,210-y,'#82243a');
      for(let k=0;k<440;k++){
        const x=rnd(448),v=y+rnd(210-y);
        box(x,v,3+rnd(33),1,k%3===0?edge:k%2?'#eb5327':'#3e1727');
      }
    }
    function bones(){
      const x=147,y=88;
      glow(x,y,85,'#ff7b2a',.63);
      oval(x,y,37,37,up?'#fff1ae':'#ffb760');oval(x+9,y-6,34,34,'#601d31');
      for(let k=0;k<20;k++)box(x-70+rnd(108),60+rnd(52),12+rnd(60),1+rnd(3),'#5a193878');
      lava(177,'#ffb150');
      // The skeleton of a dead titan spans the ash field.
      for(let k=0;k<12;k++){
        const u=24+k*38,v=39+abs(sin(k*.52))*105,d=k%3===0?-1:1;
        poly('#251224',u-19,201,u-8,v+34,u+24*d,v,u+3,v+38,u+15,201);
        if(up){
          line(u+2,v+41,u-5,v+55,'#ef6432',2);
          line(u-5,v+55,u+1,v+71,gold);
          glow(u,v+55,19,'#ff6819',.37);
        }
        line(u-8,v+34,u+24*d,v,'#b05040',2);line(u-8,v+34,u-17,192,'#833c37',3);
        line(u+3,v+38,u+15,198,'#521c28',3);
        for(let q=0;q<3;q++)line(u-6,v+44+q*14,u+1,v+48+q*14,'#572532');
      }
      for(const u of [23,169,406]){
        oval(u,170,21,18,'#331729');
        for(const d of [-1,1]){
          poly('#331729',u+13*d,166,u+d*33,136,u+d*26,164,u+d*11,175);
          oval(u+8*d,170,6,5,ink);box(u+8*d-2,169,5,1,hue);
          line(u+15*d,154,u+d*33,136,'#c45a43');
        }
        for(let a=-2;a<=2;a++)box(u+a*5-2,182,4,10,'#562739');
      }
      for(let a=0;a<40;a++){
        const u=rnd(448);
        poly(ink,u-16,208,u,182+rnd(22),u+18,208);
      }
    }
    function tree(x,y,len,a,n){
      const u=x+len*cos(a),v=y-len*sin(a);
      line(x,y,u,v,ink,n+1);line(x,y,u,v,'#28505a');
      if(n>0){
        tree(u,v,len*.78,a+.14+rnd(46)*.01,n-1);
        tree(u,v,len*.75,a-.22-rnd(49)*.01,n-1);
      }
    }
    function graveyard(){
      glow(155,77,95,aqua,.48);
      oval(155,77,34,34,'#8de0d2');oval(157,78,31,31,up?'#ccffe0':'#42717f');
      for(let k=0;k<29;k++)box(89+rnd(95),58+rnd(49),7+rnd(47),1+rnd(3),'#28385682');
      for(let k=0;k<12;k++)spire(70+rnd(345),110+rnd(34),5+rnd(9),187,'#14213a','#265165','#52bfad');
      spire(103,83,15,180,'#11182f','#39737c','#66c7b4');
      tree(8,188,48,1.3,5);tree(411,207,54,1.78,5);
      for(let u=0;u<448;u+=8){
        const y=133+round(9*sin(u*.038));
        line(u,y,u,194,ink,2);poly(ink,u-2,y,u+1,y-8,u+4,y);
        line(u,y+7,u+8,140+9*sin((u+8)*.038),ink,2);
      }
      box(0,171,448,37,'#16233a');
      for(let k=0;k<28;k++){
        const u=k*17+rnd(9),v=153+rnd(42);
        if(k%3){
          box(u-2,v,6,211-v,ink);box(u-10,v+6,21,4,ink);
          box(u-10,v+6,21,1,'#487078');box(u-2,v,1,205-v,'#487078');
        }else{
          oval(u,v,10,10,ink);box(u-10,v,21,205-v,ink);
          line(u-6,v,u+6,v,'#3f7373');line(u,v-3,u,v+9,'#3f7373');
        }
      }
    }
    function prison(){
      for(let a=0;a<22;a++){
        const x=rnd(448),y=34+rnd(99);
        box(x,y,15,211-y,'#311736');
        for(let k=0;k<5;k++)box(x+3,y+7+14*k,8,3,'#914345');
      }
      for(const x of [19,144,379]){
        const r=x===144?48:27;
        wheel(x,74,r+14,'#9f563c','#442338',32);
        oval(x,74,r,r,ink);box(x-r,74,2*r+1,132,ink);
        oval(x,74,r-6,r-6,up?'#eb6324':'#a73126');
        box(x-r+6,74,2*r-11,130,up?'#e86729':'#a4392a');
        for(let k=0;k<20;k++){
          const a=x-r+7+rnd(2*r-18);
          box(a,69+rnd(85),3,45,'#ffb63c5e');
        }
        for(let a=-r+8;a<r;a+=9){
          const v=round(74-sqrt(max(0,r*r-a*a)));
          box(x+a,v,5,up?42+rnd(42):207-v,ink);box(x+a,v,1,58,'#823a32');
        }
        if(!up)for(const y of [88,145,158])box(x-r,y,r*2,6,ink);
      }
      for(let k=0;k<3;k++){
        const x=65+146*k;
        for(let y=0;y<201;y+=13){
          box(x,y,24,13,ink);box(x+1,y+1,22,10,'#50263a');box(x+2,y+2,2,8,'#984236');
        }
      }
      lava(184,gold);
    }
    function windowRose(x,y,r){
      oval(x,y,r+6,r+6,ink);
      for(let k=0;k<16;k++){
        const a=k*PI/8,u=x+cos(a)*r,v=y+sin(a)*r;
        for(const d of [-1,1]){
          const m=x+cos(a+.18*d)*r*.65,n=y+sin(a+.18*d)*r*.65;
          poly(d===1?'#821642':'#cf2758',x,y,m,n,u,v);
          line(u,v,m,n,'#db755e');
        }
      }
      ring(x,y,r+3,r+3,'#db755e');gem(x,y,6,gold);
    }
    function cathedral(){
      const y=up?76:107,r=up?62:41;
      glow(174,y,107,'#ea1437',.75);oval(174,y,r,r,'#ef2851');
      oval(170,y-4,r-5,r-5,up?'#ff7386':'#dc3755');
      for(let k=0;k<99;k++){
        const a=rnd(628)*.01,d=rnd(r-8);
        box(171+cos(a)*d,y+d*sin(a),1+rnd(8),1+rnd(4),'#ae184645');
      }
      wheel(174,y,r+14,'#e9866a','#aa405e',48);
      for(const x of [34,388])windowRose(x,80,51);
      for(const x of [3,89,258,426]){
        box(x-8,0,17,209,ink);box(x-5,0,5,209,'#442239');box(x+5,0,1,209,'#aa405e');
        for(let k=0;k<5;k++){
          box(x-13,k*45,27,6,'#56253a');box(x-12,k*45,25,1,'#cf705d');
          gem(x,k*45+12,4,hue);
        }
        for(const d of [-1,1])for(let a=0;a<3;a++){
          const u=x+78*d,v=-16-a*12;
          line(x,55-a*12,u,v,ink,7);line(x,53-a*12,u,v,'#924756');
        }
      }
      for(let k=0;k<22;k++){
        const x=k*22,y=150+rnd(38);
        spire(x,y,6+rnd(5),209,ink,'#552138','#da374c');
      }
      box(0,180,448,28,ink);box(0,179,448,2,'#912540');
      for(let k=0;k<8;k++)box(139-6*k,178+k*4,71+12*k,1,'#a63553');
    }
    function caldera(){
      const x=119,y=60,r=last?49:34;
      glow(x,y,94,'#ff742a',.75);oval(x,y,r+3,r+3,gold);oval(x,y,r,r,'#b5352d');
      for(let k=0;k<12;k++){
        const a=k*tau/12;
        let u=x,v=y;
        for(let b=1;b<=5;b++){
          const m=x+cos(a)*r*b/5+sin(k*b)*4,n=y+sin(a)*r*b/5;
          if(up)line(u,v,m,n,last?cream:gold,last?2:1);
          u=m;v=n;
        }
      }
      if(last)glow(x,y,42,cream,.8);
      for(const [x,y,w] of [[23,93,72],[407,118,101],[155,117,103]]){
        poly('#251429',x-w,205,x-19,y,x+14,y-3,x+w,205);
        for(let k=0;k<42;k++){
          const d=k%2?-1:1,u=x+d*rnd(15);
          let m=u,n=y;
          for(let a=1;a<=6;a++){
            const v=y+(206-y)*a/6,b=u+d*a*(k%11)+rnd(8);
            line(m,n,b,v,k%6?'#572033':k%12?gold:'#ff451c',k%6?3:2);m=b;n=v;
          }
        }
        oval(x,y,18,4,gold);glow(x,y,47,'#f9410b',.7);
      }
      lava(181,'#ffd075');
      for(let k=0;k<30;k++){
        const x=rnd(448),y=155+rnd(44);
        poly(ink,x-14,209,x,y,x+10,209);line(x,y,x+9,199,'#bf4430',2);
      }
    }
    function throne(){
      const x=160,y=93;
      for(let k=0;k<5;k++){
        const u=rnd(420);glow(u,rnd(105),81,'#933eaa',.34);
      }
      for(const u of [16,56,265,415]){
        box(u-13,0,27,209,ink);
        for(let a=-10;a<13;a+=4)box(u+a,0,2,205,'#4f264d');
        for(let k=0;k<6;k++){
          const v=6+k*36;
          box(u-16,v,33,8,ink);box(u-17,v,34,1,gold);gem(u,v+6,4,hue);
        }
        for(const d of [-1,1])line(u,89,u+59*d,0,ink,8);
      }
      for(let k=0;k<4;k++){
        const r=84-k*10;ring(x,y,r,r,k%2?'#f2a66b':'#b16697');
      }
      wheel(x,y,78,'#e2a76e','#ab5798',60);
      oval(x,y,53,53,ink);
      if(up&&!last){
        for(let k=0;k<14;k++){
          const u=x+(k%2?1:-1)*(20+k*3),v=y-32+k*5;
          poly('#ca7e72',u,v,u+(k%2?17:-17),v-35,u+(k%2?12:-12),v+4,x,y+31);
          line(u,v,u+(k%2?17:-17),v-35,cream);
        }
      }
      if(!last){
        for(let a=0;a<12;a++){
          const u=cos(a*PI/6),v=sin(a*PI/6);
          line(x+u*47,y+v*47,x+u*39,y+v*39,gold,2);
        }
        poly('#a84e7d',117,93,144,76,174,76,203,93,174,108,143,108);
        oval(x,y,13,19,gold);oval(x,y,4,19,ink);
      }else{
        for(let a=0;a<32;a++){
          const u=cos(a*2.4),v=sin(a*2.4),r=10+rnd(37);
          star(x+u*r,y+v*r,1,hue);
        }
        glow(x,y,51,'#a822cc',.72);
      }
      for(let a=0;a<12;a++){
        const u=x-27-a*5,v=145+5*a,w=2*(x-u);
        box(u,v,w,7,ink);box(u,v,w,1,'#975479');box(u+4,v,7,2,gold);box(u+w-10,v,7,2,gold);
        box(x-10-a,v,20+2*a,5,'#661233');box(x-10-a,v,20+2*a,1,'#a45351');
      }
      for(const u of [48,246,421]){
        for(let k=0;k<6;k++){
          const v=128+k*13;
          for(let n=0;n<16;n++){
            const w=u+n*3-21;
            box(w,v-rnd(4),2,10,['#c46265','#643978','#a58971','#344885'][rnd(4)]);
            dot(w,v+4,gold);
          }
          box(u-24,v+8,50,3,ink);
        }
      }
    }
    function bridge(){
      const shade=['#522137','#224451','#542238','#5d1434','#522237','#42204d'][j-4];
      box(0,206,448,46,ink);
      for(let a=0;a<4;a++)for(let u=-16+(a%2)*18;u<448;u+=37){
        const v=207+a*10;
        box(u,v,36,9,shade);box(u,v,34,1,hue);
        box(u+2,v+2,31,6,'#100a23a7');
        for(let m=0;m<9;m++)box(u+rnd(34),v+1+rnd(7),1+rnd(4),1,shade);
      }
      ring(78,210,46,8,ink);ring(78,210,39,6,hue);
      for(let k=0;k<22;k++){
        const u=k*22;
        poly(ink,u-14,252,u-6,233,u+8,233,u+16,252);
        line(u-10,233,u,243,shade,2);line(u,243,u+10,233,shade,2);
        if(k%2===0)gem(u,235,3,hue);
      }
      if(j===7||j===9)for(const x of [4,399]){
        for(let k=0;k<12;k++){
          const u=x+rnd(42),y=215+rnd(30);
          box(u,y,4,252-y,'#a44642');box(u,y,2,252-y,'#da8e5e');line(u,y,u+1,y-6,cream);
          glow(u,y-4,10,'#ff7a29',.61);
        }
      }
    }
    const frames=[];
    for(let a=1;a<=phases[j];a++){
      seed=157+71*j;up=a>1;last=a===3;
      const dst=p.layer(448,252);dst.opaque=true;
      on(dst,()=>{
        if(base)dst.blit(base,0,0);else hellSky(dst);
        [port,palace,organ,heavens,bones,graveyard,prison,cathedral,caldera,throne][j]();
        if(!base)bridge();
      });
      frames[a]=dst;
    }

    function sea(s,t,phase){
      const lite=s.lite;
      if(j===0){
        const a=.21+.28*sin(t*.85);
        if(!lite)poly('#fff0a43a',38,47,214,47+150*a-18,214,47+150*a+19);
        glow(38,48,21,cream,.7);
        const x=126+sin(t*.39)*34,y=147+sin(t*2)*2;
        poly(ink,x-21,y,x+24,y,x+14,y+7,x-14,y+7);
        line(x,y,x,y-39,ink,2);
        for(const d of [-1,1]){
          poly(d>0?'#ffebb2':'#ca6470',x+d*2,y-34,x+d*19,y-6,x+d*2,y-5);
          line(x,y-37,x+d*23,y,ink);
        }
        for(let k=0;k<6;k++)box(x-16+sin(k+t*3)*5,y+9+k*3,32-k*4,1,'#ffe6ae99');
        if(s.b.echo)for(let k=0;k<3;k++){
          const f=(t*.42+k/3)%1;
          fade(1-f,()=>ring(132,81,round(32+63*f),round(32+63*f),cream));
        }
      }else if(j===1){
        if(!lite)for(let k=0;k<7;k++){
          const u=k*71+sin(t+k)*12;
          poly('#aaffa911',u,0,u+8,0,u-18,201,u-72,201);
        }
        if(phase===2)for(let k=0;k<(lite?12:44);k++){
          const f=(t*.39+k*.23)%1,a=t*5+k*3;
          const u=136+cos(a)*(9+91*f*f),v=121-105*f+sin(a)*7;
          line(u,v,u-9*sin(a),v+cos(a)*2,k%2?aqua:'#509ab8');
          if(k%6===0)ring(u,v,3,3,cream);
        }
      }else if(j===2){
        const dir=phase===1?1:-1;
        for(let k=0;k<24;k++){
          const a=dir*t*.56+k*PI/12,r=44+7*sin(t*4+k*1.4);
          line(101+43*cos(a),68+43*sin(a),101+(r+9)*cos(a),68+(r+9)*sin(a),k%3?'#955aa8':hue,2);
        }
        for(let k=0;k<5;k++){
          const y=113+k*6;
          for(let x=5;x<172;x+=8)
            line(x,y+sin(t*3+x*.05)*4,x+8,y+sin(t*3+(x+8)*.05)*4,'#e993fd65');
          const x=12+(162+k*38+t*dir*23%162)%162,v=y+sin(t*3+x*.05)*4;
          oval(x,v,3,2,hue);line(x+2,v,x+2,v-8,cream);
        }
      }else{
        for(let k=0;k<14;k++){
          const a=t*.29+k*tau/14,r=phase===1?55:68;
          const x=174+r*cos(a),y=100+r*sin(a);
          star(x,y,k%3?1:2,phase===3?cream:gold);
        }
        if(phase===3)for(let a=0;a<3;a++){
          const x=150+a*24;
          gem(x,94,6,a<s.b.broken?aqua:'#72697d');
        }
      }
    }
    function inferno(s,t,phase){
      const rage=phase>1,lite=s.lite;
      if(j===4){
        if(rage)for(const x of [23,169,406])for(const d of [-1,1]){
          const u=x+8*d;
          glow(u,170,11,hue,.82);
          line(u,170,u+sin(t*7)*2,159+sin(u+t*6)*5,gold,2);
        }
        for(let k=0;k<13;k++){
          const x=11+34*k,h=(rage?34:9)+sin(t*6+k)*7;
          poly('#ed501da3',x-8,195,x+sin(k+t*5)*6,190-h,x+2,187,x+7,181-h*.46,x+12,195);
          line(x,191,x+sin(t*7+k)*4,190-h*.4,'#ffbc48',3);
        }
        if(rage)for(let k=0;k<3;k++){
          const f=(t*.6+k/3)%1;
          fade(1-f,()=>ring(147,88,round(38+f*34),round(38+f*34),hue));
        }
      }else if(j===5){
        for(let k=0;k<(lite?5:14);k++){
          const x=(k*79+12*t)%550-50,y=173+sin(k+t)*5+k%3*8;
          oval(x,y,50,5,'#7ae9d521');
        }
        for(let k=0;k<(rage?12:5);k++){
          const f=(t*.22+.39*k)%1,x=13+k*38+sin(t*2+k)*7,y=194-f*(rage?122:47);
          fade(sin(f*PI),()=>{
            if(!lite)glow(x,y,13,hue,.45);
            oval(x,y,5,5,hue);box(x-3,y-1,2,2,ink);box(x+1,y-1,2,2,ink);
            for(let d=-1;d<=1;d++)line(x+d*3,y+3,x+d*3+sin(k+t*4)*3,y+11-abs(d)*4,hue);
          });
        }
      }else if(j===6){
        for(const x of [26,87,198,393,434]){
          const u=x+sin(t*1.2+x)*6,y=58+x%55+sin(t*1.32+x)*12-(rage?29:0);
          SilentFallen.chain(p,x,0,u,y,round(y/6),t,'#ac653f',0);
          for(let k=-2;k<=2;k++){
            line(u,y,u+k*6,y+14,ink,3);box(u+k*6,y+14,3,30,ink);
          }
          box(u-13,y+14,29,4,ink);box(u-13,y+42,29,4,ink);
          if(!rage){gem(u+1,y+26,5,gold);glow(u,y+27,16,hue,.47)}
        }
        if(rage)for(let k=0;k<13;k++){
          const a=t+k*tau/13;
          line(144+cos(a)*51,74+sin(a)*51,144+cos(a)*62,74+sin(a)*62,gold,2);
        }
      }else if(j===7){
        for(let k=0;k<(rage?16:6);k++){
          const a=k*2.4+t*.92,x=174+cos(a)*83,y=87+sin(a*2)*34+k%3*5;
          const d=sin(t*10+k)*6;
          for(const side of [-1,1])poly(ink,x,y,x+side*9,y+d,x+side*4,y+2,x,y+4);
        }
      }else if(j===8){
        for(const [u,v] of [[23,93],[155,117],[407,118]]){
          for(let k=0;k<(lite?4:14);k++){
            const f=(k*.37+t*.7)%1,x=u+(k-6)*f*5,y=v-(rage?49:19)*sin(f*PI)*(.7+.31*cos(k));
            box(x,y,2,4,k%2?gold:hue);
          }
        }
        if(rage)for(let k=0;k<(phase===3?11:5);k++){
          const f=(t*.65+k*.29)%1,x=(k*109+79)%529-80*f,y=f*199;
          line(x,y,x+25,y-51,'#ff743954',5);line(x,y,x+12,y-25,hue,3);
          if(!lite)glow(x,y,13,gold,.61);oval(x,y,3,4,cream);
        }
      }else{
        for(let k=0;k<12;k++){
          const a=k*PI/6+t*(phase===3?-.88:.24),u=160+cos(a)*66,v=93+sin(a)*66;
          if(rage&&k%2===0)p.book(u,v,9);else gem(u,v,3,gold);
        }
        if(phase===3){
          for(let k=0;k<3;k++){
            const a=k*tau/3+t*.83,x=160+cos(a)*29,y=93+sin(a)*29;
            gem(x,y,8,k<s.b.keys?aqua:hue);
            if(k>=s.b.keys)SilentFallen.chain(p,x,y,160,93,6,t,gold,2);
          }
          star(160,93,6,cream);glow(160,93,19,hue,.72);
        }else{
          const u=160+round(sin(t*.8)*4);
          oval(u,93,9,16,gold);oval(u,93,3,15,ink);dot(u-3,87,cream);
        }
      }
    }
    const focus=[[132,81],[136,67],[101,68],[174,100],[147,88],[155,77],[144,74],[174,76],[119,60],[160,93]][j];
    // Replace horizontal spans within the expanding aperture. The frame is
    // opaque; copy the actual scene pixels, including the seal-dependent sky.
    function aperture(old,next,f,t,final){
      c.blit(old,0,0);
      const [x,y]=focus;
      const r=390*f,pulse=sin(f*PI);
      for(let v=0;v<252;v++){
        const dx=r*r-(v-y)**2;
        if(dx<0)continue;
        const d=sqrt(dx);
        const fold=j===9&&!final?abs(v-y)*.28:j===7?cos(v*.23+t)*6:
          j===1?sin(v*.12-t*7)*11:j===8?sin(v*2.3)*9:0;
        const w=round(max(0,(j===9&&!final?r:d)+fold*pulse));
        const a=max(0,x-w),b=min(448,x+w+1);
        const left=max(a,-c.x),right=min(b,448-c.x);
        if(right>left)c.data.set(next.data.subarray(v*448+left,v*448+right),v*448+left+c.x);
        for(const u of [x-w,x+w]){
          if(u<0||u>=448)continue;
          box(u-3,v,7,1,hue+'42');box(u,v,2,1,cream);
          if(v%29===0)star(u,v,2,hue);
        }
      }
    }
    function backdrop(s,colorMemory){
      const {t,shift:m,lite}=s;
      const phase=s.phase;
      const sky=a=>j===3&&a===3?colorMemory(frames[a]):frames[a];
      const progress=ramp(m,.3,.65);
      if(progress>0&&progress<1&&!lite&&j!==2&&j!==4&&j!==6){
        aperture(sky(s.event.form),sky(s.b.phase),progress,t,s.b.phase===3);
      }else if(progress>0&&progress<1&&!lite){
        // Wipe along the surface of the tide, rising magma or descending gate.
        const fromTop=j!==4;
        const h=round(252*(fromTop?progress:1-progress));
        const a=s.event.form,b=s.b.phase;
        c.blit(sky(fromTop?b:a),0,0,1,0,h);
        c.blit(sky(fromTop?a:b),0,0,1,h,252);
        for(let x=0;x<448;x+=6){
          const k=j===6?abs(x%36-18)*.35:sin(t*8+x*.09)*(j===4?8:4);
          box(x,h-4+k,6,9,hue+'69');box(x,h+k,6,2,cream);
          if(x%30===0)star(x,h+k,2,hue);
        }
      }else c.blit(sky(phase),0,0);
      if(j<4)sea(s,t,phase);else inferno(s,t,phase);
    }
    function combat(s){
      if(s.still)return;
      const {t,shift:m,lite,hit,impact,dt}=s;
      if(m>0){
        // Draw force toward the focus, then throw the material outwards.
        const k=sin(PI*m),r=m<.4?1-m/.4:1-(1-(m-.4)/.6)**3;
        const [x,y]=focus;
        fade(k,()=>{
          for(let n=0;n<(lite?6:18);n++){
            const a=n*2.4+t*.8,u=x+cos(a)*r*(58+n*3),v=y+sin(a)*r*61;
            if(v<42)continue;
            if(j===1||j===5)ring(u,v,4+n%4,4+n%4,hue);
            else if(j===3||j===9)poly(cream,u-4,v-5,u+5,v-2,u+3,v+6,u-5,v+3);
            else if(j===2||j===7)poly(hue,u,v-8,u+3,v,u,v+7,u-3,v);
            else line(u,v,u+cos(a)*12,v+sin(a)*9,hue,3);
          }
          if(!lite){
            glow(x,y,51,hue,.62);
            if(m>.29&&m<.61){
              const f=sin(PI*(m-.29)/.32);
              for(let n=0;n<32;n++){
                const u=x+(302-x)*n/32,v=y+(121-y)*n/32+sin(n*.4+t*12)*10*f;
                box(u,v-4,6,8,hue+'48');box(u,v,6,2,cream);
              }
            }
          }
        });
      }
      const age=hit?impact:dt-.36;
      if(age<0||age>.78||!s.event)return;
      const f=age/.78,x=hit?s.x:80,y=hit?s.y:177,col=hit?hue:'#ff6160';
      fade((1-f)**1.5,()=>{
        const r=round(8+124*(1-(1-f)**3));
        ring(x,212,r,round(3+r*.14),col);
        if(!lite)glow(x,208,31,col,.64);
        for(let k=0;k<(lite?5:17);k++){
          const a=k*2.4+t*.75,d=(18+k*3)*sqrt(f),u=x+cos(a)*d,v=y+sin(a)*d*.74+27*f*f;
          if(v<43||v>211)continue;
          if(j===0||j===1||j===5)ring(u,v,2+k%4,2+k%4,col);
          else if(j===2||j===7)poly(col,u,v-5,u+3,v,u,v+7,u-3,v);
          else if(j===3||j===9)star(u,v,2,col);
          else if(j===6)ring(u,v,3,5,gold);
          else line(u,v,u+cos(a)*8,v+sin(a)*8,col,2);
        }
      });
    }
    return {backdrop,combat};
  }
  // At the instant the boss changes silhouette, split the light into
  // tapered facets. The core closes first so the new face reads immediately.
  function fracture(p,x,w,color,lite,tilt){
    if(!w)return;
    const {poly,line,star}=p;
    const y=124,d=round(tilt*w);
    const core=max(1,round(w*.16));
    for(const k of [-1,1]){
      const v=y+92*k,u=x+d*k;
      poly(color+'67',x-w,y,u,v,x+w,y,x,y-k*31);
      poly('#ffefc08c',x-w*.45,y,u,v,x+w*.45,y);
      line(x-core*.5,y,u,v,cream,core);
      if(lite)continue;
      for(let n=1;n<6;n++){
        const a=n%2?1:-1,b=round((n*.31+.5)*w)*a;
        const h=y+k*(43+n*9);
        poly(color+'94',x+b*.48,y+11*k,x+b+d*.65*k,h,x+b*.35,y+23*k);
        star(x+b+d*.65*k,h,1,color);
      }
    }
    poly(cream,x-w*2,y,x,y-core,x+w*2,y,x,y+core);
    star(x,y,round(w*.61),cream);
  }
  return {create,fracture};
})();
