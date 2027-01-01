/* Seekable chapter reels. Timestamps in ms double as static story panels. */
const SilentHellStory=(()=>{
  'use strict';
  const {sin,cos,PI,round,min,max,abs}=Math;
  const clamp=x=>min(1,max(0,x)),ease=(t,a,b)=>SilentLiving.ease((t-a)/(b-a));
  const voidInk='#09081a',ink='#151027',gold='#ffbd57',bone='#f0cea5',white='#fffce0',red='#ff4354',ice='#70fff3',violet='#ac75ff';
  const O='Kẻ Quan Sát',M='Malareth',A='Người Lưu Trữ';
  const films=[
    [[0,'Thánh Đường Khởi Nguyên','Trang sách cuối cùng khép lại. Bên kia cánh cổng, một vì sao vừa tắt.','paper'],
     [5000,'Nghĩa địa tinh tú','Trong những mảnh trời vỡ, người pháp sư nhận ra mười hai chòm sao từng đối đầu với mình.','depth'],
     [9400,'Vĩnh Hằng Thánh Thư','Trên trang giấy trắng, một từ duy nhất hiện ra.','paper'],
     [12300,O,'Mười hai tinh tú. Mười hai trụ cột của trật tự.','rumble'],
     [16100,O,'Tất cả đã lụi tàn dưới tay một pháp sư phàm trần.'],
     [19900,O,'Ngươi đã lấy đi quá nhiều. Đã đến lúc trả lại.','metal'],
     [22600,A,'Phán Quyết Thiên Giới!','charge'],
     [25900,O,'Sức mạnh được ban cho ngươi… cũng có thể bị thu hồi.','shard'],
     [29300,O,'Sắc Lệnh Cân Bằng. Tước quyền cai quản ngôn từ.','stone'],
     [32700,'Phong ấn','Thanh kiếm vụn vỡ. Sáu cánh bị rút khỏi linh hồn, từng đôi một.','wings'],
     [36300,'Phong ấn','Thánh thư đóng lại. Chỉ còn Đạn Mực và Cổ Ngữ Kích.','metal'],
     [39000,O,'Hãy sống giữa những thứ mà chính ngươi từng phán xét.','groan'],
     [41800,'Đọa Giới','Một chiếc lông vũ vàng rời khỏi bàn tay giữa vực sâu.','wind'],
     [45600,'Đồng Tro Tàn','Có thứ gì đó đã đánh hơi thấy linh hồn của ngươi.','stone']],
    [[0,'Sau trận chiến','Trong lửa xanh, chiếc bóng đứng dậy. Người pháp sư vẫn ngồi yên.','wind'],
     [3200,'Chiếc bóng','Ngươi vẫn muốn lấy lại sức mạnh ngày trước sao?'],
     [6400,'Chiếc bóng','Ta có thể cho ngươi nhiều hơn thế. Nhiều hơn cả những gì hắn đã lấy đi.','groan'],
     [10600,O,'Ta vẫn nhìn thấy ngươi.','depth']],
    [[0,'Ngai vàng địa ngục','Lối vào đại điện được lát bằng những thanh kiếm gãy.','stone'],
     [3400,M,'Lại thêm một Người Lưu Trữ. Hắn vẫn chưa chán trò chơi này sao?','groan'],
     [7500,M,'Ta cũng từng mang dấu ấn ấy. Ngươi nghĩ mình là người đầu tiên tìm đường trở về ư?','wings']],
    [[0,M,'Ngươi đã chinh phục địa ngục mà vẫn giữ được chính mình.','wind'],
     [3700,M,'Sức mạnh của ngươi chưa bao giờ biến mất. Hắn sợ điều ngươi sẽ trở thành.','paper'],
     [7900,M,'Mười hai tinh tú là mười hai ổ khóa. Từ giờ, hãy tự chọn cánh cửa của mình.','shard'],
     [12000,'Quyền năng · Nghịch Thiên','Chiếc chìa khóa trắng xoay ngược. Sắc lệnh của Kẻ Quan Sát bắt đầu đọc chính nó.','metal'],
     [16100,A,'Kẻ Lưu Trữ Đặc Biệt. Xin trả lại tên cho những linh hồn đã bị xóa.','charge'],
     [20200,'Nghịch Nhân Thiên Quả','Hai dòng sức mạnh khép thành một quỹ đạo. Lời nguyền không còn tìm thấy chủ nhân.','burst'],
     [24400,'Thoát xác','Lớp vỏ Corrupted tách khỏi cơ thể. Chiếc bóng cúi đầu lần cuối.','shard'],
     [28200,'Bán Thần','Trong đôi mắt mới, cả thiên giới lẫn địa ngục đều chỉ là một trang sách.','wings'],
     [32400,'Quyền năng tối thượng · Feeling','Giữa vô số vì sao, một nhịp tim quen thuộc vọng về.','depth'],
     [36800,A,'Ta nhớ rồi. Đó là nhịp tim đầu tiên ta từng ghi lại ở nhân giới.','charge'],
     [37500,A,'Mở đường cho ta, Nghịch Thiên!','wings'],
     [40600,'Tọa độ đã khóa','Cổng nhân giới đã mở. Từ phía bên kia, tiếng chuông báo động vọng xuống.','metal']]
  ];
  const length=id=>[49000,13500,11900,44600][id];
  function cue(id,ms){
    const list=films[id];
    let i=0;while(i+1<list.length&&ms>=list[i+1][0])i++;
    return list[i];
  }
  function bars(p,id,ms){
    p.box(0,0,448,14,'#070612');p.box(0,237,448,15,'#070612');
    p.box(0,236,round(448*ms/length(id)),1,gold);
  }
  function paint(p,c,id,ms,lite){
    const {box,oval,line,ring,star,glow,gem,poly,text,book,fade}=p;
    const t=ms/1000,chain=(x,y,u,v,n,col)=>SilentFallen.chain(p,x,y,u,v,n,t,col,4);
    const hero=(x,y,opts={})=>SilentFallen.draw(p,c,x,y,{t,lite,float:true,...opts});
    const circle=(x,y,r,a,col)=>SilentSkills.circle(p,x,y,r,a,col);
    const closing=id===3;
    if(closing&&t>=37.5){
      SilentFlight.departure(p,c,t,lite);bars(p,id,ms);return;
    }
    const ash=id===1||id===2||id===0&&t>41.8||closing&&t<16;
    box(0,0,448,252,voidInk);
    for(let j=0;j<9;j++)box(0,36+j*23,448,23,ash?'#d9422211':'#9045d511');
    glow(224,154,157,ash?red:violet,.29);
    for(let j=0;j<(lite?42:125);j++){
      const f=(t*(ash?11:2)+j*41)%216,u=8+(j*277%430)+sin(t+j)*3;
      const y=233-f;
      if(j%12===0)star(u,y,1,ash?gold:white);else box(u,y,1,ash?3:1,j%3?'#cc94ee':white);
    }
    function floor(){
      for(let i=0;i<36;i++){
        const x=i*14-12,y=203+sin(i*5)*5;
        poly(ink,x,y,x+12,y+2,x+22,237,x,237);line(x,y,x+13,y+2,'#a34c50');
      }
    }
    function eye(x,y,k){
      const h=max(1,round(15*k));
      poly(voidInk,x-44,y,x-20,y-h,x+12,y-h-3,x+44,y,x+14,y+h,x-11,y+h);
      line(x-44,y,x-10,y-h,gold,2);line(x-10,y-h,x+18,y-h,white);
      line(x+18,y-h,x+44,y,gold);line(x-44,y,x-10,y+h,gold);line(x-10,y+h,x+44,y,gold);
      oval(x,y,round(h*.92),h,gold);oval(x,y,round(h*.63),h,'#ee6929');
      oval(x,y,3,h,ink);star(x-6,y-4,3,white);
    }
    function observer(k){
      const y=round(80+(1-k)*42+sin(t*1.5)*2);
      for(let i=0;i<9;i++)ring(224,y,round(60+i*9),round(43+i*3),i%3?'#db995b61':gold);
      for(const d of [-1,1]){
        for(let j=0;j<6;j++){
          const a=-.4+j*.254+sin(t+j)*.025,u=224+d*(55+139*k*cos(a)),v=y+94*sin(a);
          poly('#080815',224+d*28,y+31,u,v-10,u-d*12,v+16,224+d*45,y+59);
          poly('#493851',224+d*34,y+29,u-d*5,v-7,u-d*17,v+10,224+d*43,y+51);
          line(224+d*52,y+31,u,v-10,gold);line(u,v-10,u-d*12,v+16,bone,2);
          for(let l=2;l<7;l++){
            const x=224+(u-224)*l/7,h=y+32+(v-y-32)*l/7;
            if(l===5){oval(x,h,7,4,ink);gem(x,h,3,gold)}
            else line(x,h-2,x+3*d,h+1,white);
          }
        }
        poly(ink,224,y+6,224+d*79,y+40,224+d*154,242,224,238);
        poly('#302447',224,y+7,224+d*64,y+44,224+d*102,220,224+d*32,161);
        line(224+d*54,y+38,224+d*86,187,gold,3);
        for(let j=0;j<24;j++)dotStar(224+d*(26+j*3),132+j*4+sin(j*4)*11,j);
        const x=224+d*120,v=145+sin(t*2+d)*4;
        poly(bone,x-14,v,x+10,v-4,x+19,v+4,x+6,v+19,x-8,v+18);
        for(let l=-2;l<=2;l++){
          const high=v-13+abs(l)*4-(l===-1&&t>22?17:0);
          line(x+l*6,v+2,x+l*9,high,white,4);line(x+l*9,high,x+l*9-4,high-6,gold,2);
        }
        if(d>0)chain(x,v,310,216,15,gold);
        else{
          const tilt=sin(t*.8)*9;
          line(x,83,x,142,gold,3);line(x-40,92-tilt,x+40,92+tilt,gold,2);
          for(const side of [-1,1]){
            const q=x+side*38,r=91+side*tilt;
            line(q,r,q-11,r+26,gold);line(q,r,q+11,r+26,gold);
            oval(q,r+26,13,3,gold);oval(q,r+18,7,7,side<0?ice:red);
          }
        }
      }
      poly(ink,164,y-36,224,y-60,284,y-36,266,y+30,224,y+66,182,y+30);
      for(const d of [-1,1]){
        poly(d<0?white:'#c69277',224,y-54,224+d*53,y-35,224+d*35,y+25,224,y+59);
        poly(bone,224,y+55,224+d*33,y+10,224+d*11,y+20);
        line(224+d*43,y-32,224+d*16,y-14,gold,3);
        line(224+d*20,y+16,224,y+51,ink);
      }
      for(let i=-3;i<=3;i++)gem(224+i*16,y-42+abs(i)*4,6,ice);
      eye(224,y+1,k);glow(224,y,43,gold,.36);
    }
    function dotStar(x,y,i){if(i%4===0)star(x,y,1,white);else box(x,y,1,1,ice)}
    function gate(x,y,r,col){
      oval(x,y,r,r,voidInk);circle(x,y,r,t*.43,col);
      ring(x,y,r+5,r+5,white);
      for(let j=0;j<12;j++){
        const a=j*PI/6-t*.22;
        gem(x+cos(a)*r,y+sin(a)*r,4,j%2?white:col);
      }
    }
    if(id===0){
      if(t<5){
        floor();gate(295,117,round(46+35*ease(t,0,4)),gold);
        for(let j=0;j<7;j++)book(63+j*55,80+sin(t+j)*37,7);
        hero(98+182*ease(t,0,5),194-41*ease(t,1,5),{divine:true});
        fade(ease(t,4.45,5),()=>box(0,0,448,252,white));
      }else if(t<12.3){
        for(let j=0;j<12;j++){
          const a=j*PI/6,u=224+cos(a)*164,v=112+sin(a)*78;
          const r=8+j%4*4;
          oval(u,v,r,r,'#543762');oval(u+3,v+2,r-2,r-2,ink);
          line(u-r,v-4,u,v+3,red);line(u,v+3,u+r,v-5,red);
          for(let k=0;k<4;k++)dotStar(u+cos(k+t*.2)*r*1.6,v+sin(k+t*.2)*r*1.6,k);
        }
        hero(224,186,{divine:true});book(224,91,24);
        if(t>9.4){box(90,60,268,38,ink);text('O B S E R V E D',224,85,gold,22)}
      }else if(t<41.8){
        const k=ease(t,12.3,16),drain=ease(t,29.3,39);
        observer(k);
        const pairs=t<32.7?3:t<33.9?2:t<35.1?1:0;
        hero(224,226,{divine:t<36.3,pairs,rot:t>39?19:0,hurt:drain});
        if(t>22.6&&t<29.3){
          const progress=ease(t,22.6,25.5);
          const shatter=ease(t,25.9,28.1);
          if(t<25.9)for(let i=-3;i<=3;i++){
            const x=224+i*(52-48*progress);
            SilentSkills.sword(p,x,130-37*progress,0,-42,4,gold);
          }
          if(t>=25.9){
            for(let i=0;i<48;i++)star(224+sin(i*7)*shatter*113,105+shatter*(40+sin(i)*62),1,white);
            text('0 SÁT THƯƠNG',224,141,red,20);
          }
        }
        if(t>29.3){
          circle(224,178,53,-t,red);
          const reach=ease(t,29.3,31);
          for(const d of [-1,1])for(let j=0;j<2;j++){
            const x=224+d*161;
            chain(x,115+j*103,x-d*147*reach,115+j*103+reach*(62-j*77),24,white);
          }
          if(t<39){
            text('SẮC LỆNH CÂN BẰNG',224,42,gold,13);
            for(let j=0;j<6;j++){
              const f=ease(t,32.6+(j%3)*1.2,34.5+(j%3)*1.2);
              if(!f||f===1)continue;
              const d=j>2?1:-1;
              for(let k=0;k<8;k++){
                const u=224+d*(34+f*(80+k*9)),v=184-f*(80+k*8);
                line(u,v,u+d*6,v-8,gold,3);line(u,v,u+d*4,v-7,white);
                star(u,v+8,1,ice);
              }
            }
            const tiers=['V','IV','III','II','I','0'];
            text('Thức tỉnh  '+tiers[min(5,Math.floor(drain*6))],224,154,white,11);
            for(let i=0;i<5;i++)box(176+20*i,158,17,3,i<5-Math.floor(drain*6)?gold:ink);
          }else{glow(224,193,57,red,.85);text('C O R R U P T E D',224,151,red,16)}
        }
      }else if(t<45.6){
        const f=ease(t,41.8,45.6);
        for(let j=0;j<24;j++){
          const u=16+j*18,v=239-(t*162+j*31)%232;
          line(u,v,u,v-32,j%3?'#ba27486a':gold);
        }
        for(let j=0;j<6;j++)ring(224,round(221-(j*43+t*143)%244),150-j*13,17,j%2?red:violet);
        hero(224,92+134*f,{});poly(gold,245,124,268,83,266,112,259,106,261,116);
      }else{
        floor();hero(115,197,{down:true});if(t>46.7)eye(331,127,ease(t,46.7,48));
        text('IV   ·   ĐỌA GIỚI',224,47,gold,17);
      }
    }else if(id===1){
      floor();glow(208,172,58,ice,.68);
      for(let i=0;i<7;i++)poly(ice,192+i*5,199,191+i*6,164+sin(t*7+i)*17,201+i*5,199);
      if(t<10.6)fade(ease(t,1,5),()=>SilentPossession.shadow(p,311,91,t,false,.4*ease(t,5,10),lite));
      hero(127,198,{down:true,form:3});
      if(t<10.6)fade(.85,()=>hero(311,220-ease(t,0,5)*39,{form:5,rot:100,control:-1}));
      else {eye(224,80,1);text('OBSERVED',224,127,gold,17)}
    }else if(id===2){
      floor();for(let i=0;i<7;i++)SilentSkills.sword(p,19+i*30,192+i%3*6,-9,48,5,bone);
      fade(ease(t,1,6),()=>SilentMalareth.swords(p,310,121,92,t,1-ease(t,3,7)));
      SilentInfernalBoss.draw(p,c,5,310,211,{t,phase:1,cast:0,hit:0,attack:0,death:0,unfold:ease(t,6,10),lite,b:{keys:0}});
      hero(79,205,{form:5});
    }else if(closing){
      const up=ease(t,25,32),ascend=ease(t,36,43);
      const x=round(126+98*ease(t,10,17)),y=round(206-up*41-ascend*48);
      if(t<16){
        floor();fade(1-ease(t,8,12),()=>hero(322,193,{down:true,form:2}));
        for(let i=0;i<36;i++){
          const f=ease(t,7+i%4,13);
          star(322+cos(i*4)*f*50,180-f*(93+i%7*11),1,gold);
        }
        const u=300-77*ease(t,8,14);
        ring(u,116,8,8,white);line(u,123,u,146,white,3);box(u,141,8,3,gold);
      }
      if(t>=12&&t<32.4)SilentRebirth.passage(p,t,lite);
      if(t>=12){
        // Two currents from the archive spiral in opposite directions.
        const bloom=ease(t,12,20),lift=ease(t,22,30),rush=ease(t,36,43);
        for(let j=0;j<(lite?34:120);j++){
          const d=j%2?1:-1,a=t*d*.42+j*2.4;
          const r=28+(j*97+t*(32+91*rush))%196;
          const u=224+cos(a)*r*bloom,v=124+sin(a)*r*.5+d*(u-224)*.28;
          const col=d<0?ice:gold;
          line(u,v,u+cos(a)*(2+rush*24),v+sin(a)*(1+rush*15),j%3?'#cf9cff69':col);
          if(j%7===0)star(u,v,j%2?2:1,col);
        }
        if(t<32.4){
          for(const d of [-1,1]){
            const col=d<0?ice:gold;
            const u=224+d*(160-101*lift);
            const v=125+sin(t*1.7)*6;
            circle(u,v,round(26*bloom),d*t,col);
            if(d===1)book(u,v,17);
            else SilentSkills.sword(p,u-13,v+18,26,-36,3,col);
            for(let j=0;j<16;j++){
              const f=(j/16+t*.62)%1;
              const q=u+(224-u)*f;
              box(q,v+sin(f*PI*2)*14,3,2,col);
            }
          }
        }
      }
      if(t>=12&&t<32.4){
        const k=ease(t,12,20),shell=ease(t,24.4,28.2);
        for(let j=0;j<3;j++)ring(224,128,round(69+j*12),round(67+j*11),j%2?gold:ice);
        for(const d of [-1,1]){
          const col=d<0?ice:gold;
          for(let j=0;j<(lite?24:58);j++){
            const a=t*2.7*d-j*.065,r=round((39+j*1.46)*k);
            const u=224+cos(a)*r,v=128+sin(a*2)*r*.58;
            if(j%9===0)gem(u,v,4,col);else box(u,v,3,2,col);
          }
        }
        if(t>16)for(let i=0;i<12;i++){
          const a=i*PI/6+t*.45,r=74-48*ease(t,18,23)+shell*56;
          book(224+cos(a)*r*1.35,126+sin(a)*r*.88,7);
        }
        if(t>=20.2&&t<28.2){
          const w=round(7+60*sin(PI*ease(t,20,28)));
          glow(224,134,105,white,.7);box(224-w,19,w*2,213,'#fff5bb42');
          text('NGHỊCH NHÂN THIÊN QUẢ',224,40,white,15);
        }
        if(shell>0)for(const d of [-1,1])fade(1-shell,()=>hero(224+d*103*shell,197+22*shell,{form:5,down:true,rot:80}));
      }
      if(t>=32.4){
        const f=ease(t,32.4,37);
        gate(224,98,round(39+44*f),ice);
        SilentFlight.departure(p,c,t,lite);
        for(let j=0;j<9;j++){
          const u=224+cos(j*5+t*.14)*(175-130*f),v=107+sin(j*3+t*.2)*62;
          line(u,v,224,98,'#83e4e99e');star(u,v,2,gold);
        }
        if(t>=36.8){
          box(99,202,250,25,voidInk);
          text('FEELING   ·   NHÂN GIỚI   /   07 · 18 · 112 · 06',224,219,white,11);
        }
      }
      // The new mantle opens beyond the former six wings and folds for flight.
      if(t>25){
        const f=ease(t,25,29.8)*(1-.85*ease(t,32,36));
        for(const d of [-1,1])for(let j=0;j<15;j++){
          const col=j%2?gold:ice;
          const u=x+d*(49+f*(131-j*5)),v=y-51+f*(-78+j*9+sin(t*3-j*.23)*7);
          const a=x+d*(24+f*48),h=y-65+f*(j-7)*4;
          poly('#55385e',x,y-40,a,h-9,u,v,a,h+8);
          poly(j%2?'#efb16b':'#3da9b3',x,y-40,a,h-6,u,v,a,h+1);
          line(a,h-4,u,v,white);line(u,v,u-d*12,v+8,col);
          if(j%3===0){gem(a,h,4,col);star(u,v,3,white)}
        }
        for(let j=0;j<24;j++){
          const a=j*PI/12+t*.28;
          const u=x+cos(a)*77*f,v=y-46+sin(a)*73*f;
          line(u,v,u+cos(a)*15*f,v+sin(a)*15*f,j%2?gold:ice,2);
        }
      }
      hero(x,y,t<25?{form:6,rot:100}:{divine:true,spread:up});
      if(t>37.22)fade(ease(t,37.22,37.5),()=>box(0,0,448,252,voidInk));
      if(t>=28.2&&t<32.4)text('B Á N   T H Ầ N',224,209,gold,17);

    }
    bars(p,id,ms);
  }
  return {length,cue,paint};
})();
