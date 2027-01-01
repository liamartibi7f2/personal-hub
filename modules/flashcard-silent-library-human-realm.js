/* Asterion scene graph. Cache scenery on the battle instance, release on exit. */
const SilentRealm=(()=>{
  'use strict';
  const {sin,min,max,abs,round,PI}=Math;
  const clamp=x=>min(1,max(0,x)),ease=SilentLiving.ease;
  function create(p,c,i){
    const {oval,ring}=p;
    const backgrounds=new Map(),filmCache=new Map();
    let farewell,camera;
    const columns=new Uint16Array(576);
    // Background is already opaque. Avoid alpha tests on every camera sample.
    function zoom(z,focus,kick,t,sign){
      camera??=new Uint32Array(c.data.length);
      camera.set(c.data);
      const dx=round((z-1)*focus+kick*3*sin(t*63)*sign),dy=round((z-1)*161);
      for(let x=0;x<576;x++)columns[x]=min(575,max(0,Math.floor((x+dx+.5)/z)));
      for(let y=0;y<324;y++){
        const row=min(323,Math.floor((y+dy+.5)/z))*576,out=y*576;
        for(let x=0;x<576;x++)c.data[out+x]=camera[row+columns[x]];
      }
    }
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
      const id=i===0||i===3||i===5?phase:1;
      if(backgrounds.has(id))return backgrounds.get(id);
      const bg=p.layer(600,324);
      p.on(bg,()=>SilentAsterion.landscape(p,bg,i,phase));
      bg.opaque=true;backgrounds.set(id,bg);return bg;
    }
    return function draw(ms,ratio,charge,e,still,lite,b){
      if(b.film!=null)return SilentWarStory.paint(p,c,b.film,ms,lite||still,filmCache);
      const t=still?0:ms/1000,dt=e?(ms-e.at)/1000:99,impact=dt-(e?.contact||0);
      const morph=!still&&b.morph&&e?.sceneMs;
      const k=morph?clamp(dt*1000/e.sceneMs):0,phase=morph&&k<.42?e.form:b.phase;
      const entry=b.entry??1,unfold=morph?(k<.42?1-ease((k-.18)/.24):ease((k-.42)/.41)):ease((entry-.06)/.61);
      const death=ratio===0&&e?(still?1:clamp(impact/((e.short?3.1:SilentWarMatch.levels[i].end/1000)-e.contact))):0;
      const kick=still||impact<0?0:clamp(1-impact/.32)**2;
      const hit=e?.ok?kick:0,attack=still||e?.ok?0:clamp(1-abs(impact+.06)*3);
      const cast=still?0:max(b.warn?.58:0,clamp((charge-.47)*2));
      const x=[405,401,394,396,390,382][i],y=[151,151,150,133,129,147][i];
      // Brief visual hold on contact. The prompt clock never stops or rewinds.
      const hold=lite||still||!e?0:e.skill===8||e.skill===2?.067:.04;
      const held=impact>0?min(impact,hold)*clamp(1-(impact-hold)/.2):0;
      const frozen=i===5&&morph&&e.transition===4?min(.6,dt)*clamp(1-(dt-.6)/2):0;
      const s={x,y,i,e,dt,impact,t:t-max(held,frozen),phase,hit,attack,cast,unfold,death,lite,b,still,k};
      if(e?.ultimate){
        if(still)s.impact=e.short?1.79:2.45;
        SilentDecree.finale(p,c,s);return;
      }
      // Keep world props at their old positions until the blow lands.
      if(!still&&impact<0&&e?.prior)s.b={...b,...e.prior};
      SilentAuthority.move(s);
      if(i===3&&!lite&&morph&&e.transition===3&&k>.21&&k<.67)s.turnSky=ease((k-.21)/.46);
      SilentAsterion.stage(p,c,s,backdrop(s.turnSky?2:phase));
      if(i<5)oval(x,267,76,7,'#0b071dbc');
      if(i===1&&b.bell)for(let j=0;j<3;j++)ring(x,160,91+j*18+6*sin(t*3),69+17*j,'#ffda8088');
      if(death<.98)actor(x,263+round((1-unfold)*(k?15:i<3?71:-55)+death*(i===0?42:17)),s,
        clamp(entry*3)*(1-ease((death-.19)/.77)));
      if(i===5&&phase===4)SilentDecree.scales(p,148,103,83,t,b,!b.perfected);
      if(!still)SilentSieges.attack(p,c,s);
      SilentAuthority.hero(p,c,s);
      if(!still)SilentAuthority.strike(p,c,s);
      if(death)SilentWarEffects.rescue(p,s);
      SilentWarfront.foreground(p,s);
      // Single nearest-neighbour camera pass. HUD and answer stay in DOM space.
      const focus=k?sin((k-frozen/4.4)*PI)**2:0;
      const approach=i===5?.34*(1-ease(entry/.83)):.048*(1-entry);
      if(!lite&&!still&&(focus||kick||s.advance||entry<1)){
        const z=1+.078*focus+.027*kick+.042*s.advance+approach;
        const u=e&&!e.ok?153:entry<1?405:266+107*s.advance;
        zoom(z,u,kick,t,e?.ok?1:-1);
      }
      if(k)SilentWarEffects.transition(p,s,k);
    };
  }
  return {create};
})();