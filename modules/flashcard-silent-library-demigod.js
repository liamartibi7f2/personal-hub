/* A single travelling disguise. The same joints are projected into the dive,
   close-ups, combat and the mirror double. No emissive pass on the body. */
const SilentArchivist=(()=>{
  'use strict';
  const {sin,cos,max,round}=Math;
  const ink='#090d1b',deep='#122137',sea='#23505c',teal='#437b79',rim='#90b9a1',
    silver='#e7dfc7',shade='#889294',leather='#793d32',brass='#d79a51',sand='#ffdb91';
  function draw(p,c,X,Y,o){
    const {t,cast=0,hurt=0,scale=1,flight=0,roll=0,dash=0,kneel=0,step=0}=o;
    const bow=o.down?1:kneel,angle=o.angle||0,A=cos(angle)*scale,B=sin(angle)*scale;
    const dir=o.left?-1:1,h=flight*36,flip=cos(roll*6.283);
    const x=(u,v)=>X+A*u*dir-B*(v+h),y=(u,v)=>Y+B*u*dir+A*(v+h);
    function shape(col,...a){
      for(let j=0;j<a.length;j+=2){
        const u=a[j],v=a[j+1];a[j]=x(u,v);a[j+1]=y(u,v);
      }
      p.poly(col,...a);
    }
    function stroke(u,v,w,z,col,n=1){
      p.line(x(u,v),y(u,v),x(w,z),y(w,z),col,max(1,round(scale*n)));
    }
    const f=sin(t*(o.wounded?5.1:3.4)),wind=sin(t*5.4)+.36*sin(t*8.1),lift=flight*24+dash*19;
    const drawBack=o.drawBack||0,guard=o.guard||0;
    const a=cast*6+dash*8+bow*5-hurt*7-drawBack*6,b=bow*19+cast*4+hurt*3+f*(o.wounded?2.2:1.2);
    const seam=o.impostor?'#ed4576':o.feeling?rim:brass;
    // Optional regalia follow the same joints as the travel cloak.
    const rig=o.regalia&&{shape,stroke,a,b,wind,cast,t,dash};
    if(rig)o.regalia.wings(rig);
    // Layer the lining, boots and weathered mantle independently.
    const end=-34-lift+wind*5,tail=-10-lift*.36+f*5;
    shape(ink,a-7,b-53,-20,-32,end-6,tail-5,end+1,tail-6,end-2,tail+2,-19,tail-1,-18,tail+6,6,-7,10,b-35);
    shape(leather,a-9,b-46,-24,-25,end+1,tail,-11,tail-7,5,-17);
    for(const d of [-1,1]){
      const u=d*(10+step*7+dash*5)-4*flight,v=-2-(d>0?flight*7:bow*3+dash*7);
      const m=d*8+bow*9+flight*9,n=-15+bow*6;
      stroke(0,b*.56-29,m,n,ink,9);stroke(m,n,u,v,ink,7);
      stroke(m+1,n,u+1,v-2,sea,3);stroke(m-1,n,m+4,n-1,brass,2);
      shape(ink,u-2,v-6,u+5,v-7,u+10,v-2,u+10,v,u-3,v);
      stroke(u-1,v-1,u+7,v-1,shade);
    }
    shape(ink,a-12,b-47,a+11,b-48,14,-17+bow*11,7,-12+bow*10,1,-20+bow*8,-13,-8+bow*5,-18,-16);
    shape(sea,a-10,b-46,a+8,b-45,9,-22+bow*9,4,-16+bow*10,-4,-29+bow*9,-10,-14+bow*6,-16,-15);
    shape(deep,a-13,b-40,a+3,b-42,-2,-27+bow*10,-16,-13,-18,-20);
    stroke(a+5,b-41,8,-24+bow*10,seam,2);
    stroke(-10,-28+bow*13,11,-30+bow*13,leather,4);
    stroke(-9,-27+bow*13,12,-29+bow*13,brass);
    stroke(-22,-15+bow*8,7,-33+bow*12,ink,5);
    stroke(-22,-14+bow*8,6,-32+bow*12,shade);
    stroke(-21,-13+bow*8,-17,-16+bow*8,brass,3);
    shape(ink,a-5,b-51,-22,-37,end-5,tail-3,end+12,tail-6,-24,tail+1,-8,-23,a+1,b-43);
    shape(sea,a-6,b-48,-20,-37,end+1,tail-6,end+19,tail-13,-20,tail-6,a,b-43);
    shape(teal,a-5,b-48,-17,-39,end+2,tail-7,-19,-31);
    stroke(end+1,tail-6,-14,-30,seam);
    stroke(-16,-38,-27,-29+wind*3,rim);
    // Worn hems and the field notebook follow the belt rather than the hood.
    stroke(end+5,tail-7,-18,-27,teal);
    for(let k=0;k<3;k++){
      const m=end+4+k*5;
      shape(ink,m,tail-2,m+2,tail-8-k*2,m+4,tail-1);
    }
    if(o.wounded){
      stroke(end+5,tail-12,end+15,tail-17,leather,2);
      stroke(end+14,tail-22,end+17,tail-13,ink,2);
    }
    const pocket=-27+bow*12;
    shape(ink,-14,pocket-3,-4,pocket-4,-2,pocket+9,-13,pocket+11);
    stroke(-12,pocket-1,-11,pocket+8,leather,6);
    stroke(-7,pocket-1,-6,pocket+6,silver);stroke(-13,pocket+4,-4,pocket+3,brass);
    // Folded hood, silver fringe, scarf and Malareth's black feather.
    const u=a+flight*2,v=b-54+bow*2;
    shape(ink,u-19,v+8,u-15,v-8,u-5,v-18,u+6,v-16,u+15,v-6,u+14,v+5,u+5,v+13);
    shape(sea,u-17,v+5,u-13,v-8,u-4,v-16,u+6,v-14,u+14,v-6,u+3,v-10,u-4,v-4,u-7,v+7);
    stroke(u-14,v-7,u-4,v-16,rim);stroke(u-3,v-16,u+6,v-14,teal,2);
    shape(shade,u-5,v-6,u+7,v-10,u+12,v-7,u+7,v-2,u+6,v-6,u+1,v+3,u,v-3,u-6,v+6);
    stroke(u-4,v-6,u+6,v-10,silver,2);stroke(u+5,v-7,u+1,v,silver);
    for(let k=0;k<3;k++){
      const tx=u-6-k*3+wind*2-dash*12;
      shape(k===1?silver:shade,u-6,v+k,tx-4,v+9+k*2+sin(t*6+k)*2,u-4,v+4);
    }
    if(!o.down&&cos(t*1.8)<.994)stroke(u+7,v+1,u+11,v,o.impostor?'#ff526d':silver,2);
    shape(leather,u-13,v+3,u+2,v+7,u+13,v+4,u+9,v+11,u-9,v+13);
    stroke(u-9,v+5,u+7,v+8,brass);
    shape(ink,u-10,v+12,u-21,v+3,u-25,v-9+wind*2,u-16,v-4,u-14,v+2);
    stroke(u-21,v-4,u-9,v+10,shade);
    stroke(u-10,v+10,u-7,v+12,sand,3);
    if(rig)o.regalia.armor(rig,u,v);
    const j=a+13+cast*14+dash*6-drawBack*12-guard*6,z=b-35-cast*12+bow*6+flight*flip*8+drawBack*8-guard*6;
    function sword(l,m,angle,length,col){
      const dx=cos(angle),dy=sin(angle),tip=l+dx*length,end=m+dy*length;
      shape(ink,l-4*dy,m+4*dx,tip+dx*5,end+dy*5,l+4*dy,m-4*dx);
      stroke(l,m,tip,end,col,3);stroke(l-dy,m+dx,tip,end,silver);
      stroke(l+dy*6,m-dx*6,l-dy*6,m+dx*6,brass,2);
      stroke(l,m,l-dx*9,m-dy*9,leather,3);
    }
    if(o.twin){
      const l=a-19-cast*7,m=b-34+sin(o.swing)*10;
      stroke(a-9,b-39,l,m,ink,7);stroke(a-8,b-40,l,m,sea,4);
      if(rig&&o.regalia.offhand)o.regalia.offhand(rig,l,m);
      else sword(l,m,3.7-o.swing,33,sand);
    }
    if(o.reading){
      const l=a-17,m=b-34;
      stroke(a-6,b-42,l,m,deep,6);
      shape(leather,l-12,m-5,l-1,m-1,l+10,m-7,l+9,m+1,l,m+7,l-11,m+2);
      stroke(l-11,m-5,l,m,silver,2);stroke(l,m,l+10,m-7,silver,2);
      stroke(l,m,l-3+sin(t*19)*6,m-9,sand);
    }
    stroke(a-7,b-40,a+1,b-32,ink,9);stroke(a+1,b-32,j,z,ink,7);
    stroke(a-7,b-41,a+1,b-33,teal,5);stroke(a+1,b-33,j,z,deep,4);
    stroke(j-5,z-3,j-3,z+3,seam,2);
    const tx=j+15+cast*8,ty=z-20+cast*13+bow*22;
    stroke(a+3,b-31,a+5,b-34,'#9f4760');stroke(a+5,b-34,a+9,b-32,'#bf774f');
    if(rig&&o.regalia.hand)return o.regalia.hand(rig,j,z);
    if(o.swing!=null)sword(j,z,o.swing,34-drawBack*24,o.twin?'#91d6ff':shade);
    else if(o.pen||o.feeling){
      shape(ink,j,z,tx-10,ty-4,tx+3,ty-6,tx,ty+4);
      stroke(j-5,z+6,tx,ty,brass,2);stroke(tx-6,ty+3,tx+1,ty-2,silver);
    }else{
      shape(ink,j-3,z,tx-4,ty-3,tx+11,ty-4,j+3,z+3);
      stroke(j,z,tx+8,ty-3,shade,3);stroke(j,z,tx+8,ty-3,silver);
      stroke(j-3,z-5,j+6,z+4,brass,2);
    }
    stroke(j-2,z,j+1,z-1,leather,4);stroke(j,z-2,j+2,z-2,sand);
  }
  function flight(p,t,[x,y,scale,angle,,roll,speed]){
    draw(p,null,x,y,{t,scale,angle,roll,flight:1,dash:speed,step:sin(t*6),cast:speed*.7,pen:true});
  }
  return {draw,flight};
})();
