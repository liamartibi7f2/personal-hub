/* Asterion scene graph. Cache scenery on the battle instance, release on exit. */
const SilentRealm=(()=>{
  'use strict';
  const {sin,cos,min,max,abs,round,PI}=Math;
  const clamp=x=>min(1,max(0,x)),ease=SilentLiving.ease;
  function create(p,c,i){
    const {box,oval,line,ring,gem,star,poly}=p;
    const backgrounds=new Map(),filmCache=new Map();
    let farewell;
    // Compose the moving figure once before fading. Its overlapping plates and
    // inner eye then share a single alpha instead of revealing internal seams.
    function actor(x,y,s,opacity){
      if(opacity<=0)return;
      if(opacity<1){
        if(!farewell)farewell=p.layer(394,290);
        farewell.clear();
        p.on(farewell,()=>{
          farewell.bottom=i===5?289:275;
          SilentWarBoss.draw(p,farewell,i,195,y,s);
        });
        p.fade(opacity,()=>c.blit(farewell,x-195,0));
        return;
      }
      c.save();c.bottom=i===5?289:275;
      SilentWarBoss.draw(p,c,i,x,y,s);c.restore();
    }
    function backdrop(phase){
      const id=i===5?phase:1;
      if(backgrounds.has(id))return backgrounds.get(id);
      const bg=p.layer(576,324);
      p.on(bg,()=>{
        if(id===1)SilentGiants.city(p,bg,i);
        if(id===2){
          bg.sky(324,[[0,'#1b0b2b'],[.64,'#ac4750'],[1,'#ffd171']]);
          for(let j=0;j<86;j++)oval(j*71%576,192+j*43%154,54,19,j%2?'#3b1d4575':'#ffc78568');
        }
        if(id===3){
          bg.sky(324,[[0,'#170928'],[.54,'#5b2770'],[1,'#110f28']]);
          for(let j=0;j<10;j++){
            const x=j*66-25;
            for(let k=0;k<2;k++){
              const y=k?224+j%3*19:-65+j%4*16;
              box(x,y,62,133,'#21112d');
              for(let r=0;r<6;r++){
                for(let h=0;h<13;h++)box(x+3+h*4,y+22*r+2,3,18,['#703844','#804568','#463c68','#4f2347'][(h+j+r)%4]);
                box(x,y+22*r,62,2,'#d58f61');
              }
            }
          }
        }
        if(id===4){
          bg.sky(324,[[0,'#18142b'],[.67,'#f3d79d'],[1,'#fdf5d8']]);
          for(let j=0;j<20;j++){
            const x=(j*81)%576;
            poly('#120f2189',x,324,x+13,177+j%6*18,x+32,324);
            line(x+13,184+j%6*18,x+14,317,'#ffcc62');
          }
        }
      });
      bg.opaque=true;backgrounds.set(id,bg);return bg;
    }
    return function draw(ms,ratio,charge,e,still,lite,b){
      if(b.film!=null)return SilentWarStory.paint(p,c,b.film,ms,lite||still,filmCache);
      const t=still?0:ms/1000,dt=e?(ms-e.at)/1000:99,impact=dt-(e?.contact||0);
      const k=!still&&b.morph?clamp(dt*1000/e.sceneMs):0,phase=k&&k<.42?e.form:b.phase;
      const entry=b.entry??1,unfold=k?ease((k-.41)/.42):ease((entry-.06)/.61);
      const death=ratio===0&&e?(still?1:clamp(impact/((e.short?3.1:SilentWarMatch.levels[i].end/1000)-e.contact))):0;
      const kick=still||impact<0?0:clamp(1-impact/.32)**2;
      const hit=e?.ok?kick:0,attack=still||e?.ok?0:clamp(1-abs(dt-.42)*4.4);
      const cast=still?0:max(b.warn?.58:0,clamp((charge-.47)*2));
      const x=[405,401,394,396,390,382][i],y=[151,151,150,133,129,147][i];
      const s={x,y,i,e,dt,impact,t,phase,hit,attack,cast,unfold,death,lite,b};
      if(!still&&e?.ultimate&&impact<0){SilentAuthority.strike(p,c,s);return}
      c.save();
      if(kick&&!lite){box(0,0,576,324,'#0e0917');c.translate(round(3*kick*sin(t*67)),0)}
      c.blit(backdrop(phase),0,0);
      if(i<3||i===5&&phase===1){
        const u=round(251-15*sin(t*.25));
        SilentGiants.giant(p,c,u,253,i===5?20:62,i===5?0:(i+1)%5,t,'#1b1527');
        SilentGiants.people(p,150+(t*12)%100,266,t,7,i>0);
        if(i===5){
          box(60,227,67,43,'#25152a');box(52,224,80,7,'#bd7658');
          SilentGiants.bell(p,95,261,16);
        }
      }
      if(!still)SilentWarEffects.air(p,t,i,lite);
      if(i<5)oval(x,267,76,7,'#0b071dcc');
      if(i===1&&b.bell)for(let j=0;j<3;j++)ring(x,160,round(91+j*18+q(t)),69+17*j,'#ffda8088');
      if(i===2)for(let j=0;j<4;j++)gem(214+j*16,244,5,j<b.bridge?'#67ffe9':'#702441');
      if(i===4&&b.locks)for(let j=0;j<b.locks;j++)SilentFallen.chain(p,50,170+j*17,147,211,18,t,'#c48fea');
      if(death<.98)actor(x,263+round((1-unfold)*(k?15:i<3?71:-55)+death*(i===0?42:17)),s,
        clamp(entry*3)*(1-ease((death-.19)/.77)));
      if(death){
        const n=lite?12:46;
        for(let j=0;j<n;j++){
          const a=PI*2*j/n,f=sin(death*PI),u=x+cos(a)*f*(46+j*2),h=y+sin(a)*f*63-death*61;
          if(j%4===0)gem(u,h,4,'#ffca72');else star(u,h,2,'#87fff2');
        }
      }
      const active=b.perfected||b.excess||b.divine>=60&&b.human>=60;
      const pairs=b.perfected?6:active?3:b.asking||e?1:0;
      const lift=i===5&&phase>1?42:i>=3?18:0;
      const ax=pairs===6?116:103,ay=263-max(lift,pairs===6?32:0);
      if(!lift)oval(ax,265,32,4,'#090720');
      if(b.shield)ring(ax,ay-43,61,53,'#71fff0');
      if(b.excess){ring(ax,ay-48,48,48,'#ff5046');star(ax,ay-96,6,'#ff5046')}
      SilentArchivist.draw(p,c,ax,ay,{t,pairs,spread:pairs===6?.58:.8,pen:b.stance===-1||i===0,
        cast:e?.ok&&!still?clamp(1-abs(impact+.1)*4):0,hurt:e?.ok?0:kick,feeling:b.stance===-1,down:b.lost});
      if(!still)SilentAuthority.strike(p,c,s);
      if(k)SilentWarEffects.transition(p,s,k);
      c.restore();
    };
    function q(t){return 6*sin(t*3)}
  }
  return {create};
})();