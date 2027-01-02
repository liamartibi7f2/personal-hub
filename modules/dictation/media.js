const DictationMedia = (() => {
  let db;
  function database() {
    return (db ??= new Promise((resolve, reject) => {
      const req = indexedDB.open('hub-dictation', 1);
      req.onupgradeneeded = () => req.result.createObjectStore('media');
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    }));
  }
  async function asset(key, value) {
    const d = await database();
    return new Promise((resolve, reject) => {
      const tx = d.transaction('media', value === undefined ? 'readonly' : 'readwrite'),
        store = tx.objectStore('media');
      const req =
        value === undefined ? store.get(key) : value === null ? store.delete(key) : store.put(value, key);
      tx.oncomplete = () => resolve(req.result);
      tx.onabort = () => reject(tx.error);
    });
  }
  async function peaks(file) {
    if (!file || file.size > 24e6 || !window.AudioContext) return null;
    const ctx = new AudioContext();
    try {
      const b = await ctx.decodeAudioData(await file.arrayBuffer()),
        data = b.getChannelData(0);
      return (start = 0, end = b.duration) => {
        const from = Math.floor(start * b.sampleRate),
          size = (Math.min(end, b.duration) * b.sampleRate - from) / 96;
        return Array.from({ length: 96 }, (_, i) => {
          let max = 0;
          for (let j = 0; j < size; j += Math.max(1, Math.floor(size / 600)))
            max = Math.max(max, Math.abs(data[Math.floor(from + i * size + j)] || 0));
          return Math.sqrt(max);
        });
      };
    } catch {
      return null;
    } finally {
      ctx.close().catch(() => {});
    }
  }
  function create(video, notify, progress, finished) {
    let seq = 0,
      playing = false,
      timer,
      frame,
      utter,
      rec,
      stream,
      request = 0,
      source;
    function stop() {
      seq++;
      playing = false;
      clearTimeout(timer);
      cancelAnimationFrame(frame);
      video.onended = video.ontimeupdate = null;
      video.pause();
      if (utter) {
        utter.onend = utter.onerror = null;
        window.speechSynthesis?.cancel();
        utter = null;
      }
      progress(null);
    }
    function release() {
      request++;
      if (rec?.state === 'recording') rec.stop();
      rec = null;
      stream?.getTracks().forEach((t) => t.stop());
      stream = null;
    }
    function clear() {
      stop();
      release();
      video.removeAttribute('src');
      video.load();
      if (source) URL.revokeObjectURL(source);
      source = null;
    }
    function setSource(file) {
      if (typeof file === 'string') video.src = file;
      else video.src = source = URL.createObjectURL(file);
    }
    function play(lines, opts, media = false) {
      stop();
      const ticket = seq;
      let n = 0,
        r = 0;
      const fail = () => {
        if (seq === ticket) {
          stop();
          notify('playError');
        }
      };
      function next() {
        if (seq !== ticket) return;
        const line = lines[n],
          start = line.start || 0;
        playing = true;
        progress(0, n);
        function end() {
          if (seq !== ticket) return;
          video.onended = video.ontimeupdate = null;
          video.pause();
          cancelAnimationFrame(frame);
          playing = false;
          progress(1, n);
          if (++r >= opts.repeat) {
            n++;
            r = 0;
          }
          if (n >= lines.length) {
            stop();
            finished();
            return;
          }
          timer = setTimeout(next, opts.gap * 1000);
        }
        if (media) {
          const update = () => {
            if (seq !== ticket || !playing) return;
            const limit = line.end ?? video.duration;
            if (video.currentTime >= limit - 0.015) {
              end();
              return;
            }
            if (isFinite(limit) && limit > start)
              progress(Math.max(0, (video.currentTime - start) / (limit - start)), n);
          };
          function tick() {
            update();
            if (playing && seq === ticket) frame = requestAnimationFrame(tick);
          }
          video.playbackRate = opts.rate;
          video.currentTime = start;
          video.onended = end;
          video.ontimeupdate = update;
          video
            .play()
            .then(() => {
              if (seq === ticket && playing) tick();
            })
            .catch(fail);
        } else {
          if (!window.speechSynthesis || !line.text) {
            fail();
            return;
          }
          utter = new SpeechSynthesisUtterance(line.text);
          utter.lang = 'en-' + (opts.accent || 'US');
          utter.rate = opts.rate;
          const voices = speechSynthesis
            .getVoices()
            .filter((v) => /^en[-_]/i.test(v.lang))
            .sort((a, b) => Number(b.lang === utter.lang) - Number(a.lang === utter.lang));
          const v =
            voices.find((v) => v.name === opts['voice' + line.role]) ||
            voices[line.role === 'B' ? 1 : 0] ||
            voices[0];
          if (v) utter.voice = v;
          utter.onboundary = (e) => {
            if (seq === ticket) progress(e.charIndex / line.text.length, n);
          };
          utter.onend = end;
          utter.onerror = fail;
          speechSynthesis.speak(utter);
        }
      }
      next();
    }
    async function record(done) {
      if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder)
        throw Error('Microphone unavailable / Không có micro');
      release();
      const ticket = request,
        local = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (ticket !== request) {
        local.getTracks().forEach((t) => t.stop());
        return;
      }
      stream = local;
      try {
        const recorder = (rec = new MediaRecorder(stream)),
          parts = [];
        recorder.ondataavailable = (e) => {
          if (e.data.size) parts.push(e.data);
        };
        recorder.onstop = () => {
          local.getTracks().forEach((t) => t.stop());
          if (parts.length) done(new Blob(parts, { type: recorder.mimeType }));
        };
        recorder.start();
      } catch (e) {
        release();
        throw e;
      }
    }
    return {
      clear,
      release,
      stop,
      play,
      record,
      setSource,
      get playing() {
        return playing;
      },
      get recording() {
        return rec?.state === 'recording';
      },
    };
  }
  return { asset, peaks, create };
})();
