/* The terrain is painted behind the actors. Close scenery uses a faster
   parallax plane. Only resolved turns leave marks on the ground. */
const SilentWarfront=(()=>{
  'use strict';
  const {sin,cos,abs,PI,max,min,round}=Math;
  const ink='#0b0b1b',iron='#28243c',rose='#e57779',rust='#915157',brass='#c78856',
    light='#ffdd94',white='#fff4df',red='#ff5446',mint='#71ffe6',silver='#89b4d2';
  function masonry(p,i,phase){
    const {poly,line,box,oval,ring,gem}=p;
    if(i===0){
      // A plane tree silhouetted against the ruined school.
      for(const d of [-1,1]){
        const x=d===1?8:588;
        poly(ink,x-21,261,x+11,66,x+d*28,18,x+d*23,148,x+d*47,260);
        for(let j=0;j<42;j++){
          const u=x+d*(8+j*39%124),v=j*37%68;
          line(x,129,u,v,iron,3);line(x+2,123,u,v,ink,2);
          oval(u,v,23,10,iron);oval(u+5*d,v+4,16,7,j%3?'#823650':rust);
          for(let k=0;k<6;k++)box(u+k*6-11,v+5+j*k%9,4,2,j%5?rose:light);
        }
      }
      // Broken roof tiles, sills, splintered glass and mullions.
      for(const [x,y] of [[-50,107],[294,152],[467,107]]){
        for(let j=0;j<4;j++)for(let k=0;k<16;k++)
          box(x+24+k*9-j*4,y-20+j*5,8,2,j%2?rust:'#754052');
        for(let j=0;j<15;j++){
          const u=x+7+j%5*34,v=y+7+Math.floor(j/5)*42;
          box(u-3,v-3,28,2,rust);box(u+3,v+3,1,23,rose);
          if(j%3)line(u+19,v+4,u+11,v+12,light);
          if(j%4===1){
            oval(u+13,v+20,4,4,iron);box(u+10,v+22,7,6,iron);
          }
        }
      }
    }
    if(i===1){
      for(const x of [24,86,262,529,580]){
        const y=94+x%49;
        for(const d of [-1,1]){
          const u=x+d*17;
          box(u,y-13,4,170,iron);box(u,y-13,1,154,silver);
          for(let j=0;j<6;j++)box(u-3,y+24*j,10,2,brass);
        }
        for(let j=0;j<4;j++){
          const v=y+j*33+9;
          oval(x,v+6,7,10,ink);oval(x,v+6,4,9,j%2?light:silver);
          box(x,v-3,1,20,ink);box(x-6,v+6,12,2,ink);
        }
      }
      for(let j=0;j<12;j++){
        const a=j*PI/6;
        gem(185+cos(a)*65,122+sin(a)*65,4,light);
      }
    }
    if(i===2||i===5&&phase===1){
      for(let j=0;j<6;j++){
        const x=36+j*107,y=205+j*31%26;
        for(let k=0;k<15;k++){
          const u=x+k*3+sin(k+j)*8,v=y-k*8;
          oval(u,v,11+k,6+k,'#26152d68');oval(u-6,v+3,9+k,6+k,'#411e3427');
        }
        poly('#df402a',x-13,y,x-10,y-37,x,y-11,x+6,y-23,x+16,y);
        poly(light,x-9,y,x,y-19,x+5,y);
      }
      for(let j=0;j<46;j++){
        const x=j*14,v=218+j%3;
        line(x,v,x+6,v-18,iron);box(x-2,v-6,5,9,ink);box(x,v-10,4,3,iron);
      }
    }
    if(i===3){
      for(let j=0;j<7;j++){
        const x=j*101,y=168+j*39%81;
        for(let k=0;k<24;k++){
          const a=k*PI/12;
          line(x+cos(a)*11,y-83+sin(a)*13,x+cos(a)*30,y-83+sin(a)*35,'#89638e');
          gem(x+cos(a)*17,y-83+sin(a)*19,3,k%2?light:mint);
        }
        ring(x,y-83,10,12,white);
        for(let k=-11;k<=11;k++){
          const u=x+4*k,v=y-3-abs(sin(j*23+k))*8;
          line(u,y,u,v,'#3b8078');box(u-1,v-2,3,3,k%3?white:light);
        }
        for(const d of [-1,1]){
          const u=x+34*d;
          for(let m=0;m<4;m++)box(u-6+m*4,y-110,1,96,'#e7c696');
          for(let m=0;m<8;m++)box(u-8,y-114+14*m,17,1,white);
        }
      }
    }
    if(i===4||i===5&&phase===3){
      for(let j=0;j<7;j++){
        const x=j*96+17,y=100+j*79%114;
        box(x,y,26,80,iron);poly(iron,x-4,y,x+14,y-46,x+28,y);
        for(let k=0;k<5;k++)for(let l=0;l<3;l++)box(x+5+6*l,y+5+k*11,3,7,k%2?rose:brass);
        for(let h=0;h<12;h++){
          const u=x+17+h*3,v=y+h*7-9;
          box(u,v,31-h*2,4,'#ffedc3ae');
          box(u+h*5,v,2,3,white);
        }
      }
    }
    // Fine horizontal breaks soften the hard colour boundaries at integer zoom.
    for(let j=0;j<780;j++){
      const x=j*137%601,y=(j*j*7+j*13)%321;
      box(x,y,2+j%6,1,j%2?'#fffdfa19':'#05061d21');
    }
  }
  function world(p,s,shift){
    const {t,i,phase,e,impact,still,lite,b}=s;
    const {poly,line,oval,ring,box,gem,star}=p;
    const u=shift;
    if(i===0){
      for(let j=0;j<3;j++){
        const x=36+j*33-u,y=120+j%2*42;
        const blink=sin(t*1.7+j);
        if(blink>0){
          oval(x,y,4,5,ink);box(x-3,y+3,8,10,ink);
          line(x,y+5,x+7,y+sin(t*5)*3,ink,2);
        }
      }
      const x=(t*47)%710-64,y=92+32*sin(t*1.7)+14*sin(t*.7);
      poly(white,x-24,y-11,x+19,y,x-11,y+5,x-7,y);
      poly(brass,x-11,y+5,x-17,y+9,x+19,y);
      line(x-7,y,x+17,y,rose);
      // Chalk strokes spell Mai, one restored part at a time.
      const x0=206-u;
      if(b.parts>0)for(const [l,m,r,z] of [[0,0,4,-12],[4,-12,8,-3],[8,-3,15,-12],[15,-12,14,0]])line(x0+l,287+m,x0+r,287+z,white);
      if(b.parts>1){ring(x0+21,283,4,4,white);line(x0+25,278,x0+25,287,white)}
      if(b.parts>2){line(x0+30,280,x0+30,287,white);star(x0+30,276,3,light)}
    }
    if(i===1){
      const bolt=!lite&&!still&&t%7>6.74;
      if(bolt){
        line(137,0,101,51,white,2);line(101,51,123,49,silver);line(123,49,74,106,white,2);
        line(101,51,63,53,silver);line(64,53,46,75,silver);
      }
      for(let j=0;j<18;j++){
        const y=268+j*3,x=185-u+sin(j*6+t*4)*6;
        const w=round(41*sin(PI*(j+1)/20));
        line(x-w,y,x+w,y,j%4?'#93736e':'#ffd499');
        line(x-w+5,y,x+w-6,y,bolt?silver:iron);
        box(x+round(sin(t+j)*12),y,7,1,brass);
      }
      for(let j=0;j<3;j++){
        const x=53+102*j-u,y=183+j*13;
        box(x,y,4,258-y,ink);box(x-6,y-11,16,15,ink);box(x-4,y-9,12,10,light);
        box(x,y-10,2,12,iron);poly(ink,x-9,y-11,x+2,y-23,x+11,y-11);
        if(!lite)p.glow(x+2,y-3,20,light,.35);
      }
    }
    if(i===2||i===5&&phase===1){
      for(let j=0;j<(lite?2:6);j++){
        const f=(j*.39+t*.25)%1,x=f*621-31,y=201-j*4-sin(f*PI)*(91+j*9);
        line(x-24,y+cos(f*PI)*11,x,y,red,2);star(x,y,3,light);
      }
      const X=645-(t*37)%810,Y=90+sin(t*1.2)*21;
      for(const d of [-1,1]){
        const h=19*sin(t*3.3+d*.6);
        poly(iron,X,Y,X+14*d,Y-8,X+34*d,Y+h,X+13*d,Y+1,X+11*d,Y+7);
      }
      line(X-15,Y-4,X+24,Y+6,ink,3);line(X+24,Y+6,X+48,Y+5*sin(t*3),ink);
      if(i===2){
        SilentGiants.people(p,332+sin(t)*37,251,t,8,true);
        for(let j=0;j<3;j++){
          const x=76+j*149-shift,y=216;
          poly(ink,x-14,y,x-7,y-7,x+10,y-7,x+16,y);
          oval(x-6,y,4,4,ink);oval(x+7,y,4,4,ink);
          line(x,y-6,x+15,y-22+sin(t+j)*4,brass,3);
        }
      }
    }
    if(i===3){
      for(let j=0;j<3;j++){
        const x=47+j*163-u,y=phase===3?130:179;
        for(let m=0;m<6;m++){
          const h=phase===3?-1:1,v=y+(t*79+m*35)%143*h;
          line(x+2*m,v,x+m*2,v+24*h,m%3?'#92dedd':white,2);
        }
        if(j===1){
          poly('#82758b',x-15,y+8,x-5,y-30,x+6,y-30,x+19,y+8);
          oval(x+2*sin(t*.8),y-39,9,13,'#eedbbd');line(x-5,y-40,x+5,y-39,iron);
          line(x-7,y-29,x-22,y-48,white,4);
        }
      }
    }
    if(i===4||i===5&&phase===3){
      for(let j=0;j<5;j++){
        const x=32+j*55+sin(t*.6+j)*6,y=124+sin(t+j)*15-j%3*31;
        poly(ink,x-12,y-14,x+9,y-23,x+16,y+9,x-6,y+21);
        line(x-12,y-14,x+9,y-23,light);line(x+9,y-23,x+16,y+9,mint);
        if(j%3===0)SilentGiants.bell(p,x,y+4,8);
        if(j%3===1){oval(x,y,8,8,light);oval(x+3,y-1,7,7,ink)}
        if(j%3===2)p.book(x,y,8);
      }
    }
    if(i===5&&phase===2){
      for(let j=0;j<(lite?3:10);j++){
        const f=(t*.4+j*.278)%1,x=259+sin(j*7)*176+44*f,y=-20+343*f;
        line(x,y,x-5,y-17,rose);oval(x,y,4,7,iron);gem(x,y,3,red);
      }
    }
    if(!lite&&!still&&e?.skill===5&&impact>-.09&&impact<.36){
      for(let j=0;j<6;j++){
        const x=(j*167+impact*846)%677,y=65+j*9;
        line(x-87,y+6,x,y,'#ffe2bcac',2);
      }
    }
  }
  function foreground(p,s){
    const {t,i,b,e,impact,phase,home,floor,ax,ay,death,lite,still}=s;
    const {line,poly,box,gem,star}=p;
    const drift=round(13*sin(t*.52));
    // Chips, fractures, stains and blank fragments persist for the current arena.
    for(const mark of b.scars||[]){
      if((i===5&&phase!==mark.phase)||(mark.turn===b.turns-1&&impact<0&&!still))continue;
      const x=51+(mark.turn*73)%96,y=floor+3;
      for(let j=-2;j<=2;j++){
        const u=x+j*9,v=y+6+cos(mark.turn+j)*4;
        line(x,y,u,v,ink,2);line(u,v,u-4,v+7,[rose,silver,red,white,white,brass][i]);
      }
    }
    if(e&&!still&&impact>=0&&impact<.29&&!lite){
      const f=1-impact/.29,col=e.ok?'#ffe3a5':'#ff5a43';
      const x=e.ok?s.x:ax,y=e.ok?s.y:ay-43;
      p.glow(x,y,46,col,.33*f);
      if(i===1||i===2)for(let j=0;j<7;j++){
        const u=x+round(sin(j+t*3)*19),w=round((24-j*3)*f);
        line(u-w,274+j*5,u+w,274+j*5,col);
      }
    }
    for(const d of [-1,1]){
      const x=(d<0?9:566)+drift;
      if(i===0){
        for(let j=0;j<7;j++){
          const u=x-d*(j*9),v=292+j*3;
          line(u,324,u+6,v,ink,2);poly(ink,u,v+4,u+15,v-11,u+11,v);
          gem(u+6,v-4,3,rose);
        }
      }else if(i===1||i===2||i===5){
        const y=i===2?271:285;
        box(x-13,y,26,64,ink);box(x-16,y,32,4,brass);box(x-9,y+5,3,36,iron);
        for(let j=0;j<14;j++){
          const u=x-j*8*d,v=y+round(sin(j*.25)*20);
          p.ring(u,v,6,4,ink);line(u-3,v-4,u+2,v-4,brass);
        }
      }else{
        for(let j=0;j<6;j++){
          const u=x-j*9*d,v=269+j*8+sin(t+j)*5;
          poly(ink,u-9,324,u,v,u+18,324);line(u,v,u+3,v+13,i===3?white:mint);
        }
      }
    }
    if(i===0&&death>.7)star(248,274,4,light);
  }
  return {masonry,world,foreground};
})();
