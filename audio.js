/* ============================================================================
 * audio.js — ダンジョンファイターズ プロシージャル音システム (Web Audio API)
 *   - 音源ファイル不要。全て合成 (チップチューン/8-bit)。file:// と Pages 両対応。
 *   - index.html / tavern.html が <script src="audio.js"> で共有読込。
 *   - グローバル: GameAudio (再生API) / GameSettings (localStorage 設定)
 *   - Web Audio 非対応/構築失敗時は全API 無音 no-op (ゲームは無音で正常動作)
 * ========================================================================== */
(function (global) {
  "use strict";

  // ===== Section A: 設定ストア (GameSettings) =================================
  var SETTINGS_KEY = "dragonfighters.settings";
  var DEFAULTS = { master: 0.8, bgm: 0.6, sfx: 0.9, voice: 0.95, muted: false, textSpeed: 70, screenShake: true };
  var _cache = null;

  // #73 語りをペンの音へ。?penvoice=0 で従来 (VOICEVOX 朗読 + 3 文字ごとの「ピッ」+「ボイス音量」) へ戻す。
  //   ⚠ audio.js が URL を読むのはこれが初めて。ページ遷移はまたがない (各ページが独立に読む)。
  var PEN_NARRATION = (function () {
    try { return new URLSearchParams(global.location.search).get("penvoice") !== "0"; } catch (e) { return true; }
  })();
  // #74 ペンの音を録音へ。?pensample=0 で #73 の合成ペン (3 画の帯域雑音) へ戻す。?penvoice=0 は従来 (朗読 +「ピッ」) のまま。
  var PEN_SAMPLE = (function () {
    try { return new URLSearchParams(global.location.search).get("pensample") !== "0"; } catch (e) { return true; }
  })();
  // 2026-12-04 画面を離れ始めたら BGM を止める。?bgmleave=0 で従来 (次のページへ切り替わるまで鳴りっぱなし) へ戻す。
  //   ⚠ ページ単位で独立 (sessionStorage へ写さない)。
  var BGM_LEAVE_STOP = (function () {
    try { return new URLSearchParams(global.location.search).get("bgmleave") !== "0"; } catch (e) { return true; }
  })();
  // 2026-12-04 よく使う曲を最初のクリックより前に読み込み始める。?bgmpreload=0 で従来 (クリック後に読み込み開始) へ戻す。
  var BGM_PRELOAD = (function () {
    try { return new URLSearchParams(global.location.search).get("bgmpreload") !== "0"; } catch (e) { return true; }
  })();
  // 2026-12-04 歩くときの足音 (フィールドマップ=草 / 酒場=木の床 / 街=石畳)。?footstep=0 で鳴らさない (従来の姿)。
  var FOOTSTEP = (function () {
    try { return new URLSearchParams(global.location.search).get("footstep") !== "0"; } catch (e) { return true; }
  })();

  function clamp(v, lo, hi) { v = +v; if (isNaN(v)) return lo; return v < lo ? lo : (v > hi ? hi : v); }
  function normalize(s) {
    s = s || {};
    return {
      master: clamp(s.master, 0, 1),
      bgm: clamp(s.bgm, 0, 1),
      sfx: clamp(s.sfx, 0, 1),
      voice: clamp(s.voice, 0, 1),
      muted: !!s.muted,
      textSpeed: clamp(s.textSpeed, 0, 200),
      screenShake: (s.screenShake === undefined ? true : !!s.screenShake),
    };
  }
  function loadSettings() {
    try {
      var raw = global.localStorage ? localStorage.getItem(SETTINGS_KEY) : null;
      var obj = raw ? JSON.parse(raw) : {};
      var merged = {}; for (var k in DEFAULTS) merged[k] = DEFAULTS[k];
      for (var k2 in obj) if (obj.hasOwnProperty(k2)) merged[k2] = obj[k2];
      return normalize(merged);
    } catch (e) { return normalize(DEFAULTS); }
  }
  function persist(obj) { try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(obj)); } catch (e) {} }

  var GameSettings = {
    get: function () { if (!_cache) _cache = loadSettings(); return _cache; },
    patch: function (partial) {
      var cur = GameSettings.get(); var next = {};
      for (var k in cur) next[k] = cur[k];
      for (var k2 in partial) if (partial.hasOwnProperty(k2)) next[k2] = partial[k2];
      _cache = normalize(next); persist(_cache); return _cache;
    },
    reload: function () { _cache = loadSettings(); return _cache; },
  };

  // ===== Section B: AudioContext ライフサイクル ==============================
  var AC = global.AudioContext || global.webkitAudioContext;
  var supported = (typeof AC === "function");
  var ctx = null, initFailed = false, unlocked = false, buses = null;
  var pendingBgm = null;
  var noiseBufRef = null, noiseBufCtx = null;
  // 合成SFXの再生ごとゆらぎ係数。playSfx が再生直前に乱数を入れ、直後に1へ戻す(同期実行)。
  // 待機時は常に1なので、同じ tone/noise を使う合成BGM(setInterval駆動)には干渉しない。
  var _sfxPitch = 1, _sfxGain = 1;
  var duckSfx = null, duckUi = null;   // ナレ音声中に SFX/UI を下げるダッキング係数 (user音量とは独立)

  function ensureContext() {
    if (ctx) return ctx;
    if (!supported || initFailed) return null;
    try { ctx = new AC(); buildBuses(); return ctx; }
    catch (e) { initFailed = true; return null; }
  }
  function buildBuses() {
    var master = ctx.createGain(), bgm = ctx.createGain(), sfx = ctx.createGain(), ui = ctx.createGain(), voice = ctx.createGain();
    duckSfx = ctx.createGain(); duckUi = ctx.createGain();
    duckSfx.gain.value = 1; duckUi.gain.value = 1;
    master.connect(ctx.destination);
    bgm.connect(master); voice.connect(master);
    sfx.connect(duckSfx); duckSfx.connect(master);   // sfx → duckSfx → master (ダッキング用の中間段)
    ui.connect(duckUi); duckUi.connect(master);       // ui  → duckUi  → master
    buses = { master: master, bgm: bgm, sfx: sfx, ui: ui, voice: voice };
    applyVolumes();
  }
  // ナレ音声中は SFX/UI を -6dB(0.5)へ下げ、終了で戻す。user音量(buses.sfx/ui)とは独立した係数。
  var _duckLevel = 1;   // 現在の duck 目標値 (検証用シャドウ。0.5=発話中, 1.0=通常)
  function setDuck(target, tc) {
    _duckLevel = target;
    if (!ctx) return;
    var now = ctx.currentTime;
    var nodes = [duckSfx, duckUi];
    for (var i = 0; i < nodes.length; i++) {
      var n = nodes[i]; if (!n) continue;
      try { n.gain.cancelScheduledValues(now); n.gain.setTargetAtTime(target, now, tc); }
      catch (e) { try { n.gain.value = target; } catch (e2) {} }
    }
  }
  function duckForVoice() { setDuck(0.5, 0.05); }   // ≈ -6dB、~0.15s で収束
  function unduck() { setDuck(1.0, 0.13); }          // ~0.4s で復帰
  function setGain(node, v, t) {
    try { node.gain.setTargetAtTime(v, t, 0.015); } catch (e) { try { node.gain.value = v; } catch (e2) {} }
  }
  function applyVolumes() {
    if (!buses) return;
    var s = GameSettings.get();
    var t = ctx ? ctx.currentTime : 0;
    setGain(buses.master, s.muted ? 0 : s.master, t);
    setGain(buses.bgm, s.bgm, t);
    setGain(buses.sfx, s.sfx, t);
    setGain(buses.ui, s.sfx * 0.9, t);
    setGain(buses.voice, s.voice, t);
    applyFileBgmVolume();                                     // ファイルBGM(mp3)の音量/ミュートも同期
  }
  function unlock() {
    if (!ensureContext()) return;
    try { if (ctx.state === "suspended") ctx.resume(); } catch (e) {}
    if (!unlocked) {
      try {
        var b = ctx.createBuffer(1, 1, ctx.sampleRate || 44100);
        var s = ctx.createBufferSource(); s.buffer = b; s.connect(ctx.destination); s.start(0);
      } catch (e) {}
      unlocked = true;
    }
    ensureBgmEl();   // ファイルBGM用 <audio>+MediaElementSource をジェスチャ内で用意 (iOS で後続 play() を許可)
    if (pendingBgm) { var p = pendingBgm; pendingBgm = null; playBgm(p); }
  }

  // ===== Section D: voice プリミティブ (純関数: (ctx,dest,t0,opts)) ===========
  function getNoiseBuf(c) {
    if (noiseBufRef && noiseBufCtx === c) return noiseBufRef;
    var sr = c.sampleRate || 44100;
    var len = Math.floor(sr * 1.0);
    var buf = c.createBuffer(1, len, sr);
    var d = buf.getChannelData(0);
    for (var i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    noiseBufRef = buf; noiseBufCtx = c; return buf;
  }
  function mtof(m) { return 440 * Math.pow(2, (m - 69) / 12); }
  var NOTE_IDX = { C: 0, "C#": 1, Db: 1, D: 2, "D#": 3, Eb: 3, E: 4, F: 5, "F#": 6, Gb: 6, G: 7, "G#": 8, Ab: 8, A: 9, "A#": 10, Bb: 10, B: 11 };
  function noteToFreq(n) {
    if (!n || n === "-" || n === "_") return 0;
    var m = /^([A-G][#b]?)(-?\d)$/.exec(n);
    if (!m) return 0;
    var midi = (parseInt(m[2], 10) + 1) * 12 + NOTE_IDX[m[1]];
    return mtof(midi);
  }
  function tone(c, dest, t0, o) {
    o = o || {};
    var osc = c.createOscillator(), g = c.createGain();
    osc.type = o.type || "square";
    var f = Math.max(1, (o.freq || 440) * _sfxPitch);
    osc.frequency.setValueAtTime(f, t0);
    if (o.glideTo) { try { osc.frequency.exponentialRampToValueAtTime(Math.max(1, o.glideTo * _sfxPitch), t0 + (o.dur || 0.2)); } catch (e) {} }
    if (o.detune) { try { osc.detune.setValueAtTime(o.detune, t0); } catch (e) {} }
    var peak = (o.peak == null ? 0.25 : o.peak) * _sfxGain;
    var a = (o.a == null ? 0.005 : o.a);
    var dur = o.dur || 0.2;
    var rel = (o.r == null ? 0.05 : o.r);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(peak, t0 + a);
    g.gain.setTargetAtTime(0.0001, t0 + Math.max(a, dur - rel), rel * 0.5 + 0.01);
    osc.connect(g); g.connect(dest);
    osc.start(t0); osc.stop(t0 + dur + 0.12);
  }
  function noise(c, dest, t0, o) {
    o = o || {};
    var src = c.createBufferSource(); src.buffer = getNoiseBuf(c);
    var dur = o.dur || 0.15;
    var filt = c.createBiquadFilter();
    filt.type = o.filter || "lowpass";
    filt.frequency.setValueAtTime((o.cutoff || 1000) * _sfxPitch, t0);
    if (o.cutoffTo) { try { filt.frequency.exponentialRampToValueAtTime(Math.max(40, o.cutoffTo * _sfxPitch), t0 + dur); } catch (e) {} }
    if (o.q) { try { filt.Q.setValueAtTime(o.q, t0); } catch (e) {} }
    var g = c.createGain();
    var peak = (o.peak == null ? 0.2 : o.peak) * _sfxGain;
    var a = (o.a == null ? 0.002 : o.a);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(peak, t0 + a);
    g.gain.setTargetAtTime(0.0001, t0 + a, Math.max(0.01, dur * 0.4));
    src.connect(filt); filt.connect(g); g.connect(dest);
    var off = 0; try { off = Math.random() * 0.4; } catch (e) {}
    src.start(t0, off, dur + 0.05); src.stop(t0 + dur + 0.1);
  }
  function arp(c, dest, t0, o) {
    o = o || {};
    var steps = o.steps || [0, 4, 7], root = (o.root == null ? 60 : o.root), sd = o.stepDur || 0.06;
    for (var i = 0; i < steps.length; i++) {
      tone(c, dest, t0 + i * sd, { type: o.type || "square", freq: mtof(root + steps[i]), dur: o.dur || sd * 1.4, peak: (o.peak == null ? 0.2 : o.peak) });
    }
  }

  // ----- メタル化: ディストーションカーブ + パワーコード/ツインリード -----
  // 有理 soft-clip カーブ (ctx 非依存・キャッシュ付き)。amount が大きいほど歪む。
  var _distCache = {};
  function makeDistortionCurve(amount) {
    var a = amount > 0 ? amount : 0, key = a.toFixed(2);
    if (_distCache[key]) return _distCache[key];
    var n = 1024, curve = new Float32Array(n), k = a * 100;
    for (var i = 0; i < n; i++) { var x = (i / (n - 1)) * 2 - 1; curve[i] = (1 + k) * x / (1 + k * Math.abs(x)); }
    _distCache[key] = curve; return curve;
  }
  // 周波数比でパワーコード/ハモリを構成 (tone 自体は無改造のまま重ねる)
  var FIFTH = Math.pow(2, 7 / 12), MIN3 = Math.pow(2, 3 / 12), MAJ3 = Math.pow(2, 4 / 12);
  function emitChord(c, dest, when, f, type, dur, gain, power, harmony) {
    if (!f) return;
    tone(c, dest, when, { type: type, freq: f, dur: dur, peak: gain });                                       // root
    if (power >= 1) tone(c, dest, when, { type: type, freq: f * FIFTH, dur: dur, peak: gain * 0.85 });          // 5度
    if (power >= 2) tone(c, dest, when, { type: type, freq: f * 2, dur: dur, peak: gain * 0.7 });               // oct
    if (harmony) tone(c, dest, when, { type: type, freq: f * (harmony === 2 ? MAJ3 : MIN3), dur: dur, peak: gain * 0.65 }); // ツインリード
  }

  // #73 ペンで紙に書く音。呼び口は 3 文字に 1 回なので、1 回で 3 画 (= 3 文字ぶん) を文字送りの間隔で刻む。
  //   ⚠ 音色の数値は耳で詰めてよい (§8「測らないこと」)。
  function penStrokes(c, d, t) {
    var step = 0.07;
    try { step = Math.max(0.03, Math.min(0.2, (GameSettings.get().textSpeed || 70) / 1000)); } catch (e) {}
    for (var k = 0; k < 3; k++) {
      var tk = t + k * step + Math.random() * step * 0.25;       // 筆の走りのゆらぎ
      noise(c, d, tk, {
        filter: "bandpass",
        cutoff: 2800 + Math.random() * 1600, cutoffTo: 1800 + Math.random() * 800,   // 紙を擦る「シャッ」
        q: 1.4, dur: 0.025 + Math.random() * 0.03, peak: 0.07 + Math.random() * 0.04, a: 0.004,
      });
    }
  }

  // ===== Section E: SFX ライブラリ ==========================================
  var SFX = {
    hit: function (c, d, t) { noise(c, d, t, { dur: 0.09, peak: 0.28, cutoff: 1400, cutoffTo: 500 }); tone(c, d, t, { freq: 150, glideTo: 90, dur: 0.08, peak: 0.18 }); },
    miss: function (c, d, t) { noise(c, d, t, { dur: 0.13, peak: 0.13, filter: "bandpass", cutoff: 1800, cutoffTo: 600, q: 0.8 }); },
    crit: function (c, d, t) { noise(c, d, t, { dur: 0.1, peak: 0.3, cutoff: 1800, cutoffTo: 600 }); arp(c, d, t + 0.02, { type: "square", root: 72, steps: [0, 7, 12], stepDur: 0.05, peak: 0.22 }); },
    fumble: function (c, d, t) { tone(c, d, t, { freq: mtof(55), glideTo: mtof(48), dur: 0.18, peak: 0.18, detune: -20 }); noise(c, d, t + 0.02, { dur: 0.12, peak: 0.12, cutoff: 500 }); },
    allyHit: function (c, d, t) { noise(c, d, t, { dur: 0.08, peak: 0.22, cutoff: 1600, cutoffTo: 700 }); tone(c, d, t, { type: "triangle", freq: 200, glideTo: 120, dur: 0.07, peak: 0.16 }); },
    enemyHit: function (c, d, t) { noise(c, d, t, { dur: 0.07, peak: 0.2, cutoff: 900, cutoffTo: 400 }); },
    spellDamage: function (c, d, t) { tone(c, d, t, { type: "sawtooth", freq: 800, glideTo: 200, dur: 0.3, peak: 0.16, detune: 8 }); tone(c, d, t, { type: "sawtooth", freq: 808, glideTo: 196, dur: 0.3, peak: 0.12, detune: -8 }); },
    heal: function (c, d, t) { tone(c, d, t, { type: "triangle", freq: mtof(64), glideTo: mtof(71), dur: 0.35, peak: 0.2, a: 0.03 }); tone(c, d, t + 0.05, { type: "sine", freq: mtof(76), dur: 0.3, peak: 0.1, a: 0.04 }); },
    buff: function (c, d, t) { arp(c, d, t, { type: "triangle", root: 60, steps: [0, 4, 7], stepDur: 0.07, peak: 0.16, dur: 0.12 }); },
    enemyDeath: function (c, d, t) { tone(c, d, t, { type: "sawtooth", freq: 400, glideTo: 60, dur: 0.45, peak: 0.2 }); noise(c, d, t + 0.05, { dur: 0.3, peak: 0.12, cutoff: 800, cutoffTo: 200 }); },
    bossDeath: function (c, d, t) { tone(c, d, t, { type: "sawtooth", freq: 300, glideTo: 45, dur: 0.7, peak: 0.24 }); tone(c, d, t, { freq: 70, glideTo: 35, dur: 0.7, peak: 0.14 }); noise(c, d, t + 0.1, { dur: 0.5, peak: 0.14, cutoff: 700, cutoffTo: 150 }); tone(c, d, t + 0.55, { type: "sine", freq: mtof(84), dur: 0.3, peak: 0.16, a: 0.01 }); },
    counter: function (c, d, t) { noise(c, d, t, { dur: 0.08, peak: 0.2, filter: "bandpass", cutoff: 3500, q: 3 }); tone(c, d, t + 0.02, { freq: mtof(72), glideTo: mtof(79), dur: 0.1, peak: 0.18 }); },
    sneak: function (c, d, t) { noise(c, d, t, { dur: 0.25, peak: 0.1, cutoff: 900, cutoffTo: 500 }); },
    playerDamage: function (c, d, t) { tone(c, d, t, { freq: 110, glideTo: 80, dur: 0.14, peak: 0.2, detune: -15 }); noise(c, d, t, { dur: 0.1, peak: 0.12, cutoff: 800 }); },
    allyDamage: function (c, d, t) { tone(c, d, t, { freq: 150, glideTo: 110, dur: 0.1, peak: 0.16 }); },
    chestFound: function (c, d, t) { tone(c, d, t, { type: "sine", freq: mtof(72), dur: 0.12, peak: 0.18, a: 0.01 }); tone(c, d, t + 0.1, { type: "sine", freq: mtof(77), dur: 0.16, peak: 0.18, a: 0.01 }); },
    chestOpen: function (c, d, t) { noise(c, d, t, { dur: 0.18, peak: 0.14, filter: "bandpass", cutoff: 1200, cutoffTo: 2600, q: 1.2 }); tone(c, d, t + 0.14, { freq: mtof(84), dur: 0.12, peak: 0.16 }); },
    hiddenFound: function (c, d, t) { arp(c, d, t, { type: "sine", root: 67, steps: [0, 3, 7], stepDur: 0.1, peak: 0.16, dur: 0.18 }); },
    trap: function (c, d, t) { tone(c, d, t, { type: "sawtooth", freq: 300, glideTo: 70, dur: 0.2, peak: 0.2, detune: 12 }); noise(c, d, t, { dur: 0.18, peak: 0.16, filter: "highpass", cutoff: 1200 }); },
    cageOpen: function (c, d, t) { noise(c, d, t, { dur: 0.16, peak: 0.18, filter: "bandpass", cutoff: 2200, q: 2 }); tone(c, d, t + 0.02, { freq: 90, glideTo: 70, dur: 0.18, peak: 0.16 }); tone(c, d, t + 0.18, { freq: mtof(76), dur: 0.12, peak: 0.14 }); },
    levelUp: function (c, d, t) { arp(c, d, t, { type: "square", root: 60, steps: [0, 4, 7, 12], stepDur: 0.09, peak: 0.2, dur: 0.16 }); tone(c, d, t + 0.36, { type: "triangle", freq: mtof(72), dur: 0.25, peak: 0.18, a: 0.01 }); },
    coin: function (c, d, t) { tone(c, d, t, { freq: mtof(83), dur: 0.06, peak: 0.18 }); tone(c, d, t + 0.06, { freq: mtof(88), dur: 0.12, peak: 0.18 }); },
    // 木を軽く叩いた「トッ」。⚠ bus へ繋ぐノードは tone 1 本のまま (= UI バスへの edge は 1 本)。
    //   verify_pen_* が「button は ui へ 1 edge」を検める (値は不問) ので、本数を増やさないこと。
    button: function (c, d, t) { tone(c, d, t, { type: "triangle", freq: 300, glideTo: 190, dur: 0.05, peak: 0.13, a: 0.001, r: 0.03 }); },
    // 羊皮紙をめくる「サラッ」(画面遷移 = js/ui-feel.js の pageTurn)。帯域を上→下へ払う擦過音 + ごく低い紙の胴鳴り。
    pageTurn: function (c, d, t) {
      noise(c, d, t, { filter: "bandpass", cutoff: 2600, cutoffTo: 900, q: 0.9, dur: 0.26, peak: 0.12, a: 0.015 });
      noise(c, d, t + 0.03, { filter: "bandpass", cutoff: 1500, cutoffTo: 600, q: 0.8, dur: 0.2, peak: 0.07, a: 0.02 });
      tone(c, d, t, { type: "sine", freq: 150, glideTo: 90, dur: 0.18, peak: 0.05, a: 0.02 });
    },
    narration: function (c, d, t) {
      if (PEN_NARRATION) { penStrokes(c, d, t); return; }
      tone(c, d, t, { type: "sine", freq: 880, dur: 0.012, peak: 0.05, a: 0.001 });   // 従来 (⛔ 値を 1 つも変えない)
    },
    // 素材別ヒット音 + スイング (レイヤリング playLayered 用)。tone/noise 経由でゆらぎ自動適用。
    sword_swing: function (c, d, t) { noise(c, d, t, { dur: 0.22, peak: 0.30, filter: "bandpass", cutoff: 500, cutoffTo: 3200, q: 1.1, a: 0.05 }); noise(c, d, t + 0.02, { dur: 0.16, peak: 0.16, filter: "bandpass", cutoff: 2400, cutoffTo: 5200, q: 0.8, a: 0.03 }); noise(c, d, t + 0.07, { dur: 0.18, peak: 0.12, filter: "lowpass", cutoff: 1600, cutoffTo: 500, q: 0.7, a: 0.02 }); },
    hit_flesh: function (c, d, t) { noise(c, d, t, { dur: 0.09, peak: 0.26, cutoff: 1200, cutoffTo: 420 }); tone(c, d, t, { freq: 140, glideTo: 80, dur: 0.08, peak: 0.16 }); },
    hit_bone: function (c, d, t) { noise(c, d, t, { dur: 0.06, peak: 0.22, filter: "highpass", cutoff: 2400 }); tone(c, d, t, { type: "square", freq: mtof(84), glideTo: mtof(72), dur: 0.07, peak: 0.14 }); tone(c, d, t + 0.005, { freq: 320, glideTo: 180, dur: 0.05, peak: 0.1 }); },
    hit_slime: function (c, d, t) { noise(c, d, t, { dur: 0.16, peak: 0.2, filter: "lowpass", cutoff: 700, cutoffTo: 240, q: 0.6 }); tone(c, d, t, { type: "sine", freq: 180, glideTo: 70, dur: 0.14, peak: 0.12 }); },
    hit_blocked: function (c, d, t) { noise(c, d, t, { dur: 0.1, peak: 0.24, filter: "bandpass", cutoff: 3200, q: 4 }); tone(c, d, t + 0.01, { type: "square", freq: mtof(88), glideTo: mtof(81), dur: 0.12, peak: 0.16 }); },
  };
  // ID別ピッチゆらぎ幅。UI音=0、戦闘音=0.06〜0.10。未指定は既定値(非UI 0.04)。
  var SFX_VAR = {
    hit: 0.08, crit: 0.08, miss: 0.07, fumble: 0.06, allyHit: 0.08, enemyHit: 0.08,
    sword_swing: 0.10, hit_flesh: 0.10, hit_bone: 0.08, hit_slime: 0.10, hit_blocked: 0.06,
    spellDamage: 0.06, enemyDeath: 0.07, bossDeath: 0.05, counter: 0.07, trap: 0.07,
    playerDamage: 0.07, allyDamage: 0.07, coin: 0.05, chestFound: 0, chestOpen: 0.05,
    button: 0, narration: 0, pageTurn: 0.05,
  };
  var SFX_ALIAS = { levelup: "levelUp" };   // 呼び出し名の表記ゆれ吸収 (index.html に levelup/levelUp 両方あり)

  // ワンショット ジングル (bgm バス経由)
  var JINGLES = {
    victory: function (c, d, t) {
      var notes = [60, 64, 67, 72, 76], sd = 0.12;
      for (var i = 0; i < notes.length; i++) {
        tone(c, d, t + i * sd, { type: "square", freq: mtof(notes[i]), dur: 0.16, peak: 0.18 });
        tone(c, d, t + i * sd, { type: "triangle", freq: mtof(notes[i] - 12), dur: 0.16, peak: 0.1 });
      }
      tone(c, d, t + notes.length * sd, { type: "square", freq: mtof(79), dur: 0.5, peak: 0.2, a: 0.01 });
    },
    defeat: function (c, d, t) {
      var notes = [60, 58, 55, 51], sd = 0.22;
      for (var i = 0; i < notes.length; i++) {
        tone(c, d, t + i * sd, { type: "triangle", freq: mtof(notes[i]), dur: 0.3, peak: 0.18 });
        tone(c, d, t + i * sd, { type: "sine", freq: mtof(notes[i] - 12), dur: 0.3, peak: 0.1 });
      }
    },
  };

  // ===== Section F: BGM スケジューラ + トラック ==============================
  // ⚠ BGM は 2 層構成。2026-11-29 (依頼者決裁) に #88 で廃止した mp3 層 (BGM_FILES / Section F1) を復旧した。
  //   ・mp3 層 (BGM_FILES) … 市販/フリー素材を <audio> でループ再生。playBgm が TRACKS より**先に**引く。
  //   ・合成層 (TRACKS)   … Web Audio 合成。mp3 の無い場面 (闇市 plaza など #88 後に追加された曲) の担当。
  //   ⛔ 同じ ID を両表に持たせると mp3 が勝つ (= それが「mp3 を優先」の仕様)。title/town/world は両表にあり mp3 が鳴る。
  var TRACKS = {
    // 酒場バラード (Em・低速・歪みギターのロングトーン・短3度の哀愁ハモリ・控えめビート)
    tavern: { bpm: 80, stepsPerBeat: 4, leadType: "sawtooth", bassType: "sawtooth", dist: 0.38, power: 1, harmony: 1, makeup: 0.34, leadGain: 0.12, bassGain: 0.13, drumGain: 0.07,
      lead: ["B4","-","-","-","G4","-","-","-","A4","-","-","B4","A4","-","G4","-","E4","-","-","-","G4","-","-","A4","-","-","-","B4","-","-","-","-"],
      bass: ["E1","-","-","-","C2","-","-","-","G1","-","-","-","D2","-","-","-","E1","-","-","-","C2","-","-","-","G1","-","-","-","B1","-","-","-"],
      drum: ["k","-","-","-","-","-","h","-","s","-","-","-","-","-","h","-","k","-","-","-","-","-","h","-","s","-","-","-","h","-","-","-"] },
    // 叙事詩ギャロップ (Am・前進感・単線リードで広がり)
    explore: { bpm: 124, stepsPerBeat: 4, leadType: "sawtooth", bassType: "sawtooth", dist: 0.5, power: 1, harmony: 0, makeup: 0.3, leadGain: 0.12, bassGain: 0.16, drumGain: 0.12,
      lead: ["A4","-","-","E4","-","-","A4","-","C5","-","B4","A4","E4","-","G4","-","A4","-","-","E4","-","-","A4","-","D5","-","C5","B4","A4","-","-","-"],
      bass: ["A1","-","A1","-","A1","-","A1","-","A1","-","A1","-","G1","-","G1","-","F1","-","F1","-","F1","-","F1","-","E1","-","E1","-","E1","-","E1","-"],
      drum: ["k","-","k","h","s","-","k","h","k","-","k","h","s","-","o","-","k","-","k","h","s","-","k","h","k","-","k","h","s","-","s","c"] },
    // 高速パワーメタル (Am疾走・ダブルバスギャロップ・ツインリード)
    combat: { bpm: 168, stepsPerBeat: 4, leadType: "sawtooth", bassType: "sawtooth", dist: 0.62, power: 2, harmony: 1, makeup: 0.24, leadGain: 0.12, bassGain: 0.16, drumGain: 0.13,
      lead: ["A4","-","A4","E4","A4","-","C5","A4","A4","-","A4","E4","F4","-","E4","D4","A4","-","A4","E4","A4","-","C5","A4","E5","-","D5","C5","B4","-","C5","E5"],
      bass: ["A1","A1","A1","A1","A1","A1","A1","A1","A1","A1","A1","A1","A1","A1","A1","A1","F1","F1","F1","F1","F1","F1","F1","F1","E1","E1","E1","E1","E1","E1","E1","E1"],
      drum: ["k","-","k","k","s","-","k","k","k","-","k","k","s","-","k","k","k","-","k","k","s","-","k","k","k","-","k","k","s","k","s","c"] },
    // ダーク&エピック (Dm・重厚・半音上行の不穏・長3度ハモリ)
    boss: { bpm: 144, stepsPerBeat: 4, leadType: "sawtooth", bassType: "sawtooth", dist: 0.66, cabCut: 2800, power: 2, harmony: 2, makeup: 0.22, leadGain: 0.12, bassGain: 0.18, drumGain: 0.14,
      lead: ["D4","-","D4","Eb4","D4","-","Bb3","-","C4","-","C4","Db4","C4","-","A3","-","D4","-","D4","Eb4","F4","-","E4","-","D4","-","C4","Bb3","A3","-","A3","-"],
      bass: ["D1","D1","-","D1","D1","D1","-","D1","D1","D1","-","D1","D1","D1","-","D1","Bb1","Bb1","-","Bb1","Bb1","Bb1","-","Bb1","A1","A1","-","A1","A1","A1","-","A1"],
      drum: ["k","-","-","k","s","-","k","-","k","k","-","k","s","-","s","-","k","-","-","k","s","-","k","-","k","k","k","k","s","k","s","c"] },
    // 重圧ドゥーム (Dm・最重・遅い・半音b9/三全音b5の不穏・最大歪み) — 隠し中ボス専用
    midboss: { bpm: 126, stepsPerBeat: 4, leadType: "sawtooth", bassType: "sawtooth", dist: 0.72, cabCut: 2500, power: 2, harmony: 1, makeup: 0.19, preGain: 1.8, leadGain: 0.12, bassGain: 0.19, drumGain: 0.15,
      lead: ["D4","-","-","-","F4","-","-","-","E4","-","-","-","D4","-","-","-","F4","-","-","-","Ab4","-","-","-","A4","-","G4","-","F4","-","E4","-"],
      bass: ["D1","D1","-","D1","D1","D1","-","D1","Eb1","Eb1","-","Eb1","Eb1","Eb1","-","Eb1","D1","D1","-","D1","D1","D1","-","D1","Ab1","Ab1","-","Ab1","Ab1","Ab1","-","Ab1"],
      drum: ["k","-","-","-","s","-","-","-","k","-","k","-","s","-","-","-","k","-","-","-","s","-","-","-","k","-","k","-","s","-","s","c"] },
    // メタルバラード (Am/C・低速・歪みギターのロングトーン泣き・控えめビート)
    rest: { bpm: 76, stepsPerBeat: 4, leadType: "sawtooth", bassType: "sawtooth", dist: 0.35, power: 1, harmony: 1, makeup: 0.32, leadGain: 0.12, bassGain: 0.12, drumGain: 0.06,
      lead: ["A4","-","-","-","C5","-","-","E5","-","-","-","D5","C5","-","-","-","G4","-","-","-","A4","-","-","C5","-","-","-","B4","A4","-","-","-"],
      bass: ["A1","-","-","-","-","-","-","-","F1","-","-","-","-","-","-","-","C2","-","-","-","-","-","-","-","E1","-","-","-","-","-","-","-"],
      drum: ["k","-","-","-","-","-","h","-","s","-","-","-","-","-","h","-","k","-","-","-","-","-","h","-","s","-","-","-","h","-","h","-"] },
    // ── #88 新曲 3 曲 (タイトル・街・ワールドマップ。2026-10-10 ユーザー選択の曲調) ──
    // 荘厳な幕開け (Dm→F→C・ロングトーンのリード・長3度ハモリ・タム風の重い4つ打ち) — タイトル画面
    title: { bpm: 96, stepsPerBeat: 4, leadType: "sawtooth", bassType: "sawtooth", dist: 0.55, cabCut: 3000, power: 1, harmony: 2, makeup: 0.36, leadGain: 0.12, bassGain: 0.15, drumGain: 0.12,
      lead: ["D5","-","-","-","-","-","-","-","A4","-","-","-","D5","-","-","-","F5","-","-","-","-","-","-","-","E5","-","-","-","C5","-","-","-"],
      bass: ["D1","-","-","-","D1","-","-","-","D1","-","-","-","D1","-","-","-","F1","-","-","-","F1","-","-","-","C2","-","-","-","C2","-","-","-"],
      drum: ["c","-","-","-","k","-","-","-","k","-","-","-","k","-","-","-","c","-","-","-","k","-","-","-","k","-","-","-","k","-","-","-"] },
    // にぎやかな港町 (G・跳ねる8分のリード・単線・ドラム軽め) — 港町フラン
    town: { bpm: 112, stepsPerBeat: 4, leadType: "sawtooth", bassType: "sawtooth", dist: 0.4, power: 1, harmony: 0, makeup: 0.34, leadGain: 0.12, bassGain: 0.13, drumGain: 0.09,
      lead: ["G4","-","-","B4","D5","-","B4","-","C5","-","-","E5","D5","-","B4","-","A4","-","-","B4","C5","-","A4","-","D5","-","-","C5","B4","-","A4","-"],
      bass: ["G1","-","-","-","D2","-","-","-","C2","-","-","-","G1","-","-","-","D2","-","-","-","A1","-","-","-","D2","-","-","-","G1","-","-","-"],
      drum: ["k","-","h","-","s","-","h","-","k","-","h","k","s","-","h","-","k","-","h","-","s","-","h","-","k","-","h","k","s","-","o","-"] },
    // 広野の叙事詩 (Am→F→G・5度/オクターブで大きく跳ぶリード・ドラム控えめ) — ワールドマップ
    world: { bpm: 92, stepsPerBeat: 4, leadType: "sawtooth", bassType: "sawtooth", dist: 0.45, power: 1, harmony: 1, makeup: 0.36, leadGain: 0.12, bassGain: 0.13, drumGain: 0.065,
      lead: ["A4","-","-","E5","-","-","A5","-","-","-","-","-","E5","-","-","-","F4","-","-","C5","-","-","F5","-","G4","-","-","D5","-","-","G5","-"],
      bass: ["A1","-","-","-","-","-","-","-","A1","-","-","-","-","-","-","-","F1","-","-","-","-","-","-","-","G1","-","-","-","-","-","-","-"],
      drum: ["k","-","-","-","-","-","-","-","s","-","-","-","-","-","-","-","k","-","-","-","-","-","k","-","s","-","-","-","-","-","h","-"] },
    // ── #94 シナリオ別の 2 曲 (2026-10-15 ユーザー選択の曲調)。⚠ 選曲は index.html の sceneBgmTrack だけが決める ──
    // 暗い坑道の足音 (E フリジアン・88bpm・間のあるドラム・ミュートした単音リフ・E1 の持続ベース・歪みは explore より弱め) — 廃坑の最初の部屋
    mine_gate: { bpm: 88, stepsPerBeat: 4, leadType: "sawtooth", bassType: "sawtooth", dist: 0.4, cabCut: 2400, power: 0, harmony: 0, makeup: 0.3, leadGain: 0.12, bassGain: 0.16, drumGain: 0.12,
      lead: ["E4","-","E4","F4","-","E4","-","-","E4","-","G4","F4","-","E4","-","-","E4","-","E4","F4","-","E4","-","-","Bb4","-","A4","G4","-","F4","-","E4"],
      bass: ["E1","-","E1","-","E1","-","E1","-","E1","-","E1","-","E1","-","E1","-","E1","-","E1","-","E1","-","E1","-","F1","-","F1","-","F1","-","E1","-"],
      drum: ["k","-","-","-","s","-","-","-","k","-","k","-","s","-","-","-","k","-","-","-","s","-","-","-","k","-","k","-","s","-","-","h"] },
    // 業火の行進 (F# マイナー・132bpm・ツーバスの行進・三全音 F#-C の動機・歪み最大) — 竜の巣のファラクサス戦
    finalboss: { bpm: 132, stepsPerBeat: 4, leadType: "sawtooth", bassType: "sawtooth", dist: 0.72, cabCut: 2500, power: 2, harmony: 0, makeup: 0.19, preGain: 1.8, leadGain: 0.12, bassGain: 0.18, drumGain: 0.14,
      lead: ["F#4","-","C5","-","F#4","-","C5","-","A4","G#4","F#4","-","C5","-","-","-","F#4","-","C5","-","F#4","-","C5","-","D5","C#5","C5","-","F#4","-","-","-"],
      bass: ["F#1","F#1","-","F#1","F#1","F#1","-","F#1","F#1","F#1","-","F#1","F#1","F#1","-","F#1","D1","D1","-","D1","D1","D1","-","D1","C#1","C#1","-","C#1","C#1","C#1","-","C#1"],
      drum: ["c","k","s","-","k","k","s","-","k","k","s","-","k","k","s","-","k","k","s","-","k","k","s","-","k","k","s","-","k","k","s","c"] },
    // ── 方針P 確認 + ① 闇市ダークアンビエント (2026-11-26 開発会議)。闇市 (ポドルプラザ #plazaScreen) 専用 ──
    //   ⭐ dist:0 で歪み経路をバイパス (buildGuitarChain が素通り) = 合成エンジンが「非メタル (クリーン)」も
    //      出せることの実証 (方針P)。歪みギター基盤の 11 曲と違い、これだけが sine/triangle のクリーン経路。
    //   曲調=ダークアンビエント (不気味系): 低速 (60bpm・半拍ステップ = 1 step 0.5s・16s ループ)・無ドラム・
    //      D のロングドローン (bassPower=1 で空虚な 5 度) + 三全音 Ab / 半音 Eb の不協和で "妖しさ" を作る。
    //      ⚠ リバーブ/パッドは audio.js に無い (会議の実測) ので、残響でなく「低速・疎・不協和」で雰囲気を出す。
    //   ⛔ 歪み系の数値 (makeup/preGain/cabCut) は dist:0 では無視される (chain をバイパスするため) ので持たせない。
    plaza: { bpm: 60, stepsPerBeat: 2, leadType: "triangle", bassType: "sine", dist: 0, power: 0, bassPower: 1, harmony: 0, leadGain: 0.085, bassGain: 0.1, drumGain: 0,
      lead: ["-","A4","-","-","-","Bb4","-","-","-","Ab4","-","-","-","F4","-","-","-","Eb4","-","-","-","F4","-","-","-","Eb4","-","-","-","D4","-","-"],
      bass: ["D1","-","D1","-","D1","-","D1","-","D1","-","D1","-","Ab1","-","Ab1","-","Ab1","-","Ab1","-","Eb1","-","Eb1","-","D1","-","D1","-","D1","-","D1","-"],
      drum: ["-","-","-","-","-","-","-","-","-","-","-","-","-","-","-","-","-","-","-","-","-","-","-","-","-","-","-","-","-","-","-","-"] },
  };

  var LOOKAHEAD = 25, SCHEDULE_AHEAD = 0.12, CROSSFADE = 0.6;
  var bgmState = { name: null, voice: null };
  var crossfading = false, pendingTrack = null, bgmRunning = false;

  // ===== Section F1: ファイルBGM (mp3) レイヤー — シーン連続再生 =============
  //   2026-11-29 (依頼者決裁) に #88 で廃止した mp3 層を復旧。合成 BGM (上の TRACKS) とは別系統で、
  //   市販/フリー素材の mp3 を <audio> でループ再生し、MediaElementSource 経由で buses.bgm に繋ぐ
  //   → 既存の BGM 音量スライダー/ミュート/AudioContext アンロックにそのまま相乗りさせる。
  //   合成 BGM とは相互排他 (playBgm/stopBgm 側で一方を必ず止める)。入口は playBgm(name) に統合
  //   — 呼び元は ID を渡すだけ。playBgm は BGM_FILES を TRACKS より**先に**見る = mp3 が在れば mp3 が鳴る。
  var BGM_FILES = {
    dungeon_normal: { src: "assets/bgm/maou_game_dangeon22.mp3",  loop: true, volume: 0.60, credit: "魔王魂" },
    dungeon_climax: { src: "assets/bgm/maou_bgm_orchestra25.mp3", loop: true, volume: 0.60, credit: "魔王魂" },
    boss_battle:    { src: "assets/bgm/maou_bgm_fantasy12.mp3",   loop: true, volume: 0.65, credit: "魔王魂" },
    pharaxus_stage: { src: "assets/bgm/Ariadne-LastBoss.mp3",     loop: true, volume: 0.55, credit: "ユーフルカ" },
    // ── タイトル画面 (title.html) — opening.mp3。volume 実測ラウドネス逆算 (opening −10.3 LUFS → 0.33)
    title:          { src: "assets/bgm/opening.mp3",             loop: true, volume: 0.33, credit: "魔王魂" },
    // ── 街 (港町フラン / town.html) = village08.mp3 / 酒場 (銀の鹿亭 / tavern.html) = 酒場.mp3。
    //   ⚠ 酒場の ID は "tavern_room"。合成トラック TRACKS.tavern と衝突させないため ("tavern" にしない)。
    town:           { src: "assets/bgm/village08.mp3",           loop: true, volume: 0.54, credit: "魔王魂" },
    tavern_room:    { src: "assets/bgm/酒場.mp3",              loop: true, volume: 0.43, credit: "魔王魂" },
    // ── 地方全景 (world.html) = fierd.mp3 (volume 0.48)。街と地図は必ず別の曲。
    world:          { src: "assets/bgm/fierd.mp3",               loop: true, volume: 0.48, credit: "魔王魂" },
    // ── 廃坑 (goblin-mine) 専用の 3 曲。入口 n0 / 坑内 / グリクス戦。どの場面でどれは index.html の NODE_BGM / SCENARIO_BOSS_BGM が持つ
    mine_entrance:  { src: "assets/bgm/d1.mp3",                   loop: true, volume: 0.74, credit: "魔王魂" },
    mine_depths:    { src: "assets/bgm/haikou.mp3",               loop: true, volume: 0.43, credit: "魔王魂" },
    mine_boss:      { src: "assets/bgm/boss01.mp3",               loop: true, volume: 0.52, credit: "魔王魂" },
  };
  var bgmEl = null, bgmElNode = null, bgmFileId = null, bgmElSrcId = null;

  function ensureBgmEl() {
    if (typeof Audio !== "function") return null;
    if (!bgmEl) {
      try { bgmEl = new Audio(); bgmEl.loop = true; bgmEl.preload = "auto"; bgmEl.crossOrigin = "anonymous"; }
      catch (e) { bgmEl = null; return null; }
    }
    // MediaElementSource は ctx/buses 準備後に一度だけ接続。失敗時は要素直 volume にフォールバック。
    if (bgmEl && !bgmElNode && ctx && buses) {
      try { bgmElNode = ctx.createMediaElementSource(bgmEl); bgmElNode.connect(buses.bgm); }
      catch (e) { bgmElNode = null; }
    }
    return bgmEl;
  }
  function applyFileBgmVolume() {
    if (!bgmEl) return;
    var def = bgmFileId && BGM_FILES[bgmFileId];
    var tv = def ? def.volume : 1;
    var v;
    if (bgmElNode) {
      v = tv;                                   // master*bgm*mute はバス側で乗算 → 要素は per-track のみ
    } else {
      var s = GameSettings.get();               // フォールバック: バス未接続なら要素 volume に全部合成
      v = (s.muted ? 0 : 1) * s.master * s.bgm * tv;
    }
    try { bgmEl.volume = Math.max(0, Math.min(1, v)); } catch (e) {}
  }
  function stopBgmFile() {
    if (bgmEl) { try { bgmEl.pause(); bgmEl.currentTime = 0; } catch (e) {} }
    bgmFileId = null;
  }
  function playBgmFile(id) {
    var def = BGM_FILES[id]; if (!def) return;
    if (!ensureContext()) { pendingBgm = id; return; }
    if (!unlocked) { pendingBgm = id; return; }
    if (bgmFileId === id && bgmEl && !bgmEl.paused) return;   // dedup: 同曲は途切れさせない (Pharaxus 道中→ボス戦の通し)
    // 合成 BGM が鳴っていれば停止 (相互排他)
    if (bgmState.voice) { stopVoice(bgmState.voice, 0.4); bgmState.voice = null; bgmState.name = null; }
    if (!ensureBgmEl()) return;
    if (bgmElSrcId !== id) { try { bgmEl.src = def.src; } catch (e) {} bgmElSrcId = id; }
    bgmEl.loop = def.loop !== false;
    bgmFileId = id; bgmRunning = true;
    applyFileBgmVolume();
    try { var p = bgmEl.play(); if (p && p.catch) p.catch(function () {}); } catch (e) {}
  }

  function stepDurOf(tr) { return 60 / tr.bpm / tr.stepsPerBeat; }
  function scheduleStep(vs, when, c) {
    c = c || ctx;                                  // ライブ=ctx / オフライン=oac
    var tr = vs.track, i = vs.stepIndex % tr.loop, sd = stepDurOf(tr);
    var gtr = vs.guitar || vs.gain, drm = vs.gain;   // ギター(歪み経路) / ドラム(素通り)
    var ln = tr.lead && tr.lead[i];
    if (ln && ln !== "-" && ln !== "_") emitChord(c, gtr, when, noteToFreq(ln), tr.leadType, sd * 0.95, tr.leadGain, tr.power, tr.harmony);
    var bn = tr.bass && tr.bass[i];
    if (bn && bn !== "-" && bn !== "_") emitChord(c, gtr, when, noteToFreq(bn), tr.bassType, sd * 1.4, tr.bassGain, tr.bassPower, 0);
    var dn = tr.drum && tr.drum[i];
    if (dn === "k") noise(c, drm, when, { dur: 0.12, peak: tr.drumGain, cutoff: 160, cutoffTo: 60 });
    else if (dn === "h") noise(c, drm, when, { dur: 0.04, peak: tr.drumGain * 0.8, filter: "highpass", cutoff: 7000 });
    else if (dn === "s") noise(c, drm, when, { dur: 0.12, peak: tr.drumGain, filter: "bandpass", cutoff: 1800, q: 1 });
    else if (dn === "o") noise(c, drm, when, { dur: 0.14, peak: tr.drumGain * 0.7, filter: "highpass", cutoff: 6000 });   // open hat
    else if (dn === "c") noise(c, drm, when, { dur: 0.5, peak: tr.drumGain * 0.9, filter: "highpass", cutoff: 5000, a: 0.001 }); // crash
  }
  function pump(vs) {
    if (!ctx) return;
    var sd = stepDurOf(vs.track);
    if (ctx.currentTime - vs.nextTime > 1.0) vs.nextTime = ctx.currentTime + 0.05;
    while (vs.nextTime < ctx.currentTime + SCHEDULE_AHEAD) {
      scheduleStep(vs, vs.nextTime); vs.stepIndex++; vs.nextTime += sd;
    }
  }
  // 歪みチェーン構築 (ライブ ctx / オフライン oac 共用)。dest=vg(クロスフェード段)。
  // 戻り値=ギター系 tone の出力先 (歪みON なら shaperIn、OFF なら vg 直結)。
  function buildGuitarChain(c, tr, vg) {
    if (!(tr.dist && tr.dist > 0)) return vg;
    var shaperIn = c.createGain(); shaperIn.gain.value = (tr.preGain == null ? 1.6 : tr.preGain);
    var shaper = c.createWaveShaper(); shaper.curve = makeDistortionCurve(tr.dist);
    try { shaper.oversample = "4x"; } catch (e) {}
    var cab = c.createBiquadFilter(); cab.type = "lowpass";
    cab.frequency.value = (tr.cabCut == null ? 3200 : tr.cabCut); cab.Q.value = 0.7;
    var makeup = c.createGain(); makeup.gain.value = (tr.makeup == null ? 0.6 : tr.makeup);
    shaperIn.connect(shaper); shaper.connect(cab); cab.connect(makeup); makeup.connect(vg);
    return shaperIn;
  }
  function startVoice(name) {
    var tr = TRACKS[name]; if (!tr) return null;
    tr.loop = (tr.lead && tr.lead.length) || 16;
    var vg = ctx.createGain(); vg.gain.value = 0; vg.connect(buses.bgm);
    var vs = { track: tr, gain: vg, guitar: buildGuitarChain(ctx, tr, vg), stepIndex: 0, nextTime: ctx.currentTime + 0.06, timer: null, name: name };
    vs.timer = setInterval(function () { pump(vs); }, LOOKAHEAD);
    pump(vs);
    return vs;
  }
  function stopVoice(vs, fade) {
    if (!vs) return;
    if (vs.timer) { clearInterval(vs.timer); vs.timer = null; }
    var f = (fade || 0.3);
    try { vs.gain.gain.setTargetAtTime(0.0001, ctx.currentTime, f * 0.4); } catch (e) {}
    setTimeout(function () { try { vs.gain.disconnect(); } catch (e) {} }, (f + 0.3) * 1000);
  }
  function playBgm(name) {
    lastBgmRequest = name;                                    // このページが最後に頼んだ曲 (戻るで復元されたとき鳴らし直す)
    if (!ensureContext()) { pendingBgm = name; preloadBgmFile(name); return; }
    if (!unlocked) { pendingBgm = name; preloadBgmFile(name); return; }
    if (BGM_FILES[name]) { playBgmFile(name); return; }       // ファイルBGM(mp3)は別レイヤーへ (mp3 優先)
    if (!TRACKS[name]) return;
    if (bgmFileId) stopBgmFile();                             // 合成 BGM へ移る時はファイルBGMを停止 (相互排他)
    if (bgmState.name === name && bgmState.voice) return;     // dedup: 同トラックは再起動しない
    if (crossfading) { pendingTrack = name; return; }
    var old = bgmState.voice;
    var nv = startVoice(name); if (!nv) return;
    bgmState.voice = nv; bgmState.name = name; bgmRunning = true;
    try { nv.gain.gain.setTargetAtTime(1.0, ctx.currentTime, CROSSFADE * 0.4); } catch (e) { try { nv.gain.gain.value = 1; } catch (e2) {} }
    if (old) {
      crossfading = true;
      stopVoice(old, CROSSFADE);
      setTimeout(function () {
        crossfading = false;
        if (pendingTrack && pendingTrack !== bgmState.name) { var p = pendingTrack; pendingTrack = null; playBgm(p); }
        else pendingTrack = null;
      }, CROSSFADE * 1000 + 50);
    }
  }
  function stopBgm() {
    lastBgmRequest = null;                                    // 明示的に止めた曲は、戻るで復元されても鳴らし直さない
    stopBgmFile();                                            // ファイルBGM(mp3)も停止 (結果画面の stopBgm→jingle 経路を流用)
    if (bgmState.voice) stopVoice(bgmState.voice, 0.4);
    bgmState.voice = null; bgmState.name = null; bgmRunning = false; pendingTrack = null;
  }

  // ===== よく使う曲の先読み (2026-12-04) ====================================
  //   これまで mp3 の読み込みは最初のクリック (unlock) の後に始まっていた = 酒場.mp3 (2.8MB) は
  //   クリックしてから落とし始めるので、曲がなかなか始まらなかった。
  //   ⇒ ページが曲を頼んだ時点 (unlock 前 = pendingBgm に積む所) で <audio> に src を入れて読み込みを始める。
  //     unlock 後の playBgmFile は src が同じなら入れ直さない (bgmElSrcId) ので、読み込んだ分からすぐ鳴る。
  //   ⭐ 対象は「よく使う曲」だけ (酒場・町・フィールドマップ・タイトル)。ダンジョンの曲は従来どおり。
  //   ⭐ 町・フィールドマップ・タイトルでは、次に入りがちな酒場の曲もブラウザに先読み (link rel=prefetch) させる。
  //   ⚠ <audio> だけを作り、MediaElementSource はつながない (つなぐのは従来どおり unlock() 内 = iOS の作法)。
  //   ⛔ 再生 (play) はしない。Math.random は引かない。
  var PRELOAD_BGM_IDS = { tavern_room: 1, town: 1, world: 1, title: 1 };
  var prefetchedBgm = {};
  function prefetchBgmSrc(id) {
    var def = BGM_FILES[id];
    if (!def || prefetchedBgm[id] || !global.document || !document.createElement) return;
    prefetchedBgm[id] = true;
    try {
      var ln = document.createElement("link");
      ln.rel = "prefetch"; ln.as = "audio"; ln.href = def.src;
      ln.setAttribute("data-df-bgm-prefetch", id);
      (document.head || document.documentElement).appendChild(ln);
    } catch (e) {}
  }
  function preloadBgmFile(id) {
    if (!BGM_PRELOAD || !PRELOAD_BGM_IDS[id] || !BGM_FILES[id]) return;
    if (typeof Audio !== "function") return;
    if (!bgmEl) {
      try { bgmEl = new Audio(); bgmEl.loop = true; bgmEl.preload = "auto"; bgmEl.crossOrigin = "anonymous"; }
      catch (e) { bgmEl = null; return; }
    }
    if (!bgmFileId && bgmElSrcId !== id) {                    // 何か鳴っている最中は差し替えない
      try { bgmEl.preload = "auto"; bgmEl.src = BGM_FILES[id].src; bgmEl.load(); } catch (e) {}
      bgmElSrcId = id;
    }
    if (id !== "tavern_room") prefetchBgmSrc("tavern_room");
  }

  // ===== 画面を離れるときの BGM 停止 (2026-12-04) ============================
  //   ページを移るとき、前のページの曲は「次のページへ切り替わる瞬間」まで鳴り続ける
  //   (公開ページで読み込みが遅いと、移った先でも前の曲がしばらく聞こえる)。
  //   ⇒ 離れ始めた時点 (beforeunload) と捨てられる時点 (pagehide。iOS Safari は beforeunload が不発) の
  //     両方で、そのページの BGM を止める。
  //   ⭐ 戻る/進むでページが丸ごと復元されたとき (pageshow.persisted) は、そのページの曲を鳴らし直す。
  //   ⛔ Math.random は引かない。lastBgmRequest は消さない (= 復元時に鳴らし直す曲)。
  var lastBgmRequest = null;
  var leavingPage = false;
  function stopBgmForLeave() {
    leavingPage = true;
    pendingBgm = null; pendingTrack = null;                   // 離れる途中で unlock() が走っても鳴らさない
    if (bgmEl) { try { bgmEl.pause(); } catch (e) {} }        // currentTime は戻さない (復元時は続きから)
    bgmFileId = null;
    if (bgmState.voice) { stopVoice(bgmState.voice, 0.02); }
    bgmState.voice = null; bgmState.name = null; bgmRunning = false;
  }
  if (BGM_LEAVE_STOP && global.addEventListener) {
    global.addEventListener("beforeunload", stopBgmForLeave);
    global.addEventListener("pagehide", stopBgmForLeave);
    global.addEventListener("pageshow", function (ev) {
      if (!leavingPage) return;                                // 初回表示 (persisted=false) では何もしない
      leavingPage = false;
      if (ev && ev.persisted && lastBgmRequest) playBgm(lastBgmRequest);
    });
  }

  // 2026-12-04 ゲームのページを最後に開いていた時刻。酒場 (tavern.html の <head>) が
  //   「ゲームの外から/久しぶりに開かれた = 起動直後」かを見分けるのに使い、起動直後ならタイトル → フィールドマップへ送る。
  //   ⚠ キーは "dragonfighters." の前置詞の外に置く (js/save-slots.js の総なめ = セーブ枠へ混ぜない)。
  //   audio.js は全画面 (ダンジョンも) で読まれるので、ここで 1 か所だけ書く。
  function markGameSeen() { try { localStorage.setItem("dfLastSeenAt", String(Date.now())); } catch (e) {} }
  markGameSeen();
  if (global.addEventListener) {
    global.addEventListener("pagehide", markGameSeen);
    try { setInterval(markGameSeen, 60000); } catch (e) {}
  }

  // ===== Section F2: ナレーション・ボイス (事前生成 mp3 の再生) ==============
  //   VOICEVOX で事前生成した mp3 を fetch→decode→buses.voice で再生。
  //   manifest 未ロード/未生成/file:///未 unlock では全 API が無音 no-op。
  //   ※ 上の BGM 内部関数 stopVoice(vs) とは別物 (playVoiceClip/stopVoiceClip)。
  var voiceManifest = null;   // id -> { category, file, text, speaker, durationSec, hash }
  var voiceBaseDir = "";       // manifest の file に前置するパス (例 "assets/voice/")
  var voiceBufCache = {};      // id -> AudioBuffer (decode 済キャッシュ)
  var voiceFetching = {};      // id -> true (多重 fetch 抑止)
  var currentVoiceSrc = null;  // 再生中の BufferSource (新ナレ開始時に停止)

  function loadVoiceManifest(url, baseDir) {
    if (PEN_NARRATION) return;   // #73 manifest を読まない ⇒ playVoice / getVoiceDuration / preloadVoice が揃って no-op
    if (typeof fetch !== "function" || !url) return;
    voiceBaseDir = baseDir || "";
    try {
      fetch(url)
        .then(function (r) { return (r && r.ok) ? r.json() : null; })
        .then(function (j) { if (j && typeof j === "object") voiceManifest = j; })
        .catch(function () {});   // file:// や未生成は握り潰し → ボイス無効のまま続行
    } catch (e) {}
  }

  function stopVoiceClip() {
    if (currentVoiceSrc) {
      try { currentVoiceSrc.stop(); } catch (e) {}
      try { currentVoiceSrc.disconnect(); } catch (e2) {}
      currentVoiceSrc = null;
    }
  }

  function startVoiceBuffer(buf) {
    if (!buf || !ensureContext() || !buses) return;
    stopVoiceClip();
    try {
      var src = ctx.createBufferSource();
      src.buffer = buf;
      src.connect(buses.voice);
      src.onended = function () { if (currentVoiceSrc === src) { currentVoiceSrc = null; unduck(); } };
      src.start(0);
      currentVoiceSrc = src;
      duckForVoice();                 // 発話中は SFX/UI を控えめに (整音感)
    } catch (e) {}
  }

  function playVoiceClip(id) {
    if (!id || !voiceManifest) return;
    if (!ensureContext() || !unlocked) return;
    var entry = voiceManifest[id];
    if (!entry || !entry.file) return;
    if (voiceBufCache[id]) { startVoiceBuffer(voiceBufCache[id]); return; }
    if (voiceFetching[id] || typeof fetch !== "function") return;
    voiceFetching[id] = true;
    var url = voiceBaseDir + entry.file;
    try {
      fetch(url)
        .then(function (r) { if (!r || !r.ok) throw new Error("voice 404: " + url); return r.arrayBuffer(); })
        .then(function (ab) { return ctx.decodeAudioData(ab); })
        .then(function (buf) { voiceBufCache[id] = buf; voiceFetching[id] = false; startVoiceBuffer(buf); })
        .catch(function () { voiceFetching[id] = false; });
    } catch (e) { voiceFetching[id] = false; }
  }

  // 指定 id 群を事前に fetch+decode して voiceBufCache に載せる (再生遅延ゼロ化)。
  // 成功/失敗どちらでも resolve するので呼び元は固まらない。decode は suspended でも可。
  function preloadVoiceClips(ids) {
    if (!ids || !ids.length || !voiceManifest || !ensureContext() || typeof fetch !== "function") {
      return Promise.resolve();
    }
    return Promise.all(ids.map(function (id) {
      return new Promise(function (resolve) {
        if (!id || voiceBufCache[id]) return resolve();
        var entry = voiceManifest[id];
        if (!entry || !entry.file) return resolve();
        if (voiceFetching[id]) return resolve();   // playVoiceClip と多重 fetch 抑止を共有
        voiceFetching[id] = true;
        try {
          fetch(voiceBaseDir + entry.file)
            .then(function (r) { if (!r || !r.ok) throw new Error("voice 404"); return r.arrayBuffer(); })
            .then(function (ab) { return ctx.decodeAudioData(ab); })
            .then(function (buf) { voiceBufCache[id] = buf; voiceFetching[id] = false; resolve(); })
            .catch(function () { voiceFetching[id] = false; resolve(); });
        } catch (e) { voiceFetching[id] = false; resolve(); }
      });
    })).then(function () {});
  }

  // クリップ尺(秒)。ミュート/音量0 のときは 0 を返し、呼び元をテキストペースへ落とす。
  // decode 済なら正確な buffer.duration、未 decode なら manifest の durationSec を返す。
  function getVoiceDuration(id) {
    if (!id) return 0;
    try {
      var s = GameSettings.get();
      if (s.muted || s.voice === 0) return 0;
    } catch (e) {}
    if (voiceBufCache[id] && typeof voiceBufCache[id].duration === "number") return voiceBufCache[id].duration;
    var entry = voiceManifest && voiceManifest[id];
    return (entry && typeof entry.durationSec === "number") ? entry.durationSec : 0;
  }

  // ===== Section F2: ファイルSFX (サンプル素材。manifest 未生成時は合成へフォールバック) =====
  //   voice 実装をミラー。assets/sfx/sfx-manifest.json が無ければ全 API が合成音にフォールバック。
  var sfxManifest = null;      // id -> { files:[rel...], volume, pitchVar, bus, loop, loopStart, loopEndOffset, flicker, preload }
  var sfxBaseDir = "";
  var sfxBufCache = {};        // (baseDir+file) -> AudioBuffer
  var sfxFetching = {};        // (baseDir+file) -> true (多重 fetch 抑止)
  var sfxLoops = {};           // id -> { src, gain, base, timer } (再生中ループ)

  function loadSfxManifest(url, baseDir) {
    if (typeof fetch !== "function" || !url) return;
    sfxManifestRequested = true;   // 2026-12-04 prepareSteps が二重に読まないように
    sfxBaseDir = baseDir || "";
    try {
      fetch(url)
        .then(function (r) { return (r && r.ok) ? r.json() : null; })
        .then(function (j) { if (j && typeof j === "object") { sfxManifest = j; eagerPreloadSfx(); } })
        .catch(function () {});   // 未生成/file:// は握り潰し → 合成音のまま続行
    } catch (e) {}
  }
  function sfxFetchBuf(file) {   // decode 済 buffer を resolve (失敗/未 unlock は null)
    var url = sfxBaseDir + file;
    if (sfxBufCache[url]) return Promise.resolve(sfxBufCache[url]);
    if (typeof fetch !== "function" || !ensureContext()) return Promise.resolve(null);
    if (sfxFetching[url]) return Promise.resolve(null);
    sfxFetching[url] = true;
    return fetch(url)
      .then(function (r) { if (!r || !r.ok) throw new Error("sfx 404: " + url); return r.arrayBuffer(); })
      .then(function (ab) { return ctx.decodeAudioData(ab); })
      .then(function (buf) { sfxBufCache[url] = buf; sfxFetching[url] = false; return buf; })
      .catch(function () { sfxFetching[url] = false; return null; });
  }
  function eagerPreloadSfx() {
    if (!sfxManifest) return;
    for (var id in sfxManifest) {
      var def = sfxManifest[id];
      if (def && def.preload === "eager" && def.files) for (var i = 0; i < def.files.length; i++) sfxFetchBuf(def.files[i]);
    }
  }
  function preloadSfx(ids) {
    if (!sfxManifest || !ids || !ids.length) return Promise.resolve();
    var jobs = [];
    for (var i = 0; i < ids.length; i++) {
      var def = sfxManifest[ids[i]];
      if (def && def.files) for (var j = 0; j < def.files.length; j++) jobs.push(sfxFetchBuf(def.files[j]));
    }
    return Promise.all(jobs).then(function () {});
  }
  // サンプル素材で1発再生。未ロード/未存在/ループ定義は false を返し、呼び元が合成へ落ちる。
  function playSampled(name, opts) {
    if (!sfxManifest || !buses) return false;
    if (name === "narration" && !(PEN_NARRATION && PEN_SAMPLE)) return false;   // #74 撤退の腕では録音を鳴らさない (罠B)
    var def = sfxManifest[name];
    if (!def || !def.files || !def.files.length || def.loop) return false;
    var file = def.files[(Math.random() * def.files.length) | 0];
    var buf = sfxBufCache[sfxBaseDir + file];
    if (!buf) { sfxFetchBuf(file); return false; }   // 初回は fetch だけ→今回は合成へ(遅延ゼロ)。次回からサンプル
    try {
      var src = ctx.createBufferSource(); src.buffer = buf;
      var pv = (def.pitchVar != null) ? def.pitchVar : 0;
      src.playbackRate.value = 1 + (Math.random() * 2 - 1) * pv;
      var g = ctx.createGain();
      g.gain.value = (def.volume != null ? def.volume : 1) * (1 + (Math.random() * 2 - 1) * 0.08);
      var route = (name === "narration") ? buses.voice                            // #74 「語り 音量」を通す (罠A)
        : ((def.bus === "ui" || name === "button") ? buses.ui : buses.sfx);
      src.connect(g); g.connect(route);
      src.onended = function () { try { src.disconnect(); g.disconnect(); } catch (e) {} };
      src.start(0);
    } catch (e) { return false; }
    return true;
  }
  function playLoop(name) {       // 火/環境音などのシームレスループ (B-4)
    if (!sfxManifest || !ensureContext() || !unlocked || !buses) return;
    var def = sfxManifest[name];
    if (!def || !def.files || !def.files.length || !def.loop || sfxLoops[name]) return;
    sfxLoops[name] = { pending: true };   // 二重起動防止
    sfxFetchBuf(def.files[0]).then(function (buf) {
      if (!buf || !sfxLoops[name]) { delete sfxLoops[name]; return; }
      try {
        var src = ctx.createBufferSource(); src.buffer = buf; src.loop = true;
        if (def.loopStart != null) src.loopStart = def.loopStart;
        src.loopEnd = buf.duration - (def.loopEndOffset != null ? def.loopEndOffset : 0);
        var g = ctx.createGain(); var base = (def.volume != null ? def.volume : 0.6);
        g.gain.value = 0.0001; g.connect(buses.sfx); src.connect(g); src.start(0);
        g.gain.linearRampToValueAtTime(base, ctx.currentTime + 0.6);   // フェードイン
        var rec = { src: src, gain: g, base: base, timer: null };
        if (def.flicker) {                                              // メラメラ感 (gainをゆっくり揺らす)
          var f = def.flicker, lo = (f.min != null ? f.min : 0.7), hi = (f.max != null ? f.max : 1.0), per = (f.period != null ? f.period : 2.5);
          rec.timer = setInterval(function () {
            try { g.gain.setTargetAtTime(base * (lo + Math.random() * (hi - lo)), ctx.currentTime, per * 0.4); } catch (e) {}
          }, per * 1000);
        }
        sfxLoops[name] = rec;
      } catch (e) { delete sfxLoops[name]; }
    });
  }
  function stopLoop(name) {
    var L = sfxLoops[name]; if (!L) return;
    delete sfxLoops[name];
    if (L.pending) return;
    try { if (L.timer) clearInterval(L.timer); } catch (e) {}
    try { L.gain.gain.cancelScheduledValues(ctx.currentTime); L.gain.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.15); } catch (e) {}
    var s = L.src; setTimeout(function () { try { s.stop(); s.disconnect(); } catch (e) {} }, 500);
  }

  // ===== Section F3: 足音 (2026-12-04) =========================================
  //   素材 = assets/sfx/move/step_{grass,wood,stone}_1..4.mp3 (Kenney Impact Sounds・CC0)。
  //   ⚠ 乱数を引かない (playSampled は Math.random を使うので通さない)。テイクは順番に回し、
  //     左右の足で再生速度を 1.0 / 0.94 と交互にする = 同じ歩き方なら毎回同じ鳴り方。
  //   town / world は SFX の台帳を読まないページなので、prepareSteps() が台帳を読む (読み済みなら何もしない)。
  var STEP_IDS = { grass: "step_grass", wood: "step_wood", stone: "step_stone" };
  var STEP_MIN_GAP_MS = 120;                    // これより詰まった足音は鳴らさない (重なり防止)
  var stepState = { take: 0, foot: 0, lastAt: 0, played: 0, skipped: 0, lastId: null, lastFile: null, lastRate: null };
  var sfxManifestRequested = false;
  function prepareSteps() {
    if (!FOOTSTEP) return false;
    if (!sfxManifest && !sfxManifestRequested) {
      sfxManifestRequested = true;
      loadSfxManifest("assets/sfx/sfx-manifest.json", "assets/sfx/");   // 読み終わると eager 指定の足音も読み込まれる
    }
    return true;
  }
  function playStep(surface) {
    if (!FOOTSTEP) return false;
    if (!sfxManifest) { prepareSteps(); stepState.skipped++; return false; }
    if (!ensureContext() || !unlocked || !buses) { stepState.skipped++; return false; }
    var id = STEP_IDS[surface] || STEP_IDS.grass;
    var def = sfxManifest[id];
    if (!def || !def.files || !def.files.length) { stepState.skipped++; return false; }
    var now = Date.now();
    if (now - stepState.lastAt < STEP_MIN_GAP_MS) { stepState.skipped++; return false; }
    var file = def.files[stepState.take % def.files.length];
    var buf = sfxBufCache[sfxBaseDir + file];
    stepState.take++;
    if (!buf) { sfxFetchBuf(file); stepState.skipped++; return false; }   // 読み込み前は今回だけ無音
    var rate = (stepState.foot % 2 === 0) ? 1.0 : 0.94;
    stepState.foot++;
    try {
      var src = ctx.createBufferSource(); src.buffer = buf;
      src.playbackRate.value = rate;
      var g = ctx.createGain(); g.gain.value = (def.volume != null ? def.volume : 0.45);
      src.connect(g); g.connect(buses.sfx);
      src.onended = function () { try { src.disconnect(); g.disconnect(); } catch (e) {} };
      src.start(0);
    } catch (e) { stepState.skipped++; return false; }
    stepState.lastAt = now; stepState.played++;
    stepState.lastId = id; stepState.lastFile = file; stepState.lastRate = rate;
    return true;
  }

  // ===== Section G: Public API ==============================================
  // サンプル素材があれば優先、無ければ合成 recipe を再生ごとゆらぎ付きで発音。
  function playSfx(name, opts) {
    if (!ensureContext() || !unlocked) return;
    opts = opts || {};
    if (playSampled(name, opts)) return;                       // サンプル素材があれば優先
    var recipe = SFX[name] || SFX[SFX_ALIAS[name]]; if (!recipe) return;
    var isUi = (name === "button" || name === "narration");
    var route = (PEN_NARRATION && name === "narration") ? buses.voice : (isUi ? buses.ui : buses.sfx);   // #73
    var pv = (SFX_VAR[name] != null) ? SFX_VAR[name] : (isUi ? 0 : 0.04);
    var pp = _sfxPitch, pg = _sfxGain;
    _sfxPitch = 1 + (Math.random() * 2 - 1) * pv;              // ピッチ ±pv
    _sfxGain = isUi ? 1 : (1 + (Math.random() * 2 - 1) * 0.08); // 音量 ±8% (UIは固定)
    try { recipe(ctx, route, ctx.currentTime, opts); } catch (e) {}
    _sfxPitch = pp; _sfxGain = pg;
  }
  // 時間差レイヤリング (例: スイング→ヒットの2層)。steps = [{id, delay(秒), opts}]
  function playLayered(steps) {
    if (!steps || !steps.length) return;
    for (var i = 0; i < steps.length; i++) {
      (function (s) {
        if (!s || !s.id) return;
        var dly = s.delay || 0;
        if (dly <= 0) playSfx(s.id, s.opts);
        else setTimeout(function () { playSfx(s.id, s.opts); }, dly * 1000);
      })(steps[i]);
    }
  }
  function playJingle(name) {
    if (!ensureContext() || !unlocked) return;
    var j = JINGLES[name]; if (!j) return;
    stopBgm();
    try { j(ctx, buses.bgm, ctx.currentTime); } catch (e) {}
  }

  // ===== Section H: offline テストフック =====================================
  function renderOffline(name, opts, seconds) {
    var OAC = global.OfflineAudioContext || global.webkitOfflineAudioContext;
    if (!OAC) return Promise.reject(new Error("no OfflineAudioContext"));
    var recipe = SFX[name] || SFX[SFX_ALIAS[name]] || JINGLES[name];
    if (!recipe) return Promise.reject(new Error("unknown sound: " + name));
    opts = opts || {};
    var sr = 44100, sec = seconds || 1.2;
    var oac = new OAC(1, Math.ceil(sr * sec), sr);
    var g = oac.createGain(); g.gain.value = 1; g.connect(oac.destination);
    var pp = _sfxPitch, pg = _sfxGain;                          // opts.pitch/opts.gain でゆらぎを再現可能に(検証用)
    if (opts.pitch != null) _sfxPitch = opts.pitch;
    if (opts.gain != null) _sfxGain = opts.gain;
    try { recipe(oac, g, 0, opts); } catch (e) { _sfxPitch = pp; _sfxGain = pg; return Promise.reject(e); }
    _sfxPitch = pp; _sfxGain = pg;
    return oac.startRendering().then(function (buf) { return buf.getChannelData(0); });
  }
  // BGM トラックをオフラインレンダー (メタル歪み検証用)。opts.dist で歪み量を上書き可 (ON/OFF 比較)。
  function renderBgmOffline(name, seconds, opts) {
    var OAC = global.OfflineAudioContext || global.webkitOfflineAudioContext;
    if (!OAC) return Promise.reject(new Error("no OfflineAudioContext"));
    var tr = TRACKS[name]; if (!tr) return Promise.reject(new Error("unknown track: " + name));
    opts = opts || {};
    if (opts.dist != null) { var o = {}; for (var k in tr) o[k] = tr[k]; o.dist = opts.dist; tr = o; } // 非破壊オーバーライド
    tr.loop = (tr.lead && tr.lead.length) || 16;
    var sr = 44100, sec = seconds || 4.0;
    var oac = new OAC(1, Math.ceil(sr * sec), sr);
    var out = oac.createGain(); out.gain.value = 1.0; out.connect(oac.destination);
    var vs = { track: tr, gain: out, guitar: buildGuitarChain(oac, tr, out), stepIndex: 0 };
    var sd = 60 / tr.bpm / tr.stepsPerBeat;
    var n = Math.ceil(sec / sd) + 1;
    for (var s = 0; s < n; s++) { scheduleStep(vs, s * sd, oac); vs.stepIndex++; }
    return oac.startRendering().then(function (buf) { return buf.getChannelData(0); });
  }

  // ===== Section I: 設定メニュー UI (両ページ共通・self-contained) ===========
  var _settingsEl = null;
  function btnCss() { return "font-family:inherit;background:#7a5a2a;color:#f3e6c8;border:1px solid #8b6914;border-radius:4px;padding:8px 16px;font-size:14px;cursor:pointer;"; }
  function rowEl(labelText, control) {
    var r = document.createElement("div");
    r.style.cssText = "display:flex;align-items:center;gap:12px;margin:10px 0;";
    var l = document.createElement("div");
    l.textContent = labelText; l.style.cssText = "font-size:14px;color:#5a4516;min-width:104px;";
    r.appendChild(l); r.appendChild(control); return r;
  }
  function volRow(label, getv, setv) {
    var valEl = document.createElement("span"); valEl.style.cssText = "min-width:38px;text-align:right;font-size:13px;color:#5a4516;";
    function upd(v) { valEl.textContent = Math.round(v * 100) + "%"; }
    var sl = document.createElement("input");
    sl.type = "range"; sl.min = "0"; sl.max = "100"; sl.value = String(Math.round(getv() * 100));
    sl.style.cssText = "flex:1;cursor:pointer;";
    sl.addEventListener("input", function () { var v = (+sl.value) / 100; setv(v); upd(v); });
    upd(getv());
    var wrap = document.createElement("div"); wrap.style.cssText = "display:flex;flex:1;align-items:center;gap:8px;";
    wrap.appendChild(sl); wrap.appendChild(valEl);
    return rowEl(label, wrap);
  }
  // 設定モーダルの追加セクション。ページ側 (tavern.html 等) が registerSettingsExtra で差し込む。
  // 登録しないページ (index.html = 潜行中) には出ないので、「潜行中に記録消去 UI が出る」事故が構造的に起きない。
  var _settingsExtras = [];
  var _settingsCleanup = [];   // モーダルを閉じる時に必ず走らせる後始末 (追加セクションが握るタイマー等)
  function registerSettingsExtra(fn) {
    if (typeof fn === "function" && _settingsExtras.indexOf(fn) < 0) _settingsExtras.push(fn);
  }
  function closeSettings() {
    // ⚠ 先に後始末。追加セクションの setTimeout が残ると detached ノードを掴み続ける。
    for (var i = 0; i < _settingsCleanup.length; i++) { try { _settingsCleanup[i](); } catch (e) {} }
    _settingsCleanup.length = 0;
    if (_settingsEl && _settingsEl.parentNode) _settingsEl.parentNode.removeChild(_settingsEl);
    _settingsEl = null;
  }
  function openSettings() {
    unlock();
    if (_settingsEl) { closeSettings(); return; }
    if (typeof document === "undefined") return;
    var s = GameSettings.get();
    var ov = document.createElement("div");
    ov.id = "gameSettingsOverlay";
    ov.style.cssText = "position:fixed;inset:0;z-index:99999;display:flex;align-items:center;justify-content:center;background:rgba(4,6,10,0.72);";
    ov.addEventListener("click", function (e) { if (e.target === ov) closeSettings(); });
    var box = document.createElement("div");
    box.style.cssText = "width:min(420px,92vw);background:linear-gradient(135deg,#f1e2bb,#e9d49a 55%,#d8bc7e);color:#3a2a12;border:3px double #8b6914;border-radius:6px;box-shadow:0 0 28px rgba(0,0,0,0.85);padding:18px 22px;font-family:'MedievalSharp','Cinzel',serif;";
    box.addEventListener("click", function (e) { e.stopPropagation(); });
    var h = document.createElement("div");
    h.textContent = "⚙ 設定";
    h.style.cssText = "font-size:20px;font-weight:bold;color:#7a5a14;text-align:center;border-bottom:1px solid rgba(139,105,20,0.4);padding-bottom:8px;margin-bottom:12px;";
    box.appendChild(h);
    box.appendChild(volRow("マスター音量", function () { return GameSettings.get().master; }, function (v) { GameAudio.setMasterVolume(v); }));
    box.appendChild(volRow("BGM 音量", function () { return GameSettings.get().bgm; }, function (v) { GameAudio.setBgmVolume(v); }));
    box.appendChild(volRow("効果音 音量", function () { return GameSettings.get().sfx; }, function (v) { GameAudio.setSfxVolume(v); }));
    box.appendChild(volRow(PEN_NARRATION ? "語り 音量" : "ボイス音量", function () { return GameSettings.get().voice; }, function (v) { GameAudio.setVoiceVolume(v); }));
    // ミュート
    var mk = document.createElement("label"); mk.style.cssText = "display:flex;align-items:center;gap:8px;cursor:pointer;font-size:14px;";
    var cb = document.createElement("input"); cb.type = "checkbox"; cb.checked = !!s.muted;
    cb.addEventListener("change", function () { GameAudio.setMute(cb.checked); });
    var mt = document.createElement("span"); mt.textContent = "ミュート";
    mk.appendChild(cb); mk.appendChild(mt);
    box.appendChild(rowEl("音を消す", mk));
    // 画面シェイク (打撃の重み: crit/ボス撃破/大呪文で画面が揺れる)。reduced-motion 環境では index 側が自動でOFF判定。
    var skk = document.createElement("label"); skk.style.cssText = "display:flex;align-items:center;gap:8px;cursor:pointer;font-size:14px;";
    var cbsk = document.createElement("input"); cbsk.type = "checkbox"; cbsk.checked = (s.screenShake !== false);
    cbsk.addEventListener("change", function () { GameSettings.patch({ screenShake: cbsk.checked }); });
    var skt = document.createElement("span"); skt.textContent = "画面シェイク";
    skk.appendChild(cbsk); skk.appendChild(skt);
    box.appendChild(rowEl("演出", skk));
    // 文字送り速度 (右=速=低ms)。0..100 ↔ ms 120..10
    var tsVal = document.createElement("span"); tsVal.style.cssText = "min-width:54px;text-align:right;font-size:12px;color:#5a4516;";
    function msToPct(ms) { return Math.round((120 - ms) / 110 * 100); }
    function pctToMs(p) { return Math.max(0, Math.round(120 - p / 100 * 110)); }
    function tsupd(ms) { tsVal.textContent = ms <= 10 ? "最速" : (ms + "ms"); }
    var ts = document.createElement("input"); ts.type = "range"; ts.min = "0"; ts.max = "100";
    ts.value = String(msToPct(s.textSpeed)); ts.style.cssText = "flex:1;cursor:pointer;";
    ts.addEventListener("input", function () { var ms = pctToMs(+ts.value); GameSettings.patch({ textSpeed: ms }); GameAudio.applySettings(); tsupd(ms); });
    tsupd(s.textSpeed);
    var tswrap = document.createElement("div"); tswrap.style.cssText = "display:flex;flex:1;align-items:center;gap:8px;";
    tswrap.appendChild(ts); tswrap.appendChild(tsVal);
    box.appendChild(rowEl("文字送り速度", tswrap));
    // ボタン
    var bar = document.createElement("div"); bar.style.cssText = "display:flex;gap:10px;justify-content:space-between;margin-top:16px;";
    var test = document.createElement("button"); test.textContent = "試聴 ▶"; test.style.cssText = btnCss();
    test.addEventListener("click", function () { unlock(); playSfx("heal"); });
    var closeB = document.createElement("button"); closeB.textContent = "閉じる"; closeB.style.cssText = btnCss();
    closeB.addEventListener("click", closeSettings);
    bar.appendChild(test); bar.appendChild(closeB);
    box.appendChild(bar);
    // ページ側が登録した追加セクション (例: 酒場の『冒険の記録を消す』)。返り値の要素だけを差し込む。
    // ctx.onClose に渡した後始末は closeSettings で必ず実行される。
    for (var xi = 0; xi < _settingsExtras.length; xi++) {
      try {
        var node = _settingsExtras[xi]({
          close:   closeSettings,
          onClose: function (fn) { if (typeof fn === "function") _settingsCleanup.push(fn); },
          btnCss:  btnCss,
          rowEl:   rowEl,
        });
        if (node && node.nodeType === 1) box.appendChild(node);
      } catch (e) {}
    }
    // クレジット表記 (VOICEVOX 利用規約: キャラクター名のクレジット表示が必須)
    var cred = document.createElement("div");
    cred.textContent = "ナレーション音声  VOICEVOX:青山龍星 / 玄野武宏 / 剣崎雌雄 / 九州そら / 麒ヶ島宗麟　｜　BGM  魔王魂 / Wingless Seraph(ユーフルカ) / オリジナル(Web Audio 合成)　｜　効果音  OtoLogic (CC BY 4.0)";
    cred.style.cssText = "margin-top:14px;padding-top:8px;border-top:1px solid rgba(139,105,20,0.3);font-size:11px;color:#6a5418;text-align:center;letter-spacing:0.02em;";
    box.appendChild(cred);
    ov.appendChild(box);
    (document.body || document.documentElement).appendChild(ov);
    _settingsEl = ov;
    var esc = function (e) { if (e.key === "Escape") { closeSettings(); document.removeEventListener("keydown", esc, true); } };
    document.addEventListener("keydown", esc, true);
  }

  var GameAudio = {
    unlock: unlock,
    playSfx: playSfx,
    play: playSfx,                 // playSfx のエイリアス (spec の play(id) 命名)
    playLayered: playLayered,      // 時間差レイヤリング ([{id,delay}])
    playLoop: playLoop,            // ループ音 (火/環境音)
    stopLoop: stopLoop,
    loadSfxManifest: loadSfxManifest,
    preloadSfx: preloadSfx,
    playStep: playStep,            // 2026-12-04 足音 ("grass" | "wood" | "stone")。?footstep=0 で鳴らさない
    prepareSteps: prepareSteps,    // 2026-12-04 足音の素材を読み始める (SFX の台帳を読まないページ用)
    playBgm: playBgm,
    stopBgm: stopBgm,
    preloadBgm: preloadBgmFile,    // 2026-12-04 鳴らさずに読み込みだけ始める (対象はよく使う曲だけ。?bgmpreload=0 で何もしない)
    playJingle: playJingle,
    setMasterVolume: function (v) { GameSettings.patch({ master: v }); applyVolumes(); },
    setBgmVolume: function (v) { GameSettings.patch({ bgm: v }); applyVolumes(); },
    setSfxVolume: function (v) { GameSettings.patch({ sfx: v }); applyVolumes(); },
    setVoiceVolume: function (v) { GameSettings.patch({ voice: v }); applyVolumes(); },
    setMute: function (b) { GameSettings.patch({ muted: !!b }); applyVolumes(); },
    playVoice: playVoiceClip,
    stopVoice: stopVoiceClip,
    preloadVoice: preloadVoiceClips,
    getVoiceDuration: getVoiceDuration,
    loadVoiceManifest: loadVoiceManifest,
    applySettings: function () { GameSettings.reload(); if (buses) applyVolumes(); GameAudio.textSpeed = GameSettings.get().textSpeed; },
    openSettings: openSettings,
    closeSettings: closeSettings,
    registerSettingsExtra: registerSettingsExtra,   // 設定モーダルへページ固有セクションを追加 (追加専用 API)
    isReady: function () { return !!(supported && ctx && unlocked); },
    isSupported: function () { return supported; },
    sfxNames: function () { var a = []; for (var k in SFX) a.push(k); return a; },
    textSpeed: GameSettings.get().textSpeed,
    __renderSfxOffline: renderOffline,
    __renderBgmOffline: renderBgmOffline,
    __bgmRunning: function () { return bgmRunning; },
    /* 今鳴っている合成曲 (経路 B)。unlock() 経由の再生はスパイから見えないので、これで測る (#88 §2-4) */
    __bgmTrack: function () { return { name: bgmState.name, voice: !!bgmState.voice, running: bgmRunning }; },
    /* 今鳴っているファイルBGM(mp3) の状態 (経路 B)。mp3 の読み込み失敗は静かに無音になるだけなので、これで測る */
    __bgmFileState: function () { return { id: bgmFileId, srcId: bgmElSrcId, hasEl: !!bgmEl, paused: bgmEl ? bgmEl.paused : null, node: !!bgmElNode }; },
    /* ファイルBGM(mp3) の登録表 (src が 404 でないかの検証用。表を写経せず実体から引く) */
    __bgmFiles: function () { var a = []; for (var k in BGM_FILES) a.push({ id: k, src: BGM_FILES[k].src, volume: BGM_FILES[k].volume, credit: BGM_FILES[k].credit }); return a; },
    __bgmFileIds: function () { var a = []; for (var k in BGM_FILES) a.push(k); return a; },
    /* 2026-12-04 画面を離れるときの停止の検証用: 最後に頼まれた曲・離れ途中か・停止を直接呼ぶ口 */
    __lastBgmRequest: function () { return lastBgmRequest; },
    __leaveStopOn: function () { return BGM_LEAVE_STOP; },
    __simulateLeave: function () { stopBgmForLeave(); return { file: bgmFileId, voice: !!bgmState.voice, paused: bgmEl ? bgmEl.paused : null }; },
    /* 2026-12-04 曲の先読みの検証用: 読み込み中の曲・読み込み具合 (readyState / 読み込み済みの秒数)・prefetch した曲 */
    __bgmPreloadState: function () {
      var buf = 0;
      try { if (bgmEl && bgmEl.buffered && bgmEl.buffered.length) buf = bgmEl.buffered.end(bgmEl.buffered.length - 1); } catch (e) {}
      var pf = []; for (var k in prefetchedBgm) pf.push(k);
      return { on: BGM_PRELOAD, srcId: bgmElSrcId, playing: bgmFileId, readyState: bgmEl ? bgmEl.readyState : null, bufferedSec: buf, prefetched: pf };
    },
    /* 合成曲の登録表 (表を写経せず実体から引く) */
    __bgmTrackIds: function () { var a = []; for (var k in TRACKS) a.push(k); return a; },
    /* 曲データの読み取り口 (lead の重複検査用・コピーを返す) */
    __bgmTrackLead: function (id) { var t = TRACKS[id]; return t && t.lead ? t.lead.slice() : null; },
    __duckLevel: function () { return _duckLevel; },                 // 検証: 現在の duck 目標値
    __voiceDuckTest: function () { duckForVoice(); return _duckLevel; },  // startVoiceBuffer が呼ぶ duck 経路
    __voiceUnduckTest: function () { unduck(); return _duckLevel; },      // voice onended が呼ぶ unduck 経路
    __sfxManifestLoaded: function () { return !!sfxManifest; },       // 検証: サンプル manifest ロード済か
    /* 2026-12-04 足音の検証用: 鳴らした数・鳴らさなかった数・最後の素材と再生速度・素材の読み込み具合 */
    __stepState: function () {
      var loaded = {};
      for (var s in STEP_IDS) {
        var d = sfxManifest && sfxManifest[STEP_IDS[s]], n = 0;
        if (d && d.files) for (var i = 0; i < d.files.length; i++) if (sfxBufCache[sfxBaseDir + d.files[i]]) n++;
        loaded[s] = n;
      }
      return { on: FOOTSTEP, manifest: !!sfxManifest, played: stepState.played, skipped: stepState.skipped,
               lastId: stepState.lastId, lastFile: stepState.lastFile, lastRate: stepState.lastRate, loaded: loaded };
    },
    __sfxNames: function () { var a = []; for (var k in SFX) a.push(k); return a; },
  };

  global.GameSettings = GameSettings;
  global.GameAudio = GameAudio;
})(typeof window !== "undefined" ? window : this);
