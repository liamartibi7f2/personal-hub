/* Sun: heavy double bevel. Moon: recurved single edge. */
const SilentDivineWeapons=(()=>{
  'use strict';
  const {sin,cos}=Math,ink='#0a0b21',gold='#ffd78a',white='#fffbea',jade='#80ffe4';
  function sword(r,x,y,a,len,moon){
    const {shape,stroke}=r,u=cos(a),v=sin(a),pt=(s,w=0)=>[x+s*u-w*v,y+s*v+w*u];
    const rim=moon?'#b9ebff':gold,deep=moon?'#6945bc':'#bd672c';
    stroke(...pt(-10),...pt(10),ink,5);stroke(...pt(-10),...pt(9),deep,2);
    if(moon){
      shape(ink,...pt(3,-4),...pt(len*.58,-7),...pt(len+8,3),...pt(len*.55,1),...pt(4,5));
      shape(deep,...pt(4,-2),...pt(len*.61,-5),...pt(len+5,2),...pt(len*.52,-1),...pt(4,3));
      stroke(...pt(5,-3),...pt(len*.6,-5),rim,2);stroke(...pt(len*.6,-5),...pt(len+6,2),white);
    }else{
      shape(ink,...pt(5,-6),...pt(len-5,-4),...pt(len+7),...pt(len-5,4),...pt(5,6));
      shape(deep,...pt(6,-4),...pt(len-5,-3),...pt(len+5),...pt(len-6,3),...pt(6,4));
      shape(rim,...pt(6,-4),...pt(len-5,-3),...pt(len+5),...pt(6));
      stroke(...pt(6),...pt(len+5),white);
    }
    for(const d of [-1,1]){
      stroke(...pt(4),...pt(9,9*d),ink,4);
      stroke(...pt(4),...pt(9,9*d),rim,2);
    }
    stroke(...pt(4),...pt(7),ink,5);stroke(...pt(5),...pt(6),moon?jade:white,2);
  }
  function quill(r,x,y,a,size=1){
    const {shape,stroke}=r,u=cos(a)*size,v=sin(a)*size,pt=(s,w=0)=>[x+s*u-w*v,y+s*v+w*u];
    shape(ink,...pt(-8),...pt(12,-5),...pt(31,-1),...pt(19,5),...pt(10,4));
    shape('#387b87',...pt(6),...pt(13,-4),...pt(28),...pt(11,3));
    stroke(...pt(-7),...pt(26),gold,2);
    for(let j=0;j<4;j++)stroke(...pt(8+j*4),...pt(14+j*4,-3),j%2?jade:white);
    stroke(...pt(-8),...pt(-4),white);
  }
  function hand(r,o,x,y){
    const {stroke,t,a,b}=r;
    stroke(a+1,b-32,x,y,ink,7);stroke(a+1,b-33,x,y,o.rank===2?'#abc8bb':'#473976',4);
    stroke(x-6,y-2,x-4,y+4,gold,2);
    if(o.swing!=null)sword(r,x,y,o.swing,35-(o.drawBack||0)*19,false);
    else if(!o.empty)quill(r,x,y,-.88+.21*sin(t*3)+(o.spin||0));
    stroke(x-2,y,x+1,y-1,ink,5);stroke(x-2,y-1,x+1,y-2,gold,2);
  }
  return {sword,quill,hand};
})();