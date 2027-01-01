/* Draw once per prompt, never per frame. The three schools alternate within a bag. */
const SilentObservedArsenal=(()=>{
  'use strict';
  const {sin,cos,PI,max,min}=Math;
  const royal=['Đế Kiếm Thiên Phạt','Thần Thương Diệt Tinh','Vạn Kiếm Quyền Năng','Thiên Thuẫn','Thần Quyền','Thiên Tỏa','Thần Tốc','Trọng Lực Tuyệt Đối'];
  const stolen=['Huyết Tự','Thần Ngôn','Đế Kiếm','Diệt Tinh Thương','Tuyệt Đối Phản Chiếu','Phân Thiên','Huyết Hải','Vạn Tinh Táng Diệt','Song Kiếm Nhật Thực'];
  const red='#fb3257',ice='#80dfff',gold='#ffc766',ink='#181028',white='#fffae0';
  function title(i=0){return royal[i]||stolen[i-8]||SilentDivineLaw.names.flat()[i-17]}
  function deck(){
    let bag=[],last=-1,art;
    function shuffle(start,n){
      const q=Array.from({length:n},(_,i)=>start+i);
      for(let i=n-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[q[i],q[j]]=[q[j],q[i]]}
      return q;
    }
    return turn=>{
      if(last===turn)return art;
      if(!bag.length){
        const a=shuffle(0,8),b=shuffle(8,9),c=shuffle(17,18);
        while(b.length){bag.push(c.pop(),b.pop(),c.pop());if(a.length)bag.push(a.pop())}
      }
      last=turn;return art=bag.pop();
    };
  }
  function draw(p,s,id,x,y,z){
    const {t,lite,impact}=s,{line,ring,poly}=p;
    const col=id>=8&&id<17?ice:id%2?gold:red;
    const {sword,eye,dial}=SilentObserved;
    const {arc,vortex}=SilentClashEffects;
    const u=x+(1-z)*146,v=y-100*(1-z);
    const slash=(a,r)=>arc(p,x,y,r,a+z*2,2.36,col);
    const lance=(a,l)=>{
      const m=x+cos(a)*l,n=y+sin(a)*l;
      line(m,n,u,v,ink,9);line(m,n,u,v,col,4);line(m,n,u,v,white);
      poly(col,u-11,v+5,u+14,v-22,u+26,v-9);
    };
    switch(id){
      case 0:case 10:case 18:case 31:
        slash(id*.4,93);if(id===10||id===31)slash(-2,119);
        if(id===0)for(const d of [-1,1])line(x,288,x+d*266*z,286-d*16*z,red,4);
        if(id===18)sword(p,u,v-81,1.57,97,gold,7);
        break;
      case 1:case 11:
        lance(-.6,251);
        for(let i=0;i<4;i++)ring(u+34*i,v-21*i,9+i*3,22+i*3,col);
        if(id===11)p.star(u,v,21,white);break;
      case 2:case 20:case 32:
        for(let i=-3;i<=3;i++){
          const a=-1.55+i*(id===32?.21:.46)+(id===20?t:0),r=200-123*z;
          sword(p,x+r*cos(a),y+r*sin(a),a+PI,71,col,5);
        }break;
      case 3:case 12:case 23:
        for(let j=0;j<3;j++)for(let i=0;i<6;i++){
          const a=i*PI/3+t*.34,r=79+j*10;
          line(u+cos(a)*r*.55,y+sin(a)*r,u+cos(a+PI/3)*r*.55,y+sin(a+PI/3)*r,col,j===0?4:1);
        }
        if(id===3)eye(p,u,y,28,t);
        else SilentFinalHero.shade(p,null,u+32,y+45,{t,scale:1.14,left:true,impostor:true,swing:-.5});
        break;
      case 4:case 29:
        SilentObservedAnatomy.hand(p,u,v,37,-1,t,id===4?1:z,true);
        ring(u,v,62,62,col);break;
      case 5:case 24:
        for(let j=0;j<4;j++)SilentFallen.chain(p,j%2?640:0,j<2?35:294,u,v,18,t,col,(1-z)*41);
        if(id===24)dial(p,u,v,41,t,red);break;
      case 6:case 21:case 34:
        for(let i=1;i<5;i++){
          const m=u+37*i,n=v+sin(t*6+i)*41;
          if(id===21)SilentFinalHero.shade(p,null,m,n,{t,scale:.85,impostor:true,swing:3});
          else sword(p,m,n,3.32,76,id===34?ice:red);
          line(m,n,m+72,n,col);
        }break;
      case 7:case 17:case 30:
        vortex(p,u,v,49+z*12,t,lite);
        if(id!==30)for(let j=1;j<6;j++)ring(x,291-j*39*(1-z*.7),67+j*9,11,col);break;
      case 8:case 9:case 26:
        dial(p,u,v,68,t,col);
        for(let j=0;j<8;j++){
          const a=t+j*PI/4,m=u+52*cos(a),n=v+52*sin(a);
          line(m-6,n+8,m,n-10,id===8?red:ink,3);line(m-3,n,m+7,n-3,col,2);
        }
        eye(p,u,v,21,t,id===8?red:gold);break;
      case 13:case 19:case 28:case 33:
        for(let j=-1;j<=1;j++){
          const m=x+j*(id===13?221:109);
          if(id===28||id===19)eye(p,m,58,18,t);
          line(m,66,u,v,ink,9);line(m,66,u,v,col,5);line(m,66,u,v,white,2);
        }break;
      case 14:case 25:
        for(let j=0;j<11;j++){
          const m=x+(j-5)*39,n=287-z*(65+sin(t*6+j)*28);
          poly('#971934b8',m-23,290,m+15,n,m+23,290);line(m-23,290,m+15,n,red,2);
        }
        if(id===25)line(x-176,v+33,x+176,v-33,gold,4);break;
      case 15:case 27:
        for(let j=0;j<7;j++){
          const m=x+(j-3)*57+116*(1-z),n=v-57+j%2*39;
          line(m,n,m+78,n-144,col,5);p.oval(m,n,14,14,ink);ring(m,n,16,16,col);
          if(id===15)p.star(m,n,8,white);
        }break;
      case 16:
        p.oval(u,v,52,52,ink);ring(u,v,54,54,gold);
        for(let d of [-1,1])sword(p,u+d*69,v-65,d>0?2.35:.79,145,d>0?ice:gold,6);
        break;
      case 22:
        dial(p,u,v,91,-t,ice);line(u,v,u+cos(-t*9)*85,v+sin(-t*9)*85,red,4);break;
    }
  }
  return {deck,title,draw};
})();