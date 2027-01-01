/* Vương Điện. The same impulses drive the reflection, spray, wake and air.
   Time comes only from the arena. Do not integrate per rendered frame. */
const SilentPalaceWeather=(()=>{
  'use strict';
  const {sin,cos,PI,abs,round,min,max,sqrt,floor}=Math;
  const white='#fffada',gold='#ffd573',jade='#70ffde',red='#ff5974',lilac='#c69eff';
  const hues=['',gold,'#9adeff','#f4806d',lilac,'#a17279'];
  const spells=['#cdb5ff',jade,white,gold,'#86ecff','#68abff',jade,'#ffe383','#ffb96c'];
  const sat=n=>max(0,min(1,n));
  function create(p,c){
    const waves=[],slope=new Int8Array(640*73),profile=new Float32Array(104);
    const distance=new Uint16Array(640*73);
    for(let j=0;j<73;j++){
      const depth=(j-5)*4.5;
      for(let i=0;i<640;i++)distance[j*640+i]=round(sqrt(i*i+depth*depth));
    }
    for(let i=0;i<104;i++)profile[i]=sin(i*.245)*(1-i/104)**2;
    let prior=null,active=null,stamp=0,stance=0,changed=-10;
    const {line,poly,glow,box,dot,ring}=p;
    function pulse(x,age,power,col,height=277){
      if(age>=0&&age<1.65&&power>.02)waves.push({x,age,power,col,height});
    }
    function frame(s,charge,entry){
      const {e,t,phase,dt,impact,k,still,home,x,b}=s;
      waves.length=0;
      if(t<stamp||still||entry<1){prior=active=null;stance=0;changed=-10}
      stamp=t;
      if(still)return null;
      if(entry<1){
        pulse(x,entry*3-.75,1.35,gold,154);
        pulse(home,entry*3-1.12,.7,jade);
      }
      if(active?.at!==e?.at){
        prior=active;active=e;
      }
      if(prior&&prior.form===phase&&!prior.transition){
        const prev=t-prior.at/1000-prior.contact;
        pulse(prior.ok?x:home,prev,.48,hues[phase]);
      }
      if(e&&dt>=0&&dt<2.2){
        const h=e.ok,slash=h&&[2,4,5,8].includes(e.skill);
        const col=h?spells[e.skill]||jade:hues[phase];
        const power=h?(e.hint?.42:e.reflect?1.23:e.fast?1:.8):(phase===4?1.52:1.14);
        pulse(h?home:x,dt,power*(slash?.81:.58),col,h?230:s.y);
        pulse(h?x:home,impact,power,col,h?s.y:229);
        if(slash){
          const l=phase===5?165:193;
          pulse(home+l*.63,impact+.15,.37,col);
          pulse(home,impact-.31,.52,col);
        }
        if(h&&e.skill===6){
          pulse(x-74,impact-.13,.65,jade);pulse(x+74,impact-.13,.65,jade);
        }
        if(h&&e.skill===7||!h&&phase===1){
          for(let j=-1;j<=1;j+=2)pulse((h?x:home)+j*71,impact-.09,.45,col);
        }
        if(e.reflect)pulse(home+70,dt-e.contact*.45,.64,white,205);
        if(!h&&phase===5)pulse(x-146,impact+.09,.61,col);
      }
      if(!e?.ok&&phase===2&&e?.move===2&&dt<.81){
        pulse(home,(.81-dt)*1.42,.92,hues[phase],210);
      }
      if(k>0){
        const seconds=e.sceneMs/1000;
        pulse(x,(k-.45)*seconds,1.6,hues[phase],140);
        if(e.transition===3||e.transition===5){
          pulse(home,(k-.462)*seconds,1.25,phase===5?lilac:jade,224);
          pulse(home,(k-.59)*seconds,.74,gold,195);
          pulse(home,(k-.94)*seconds,.88,white);
        }
      }
      if(b.asking&&stance!==b.stance){
        stance=b.stance;changed=t;
      }
      if(b.asking&&stance)pulse(home,t-changed,.37,stance>0?gold:jade);
      const hero=b.asking&&b.stance?(b.stance>0?gold:jade):null;
      const force=b.asking?(b.warn?.27:.07)+sat(charge)*.38:0;
      let wind=0,shock=0;
      for(const w of waves){
        const a=w.age,pressure=w.power*sin(min(PI,a*8.5))*Math.exp(-a*2.1);
        shock+=pressure;wind+=(w.x<306?1:-1)*pressure;
      }
      const field={t,phase,home,x,lite:s.lite,hero,force,wind:wind-force*.43,shock,waves};
      return field;
    }
    // Polar wavefronts in perspective. Distortion samples the unmodified
    // scene above the shoreline, so subsequent waves cannot smear old pixels.
    function reflect(field,y){
      if(!field?.waves.length)return false;
      const {t,lite}=field,data=c.data,stride=lite||field.phase===4?4:2;
      slope.fill(0);
      for(const w of waves){
        const r=w.age*(164+56*w.power),amp=11*w.power*(1-w.age/1.65);
        if(amp<.56)continue;
        const left=max(0,floor((w.x-r)/stride)*stride),right=min(640,w.x+r+stride);
        for(let j=0;j<min(73,r*.23+5);j+=stride){
          const row=j*640,origin=round(w.x),radius=round(r);
          for(let i=left;i<right;i+=stride){
            const d=radius-distance[row+abs(i-origin)];
            if(d>=0&&d<104)slope[row+i]+=round(amp*profile[d]);
          }
        }
      }
      for(let j=0;j<73;j++){
        const row=(j-j%stride)*640,to=(y+j)*640,src=(y-1-j)*640;
        const drift=round(2*sin(t*3+j*.65)+2*cos(j*1.57+t));
        for(let i=0;i<640;i+=stride){
          const step=slope[row+i],h=max(-j,min(18,step));
          const pos=src-h*640+max(0,min(640-stride,i+drift+step));
          data[to+i]=data[pos];data[to+i+1]=data[pos+1];
          if(stride===4){data[to+i+2]=data[pos+2];data[to+i+3]=data[pos+3]}
        }
      }
      return true;
    }
    function wake(w,pale,lite){
      const {age:a,x,power:q,col}=w,r=a*(164+56*q),strength=(1-a/1.65)*q;
      const crest=pale?'#a87369':col,base=pale?'#f8ffff':'#9cdfff';
      const y=292;
      if(strength<.09)return;
      // Broken highlights on the leading and secondary crests.
      for(let j=0;j<(lite?1:3);j++){
        const radius=r-9*j;
        if(radius<3)continue;
        const segments=min(lite?18:42,round(8+radius*.23));
        for(let i=0;i<segments;i++){
          const h=i*PI/segments,u=x+cos(h)*radius,v=y+sin(h)*radius*.215;
          if(u<0||u>=639||v>=359||sin(i*11+j*6)>strength*1.5-.42)continue;
          const z=h+PI/segments*.81;
          line(u,v,x+cos(z)*radius,y+sin(z)*radius*.215,j===0?crest:j===1?base:white);
        }
      }
      if(a>.87||q<.32)return;
      const life=sat(1-a/.87);
      const count=lite?7:15;
      for(const d of [-1,1]){
        const u=x+d*(6+a*126*q);
        if(a<.41){
          const h=sin(a*PI/.41)*q,lip=u+d*16,peak=286-h*25;
          // A curling sheet separates into foam and falling droplets.
          poly(pale?'#b99893':'#285172',u-d*27,290,u-d*14,285-h*6,
            u-d*4,peak+h*6,lip,peak,u+d*6,peak+h*6,u+d*5,284-h*5,u+d*24,289);
          poly(pale?'#f5d7b8':'#539dc0',u-d*18,288,u-d*7,284-h*13,
            lip,peak,u+d*4,peak+h*6,u,283-h*5);
          line(u-15*d,286-h*6,u-d*4,peak+h*6,base,2);
          line(u-d*4,peak+h*6,lip,peak,white,2);
          line(lip,peak,lip+5*d,peak+2,base);
          line(u-9*d,286,u+8*d,280-h*4,white);
          for(let j=0;j<5;j++){
            const m=lip+d*(4+j*4),n=peak+(j*j*.79-3)*h;
            box(m,n,j%2?2:3,2,j%2?base:white);
          }
        }
        for(let i=0;i<count;i++){
          const z=(i*47%31)/31,age=a-i*.004;
          if(age<0)continue;
          const speed=(67+z*177)*q,vy=(95+((i*19)%13)*20)*sqrt(q);
          const m=x+d*(age*speed+3),v=y-age*(vy-396*age);
          if(v>296||m<0||m>639)continue;
          if(v>288&&age>.15)ring(m,294,5,1,base);
          else line(m,v,m+speed*d*.019,v+(792*age-vy)*.019,i%3?base:crest,i%4||life<.5?1:2);
        }
      }
    }

    function air(field){
      if(!field)return;
      const {wind,shock,t,phase,force,x,home,hero,lite}=field,heavy=lite||phase===4;
      const pale=phase===5,mist=pale?'#ba8670':'#b5dbf8';
      // Airborne dust is pushed off its usual path, not respawned on hit.
      for(let j=0;j<(lite?9:27);j++){
        const z=(j*53%23)/23,d=sin(j*7+t*.93);
        const u=(j*101+t*13)%726-43+wind*(42+31*z);
        const v=254+d*12-z*24-shock*(22+27*z);
        const l=3+abs(wind)*32;
        line(u,v,u+(wind<0?-l:l),v-d*shock*5,pale?'#c5978466':'#92d4ea66');
      }
      if(force>0){
        const m=phase===4?148:106,r=m*(1-force*.47);
        for(let j=0;j<(lite?4:11);j++){
          const a=t*(1.4+force)+j*2.4;
          const u=x+cos(a)*r,v=191+sin(a)*r*.81;
          line(u,v,u+sin(a)*force*14,v-cos(a)*force*11,hues[phase]);
        }
        ring(x,284,r*.61,4+force*5,hues[phase]);
        if(hero)glow(home,271,34,hero,.21+.08*sin(t*6));
      }
      for(const w of waves){
        const {x:u,age:a,col,power:q,height:y}=w;
        if(a>1.22||q<.43)continue;
        if(a<.47)glow(u,y,round(32+33*q),col,.39*(1-a/.47));
        const life=1-a/1.22;
        // Material torn from this phase, with gravity or reversed time.
        for(let i=0;i<(heavy?9:16);i++){
          const d=i%2?1:-1,z=((i*19)%31)/31,h=i*2.4+a*6;
          const travel=phase===2?sin(a*PI/1.22)*.59:a;
          const X=u+d*(6+travel*(38+z*173)*q);
          const Y=y+travel*(travel*(phase===4?76:198)-(57+i%7*24)*q);
          if(X<=1||X>=638||Y>285||Y<38)continue;
          const l=life*(3+z*4),m=sin(h)*l,n=cos(h)*l;
          if(phase===1){
            poly(i%3?'#e3b679':white,X-m,Y-n,X+n,Y-m,X+m,Y+n,X-n*.4,Y+m);
            line(X-m,Y-n,X+m,Y+n,'#b86e47');
          }else if(phase===2){
            poly('#8fb9ed',X-m,Y-n,X+n,Y-m,X+m*1.8,Y+n*1.8);
            line(X-m,Y-n,X+m*1.8,Y+n*1.8,white);
          }else if(phase===3){
            if(i%3===0)ring(X,Y,l,max(1,l*.57),gold);
            else line(X,Y,X+m,Y+n,i%2?red:gold,2);
          }else if(phase===4){
            poly('#231431',X-l,Y,X,Y-l,X+l,Y,X+n,Y+l);
            line(X-l,Y,X,Y-l,i%2?lilac:col);
          }else{
            poly(i%2?'#bb6668':'#d79169',X-m,Y-n,X+n*.6,Y-m*.6,X+m,Y+n);
            dot(X,Y,white);
          }
        }
        // Pressure front split around the figures, broad at first then tapering.
        if(a<.61)for(let i=0;i<(heavy?2:4);i++){
          const h=a/.61,R=12+(82+i*25)*h*q;
          let X,Y;
          for(let j=0;j<12;j++){
            const theta=i*2.4+h*1.6+j*.091;
            const U=u+cos(theta)*R,V=y+sin(theta)*R*.53;
            if(j&&V<284&&Y<284&&j<13-h*10)line(X,Y,U,V,i%2?mist:col);
            X=U;Y=V;
          }
        }
      }
    }
    function surface(field){
      if(!field)return;
      const {phase,t,x,home,lite,hero}=field;
      const pale=phase===5;
      for(const u of [home,x]){
        const a=(t*.57+(u===x?.44:0))%1;
        const col=pale?'#be9582':u===x?hues[phase]:hero||'#71c8cf';
        if(a<.84)ring(u,292,8+a*51,2+a*5,col);
      }
      for(const w of waves)wake(w,pale,lite||w.power<.48||phase===4&&w.age>.48);
    }
    function finale(t,lite){
      waves.length=0;
      pulse(173,t,.76,lilac);pulse(474,t,1.1,gold,224);
      pulse(87,t-.9,.86,jade);pulse(301,t-.9,.86,gold);
      pulse(260,t-2.1,1.36,lilac,188);
      return {waves,t,lite,phase:5,x:474,home:173,force:0,wind:sin(t*4)*.52,shock:.45};
    }
    return {frame,air,reflect,surface,finale};
  }
  return {create};
})();
