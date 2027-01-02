/* Tear the actual hooded sprite into strips. Never draw a revealed face. */
const SilentLastBreath=(()=>{
  'use strict';
  const {sin,cos,PI,min,max}=Math;
  const ink='#09091c',gold='#ffd081',paper='#fff0bd',rose='#ff4761',jade='#81ffda';
  function quill(p,x,y,a,k=1){
    SilentDivineWeapons.quill({shape:p.poly,stroke:p.line},x,y,a,k);
  }
  function hero(ctx,d,t,x,y,pose,shatter,lite){
    const {p,c}=ctx,k=SilentPalace.sat(shatter);
    const o={rank:d.rank,t,scale:1.29,lite,quiet:true,wounded:true,pen:true,...pose};
    if(k<=0){SilentFinalHero.draw(p,c,x,y,o);return}
    if(k>=1)return;
    const layer=ctx.fracture??(ctx.fracture=p.layer(356,224));
    layer.data.fill(0);
    p.on(layer,()=>SilentFinalHero.draw(p,layer,178,207,{...o,scatter:k,empty:true,pen:false}));
    const step=lite?9:4;
    p.fade(1-k*k,()=>{
      for(let j=0;j<224;j+=step){
        const r=k*k*(.12+(j*43%109)/109);
        c.blit(layer,x-178+sin(j*6)*r*142,y-207-r*124,1,j,min(j+step,224));
      }
    });
    debris(p,x,y-53,k,d.phase,lite);
  }
  function debris(p,x,y,q,phase,lite){
    if(q<=0||q>=1)return;
    const hue=[gold,gold,'#99dfff',rose,'#dc8eff',paper][phase];
    for(let j=0;j<(lite?23:72);j++){
      const a=j*2.4,r=(25+j*41%128)*q,m=x+r*cos(a),n=y+r*sin(a)*.56-q*q*89;
      const u=(1-q)*sin(13*q+j)*6,v=(1-q)*cos(11*q+j)*9;
      p.poly(j%3?hue:paper,m-u,n-v,m+v,n-u,m+u,n+v,m-v*.48,n+u*.65);
      if(j%4===0)p.line(m,n,m+v,n-u,ink);
    }
  }
  function wave(p,x,q,color=gold){
    if(q<0||q>=1)return;
    for(let j=0;j<3;j++){
      const r=q*(225-j*36);
      p.ring(x,291+j*3,r,3+r*.085,j===1?paper:color);
      for(const d of [-1,1]){
        const u=x+d*r;
        p.poly('#c2ebff9f',u-14,291,u+d*18,293-56*sin(PI*q),u+10,291);
      }
    }
  }
  // Echoes are tiny so the real count can appear even after a long campaign.
  function echoes(p,n,t,lite){
    const count=min(n,lite?18:50);
    for(let i=0;i<count;i++){
      const j=i%25,x=320+(j%2?1:-1)*(69+Math.floor(j/2)*19),y=203+Math.floor(i/25)*38+sin(i*2.4+t)*5;
      p.poly('#1c133a',x-8,y+11,x-5,y-7,x,y-13,x+5,y-8,x+9,y+11);
      p.line(x-5,y-6,x,y-12,'#b6a4ef');p.line(x,y-12,x+5,y-7,gold);
      p.line(x-4,y-1,x+3,y-3,'#e8e1ff');p.dot(x+4,y+2,jade);
    }
  }
  return {hero,debris,quill,wave,echoes};
})();