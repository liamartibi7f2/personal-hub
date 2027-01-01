/* The First Apostle. The full coronal frame is 200 px high in the 2 px/m skyline.
   The organ behind the split lids is painted once per palette, then tracked. */
const SilentApostle=(()=>{
  'use strict';
  const {sin,cos,abs,min,max,round,PI}=Math;
  const dark='#09091a',black='#030510',purple='#43203d',gold='#fcaa44',sun='#fff6af',bone='#ffe5b6',red='#c82d43';
  const cache=new WeakMap(),shells=new WeakMap(),halos=new WeakMap();
  function iris(p,final){
    let pair=cache.get(p);
    if(!pair)cache.set(p,pair=[]);
    const key=+final;
    if(pair[key])return pair[key];
    const g=pair[key]=p.layer(134,134);
    const {oval,line,ring,dot,gem}=p;
    p.on(g,()=>{
      g.translate(67,67);
      const colors=final?['#130e17','#614325','#c68c47','#fff3cb']:['#1d102f','#772039','#e45228','#ffbb43'];
      oval(0,0,65,65,black);
      for(let j=0;j<4;j++)oval(0,0,62-5*j,62-5*j,colors[j]);
      for(let j=0;j<250;j++){
        const a=2*PI*j/250,k=12+(j*73)%36,m=53+(j*37)%10;
        line(k*cos(a),k*sin(a),m*cos(a+.06),m*sin(a+.06),j%5?colors[j%3]:sun);
      }
      for(let j=0;j<12;j++){
        const a=j*PI/6;
        ring(0,0,28+3*j,28+3*j,j%3?'#ffdca44f':'#440f2c9c');
        gem(51*cos(a),51*sin(a),4,dark);dot(51*cos(a),51*sin(a),bone);
      }
      oval(0,0,28,43,final?'#a67c48':'#bc3b25');
      oval(0,0,23,41,gold);oval(0,0,18,42,sun);
    });
    return g;
  }
  function limb(p,x,y,d,a,reveal,t,col){
    const {line,poly,oval,gem}=p;
    a+=.075*sin(t*2.2);
    const u=x+d*(49+cos(a)*41)*reveal,v=y+sin(a)*76*reveal;
    const q=x+d*(91+cos(a)*64)*reveal,h=y+sin(a)*104*reveal+sin(t*2+a*5)*5;
    line(x-7,y-7,u-7,v-7,dark,15);line(x-4,y-4,u-4,v-4,col,9);
    line(u-5,v-5,q-5,h-5,dark,11);line(u-3,v-3,q-3,h-3,col,7);line(u+2,v,q,h,red,2);
    oval(q,h,10,8,dark);oval(q,h,8,6,bone);gem(q,h,4,red);
    for(let k=-2;k<=2;k++){
      const j=q+d*(13-abs(k)*2),l=h+k*6;
      line(q+3*d,h+k*2,j,l,dark,4);line(q+3*d,h+k*2,j,l,bone,2);
      line(j,l,j+d*6,l+5+sin(t*3+k)*3,gold,2);
    }
  }
  function draw(p,c,x,y,s){
    const {t,phase=1,cast=0,attack=0,hit=0,death=0,unfold=1,lite,b={}}=s;
    const {line,ring,oval,box,poly,gem,star,glow}=p;
    const final=phase===4,voided=phase===3;
    const rim=final?'#fff4c0':voided?'#d99dff':gold,metal=final?'#d9b269':'#9b5753';
    const opening=s.open??(1-.95*Math.pow(max(0,cos(t*1.07+2.15)),140));
    const lid=max(.026,opening*(1-death)*(.72+.28*unfold)-hit*.15);
    p.on(c,()=>{
      c.translate(round(x),round(y));
      if(!s.portrait&&!s.film){
        for(const d of [-1,1])for(let j=0;j<6;j++){
          const a=j*PI/3+t*.31,u=d*(68+j*18),v=sin(a)*16;
          let m=u,h=v;
          for(let k=1;k<=7;k++){
            const l=u+d*sin(k*.76+t*1.6+j)*15,r=v+(j%2?1:-1)*k*16;
            line(m,h,l,r,dark,5);line(m+1,h,l+1,r,metal,2);m=l;h=r;
          }
          if(phase===2&&j%2){
            oval(m,h,10,15,purple);ring(m,h,10,15,rim);gem(m,h,5,red);
          }else gem(m,h,5,rim);
        }
      }
      // Static corona behind the moving teeth. Cache its radial falloff and
      // concentric tracks on this renderer, including partially open lids.
      let layers=halos.get(p);
      if(!layers)halos.set(p,layers=[]);
      const slot=(final?2:voided?1:0)+(lite?3:0);
      if(!layers[slot]){
        const halo=layers[slot]=p.layer(340,238);
        p.on(halo,()=>{
          halo.translate(170,119);
          if(!lite)glow(0,0,118,final?gold:red,.43);
          for(let j=0;j<3;j++){
            const r=108+30*j,h=99-10*j;
            ring(0,0,r,h,rim);ring(0,0,r-3,h-3,'#966147');
          }
        });
      }
      c.blit(layers[slot],-170,-119);
      if(phase===2)for(const d of [-1,1])for(let j=0;j<5;j++)if(j!==3)limb(p,0,0,d,-1.26+j*.62,unfold,t+j,bone);
      if(voided)for(let j=0;j<14;j++){
        const a=j*PI/7+t*.34;
        p.book(cos(a)*146,sin(a)*87,9);
      }
      for(let j=0;j<3;j++){
        const r=108+30*j,h=99-10*j,rot=t*(j%2?-.12:.16);
        for(let k=0;k<36;k++){
          const a=k*PI/18+rot,u=cos(a)*r,v=sin(a)*h;
          line(u,v,u-cos(a)*7,v-sin(a)*5,k%3?metal:sun,k%3?1:2);
          if(k%3===0)gem(u,v,3,rim);
        }
      }
      const H=round(68*lid);
      // The idle bone plates and sclera share a transparent layer. Blinks, entry,
      // wounds and closing still articulate the whole lid at the current aperture.
      function shutters(){
        // A row of overlapping bone shutters along each lid.
        for(const d of [-1,1])for(const side of [-1,1]){
          for(let k=7;k>=0;k--){
            const u=side*k*21,v=d*(17+(1-k/8)*59*lid);
            const tip=u+side*(25+16*abs(sin(k*1.3))),h=v+d*(19+9*sin(k*1.22));
            poly(dark,u-side*19,v-d*26,u-side*9,v,tip,h,u+side*24,v-d*22);
            poly(metal,u-side*12,v-d*17,u-side*6,v,tip-side*5,h-d*3,u+side*18,v-d*16);
            poly(bone,u-side*8,v,u+side*7,v,tip-side*5,h-d*3,u+side*10,v-d*8);
            line(u-side*6,v,tip,h,rim);
            if(k%2)gem(u+side*6,v-d*4,4,dark);
          }
        }
        for(let k=-168;k<=168;k++){
          const v=round(H*(1-(k/168)**2));
          if(v<1)continue;
          box(k,-v-4,1,v*2+9,dark);
          box(k,-v,1,v*2+1,abs(k)>136?'#b6745a':abs(k)>106?'#d59274':bone);
          box(k,-v,1,round(v*.21)+1,metal);
          box(k,v-3,1,3,rim);
        }
        for(const side of [-1,1])for(let j=-3;j<=3;j++){
          let u=157*side,v=0;
          for(let k=1;k<=7;k++){
            const a=side*(157-k*14),h=(j*13+sin(j*47+k*7)*7)*lid*k/7;
            line(u,v,a,h,j%2?red:'#693141',j%3?1:2);
            if(k===4)line(a,h,a-side*18,h+(j%2?10:-10)*lid,metal);
            u=a;v=h;
          }
        }
      }
      if(lid>.9999){
        let layers=shells.get(p);
        if(!layers)shells.set(p,layers=[]);
        const slot=final?2:voided?1:0;
        if(!layers[slot]){
          const plate=layers[slot]=p.layer(384,224);
          p.on(plate,()=>{plate.translate(192,112);shutters()});
        }
        c.blit(layers[slot],-192,-112);
      }else shutters();
      if(H>12&&!s.portrait){
        // A pulse travels along the veins and twelve separate orbital markers.
        const pulse=Math.pow(max(0,sin(t*4.5)),6);
        for(let j=0;j<12;j++){
          const a=j*PI/6+t*(j%2?-.24:.19),m=cos(a)*(111+j%3*24),v=sin(a)*(100-j%3*9);
          gem(m,v,3+pulse*2,rim);
          const side=j%2?1:-1,f=(t*1.12+j*.17)%1;
          const u=side*(146-76*f),h=(j-6)*6*f*lid;
          line(u,h,u-13*side,h+(j%3-1)*5,final?gold:red);
          star(u,h,1+pulse*2,sun);
        }
      }
      if(H>1){
        // Saccades towards reflections in the city, independent of the hero rig.
        const dx=round((sin(t*.75)*8-10+6*Math.tanh(sin(t*1.8)*6))*(1-cast)-attack*12);
        const img=iris(p,final);
        c.blit(img,dx-67,-67,1,67-min(H,65),67+min(H,65));
        const w=round((10+cast*10+attack*17+sin(t*1.8)*3)*lid),v=min(H,49);
        poly(black,dx,-v,dx+w,-v*.39,dx+w,v*.38,dx,v,dx-w,v*.35,dx-w,-v*.39);
        if(lid>.4){
          for(let j=0;j<19;j++)box(dx+sin(j*32)*w*.65,(t*18+j*17)%(v*1.24)-v*.62,1,1,j%3?rim:bone);
          star(dx-18,-v*.6,6,sun);star(dx-26,-v*.42,2,bone);
          if(!s.portrait&&!s.film){
            for(let j=-3;j<=3;j++){
              const h=5+abs(sin(j*4))*9;
              box(dx+j*3,15-h,2,h,'#f5ae6d9b');
            }
            line(dx-10,15,dx+9,15,rim);
            for(let j=0;j<4;j++){
              const X=dx+j*5-8,Y=13-(t*9+j*4)%15;
              box(X,Y,2,3,j%2?red:gold);
            }
            for(let j=0;j<4;j++){
              const w=-.8+j*.3;
              line(dx+cos(w)*49,sin(w)*44,dx+cos(w+.16)*49,sin(w+.16)*44,'#ffffffc0',2);
            }
          }
          if(final){ring(dx,0,15,15,rim);gem(dx,0,8,sun);star(dx,0,4,black)}
        }
      }
      for(const d of [-1,1]){
        line(-165,d*4,-91,d*H*.78,dark,3);line(91,d*H*.78,165,d*4,dark,3);
      }
      if(phase===2&&unfold>.15){
        for(const d of [-1,1])for(let j=0;j<3;j++){
          const X=d*(71+j*31),Y=76-j*14+sin(t*3+j)*7;
          line(X-8,Y-16,X+2,Y,purple,6);
          oval(X,Y,10,16,purple);ring(X,Y,9,15,metal);ring(X,Y,8,14,bone);
          oval(X,Y-5,4,4,dark);line(X,Y,X-3*d,Y+7,red,3);
          line(X-4,Y+2,X+5,Y+3,red);star(X-3,Y-8,2,sun);
        }
        for(const d of [-1,1])limb(p,d*7,9,d,.64+cast*.38,unfold,t+d,bone);
        for(let j=0;j<(lite?3:7);j++){
          const k=(t*.48+j*.43)%1,u=sin(j*7)*k*92,v=10+k*123;
          line(u,v-16,u,v,'#d2455988');oval(u,v,4,8,purple);ring(u,v,5,8,bone);star(u-2,v-3,1,gold);
        }
      }
      if(voided)for(let j=0;j<6;j++){
        const a=j*PI/3+t*.95,r=61+sin(j+t)*13;
        p.book(r*cos(a),r*sin(a),10);
      }
      if(!s.portrait&&!s.film&&phase===1)for(let j=b.parts||0;j<3;j++){
        const u=(j-1)*102;
        line(u*.68,48,u,110,rim,2);gem(u,110,10,dark);gem(u,110,6,rim);star(u,110,3,sun);
      }
      if(final)for(const d of [-1,1])for(let j=0;j<3;j++){
        const u=d*(62+j*38);
        const tip=(58+j*40)*d;
        poly(dark,u-17,-47+j*12,tip,-108+j*11,u+17,-47+j*12);
        poly(sun,u-8,-51+j*12,tip,-102+j*11,u+8,-51+j*12);
        gem(tip,-78+j*12,5,red);
        line(u,65-j*13,u+d*19,106-j*10,rim,2);
        gem(u+d*19,106-j*10,6,sun);
      }
    });
  }
  return {draw};
})();