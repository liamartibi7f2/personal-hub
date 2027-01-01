/* Seconds are local to a reel. Playback, sound and skip use the same game clock. */
const SilentWarStory=(()=>{
  'use strict';
  const {sin,cos,PI,max,min,round,abs}=Math;
  const clamp=x=>max(0,min(1,x)),ease=(t,a,b)=>SilentLiving.ease((t-a)/(b-a));
  const ink='#09091b',plum='#2c1830',gold='#ffbf61',paper='#ffe5ae',white='#ffffe5',ice='#71fff2',red='#ff544b',gray='#766079';
  const hero='Kẻ Lưu Trữ',matron='Bà thủ thư',M='Malareth',O='Observed',A='Tông Đô';
  const scripts=[
    [[0,'Feeling','Liên kết đã thiết lập. Phía bên kia cánh cổng, tiếng chuông báo động vẫn ngân.','depth'],
     [4,'Nghịch Nhân Thiên Quả','Bốn chương ký ức lần lượt khép lại.','paper'],
     [8,M,'Thu cánh lại. Ngươi đã là Bán Thần. Hắn không thể định vị ngươi nữa.','wind'],
     [10,O,'Một vết rạn… Sao ta chỉ thấy mảnh gương?','depth'],
     [12,hero,'Không được bẻ cong thực tại. Hắn sẽ thấy ánh sáng ấy.','metal'],
     [13.7,'Ẩn danh','Men theo khe nứt cũ.','wind'],
     [15,'Nhân giới','Tọa độ 07 · 18 · 112 · 06. Asterion, thủ đô cuối cùng.','wind'],
     [21,'Phía bắc','Pháo đài từng đón bình minh giờ chỉ còn một bức tường.','rumble'],
     [23.5,hero,'Ta đã trở về… Nhưng đây còn là thế giới ta từng biết sao?','wind'],
     [26,'Dưới chân thành','Một đạo quân hộ tống dân qua sông. Bên kia bờ, lính gác đã châm lửa đốt cầu.','stone'],
     [29,'',''],
     [32,'Thư Viện Câm Lặng','Một trang sách bị Mọt Mực gặm dở mắc vào gót giày anh.','paper'],
     [34.2,hero,'Ở đây ta chỉ ghi được tên họ. Quyền năng thì không.'],
     [37,'Feeling','Nhịp tim anh lần theo từ địa ngục đang đập dưới sáu thước đất.','depth'],
     [41,hero,'Ba tiếng. Nghỉ một nhịp. Hai tiếng. Mật hiệu mượn sách sau giờ đóng cửa.','metal'],
     [45,matron,'Cẩm nang sửa gáy sách… Anh còn nợ tôi cuốn ấy.'],
     [48,matron,'Ba năm. Anh hứa chỉ đi một đêm.','flap'],
     [51,'','Một viên sỏi bật lên. Rồi cả con phố rung chuyển.','rumble'],
     [55,'Đại lộ Thánh Chuông','Qua khe hầm, anh nhìn thấy một bàn chân giẫm nát mặt đường.','stone'],
     [60,'Những Kẻ Vô Danh','Mỗi bước chân kéo theo một hồi chuông. Cả tháp chuông mắc trên vai nó.','metal'],
     [66,hero,'Phù hiệu trên giáp chúng… Đó là quân đội của chúng ta.','groan'],
     [70,matron,'Đừng nhìn thẳng lên trời.'],
     [73,matron,'Nhìn qua mảnh gương này thôi. Đừng để nó thấy ánh sáng của anh.','shard'],
     [78,'Asterion','Bóng tối anh nhìn thấy từ trên cao bắt đầu chớp.','depth'],
     [83,'Tông Đô thứ nhất','Từ vành trên đến vành dưới, tròn một trăm mét.','rumble'],
     [88,'','Cả đoàn khổng lồ dừng lại. Một giọt nước rơi vào bát sứ.','water'],
     [91,'Đồng tử','Từ trong khe tối, hàng trăm bọc trong suốt trút xuống thành phố.','burst'],
     [96,A,'Lời cầu cứu của các ngươi đã được tiếp nhận.','depth'],
     [99,A,'Thần Observed đã ban xuống sự cứu rỗi.'],
     [102,'Sân trường','Một bọc rơi qua mái ngói. Khi nó đứng lên, đầu đã ngang cửa sổ tầng ba.','stone'],
     [108,'Feeling','Cô bé dưới hầm nấc lên. Con quái vật ngoài kia cũng nấc.','depth'],
     [113,hero,'Em tên gì?'],
     [116,'Cuốn vở','Cô bé chỉ vào góc trang đầu. Ô ghi họ tên trống trơn.','paper'],
     [120,'Sân trường','Móng tay to bằng lưỡi cày nắn nót từng nét. Chữ i có một bông hoa năm cánh.','stone'],
     [125,hero,'Mai… Chính tay ta đã dạy em vẽ bông hoa ấy.'],
     [128,M,'Đừng vội giết con mắt. Hãy xem nó lấy gì để sinh ra bọn chúng.','paper'],
     [132,hero,'Bà đưa mọi người ra cầu. Em ấy còn một cuốn sách chưa trả.','wind']],
    [[0,hero,'Ta trả lại cho em cái tên đầu tiên trên tấm thẻ này.','paper'],
     [4,'Sân trường','Đứa trẻ khổng lồ quỳ xuống. Hàng nghìn đốm sáng thoát khỏi những sợi chỉ.','shard'],
     [8,'Mai','Cháu tên là Mai.'],
     [12,'Thánh Chuông','Một hồi chuông trên vai gã khổng lồ. Mười một thành phố khác lần lượt đáp lời.','metal'],
     [17,'Tiếng chuông thứ mười ba','Tiếng cuối cùng vọng ra từ bên trong con mắt.','depth'],
     [21,M,'Lần này, đến lượt ngươi mở cửa cho ta.','wind']],
    [[0,'Cầu sơ tán','Phía bên kia sông, người chỉ huy giơ tay ra lệnh bắn.','rumble'],
     [4,'Mai','Chú ơi! Đọc đi! Những người đi cùng cháu đều còn tên.','paper'],
     [9,'Hai bờ chiến tuyến','Một tấm thẻ mượn sách lướt qua làn tên. Mũi giáo đầu tiên hạ xuống.','metal'],
     [14,hero,'Giữ cây cầu. Ta sẽ đi tìm những người còn lại.','wind']],
    [[0,'Đỉnh tháp chuông','Mặt đất khuất sau từng lớp mây. Chỉ còn sợi dây xuyên thủng bầu trời.','wind'],
     [5,A,'Ta nghe thấy từng lời cầu nguyện của các ngươi.','depth'],
     [10,A,'Ta đã ban cho các ngươi những cơ thể không còn biết đến cái chết.'],
     [15,A,'Vì sao các ngươi vẫn gọi đó là sự trừng phạt?','groan'],
     [20,hero,'Ta chỉ cần những chiêu cũ. Mở cửa đi. Ta đến để đưa họ về.','metal']],
    [[0,'Asterion','Tông Đô khép mắt. Lần đầu sau ba năm, nắng chạm tới mặt đường.','wind'],
     [5,'Những Kẻ Vô Danh','Từng người khổng lồ quỳ xuống. Những cái tên theo dòng sáng trở về.','shard'],
     [10,'Mai','Thầy ơi! Nhìn kìa, cả hai bên đang giúp nhau qua cầu!'],
     [15,hero,'Malareth? Ta đã tận mắt chứng kiến ngươi chết.','metal'],
     [19,M,'Ngươi đã giết thân xác mà hắn dùng để giam giữ ta.'],
     [24,M,'Vì sao một vị thần toàn năng lại cần mười hai tinh tú? Vì sao hắn cần địa ngục?','paper'],
     [30,M,'Và vì sao hắn phải khiến nhân loại liên tục cầu nguyện?'],
     [35,M,'Thứ ngươi vừa đánh bại là Tông Đô đầu tiên. Và cũng là kẻ yếu nhất.','depth'],
     [38,M,'Hắn đã ra lệnh xóa cả thành phố, chỉ vì không thể tìm ra ngươi.'],
     [41,'Bên ngoài nhân giới','Một bàn tay nhấc cả thế giới khỏi chiếc kệ.','stone'],
     [47,O,'Sắc Lệnh đã vỡ. Trên khắp nhân giới, vẫn không một dấu chân.','charge'],
     [51,O,'Ai đã trả tên cho chúng?'],
     [54,'Chiếc bình kế bên','Bên trong đó, một Kẻ Lưu Trữ khác vẫn đang ngủ.','depth'],
     [60,'Tiếng chuông thứ mười ba','Chương V hoàn thành · 01 / 12 Tông Đô.','metal']]
  ];
  // Author in seconds. The shared reduced-motion player seeks to cue[0] in milliseconds.
  for(const reel of scripts)for(const cue of reel)cue[0]=round(cue[0]*1000);
  const length=i=>[135000,25000,18000,24000,65000][i];
  function cue(id,ms){
    const all=scripts[id];let n=0;
    while(n+1<all.length&&ms>=all[n+1][0])n++;
    return all[n];
  }
  function paint(p,c,id,ms,lite,cache){
    const {line,poly,box,oval,ring,gem,star,glow,book,text,fade}=p;
    const t=ms/1000,F=(a,b)=>ease(t,a,b);
    const mc=(x,y,extra={})=>SilentArchivist.draw(p,c,x,y,{t,...extra});
    const boss=(i,x,y,extra={})=>SilentWarBoss.draw(p,c,i,x,y,{t,phase:1,hit:0,cast:0,attack:0,unfold:1,lite,b:{},film:true,...extra});
    function city(i,day=false,shift=0){
      const key=i+(day?10:0);
      if(!cache.has(key)){
        const g=p.layer(576,324);
        p.on(g,()=>SilentGiants.city(p,g,i,day));g.opaque=true;cache.set(key,g);
      }
      c.blit(cache.get(key),round(shift),0);
      if(!day)SilentWarEffects.air(p,t,i,lite);
    }
    function space(){
      if(!cache.has('stars')){
        const g=p.layer(576,324);g.opaque=true;
        p.on(g,()=>{box(0,0,576,324,ink);glow(288,160,181,'#62307e',.47)});
        cache.set('stars',g);
      }
      c.blit(cache.get('stars'),0,0);
      for(let j=0;j<(lite?56:150);j++){
        const x=j*371%572,y=(j*79+t*4)%324;
        if(j%9===0)star(x,y,1,white);else box(x,y,1,1,j%3?gray:gold);
      }
    }
    function giant(x,y,h,k,time=t,col){
      if(h!==20)return SilentGiants.giant(p,c,x,y,h,k,time,col);
      // A far silhouette only moves a couple of pixels across a stride.
      const pose=Math.floor(time*1.6*12/(2*PI))%12,key=100+12*k+pose;
      if(!cache.has(key)){
        const sprite=p.layer(24,28);
        p.on(sprite,()=>SilentGiants.giant(p,sprite,12,25,h,k,pose*2*PI/(12*1.6),col));
        cache.set(key,sprite);
      }
      c.blit(cache.get(key),x-12,y-25);
    }
    function survivor(x,y,old=false,scale=1){
      p.on(c,()=>{
        c.translate(round(x),round(y));c.scale(scale,scale);
        const hair=old?'#c6bac1':'#382338',coat=old?'#665473':'#99364d';
        oval(0,-1,19,4,ink);
        box(-10,-13,7,13,ink);box(3,-13,7,13,ink);
        poly(ink,-9,-31,9,-31,17,-5,-17,-5);poly(coat,-8,-30,7,-30,12,-7,-13,-7);
        oval(0,-41,14,16,ink);oval(1,-41,12,14,hair);oval(-2,-39,10,10,'#efb290');
        poly(hair,-13,-41,-7,-54,8,-52,12,-33,2,-46,0,-40,-3,-46);
        box(-9,-39,2,3,ink);box(-2,-39,2,3,ink);
        if(old){
          oval(10,-49,6,6,hair);ring(-9,-38,4,4,ink);ring(-1,-38,4,4,ink);
          line(-12,-27,-21,-2,gold,2);
        }else{
          box(9,-30,10,21,wine());gem(10,-45,3,ice);book(-4,-21,13);
        }
        line(-8,-28,9,-27,paper,3);box(-10,-21,4,5,paper);
      });
    }
    function ledger(x,y,w){
      for(const d of [-1,1]){
        const u=x+d*w;
        poly(ink,x,y-55,u,y-73,u+8*d,y+62,x,y+81);
        poly(wine(),x,y-48,u,y-67,u+4*d,y+57,x,y+77);
        for(let j=0;j<4;j++){
          const v=y-j*3;
          poly(j%2?paper:'#b98d64',x,v-48,u-5*d,v-61,u-4*d,v+50,x,v+69);
        }
        for(let j=0;j<10;j++){
          const v=y-44+j*9;
          line(x+12*d,v,x+(w-15-j%3*8)*d,v-11,'#a7796277');
        }
        line(x+d*4,y-54,x+4*d,y+52,'#956246');
      }
      gem(x,y+64,5,gold);
    }
    function bakePanorama(g){
      g.sky(324,[[0,'#260f30'],[.34,'#e06348'],[.47,'#ffd38b'],[.69,'#884353'],[1,'#231832']]);
      oval(451,115,31,31,white);
      for(let j=0;j<3;j++)for(let k=0;k<25;k++){
        const x=k*29-64,y=130+j*19;
        poly(['#aa4d59','#763249','#502337'][j],x-30,y,x+11,y-14-abs(sin(k*7+j))*19,x+47,y);
        box(x,y,47,33,['#aa4d59','#763249','#502337'][j]);
      }
      for(let k=0;k<88;k++){
        const u=k*151%594-10,v=153+k*29%173,w=round(3+(v-153)/16);
        const h=round(w*(sin(k*2)*.85+1.8));
        box(u,v-h,w,h,plum);poly(ink,u-2,v-h,u+w*.5,v-h-w,u+w+2,v-h);
        if(k%3){box(u+2,v-h+3,2,3,gold);box(u+1,v-2,3,1,red)}
        if(k%7===0)glow(u,v,23,red,.6);
      }
    }
    function panorama(){
      if(!cache.has('horizon')){
        const g=p.layer(576,324);g.opaque=true;
        p.on(g,()=>bakePanorama(g));cache.set('horizon',g);
      }
      c.blit(cache.get('horizon'),0,0);
      for(let k=0;k<88;k++){
        if(k%7===0){
          const u=k*151%594-10,v=153+k*29%173;
          for(let j=0;j<11;j++){
            const x=u+sin(t+j)*6+j*2,y=v-8*j;
            if(j<3)poly(j%2?red:gold,x-5,y,x+2,y-18,x+4,y);
            else oval(x,y,j*1.4,j,'#28183198');
          }
        }
      }
      for(let j=0;j<6;j++)for(let k=0;k<12;k++){
        const x=k*67-58+round((t-15)*(2+j)),y=89+j*35;
        if((j+k)%4===0)oval(x,y,62,8+j,'#ffbb8c3c');
      }
    }
    function handprint(x,y,f){
      const pts=[[0,0],[4,-41],[16,-11],[29,-41],[31,0],[40,-14],[46,-23],[56,-22],[59,-9],[54,-3],[44,0],[40,-9],[56,-20],[59,0],[70,-3],[74,-24],[72,-3],[83,-1]];
      for(let j=1;j<pts.length&&j<=f*24;j++){
        const [u,v]=pts[j-1],[a,b]=pts[j];
        line(x+u,y+v,x+a,y+b,gold,3);
      }
      if(f>.79)for(let j=0;j<5;j++)oval(x+75+sin(j*1.257)*6,y-35+cos(j*1.257)*6,3,4,white);
    }
    function bridge(day=false){
      city(2,day);
      for(let j=0;j<5;j++){
        const x=j*137;
        box(x,203,139,97,plum);oval(x+65,298,51,68,ink);
        ring(x+65,298,53,70,gray);
      }
      box(0,196,576,8,ink);line(0,195,575,195,gold);
      SilentGiants.people(p,27+t*5%110,196,t,13);
      SilentGiants.people(p,478-t*3%60,196,t,9,!day);
      if(!day)for(let j=0;j<8;j++){
        const x=560-(t*77+j*59)%510,y=201-83*sin(x/565*PI);
        line(x,y,x+19,y+3,red);star(x,y,2,gold);
      }
    }
    function rain(s){
      for(let j=0;j<(lite?13:42);j++){
        const x=6+(j*73)%564,y=(s*98+j*39)%313;
        line(x,y-33,x,y,'#ff894b83');
        oval(x,y,6,11,wine());ring(x,y,6,11,paper);line(x,y-4,x+2,y+6,ink,3);
        box(x-3,y-6,2,4,white);
      }
    }
    function skyline(age){
      city(5);
      const shut=1-ease(age,86,88)+ease(age,90,91.5);
      boss(5,316,257,{open:shut});
      for(let j=0;j<34;j++){
        const x=j*18,h=251+j*47%31;
        box(x,h,19,65,plum);poly(ink,x-2,h,x+6,h-11,x+21,h);box(x+4,h+3,3,5,gold);
      }
      box(0,273,576,38,ink);line(0,272,575,272,gold);
      box(80,248,76,24,'#e0905a');glow(118,258,24,gold,.4);
      const time=age>=88&&age<91?88:age;
      for(let k=0;k<9;k++)giant(45+k*58+round(6*sin(time)),273,20,k%5,time);
      giant(117,273,20,0,time);
      if(age>90)rain(age-90);
    }
    function wine(){return '#93334e'}
    box(0,0,576,324,ink);
    if(id===0){
      if(t<15){
        space();
        SilentFlight.passage(p,t,lite);
      }else if(t<26){
        panorama();
        oval(378,-55,347,151,'#100e23da');
        if(t>=21){
          for(let j=0;j<10;j++)giant(43+49*j,248,26,j%5);
          for(let j=0;j<23;j++){const u=j*93%570,v=(t*37+j*59)%233;line(u,v,u-16,v-28,red);star(u,v,2,gold)}
        }
        SilentFlight.arrival(p,t,lite);
      }else if(t<32)bridge();
      else if(t<45){
        city(0);box(210,66,166,191,ink);box(219,74,150,181,plum);
        for(let j=0;j<12;j++){
          const u=224+j*12;
          box(u,103+j*23%41,9,147,ink);line(u,110,u,127+j*4,gray);
        }
        for(const d of [-1,1]){
          const u=290+d*94;
          box(u-9,79,18,162,plum);box(u-6,81,4,156,gray);
          for(let j=0;j<5;j++)box(u-12,87+j*38,23,6,ink);
          line(u,81,290,37,gold,2);
        }
        box(173,61,231,23,ink);text('THƯ VIỆN CÂM LẶNG',288,78,paper,15);
        mc(143+F(32,37)*50,264,{pen:true,feeling:t>37});
        book(217,250,11);
        if(t>37)for(let j=0;j<3;j++){
          const r=round(7+(j*19+t*21)%52);ring(271,267,r,r*.26,ice);
        }
      }else if(t<51){
        space();box(0,256,576,68,plum);glow(298,164,145,gold,.29);
        mc(209-13*sin(PI*F(48,48.42)),259,{scale:2,hurt:1-F(48,48.7)});
        survivor(333,260,true,2.12);
        if(t>47.6){
          const f=sin(PI*F(47.6,48.42));
          line(320,196,308-66*f,179-2*f,gray,11);oval(308-66*f,179,9,8,paper);
        }
      }else if(t<66){
        city(1);
        const step=F(53,55),rise=F(56,64);
        const floor=256+round(187*rise);
        giant(375,floor-57*(1-step),444,0,t*.32);
        for(let j=0;j<24;j++){
          const r=sin(PI*F(53+j*.054,56+j*.06));
          box(j*25,floor-8-round(r*(j%7*6)),6,5,gray);
        }
        if(t<58)SilentGiants.people(p,89,258,t,8,true);
        if(t>60)SilentGiants.bell(p,431,271-rise*63,41);
      }else if(t<73){
        city(1);for(let j=0;j<5;j++)giant(70+j*117-F(66,73)*30,261,163+j%2*41,j,t+j);
        box(0,0,576,58,ink);box(0,269,576,55,ink);
        for(let j=0;j<6;j++)line(10+121*j,50,29+121*j,273,ink,9);
      }else if(t<78){
        space();survivor(113,272,true,2.52);
        poly(gray,201,220,242,63,475,30,424,217,311,286);
        poly(ink,206,218,248,67,468,37,418,212,309,278);
        oval(334,148,84,49,paper);oval(334,148,43,47,gold);oval(326,148,12,45,ink);
        line(241,82,350,177,white);line(350,177,389,78,white);star(326,111,8,white);
      }else if(t<102){
        skyline(t);
        if(t>=83&&t<88){
          line(76,41,76,241,gold);line(70,41,83,41,white);line(70,241,83,241,white);
          text('100 m',46,143,white,15);
          line(103,252,103,272,white);text('10 m',141,265,white,11);
        }
        if(t>=88&&t<91){const r=round(33*F(88.6,90));ring(256,282,r,r*.27,ice)}
      }else if(t<113){
        city(0);
        const f=F(102,106);
        oval(405,225,round(62*(1-f))+1,round(45*(1-f))+1,red);
        c.save();c.bottom=268;boss(0,410,264+round(189*(1-f)));c.restore();
        if(t>108){
          survivor(104,264,false,1.42);
          const r=round(8+(t*36)%32);
          for(const [x,y] of [[100,231],[411,148]]){ring(x,y,r,r,ice);star(x,y,4,ice)}
          line(105,231,411,148,'#71fff288');
        }
      }else if(t<120){
        space();survivor(129,269,false,2.83);ledger(370,174,117);
        box(303,126,67,20,paper);line(309,143,359,143,plum);
        for(let j=0;j<6;j++)line(315,157+j*6,358,157+j*6,gray);
      }else if(t<128){
        city(0);boss(0,415,304,{cast:1});
        box(80,162,254,80,'#140e21e6');handprint(169,226,F(120,125));
      }else if(t<132){
        space();ledger(288,164,116);text('XIII',288,130,plum,16);
        for(let j=0;j<19;j++)star(197+11*j,166+sin(j*2)*14,1,red);
      }else{
        space();mc(288,226,{pen:true,kneel:1-F(132,135)});text('V    /    TIẾNG CHUÔNG THỨ MƯỜI BA',288,68,paper,20);
      }
    }else if(id===1){
      if(t<12){
        city(0);mc(132,265,{pen:true});
        if(t<8)fade(1-F(4,8),()=>boss(0,420,265+round(F(3,7)*44)));
        handprint(221,163,F(0,3));
        for(let j=0;j<65;j++){
          const f=F(3+j%4,9+j%3);
          star(416+(sin(j*24)*119-31)*f,227-((113+j*27%96)*f),1+j%3,ice);
        }
        if(t>7)fade(F(7,9),()=>survivor(381,264,false,1.5));
      }else if(t<17){
        city(1);boss(1,318,268,{cast:1});
        for(let j=0;j<12;j++)ring(320,134,round((t*64+j*25)%300),45+j*7,gold);
      }else skyline(84);
    }else if(id===2){
      bridge(t>10);survivor(136,265,false,1.5);const f=F(14,18);
      if(f)line(258+108*f,221-f*133,440,0,ink,2);
      mc(247+108*f,265-f*133,{dash:f,step:f});
      if(t>4){const f=F(4,10);book(156+291*f,192-sin(f*PI)*103,25)}
    }else if(id===3){
      city(5);boss(5,347,258,{phase:t>10?2:1,unfold:F(10,14),open:.06+.94*F(1,6)});
      const f=F(18,24);
      line(131,219-f*66,193,0,gold,2);mc(118,262-f*66,{step:sin(t*7)*f});
      if(t>17)text('TÔNG ĐÔ    /    100 m',306,290,gold,16);
    }else if(t<15){
      if(t>10)bridge(true);
      else{
        city(0,true);
        if(t<5)fade(1-F(1,5),()=>boss(5,308,263,{open:1-F(0,4)}));
        for(let j=0;j<7;j++)giant(36+86*j,254,round((72+j%2*41)*(1-.42*F(5,9))),j%5);
        for(let j=0;j<65;j++)star(j*73%570,265-(j*5+t*32)%231,1+j%2,white);
      }
    }else if(t<24){
      city(0,true);mc(143,268,{pen:true});SilentInfernalBoss.draw(p,c,5,426,262,{t,phase:2,cast:0,attack:0,hit:0,death:0,entry:1,unfold:1,lite,b:{keys:0}});
      book(288,194+q(t),25);ring(288,194+q(t),45,45,gold);
    }else if(t<41){
      space();ledger(288,158,127);
      for(let j=0;j<12;j++){
        const a=j*PI/6,u=288+cos(a)*179,h=154+sin(a)*94,col=j===0?gray:red;
        oval(u,h,18,10,ink);ring(u,h,18,10,col);oval(u,h,4,9,col);
        if(!j)line(u-17,h+14,u+17,h-14,white,2);
      }
      text('01   /   12',288,171,ink,20);
    }else if(t<60){
      space();
      for(let k=0;k<3;k++)for(let j=0;j<10;j++){
        const x=j*64-6,h=k*93+55;
        ring(x,h,21,27,gray);oval(x,h,15,14,'#423873');box(x-15,h-34,30,9,gray);
        box(x-30,h+28,64,7,plum);
      }
      if(t<54){
        const v=251-F(41,46)*78+F(51,54)*78;
        poly(plum,156,0,427,0,350,92,172,117);
        for(const d of [-1,1]){line(288+d*88,23,288+d*36,v-64,paper,16);line(288+d*36,v-64,288+d*19,v-33,gold,10)}
        oval(288,v,62,55,ink);ring(288,v,62,55,ice);oval(288,v,40,40,'#257b90');
        for(let j=0;j<4;j++)oval(281+sin(j*4)*19,v+cos(j*3)*22,13,11,'#669666');
        if(t>47){oval(288,54,61,21,gold);oval(288,54,7,20,ink);star(276,47,4,white)}
      }else{
        oval(288,172,109,116,ink);ring(288,172,109,116,ice);ring(288,172,103,111,gray);
        box(236,45,104,20,plum);mc(288,212+q(t),{down:true,left:true,scale:1.54});
        for(let j=0;j<19;j++)box(224+j*47%122,258-(t*14+j*27)%172,2,2,ice);
      }
    }else{
      space();text('TIẾNG CHUÔNG THỨ MƯỜI BA',288,121,white,21);
      line(168,148,408,148,gold);gem(288,148,6,gold);
      text('01   /   12     TÔNG ĐÔ',288,190,gold,15);
      text('CÒN TIẾP',288,239,gray,12);
    }
    box(0,0,576,19,ink);box(0,304,576,20,ink);
    box(0,302,round(576*ms/length(id)),2,gold);
    function q(t){return sin(t*2)*4}
  }
  return {paint,cue,length};
})();