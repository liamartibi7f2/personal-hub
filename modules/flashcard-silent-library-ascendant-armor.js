/* Embroidery and articulated plates use the traveller's own local joints. */
const SilentAscendantArmor=(()=>{
  'use strict';
  const {sin,cos,PI}=Math;
  const ink='#080a19',gold='#ffd78a',brass='#a86a3b',white='#eaf4ff',jade='#72ffdf';
  const sets=[null,['#112236','#24525d','#4f9086','#a3e3c7'],['#10374a','#217375','#a5dcd5','#fff8da'],['#171430','#473475','#9671ec','#ded7ff']];
  function train(r,o){
    const {shape,stroke,t,a,b,dash,wind}=r,{rank,wounded,hurt=0}=o;
    const [dark,mid,light,rim]=sets[rank];
    const n=rank===3?6:rank===2?4:2;
    for(let j=0;j<n;j++){
      const w=sin(t*4-j*.76),x=a-8-j*1.9,y=b-39+j*2;
      const m=x-14-j-dash*15,v=y+13+w*4-dash*11;
      const u=m-11-j*2-dash*13+wind*4+(wounded?12:0),z=Math.min(-4,v+16-j*2+w*6-dash*15);
      shape(ink,x,y-4,m,v-5,u-5,z,u+2,z-7,u+1,z+4,m,v+5,x+6,y+10);
      shape(j%2?dark:mid,x,y,m,v-4,u-4,z,u+4,z-5,m,v+3);
      stroke(m,v-4,u-3,z,j%2?light:rim);stroke(m,v+3,u+3,z-3,j%2?brass:gold);
    }
    if(hurt)stroke(a-10,b-41,a-24,b-27,white,2);
  }
  function dress(r,u,v,o){
    const {shape,stroke,a,b,t,cast,dash}=r,{rank,wounded,step=0,kneel=0,flight=0}=o;
    const [dark,mid,light,rim]=sets[rank],last=rank===3,accent=last?'#c6b9ff':jade;
    const belt=-27+kneel*12;
    for(const d of [-1,1]){
      const x=d*(10+step*7+dash*5)-4*flight,y=-2-(d>0?flight*7:kneel*3+dash*7);
      const m=d*8+kneel*9+flight*9,n=-15+kneel*6;
      shape(dark,m-4,n,m+4,n-1,x+4,y-3,x-3,y-1);
      stroke(m-3,n,x-2,y-4,rank>1?light:brass,2);stroke(m+3,n,x+3,y-4,rim);
      shape(mid,m-5,n-3,m,n-6,m+5,n-1,m,n+4);
      stroke(m-4,n-3,m,n-5,gold);stroke(x,y-4,x+7,y-2,rank>1?gold:light);
    }
    // A dark backing separates the skirt from the feathers at small sizes.
    shape(ink,a-13,b-45,a+11,b-45,12,belt+5,-4,belt+12,-24,belt+11);
    for(let j=0;j<3;j++){
      const x=a-14+j*8,y=b-41,u=-18+j*10,z=belt+12-j*2;
      shape(j===1?dark:mid,x,y,x+7,y-3,u+8,z-7,u,z,u-4,z-4);
      stroke(x,y,u-3,z-4,rank===2?rim:light,2);stroke(u-3,z-4,u,z,gold);
    }
    stroke(-15,belt,10,belt-3,ink,5);stroke(-14,belt-1,9,belt-4,brass,2);
    for(let j=0;j<3;j++){
      const x=-15+j*5,y=belt+j%2;
      stroke(x,y,x-1,y+7,ink,5);stroke(x,y,x-1,y+6,j===1?brass:mid,3);
      stroke(x-2,y+2,x+1,y+2,gold);
    }
    stroke(6,belt,10,belt+4,gold);stroke(10,belt+4,12,belt,brass);
    shape(ink,10,belt+2,14,belt+2,16,belt+8,9,belt+8);stroke(11,belt+5,12,belt+6,accent);
    // The cavity beneath the hood remains fully opaque even on a hit.
    shape(ink,u-21,v+7,u-16,v-9,u-5,v-20,u+7,v-17,u+16,v-7,u+15,v+7,u+3,v+13,u-12,v+10);
    shape(dark,u-19,v+6,u-13,v-9,u-4,v-18,u+6,v-16,u+14,v-7,u+1,v-3,u-7,v+11);
    shape(mid,u-19,v+4,u-13,v-8,u-5,v-17,u+6,v-15,u+12,v-9,u,v-10,u-6,v-5);
    shape(rank===2?rim:light,u-14,v-7,u-5,v-18,u+5,v-16,u-4,v-14);
    stroke(u-17,v-5,u-5,v-18,rank===1?light:gold);stroke(u-5,v-18,u+7,v-16,rim);
    stroke(u-10,v-4,u-3,v-11,light);stroke(u-3,v-11,u+4,v-11,rim);
    stroke(u+1,v-3,u+13,v-8,gold);stroke(u-5,v+4,u+1,v-3,brass);
    if(rank>1){
      stroke(u-18,v+2,u-12,v-9,rim,2);stroke(u-12,v-9,u-5,v-17,gold);
      stroke(u-14,v+1,u-7,v-5,light);
      stroke(u-10,v-4,u-8,v,rank===2?gold:rim);
    }
    if(last)for(let j=0;j<7;j++){
      const x=u-12+(j*7)%17,y=v-6-(j*5)%8;
      stroke(x,y,x+1,y,j%2?white:accent);
    }
    shape(rank===1?'#842d35':mid,u-15,v+2,u+3,v+9,u+15,v+5,u+9,v+12,u-11,v+14);
    stroke(u-10,v+6,u+3,v+10,rank===1?gold:rim,2);stroke(u+3,v+10,u+13,v+7,gold);
    // Near shoulder, clasp and miniature book at the breast.
    for(let j=2;j>=0;j--){
      const x=u-12-j*2,y=v+11+j*4;
      shape(ink,x-10,y+6,x-4,y-6,x+7,y-3,x+6,y+5,x-4,y+10);
      shape(rank===2?rim:last&&j===0?light:mid,x-8,y+5,x-4,y-4,x+6,y-2,x-3,y+7);
      stroke(x-8,y+5,x-4,y-4,gold);stroke(x-4,y-4,x+5,y-2,rim);
    }
    stroke(u-16,v+12,u-13,v+16,ink,3);stroke(u-15,v+12,u-14,v+14,gold);
    if(rank>1){
      stroke(u-21,v+18,u-15,v+12,white,2);
      stroke(u-18,v+19,u-11,v+22,gold);
      stroke(u-11,v+22,u-8,v+15,rim);
    }
    if(rank>1){
      const x=a+5,y=b-38;
      for(const d of [-1,1]){
        shape(ink,x,y-3,x+d*8,y-6,x+d*7,y+2,x,y+5);
        stroke(x,y,x+d*6,y-3,wounded?brass:rim,2);stroke(x,y+3,x+d*6,y,gold);
      }
      stroke(x,y-2,x,y+3,wounded?brass:accent,2);
    }
    if(last){
      for(let i=0;i<24;i++){
        if(i%6===0)continue;
        const h=t*.59+i*PI/12,z=v-26+sin(t*3)*1.7;
        stroke(u+21*cos(h),z+4*sin(h),u+21*cos(h+.25),z+4*sin(h+.25),i%3?gold:light);
        if(i%6===1)stroke(u+21*cos(h),z+4*sin(h)-2,u+21*cos(h),z+4*sin(h)+2,white);
      }
    }
  }
  return {train,dress};
})();