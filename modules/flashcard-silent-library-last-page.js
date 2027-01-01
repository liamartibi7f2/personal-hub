/* Vô Tự Thiên Thư. The final word only exists during the winning answer. */
const SilentLastPage=(()=>{
  'use strict';
  const {sin,cos,PI,abs,min,max}=Math,ink='#0a081b',gold='#ffd078',white='#fff5dc',jade='#8bffe6';
  function draw(ctx,t,term,lite){
    const {p,c,backdrop,mirror}=ctx,{ease,sat}=SilentPalace;
    const {box,line,poly,oval,ring,text}=p;
    if(t<3){
      const field=ctx.weather.finale(t,lite);
      backdrop(5,t,lite,field);ctx.weather.air(field);
      const v=ease(t/1.25);
      SilentObserved.draw(p,c,474,280,{t,phase:5,hp:.01,void:true,angle:3.38-v*.74,hit:1-v,scale:1.24});
      SilentFinalHero.draw(p,c,173,280,{rank:3,t,scale:1.97,cast:v,pen:true,quiet:true,lite});
      for(let d of [-1,1])SilentObserved.sword(p,194+d*(42+v*65),197+v*77,-1.5+d*v*2.9,69,d<0?jade:gold);
      mirror(t,5,287,field);ctx.weather.surface(field);
      p.glow(260,188,54,ink,v*.6);oval(260,188,1+v*11,1+v*11,ink);
      SilentClashEffects.burst(p,303,207,t-.46,lite,1.05);
      text('V Ô   T Ự   T H I Ê N   T H Ư',320,64,white,20);
      if(t>2.4)oval(260,188,1+ease((t-2.4)/.6)*470,1+ease((t-2.4)/.6)*470,ink);
    }else if(t<13.18){
      c.sky(360,[[0,ink],[.45,'#342450'],[1,ink]]);
      const u=ease((t-3)/3),v=ease((t-6)/3.9),g=ease((t-8.35)/2.1);
      for(let j=0;j<(lite?56:180);j++){
        const a=j*2.4+t*.18,r=(t*59+j*77)%430;
        p.line(320+r*cos(a),180+r*.59*sin(a),320+(r+v*20)*cos(a),180+(r+v*20)*.59*sin(a),j%3?gold:jade);
      }
      for(let j=0;j<5;j++){
        const a=j*1.257+u*3.14-1.57,r=(1-v)*184+v*450;
        if(t>3+j*.42&&v<.84)SilentFinalStory.memory(p,320+r*cos(a),175+r*.62*sin(a),j,t);
      }
      if(t>6&&v<1)for(let j=0;j<(lite?18:62);j++){
        const a=j*2.4,r=21+(v*359+j*37)%369,x=320+r*cos(a),y=175+r*.61*sin(a);
        const h=(t*1.23+j*.51)%1;
        if(h<.4){
          box(x-4,y-9,9,16,'#80cfde');box(x-2,y-11,5,4,gold);p.star(x,y,2,white);
        }else poly(j%3?white:jade,x-9,y-2,x+3,y-9,x+11,y+6);
      }
      SilentObserved.dial(p,320,176,41+g*114,t*.45,gold,48);
      p.glow(320,180,136,white,.25+g*.54);
      if(t<9.5){
        const spread=ease((t-5.7)/1.02)*(1-ease((t-8.1)/1.04));
        SilentFinalHero.draw(p,c,320,236+sin(t*3)*6,{rank:3,t,scale:1.41,
          reading:true,cast:1,spread,quiet:true,lite});
      }
      if(g){
        for(let d of [-1,1]){
          const x=320+d*211*g;
          poly('#923444',320,118,x,81,x,252,320,277);
          for(let i=0;i<6;i++){
            const y=77-i*3;
            poly(i===5?white:'#cf994c',320,111-i*3,x-d*8,y+21,x-d*5,242-i*3,320,266-i*3);
            line(320,265-i*3,x-d*5,242-i*3,gold);
          }
          line(320,98,320,255,'#e4bd8a');
          for(let k=0;k<4;k++)line(320+d*25,110+k*6,x-25*d,98+k*6,'#ecd4ae');
        }
        const letters=Array.from(term),n=Math.ceil(letters.length*sat((t-10.2)/2.26));
        if(t>=10.2){
          if(n)text(letters.slice(0,n).join(''),320,193,gold,min(36,max(11,490/max(1,letters.length))));
          else if(!term)SilentFinalStory.flower(p,320,174,t);
          const x=153+334*sat((t-10.2)/2.26);
          line(153,209,x,209,ink,2);poly(ink,x,210,x+18,147,x+33,137,x+23,172);
        }
      }
    }else if(t<16){
      box(0,0,640,360,ink);
      const k=sat((t-14.4)/1.6),z=ease((t-13.7)/.7);
      const split=ease(k)*101;
      for(const d of [-1,1]){
        const x=320+split*d,y=171+split*.62;
        for(let i=0;i<6;i++){
          const u=x+d*(i*9+4),v=y-71+i*5;
          poly(gold,u-5,y,u+5,y,u+i*d*3,v);
          line(u-4,y,u+i*d*3,v,white);
        }
        line(x,y,x+d*54,y-4,gold,8);
      }
      SilentObserved.sword(p,320+split,230+split,4.71+k,53,white);
      if(k<.35)line(8,213,8+623*z,213-109*z,white,2);
      if(k>0){
        p.glow(320,161,161,gold,(1-k)*.85);
        SilentFinalSkills.burst(p,320,161,k,gold,lite?38:128,356);
        if(k<.1)box(0,0,640,360,'#ffe5a697');
      }
    }else{
      backdrop(5,t,lite);const v=ease((t-16.26)/1.74);
      p.fade(1-v,()=>SilentObserved.draw(p,c,320,354,{phase:5,t,scale:2.97,smile:true}));
      for(let j=0;j<78;j++)p.dot(309+sin(j*23)*v*185,132+j*2-v*183,'#a86b49');
      text('“Thì ra… đây là cảm giác không biết ngày mai.”',320,307,white,17);
    }
  }
  return {draw};
})();
