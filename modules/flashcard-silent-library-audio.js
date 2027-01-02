/* One mixer per mounted battle. The encoded bank is local and loaded with the app. */
const SilentAudio=(()=>{
  'use strict';
  const tracks=[4,4.5,5,6,5,5.5,5.5,7,5,6,6,8,4,4,4,4,4,4,5,5,5,5,5,5,8];
  const storage='hub_fc_sl_mix_v1';
  const controls={master:['Tổng âm lượng',70],music:['Nhạc nền',60],magic:['Kỹ năng',75],
    boss:['Tiếng boss',65],air:['Môi trường',20],ui:['Giao diện',30]};
  const toggles={mute:'Tắt toàn bộ âm thanh',bass:'Giảm âm trầm',quiet:'Học yên tĩnh'};
  function mount(root,signal){
    const panel=root.querySelector('[data-el=mixer]'),button=root.querySelector('[data-do=sound]');
    const prefs={},buses={},playing=new Set(),buffers=new Map(),loads=new Map();
    let ctx,filter,disposed=false,paused=false,startAt=0,epoch=0,round=-1,noise;
    let movement=0,theme=null,duck;
    let saved={};
    try{saved=JSON.parse(localStorage.getItem(storage))||{}}catch{}
    for(const [key,[,value]] of Object.entries(controls)){
      const v=saved[key];prefs[key]=Number.isFinite(v)?Math.max(0,Math.min(100,v)):value;
    }
    for(const key in toggles)prefs[key]=saved[key]===true;
    panel.innerHTML='<div class="fc-sl-line"><b>Âm thanh</b><button data-do="mixClose" aria-label="Đóng âm thanh">×</button></div>'+
      Object.entries(controls).map(([key,[name]])=>'<label>'+name+'<input type="range" data-mix="'+key+'" aria-label="'+name+'" min="0" max="100" value="'+prefs[key]+'"><output>'+prefs[key]+'%</output></label>').join('')+
      Object.entries(toggles).map(([key,name])=>'<label><input type="checkbox" data-mix="'+key+'" '+(prefs[key]?'checked':'')+'>'+name+'</label>').join('')+
      '<small>Học yên tĩnh chỉ giữ hiệu ứng ở âm lượng thấp.</small>';
    panel.addEventListener('input',ev=>{
      const el=ev.target,key=el.dataset.mix;
      if(!key)return;
      prefs[key]=el.type==='range'?+el.value:el.checked;
      if(el.type==='range')el.nextElementSibling.textContent=el.value+'%';
      try{localStorage.setItem(storage,JSON.stringify(prefs))}catch{}
      mix();
    },{signal});
    function mix(){
      button.classList.toggle('is-muted',prefs.mute||prefs.master===0);
      button.title=prefs.mute||!prefs.master?'Âm thanh đang tắt':'Âm thanh';
      if(!ctx)return;
      for(const key in controls){
        const atten=prefs.quiet?(['music','air'].includes(key)?0:key==='master'?.32:1):1;
        const value=prefs.mute?0:(prefs[key]/100)**2*atten;
        buses[key].gain.setTargetAtTime(value,ctx.currentTime,.012);
      }
      filter.gain.setTargetAtTime(prefs.bass?-12:0,ctx.currentTime,.015);
    }
    mix();
    function init(){
      if(disposed||ctx)return;
      try{
        ctx=new AudioContext({latencyHint:'interactive'});
        const limiter=ctx.createDynamicsCompressor();
        limiter.threshold.value=-8;limiter.ratio.value=12;limiter.attack.value=.003;limiter.release.value=.13;
        filter=ctx.createBiquadFilter();filter.type='lowshelf';filter.frequency.value=175;
        filter.connect(limiter).connect(ctx.destination);
        for(const key in controls){
          const bus=buses[key]=ctx.createGain();bus.gain.value=0;
          bus.connect(key==='master'?filter:buses.master);
        }
        duck=ctx.createGain();
        duck.connect(buses.music);
        noise=ctx.createBuffer(1,ctx.sampleRate*2,ctx.sampleRate);
        const data=noise.getChannelData(0);
        for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1;
        mix();
      }catch{ctx?.close().catch(()=>{});ctx=null}
    }
    function load(key){
      const encoded=SilentAudioBank[key]||((typeof SilentHellAudio!=='undefined')&&SilentHellAudio[key])||(typeof SilentWarAudio!=='undefined'&&SilentWarAudio[key])||
        (typeof SilentFinalAudio!=='undefined'&&SilentFinalAudio[key])||
        (typeof SilentThroneScore!=='undefined'&&SilentThroneScore[key]);
      if(!ctx||disposed||!encoded)return Promise.resolve();
      if(!loads.has(key)){
        const raw=atob(encoded),bytes=new Uint8Array(raw.length);
        for(let i=0;i<raw.length;i++)bytes[i]=raw.charCodeAt(i);
        loads.set(key,ctx.decodeAudioData(bytes.buffer).then(buf=>{
          if(!disposed)buffers.set(key,buf);
        }).catch(()=>{}));
      }
      return loads.get(key);
    }
    function unlock(){
      init();
      if(ctx&&!paused&&ctx.state==='suspended')ctx.resume().catch(()=>{});
    }
    function prepare(level){
      clear();round=level;init();
      if(level===24){
        load('ending');load('vi_wake');load('vi_gust');load('vi_fracture');
        for(let i=1;i<=5;i++)load('vi'+i);
      }
      load('intro'+level);for(const key of SilentAudioEvents.assets)load(key);
    }
    function stop(test){
      for(const v of playing)if(test(v)){
        try{v.source.stop();v.source.disconnect()}catch{}
        playing.delete(v);
      }
    }
    function clear(){
      epoch++;stop(()=>true);movement=0;theme=null;
      if(duck&&ctx){
        duck.gain.cancelScheduledValues(ctx.currentTime);
        duck.gain.setValueAtTime(1,ctx.currentTime);
      }
    }
    // Gameplay owns phase time. Crossfade when the new form is actually
    // revealed, including skips, checkpoint starts and reduced motion.
    function score(phase=1){
      if(!ctx||!duck||round!==24||disposed||phase===movement||!phase)return;
      movement=phase;
      const key='vi'+phase,token=epoch;
      load(key).then(()=>{
        if(disposed||token!==epoch||movement!==phase||!buffers.has(key))return;
        const now=ctx.currentTime,src=ctx.createBufferSource(),trim=ctx.createGain();
        src.buffer=buffers.get(key);src.loop=true;
        src.connect(trim).connect(duck);
        const fade=theme ? .94 : .42;
        if(theme){
          const old=theme.trim.gain,value=old.value;
          old.cancelScheduledValues(now);old.setValueAtTime(value,now);
          old.linearRampToValueAtTime(0,now+fade);
          theme.source.stop(now+fade+.01);
        }
        trim.gain.setValueAtTime(0,now);
        trim.gain.linearRampToValueAtTime(1.18,now+fade);
        const voice={source:src,trim,tag:'score',bus:'music'};
        playing.add(voice);theme=voice;
        src.onended=()=>{playing.delete(voice);src.disconnect();trim.disconnect()};
        src.start(now);
      });
    }
    function accent(e){
      if(!ctx||!duck)return;
      const g=duck.gain,now=ctx.currentTime;
      const level=g.value;
      g.cancelScheduledValues(now);g.setValueAtTime(level,now);
      if(e.ultimate){
        // Let the final word arrive in near silence, then leave the cut to steel.
        g.linearRampToValueAtTime(.88,now+.45);
        g.linearRampToValueAtTime(1.08,now+6.1);
        g.linearRampToValueAtTime(.78,now+10);
        g.linearRampToValueAtTime(1.04,now+14.8);
        g.linearRampToValueAtTime(.43,now+16.1);
        g.linearRampToValueAtTime(0,now+20.17);
        return;
      }
      const hit=now+e.contact;
      g.linearRampToValueAtTime(1,hit-.095);
      g.linearRampToValueAtTime((e.reflect||!e.ok) ? .49 : .71,hit);
      g.linearRampToValueAtTime(1,hit+.38);
      if(e.cataclysm&&e.sceneMs){
        g.linearRampToValueAtTime(1.05,now+4.5);
        g.linearRampToValueAtTime(.22,now+6.31);
        g.linearRampToValueAtTime(1,now+7.74);
      }
      if(e.transition&&e.sceneMs){
        const cut=now+e.sceneMs*.00045;
        g.setValueAtTime(1,cut-.45);
        g.linearRampToValueAtTime(.42,cut-.04);
        g.linearRampToValueAtTime(1,cut+.63);
      }
    }
    function emit(bus,key,delay=0,volume=1,rate=1,pan=0,duration=0,tag='event',offset=0,frequency=0){
      const buf=key==='noise'?noise:buffers.get(key);
      if(!ctx||!buf||disposed||paused)return;
      const src=ctx.createBufferSource(),gain=ctx.createGain(),stereo=ctx.createStereoPanner();
      const time=ctx.currentTime+Math.max(0,delay),loop=tag==='air';
      const length=duration||Math.max(.02,(buf.duration-offset)/rate);
      src.buffer=buf;src.playbackRate.value=rate;src.loop=loop;
      stereo.pan.value=pan;
      if(frequency){
        const tone=ctx.createBiquadFilter();tone.type='lowpass';tone.frequency.value=frequency;
        src.connect(tone).connect(gain);
      }else src.connect(gain);
      gain.connect(stereo).connect(buses[bus]);
      gain.gain.setValueAtTime(0,time);
      gain.gain.linearRampToValueAtTime(volume,time+(loop?.38:Math.min(.012,length*.15)));
      if(!loop){
        gain.gain.setValueAtTime(volume,time+length*(tag==='intro'?.82:.65));
        gain.gain.linearRampToValueAtTime(0,time+length);
      }
      const v={source:src,tag,bus};playing.add(v);
      src.onended=()=>{playing.delete(v);src.disconnect();gain.disconnect();stereo.disconnect()};
      if(loop)src.start(time,offset);else {src.start(time,offset);src.stop(time+length)}
    }
    function cues(items,tag,late=0){
      for(const [bus,key,at,vol,rate=1,pan=0,len=0,hz=0] of items){
        const shift=key==='noise'?Math.random()*.55:0;
        if(at<late-.12)continue;
        emit(bus,key,at-late,vol,rate,pan,len,tag,shift,hz);
      }
    }
    function intro(ms){
      clear();unlock();if(!ctx)return;
      const token=epoch,key='intro'+round;
      startAt=ctx.currentTime;
      load(key).then(()=>{
        if(disposed||token!==epoch||paused)return;
        const late=ctx.currentTime-startAt;
        if(late<ms/1000-.05)emit('music',key,0,1.25,1,0,ms/1000-late,'intro',late);
      });
      cues(SilentAudioEvents.entrance(round,ms/1000),'intro');
    }
    function combat(phase){
      clear();unlock();if(!ctx)return;
      if(round===24)score(phase);
      const token=epoch,key=round>=8&&round<12?'depth':'wind';
      load(key).then(()=>{
        if(!disposed&&epoch===token)emit('air',key,0,.85,round<4?.74:round===11?.8:1,0,0,'air');
      });
    }
    function answer(e,kill,lost){
      stop(v=>v.tag==='event');
      if(round===24)accent(e);
      cues(SilentAudioEvents.action(round,e,kill,lost),'event');
    }
    function execution(loss){
      clear();unlock();
      if(ctx)cues(SilentDivineExecution.sound(loss),'event');
    }
    function ui(){
      unlock();stop(v=>v.tag==='ui');
      emit('ui','paper',0,.9,1.4,-.1,.28,'ui');
    }
    function pause(){paused=true;ctx?.suspend().catch(()=>{})}
    function resume(){paused=false;unlock()}
    function destroy(){
      disposed=true;clear();buffers.clear();loads.clear();ctx?.close().catch(()=>{});ctx=null;
    }
    function scene(key){
      unlock();
      if(key==='ending')return emit('music',key,0,1,1,0,33,'intro');
      emit('boss',key,0,.76,.8,0,1.85)}
    return {prepare,intro,combat,score,answer,execution,scene,pause,resume,clear,ui,destroy,unlock,tracks,
      cut:()=>{
        stop(v=>v.tag==='event');
        if(round===24&&duck&&ctx){
          duck.gain.cancelScheduledValues(ctx.currentTime);
          duck.gain.setTargetAtTime(1,ctx.currentTime,.04);
        }
      }};
  }
  return {mount};
})();
