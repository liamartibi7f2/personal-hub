/* Chapter II guardians. All coordinates are relative to the feet or flight anchor. */
const SilentLibraryBosses = (() => {
  'use strict';
  const {sin,cos,round,abs,PI}=Math;
  const ink='#100e26',voidBlue='#221c38',steel='#536382',edge='#9eb6cb',slate='#323853',
    gold='#bd7339',sun='#ffda7b',ice='#71edff',ivory='#fff8db',red='#ec4738';
  function draw(p,c,level,s){
    const {box,dot,line,poly,oval,star,glow,gem,ring}=p;
    const {t,cast,strike,phase,entry,fall,armor,charge,lite,kick=0}=s;
    const pose=s.pose||SilentLiving.rest;
    const shift=(x,y,fn,side=1)=>{
      c.save();c.translate(round(x),round(y));c.scale(side,1);fn();c.restore();
    };
    function plate(x,y,w,h,base=steel,hi=edge,trim=gold){
      shift(x,y,()=>{
        poly(ink,-w,-h+6,-w+6,-h,w-5,-h,w,-h+6,w-2,h-4,0,h+3,2-w,h-4);
        poly(base,2-w,5-h,6-w,2-h,w-4,2-h,w-2,6-h,w-4,h-5,0,h,4-w,h-5);
        poly('#0d102760',1,4-h,w-2,6-h,w-4,h-5,0,h);
        line(5-w,2-h,w-5,2-h,hi,2);line(2-w,6-h,4-w,h-5,hi);
        line(4-w,h-6,0,h-1,trim);line(0,h-1,w-4,h-6,trim);
        for(const i of [-1,1])box(i*(w-6),5-h,2,2,trim);
      });
    }
    function horn(x,y,u,v,w,col=gold,hi=sun){
      poly(ink,x-w-2,y,x,y+5,x+w+2,y,u,v);
      poly(col,x-w,y,x,y+3,x+w,y,u,v);
      poly(hi,x-w,y,x-1,y+1,u,v);
    }
    function coil(x,y,u,v,d,col){
      for(let i=0;i<=10;i++){
        const k=i/10;
        oval(x+(u-x)*k,y+(v-y)*k+sin(k*PI)*d,3,3,ink);
        ring(x+(u-x)*k,y+(v-y)*k+sin(k*PI)*d,i%2?2:1,2,col);
      }
    }
    function guard(){
      const breathe=pose.breath*1.6-pose.alert*2,broken=!armor;
      // Floating shoulder blocks separate along the same fault lines as the shield.
      const fractures=3-armor;
      for(const a of [-1,1])shift(a*25,0,()=>{
        plate(0,-27,17,20);plate(1,-36,18,12,slate);
        plate(5,-11,21,10);box(-10,-8,35,5,slate);
        for(let i=0;i<3;i++)line(3+i*6,-14,8+i*6,-6,ink,2);
      },a);
      shift(kick*4,-74+breathe+(broken?10:0)+fall*21,()=>{
        plate(0,10,33,33,slate);plate(0,-9,39,23);
        for(let j=0;j<3;j++)plate(2,16+j*7,25-j*2,6);
        coil(-32,-23,28,-22,28,gold);
        for(let i=0;i<7;i++)box(-25+i*8,-23,2,7,slate);
        oval(-3,-5,16,16,ink);ring(-3,-5,14,14,gold);ring(-3,-5,12,12,steel);
        gem(-3,-5,broken?10:6,ice);glow(-3,-5,broken?34:13,ice,broken?.65:.28);
        for(let i=0;i<fractures;i++){
          const d=i%2?-1:1,y=-6+i*8;
          line(d*12,y,d*20,y-4,ink,3);line(d*20,y-4,d*27,y+3,ink,3);
          line(d*12,y,d*20,y-4,ice);line(d*20,y-4,d*27,y+3,ice);
          line(d*27,y+3,d*31,y,ice);
        }
        if(broken){
          star(-3,-5,round(6+pose.breath*2),ivory);
          for(let j=0;j<6;j++){
            const a=t*1.7+j*PI/3;
            gem(-3+cos(a)*18,-5+sin(a)*17,3,ice);
          }
        }
        // A crenellated keep rises out of the left pauldron.
        shift(-40-fractures,-26+fractures*3+pose.recoil*4,()=>{
          line(-5,-29,-5,-46,ink,3);line(-4,-29,-4,-46,gold);
          for(let j=0;j<16;j++){
            const h=-45+sin(j*.38-t*4)*j*.14;
            box(-5-j,h,1,8-j%5,'#b63449');dot(-5-j,h,sun);
          }
          box(-10,-28,25,32,ink);box(-8,-26,20,26,steel);
          box(2,-25,10,24,slate);
          for(let i=0;i<4;i++){box(-11+i*7,-31,5,8,ink);box(-10+i*7,-30,3,5,edge)}
          box(-11,-23,26,2,edge);box(-7,-18,3,9,ink);box(-6,-16,1,5,ice);
          plate(0,3,20,14);box(-15,-9,21,3,'#416354');
          for(let i=0;i<5;i++)box(-13+4*i,-8,3,4+i%3*3,'#678664');
        });
        shift(41,-38,()=>{
          plate(0,1,20,19);
          line(1,-18,14,-7,slate,2);line(14,-7,9,-1,slate);
          box(10,-14,3,2,edge);
          coil(-8,-18,4,4,8,edge);
          shift(sin(t*2)*3+kick*7+fall*10,-8+fall*14,()=>{
            oval(0,0,11,10,ink);oval(0,0,9,8,gold);
            poly('#78402e',-9,0,9,0,14,19,-14,19);box(-8,0,5,17,gold);
            box(-6,0,2,16,sun);box(-15,15,30,4,gold);box(-14,15,27,1,sun);
            oval(0,20,12,3,ink);oval(0,21,3,4,gold);
          });
        });
        shift(-6+kick*5,-38+sin(t*2.4)+fall*18,()=>{
          horn(-14,-5,-24,-30,5);horn(13,-5,23,-32,5);
          plate(0,-3,20,20);
          poly(ink,-19,-6,0,-3,17,-8,11,11,-4,20,-15,9);
          line(-17,-4,-5,-1,ice,2);line(-4,-1,12,-5,ice,2);
          if(pose.open>.45)box(-11,-3,round(5+pose.alert*5),2,ivory);
          for(let i=-10;i<=8;i+=4)box(i,4,2,8-abs(i)*.4,steel);
          poly(edge,-8,-20,-2,-29,3,-20,-3,8);
          gem(-3,-15,4,ice);glow(-3,-2,18,ice,.35);
        });
        // War hammer and independently articulated shield.
        line(44,-13,64,22,ink,16);line(47,-12,67,23,steel,10);
        shift(66-strike*61-21*fall,19-32*cast+strike*33+fall*38,()=>{
          line(0,32,6,-28,ink,7);line(2,33,8,-28,gold,3);
          plate(0,6,13,12);plate(10,-22,24,14,slate);
          for(let j=0;j<4;j++){
            const u=-10+j*5;
            box(u,1+cast*3,5,9-cast*3,ink);box(u+1,2+cast*3,3,5,edge);
          }
          for(const x of [-7,22])box(x,-34,6,26,gold);
          gem(9,-23,6,ice);
        });
        shift(-43+broken*9+kick*8,10+broken*21+fall*18,()=>{
          plate(0,0,21,31,slate,edge);
          poly(ink,-19,-15,0,-27,19,-15,17,17,0,39,-17,17);
          for(let i=0;i<3;i++){
            const y=-18+i*13;
            if(i>=armor){line(-13,y+3,6,y+7,ice);line(6,y+7,1,y+10,ice);continue}
            poly(steel,-17,y,0,y-7,17,y,14,y+11,0,y+18,-14,y+11);
            line(-16,y,0,y-6,edge,2);line(0,y-6,15,y,gold,2);gem(0,y+5,4,ice);
          }
        });
      });
    }
    function whale(){
      const blue='#21467d',sea='#1484a5',vein='#68f7fd',pulse=round(sin(t*2.8)*9+kick*17+fall*29);
      // Tail hinges propagate a wave back from the spine.
      shift(61,-78+pulse,()=>{
        poly(ink,-19,-3,5,-16,14,-48,19,-23,14,-8,40,-24,31,-3,11,10,-14,14);
        poly(blue,-11,0,7,-14,14,-41,16,-19,11,-4,35,-20,27,-4,8,7);
        line(2,0,14,-34,sea,2);line(7,1,31,-14,vein);
      });
      for(let i=6;i>=0;i--){
        const y=-70+sin(t*2.8-i*.5)*i+kick*sin(i)*9;
        oval(8+i*9,y,22-i,25-i*3,ink);
        oval(8+i*9,y,20-i,23-i*3,blue);
        line(15+i*9,y-17+i*2,9+i*9,y+11-i,sea,2);
      }
      for(const a of [-1,1])shift(0,-70,()=>{
        const d=a===1?54+pulse:-61+pulse;
        poly(ink,-39,-5,14,-8,79,d,61,d*.38,36,d*.08,-7,13);
        for(let j=0;j<5;j++){
          const x=75-j*9,u=d*(1-j*.17);
          poly(j%2?sea:blue,-28,-4,12,0,x,u,x-14,u*.36,-7,10);
          line(-16,1,x,u,j===0?vein:sea);
        }
      },a);
      oval(-24,-71,63,35,ink);oval(-24,-72,60,32,blue);
      oval(-33,-65,48,25,sea);oval(-35,-60,43,19,'#6bd5de');
      for(let i=0;i<8;i++){
        const x=-69+i*10;
        line(x,-60,x+10,-48+sin(i)*3,blue,2);
        line(x+2,-60,x+12,-49+sin(i)*3,ivory);
      }
      for(let j=0;j<7;j++){
        const x=-58+j*14,y=-97+abs(j-3)*3;
        horn(x,y,x+17,y-18-j%3*5,7,steel,vein);
        poly(ink,x-19,y+11,x,y-8,x+21,y,x+2,y+26,x-20,y+22);
        poly(blue,x-16,y+9,x,y-5,x+17,y,x+1,y+24,x-14,y+15);
        line(x-15,y+9,x,y-5,edge,2);line(x,y-3,x+14,y,sea,2);
        if(j<5&&!fall){
          const u=x+15,v=y-17-j%3*4;
          gem(u,v,4,j<charge?vein:slate);
          if(j<charge){
            star(u,v,3,ivory);
            if(j)SilentLibraryEffects.bolt(p,u-14,v+3,u,v,t+j,vein);
          }
        }
      }
      for(let i=0;i<4;i++){
        const u=-30+i*6,h=round(7+pose.breath*2+cast*7);
        poly(ink,u,-72,u+3,-72,u+6,-72+h,u+1,-75+h);
        line(u,-72,u+3,-74+h,vein);
        if(!lite)for(let k=0;k<3;k++){
          const f=(t*.94+k*.32+i*.16)%1;
          box(u+5+f*27,-65-f*24+sin(f*4+i)*4,2,1,ice);
        }
      }
      const jaw=round(cast*9+strike*12+pose.breath*2);
      poly(ink,-88,-71,-61,-65,-32,-71,-56,-54+jaw,-84,-55+jaw);
      for(let i=0;i<8;i++){
        const x=-84+i*6;
        poly(ice,x,-69,x+5,-67,x+2,-60+i%2*3);
        poly(ivory,x,-55+jaw,x+2,-62+jaw,x+5,-55+jaw);
      }
      line(-85,-53+jaw,-56,-52+jaw,sea,3);
      for(let i=0;i<6;i++){
        const x=-72+i*7,y=-78-(i%2)*4;
        oval(x,y,4,3,ink);oval(x,y,2,1,vein);dot(x-1,y,ivory);
      }
      for(let j=0;j<3;j++)for(let i=0;i<45;i++){
        dot(-78-i,-60+sin(i*.12+t*3+j)*i*.26+j*4,vein);
      }
      shift(-17,-68,()=>{
        const f=round(sin(t*2.7)*9-kick*16+fall*27);
        poly(ink,0,-2,24,-5,77,39+f,32,35+f,12,28);
        poly(blue,4,0,22,-2,72,36+f,35,31+f,15,26);
        for(let j=0;j<4;j++)line(8+j*4,4,24+j*14,28+f+j*2,j%2?vein:sea,2);
        gem(14,6,5,vein);
      });
      if(!lite)glow(-31,-56,36,ice,.35);
      if(!fall&&charge>=3)SilentLibraryEffects.bolt(p,-55,-102,41,-89,t,ice);
      if(charge>=5){star(-66,-57,7,ivory);ring(-66,-57,13,10,vein)}
    }
    function stag(){
      const pink='#ff9fd0',lilac='#9476c2',aqua='#83ebf8',pearl='#fff6ed',dark='#432d62';
      function shard(x,y,r,k){
        poly(dark,x,y-r-2,x+r*.6,y,x,y+r+2,x-r*.6,y);
        poly(k,x,y-r,x+r*.45,y,x,y+r,x-r*.45,y);
        poly(pearl,x,y-r,x,y+1,x-r*.45,y);
        line(x,y+1,x+r*.4,y,ivory);
      }
      for(let i=0;i<22;i++){
        const a=t*.22+i*PI/11;
        if(i%2===0)shard(-28+cos(a)*44,-107+sin(a)*44,4,gold);
      }
      ring(-28,-107,39,39,sun);ring(-28,-107,36,36,'#ffefdf');
      glow(-28,-107,58,'#fffcc1',.45);
      // Streaming tail
      for(let j=0;j<6;j++)for(let i=0;i<50;i++){
        const y=-69+j*4-i*.8+sin(i*.11+t*2)*i*.25;
        box(32+i,y,2,4,[lilac,pink,aqua,pearl][j%4]);
      }
      for(let i=0;i<4;i++){
        const x=[-24,28,-15,36][i],a=i%2?15:-9,y=i===2?round(cast*21+strike*28):0;
        const k=i<2?lilac:pearl;
        poly(dark,x-9,-62,x+9,-62,x+a+6,-33-y,x+4+a,-2-y,x+a-5,-2-y,x+a-5,-32-y);
        poly(k,x-7,-62,x+7,-62,x+a+4,-33-y,x+2+a,-4-y,x+a-3,-4-y,x+a-3,-32-y);
        line(x+a-2,-29-y,x+a,-6-y,aqua,2);
        box(x+a-6,-6-y,10,5,gold);box(x+a-7,-5-y,8,2,sun);
        ring(x+a,-1-y,10,2,aqua);
      }
      const b=round(pose.breath*2+pose.recoil*4);
      const prism=sin(t*1.4);
      shift(0,b,()=>{
        oval(4,-66,43,22,dark);oval(4,-67,41,20,pearl);
        poly(lilac,-28,-57,-6,-55,25,-61,41,-73,36,-54,14,-48,-11,-47);
        for(let j=0;j<5;j++){
          const x=-7+j*10;
          poly(j%2?pink:aqua,x,-65,x+12,-79,x+6,-62,x,-57);
        }
        poly(dark,-43,-108,-16,-113,2,-66,-18,-46,-35,-61);
        poly(pearl,-41,-106,-18,-110,-4,-65,-19,-49,-33,-62);
        for(let j=0;j<7;j++){
          const x=-12+j*2,y=-110+j*6;
          poly(j%2?lilac:pink,x-6,y,x+23+sin(t*3+j)*6,y+13,x-4,y+9);
          line(x-5,y,x+18,y+10,pearl);
        }
        for(let j=0;j<13;j++){
          const x=-9+j*3,v=-64+sin(j*4)*6;
          line(x,v,x+2,v-4,j%2?'#ffe1cd':'#e9dafe');
          if(sin(t*2+j*.42)>.94)star(x,v,1,ivory);
        }
        line(-37,-81,-18,-65,gold,3);line(-18,-65,-7,-83,gold,3);
        shard(-19,-64,10,aqua);
        shift(-35-strike*10+kick*6,-103-cast*6-kick*10+fall*56,()=>{
          for(const side of [-1,1])shift(0,0,()=>{
            const points=[[6,-6],[13,-20],[32,-25],[47,-37],[58,-45]];
            for(let j=1;j<points.length;j++){
              const [x,y]=points[j],[u,v]=points[j-1];
              if(fall>.45-j*.09)continue;
              line(u-1,v,x-1,y,dark,5);line(u,v,x,y,gold,3);line(u,v,x,y,sun);
              if(!lite&&sin(t*2+j*.92+side)>.84)star(x,y,3,pearl);
              if(j<4){
                const h=j===1?19:14;
                line(x,y,x-3,y-h,gold,3);line(x,y,x-3,y-h,ivory);
                line(x,y,x+15,y-8,gold,2);
                shard(x-3,y-h-4,6,j%2?aqua:pink);
              }
            }
            if(!fall)shard(58,-45+kick*3,5,pearl);
            poly(dark,7,1,31,-13,21,2,9,6);poly(pink,9,1,26,-9,17,2);
          },side);
          poly(dark,-15,-9,0,-15,15,-8,11,9,-5,24,-16,19,-12,7);
          poly(pearl,-13,-8,0,-13,13,-7,8,8,-6,22,-14,18,-10,7);
          poly(lilac,11,-6,1,9,-5,20,9,7);
          line(-12,0,-5,5,dark,3);line(1,5,10,-1,dark,3);
          if(pose.open>.5)for(const u of [-9,4]){
            oval(u,4,3,2,dark);box(u-1,3,2,2,aqua);dot(u+prism,3,pearl);
          }
          gem(-2,-4,5,pink);box(-12,17,6,3,dark);
        });
      });
      for(let i=0;i<7;i++){
        const x=69*cos(t*.8+i*.9),y=-77+27*sin(t*1.6+i*.9);
        shard(x,y,7+round(cast*3),i%2?aqua:pink);
        if(!lite)glow(x,y,12,aqua,.35);
      }
    }
    function dragon(){
      const lava=phase===3?sun:'#ff702c',night='#28162f',scale='#472442',rim='#965055';
      const ascent=!s.still&&s.transition&&s.impact>=0?SilentLiving.ease(s.impact/.6):1;
      const roar=sin(PI*ascent);
      const f=round(sin(t*2.2)*5+roar*4);
      const spread=phase===1?.77:phase===2?.77+.23*ascent:1;
      const wing=Math.max(.04,Math.min(1,(entry-.65)*4))*spread*(1-.88*fall)+kick*.045;
      // Wings fold at the elbow. The far wing stretches across the skyline.
      for(const side of [-1,1])shift(13,-81,()=>{
        const w=round((side===-1?169:92)*wing),h=round((74+f)*wing);
        const ribs=[[0,0],[w*.42,-h],[w,-h*.62],[w*.85,-h*.28],[w*.96,h*.21],[w*.64,h*.17],[w*.58,h*.55],[w*.27,h*.36],[w*.23,h*.62]];
        for(let j=2;j<ribs.length;j++)ribs[j][1]+=sin(t*2.2-j*.61+side*.51)*wing*5;
        poly(ink,...ribs.flat());
        for(let i=2;i<ribs.length-1;i++){
          const [x,y]=ribs[i],[u,v]=ribs[i+1];
          poly(i%2?'#73243b':'#511630',w*.42,-h+6,x*.96,y*.95,u*.96,v*.94,7,0);
          line(w*.42,-h,x,y,ink,3);line(w*.42,-h,x,y,rim);
          if(i%2===0)line(w*.42,-h+3,x*.85,y*.72,lava);
          if(phase>1&&wing>.6){
            const m=w*.42+(x-w*.42)*.56,n=-h+(y+h)*.56;
            line(m,n,m+(u-m)*.53,n+(v-n)*.53,phase===3?'#ff8031':'#be4143');
            if(phase===3)line(m,n,x*.91,y*.85,sun);
          }
        }
        line(0,0,w*.42,-h,ink,8);line(0,0,w*.42,-h,scale,6);
        line(w*.42,-h,w,-h*.62,ink,5);line(w*.42,-h,w,-h*.62,gold,2);
        horn(w*.42,-h+3,w*.47,-h-14,4);
        gem(w*.42,-h+3,4,lava);
      },side);
      // Coiled tail, spines and layered breastplate.
      for(let i=19;i>=0;i--){
        const a=i*.2+sin(t*1.8-i*.21)*i*.006,x=22+62*sin(a),y=-44-28*cos(a)+sin(t*3+i*.3)*5,r=15-round(i*.56);
        oval(x,y,r+1,r+1,ink);oval(x,y,r-1,r-1,scale);line(x-3,y-r+2,x+4,y-r+4,gold);
      }
      oval(15,-62,44,55,ink);oval(14,-61,40,50,night);
      for(let j=0;j<5;j++){
        const y=-62+j*10+round(pose.breath*(4-j)*.7);
        plate(14,y,41-j*4,11,scale,rim,lava);
        for(const d of [-1,1]){
          const u=14+d*(33-j*3);
          poly(night,u,y-6,u+7*d,y-8,u+4*d,y+4,u-4*d,y+6);
          line(u,y-6,u+7*d,y-8,phase===3?lava:rim);
        }
      }
      for(let i=0;i<9;i++){
        const a=i/8,x=round(11-a*51+17*sin(a*PI)+kick*11*a-strike*18*a*a),y=round(-84-a*39+sin(t*2+a*4)*4-roar*a*7);
        horn(x+12,y-8,x+34,y-24,9,scale,gold);
        oval(x,y,22,21,ink);oval(x,y,19,19,scale);
        poly(night,x-19,y,x,y+2,x+21,y-8,x+12,y+10,x-10,y+13);
        line(x-17,y+3,x+6,y+7,gold,2);line(x+6,y+7,x+17,y+3,lava);
      }
      for(const side of [-1,1])shift(13,-20,()=>{
        plate(42,-22,15,25,night,rim);
        for(let i=0;i<3;i++){
          const y=-47+i*12;
          poly(ink,24,y,50,y-8,65,y-14,59,y+6,43,y+15,27,y+7);
          poly(scale,26,y,48,y-5,61,y-10,55,y+4,43,y+12,30,y+6);
          line(27,y,43,y+9,rim,2);line(43,y+9,57,y+2,gold);
          line(44,y+6,53,y+2,lava);
        }
        plate(48,3,22,12,scale,gold);
        gem(46,-1,5,lava);
        for(let j=0;j<4;j++)horn(34+j*9,5,28+j*10+cast*(3-j)*2,23-j,5,gold,ivory);
      },side);
      const r=round((phase===3?14+7*ascent:phase===2?9+5*ascent:9)+pose.breath);
      oval(14,-65,r+5,r+5,ink);ring(14,-65,r+3,r+3,gold);
      oval(14,-65,r,r,red);oval(14,-65,r-3,r-3,lava);
      glow(14,-65,r*2.4,lava,.65);star(14,-65,r-2,ivory);
      if(phase===3)for(let j=0;j<14;j++){
        const a=j*PI/7+t*.87;
        const u=14+cos(a)*r,v=-65+sin(a)*r;
        line(u,v,14+cos(a+.42)*(r-6),-65+sin(a+.42)*(r-6),j%2?red:ivory,2);
      }
      if(armor)for(let j=0;j<armor;j++)plate(14,-65+j*8,18,7,slate,gold);
      if(phase===3)for(let j=0;j<10;j++){
        const a=j*.628+t;line(14+cos(a)*21,-65+sin(a)*21,14+cos(a)*34,-65+sin(a)*34,sun);
      }
      shift(-43-strike*21+kick*12,-117+f*.5-cast*4-kick*4+52*fall-roar*6,()=>{
        ring(0,0,40,40,'#ff995d');ring(0,0,43,43,gold);
        for(let i=0;i<12;i++)gem(42*cos(t*.3+i*PI/6),42*sin(t*.3+i*PI/6),2,sun);
        for(let i=0;i<6;i++){
          const x=-13+i*6;
          horn(x,-8+i*3,x+16+i*5,-37+i*5,8,i%2?gold:rim,sun);
        }
        const jaw=round(6+cast*14+strike*15+sin(t*3)*2+roar*15);
        poly(ink,-47,12,-24,-1,-17,-18,13,-25,31,-14,20,17,0,27,-40,25+jaw);
        poly(scale,-45,11,-25,0,-15,-15,12,-21,28,-13,14,6,-7,14,-44,19);
        poly(night,-12,-12,17,-18,8,-3,-3,7,-36,11);
        poly(ink,-41,18,4,10,-7,25,-40,22+jaw);
        poly('#a52532',-34,18,-1,12,-13,22,-37,20+jaw);
        for(let i=0;i<7;i++){
          const x=-41+i*5,y=16-i;
          poly(ivory,x,y,x+5,y,x+1,y+6+i%2*3);
          poly(sun,x,23+jaw-i,x+3,18+jaw-i,x+5,24+jaw-i);
        }
        poly(scale,-43,23+jaw,-17,18+jaw,14,7,6,23,-35,28+jaw);
        line(-39,26+jaw,-15,23+jaw,gold,2);
        for(let j=0;j<6;j++){
          const u=4+j*3,v=-9+sin(j*3)*3;
          poly(rim,u,v,u+5,v-3,u+4,v+2,u+1,v+4);line(u,v,u+5,v-3,phase===3?sun:gold);
        }
        poly(gold,-24,-5,11,-16,-12,0,-27,6);
        poly(lava,-19,0,-4,-5,-9,2,-17,4);box(-13-pose.alert*2,-2,2,5,ink);
        if(pose.open<.45)line(-18,1,-6,-3,night,4);
        if(!lite)for(let j=0;j<9;j++){
          const k=(t*1.2+j*.31)%1;
          const u=-38-k*(20+cast*11),v=11-k*12+sin(k*7+j)*k*4;
          box(u,v,2+j%2,2,j%2?'#dfa3729e':'#ffb753');
        }
        line(-39,8,-25,5,rim,2);box(-37,11,5,2,ink);glow(-14,1,14,red,.6);
        for(let j=0;j<3;j++)horn(10,5+j*5,35+j*3,-7+j*9,6,scale,gold);
      });
    }
    [guard,whale,stag,dragon][level-4]();
  }
  return {draw};
})();
