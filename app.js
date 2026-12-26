(() => {
  const A4 = 440;
  const NOTE_NAMES = ["C", "C♯", "D", "D♯", "E", "F", "F♯", "G", "G♯", "A", "A♯", "B"];
  const midiToFreq = (m) => A4 * 2 ** ((m - 69) / 12);

  // MIDI-Noten je Saite (von Saite 4 nach 1)
  const PRESETS = {
    "Standard (G C E A)": [67, 60, 64, 69],
    "Low-G (G C E A)": [55, 60, 64, 69],
    "Baritone (D G B E)": [50, 55, 59, 64],
  };

  const $ = (id) => document.getElementById(id);
  const els = {
    preset: $("preset"),
    strings: $("strings"),
    needle: $("needle"),
    note: $("note"),
    freq: $("freq"),
    hint: $("hint"),
    mic: $("mic"),
    tone: $("tone"),
  };

  const state = {
    preset: Object.keys(PRESETS)[0],
    selected: null,
    ctx: null,
    analyser: null,
    stream: null,
    osc: null,
    raf: 0,
  };

  const noteLabel = (midi) => `${NOTE_NAMES[midi % 12]}${Math.floor(midi / 12) - 1}`;
  const currentNotes = () => PRESETS[state.preset];

  function renderStrings() {
    document.querySelectorAll("#diagram [data-index]").forEach((l) => {
      l.classList.toggle("active", Number(l.dataset.index) === state.selected);
    });
    document.querySelectorAll(".lbl .sub").forEach((t, i) => {
      t.textContent = NOTE_NAMES[currentNotes()[i] % 12];
    });
    els.strings.replaceChildren(
      ...currentNotes().map((midi, i) => {
        const b = document.createElement("button");
        b.className = `string${state.selected === i ? " active" : ""}`;
        b.innerHTML = `${NOTE_NAMES[midi % 12]}<small>Saite ${4 - i}</small>`;
        b.dataset.index = i;
        b.addEventListener("click", () => {
          state.selected = i;
          renderStrings();
          if (state.osc) {
            stopTone();
            startTone();
          }
        });
        return b;
      }),
    );
  }

  els.preset.append(...Object.keys(PRESETS).map((k) => new Option(k, k)));
  els.preset.addEventListener("change", () => {
    state.preset = els.preset.value;
    state.selected = null;
    stopTone();
    renderStrings();
  });

  const ensureCtx = () => (state.ctx ??= new (window.AudioContext || window.webkitAudioContext)());

  // --- Referenzton ---
  function startTone() {
    const idx = state.selected ?? 0;
    const ctx = ensureCtx();
    ctx.resume();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "triangle";
    osc.frequency.value = midiToFreq(currentNotes()[idx]);
    gain.gain.value = 0.25;
    osc.connect(gain).connect(ctx.destination);
    osc.start();
    state.osc = { osc, gain };
    els.tone.classList.add("on");
    els.tone.textContent = `⏹ ${noteLabel(currentNotes()[idx])} stoppen`;
  }
  function stopTone() {
    if (!state.osc) return;
    state.osc.osc.stop();
    state.osc = null;
    els.tone.classList.remove("on");
    els.tone.textContent = "🔊 Referenzton";
  }
  els.tone.addEventListener("click", () => (state.osc ? stopTone() : startTone()));

  // --- Tonhöhenerkennung (Autokorrelation mit normierter Differenzfunktion, YIN-artig) ---
  function detectPitch(buf, sampleRate) {
    let rms = 0;
    for (const v of buf) rms += v * v;
    rms = Math.sqrt(rms / buf.length);
    if (rms < 0.01) return null;

    const maxLag = Math.floor(sampleRate / 150); // bis ca. 150 Hz herunter
    const minLag = Math.floor(sampleRate / 1000); // bis 1000 Hz
    const n = buf.length - maxLag;
    const d = new Float32Array(maxLag + 1);
    for (let tau = 1; tau <= maxLag; tau++) {
      let sum = 0;
      for (let i = 0; i < n; i++) {
        const x = buf[i] - buf[i + tau];
        sum += x * x;
      }
      d[tau] = sum;
    }
    // kumulativ normierte mittlere Differenz
    let running = 0;
    d[0] = 1;
    for (let tau = 1; tau <= maxLag; tau++) {
      running += d[tau];
      d[tau] = (d[tau] * tau) / (running || 1);
    }

    let tau = -1;
    for (let t = minLag; t < maxLag; t++) {
      if (d[t] < 0.15) {
        while (t + 1 < maxLag && d[t + 1] < d[t]) t++;
        tau = t;
        break;
      }
    }
    if (tau < 0) return null;
    // parabolische Interpolation
    const a = d[tau - 1],
      b = d[tau],
      c = d[tau + 1] ?? b;
    const shift = (a - c) / (2 * (a - 2 * b + c) || 1);
    return sampleRate / (tau + shift);
  }

  function nearestString(freq) {
    const notes = currentNotes();
    let best = 0,
      bestErr = Infinity;
    notes.forEach((m, i) => {
      const err = Math.abs(1200 * Math.log2(freq / midiToFreq(m)));
      if (err < bestErr) {
        bestErr = err;
        best = i;
      }
    });
    return best;
  }

  function showReading(freq) {
    if (!freq) {
      els.needle.className = "needle";
      els.needle.style.left = "50%";
      els.hint.textContent = "Saite anzupfen …";
      els.hint.className = "hint";
      els.freq.textContent = "– Hz";
      return;
    }
    const idx = nearestString(freq);
    if (idx !== state.selected) {
      state.selected = idx;
      renderStrings();
    }
    const target = midiToFreq(currentNotes()[idx]);
    const cents = 1200 * Math.log2(freq / target);
    const clamped = Math.max(-50, Math.min(50, cents));
    const abs = Math.abs(cents);
    els.note.textContent = noteLabel(currentNotes()[idx]);
    els.freq.textContent = `${freq.toFixed(1)} Hz (${cents >= 0 ? "+" : ""}${cents.toFixed(0)} Cent)`;
    els.needle.style.left = `${50 + clamped * 0.84}%`;
    els.needle.className = `needle ${abs <= 5 ? "good" : abs <= 15 ? "warn" : "bad"}`;
    els.hint.textContent =
      abs <= 5
        ? "✓ Gestimmt"
        : cents < 0
          ? "↑ Zu tief – Saite anspannen"
          : "↓ Zu hoch – Saite lockern";
    els.hint.className = `hint${abs <= 5 ? " good" : ""}`;
    [...els.strings.children].forEach((b, i) => {
      b.classList.toggle("ok", i === idx && abs <= 5);
    });
  }

  // --- Mikrofon ---
  async function startMic() {
    try {
      state.stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
      });
    } catch {
      els.hint.textContent = "Kein Mikrofonzugriff – bitte Berechtigung erteilen.";
      return;
    }
    const ctx = ensureCtx();
    await ctx.resume();
    state.analyser = ctx.createAnalyser();
    state.analyser.fftSize = 4096;
    ctx.createMediaStreamSource(state.stream).connect(state.analyser);
    const buf = new Float32Array(state.analyser.fftSize);
    let smooth = null;
    const loop = () => {
      state.analyser.getFloatTimeDomainData(buf);
      const f = detectPitch(buf, ctx.sampleRate);
      smooth = f ? (smooth && Math.abs(f / smooth - 1) < 0.05 ? smooth * 0.6 + f * 0.4 : f) : null;
      showReading(smooth);
      state.raf = requestAnimationFrame(loop);
    };
    loop();
    els.mic.textContent = "⏹ Mikrofon stoppen";
  }
  function stopMic() {
    cancelAnimationFrame(state.raf);
    state.stream?.getTracks().forEach((t) => {
      t.stop();
    });
    state.stream = null;
    state.analyser = null;
    els.mic.textContent = "🎤 Mikrofon starten";
    els.note.textContent = "–";
    showReading(null);
    els.hint.textContent = "Mikrofon starten und Saite anzupfen";
  }
  els.mic.addEventListener("click", () => (state.stream ? stopMic() : startMic()));

  renderStrings();
})();
