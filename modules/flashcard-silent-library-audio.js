/* One mixer per mounted battle. The encoded bank is local and loaded with the app. */
const SilentAudio=(()=>{
  'use strict';
  const tracks=[4,4.5,5,6,5,5.5,5.5,7,5,6,6,8,4,4,4,4,4,4,5,5,5,5,5,5];
  const storage='hub_fc_sl_mix_v1';
  const controls={master:['Tổng âm lượng',70],music:['Nhạc mở màn',60],magic:['Kỹ năng',75],
    boss:['Tiếng boss',65],air:['Môi trường',20],ui:['Giao diện',30]};
  const toggles={mute:'Tắt toàn bộ âm thanh',bass:'Giảm âm trầm',quiet:'Học yên tĩnh'};
  function mount(root,signal){
    const panel=root.querySelector('[data-el=mixer]'),button=root.querySelector('[data-do=sound]');
    const prefs={},buses={},playing=new Set(),buffers=new Map(),loads=new Map();
    let ctx,filter,disposed=false,paused=false,startAt=0,epoch=0,round=-1,noise;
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
        noise=ctx.createBuffer(1,ctx.sampleRate*2,ctx.sampleRate);
        const data=noise.getChannelData(0);
        for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1;
        mix();
      }catch{ctx?.close().catch(()=>{});ctx=null}
    }
    function load(key){
      const encoded=SilentAudioBank[key]||((typeof SilentHellAudio!=='undefined')&&SilentHellAudio[key])||(typeof SilentWarAudio!=='undefined'&&SilentWarAudio[key]);
      if(!ctx||disposed||!encoded)return Promise.resolve();
      if(!loads.has(key)){
        const bytes=Uint8Array.from(atob(encoded),ch=>ch.charCodeAt(0));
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
      load('intro'+level);for(const key of SilentAudioEvents.assets)load(key);
    }
    function stop(test){
      for(const v of playing)if(test(v)){
        try{v.source.stop();v.source.disconnect()}catch{}
        playing.delete(v);
      }
    }
    function clear(){epoch++;stop(()=>true)}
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
    function combat(){
      clear();unlock();if(!ctx)return;
      const token=epoch,key=round>=8&&round<12?'depth':'wind';
      load(key).then(()=>{
        if(!disposed&&epoch===token)emit('air',key,0,.85,round<4?.74:round===11?.8:1,0,0,'air');
      });
    }
    function answer(e,kill,lost){
      stop(v=>v.tag==='event');
      cues(SilentAudioEvents.action(round,e,kill,lost),'event');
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
    function scene(key){unlock();emit('boss',key,0,.76,.8,0,1.85)}
    return {prepare,intro,combat,answer,scene,pause,resume,clear,ui,destroy,unlock,tracks,
      cut:()=>stop(v=>v.tag==='event')};
  }
  return {mount};
})();
