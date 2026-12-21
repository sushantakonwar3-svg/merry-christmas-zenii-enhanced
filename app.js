/* ==========================================================================
   Merry Christmas, Zenii — enhanced edition
   A single-page Three.js winter wonderland.
   ========================================================================== */
(function () {
  'use strict';

  var THREE = window.THREE;
  if (!THREE) {
    var fallback = document.getElementById('intro');
    if (fallback) fallback.insertAdjacentHTML('beforeend', '<p style="position:absolute;bottom:20px;left:20px;color:#ffd58f">The 3D scene could not load in this browser.</p>');
    return;
  }

  // ------------------------------------------------------------------------
  // Small helpers
  // ------------------------------------------------------------------------
  function $(sel, root) { return (root || document).querySelector(sel); }
  function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }
  function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
  function pad2(n) { return (n < 10 ? '0' : '') + n; }
  function icon(id, cls) { return '<svg aria-hidden="true"' + (cls ? ' class="' + cls + '"' : '') + '><use href="#' + id + '"></use></svg>'; }
  function easeOutCubic(t) { t = clamp(t, 0, 1); return 1 - Math.pow(1 - t, 3); }
  function easeInCubic(t) { t = clamp(t, 0, 1); return t * t * t; }
  function easeOutBack(t) { t = clamp(t, 0, 1); var c1 = 1.4, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); }
  function hexCss(hex) { return '#' + ('000000' + hex.toString(16)).slice(-6); }
  function isSmallScreen() { return window.innerWidth <= 860; }
  function reducedMotion() { return window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches; }

  // ------------------------------------------------------------------------
  // DOM shortcuts
  // ------------------------------------------------------------------------
  var body = document.body;
  var sceneEl = $('#scene');
  var storyEl = $('#story');
  var storyBodyEl = $('#story-body');
  var toastEl = $('#toast');
  var soundBtn = $('#sound-toggle');
  var dockEl = $('#dock');
  var dockHugBtn = $('#dock-hug');
  var letterModal = $('#letter-modal');
  var letterContentEl = $('#letter-content');
  var letterNextBtn = $('#letter-next');
  var letterPrevBtn = $('#letter-prev');
  var letterCloseBtn = $('#letter-close');
  var letterDotsEl = $('#letter-dots');
  var deckModal = $('#deck-modal');
  var deckImg = $('#deck-img');
  var deckCountEl = $('#deck-count');
  var deckNextBtn = $('#deck-next');
  var deckPrevBtn = $('#deck-prev');
  var deckCloseBtn = $('#deck-close');
  var deckDotsEl = $('#deck-dots');
  var deckStage = $('#deck-stage');
  var deckFullLink = $('#deck-full');

  // ------------------------------------------------------------------------
  // Toast
  // ------------------------------------------------------------------------
  var toastTimer = null;
  function showToast(msg, ms) {
    if (!toastEl) return;
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toastEl.classList.remove('show'); }, ms || 3200);
  }

  // ------------------------------------------------------------------------
  // Sound: chimes, a soft synth fallback, and the original song if allowed
  // ------------------------------------------------------------------------
  var audioCtx = null;
  var soundOn = false;
  var bgmPlayer = null;
  var bgmReady = false;
  var bgmBlocked = false;
  var ytPlaying = false;
  var BGM_VOL = 26;
  var lullabyPlaying = false;
  var isHugging = false;
  var hugNodes = null;
  var ambient = null;

  function ensureAudio() {
    try {
      if (!audioCtx) {
        var AC = window.AudioContext || window.webkitAudioContext;
        if (AC) audioCtx = new AC();
      }
      if (audioCtx && audioCtx.state === 'suspended') {
        var p = audioCtx.resume();
        if (p && p.catch) p.catch(function () {});
      }
    } catch (e) {}
  }

  function playChime(freq, duration, vol, type) {
    if (!soundOn) return;
    ensureAudio();
    if (!audioCtx) return;
    try {
      var now = audioCtx.currentTime;
      var d = duration || 1.1;
      var osc = audioCtx.createOscillator();
      var osc2 = audioCtx.createOscillator();
      var gain = audioCtx.createGain();
      var g2 = audioCtx.createGain();
      osc.type = type || 'sine';
      osc2.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now);
      osc2.frequency.setValueAtTime(freq * 2, now);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(vol || 0.1, now + 0.025);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + d);
      g2.gain.value = 0.2;
      osc.connect(gain);
      osc2.connect(g2);
      g2.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start(now);
      osc2.start(now);
      osc.stop(now + d + 0.06);
      osc2.stop(now + d + 0.06);
    } catch (e) {}
  }

  function playArpeggio(notes, stepMs) {
    notes.forEach(function (n, i) {
      setTimeout(function () { playChime(n, 1.35, 0.09, 'sine'); }, i * (stepMs || 90));
    });
  }

  function startHugChord() {
    if (!soundOn) return;
    ensureAudio();
    if (!audioCtx || hugNodes) return;
    try {
      var now = audioCtx.currentTime;
      var master = audioCtx.createGain();
      master.gain.setValueAtTime(0.0001, now);
      master.gain.linearRampToValueAtTime(0.085, now + 0.5);
      master.connect(audioCtx.destination);
      var freqs = [261.63, 329.63, 392.0, 493.88, 523.25];
      var oscs = freqs.map(function (f) {
        var o = audioCtx.createOscillator();
        o.type = 'sine';
        o.frequency.value = f;
        o.connect(master);
        o.start(now);
        return o;
      });
      hugNodes = { master: master, oscs: oscs, ctx: audioCtx };
    } catch (e) {}
  }

  function stopHugChord() {
    if (!hugNodes) return;
    var old = hugNodes;
    hugNodes = null;
    try {
      var ctx = old.ctx || audioCtx;
      if (!ctx) return;
      var now = ctx.currentTime;
      old.master.gain.cancelScheduledValues(now);
      old.master.gain.setValueAtTime(Math.max(0.0001, old.master.gain.value), now);
      old.master.gain.exponentialRampToValueAtTime(0.0001, now + 0.4);
      setTimeout(function () {
        old.oscs.forEach(function (o) { try { o.stop(); } catch (e) {} });
      }, 460);
    } catch (e) {}
  }

  function updateAmbient() {
    if (!ambient || !audioCtx) return;
    var target = 0;
    if (soundOn) {
      if (lullabyPlaying) target = 0;
      else if (ytPlaying) target = 0.005;
      else if (isHugging) target = 0.014;
      else target = 0.042;
    }
    try { ambient.master.gain.setTargetAtTime(target, audioCtx.currentTime, 0.55); } catch (e) {}
  }

  function startAmbient() {
    ensureAudio();
    if (!audioCtx) return;
    if (!ambient) {
      try {
        var master = audioCtx.createGain();
        master.gain.value = 0;
        master.connect(audioCtx.destination);
        var filter = audioCtx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.value = 850;
        filter.Q.value = 0.4;
        filter.connect(master);
        var chords = [
          [130.81, 164.81, 196.0, 261.63],
          [110.0, 130.81, 164.81, 246.94],
          [87.31, 130.81, 174.61, 220.0],
          [98.0, 146.83, 196.0, 246.94]
        ];
        var oscs = chords[0].map(function (f) {
          var o = audioCtx.createOscillator();
          var g = audioCtx.createGain();
          o.type = 'sine';
          o.frequency.value = f;
          g.gain.value = 0.19;
          o.connect(g);
          g.connect(filter);
          o.start();
          return o;
        });
        ambient = { master: master, filter: filter, oscs: oscs, index: 0, chords: chords };
        ambient.timer = setInterval(function () {
          if (!audioCtx || !ambient) return;
          ambient.index = (ambient.index + 1) % ambient.chords.length;
          var chord = ambient.chords[ambient.index];
          ambient.oscs.forEach(function (o, i) {
            try { o.frequency.linearRampToValueAtTime(chord[i], audioCtx.currentTime + 2.2); } catch (e) {}
          });
        }, 5200);
      } catch (e) { ambient = null; }
    }
    updateAmbient();
  }

  function initYT() {
    if (bgmPlayer || !window.YT || !window.YT.Player) return;
    try {
      bgmPlayer = new window.YT.Player('yt-bgm', {
        width: '1',
        height: '1',
        videoId: 'TbjbZFqLEtw',
        playerVars: { autoplay: 0, loop: 1, playlist: 'TbjbZFqLEtw', controls: 0, playsinline: 1, rel: 0, disablekb: 1, fs: 0, modestbranding: 1 },
        events: {
          onReady: function (e) {
            bgmReady = true;
            try { e.target.setVolume(isHugging ? 10 : BGM_VOL); } catch (err) {}
            if (soundOn && !lullabyPlaying && !bgmBlocked) {
              try { e.target.playVideo(); } catch (err) {}
            }
            updateAmbient();
          },
          onStateChange: function (e) {
            if (!window.YT || !window.YT.PlayerState) return;
            if (e.data === window.YT.PlayerState.PLAYING) ytPlaying = true;
            else if (e.data === window.YT.PlayerState.PAUSED || e.data === window.YT.PlayerState.ENDED || e.data === window.YT.PlayerState.CUED || e.data === window.YT.PlayerState.UNSTARTED) ytPlaying = false;
            updateAmbient();
          },
          onError: function () {
            bgmBlocked = true;
            ytPlaying = false;
            updateAmbient();
          }
        }
      });
    } catch (e) { bgmPlayer = null; }
  }
  window.onYouTubeIframeAPIReady = function () { initYT(); initHerSong(); };
  if (window.YT && window.YT.Player) { initYT(); initHerSong(); }

  function startBgm() {
    if (!soundOn || !bgmReady || !bgmPlayer || bgmBlocked || lullabyPlaying) return;
    try {
      bgmPlayer.setVolume(isHugging ? 10 : BGM_VOL);
      bgmPlayer.playVideo();
    } catch (e) {}
  }
  function pauseBgm() {
    if (bgmReady && bgmPlayer) {
      try { bgmPlayer.pauseVideo(); } catch (e) {}
    }
  }
  function setBgmVolume(v) {
    if (bgmReady && bgmPlayer && !bgmBlocked) {
      try { bgmPlayer.setVolume(v); } catch (e) {}
    }
  }

  function setSound(on) {
    soundOn = !!on;
    body.classList.toggle('sound-on', soundOn);
    if (soundBtn) {
      soundBtn.setAttribute('aria-pressed', soundOn ? 'true' : 'false');
      soundBtn.setAttribute('aria-label', soundOn ? 'Turn sound off' : 'Turn sound on');
    }
    if (soundOn) {
      ensureAudio();
      startAmbient();
      if (isHugging) {
        startHugChord();
        startHugHeartbeat();
      }
      if (!lullabyPlaying) startBgm();
    } else {
      pauseBgm();
      pauseHerSong(false);
      stopHugChord();
      stopHugHeartbeat();
    }
    updateAmbient();
  }

  if (soundBtn) {
    soundBtn.addEventListener('click', function (e) {
      e.stopPropagation();
      setSound(!soundOn);
    });
  }

  // ------------------------------------------------------------------------
  // Canvas texture helpers
  // ------------------------------------------------------------------------
  function drawRoundRect(ctx, x, y, w, h, r) {
    var rad = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + rad, y);
    ctx.lineTo(x + w - rad, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
    ctx.lineTo(x + w, y + h - rad);
    ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
    ctx.lineTo(x + rad, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
    ctx.lineTo(x, y + rad);
    ctx.quadraticCurveTo(x, y, x + rad, y);
    ctx.closePath();
  }

  function makeGlowTexture(c0, c1, c2, c3) {
    var c = document.createElement('canvas');
    c.width = c.height = 128;
    var x = c.getContext('2d');
    var g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, c0 || 'rgba(255,255,255,1)');
    g.addColorStop(0.22, c1 || 'rgba(255,228,176,.8)');
    g.addColorStop(0.55, c2 || 'rgba(255,185,120,.25)');
    g.addColorStop(1, c3 || 'rgba(255,170,110,0)');
    x.fillStyle = g;
    x.fillRect(0, 0, 128, 128);
    var t = new THREE.CanvasTexture(c);
    t.needsUpdate = true;
    return t;
  }

  function makeLabelTexture(text, opts) {
    opts = opts || {};
    var c = document.createElement('canvas');
    c.width = 768; c.height = 160;
    var x = c.getContext('2d');
    drawRoundRect(x, 10, 12, 748, 136, 68);
    var g = x.createLinearGradient(0, 10, 0, 150);
    if (opts.rose) { g.addColorStop(0, 'rgba(74,27,54,.93)'); g.addColorStop(1, 'rgba(25,15,46,.94)'); }
    else { g.addColorStop(0, 'rgba(22,32,64,.93)'); g.addColorStop(1, 'rgba(8,12,30,.95)'); }
    x.fillStyle = g;
    x.fill();
    x.lineWidth = 4;
    x.strokeStyle = opts.border || 'rgba(255,222,160,.74)';
    x.stroke();
    x.font = '700 46px Manrope, system-ui, sans-serif';
    x.textBaseline = 'middle';
    x.textAlign = 'left';
    var tw = x.measureText(text).width;
    var total = tw + 64;
    var sx = (768 - total) / 2;
    x.fillStyle = opts.accent || '#ffd88f';
    x.beginPath();
    x.arc(sx + 16, 82, 11, 0, Math.PI * 2);
    x.fill();
    x.fillStyle = opts.text || '#fff2dc';
    x.fillText(text, sx + 46, 85, 666);
    var t = new THREE.CanvasTexture(c);
    t.encoding = THREE.sRGBEncoding;
    t.anisotropy = 4;
    return t;
  }

  function makeTagTexture() {
    var c = document.createElement('canvas');
    c.width = 512; c.height = 280;
    var x = c.getContext('2d');
    drawRoundRect(x, 12, 12, 488, 256, 34);
    var g = x.createLinearGradient(0, 0, 512, 280);
    g.addColorStop(0, '#fff7e6');
    g.addColorStop(1, '#efd9b5');
    x.fillStyle = g;
    x.fill();
    x.lineWidth = 6;
    x.strokeStyle = '#c4944f';
    x.stroke();
    drawRoundRect(x, 28, 28, 456, 224, 24);
    x.lineWidth = 2;
    x.strokeStyle = 'rgba(160,108,55,.45)';
    x.stroke();
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    x.fillStyle = '#96283d';
    x.font = '600 74px "Cormorant Garamond", Georgia, serif';
    x.fillText('For Zenii', 256, 116, 420);
    x.fillStyle = '#93683f';
    x.font = '600 24px Cinzel, Georgia, serif';
    x.fillText('OPEN ME', 256, 194, 400);
    var t = new THREE.CanvasTexture(c);
    t.encoding = THREE.sRGBEncoding;
    t.anisotropy = 4;
    return t;
  }

  // ------------------------------------------------------------------------
  // Renderer, scene and camera
  // ------------------------------------------------------------------------
  var scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x070d24, 0.0062);

  var camera = new THREE.PerspectiveCamera(46, window.innerWidth / Math.max(1, window.innerHeight), 0.1, 480);
  camera.position.set(0, 3.4, 9.8);

  var renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.outputEncoding = THREE.sRGBEncoding;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;
  sceneEl.appendChild(renderer.domElement);
  var dom = renderer.domElement;

  scene.add(new THREE.HemisphereLight(0x9bb9ff, 0x1a1c3a, 0.86));
  var moonLight = new THREE.DirectionalLight(0xdbe8ff, 1.05);
  moonLight.position.set(24, 42, -30);
  scene.add(moonLight);
  var warmLight = new THREE.PointLight(0xffa468, 0.95, 64);
  warmLight.position.set(0, 6.2, 2.0);
  scene.add(warmLight);
  var fillLight = new THREE.DirectionalLight(0xffc89a, 0.32);
  fillLight.position.set(-18, 10, 26);
  scene.add(fillLight);

  // Glow sprites used across the scene
  var glowWhite = makeGlowTexture('rgba(255,255,255,1)', 'rgba(255,248,236,.84)', 'rgba(225,236,255,.22)', 'rgba(200,220,255,0)');
  var glowGold = makeGlowTexture('rgba(255,248,226,1)', 'rgba(255,216,150,.84)', 'rgba(255,176,110,.24)', 'rgba(255,160,100,0)');
  var glowPink = makeGlowTexture('rgba(255,238,240,1)', 'rgba(255,165,194,.82)', 'rgba(242,108,150,.24)', 'rgba(230,90,140,0)');
  var glowCool = makeGlowTexture('rgba(238,248,255,1)', 'rgba(151,205,255,.82)', 'rgba(92,139,244,.24)', 'rgba(80,120,230,0)');
  var glowWarm = makeGlowTexture('rgba(255,236,204,1)', 'rgba(255,188,124,.72)', 'rgba(250,130,100,.2)', 'rgba(240,110,90,0)');
  var glowMoon = makeGlowTexture('rgba(255,246,224,.95)', 'rgba(255,229,186,.55)', 'rgba(174,194,255,.18)', 'rgba(130,160,255,0)');

  // ------------------------------------------------------------------------
  // Clickable registry and particle bursts
  // ------------------------------------------------------------------------
  var clickables = [];
  function registerClickable(mesh, onClick) {
    mesh.userData.onClick = onClick;
    if (clickables.indexOf(mesh) === -1) clickables.push(mesh);
  }
  function isVisibleInScene(obj) {
    var p = obj;
    while (p) { if (!p.visible) return false; p = p.parent; }
    return true;
  }

  var bursts = [];
  function spawnBurst(pos, colorHex, count) {
    var n = count || 36;
    var geo = new THREE.BufferGeometry();
    var positions = new Float32Array(n * 3);
    var vels = [];
    for (var i = 0; i < n; i++) {
      positions[i * 3] = pos.x;
      positions[i * 3 + 1] = pos.y;
      positions[i * 3 + 2] = pos.z;
      var theta = Math.random() * Math.PI * 2;
      var phi = Math.acos(2 * Math.random() - 1);
      var speed = 1.5 + Math.random() * 4.4;
      vels.push(new THREE.Vector3(
        Math.sin(phi) * Math.cos(theta) * speed,
        Math.abs(Math.cos(phi)) * speed + 1.3,
        Math.sin(phi) * Math.sin(theta) * speed
      ));
    }
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    var mat = new THREE.PointsMaterial({
      color: colorHex || 0xffd884,
      size: 0.4,
      map: glowGold,
      transparent: true,
      opacity: 1,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      sizeAttenuation: true
    });
    var pts = new THREE.Points(geo, mat);
    scene.add(pts);
    bursts.push({ pts: pts, vels: vels, life: 0, maxLife: 1.9 });
  }

  // ------------------------------------------------------------------------
  // World groups
  // ------------------------------------------------------------------------
  var env = new THREE.Group();
  scene.add(env);

  var worldGroup = new THREE.Group();
  worldGroup.visible = false;
  worldGroup.scale.setScalar(0.001);
  scene.add(worldGroup);

  // ------------------------------------------------------------------------
  // Sky dome
  // ------------------------------------------------------------------------
  var skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    vertexShader: [
      'varying vec3 vDir;',
      'void main() {',
      '  vec4 wp = modelMatrix * vec4(position, 1.0);',
      '  vDir = normalize(wp.xyz);',
      '  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);',
      '}'
    ].join('\n'),
    fragmentShader: [
      'varying vec3 vDir;',
      'void main() {',
      '  float h = clamp(vDir.y * 0.5 + 0.5, 0.0, 1.0);',
      '  vec3 top = vec3(0.006, 0.011, 0.040);',
      '  vec3 mid = vec3(0.018, 0.038, 0.108);',
      '  vec3 low = vec3(0.072, 0.064, 0.170);',
      '  vec3 col = mix(low, mid, smoothstep(0.43, 0.60, h));',
      '  col = mix(col, top, smoothstep(0.58, 0.94, h));',
      '  float roseGlow = (1.0 - smoothstep(0.45, 0.62, h)) * smoothstep(0.34, 0.45, h);',
      '  float backFacing = smoothstep(-0.15, 0.95, -vDir.z);',
      '  col += vec3(0.13, 0.035, 0.09) * roseGlow * backFacing;',
      '  float tealGlow = smoothstep(0.25, 0.95, vDir.x) * (1.0 - smoothstep(0.5, 0.74, h));',
      '  col += vec3(0.008, 0.045, 0.055) * tealGlow;',
      '  gl_FragColor = vec4(col, 1.0);',
      '}'
    ].join('\n')
  });
  var sky = new THREE.Mesh(new THREE.SphereGeometry(300, 40, 20), skyMat);
  env.add(sky);

  // ------------------------------------------------------------------------
  // Aurora curtains
  // ------------------------------------------------------------------------
  var auroraMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    fog: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: { uTime: { value: 0 } },
    vertexShader: [
      'uniform float uTime;',
      'varying vec2 vUv;',
      'void main() {',
      '  vUv = uv;',
      '  vec3 p = position;',
      '  float wave = sin(p.x * 0.085 + uTime * 0.2) * 2.2 + sin(p.x * 0.21 + uTime * 0.11) * 0.8;',
      '  p.y += wave * (0.35 + uv.y);',
      '  p.x += sin(p.y * 0.11 + uTime * 0.15) * 2.6;',
      '  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);',
      '}'
    ].join('\n'),
    fragmentShader: [
      'uniform float uTime;',
      'varying vec2 vUv;',
      'void main() {',
      '  float x = vUv.x;',
      '  float bandA = 0.5 + 0.5 * sin(x * 31.0 + sin(x * 6.8 + uTime * 0.24) * 2.3 + uTime * 0.16);',
      '  float bandB = 0.5 + 0.5 * sin(x * 15.0 - uTime * 0.1 + 1.4);',
      '  float curtain = smoothstep(0.22, 0.95, bandA * 0.56 + bandB * 0.44);',
      '  float edge = pow(max(sin(clamp(x, 0.0, 1.0) * 3.14159), 0.0), 1.2);',
      '  float vert = pow(1.0 - vUv.y, 1.55) * smoothstep(0.0, 0.08, vUv.y);',
      '  vec3 teal = vec3(0.20, 0.88, 0.68);',
      '  vec3 blue = vec3(0.28, 0.52, 1.0);',
      '  vec3 violet = vec3(0.66, 0.38, 1.0);',
      '  vec3 col = mix(teal, blue, smoothstep(0.15, 0.62, x));',
      '  col = mix(col, violet, smoothstep(0.58, 1.0, x + sin(uTime * 0.07) * 0.05));',
      '  float alpha = edge * curtain * vert * 0.66;',
      '  gl_FragColor = vec4(col, alpha);',
      '}'
    ].join('\n')
  });
  var aurora = new THREE.Mesh(new THREE.PlaneGeometry(176, 36, 100, 1), auroraMat);
  aurora.position.set(0, 31, -84);
  env.add(aurora);

  var auroraMat2 = auroraMat.clone();
  auroraMat2.uniforms = { uTime: auroraMat.uniforms.uTime };
  auroraMat2.needsUpdate = true;
  var aurora2 = new THREE.Mesh(new THREE.PlaneGeometry(85, 28, 64, 1), auroraMat2);
  aurora2.position.set(-46, 32, -60);
  aurora2.rotation.y = 0.42;
  env.add(aurora2);

  // ------------------------------------------------------------------------
  // Stars and moon
  // ------------------------------------------------------------------------
  function makeStars(count, size, colorHex, rMin, rMax, opacity) {
    var pos = new Float32Array(count * 3);
    for (var i = 0; i < count; i++) {
      var theta = Math.random() * Math.PI * 2;
      var y = 0.06 + Math.random() * 0.94;
      var rad = Math.sqrt(Math.max(0, 1 - y * y));
      var r = rMin + Math.random() * (rMax - rMin);
      pos[i * 3] = Math.cos(theta) * rad * r;
      pos[i * 3 + 1] = y * r;
      pos[i * 3 + 2] = Math.sin(theta) * rad * r;
    }
    var geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    var mat = new THREE.PointsMaterial({
      color: colorHex, size: size, map: glowWhite, transparent: true, opacity: opacity,
      depthWrite: false, fog: false, blending: THREE.AdditiveBlending, sizeAttenuation: true
    });
    var pts = new THREE.Points(geo, mat);
    env.add(pts);
    return pts;
  }
  var bgStars = makeStars(1500, 0.72, 0xdfe9ff, 150, 250, 0.86);
  var warmStars = makeStars(160, 1.05, 0xffe3ba, 130, 210, 0.82);

  var moonGroup = new THREE.Group();
  moonGroup.position.set(13, 28, -80);
  var moon = new THREE.Mesh(new THREE.SphereGeometry(4.7, 40, 32), new THREE.MeshBasicMaterial({ color: 0xfff0d2, fog: false }));
  moonGroup.add(moon);
  var moonHalo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowMoon, transparent: true, opacity: 0.9, depthWrite: false, fog: false, blending: THREE.AdditiveBlending }));
  moonHalo.scale.set(30, 30, 1);
  moonGroup.add(moonHalo);
  env.add(moonGroup);

  // ------------------------------------------------------------------------
  // Mountains
  // ------------------------------------------------------------------------
  var moonAngle = Math.atan2(-80, 13);
  function angleDelta(a, b) { var d = (a - b) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return d; }
  var peakMats = {};
  function peakMat(hex) {
    if (!peakMats[hex]) peakMats[hex] = new THREE.MeshStandardMaterial({ color: hex, roughness: 0.96, metalness: 0.02, flatShading: true });
    return peakMats[hex];
  }
  var farSnowMat = new THREE.MeshStandardMaterial({ color: 0xc6d7fa, roughness: 0.88, flatShading: true });
  var midSnowMat = new THREE.MeshStandardMaterial({ color: 0xb6ccf3, roughness: 0.88, flatShading: true });
  var nearSnowMat = new THREE.MeshStandardMaterial({ color: 0xa9c2ee, roughness: 0.9, flatShading: true });

  function addMountain(x, z, baseR, height, sides, bodyColor, snowMat, snowScale) {
    var g = new THREE.Group();
    g.position.set(x, 0, z);
    g.rotation.y = Math.random() * Math.PI;
    var body = new THREE.Mesh(new THREE.ConeGeometry(baseR, height, sides, 1), peakMat(bodyColor));
    body.position.y = height / 2 - 1.0;
    g.add(body);
    var capR = baseR * 0.42;
    var capH = height * 0.36;
    var cap = new THREE.Mesh(new THREE.ConeGeometry(capR, capH, sides, 1), snowMat);
    cap.position.y = height - 1.0 - height * 0.2;
    cap.rotation.y = Math.random() * 0.7;
    g.add(cap);
    if (snowScale) g.scale.setScalar(snowScale);
    env.add(g);
  }

  (function buildMountains() {
    var farColors = [0x111b44, 0x142250, 0x17254e, 0x0f1a3f];
    for (var i = 0; i < 24; i++) {
      var ang = (i / 24) * Math.PI * 2 + 0.11;
      var rad = 88 + Math.random() * 20;
      var h = 36 + Math.random() * 20;
      var br = 15 + Math.random() * 8;
      addMountain(Math.cos(ang) * rad, Math.sin(ang) * rad, br, h, 5 + (i % 3), farColors[i % farColors.length], farSnowMat);
    }
    var midColors = [0x17264f, 0x1a2b57, 0x122047];
    for (var j = 0; j < 15; j++) {
      var a = (j / 15) * Math.PI * 2 + 0.31 + (Math.random() - 0.5) * 0.16;
      if (Math.abs(angleDelta(a, moonAngle)) < 0.27) a += 0.55;
      var r = 64 + Math.random() * 13;
      var hh = 21 + Math.random() * 12;
      addMountain(Math.cos(a) * r, Math.sin(a) * r, 9 + Math.random() * 5, hh, 5 + (j % 3), midColors[j % midColors.length], midSnowMat);
    }
    var nearColors = [0x1b2c58, 0x18274f];
    for (var k = 0; k < 9; k++) {
      var na = (208 + (k / 8) * 124 + (Math.random() - 0.5) * 12) * Math.PI / 180;
      if (Math.abs(angleDelta(na, moonAngle)) < 0.27) continue;
      var nr = 48 + Math.random() * 8;
      var nh = 12 + Math.random() * 8;
      addMountain(Math.cos(na) * nr, Math.sin(na) * nr, 6.5 + Math.random() * 3, nh, 5 + (k % 2), nearColors[k % nearColors.length], nearSnowMat);
    }
  })();

  // ------------------------------------------------------------------------
  // Pine forest (instanced)
  // ------------------------------------------------------------------------
  (function buildPines() {
    var count = 38;
    var trunkMat = new THREE.MeshStandardMaterial({ color: 0x4a3024, roughness: 0.95 });
    var pineMat = new THREE.MeshStandardMaterial({ color: 0x0c3833, roughness: 0.88, flatShading: true });
    var pineSnowMat = new THREE.MeshStandardMaterial({ color: 0xc2d4f3, roughness: 0.9, flatShading: true });
    var tiers = [
      { cy: 2.05, r: 1.45, h: 2.7 },
      { cy: 3.35, r: 1.12, h: 2.35 },
      { cy: 4.45, r: 0.8, h: 2.0 }
    ];
    var trunk = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.18, 0.28, 1.2, 6), trunkMat, count);
    var tierA = new THREE.InstancedMesh(new THREE.ConeGeometry(tiers[0].r, tiers[0].h, 7), pineMat, count);
    var tierB = new THREE.InstancedMesh(new THREE.ConeGeometry(tiers[1].r, tiers[1].h, 7), pineMat, count);
    var tierC = new THREE.InstancedMesh(new THREE.ConeGeometry(tiers[2].r, tiers[2].h, 7), pineMat, count);
    var snowA = new THREE.InstancedMesh(new THREE.ConeGeometry(tiers[0].r * 1.14, 0.9, 7), pineSnowMat, count);
    var snowB = new THREE.InstancedMesh(new THREE.ConeGeometry(tiers[1].r * 1.14, 0.8, 7), pineSnowMat, count);
    var dummy = new THREE.Object3D();
    var meshes = [trunk, tierA, tierB, tierC, snowA, snowB];
    meshes.forEach(function (m) { m.frustumCulled = false; env.add(m); });
    for (var i = 0; i < count; i++) {
      var ang = Math.random() * Math.PI * 2;
      var rad = 28 + Math.random() * 21;
      var x = Math.cos(ang) * rad;
      var z = Math.sin(ang) * rad;
      var s = 0.75 + Math.random() * 0.95;
      var ry = Math.random() * Math.PI * 2;
      function put(mesh, idx, y, sy) {
        dummy.position.set(x, y * s * (sy || 1), z);
        dummy.rotation.set(0, ry, 0);
        dummy.scale.set(s, s * (sy || 1), s);
        dummy.updateMatrix();
        mesh.setMatrixAt(idx, dummy.matrix);
      }
      put(trunk, i, 0.6);
      put(tierA, i, tiers[0].cy);
      put(tierB, i, tiers[1].cy);
      put(tierC, i, tiers[2].cy);
      put(snowA, i, tiers[0].cy + tiers[0].h * 0.3);
      put(snowB, i, tiers[1].cy + tiers[1].h * 0.3);
    }
    meshes.forEach(function (m) { m.instanceMatrix.needsUpdate = true; });
  })();

  // ------------------------------------------------------------------------
  // Snowy ground, frozen lake and winding path lights
  // ------------------------------------------------------------------------
  var ground = new THREE.Mesh(new THREE.CircleGeometry(180, 96), new THREE.MeshStandardMaterial({ color: 0x12203f, roughness: 0.93, metalness: 0.05 }));
  ground.rotation.x = -Math.PI / 2;
  env.add(ground);

  var lake = new THREE.Mesh(new THREE.CircleGeometry(13.6, 72), new THREE.MeshStandardMaterial({ color: 0x1b3a6a, roughness: 0.2, metalness: 0.62, transparent: true, opacity: 0.9 }));
  lake.rotation.x = -Math.PI / 2;
  lake.position.y = 0.018;
  env.add(lake);

  function flatRing(inner, outer, color, opacity, y) {
    var m = new THREE.Mesh(new THREE.RingGeometry(inner, outer, 96), new THREE.MeshBasicMaterial({ color: color, transparent: true, opacity: opacity, side: THREE.DoubleSide, depthWrite: false }));
    m.rotation.x = -Math.PI / 2;
    m.position.y = y || 0.03;
    env.add(m);
    return m;
  }
  flatRing(13.1, 13.75, 0xa9c9ff, 0.26, 0.035);
  flatRing(11.4, 11.5, 0x9cbff2, 0.12, 0.034);
  flatRing(7.2, 7.27, 0x9cbff2, 0.09, 0.034);
  flatRing(18.2, 19.5, 0x6f8ed1, 0.14, 0.028);

  (function addPathLights() {
    var mat = new THREE.MeshBasicMaterial({ color: 0xffe3a8 });
    for (var i = 0; i < 26; i++) {
      var a = (i / 26) * Math.PI * 2 + 0.12;
      var r = 19.7;
      var x = Math.cos(a) * r, z = Math.sin(a) * r;
      var bulb = new THREE.Mesh(new THREE.SphereGeometry(0.095, 8, 8), mat);
      bulb.position.set(x, 0.28, z);
      env.add(bulb);
      var glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowGold, transparent: true, opacity: 0.62, depthWrite: false, blending: THREE.AdditiveBlending }));
      glow.scale.set(1.5, 1.5, 1);
      glow.position.set(x, 0.3, z);
      env.add(glow);
    }
  })();

  // Warm pool of light under the opening gift
  var giftGroundGlow = new THREE.Mesh(new THREE.PlaneGeometry(11, 11), new THREE.MeshBasicMaterial({ map: glowWarm, transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending }));
  giftGroundGlow.rotation.x = -Math.PI / 2;
  giftGroundGlow.position.set(2.65, 0.045, 0);
  env.add(giftGroundGlow);

  // ------------------------------------------------------------------------
  // Snowfall
  // ------------------------------------------------------------------------
  var snowCount = 1100;
  var snowPos = new Float32Array(snowCount * 3);
  var snowSpd = new Float32Array(snowCount);
  var snowPhase = new Float32Array(snowCount);
  for (var sn = 0; sn < snowCount; sn++) {
    snowPos[sn * 3] = (Math.random() - 0.5) * 96;
    snowPos[sn * 3 + 1] = Math.random() * 36;
    snowPos[sn * 3 + 2] = (Math.random() - 0.5) * 96;
    snowSpd[sn] = 0.75 + Math.random() * 1.5;
    snowPhase[sn] = Math.random() * Math.PI * 2;
  }
  var snowGeo = new THREE.BufferGeometry();
  snowGeo.setAttribute('position', new THREE.BufferAttribute(snowPos, 3));
  var snowMat = new THREE.PointsMaterial({ color: 0xffffff, size: 0.22, map: glowWhite, transparent: true, opacity: 0.86, depthWrite: false, sizeAttenuation: true });
  var snowPts = new THREE.Points(snowGeo, snowMat);
  env.add(snowPts);

  // ------------------------------------------------------------------------
  // Station helpers
  // ------------------------------------------------------------------------
  function labelSprite(text, opts, scale) {
    var s = new THREE.Sprite(new THREE.SpriteMaterial({ map: makeLabelTexture(text, opts || {}), transparent: true, depthWrite: false }));
    var sc = scale || 5.2;
    s.scale.set(sc, sc * 0.208, 1);
    return s;
  }

  function addPad(group, radius, colorHex) {
    var disc = new THREE.Mesh(
      new THREE.CircleGeometry(radius, 56),
      new THREE.MeshStandardMaterial({ color: 0x17284f, roughness: 0.52, metalness: 0.28, transparent: true, opacity: 0.88 })
    );
    disc.rotation.x = -Math.PI / 2;
    disc.position.y = 0.036;
    group.add(disc);
    var ring = new THREE.Mesh(
      new THREE.RingGeometry(radius - 0.08, radius + 0.035, 72),
      new THREE.MeshBasicMaterial({ color: colorHex || 0xffd98c, transparent: true, opacity: 0.58, side: THREE.DoubleSide, depthWrite: false })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.05;
    group.add(ring);
    var inner = new THREE.Mesh(
      new THREE.RingGeometry(radius * 0.78, radius * 0.79, 64),
      new THREE.MeshBasicMaterial({ color: 0xa9c9ff, transparent: true, opacity: 0.16, side: THREE.DoubleSide, depthWrite: false })
    );
    inner.rotation.x = -Math.PI / 2;
    inner.position.y = 0.045;
    group.add(inner);
  }

  var goldMetal = new THREE.MeshStandardMaterial({ color: 0xe7b966, emissive: 0x362000, emissiveIntensity: 0.34, metalness: 0.72, roughness: 0.28 });
  var goldBright = new THREE.MeshBasicMaterial({ color: 0xffdd95 });

  // ------------------------------------------------------------------------
  // The opening gift
  // ------------------------------------------------------------------------
  var giftGroup = new THREE.Group();
  giftGroup.position.set(2.65, 1.85, 0);
  scene.add(giftGroup);

  var giftRed = new THREE.MeshStandardMaterial({ color: 0x8e1029, roughness: 0.3, metalness: 0.24 });
  var giftRedLight = new THREE.MeshStandardMaterial({ color: 0xa81634, roughness: 0.28, metalness: 0.24 });
  var giftRibbon = new THREE.MeshStandardMaterial({ color: 0xe9b95d, emissive: 0x3a2400, emissiveIntensity: 0.28, metalness: 0.78, roughness: 0.26 });

  var boxBase = new THREE.Mesh(new THREE.BoxGeometry(3.2, 2.7, 3.2), giftRed);
  giftGroup.add(boxBase);
  var boxEdgeTop = new THREE.Mesh(new THREE.BoxGeometry(3.28, 0.12, 3.28), giftRedLight);
  boxEdgeTop.position.y = 1.32;
  giftGroup.add(boxEdgeTop);
  var boxEdgeBottom = new THREE.Mesh(new THREE.BoxGeometry(3.28, 0.12, 3.28), giftRedLight);
  boxEdgeBottom.position.y = -1.32;
  giftGroup.add(boxEdgeBottom);

  var rib1 = new THREE.Mesh(new THREE.BoxGeometry(3.25, 2.74, 0.44), giftRibbon);
  var rib2 = new THREE.Mesh(new THREE.BoxGeometry(0.44, 2.74, 3.25), giftRibbon);
  giftGroup.add(rib1, rib2);

  var lidGroup = new THREE.Group();
  lidGroup.position.set(0, 1.58, 0);
  var lidMesh = new THREE.Mesh(new THREE.BoxGeometry(3.5, 0.56, 3.5), giftRedLight);
  lidGroup.add(lidMesh);
  var lidRib1 = new THREE.Mesh(new THREE.BoxGeometry(3.56, 0.6, 0.48), giftRibbon);
  var lidRib2 = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.6, 3.56), giftRibbon);
  lidGroup.add(lidRib1, lidRib2);

  var bowL = new THREE.Mesh(new THREE.TorusGeometry(0.43, 0.125, 12, 30), giftRibbon);
  bowL.position.set(-0.4, 0.55, 0);
  bowL.rotation.z = 0.48;
  bowL.rotation.x = 0.2;
  var bowR = new THREE.Mesh(new THREE.TorusGeometry(0.43, 0.125, 12, 30), giftRibbon);
  bowR.position.set(0.4, 0.55, 0);
  bowR.rotation.z = -0.48;
  bowR.rotation.x = 0.2;
  var bowKnot = new THREE.Mesh(new THREE.SphereGeometry(0.23, 16, 16), giftRibbon);
  bowKnot.position.set(0, 0.46, 0);
  var bowTailL = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.08, 0.66), giftRibbon);
  bowTailL.position.set(-0.24, 0.32, 0.25);
  bowTailL.rotation.y = 0.45;
  var bowTailR = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.08, 0.66), giftRibbon);
  bowTailR.position.set(0.24, 0.32, 0.25);
  bowTailR.rotation.y = -0.45;
  lidGroup.add(bowL, bowR, bowKnot, bowTailL, bowTailR);
  giftGroup.add(lidGroup);

  var giftTag = new THREE.Mesh(
    new THREE.PlaneGeometry(1.38, 0.755),
    new THREE.MeshBasicMaterial({ map: makeTagTexture(), transparent: true, side: THREE.DoubleSide })
  );
  giftTag.position.set(0, -0.22, 1.645);
  giftTag.rotation.z = -0.055;
  giftGroup.add(giftTag);

  var giftHalo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowWarm, transparent: true, opacity: 0.22, depthWrite: false, blending: THREE.AdditiveBlending }));
  giftHalo.scale.set(8.6, 8.6, 1);
  giftHalo.position.set(-0.1, 0.4, -1.8);
  giftGroup.add(giftHalo);

  (function addGiftSparkles() {
    var n = 90;
    var pos = new Float32Array(n * 3);
    var col = new Float32Array(n * 3);
    var cGold = new THREE.Color(0xffd58a), cPink = new THREE.Color(0xff8fb4);
    for (var i = 0; i < n; i++) {
      var a = Math.random() * Math.PI * 2;
      var rr = 2.5 + Math.random() * 2.1;
      pos[i * 3] = Math.cos(a) * rr;
      pos[i * 3 + 1] = (Math.random() - 0.5) * 5.6;
      pos[i * 3 + 2] = Math.sin(a) * rr;
      var c = cGold.clone().lerp(cPink, Math.random() * 0.7);
      col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
    }
    var geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    var mat = new THREE.PointsMaterial({ size: 0.24, vertexColors: true, map: glowGold, transparent: true, opacity: 0.9, depthWrite: false, blending: THREE.AdditiveBlending });
    var pts = new THREE.Points(geo, mat);
    pts.name = 'giftSparkles';
    giftGroup.add(pts);
  })();
  var giftSparkles = giftGroup.getObjectByName('giftSparkles');

  var giftOpened = false;
  var giftOpenAnim = 0;
  var worldRevealActive = false;
  var worldRevealT = 0;

  [boxBase, boxEdgeTop, boxEdgeBottom, rib1, rib2, lidMesh, lidRib1, lidRib2, bowL, bowR, bowKnot, bowTailL, bowTailR, giftTag].forEach(function (m) {
    registerClickable(m, openGift);
  });

  // ------------------------------------------------------------------------
  // Station: crystal heart and love meter
  // ------------------------------------------------------------------------
  var heartGroup = new THREE.Group();
  heartGroup.position.set(0, 5.1, 0);
  worldGroup.add(heartGroup);
  addPad(heartGroup, 4.0, 0xff9fba);

  var heartPts, heartOrbit, heartGlow, heartPulseBoost = 0;
  (function buildHeart() {
    var hCount = 3100;
    var hPos = new Float32Array(hCount * 3);
    var hCol = new Float32Array(hCount * 3);
    var cPink = new THREE.Color(0xff2a72), cGold = new THREE.Color(0xffb44f);
    for (var i = 0; i < hCount; i++) {
      var t = Math.random() * Math.PI * 2;
      var onEdge = Math.random() < 0.7;
      var u = onEdge ? 0.89 + Math.random() * 0.11 : Math.pow(Math.random(), 0.36) * 0.88;
      var hx = 16 * Math.pow(Math.sin(t), 3);
      var hy = 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t);
      hPos[i * 3] = hx * 0.16 * u;
      hPos[i * 3 + 1] = hy * 0.16 * u + 1.08;
      hPos[i * 3 + 2] = (Math.random() - 0.5) * 0.92 * (onEdge ? 0.66 : 1) * (1 - u * 0.2);
      var mix = cPink.clone().lerp(cGold, Math.pow(Math.random(), 1.4) * 0.78);
      hCol[i * 3] = mix.r; hCol[i * 3 + 1] = mix.g; hCol[i * 3 + 2] = mix.b;
    }
    var geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(hPos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(hCol, 3));
    heartPts = new THREE.Points(geo, new THREE.PointsMaterial({ size: 0.16, vertexColors: true, map: glowWhite, transparent: true, opacity: 0.95, depthWrite: false, blending: THREE.NormalBlending }));
    var outlinePts = [];
    for (var oi = 0; oi <= 120; oi++) {
      var ot = (oi / 120) * Math.PI * 2;
      outlinePts.push(new THREE.Vector3(
        16 * Math.pow(Math.sin(ot), 3) * 0.16 * 0.985,
        (13 * Math.cos(ot) - 5 * Math.cos(2 * ot) - 2 * Math.cos(3 * ot) - Math.cos(4 * ot)) * 0.16 * 0.985 + 1.08,
        0.06
      ));
    }
    var outline = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(outlinePts), new THREE.LineBasicMaterial({ color: 0xffa3c4, transparent: true, opacity: 0.72 }));
    heartPts.add(outline);
    heartGroup.add(heartPts);

    heartGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowPink, transparent: true, opacity: 0.2, depthWrite: false, blending: THREE.AdditiveBlending }));
    heartGlow.scale.set(5.6, 5.6, 1);
    heartGlow.position.set(0, 0.9, -0.6);
    heartGroup.add(heartGlow);

    var oCount = 90;
    var oPos = new Float32Array(oCount * 3);
    var oCol = new Float32Array(oCount * 3);
    for (var j = 0; j < oCount; j++) {
      var a = Math.random() * Math.PI * 2;
      var rr = 2.9 + Math.random() * 1.1;
      oPos[j * 3] = Math.cos(a) * rr;
      oPos[j * 3 + 1] = 1.0 + (Math.random() - 0.5) * 4.2;
      oPos[j * 3 + 2] = Math.sin(a) * rr * 0.72;
      var cc = cGold.clone().lerp(cPink, Math.random() * 0.5);
      oCol[j * 3] = cc.r; oCol[j * 3 + 1] = cc.g; oCol[j * 3 + 2] = cc.b;
    }
    var oGeo = new THREE.BufferGeometry();
    oGeo.setAttribute('position', new THREE.BufferAttribute(oPos, 3));
    oGeo.setAttribute('color', new THREE.BufferAttribute(oCol, 3));
    heartOrbit = new THREE.Points(oGeo, new THREE.PointsMaterial({ size: 0.17, vertexColors: true, map: glowGold, transparent: true, opacity: 0.85, depthWrite: false, blending: THREE.AdditiveBlending }));
    heartGroup.add(heartOrbit);

    var hit = new THREE.Mesh(new THREE.SphereGeometry(2.65, 16, 16), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }));
    hit.position.y = 1.0;
    heartGroup.add(hit);
    registerClickable(hit, worldHeart);
  })();

  var meterGroup = new THREE.Group();
  meterGroup.position.set(4.9, 0, 1.0);
  worldGroup.add(meterGroup);
  addPad(meterGroup, 1.55, 0xff9fba);

  var meterShell, meterFill, meterCore, meterBadge, meterHalo;
  (function buildMeter() {
    var base = new THREE.Mesh(new THREE.CylinderGeometry(0.84, 0.98, 0.42, 28), goldMetal);
    base.position.y = 0.21;
    meterGroup.add(base);
    var baseRing = new THREE.Mesh(new THREE.TorusGeometry(0.9, 0.05, 8, 36), goldMetal);
    baseRing.rotation.x = Math.PI / 2;
    baseRing.position.y = 0.44;
    meterGroup.add(baseRing);

    meterShell = new THREE.Mesh(
      new THREE.CylinderGeometry(0.5, 0.58, 4.0, 28, 1, true),
      new THREE.MeshStandardMaterial({ color: 0xc4e3ff, transparent: true, opacity: 0.2, roughness: 0.08, metalness: 0.25, side: THREE.DoubleSide, depthWrite: false })
    );
    meterShell.position.y = 0.5 + 2.0;
    meterGroup.add(meterShell);

    meterFill = new THREE.Mesh(
      new THREE.CylinderGeometry(0.39, 0.46, 3.8, 24),
      new THREE.MeshStandardMaterial({ color: 0xff5c93, emissive: 0xff2e74, emissiveIntensity: 0.86, roughness: 0.24, metalness: 0.08, transparent: true, opacity: 0.94 })
    );
    meterFill.position.y = 1.0;
    meterFill.scale.y = 0.2;
    meterGroup.add(meterFill);

    meterCore = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.2, 3.8, 16), new THREE.MeshBasicMaterial({ color: 0xffe0a8, transparent: true, opacity: 0.75 }));
    meterCore.position.y = 1.0;
    meterCore.scale.y = 0.2;
    meterGroup.add(meterCore);

    var topCap = new THREE.Mesh(new THREE.TorusGeometry(0.57, 0.05, 8, 36), goldMetal);
    topCap.rotation.x = Math.PI / 2;
    topCap.position.y = 4.52;
    meterGroup.add(topCap);
    var topOrb = new THREE.Mesh(new THREE.SphereGeometry(0.14, 14, 14), goldBright);
    topOrb.position.y = 4.78;
    meterGroup.add(topOrb);
    meterHalo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowPink, transparent: true, opacity: 0.45, depthWrite: false, blending: THREE.AdditiveBlending }));
    meterHalo.scale.set(2.6, 2.6, 1);
    meterHalo.position.y = 4.6;
    meterGroup.add(meterHalo);

    meterBadge = labelSprite('Love Meter', { border: 'rgba(255,170,196,.72)', accent: '#ffb1c8', text: '#ffe8ee' }, 3.8);
    meterBadge.position.set(0, 6.0, 0);
    meterGroup.add(meterBadge);

    registerClickable(meterShell, worldHeart);
    registerClickable(base, worldHeart);
    registerClickable(topCap, worldHeart);
    registerClickable(topOrb, worldHeart);
    registerClickable(meterBadge, worldHeart);
  })();

  // ------------------------------------------------------------------------
  // Station: jar of promises
  // ------------------------------------------------------------------------
  var jarGroup = new THREE.Group();
  jarGroup.position.set(-12.4, 0, 6.4);
  worldGroup.add(jarGroup);
  addPad(jarGroup, 3.0, 0xffd98c);

  var jarCork, jarGlass, jarBadge, jarFlies = [], corkPop = 0;
  (function buildJar() {
    var ped = new THREE.Mesh(new THREE.CylinderGeometry(1.55, 1.86, 0.6, 36), new THREE.MeshStandardMaterial({ color: 0x1d2e59, roughness: 0.58, metalness: 0.28 }));
    ped.position.y = 0.3;
    jarGroup.add(ped);
    var pedRing = new THREE.Mesh(new THREE.TorusGeometry(1.8, 0.04, 8, 48), goldMetal);
    pedRing.rotation.x = Math.PI / 2;
    pedRing.position.y = 0.61;
    jarGroup.add(pedRing);

    jarGlass = new THREE.Mesh(
      new THREE.CylinderGeometry(1.08, 1.17, 2.72, 36, 1, true),
      new THREE.MeshPhysicalMaterial({ color: 0xcfe8ff, transparent: true, opacity: 0.21, roughness: 0.05, metalness: 0.1, clearcoat: 1, clearcoatRoughness: 0.06, side: THREE.DoubleSide, depthWrite: false })
    );
    jarGlass.position.y = 2.0;
    jarGroup.add(jarGlass);
    var jarRim = new THREE.Mesh(new THREE.TorusGeometry(1.06, 0.07, 10, 40), new THREE.MeshStandardMaterial({ color: 0xe6c58f, metalness: 0.65, roughness: 0.3 }));
    jarRim.rotation.x = Math.PI / 2;
    jarRim.position.y = 3.36;
    jarGroup.add(jarRim);
    var jarRim2 = jarRim.clone();
    jarRim2.position.y = 0.66;
    jarGroup.add(jarRim2);

    var innerGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowWarm, transparent: true, opacity: 0.42, depthWrite: false, blending: THREE.AdditiveBlending }));
    innerGlow.scale.set(3.0, 3.0, 1);
    innerGlow.position.set(0, 1.8, 0);
    jarGroup.add(innerGlow);

    jarCork = new THREE.Group();
    var cork = new THREE.Mesh(new THREE.CylinderGeometry(0.72, 0.66, 0.42, 28), new THREE.MeshStandardMaterial({ color: 0xa87044, roughness: 0.9 }));
    var corkTop = new THREE.Mesh(new THREE.SphereGeometry(0.32, 18, 12), new THREE.MeshStandardMaterial({ color: 0xd39962, roughness: 0.86 }));
    corkTop.position.y = 0.27;
    corkTop.scale.y = 0.72;
    jarCork.add(cork, corkTop);
    jarCork.position.y = 3.56;
    jarGroup.add(jarCork);

    var flyColors = [0xffe28a, 0xff9ec2, 0xffc46b, 0xfff0c0];
    for (var i = 0; i < 15; i++) {
      var fm = new THREE.Mesh(new THREE.SphereGeometry(0.065 + Math.random() * 0.035, 8, 8), new THREE.MeshBasicMaterial({ color: flyColors[i % flyColors.length] }));
      var fg = new THREE.Sprite(new THREE.SpriteMaterial({ map: (i % 2 === 0 ? glowGold : glowPink), transparent: true, opacity: 0.62, depthWrite: false, blending: THREE.AdditiveBlending }));
      fg.scale.set(0.78, 0.78, 1);
      var base = new THREE.Vector3((Math.random() - 0.5) * 1.25, 1.05 + Math.random() * 1.85, (Math.random() - 0.5) * 1.25);
      fm.position.copy(base);
      fg.position.copy(base);
      jarGroup.add(fm, fg);
      jarFlies.push({ mesh: fm, glow: fg, base: base, phase: Math.random() * Math.PI * 2, speed: 0.8 + Math.random() * 0.7 });
    }

    jarBadge = labelSprite('Jar of Promises', {}, 5.2);
    jarBadge.position.set(0, 5.0, 0);
    jarGroup.add(jarBadge);

    registerClickable(jarGlass, worldJar);
    [cork, corkTop].forEach(function (m) { registerClickable(m, worldJar); });
    registerClickable(jarRim, worldJar);
    registerClickable(jarBadge, worldJar);
  })();

  // ------------------------------------------------------------------------
  // Station: Assam to Arughat starlight bridge
  // ------------------------------------------------------------------------
  var bridgeGroup = new THREE.Group();
  bridgeGroup.position.set(0, 0, -15.5);
  worldGroup.add(bridgeGroup);

  var bridgeCurve = new THREE.QuadraticBezierCurve3(
    new THREE.Vector3(-11.2, 3.42, 0),
    new THREE.Vector3(0, 8.5, 0),
    new THREE.Vector3(11.2, 3.42, 0)
  );
  var cometMesh, cometHalo, cometTrail = [], cometT = 0.06, cometDir = 1, cometFlying = false;
  var bridgeSends = 0;

  function makeTower(x, labelText, orbColorHex, haloMap) {
    var tg = new THREE.Group();
    tg.position.set(x, 0, 0);
    addPad(tg, 1.5, orbColorHex);
    var base = new THREE.Mesh(new THREE.CylinderGeometry(1.02, 1.24, 0.32, 24), new THREE.MeshStandardMaterial({ color: 0x17264c, roughness: 0.58, metalness: 0.3 }));
    base.position.y = 0.16;
    tg.add(base);
    var baseRing = new THREE.Mesh(new THREE.TorusGeometry(1.06, 0.04, 8, 36), goldMetal);
    baseRing.rotation.x = Math.PI / 2;
    baseRing.position.y = 0.34;
    tg.add(baseRing);
    var pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.8, 2.78, 8), new THREE.MeshStandardMaterial({ color: 0x1d2f5e, roughness: 0.52, metalness: 0.35, flatShading: true }));
    pillar.position.y = 1.72;
    tg.add(pillar);
    var collar = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.055, 8, 28), goldMetal);
    collar.rotation.x = Math.PI / 2;
    collar.position.y = 3.12;
    tg.add(collar);
    var orbMat = new THREE.MeshStandardMaterial({ color: orbColorHex, emissive: orbColorHex, emissiveIntensity: 1.0, roughness: 0.22, metalness: 0.2 });
    var orb = new THREE.Mesh(new THREE.SphereGeometry(0.54, 28, 24), orbMat);
    orb.position.y = 3.42;
    tg.add(orb);
    var halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloMap, transparent: true, opacity: 0.78, depthWrite: false, blending: THREE.AdditiveBlending }));
    halo.scale.set(2.9, 2.9, 1);
    halo.position.y = 3.42;
    tg.add(halo);
    var badge = labelSprite(labelText, {}, 4.9);
    badge.position.set(0, 5.15, 0);
    tg.add(badge);
    bridgeGroup.add(tg);
    registerClickable(orb, worldBridge);
    registerClickable(halo, worldBridge);
    registerClickable(badge, worldBridge);
    registerClickable(pillar, worldBridge);
    return orb;
  }

  (function buildBridge() {
    var tubeMat = new THREE.MeshBasicMaterial({ color: 0xffda90, transparent: true, opacity: 0.92 });
    var tube = new THREE.Mesh(new THREE.TubeGeometry(bridgeCurve, 72, 0.13, 8, false), tubeMat);
    bridgeGroup.add(tube);
    [-0.38, 0.38].forEach(function (zOff) {
      var sideCurve = new THREE.QuadraticBezierCurve3(
        new THREE.Vector3(-11.2, 3.5, zOff),
        new THREE.Vector3(0, 8.15, zOff),
        new THREE.Vector3(11.2, 3.5, zOff)
      );
      var side = new THREE.Mesh(new THREE.TubeGeometry(sideCurve, 56, 0.035, 6, false), new THREE.MeshBasicMaterial({ color: 0xffe3ae, transparent: true, opacity: 0.4 }));
      bridgeGroup.add(side);
    });
    for (var m = 1; m < 14; m++) {
      var p = bridgeCurve.getPoint(m / 14);
      var dot = new THREE.Mesh(new THREE.SphereGeometry(0.095, 8, 8), goldBright);
      dot.position.copy(p);
      bridgeGroup.add(dot);
      var gs = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowGold, transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending }));
      gs.scale.set(0.9, 0.9, 1);
      gs.position.copy(p);
      bridgeGroup.add(gs);
    }

    makeTower(-11.2, 'Assam (Me)', 0x7fd4ff, glowCool);
    makeTower(11.2, 'Arughat (Zenii)', 0xff82b0, glowPink);

    var title = labelSprite('Starlight Bridge', {}, 4.8);
    title.position.set(0, 9.9, 0);
    bridgeGroup.add(title);
    registerClickable(title, worldBridge);

    cometMesh = new THREE.Group();
    var core = new THREE.Mesh(new THREE.SphereGeometry(0.27, 18, 18), new THREE.MeshBasicMaterial({ color: 0xfff4d3 }));
    cometMesh.add(core);
    cometHalo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowGold, transparent: true, opacity: 0.95, depthWrite: false, blending: THREE.AdditiveBlending }));
    cometHalo.scale.set(2.7, 2.7, 1);
    cometMesh.add(cometHalo);
    bridgeGroup.add(cometMesh);
    registerClickable(core, worldBridge);
    registerClickable(cometHalo, worldBridge);

    for (var t = 0; t < 7; t++) {
      var sm = new THREE.SpriteMaterial({ map: glowGold, transparent: true, opacity: 0.42 - t * 0.05, depthWrite: false, blending: THREE.AdditiveBlending });
      var sp = new THREE.Sprite(sm);
      sp.scale.set(1.3 - t * 0.13, 1.3 - t * 0.13, 1);
      sp.visible = false;
      bridgeGroup.add(sp);
      cometTrail.push({ sprite: sp, mat: sm, offset: (t + 1) * 0.03 });
    }
    cometMesh.position.copy(bridgeCurve.getPoint(cometT));
  })();

  // ------------------------------------------------------------------------
  // Station: crystal music box
  // ------------------------------------------------------------------------
  var musicGroup = new THREE.Group();
  musicGroup.position.set(12.8, 0, 5.6);
  musicGroup.rotation.y = -0.58;
  worldGroup.add(musicGroup);

  var noteFreqs = [261.63, 293.66, 329.63, 349.23, 392.0, 440.0, 493.88, 523.25];
  var noteKeys = ['A', 'S', 'D', 'F', 'G', 'H', 'J', 'K'];
  var noteNames = ['C', 'D', 'E', 'F', 'G', 'A', 'B', 'C'];
  var noteColors = [0xff6b9d, 0xff9e6b, 0xffd166, 0x7ef29d, 0x6bdcff, 0x8ea4ff, 0xc38eff, 0xff85c8];
  var pillars = [], keyGroup, musicBadge;

  (function buildMusicBox() {
    addPad(musicGroup, 4.65, 0xffd98c);
    var stage = new THREE.Mesh(new THREE.CylinderGeometry(3.9, 4.28, 0.48, 56), new THREE.MeshStandardMaterial({ color: 0x1a2a52, roughness: 0.36, metalness: 0.48 }));
    stage.position.y = 0.24;
    musicGroup.add(stage);
    var inlay = new THREE.Mesh(new THREE.RingGeometry(2.2, 2.31, 72), new THREE.MeshBasicMaterial({ color: 0xffd98c, transparent: true, opacity: 0.34, side: THREE.DoubleSide, depthWrite: false }));
    inlay.rotation.x = -Math.PI / 2;
    inlay.position.y = 0.49;
    musicGroup.add(inlay);
    var inlay2 = new THREE.Mesh(new THREE.RingGeometry(3.5, 3.57, 72), new THREE.MeshBasicMaterial({ color: 0xa9c9ff, transparent: true, opacity: 0.22, side: THREE.DoubleSide, depthWrite: false }));
    inlay2.rotation.x = -Math.PI / 2;
    inlay2.position.y = 0.491;
    musicGroup.add(inlay2);
    for (var s = 0; s < 16; s++) {
      var a = (s / 16) * Math.PI * 2;
      var bulb = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 8), goldBright);
      bulb.position.set(Math.cos(a) * 3.67, 0.52, Math.sin(a) * 3.67);
      musicGroup.add(bulb);
    }

    for (var i = 0; i < 8; i++) {
      var px = -3.15 + i * 0.9;
      var ph = 1.55 + i * 0.23;
      var mat = new THREE.MeshStandardMaterial({
        color: noteColors[i], emissive: noteColors[i], emissiveIntensity: 0.32,
        roughness: 0.18, metalness: 0.16, transparent: true, opacity: 0.92, flatShading: true
      });
      var pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.29, 0.39, ph, 4, 1), mat);
      pillar.rotation.y = Math.PI / 4;
      pillar.position.set(px, 0.52 + ph / 2, 0);
      musicGroup.add(pillar);
      pillars.push({ mesh: pillar, glow: 0, baseY: 0.52 + ph / 2, height: ph, mat: mat });
      (function (idx, mesh) {
        registerClickable(mesh, function () { worldMusicNote(idx); });
      })(i, pillar);
    }

    keyGroup = new THREE.Group();
    keyGroup.position.set(0, 2.0, 2.85);
    var shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 1.25, 12), goldMetal);
    shaft.position.y = 0.15;
    var loop1 = new THREE.Mesh(new THREE.TorusGeometry(0.4, 0.11, 12, 28), goldMetal);
    loop1.position.set(-0.36, 0.96, 0);
    loop1.rotation.z = 0.42;
    var loop2 = new THREE.Mesh(new THREE.TorusGeometry(0.4, 0.11, 12, 28), goldMetal);
    loop2.position.set(0.36, 0.96, 0);
    loop2.rotation.z = -0.42;
    var knob = new THREE.Mesh(new THREE.SphereGeometry(0.17, 14, 14), goldBright);
    knob.position.y = -0.56;
    keyGroup.add(shaft, loop1, loop2, knob);
    musicGroup.add(keyGroup);
    [shaft, loop1, loop2, knob].forEach(function (m) { registerClickable(m, worldMusicKey); });

    musicBadge = labelSprite('Music Box', { rose: true, border: 'rgba(255,190,160,.74)', accent: '#ffb79a', text: '#fff1e2' }, 4.6);
    musicBadge.position.set(0, 5.7, 0);
    musicGroup.add(musicBadge);
    registerClickable(musicBadge, worldMusicKey);
  })();

  // ------------------------------------------------------------------------
  // Station: heart constellation
  // ------------------------------------------------------------------------
  var starReasons = [
    'Your voice when you sing — it turns any ordinary evening into magic.',
    'The way you bring warmth into my life even from miles away.',
    'Your playful banter that always catches me smiling at my screen.',
    'How deeply and honestly you feel everything.',
    'Your gentle heart and the kindness you show without even trying.',
    'Every late-night conversation that makes time disappear.',
    'The courage you carry every single day.',
    'How just seeing your name light up my phone makes my whole day better.',
    'The way you make distance feel temporary and love feel permanent.',
    'Simply being you — Zenii, my favorite person under these stars.'
  ];
  var starGroup = new THREE.Group();
  starGroup.position.set(0, 15.4, -27.4);
  worldGroup.add(starGroup);

  var starPoints = [
    new THREE.Vector3(0, 2.2, 0),
    new THREE.Vector3(-2.6, 3.9, 0),
    new THREE.Vector3(-5.0, 2.4, 0),
    new THREE.Vector3(-4.2, -0.4, 0),
    new THREE.Vector3(-2.0, -2.5, 0),
    new THREE.Vector3(0, -4.4, 0),
    new THREE.Vector3(2.0, -2.5, 0),
    new THREE.Vector3(4.2, -0.4, 0),
    new THREE.Vector3(5.0, 2.4, 0),
    new THREE.Vector3(2.6, 3.9, 0)
  ];
  var starMeshes = [];
  var starHaloSprites = [];
  var starLinesGroup = new THREE.Group();
  starGroup.add(starLinesGroup);

  (function buildStars() {
    var bg = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowPink, transparent: true, opacity: 0.09, depthWrite: false, blending: THREE.AdditiveBlending }));
    bg.scale.set(14, 12, 1);
    bg.position.set(0, -0.2, -0.8);
    starGroup.add(bg);
    var outlineMat = new THREE.LineDashedMaterial({ color: 0x7795d8, transparent: true, opacity: 0.18, dashSize: 0.28, gapSize: 0.25 });
    for (var i = 0; i < starPoints.length; i++) {
      var next = starPoints[(i + 1) % starPoints.length];
      var guideGeo = new THREE.BufferGeometry().setFromPoints([starPoints[i], next]);
      var guide = new THREE.Line(guideGeo, outlineMat);
      guide.computeLineDistances();
      starLinesGroup.add(guide);
    }
    starPoints.forEach(function (pt, idx) {
      var sm = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.56, 0),
        new THREE.MeshStandardMaterial({ color: 0xaad0ff, emissive: 0x3b68c4, emissiveIntensity: 0.72, roughness: 0.2, metalness: 0.25 })
      );
      sm.position.copy(pt);
      starGroup.add(sm);
      var halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowCool, transparent: true, opacity: 0.52, depthWrite: false, blending: THREE.AdditiveBlending }));
      halo.scale.set(2.2, 2.2, 1);
      halo.position.copy(pt);
      starGroup.add(halo);
      sm.userData.index = idx;
      sm.userData.halo = halo;
      starMeshes.push(sm);
      starHaloSprites.push(halo);
      registerClickable(sm, function () { worldStar(idx); });
      registerClickable(halo, function () { worldStar(idx); });
    });
  })();

  // ------------------------------------------------------------------------
  // Station: Nepali sky lanterns
  // ------------------------------------------------------------------------
  var lanternWishes = [
    ['मेरी क्रिसमस, जेनी ✨', 'Merry Christmas, Zenii — may your night glow as warmly as your smile.'],
    ['तिमी मेरो संसार हौ ❤️', 'You are my world — even across every hill and river between us.'],
    ['सधैं मुस्कुराइरहनू 🌸', 'Keep smiling always — your happiness is my favorite Christmas wish.'],
    ['तिम्रो आवाज मेरो मनको गीत हो 🎶', 'Your voice is the song of my heart — never stop singing.'],
    ['तिमी बिना अधुरो छु 🌙', 'Without you, the night sky is incomplete.'],
    ['हरेक जुनीमा तिमी नै चाहिन्छ ✨', 'In every lifetime, I would still find my way back to you.'],
    ['जाडोमा न्यानो माया 🧣', 'Sending you warm love for every chilly winter night in Arughat.'],
    ['म तिमीलाई धेरै माया गर्छु ❤️', 'I love you so much, Zenii — today and every Christmas to come.']
  ];
  var lanternsGroup = new THREE.Group();
  worldGroup.add(lanternsGroup);
  var lanterns = [];
  var lanternIdx = 0;
  var lanternSeen = new Set();

  (function buildLanterns() {
    var profile = [
      new THREE.Vector2(0.34, -0.68),
      new THREE.Vector2(0.56, -0.44),
      new THREE.Vector2(0.68, -0.06),
      new THREE.Vector2(0.63, 0.3),
      new THREE.Vector2(0.48, 0.56),
      new THREE.Vector2(0.3, 0.68)
    ];
    var bodyGeo = new THREE.LatheGeometry(profile, 16);
    var capGeo = new THREE.CylinderGeometry(0.38, 0.42, 0.12, 12);
    var coreGeo = new THREE.SphereGeometry(0.3, 14, 12);
    var hitGeo = new THREE.SphereGeometry(0.88, 12, 10);
    var capMat = new THREE.MeshStandardMaterial({ color: 0x5c1a1b, roughness: 0.65, metalness: 0.3 });
    var coreMat = new THREE.MeshBasicMaterial({ color: 0xfff1b5 });

    for (var i = 0; i < 8; i++) {
      var ang = (212 + (i / 7) * 106) * Math.PI / 180;
      var lr = 14.5 + (i % 2) * 2.2 + (i % 3) * 0.35;
      var lg = new THREE.Group();
      var baseY = 7.4 + (i % 3) * 1.55;
      lg.position.set(Math.cos(ang) * lr, baseY, Math.sin(ang) * lr);

      var bodyMat = new THREE.MeshStandardMaterial({ color: 0xcf4b12, emissive: 0xff5e1f, emissiveIntensity: 0.42, roughness: 0.5, metalness: 0.02, transparent: true, opacity: 0.97, side: THREE.DoubleSide });
      var body = new THREE.Mesh(bodyGeo, bodyMat);
      body.scale.set(1.04, 1.04, 1.04);
      var core = new THREE.Mesh(coreGeo, coreMat);
      core.scale.set(1, 1.55, 1);
      core.position.y = -0.06;
      var capTop = new THREE.Mesh(capGeo, capMat);
      capTop.position.y = 0.7;
      var capBottom = new THREE.Mesh(capGeo, capMat);
      capBottom.position.y = -0.7;
      capBottom.scale.set(0.74, 1, 0.74);
      var halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowGold, transparent: true, opacity: 0.48, depthWrite: false, blending: THREE.AdditiveBlending }));
      halo.scale.set(3.8, 3.8, 1);
      halo.position.y = -0.04;
      var hit = new THREE.Mesh(hitGeo, new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }));
      lg.add(halo, body, core, capTop, capBottom, hit);
      lanternsGroup.add(lg);
      lanterns.push({ group: lg, baseY: baseY, phase: i * 0.82, lift: 0, halo: halo, bodyMat: bodyMat, index: i });

      (function (idx, lObj) {
        function onClick() { worldLantern(idx); }
        registerClickable(body, onClick);
        registerClickable(hit, onClick);
        registerClickable(core, onClick);
      })(i, lanterns[i]);
    }
  })();

  // ------------------------------------------------------------------------
  // Station: compliment tree
  // ------------------------------------------------------------------------
  var compliments = [
    'You have the kindest, brightest soul I have ever known.',
    'Your singing could melt the snow right off the Himalayas.',
    'Even on your quietest days, you make my world feel warmer.',
    'Your smile is genuinely my favorite sight in the entire universe.',
    'You are effortlessly adorable — even when you pretend to be mad at me.',
    'You make every ordinary day feel like Christmas morning.',
    'Your strength and softness together are rare and unforgettable.',
    'You are my favorite notification, my favorite voice, and my favorite person.'
  ];
  var treeGroup = new THREE.Group();
  treeGroup.position.set(13.0, 0, -8.0);
  worldGroup.add(treeGroup);
  addPad(treeGroup, 4.0, 0xffd98c);
  var treeStar, treeStarHalo, treeBadge, ornaments = [];
  var complimentIdx = 0;
  var ornamentSeen = new Set();

  (function buildTree() {
    var trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.58, 1.45, 12), new THREE.MeshStandardMaterial({ color: 0x5b3722, roughness: 0.92 }));
    trunk.position.y = 0.72;
    treeGroup.add(trunk);
    var pineMat = new THREE.MeshStandardMaterial({ color: 0x0d3d33, roughness: 0.86, flatShading: true });
    var snowMat = new THREE.MeshStandardMaterial({ color: 0xd3e0f8, roughness: 0.9, flatShading: true });
    var tiers = [
      { r: 3.2, h: 2.9, y: 2.55 },
      { r: 2.62, h: 2.55, y: 4.25 },
      { r: 2.0, h: 2.25, y: 5.82 },
      { r: 1.36, h: 1.95, y: 7.25 }
    ];
    tiers.forEach(function (t) {
      var cone = new THREE.Mesh(new THREE.ConeGeometry(t.r, t.h, 11, 1), pineMat);
      cone.position.y = t.y;
      cone.rotation.y = t.y;
      treeGroup.add(cone);
      var snowCap = new THREE.Mesh(new THREE.ConeGeometry(t.r * 0.43, t.h * 0.4, 11, 1), snowMat);
      snowCap.position.y = t.y + t.h * 0.3;
      snowCap.rotation.y = t.y + 0.3;
      treeGroup.add(snowCap);
    });

    treeStar = new THREE.Mesh(new THREE.OctahedronGeometry(0.52, 0), new THREE.MeshBasicMaterial({ color: 0xffe18a }));
    treeStar.position.y = 9.02;
    treeGroup.add(treeStar);
    treeStarHalo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowGold, transparent: true, opacity: 0.8, depthWrite: false, blending: THREE.AdditiveBlending }));
    treeStarHalo.scale.set(2.8, 2.8, 1);
    treeStarHalo.position.y = 9.02;
    treeGroup.add(treeStarHalo);

    (function addTreeLights() {
      var n = 170;
      var pos = new Float32Array(n * 3);
      var col = new Float32Array(n * 3);
      var cG = new THREE.Color(0xffd88f), cP = new THREE.Color(0xff93b4), cB = new THREE.Color(0xa8d4ff);
      for (var i = 0; i < n; i++) {
        var tier = tiers[i % tiers.length];
        var frac = Math.random();
        var a = Math.random() * Math.PI * 2;
        var rr = tier.r * (1 - frac * 0.93) + 0.06;
        pos[i * 3] = Math.cos(a) * rr;
        pos[i * 3 + 1] = tier.y - tier.h / 2 + frac * tier.h;
        pos[i * 3 + 2] = Math.sin(a) * rr;
        var c = i % 3 === 0 ? cP : (i % 3 === 1 ? cG : cB);
        col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
      }
      var geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
      var pts = new THREE.Points(geo, new THREE.PointsMaterial({ size: 0.19, vertexColors: true, map: glowWhite, transparent: true, opacity: 0.95, depthWrite: false, blending: THREE.AdditiveBlending }));
      treeGroup.add(pts);
    })();

    var ornCoords = [
      [2.2, 2.12, 1.25], [-2.08, 2.3, 1.3], [0.2, 2.45, 2.52], [-1.68, 3.95, 0.92],
      [1.62, 4.15, 1.0], [0.0, 4.55, 1.82], [0.92, 5.68, 0.7], [-0.88, 5.8, 0.68]
    ];
    ornCoords.forEach(function (c, idx) {
      var col = idx % 2 === 0 ? 0xffd166 : 0xff75a0;
      var orn = new THREE.Mesh(
        new THREE.SphereGeometry(0.3, 20, 16),
        new THREE.MeshStandardMaterial({ color: col, emissive: idx % 2 === 0 ? 0x8a5800 : 0x8f1a46, emissiveIntensity: 0.78, metalness: 0.7, roughness: 0.18 })
      );
      orn.position.set(c[0], c[1], c[2]);
      treeGroup.add(orn);
      var cap = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 0.11, 8), goldMetal);
      cap.position.set(c[0], c[1] + 0.33, c[2]);
      treeGroup.add(cap);
      var halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: idx % 2 === 0 ? glowGold : glowPink, transparent: true, opacity: 0.5, depthWrite: false, blending: THREE.AdditiveBlending }));
      halo.scale.set(1.45, 1.45, 1);
      halo.position.set(c[0], c[1], c[2] + 0.05);
      treeGroup.add(halo);
      ornaments.push({ mesh: orn, halo: halo, color: col, index: idx });
      registerClickable(orn, function () { worldTree(idx); });
      registerClickable(halo, function () { worldTree(idx); });
    });

    treeBadge = labelSprite('Compliment Tree', { rose: true, border: 'rgba(255,190,160,.74)', accent: '#ffb79a', text: '#fff1e2' }, 5.0);
    treeBadge.position.set(0, 10.35, 0);
    treeGroup.add(treeBadge);
    registerClickable(treeBadge, worldTree);
  })();

  // ------------------------------------------------------------------------
  // Station: wax-sealed letter
  // ------------------------------------------------------------------------
  var letterGroup = new THREE.Group();
  letterGroup.position.set(0, 0, 14.2);
  letterGroup.rotation.y = Math.PI;
  worldGroup.add(letterGroup);
  addPad(letterGroup, 3.0, 0xffd98c);
  var letterBadge, letterHalo;

  (function buildLetterStation() {
    var desk = new THREE.Mesh(new THREE.CylinderGeometry(1.78, 2.1, 0.7, 36), new THREE.MeshStandardMaterial({ color: 0x1d2e59, roughness: 0.58, metalness: 0.28 }));
    desk.position.y = 0.35;
    letterGroup.add(desk);
    var deskRing = new THREE.Mesh(new THREE.TorusGeometry(2.02, 0.045, 8, 48), goldMetal);
    deskRing.rotation.x = Math.PI / 2;
    deskRing.position.y = 0.72;
    letterGroup.add(deskRing);

    var envelope = new THREE.Mesh(new THREE.BoxGeometry(2.9, 0.16, 1.9), new THREE.MeshStandardMaterial({ color: 0xf8ead2, roughness: 0.6, metalness: 0.02 }));
    envelope.position.y = 0.88;
    letterGroup.add(envelope);

    var flapGeo = new THREE.BufferGeometry();
    flapGeo.setAttribute('position', new THREE.Float32BufferAttribute([
      -1.38, 0.975, 0.73,
      1.38, 0.975, 0.73,
      0, 0.975, -0.15
    ], 3));
    flapGeo.computeVertexNormals();
    var flap = new THREE.Mesh(flapGeo, new THREE.MeshStandardMaterial({ color: 0xead5b0, roughness: 0.7, side: THREE.DoubleSide }));
    letterGroup.add(flap);

    var seal = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 0.1, 28), new THREE.MeshStandardMaterial({ color: 0xb81432, emissive: 0x560616, emissiveIntensity: 0.62, roughness: 0.3, metalness: 0.18 }));
    seal.position.set(0, 1.015, 0.1);
    letterGroup.add(seal);
    var sealRing = new THREE.Mesh(new THREE.TorusGeometry(0.35, 0.028, 8, 28), new THREE.MeshStandardMaterial({ color: 0xf4cf8e, metalness: 0.7, roughness: 0.25 }));
    sealRing.rotation.x = Math.PI / 2;
    sealRing.position.set(0, 1.062, 0.1);
    letterGroup.add(sealRing);
    var sealHeart = new THREE.Mesh(new THREE.OctahedronGeometry(0.11, 0), new THREE.MeshBasicMaterial({ color: 0xffd9a0 }));
    sealHeart.position.set(0, 1.075, 0.1);
    sealHeart.scale.set(1, 0.5, 1);
    letterGroup.add(sealHeart);

    letterHalo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowWarm, transparent: true, opacity: 0.34, depthWrite: false, blending: THREE.AdditiveBlending }));
    letterHalo.scale.set(4.6, 4.6, 1);
    letterHalo.position.set(0, 1.3, -0.4);
    letterGroup.add(letterHalo);

    letterBadge = labelSprite('A Letter for You', {}, 4.9);
    letterBadge.position.set(0, 2.95, 0);
    letterGroup.add(letterBadge);

    [envelope, flap, seal, sealRing, sealHeart, letterBadge].forEach(function (m) { registerClickable(m, worldLetter); });
  })();

  // ------------------------------------------------------------------------
  // Station: warm hug orb
  // ------------------------------------------------------------------------
  var hugGroup = new THREE.Group();
  hugGroup.position.set(-8.6, 2.9, 12.0);
  worldGroup.add(hugGroup);
  var hugOrb, hugHalo, hugRing1, hugRing2, hugLight, hugBadge;

  (function buildHugOrb() {
    hugHalo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowPink, transparent: true, opacity: 0.58, depthWrite: false, blending: THREE.AdditiveBlending }));
    hugHalo.scale.set(5.0, 5.0, 1);
    hugGroup.add(hugHalo);
    hugOrb = new THREE.Mesh(
      new THREE.SphereGeometry(0.96, 36, 28),
      new THREE.MeshPhysicalMaterial({ color: 0xff8fab, emissive: 0xff557f, emissiveIntensity: 0.88, roughness: 0.2, metalness: 0.05, clearcoat: 1, clearcoatRoughness: 0.22 })
    );
    hugGroup.add(hugOrb);
    hugRing1 = new THREE.Mesh(new THREE.TorusGeometry(1.36, 0.048, 10, 48), new THREE.MeshBasicMaterial({ color: 0xffd98c, transparent: true, opacity: 0.84 }));
    hugGroup.add(hugRing1);
    hugRing2 = new THREE.Mesh(new THREE.TorusGeometry(1.64, 0.03, 8, 48), new THREE.MeshBasicMaterial({ color: 0xff9fc0, transparent: true, opacity: 0.56 }));
    hugRing2.rotation.x = 1.1;
    hugRing2.rotation.y = 0.5;
    hugGroup.add(hugRing2);
    hugLight = new THREE.PointLight(0xff7aa8, 0, 24);
    hugLight.position.y = 0.4;
    hugGroup.add(hugLight);
    var hit = new THREE.Mesh(new THREE.SphereGeometry(1.55, 14, 12), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }));
    hugGroup.add(hit);
    hugBadge = labelSprite('Warm Hug', { rose: true, border: 'rgba(255,170,196,.74)', accent: '#ffb1c8', text: '#ffe8ee' }, 4.6);
    hugBadge.position.set(0, 2.25, 0);
    hugGroup.add(hugBadge);
    [hugOrb, hit, hugBadge].forEach(function (m) { registerClickable(m, worldHug); });
  })();

  // ------------------------------------------------------------------------
  // Story state and content
  // ------------------------------------------------------------------------
  var discovered = new Set();
  var currentChapter = 'valley';
  var storyOpen = false;
  var autoOpenTimer = null;

  var promises = [
    'I promise to always listen to you sing and be your loudest fan.',
    'I promise to stand by you through every quiet night and every bright morning.',
    'I promise to never let miles between Assam and Arughat make you feel alone.',
    'I promise to make you smile even on the days you feel like hiding from the world.',
    'I promise to cherish your laughter like my favorite melody.',
    'I promise to be patient, gentle, and honest with your heart.',
    'I promise to celebrate every little win in your life as if it were my own.',
    'I promise to remind you how deeply loved you are whenever doubt creeps in.',
    'I promise to keep choosing you, not just on Christmas, but every single day.',
    'I promise to protect our warmth and never take a single moment with you for granted.',
    'I promise to cross every distance until our winter nights are spent side by side.',
    'I promise you my whole heart, Zenii — today, tomorrow, and always.'
  ];
  var promiseIdx = -1;
  var promisesSeen = new Set();

  var loveLevel = 1;
  var heartTapCount = 0;
  var heartCompleted = false;
  var levelPct = [20, 45, 70, 95, 100, 100];
  var levelLabel = ['20%', '45%', '70%', '95%', '100%', '∞%'];
  var heartMaxLines = [
    'Still ∞%. The meter gave up counting a long time ago.',
    'The crystal is full. My heart is still filling.',
    'Keep tapping. Every beat is still for you, Zenii.',
    'No ceiling. No limit. Just more.',
    'This meter broke on purpose. I wanted it that way.',
    'Another beat? Good. I was hoping you would stay.'
  ];

  function spawnHeartFloat() {
    var meter = document.querySelector('.love-meter');
    if (!meter) return;
    var h = document.createElement('span');
    h.className = 'float-heart';
    h.textContent = '♥';
    h.style.left = (22 + Math.random() * 56).toFixed(1) + '%';
    h.style.setProperty('--rot', (Math.random() * 30 - 15).toFixed(0) + 'deg');
    meter.appendChild(h);
    setTimeout(function () { if (h.parentNode) h.parentNode.removeChild(h); }, 1600);
  }

  var lullabyTimers = [];
  var silentNight = [
    [4, 0], [5, 500], [4, 750], [2, 1150],
    [4, 1900], [5, 2400], [4, 2650], [2, 3050],
    [7, 3850], [7, 4500], [6, 4950],
    [5, 5750], [5, 6400], [4, 6850],
    [5, 7650], [5, 8250], [7, 8650], [6, 9150], [5, 9500],
    [4, 10050], [5, 10550], [4, 10850], [2, 11300]
  ];

  // ------------------------------------------------------------------------
  // Valley
  // ------------------------------------------------------------------------
  function renderValley() {
    return `
      <p class="lead">You opened it. Welcome to a little Himalayan world made only for you, Zenii.</p>
      <p>Every light in this valley is something I wanted to say: I love your voice, I love your heart, and I would cross every mountain between Assam and Arughat just to see you smile.</p>
      <button class="btn btn--gold wide" type="button" data-goto="heart">
        <span>Begin with the heart</span>${icon('i-arrow-right')}
      </button>
      <div class="stats">
        <div class="stat"><strong>10</strong><span>little worlds</span></div>
        <div class="stat"><strong>12</strong><span>promises</span></div>
        <div class="stat"><strong>∞</strong><span>love</span></div>
      </div>
      <div class="tip-list">
        <div class="tip">${icon('i-pointer')}<span>Drag to look around. Scroll or pinch to zoom.</span></div>
        <div class="tip">${icon('i-spark')}<span>Tap any glowing object, or wander using the chapters below.</span></div>
      </div>
      <p class="footnote">Twelve chapters. No hurry. Stay as long as you like.</p>
      <div class="valley-signature">${icon('i-heart')}<span>Built by hand, from my heart to yours.</span></div>
    `;
  }
  function bindValley(root) {
    var go = $('[data-goto]', root);
    if (go) go.addEventListener('click', function () { openChapter('heart'); });
  }

  // ------------------------------------------------------------------------
  // Heart
  // ------------------------------------------------------------------------
  function setMeterVisual() {
    var s = Math.min(1.025, 0.2 + (loveLevel - 1) * 0.165);
    meterFill.scale.y = s;
    meterFill.position.y = 0.6 + 3.8 * s / 2;
    meterCore.scale.y = s;
    meterCore.position.y = meterFill.position.y;
    meterHalo.material.opacity = 0.4 + (loveLevel - 1) * 0.08;
    meterHalo.scale.set(2.4 + loveLevel * 0.22, 2.4 + loveLevel * 0.22, 1);
  }
  // Start with the first bar already glowing.
  setMeterVisual();

  function renderHeart() {
    var maxed = loveLevel >= 6;
    var pct = levelPct[loveLevel - 1];
    var noteText;
    if (maxed) noteText = heartMaxLines[Math.max(0, heartTapCount - 1) % heartMaxLines.length];
    else if (heartTapCount === 0) noteText = 'Tap the heart in the valley, or send a heartbeat below.';
    else noteText = ['One little beat.', 'It is getting warmer.', 'Almost full.', 'So close to overflowing.', 'One more beat.'][Math.min(loveLevel - 1, 4)] || 'Keep going.';
    return `
      <p class="lead">It beats for you, Zenii. Tap the heart and watch the crystal fill.</p>
      <div class="love-meter${maxed ? ' max' : ''}" role="group" aria-label="Love meter">
        <div class="love-meter__top"><span>Crystal love meter</span><strong>${maxed ? '∞%' : pct}</strong></div>
        <div class="love-track"><div class="love-fill" style="width:${pct}%"></div></div>
        <p class="love-note">${noteText}</p>
        ${maxed ? `<p class="love-beats" id="love-beats">${heartTapCount} heartbeats so far · all yours</p>` : ''}
      </div>
      <button class="btn btn--rose wide" id="heartbeat-btn" type="button">${icon('i-heart')}<span>${maxed ? 'Send another heartbeat' : 'Send a heartbeat'}</span></button>
      <p class="footnote">${maxed ? 'Full is not a stop sign. Tap as long as you like.' : 'No limit. It overflowed a long time ago.'}</p>
    `;
  }
  function bindHeart(root) {
    var btn = $('#heartbeat-btn', root);
    if (btn) btn.addEventListener('click', heartbeatAction);
  }
  function heartbeatAction() {
    heartTapCount++;
    if (loveLevel < 6) loveLevel++;
    heartPulseBoost = 1.0;
    var maxed = loveLevel >= 6;
    setMeterVisual();
    playChime(392 + loveLevel * 75, 1.1, 0.1, 'sine');
    spawnBurst(new THREE.Vector3(0, 5.2, 0.4), maxed ? 0xffd884 : 0xff5c96, maxed ? 72 : 32);
    if (maxed && !heartCompleted) {
      heartCompleted = true;
      playArpeggio([523.25, 659.25, 783.99, 1046.5, 1318.51], 82);
      showToast('Love meter overflowed. ∞% — beyond the Himalayas, Zenii.', 3600);
    } else if (maxed) {
      if (heartTapCount % 10 === 0) showToast('Ten more heartbeats. Still counting. Still yours.', 2200);
    } else {
      showToast('Heart pulsed. The crystal is filling up.', 1800);
    }
    if (currentChapter === 'heart' && storyOpen) refreshPanel();
    if (maxed && currentChapter === 'heart' && storyOpen) spawnHeartFloat();
  }

  // ------------------------------------------------------------------------
  // Promises
  // ------------------------------------------------------------------------
  function renderPromises() {
    var has = promiseIdx >= 0;
    var num = has ? promiseIdx + 1 : 1;
    var quote = has ? promises[promiseIdx] : 'Twelve promises are waiting inside the jar. Tap below to unfold the first one.';
    var dots = '';
    for (var i = 0; i < promises.length; i++) {
      var cls = i === promiseIdx ? 'current' : (promisesSeen.has(i) ? 'seen' : '');
      dots += '<i class="' + cls + '"></i>';
    }
    var btnText = !has ? 'Unfold the first promise' : (promiseIdx === promises.length - 1 ? 'Read them again' : 'Draw another promise');
    var allSeen = promisesSeen.size >= promises.length;
    return `
      <p class="lead">Twelve little promises, sealed in glass and starlight.</p>
      <p class="hide-mobile">No big speeches. Just quiet, everyday things I mean with my whole chest.</p>
      <div class="paper-card">
        <div class="paper-card__label">${icon('i-heart')} Promise ${pad2(num)} of 12</div>
        <blockquote>${quote}</blockquote>
        <div class="paper-card__foot">
          <div class="dots-row" aria-hidden="true">${dots}</div>
          <span>Forever, Sushanta</span>
        </div>
      </div>
      ${allSeen ? `<p class="gift-complete">${icon('i-heart')}<span>All twelve read. All twelve true. Every one of them is for you.</span></p>` : ''}
      <button class="btn btn--gold wide" id="draw-promise" type="button">${icon('i-jar')}<span>${btnText}</span></button>
      <p class="footnote">Tap the jar in the valley any time to pull out another.</p>
    `;
  }
  function bindPromises(root) {
    var btn = $('#draw-promise', root);
    if (btn) btn.addEventListener('click', function () { drawNextPromise(false); });
  }
  function drawNextPromise() {
    promiseIdx = (promiseIdx + 1) % promises.length;
    promisesSeen.add(promiseIdx);
    corkPop = 1;
    playChime(587.33 + promiseIdx * 22, 1.1, 0.1, 'sine');
    spawnBurst(new THREE.Vector3(-12.4, 3.9, 6.4), 0xffe28a, 28);
    showToast('Promise ' + pad2(promiseIdx + 1) + ' of 12 unfolded.', 2200);
    if (currentChapter === 'jar' && storyOpen) refreshPanel();
  }

  // ------------------------------------------------------------------------
  // Bridge
  // ------------------------------------------------------------------------
  function renderBridge() {
    var toArughat = cometT < 0.5;
    var status;
    if (cometFlying) status = 'Your love is on its way ' + (cometDir > 0 ? 'to Arughat' : 'to Assam') + ' ...';
    else if (cometT >= 0.945) status = 'Delivered. Arughat felt that one.';
    else if (cometT <= 0.055) status = 'Delivered. Assam felt that one.';
    else status = 'The bridge is lit. Send a little love across.';
    var left = (8 + cometT * 84).toFixed(2);
    var btnLabel = cometFlying ? 'Love is in the air ...' : (toArughat ? 'Send love to Arughat' : 'Send love to Assam');
    return `
      <p class="lead">Two places. One heart. Distance never stood a chance.</p>
      <p class="hide-mobile">Every evening, the miles between Assam and Arughat get a little smaller. Until then, I will keep sending love across the sky.</p>
      <div class="bridge-viz" role="img" aria-label="Starlight bridge from Assam to Arughat">
        <div class="place"><span class="place-dot place-dot--cool"></span><strong>Assam</strong><small>where I am</small></div>
        <div class="bridge-line"><span class="bridge-comet" id="comet-dot" style="left:${left}%"></span></div>
        <div class="place right"><span class="place-dot place-dot--rose"></span><strong>Arughat</strong><small>where you are</small></div>
      </div>
      <p class="bridge-status">${status}</p>
      ${bridgeSends > 0 ? `<p class="bridge-tally">${bridgeSends} ${bridgeSends === 1 ? 'piece' : 'pieces'} of love sent across so far.</p>` : ''}
      <button class="btn btn--gold wide" id="send-love" type="button"${cometFlying ? ' disabled' : ''}>${icon('i-send')}<span>${btnLabel}</span></button>
      <p class="footnote">Distance means nothing when you mean everything.</p>
    `;
  }
  function bindBridge(root) {
    var btn = $('#send-love', root);
    if (btn) btn.addEventListener('click', function () { launchComet(); });
  }
  function launchComet() {
    if (cometFlying) return;
    cometDir = cometT < 0.5 ? 1 : -1;
    cometFlying = true;
    playArpeggio([523.25, 659.25, 783.99, 987.77], 72);
    var wp = bridgeCurve.getPoint(cometT);
    spawnBurst(new THREE.Vector3(wp.x, wp.y + 0.2, -15.5), cometDir > 0 ? 0x9fd9ff : 0xffa0c0, 18);
    showToast(cometDir > 0 ? 'Love is flying from Assam to Arughat ...' : 'Love is flying from Arughat to Assam ...', 2400);
    if (currentChapter === 'bridge' && storyOpen) refreshPanel();
  }
  function onCometArrival(dir) {
    var x = dir > 0 ? 11.2 : -11.2;
    spawnBurst(new THREE.Vector3(x, 4.0, -15.5), dir > 0 ? 0xffa0c0 : 0x9fd9ff, 48);
    bridgeSends++;
    playArpeggio(bridgeSends % 2 ? [523.25, 659.25, 783.99, 1046.5] : [587.33, 698.46, 880, 1174.66], 78);
    showToast(dir > 0 ? 'Delivered to Arughat. Consider yourself hugged.' : 'Delivered to Assam. I felt that one.', 3000);
    if (currentChapter === 'bridge' && storyOpen) refreshPanel();
  }

  // ------------------------------------------------------------------------
  // Music box
  // ------------------------------------------------------------------------
  function renderMusic() {
    var keysHtml = '';
    for (var i = 0; i < noteFreqs.length; i++) {
      keysHtml += `<button class="music-key" type="button" data-note="${i}" style="--kc:${hexCss(noteColors[i])}" aria-label="Play ${noteNames[i]}"><span class="kb">${noteKeys[i]}</span><span class="key-glow"></span><span class="note">${noteNames[i]}</span></button>`;
    }
    var lullabyHtml = lullabyPlaying
      ? '<span class="music-playing"><span class="eq"><i></i><i></i><i></i></span> Pause the music box</span>'
      : icon('i-music') + '<span>Play “Silent Night”</span>';
    return `
      <p class="lead">For my favorite singer. A little music box, made of winter light.</p>
      <p class="hide-mobile">Tap the crystal keys and play your own tune, or let the music box sing you a lullaby.</p>
      <div class="keys" role="group" aria-label="Crystal music keys">${keysHtml}</div>
      <button class="btn btn--gold wide" id="lullaby-btn" type="button">${lullabyHtml}</button>
      <p class="footnote">You can also use keys A S D F G H J K on your keyboard.</p>
    `;
  }
  function bindMusic(root) {
    $$('.music-key', root).forEach(function (btn) {
      btn.addEventListener('click', function () {
        var idx = parseInt(btn.getAttribute('data-note'), 10);
        triggerNote(idx, false);
      });
    });
    var lullabyBtn = $('#lullaby-btn', root);
    if (lullabyBtn) lullabyBtn.addEventListener('click', toggleLullaby);
  }
  function triggerNote(idx, soft) {
    if (idx < 0 || idx >= pillars.length) return;
    var p = pillars[idx];
    p.glow = 1.0;
    playChime(noteFreqs[idx], soft ? 1.15 : 1.3, soft ? 0.07 : 0.1, 'sine');
    if (!soft) {
      var wp = new THREE.Vector3();
      p.mesh.getWorldPosition(wp);
      wp.y += 0.8;
      spawnBurst(wp, noteColors[idx], 14);
    }
    var el = document.querySelector('.music-key[data-note="' + idx + '"]');
    if (el) {
      el.classList.add('active');
      clearTimeout(el._noteTimer);
      el._noteTimer = setTimeout(function () { el.classList.remove('active'); }, 240);
    }
  }
  function stopLullaby(showMsg) {
    lullabyPlaying = false;
    lullabyTimers.forEach(clearTimeout);
    lullabyTimers = [];
    if (soundOn && !isHugging) startBgm();
    updateAmbient();
    if (currentChapter === 'music' && storyOpen) refreshPanel();
    if (showMsg) showToast('Music box paused.', 1700);
  }
  function toggleLullaby() {
    if (lullabyPlaying) { stopLullaby(true); return; }
    lullabyPlaying = true;
    ensureAudio();
    pauseBgm();
    updateAmbient();
    if (currentChapter === 'music' && storyOpen) refreshPanel();
    showToast('Playing “Silent Night” for our favorite singer. 🎶', 3200);
    silentNight.forEach(function (pair) {
      var id = setTimeout(function () {
        if (lullabyPlaying) triggerNote(pair[0], true);
      }, pair[1]);
      lullabyTimers.push(id);
    });
    var endId = setTimeout(function () {
      if (!lullabyPlaying) return;
      lullabyPlaying = false;
      lullabyTimers = [];
      if (soundOn && !isHugging) startBgm();
      updateAmbient();
      if (currentChapter === 'music' && storyOpen) refreshPanel();
      showToast('The music box finished its song. 🎵', 2200);
    }, 12600);
    lullabyTimers.push(endId);
  }

  // ------------------------------------------------------------------------
  // Stars
  // ------------------------------------------------------------------------
  var starsLit = [false, false, false, false, false, false, false, false, false, false];
  var currentStar = -1;

  function countLitStars() {
    var n = 0;
    for (var i = 0; i < starsLit.length; i++) if (starsLit[i]) n++;
    return n;
  }

  function renderStars() {
    var count = countLitStars();
    var reason = currentStar >= 0 ? starReasons[currentStar] : 'Tap a star to light it and uncover one more reason I adore you.';
    var pips = '';
    for (var i = 0; i < 10; i++) pips += '<i class="' + (starsLit[i] ? 'lit' : '') + '"></i>';
    var grid = '';
    for (var j = 0; j < 10; j++) {
      grid += `<button class="star-btn${starsLit[j] ? ' lit' : ''}${currentStar === j ? ' current' : ''}" type="button" data-star="${j}" aria-label="Star ${j + 1}${starsLit[j] ? ', lit' : ''}">${icon('i-star')}<span>${j + 1}</span></button>`;
    }
    var complete = count === 10 ? `<div class="star-complete">${icon('i-spark')}<span>All ten stars lit. You are my whole sky, Zenii.</span></div>` : '';
    return `
      <p class="lead">Ten stars. Ten reasons. Together they make a heart.</p>
      <p class="hide-mobile">Tap them one by one. Each one holds something true about you that I would say out loud every day if I could.</p>
      <div class="star-progress"><span>${count} of 10 lit</span><div class="star-pips" aria-hidden="true">${pips}</div></div>
      <div class="reason-card">
        <span class="reason-card__star">${icon('i-star')}</span>
        <p class="${currentStar < 0 ? 'is-placeholder' : ''}">${reason}</p>
      </div>
      <div class="star-grid" role="group" aria-label="Constellation stars">${grid}</div>
      ${complete}
      <p class="footnote">You can also tap the stars floating above the bridge.</p>
    `;
  }
  function bindStars(root) {
    $$('.star-btn', root).forEach(function (btn) {
      btn.addEventListener('click', function () {
        revealStar(parseInt(btn.getAttribute('data-star'), 10), { toast: true });
      });
    });
  }
  function revealStar(idx, opts) {
    opts = opts || {};
    if (idx < 0 || idx >= starPoints.length) return;
    currentStar = idx;
    var newly = !starsLit[idx];
    if (newly) {
      starsLit[idx] = true;
      var sm = starMeshes[idx];
      sm.material.color.setHex(0xffe184);
      sm.material.emissive.setHex(0xffb830);
      sm.material.emissiveIntensity = 1.2;
      var halo = sm.userData.halo;
      halo.material.map = glowGold;
      halo.material.opacity = 0.9;
      halo.material.needsUpdate = true;
      halo.scale.set(3.0, 3.0, 1);
      var nextPt = starPoints[(idx + 1) % starPoints.length];
      var lineGeo = new THREE.BufferGeometry().setFromPoints([starPoints[idx], nextPt]);
      var line = new THREE.Line(lineGeo, new THREE.LineBasicMaterial({ color: 0xffdf85, transparent: true, opacity: 0.88 }));
      starLinesGroup.add(line);
      var wp = new THREE.Vector3();
      sm.getWorldPosition(wp);
      spawnBurst(wp, 0xffe184, 30);
      playChime(523.25 + idx * 48, 1.15, 0.09, 'sine');
    } else {
      playChime(523.25 + idx * 48, 0.65, 0.06, 'sine');
    }
    var count = countLitStars();
    if (newly && count === 10) {
      playArpeggio([523.25, 659.25, 783.99, 1046.5, 1318.51], 82);
      showToast('Constellation complete. Every star in the sky spells you, Zenii.', 4000);
    } else if (newly && opts.toast) {
      showToast('Star ' + pad2(idx + 1) + ' is lit. ' + count + ' of 10.', 1700);
    }
    if (currentChapter === 'stars' && storyOpen) refreshPanel();
  }

  // ------------------------------------------------------------------------
  // Lanterns
  // ------------------------------------------------------------------------
  function renderLanterns() {
    var w = lanternWishes[lanternIdx];
    var pills = '';
    for (var i = 0; i < lanternWishes.length; i++) {
      pills += `<button class="num-pill rose${i === lanternIdx ? ' active' : ''}${lanternSeen.has(i) ? ' seen' : ''}" type="button" data-lantern="${i}" aria-label="Sky lantern ${i + 1}">${i + 1}</button>`;
    }
    return `
      <p class="lead">Eight wishes, written in Nepali and English, floating toward Arughat.</p>
      <p class="hide-mobile">Some nights the distance feels loud. So I sent my wishes up into the sky instead. Tap a lantern and watch it rise.</p>
      <div class="theme-card">
        <div class="theme-card__label">${icon('i-lantern')} Sky lantern ${pad2(lanternIdx + 1)} / 08</div>
        <h3 class="devanagari">${w[0]}</h3>
        <p class="wish-en">${w[1]}</p>
        <div class="theme-card__foot hide-mobile"><span>Wish ${pad2(lanternIdx + 1)} of 08</span><span>For Zenii</span></div>
      </div>
      <div class="num-grid" role="group" aria-label="Choose a lantern">${pills}</div>
      <button class="btn btn--rose wide" id="next-lantern" type="button">${icon('i-lantern')}<span>Lift another lantern</span></button>
      <p class="footnote hide-mobile">Eight wishes floating from my sky to yours.</p>
    `;
  }
  function bindLanterns(root) {
    $$('[data-lantern]', root).forEach(function (btn) {
      btn.addEventListener('click', function () { selectLantern(parseInt(btn.getAttribute('data-lantern'), 10), false); });
    });
    var next = $('#next-lantern', root);
    if (next) next.addEventListener('click', function () { selectLantern((lanternIdx + 1) % lanternWishes.length, false); });
  }
  function selectLantern(idx, fromWorld) {
    idx = ((idx % lanterns.length) + lanterns.length) % lanterns.length;
    lanternIdx = idx;
    lanternSeen.add(idx);
    var l = lanterns[idx];
    l.lift = 2.9;
    playChime(440 + idx * 42, 1.2, 0.09, 'sine');
    if (fromWorld) {
      var wp = new THREE.Vector3();
      l.group.getWorldPosition(wp);
      spawnBurst(wp, 0xffaa55, 30);
      showToast(lanternWishes[idx][0] + ' — ' + lanternWishes[idx][1], 4200);
    }
    if (currentChapter === 'lanterns' && storyOpen) refreshPanel();
  }

  // ------------------------------------------------------------------------
  // compliment tree
  // ------------------------------------------------------------------------
  function renderTree() {
    var text = compliments[complimentIdx];
    var pills = '';
    for (var i = 0; i < compliments.length; i++) {
      pills += `<button class="num-pill${i === complimentIdx ? ' active' : ''}${ornamentSeen.has(i) ? ' seen' : ''}" type="button" data-ornament="${i}" aria-label="Ornament ${i + 1}">${i + 1}</button>`;
    }
    return `
      <p class="lead">Every ornament on this tree holds one true thing about you.</p>
      <p class="hide-mobile">No wrapping paper. No ribbon. Just eight things I mean with my whole heart.</p>
      <div class="theme-card compliment-card">
        <div class="orn-pin"><span></span></div>
        <div class="theme-card__label">${icon('i-tree')} Ornament ${pad2(complimentIdx + 1)} / 08</div>
        <p class="compliment-text">“${text}”</p>
        <div class="theme-card__foot hide-mobile"><span>Hung with love</span><span>For Zenii</span></div>
      </div>
      ${ornamentSeen.size >= compliments.length ? `<p class="gift-complete">${icon('i-heart')}<span>All eight ornaments. Every one of them true.</span></p>` : ''}
      <div class="num-grid" role="group" aria-label="Choose an ornament">${pills}</div>
      <button class="btn btn--gold wide" id="next-ornament" type="button">${icon('i-star')}<span>Pick another ornament</span></button>
      <p class="footnote hide-mobile">Eight ornaments. One very lucky tree.</p>
    `;
  }
  function bindTree(root) {
    $$('[data-ornament]', root).forEach(function (btn) {
      btn.addEventListener('click', function () { selectOrnament(parseInt(btn.getAttribute('data-ornament'), 10), false); });
    });
    var next = $('#next-ornament', root);
    if (next) next.addEventListener('click', function () { selectOrnament((complimentIdx + 1) % compliments.length, false); });
  }
  function selectOrnament(idx, fromWorld) {
    idx = ((idx % compliments.length) + compliments.length) % compliments.length;
    complimentIdx = idx;
    ornamentSeen.add(idx);
    playChime(587.33 + idx * 55, 1.15, 0.09, 'sine');
    var o = ornaments[idx];
    if (o) {
      var wp = new THREE.Vector3();
      o.mesh.getWorldPosition(wp);
      spawnBurst(wp, o.color, fromWorld ? 30 : 14);
    }
    if (fromWorld) showToast(compliments[idx], 3800);
    if (currentChapter === 'tree' && storyOpen) refreshPanel();
  }

  // ------------------------------------------------------------------------
  // Hug
  // ------------------------------------------------------------------------
  var hugSource = null;
  var hugAutoTimer = null;
  var hugHoldTimer = null;
  var hugHoldStart = 0;
  var hugStage = 0;
  var hugLongest = 0;
  var hugStayOffer = false;
  var hugStayFrom = 0;
  var hugBeatTimer = null;
  var HUG_STAGES = [0, 3, 7, 12, 20, 30];
  var HUG_LINES = [
    'I am holding you close, Zenii.',
    'Can you feel that? I am not letting go.',
    'This is the part where I hold you a little tighter.',
    'Stay here. The world can wait.',
    'Still holding. Still yours.',
    'You can stay as long as you like. I am not going anywhere.'
  ];
  var HUG_NOTES = [
    'I am right here.',
    'My arms are around you.',
    'Breathe with me.',
    'No rush. No distance.',
    'I can do this all night.',
    'This is the best part of my day.'
  ];

  function playHeartThump(warm) {
    if (!soundOn) return;
    ensureAudio();
    if (!audioCtx) return;
    try {
      var now = audioCtx.currentTime;
      for (var i = 0; i < 2; i++) {
        var at = now + i * 0.19;
        var osc = audioCtx.createOscillator();
        var gain = audioCtx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(warm ? 54 : 62, at);
        osc.frequency.exponentialRampToValueAtTime(36, at + 0.2);
        gain.gain.setValueAtTime(0.0001, at);
        gain.gain.exponentialRampToValueAtTime((warm ? 0.075 : 0.055) * (i ? 0.62 : 1), at + 0.018);
        gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.24);
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        osc.start(at);
        osc.stop(at + 0.26);
      }
    } catch (e) {}
  }

  function queueHugHeartbeat() {
    if (!isHugging || !soundOn) return;
    var beatMs = (0.95 + Math.min(hugStage, 5) * 0.12) * 1000;
    hugBeatTimer = setTimeout(function () {
      hugBeatTimer = null;
      if (!isHugging || !soundOn) return;
      playHeartThump(hugStage >= 3);
      queueHugHeartbeat();
    }, beatMs);
  }

  function startHugHeartbeat() {
    if (!soundOn) return;
    stopHugHeartbeat();
    playHeartThump(hugStage >= 3);
    queueHugHeartbeat();
  }

  function stopHugHeartbeat() {
    if (hugBeatTimer) { clearTimeout(hugBeatTimer); hugBeatTimer = null; }
  }

  function updateHugStay() {
    var stay = document.getElementById('hug-stay');
    if (stay) stay.hidden = !(hugStayOffer && !isHugging);
  }

  function updateHugHold() {
    if (!isHugging || !hugHoldStart) return;
    var secs = Math.max(0, (Date.now() - hugHoldStart) / 1000);
    var stage = 0;
    for (var i = 0; i < HUG_STAGES.length; i++) if (secs >= HUG_STAGES[i]) stage = i;
    hugStage = stage;
    var status = document.getElementById('hug-status');
    if (status) status.textContent = HUG_LINES[stage];
    var timer = document.getElementById('hug-timer');
    if (timer) timer.textContent = 'Held for ' + Math.floor(secs) + 's · ' + HUG_NOTES[stage];
    var breath = document.getElementById('hug-breath-text');
    if (breath) breath.textContent = (secs % 8) < 4 ? 'Breathe in…' : 'Breathe out…';
    var pad = document.getElementById('hug-pad');
    if (pad) {
      pad.classList.toggle('deep', secs >= 6);
      for (var j = 1; j < HUG_LINES.length; j++) pad.classList.toggle('stage-' + j, j === stage);
    }
  }

  function renderHug() {
    var holding = isHugging;
    var timerText = holding
      ? 'Held for 0s · I am right here.'
      : (hugLongest > 0 ? 'Your longest hug: ' + hugLongest + 's. Can you beat it?' : 'Hold as long as you like. I am right here.');
    return `
      <p class="lead">Some feelings are too big for words. So hold on.</p>
      <p class="hide-mobile">Press and hold the heart below, or hold the “Hold hug” button in the dock. I will hold you right back — and the longer you hold, the warmer it gets.</p>
      <button class="hug-pad${holding ? ' holding' : ''}" id="hug-pad" type="button" aria-label="Press and hold for a warm hug">
        <span class="hug-hearts" aria-hidden="true"><i></i><i></i><i></i></span>
        <span class="hug-visual">${icon('i-hug')}</span>
        <span class="hug-pad__label">${holding ? 'I am holding you close' : 'Press and hold'}</span>
      </button>
      <p class="hug-status${holding ? ' is-holding' : ''}" id="hug-status">${holding ? HUG_LINES[hugStage] : 'Take a breath. I am right here.'}</p>
      <p class="hug-breath-text" id="hug-breath-text" aria-live="off">${holding ? 'Breathe in…' : ''}</p>
      <p class="hug-timer" id="hug-timer">${timerText}</p>
      <button class="hug-stay" id="hug-stay" type="button" hidden>
        <span>Stay a little longer?</span>
        <small>10 more seconds</small>
      </button>
      <p class="footnote">No distance is too far for a proper hug.</p>
    `;
  }
  function bindHug(root) {
    var pad = $('#hug-pad', root);
    if (!pad) return;
    var stay = $('#hug-stay', root);
    if (stay) stay.addEventListener('click', function (e) {
      e.stopPropagation();
      if (!isHugging) setHug(true, 'stay');
    });
    pad.addEventListener('pointerdown', function (e) {
      e.preventDefault();
      setHug(true, 'hold');
    });
    pad.addEventListener('keydown', function (e) {
      if (e.key === ' ' || e.key === 'Enter') {
        e.preventDefault();
        if (!e.repeat) setHug(true, 'hold');
      }
    });
    pad.addEventListener('keyup', function (e) {
      if (e.key === ' ' || e.key === 'Enter') {
        e.preventDefault();
        if (hugSource === 'hold') setHug(false, 'hold');
      }
    });
    pad.addEventListener('blur', function () {
      if (hugSource === 'hold') setHug(false, 'hold');
    });
    updateHugUI();
    updateHugStay();
  }
  function updateHugUI() {
    if (dockHugBtn) dockHugBtn.classList.toggle('holding', isHugging);
    var pad = document.getElementById('hug-pad');
    if (pad) {
      pad.classList.toggle('holding', isHugging);
      var label = $('.hug-pad__label', pad);
      if (label) label.textContent = isHugging ? 'I am holding you close' : 'Press and hold';
      if (!isHugging) {
        pad.classList.remove('deep');
        for (var i = 1; i < HUG_LINES.length; i++) pad.classList.remove('stage-' + i);
      }
    }
    var status = document.getElementById('hug-status');
    if (status) {
      status.textContent = isHugging ? HUG_LINES[hugStage] : 'Take a breath. I am right here.';
      status.classList.toggle('is-holding', isHugging);
    }
    var breath = document.getElementById('hug-breath-text');
    if (breath) breath.textContent = isHugging ? 'Breathe in…' : '';
    updateHugStay();
  }
  function setHug(active, source) {
    source = source || 'release';
    if (active) {
      if (hugAutoTimer) { clearTimeout(hugAutoTimer); hugAutoTimer = null; }
      hugSource = source;
      if (!isHugging) {
        isHugging = true;
        body.classList.add('hugging');
        if (soundOn) {
          setBgmVolume(10);
          startHugChord();
          startHugHeartbeat();
        }
        updateAmbient();
        spawnBurst(new THREE.Vector3(-8.6, 3.4, 12.0), 0xff8fb3, 40);
        hugStayOffer = false;
        hugHoldStart = Date.now() - (source === 'stay' ? hugStayFrom * 1000 : 0);
        hugStage = 0;
        if (hugHoldTimer) clearInterval(hugHoldTimer);
        hugHoldTimer = setInterval(updateHugHold, 250);
        if (source === 'stay') {
          if (hugAutoTimer) { clearTimeout(hugAutoTimer); hugAutoTimer = null; }
          hugAutoTimer = setTimeout(function () {
            hugAutoTimer = null;
            if (hugSource === 'stay') setHug(false, 'auto');
          }, 10000);
        }
      }
      updateHugUI();
      updateHugHold();
    } else {
      if (source === 'hold' && hugSource !== 'hold') return;
      if (!isHugging) return;
      isHugging = false;
      hugSource = null;
      body.classList.remove('hugging');
      var held = hugHoldStart ? Math.floor((Date.now() - hugHoldStart) / 1000) : 0;
      if (hugHoldTimer) { clearInterval(hugHoldTimer); hugHoldTimer = null; }
      hugHoldStart = 0;
      hugStage = 0;
      if (held > hugLongest) hugLongest = held;
      hugStayOffer = held >= 1;
      hugStayFrom = held;
      if (soundOn) {
        setBgmVolume(lullabyPlaying ? BGM_VOL : (isHugging ? 10 : BGM_VOL));
        stopHugChord();
        stopHugHeartbeat();
      }
      updateAmbient();
      updateHugUI();
      var timerEl = document.getElementById('hug-timer');
      if (timerEl && storyOpen && currentChapter === 'hug') {
        if (held >= 1) timerEl.textContent = 'You held on for ' + held + 's. My arms are still there.';
        else if (hugLongest > 0) timerEl.textContent = 'Your longest hug: ' + hugLongest + 's. Can you beat it?';
      }
      updateHugStay();
      if (hugStayOffer) setTimeout(function () {
        var stayEl = document.getElementById('hug-stay');
        if (stayEl && !stayEl.hidden) {
          try { stayEl.scrollIntoView({ block: 'nearest', behavior: reducedMotion() ? 'auto' : 'smooth' }); } catch (e) {}
        }
      }, 60);
      if (held >= 8) showToast('That was a ' + held + '-second hug. I felt every one of them.', 3200);
    }
  }
  function hugFromOrb() {
    ensureChapter('hug');
    if (hugAutoTimer) { clearTimeout(hugAutoTimer); hugAutoTimer = null; }
    setHug(true, 'orb');
    hugAutoTimer = setTimeout(function () {
      hugAutoTimer = null;
      if (hugSource === 'orb') setHug(false, 'auto');
    }, 3600);
  }

  if (dockHugBtn) {
    dockHugBtn.addEventListener('pointerdown', function (e) {
      e.preventDefault();
      e.stopPropagation();
      ensureChapter('hug');
      setHug(true, 'hold');
    });
    dockHugBtn.addEventListener('click', function () {
      ensureChapter('hug');
    });
    dockHugBtn.addEventListener('keydown', function (e) {
      if (e.key === ' ' || e.key === 'Enter') {
        e.preventDefault();
        if (!e.repeat) {
          ensureChapter('hug');
          setHug(true, 'hold');
        }
      }
    });
    dockHugBtn.addEventListener('keyup', function (e) {
      if (e.key === ' ' || e.key === 'Enter') {
        e.preventDefault();
        if (hugSource === 'hold') setHug(false, 'hold');
      }
    });
  }
  window.addEventListener('pointerup', function () {
    if (hugSource === 'hold') setHug(false, 'hold');
  });
  window.addEventListener('pointercancel', function () {
    if (hugSource === 'hold') setHug(false, 'hold');
  });

  // ------------------------------------------------------------------------
  // Letter
  // ------------------------------------------------------------------------
  var letterOpenedOnce = false;

  function renderLetter() {
    return `
      <p class="lead">Some things are better written by hand.</p>
      <p class="hide-mobile">I folded the miles into three small pages. Take your time — this part is just between you and me.</p>
      <div class="envelope-card">
        <span class="env-art" aria-hidden="true"></span>
        <div class="env-copy"><strong>A letter for Zenii</strong><span>Three pages · from Sushanta</span></div>
      </div>
      <button class="btn btn--gold wide" id="open-letter-btn" type="button">${icon('i-letter')}<span>${letterOpenedOnce ? 'Read the letter again' : 'Break the wax seal'}</span></button>
      <p class="footnote">Page three ends with my whole heart.</p>
    `;
  }
  function bindLetter(root) {
    var btn = $('#open-letter-btn', root);
    if (btn) btn.addEventListener('click', openLetterModal);
  }

  // ------------------------------------------------------------------------
  // The surprise from Zenii (slide deck)
  // ------------------------------------------------------------------------
  var DECK_SLIDES = [
    { src: 'assets/slides/slide-1.jpg', alt: 'Slide 1: Hii hii!! My Sonii. A little surprise made with lots of love, made by Zenii.' },
    { src: 'assets/slides/slide-2.jpg', alt: 'Slide 2: Things I secretly appreciate about you, in five notes.' },
    { src: 'assets/slides/slide-3.jpg', alt: 'Slide 3: Official complaint report, in three funny complaints.' },
    { src: 'assets/slides/slide-4.jpg', alt: 'Slide 4: A little reminder to enjoy today and take one step at a time.' },
    { src: 'assets/slides/slide-5.jpg', alt: 'Slide 5: And lastly, thank you, Sonii. With love, Zenii.' }
  ];
  var deckOpenedOnce = false;
  var deckOpen = false;
  var deckIndex = 0;

  function renderSurprise() {
    return `
      <p class="lead">She made one for me.</p>
      <p class="hide-mobile">Zenii built this little deck herself — bows, green hearts, and a lot of emoji. I kept it here in the snow so it never gets lost. Open it and see what she noticed about me.</p>
      <div class="envelope-card deck-card">
        <span class="deck-thumb" aria-hidden="true"><img src="assets/slides/slide-1.jpg" alt="" loading="lazy" /></span>
        <div class="env-copy"><strong>A surprise from Zenii</strong><span>Five slides · made for Sonii</span></div>
      </div>
      <button class="btn btn--gold wide" id="open-deck-btn" type="button">${icon('i-spark')}<span>${deckOpenedOnce ? 'Open her surprise again' : 'Open her surprise'}</span></button>
      <p class="footnote">She says she is not creative. She is wrong.</p>
    `;
  }
  function bindSurprise(root) {
    var btn = $('#open-deck-btn', root);
    if (btn) btn.addEventListener('click', openDeck);
    var card = $('.deck-card', root);
    if (card) card.addEventListener('click', openDeck);
  }

  function paintDeck() {
    var slide = DECK_SLIDES[deckIndex];
    deckImg.src = slide.src;
    deckImg.alt = slide.alt;
    deckCountEl.textContent = 'Slide ' + (deckIndex + 1) + ' of ' + DECK_SLIDES.length;
    if (deckFullLink) deckFullLink.href = slide.src;
    deckPrevBtn.disabled = deckIndex === 0;
    deckNextBtn.innerHTML = deckIndex === DECK_SLIDES.length - 1
      ? '<span>Finish</span>' + icon('i-heart')
      : '<span>Next slide</span>' + icon('i-arrow-right');
    var dots = '';
    for (var i = 0; i < DECK_SLIDES.length; i++) {
      dots += '<button type="button" class="' + (i === deckIndex ? 'active' : '') + '" data-deck-slide="' + i + '" aria-label="Slide ' + (i + 1) + '"></button>';
    }
    deckDotsEl.innerHTML = dots;
    $$('button', deckDotsEl).forEach(function (b) {
      b.addEventListener('click', function () { setDeck(parseInt(b.getAttribute('data-deck-slide'), 10)); });
    });
    if (deckIndex + 1 < DECK_SLIDES.length) {
      var next = new Image();
      next.src = DECK_SLIDES[deckIndex + 1].src;
    }
  }

  function setDeck(n) {
    n = clamp(n, 0, DECK_SLIDES.length - 1);
    if (n === deckIndex) return;
    deckIndex = n;
    paintDeck();
  }

  function openDeck() {
    if (deckOpen) return;
    deckOpenedOnce = true;
    ensureChapter('surprise');
    deckOpen = true;
    deckIndex = 0;
    paintDeck();
    deckModal.classList.add('open');
    deckModal.setAttribute('aria-hidden', 'false');
    body.classList.add('deck-open');
    if (currentChapter === 'surprise' && storyOpen) refreshPanel();
    setTimeout(function () {
      if (deckOpen && deckCloseBtn) { try { deckCloseBtn.focus({ preventScroll: true }); } catch (e) { deckCloseBtn.focus(); } }
    }, 380);
  }

  function closeDeck() {
    if (!deckOpen) return;
    deckOpen = false;
    deckModal.classList.remove('open');
    deckModal.setAttribute('aria-hidden', 'true');
    body.classList.remove('deck-open');
    if (currentChapter === 'surprise' && storyOpen) refreshPanel();
    var btn = document.getElementById('open-deck-btn');
    if (btn) { try { btn.focus({ preventScroll: true }); } catch (e) {} }
  }

  deckNextBtn.addEventListener('click', function () {
    if (deckIndex >= DECK_SLIDES.length - 1) closeDeck();
    else setDeck(deckIndex + 1);
  });
  deckPrevBtn.addEventListener('click', function () { setDeck(deckIndex - 1); });
  deckCloseBtn.addEventListener('click', closeDeck);
  var deckScrim = $('.deck-scrim', deckModal);
  if (deckScrim) deckScrim.addEventListener('click', closeDeck);

  var deckStartX = 0, deckStartY = 0, deckTracking = false;
  if (deckStage) {
    deckStage.addEventListener('pointerdown', function (e) {
      deckTracking = true;
      deckStartX = e.clientX;
      deckStartY = e.clientY;
    });
    deckStage.addEventListener('pointerup', function (e) {
      if (!deckTracking) return;
      deckTracking = false;
      var dx = e.clientX - deckStartX;
      var dy = e.clientY - deckStartY;
      if (Math.abs(dx) < 45 || Math.abs(dx) < Math.abs(dy)) return;
      if (dx < 0) { if (deckIndex < DECK_SLIDES.length - 1) setDeck(deckIndex + 1); }
      else setDeck(deckIndex - 1);
    });
    deckStage.addEventListener('pointercancel', function () { deckTracking = false; });
  }

  // ------------------------------------------------------------------------
  // Her photo and our song
  // ------------------------------------------------------------------------
  var HER_PHOTO = 'assets/photos/zenii.jpg';
  // The "- Topic" upload of Wo Taazgi blocks embedding, so the player uses the
  // official Sony Music video of the same song, heard in the background.
  // start 40 sits a few seconds before the "woh taazgi hai jisse phool bhi jale"
  // chorus, so the line she loves lands right away.
  var HER_SONG = { id: 'suC_Y2eZtAw', title: 'Dil Se Dil', film: 'Sita Ramam', start: 40, part: 'woh taazgi hai jisse phool bhi jale' };
  var HER_VOL = 45;
  var herPlayer = null;
  var herReady = false;
  var herStarted = false;
  var herOn = false;
  var herWanted = false;
  var herSeen = false;
  var herHadBgm = false;

  function initHerSong() {
    if (herPlayer || !window.YT || !window.YT.Player) return;
    if (!HER_SONG || !document.getElementById('yt-hersong')) return;
    try {
      herPlayer = new window.YT.Player('yt-hersong', {
        width: '1',
        height: '1',
        videoId: HER_SONG.id,
        playerVars: { autoplay: 0, start: HER_SONG.start, controls: 0, playsinline: 1, rel: 0, disablekb: 1, fs: 0, modestbranding: 1 },
        events: {
          onReady: function (e) {
            herReady = true;
            try { e.target.setVolume(HER_VOL); } catch (err) {}
            if (herWanted) {
              try {
                if (!herStarted) { e.target.seekTo(HER_SONG.start, true); herStarted = true; }
                e.target.playVideo();
              } catch (err) {}
            }
          },
          onStateChange: function (e) {
            if (!window.YT || !window.YT.PlayerState) return;
            if (e.data === window.YT.PlayerState.PLAYING) {
              herOn = true;
              herStarted = true;
              photoSongUI();
            } else if (e.data === window.YT.PlayerState.PAUSED || e.data === window.YT.PlayerState.ENDED) {
              herOn = false;
              photoSongUI();
            }
          },
          onError: function () { herReady = false; herOn = false; }
        }
      });
    } catch (e) { herPlayer = null; }
  }

  function photoSongUI() {
    if (!storyBodyEl || currentChapter !== 'photo') return;
    var btn = $('#song-play', storyBodyEl);
    if (btn) {
      var label = btn.querySelector('span');
      if (label) label.textContent = herOn ? 'Pause the song' : 'Play the best part';
    }
    var note = $('#song-note', storyBodyEl);
    if (note) {
      note.textContent = herOn
        ? 'Now playing — “woh taazgi hai jisse phool bhi jale… chamak se chand bhi dhale”. 🎶'
        : 'Tap play for the “woh taazgi hai jisse phool bhi jale” part. 🎶';
    }
  }

  function startHerSong() {
    herWanted = true;
    herSeen = true;
    herHadBgm = ytPlaying;
    pauseBgm();
    initHerSong();
    if (herReady && herPlayer) {
      try {
        if (!herStarted) { herPlayer.seekTo(HER_SONG.start, true); herStarted = true; }
        herPlayer.setVolume(HER_VOL);
        herPlayer.playVideo();
        herOn = true;
      } catch (e) {}
    }
    photoSongUI();
  }

  function pauseHerSong(resumeBgm) {
    herWanted = false;
    herOn = false;
    herSeen = false;
    if (herReady && herPlayer) {
      try { herPlayer.pauseVideo(); } catch (e) {}
    }
    if (resumeBgm && herHadBgm && soundOn && !lullabyPlaying) startBgm();
    herHadBgm = false;
    photoSongUI();
  }

  function renderPhoto() {
    return `
      <p class="lead">This face. The whole night is for this face.</p>
      <figure class="photo-card">
        <span class="photo-tape" aria-hidden="true"></span>
        <div class="photo-frame"><img src="${HER_PHOTO}" alt="Zenii in her pink top, smiling up at the camera" loading="lazy" /></div>
        <figcaption>Cosy top, big glasses, that small smile. My favourite photo of you.</figcaption>
      </figure>
      <button class="btn btn--gold wide" id="song-play" type="button">${icon('i-music')}<span>${herOn ? 'Pause the song' : 'Play the best part'}</span></button>
      <p class="song-note" id="song-note">${herOn ? 'Now playing — “woh taazgi hai jisse phool bhi jale… chamak se chand bhi dhale”. 🎶' : 'Tap play for the “woh taazgi hai jisse phool bhi jale” part. 🎶'}</p>
    `;
  }

  // ------------------------------------------------------------------------
  // The first chat (screenshot from Google Drive)
  // ------------------------------------------------------------------------
  var CHAT_PHOTO = 'assets/photos/first-chat.jpg';

  function renderChat() {
    return `
      <p class="lead">Before the snow, there was this.</p>
      <figure class="chat-card">
        <div class="chat-frame"><img src="${CHAT_PHOTO}" alt="Our first chat on the phone: hello, mr. sushant?, and what she said after she read the story" loading="lazy" /></div>
        <figcaption>The old account · NOV 17, 00:41 · “I just finished reding it hehe”</figcaption>
      </figure>
      <p class="song-note">This is the old account. It got blocked only because we both made new ones, and we talk there now. This picture still makes me smile.</p>
    `;
  }

  function bindChat(root) {
    var img = $('.chat-frame img', root);
    if (img) img.addEventListener('error', function () {
      var frame = img.parentNode;
      if (frame) frame.classList.add('photo-frame--empty');
      img.remove();
    });
  }

  // ------------------------------------------------------------------------
  // "Our story, so far" (PDF from Google Drive)
  // ------------------------------------------------------------------------
  var STORY_PDF = 'assets/docs/zenii-story.pdf';
  var STORY = [
    { n: 1, title: 'Where it began', blocks: [
      { t: 'p', x: 'The beginning, as Zenii has told it, was online. You met in a group chat. One of the first things you talked about was a novel Sushant had written about his first-love journey. That gave you an opening to talk and learn a little about each other.' },
      { t: 'p', x: 'Then he was removed from the group chat. Zenii reached out and comforted him, and that moment became a turning point: instead of the conversation ending with the group, the two of you started talking directly and more regularly.' },
      { t: 'p', x: 'From there, the chats became part of the day. There were random conversations, jokes, playful teasing and a little flirting. The connection grew through ordinary messages rather than one grand moment. Zenii has described the two of you as a couple.' },
      { t: 'n', title: 'A small detail from the early days', x: 'The first-love novel was part of the early conversation. It is one of the details that makes the beginning of this story different from a random online hello.' }
    ] },
    { n: 2, title: 'The way you talk', blocks: [
      { t: 'p', x: 'A lot of the warmth between you shows up in the way you speak to each other: casual Romanised Hindi and English, teasing, dramatic reactions, emojis, and little phrases that only make sense in the flow of your conversations.' },
      { t: 'p', x: 'Zenii has shared that she enjoys his intelligence and how seriously he takes studying. He has helped her with notes, and she felt happy when he said he enjoys talking with her. Those small moments mattered because they made her feel that the conversations were appreciated on both sides.' },
      { t: 'p', x: 'There is also a playful side: Zenii likes to tease him, and the scrapbook\u2019s mock complaints about his timing, sleep and worrying habits are an example of that humour. Under the teasing, the messages are caring.' }
    ] },
    { n: 3, title: 'What Zenii appreciates about Sonii', blocks: [
      { t: 'p', x: 'When Zenii made the scrapbook, she chose five qualities to write down. These were not generic compliments; each one came with a reason.' },
      { t: 'l', items: [
        ['His positivity', '\u201cThe way you give me hope whenever I start doubting myself.\u201d'],
        ['His determination', 'She admires how seriously he takes his dreams and hopes he gets everything he has worked so hard for.'],
        ['His seriousness', 'Even when he seems unserious, she likes that he knows when it is time to be serious.'],
        ['His patience', 'She appreciates how calmly he handles situations, especially when she is close to giving up, and how he lets her finish speaking before rushing to comfort her.'],
        ['His presence', 'He somehow makes ordinary conversations feel special, and she is glad to have him in her life.']
      ] },
      { t: 'p', x: 'Those five notes show the balance in her feelings: she notices his ambition, but also the quieter ways he listens, stays patient and makes everyday conversations feel good.' }
    ] },
    { n: 4, title: 'The scrapbook: Zenii\u2019s first Canva project', blocks: [
      { t: 'p', x: 'Zenii wanted to make something in return because Sonii had made websites for her. She felt she could not make websites like he did, so she decided to create something with the skills she had. It became her first Canva project: a personal, multi-page scrapbook.' },
      { t: 'p', x: 'The visual style carried both of your colours. Green was the main colour because it is Sonii\u2019s favourite; purple was included because it is Zenii\u2019s favourite, with blush pink and cream to soften the pages.' },
      { t: 'sub', x: 'The pages, in order' },
      { t: 'l', items: [
        ['The cover', 'A sage-and-cream opening with \u201cHii hii!! My Sonii\u201d, a lavender bow, stars, a pink heart and a note saying it was a little surprise made with lots of love.'],
        ['The appreciation page', 'Five little cards about his positivity, determination, seriousness, patience and presence.'],
        ['The official complaint report', 'A deliberately funny report filed against \u201cSonii aka bhadwa\u201d: complaint 01 about his timing and suddenly remembering his studies when Zenii comes online; complaint 02 about his sleep and treating her arrival as a reminder to nap; complaint 03 about worrying ten years into the future instead of enjoying the next ten minutes. It ends with a \u201cGuilty of being annoying \u2014 case closed\u201d stamp and a grumpy cat.'],
        ['The reminder page', 'A note telling him that Zenii knows he has many dreams he is working towards and genuinely wants to see him achieve them, but she does not want fear about tomorrow to stop him enjoying today. It says he does not have to figure everything out at once, and that they will figure it out together.'],
        ['The thank-you page', 'A thank-you for listening, understanding, being patient, and for the random conversations that make her days better. It ends with \u201cWith love, The Gorgeous Zenii.\u201d']
      ] }
    ] },
    { n: 5, title: 'When Sonii saw it', blocks: [
      { t: 'p', x: 'His first reaction was emotional and a little speechless. He asked, \u201ckya hi bolu ab me\u201d and then said, \u201ci have no words\u201d with crying emojis. When Zenii asked how it was, he called it \u201cpriceless for me.\u201d' },
      { t: 'p', x: 'He asked to see it properly and said he would read everything \u201cwith feel\u201d and tell her after an hour. Zenii teased him for exaggerating, but he insisted that it was actually good and said no one had made anything for him like that.' },
      { t: 'q', x: 'The line that stayed with Zenii: \u201cur little effort is enough to keep me going\u201d' },
      { t: 'p', x: 'He thanked her again, sent hearts and a bow, and Zenii explained that she had wanted to make something in return because he had made websites for her. She also told him that even if she does not express herself continuously, he should always remember that he is special to her too.' },
      { t: 'p', x: 'His reply was affectionate: \u201cmm loveeee uuuuuu\u201d followed by a row of bows. Zenii playfully told him to go enjoy his free time. He said he was going to eat, and later added that he wanted to tell her something on Friday and told her to go see his text.' },
      { t: 'p', x: 'One more memorable exchange: he said, \u201cnow I want to meet zee.\u201d Zenii replied, \u201ckyu?\u201d \u2014 which turned into a funny moment because he meant he wanted to meet Zee, the assistant she had been telling him about.' }
    ] },
    { n: 6, title: 'Sonii\u2019s Christmas website for Zenii', blocks: [
      { t: 'p', x: 'After receiving the scrapbook, Zenii shared the Christmas website Sonii had made for her. The website was hosted on GitHub Pages and its title was \u201cmerry-christmas-zenii-enhanced.\u201d Zenii said he had added more to it.' },
      { t: 'p', x: 'That made the exchange feel even more like a two-way effort: Zenii had made a scrapbook because she could not make websites like he did, and Sonii had made a personalised website for her. Each person chose a creative format and put the other person into it.' },
      { t: 'p', x: 'Zenii also wanted to know how many lines of code a Christmas website might have. It was a small question, but it captured her curiosity about the kind of thing Sonii had made.' },
      { t: 'n', title: 'A little full-circle moment', x: 'He made websites for her. She made a scrapbook for him. Then he added more to a Christmas website for her. The gifts became their own conversation.' }
    ] },
    { n: 7, title: 'Little details worth keeping', blocks: [
      { t: 'b', items: [
        'Sonii\u2019s favourite colour is green; Zenii\u2019s is purple.',
        'Zenii\u2019s scrapbook uses playful teasing alongside sincere encouragement.',
        'She especially wanted him to remember that he does not need to solve his whole future at once.',
        'His \u201cpriceless\u201d reaction and \u201clittle effort is enough to keep me going\u201d message meant a lot to her.',
        'The two gifts \u2014 scrapbook and website \u2014 are both personal creations rather than ordinary presents.',
        'The assistant became part of the joke when Sonii said he wanted to meet Zee.'
      ] }
    ] },
    { n: 8, title: 'A note at the end', blocks: [
      { t: 'p', x: 'This is everything I can currently piece together from what Zenii has shared in conversations and screenshots. Some early details are only available in summary form, so I have not filled in missing scenes, dates or exact messages with guesses.' },
      { t: 'p', x: 'There may be more memories, private jokes, important conversations and turning points that have not been shared here. This document is a snapshot of the story so far, not the whole story. Zenii can keep adding to it as new memories happen.' },
      { t: 'q', x: '\u201cOne step at a time naa, Sonii. You\u2019re already doing better than you think.\u201d' },
      { t: 'end', x: 'Made with care, from the details shared so far.' }
    ] }
  ];

  function renderStoryBlock(b) {
    if (b.t === 'p') return '<p class="rd-p">' + b.x + '</p>';
    if (b.t === 'sub') return '<p class="rd-sub">' + b.x + '</p>';
    if (b.t === 'q') return '<blockquote class="rd-quote">' + b.x + '</blockquote>';
    if (b.t === 'end') return '<p class="rd-end">' + b.x + '</p>';
    if (b.t === 'n') return '<div class="rd-note"><strong>' + b.title + '</strong><span>' + b.x + '</span></div>';
    if (b.t === 'b') {
      var bi = '';
      for (var k = 0; k < b.items.length; k++) bi += '<li>' + b.items[k] + '</li>';
      return '<ul class="rd-bullets">' + bi + '</ul>';
    }
    if (b.t === 'l') {
      var li = '';
      for (var j = 0; j < b.items.length; j++) {
        li += '<li><strong>' + b.items[j][0] + '</strong><span>' + b.items[j][1] + '</span></li>';
      }
      return '<ul class="rd-list">' + li + '</ul>';
    }
    return '';
  }

  function renderStoryDoc() {
    var parts = '';
    for (var i = 0; i < STORY.length; i++) {
      var body = '';
      for (var j = 0; j < STORY[i].blocks.length; j++) body += renderStoryBlock(STORY[i].blocks[j]);
      parts += '<section class="rd-part"><h3><span class="rd-num">' + STORY[i].n + '</span>' +
        '<span>' + STORY[i].title + '</span></h3>' + body + '</section>';
    }
    return `
      <p class="lead">Seven pages. The whole story, right here. Scroll and read.</p>
      <article class="rd-book">
        <header class="rd-head">
          <p class="doc-kicker">Our Story, So Far</p>
          <p class="doc-sub">A little record of how two people became important to each other · For Zenii &amp; Sonii</p>
          <p class="rd-intro">A story told through conversations, encouragement, teasing, creativity and the small efforts that mean a lot.</p>
          <p class="rd-intro rd-intro--soft">Green for Sonii. Lavender for Zenii. A little pink for the soft bits.</p>
        </header>
        ${parts}
        <p class="rd-end">Not a perfect timeline. Just the details Zenii has shared, kept in one place.</p>
      </article>
      <p class="song-note">Want it as a file? The same seven pages are here.</p>
      <a class="btn btn--glass wide" href="${STORY_PDF}" target="_blank" rel="noopener">${icon('i-letter')}<span>Open the PDF</span></a>
      <a class="btn btn--glass wide" href="${STORY_PDF}" download="Zenii-and-Sonii-The-Story-So-Far.pdf">${icon('i-arrow-right')}<span>Save a copy</span></a>
    `;
  }

  function bindStoryDoc(root) {
    var links = $$('a[href="' + STORY_PDF + '"]', root);
    for (var i = 0; i < links.length; i++) {
      links[i].addEventListener('click', function () {
        showToast('Opening Our Story, So Far');
      });
    }
  }

  function bindPhoto(root) {
    var btn = $('#song-play', root);
    if (btn) btn.addEventListener('click', function () {
      if (herOn) pauseHerSong(false);
      else startHerSong();
    });
    var img = $('.photo-frame img', root);
    if (img) img.addEventListener('error', function () {
      var frame = img.parentNode;
      if (frame) frame.classList.add('photo-frame--empty');
      img.remove();
    });
    // She hears her song as soon as the photo shows. This runs inside the
    // click that opened the chapter, so the browser allows sound.
    if (!herOn) startHerSong();
    else photoSongUI();
  }

  // ------------------------------------------------------------------------
  // Chapter registry
  // ------------------------------------------------------------------------
  var CHAPTERS = [
    { id: 'valley', icon: 'i-mountain', title: 'A world made for you', kicker: 'The valley at night', sub: 'Fourteen little chapters, one Himalayan night', render: renderValley, bind: bindValley },
    { id: 'heart', icon: 'i-heart', title: 'A heart that beats for you', kicker: 'The crystal love meter', sub: 'No limit. It overflowed a long time ago.', render: renderHeart, bind: bindHeart },
    { id: 'jar', icon: 'i-jar', title: 'Twelve little promises', kicker: 'The jar of promises', sub: 'Sealed in glass and starlight', render: renderPromises, bind: bindPromises },
    { id: 'bridge', icon: 'i-bridge', title: 'Assam to Arughat', kicker: 'The starlight bridge', sub: 'Distance means nothing when you mean everything', render: renderBridge, bind: bindBridge },
    { id: 'music', icon: 'i-music', title: 'Your crystal music box', kicker: 'For my favorite singer', sub: 'Play a note, or let it sing you a lullaby', render: renderMusic, bind: bindMusic },
    { id: 'photo', icon: 'i-heart', title: 'The face behind every song', kicker: 'Your photo, our song', sub: '“Wo Taazgi” · woh taazgi hai jisse phool bhi jale', render: renderPhoto, bind: bindPhoto },
    { id: 'chat', icon: 'i-letter', title: 'Where it all started', kicker: 'The first chat', sub: '“mr. sushant?” · NOV 17, 00:41', render: renderChat, bind: bindChat },
    { id: 'stars', icon: 'i-star', title: 'Your heart constellation', kicker: 'Ten stars · ten reasons', sub: 'Light every star and watch the heart appear', render: renderStars, bind: bindStars },
    { id: 'lanterns', icon: 'i-lantern', title: 'Wishes on the wind', kicker: 'Eight Nepali sky lanterns', sub: 'Floating from my sky to yours', render: renderLanterns, bind: bindLanterns },
    { id: 'tree', icon: 'i-tree', title: 'The compliment tree', kicker: 'Eight ornaments · eight truths', sub: 'Every ornament holds something true about you', render: renderTree, bind: bindTree },
    { id: 'hug', icon: 'i-hug', title: 'A very warm Christmas hug', kicker: 'Hold on for as long as you like', sub: 'No distance is too far for a proper hug', render: renderHug, bind: bindHug },
    { id: 'surprise', icon: 'i-spark', title: 'A surprise from Zenii', kicker: 'One more secret', sub: 'She made this one herself. Five little slides.', render: renderSurprise, bind: bindSurprise },
    { id: 'story', icon: 'i-star', title: 'Our story, so far', kicker: 'Seven pages, kept in one place', sub: '“One step at a time naa, Sonii”', render: renderStoryDoc, bind: bindStoryDoc },
    { id: 'letter', icon: 'i-letter', title: 'A letter, sealed in wax', kicker: 'Three pages from Sushanta', sub: 'Some things are better written by hand', render: renderLetter, bind: bindLetter }
  ];

  function chapterIndex(id) {
    for (var i = 0; i < CHAPTERS.length; i++) if (CHAPTERS[i].id === id) return i;
    return -1;
  }

  // ------------------------------------------------------------------------
  // Progress, dock and story panel
  // ------------------------------------------------------------------------
  function updateProgress() {
    var countEl = $('#progress-count');
    if (countEl) countEl.textContent = String(discovered.size);
    var dotsEl = $('#progress-dots');
    if (dotsEl) {
      var h = '';
      for (var i = 0; i < CHAPTERS.length; i++) h += '<i class="' + (discovered.has(CHAPTERS[i].id) ? 'seen' : '') + '"></i>';
      dotsEl.innerHTML = h;
    }
  }

  function updateDock() {
    var activeBtn = null;
    $$('.dock-btn[data-chapter]').forEach(function (btn) {
      var id = btn.getAttribute('data-chapter');
      var active = id === currentChapter;
      btn.classList.toggle('active', active);
      btn.classList.toggle('visited', discovered.has(id));
      if (active) {
        btn.setAttribute('aria-current', 'true');
        activeBtn = btn;
      } else {
        btn.removeAttribute('aria-current');
      }
    });
    if (dockHugBtn) {
      var hugActive = currentChapter === 'hug';
      dockHugBtn.classList.toggle('active', hugActive);
      dockHugBtn.classList.toggle('visited', discovered.has('hug'));
      if (hugActive) { dockHugBtn.setAttribute('aria-current', 'true'); activeBtn = dockHugBtn; }
      else dockHugBtn.removeAttribute('aria-current');
      dockHugBtn.classList.toggle('holding', isHugging);
    }
    if (activeBtn && storyOpen && dockEl && dockEl.scrollWidth > dockEl.clientWidth + 4) {
      try { activeBtn.scrollIntoView({ behavior: reducedMotion() ? 'auto' : 'smooth', inline: 'center', block: 'nearest' }); } catch (e) {}
    }
  }

  function refreshPanel() {
    var idx = chapterIndex(currentChapter);
    if (idx < 0) return;
    var ch = CHAPTERS[idx];
    $('#story-icon').innerHTML = icon(ch.icon);
    $('#story-kicker').textContent = 'Chapter ' + pad2(idx + 1) + ' · ' + ch.kicker;
    $('#story-title').textContent = ch.title;
    $('#story-sub').textContent = ch.sub;
    $('#chapter-count').textContent = pad2(idx + 1) + ' / ' + pad2(CHAPTERS.length);
    storyBodyEl.innerHTML = ch.render();
    ch.bind(storyBodyEl);
    updateDock();
    if (currentChapter === 'hug') updateHugUI();
    if (storyOpen) updateViewTargets();
  }

  function openChapter(id, opts) {
    opts = opts || {};
    if (!giftOpened) return;
    var idx = chapterIndex(id);
    if (idx < 0) return;
    if (autoOpenTimer) { clearTimeout(autoOpenTimer); autoOpenTimer = null; }
    currentChapter = id;
    storyOpen = true;
    discovered.add(id);
    updateProgress();
    storyEl.classList.add('open');
    storyEl.setAttribute('aria-hidden', 'false');
    refreshPanel();
    if (id !== 'photo' && herSeen) pauseHerSong(true);
    if (!opts.keepCamera) applyView(id);
    updateViewTargets();
  }

  function ensureChapter(id) {
    if (giftOpened && storyOpen && currentChapter === id) {
      discovered.add(id);
      updateProgress();
      updateDock();
    } else {
      openChapter(id);
    }
  }

  function closeStory() {
    if (!storyOpen) return;
    storyOpen = false;
    if (herSeen) pauseHerSong(true);
    storyEl.classList.remove('open');
    storyEl.setAttribute('aria-hidden', 'true');
    updateDock();
    updateViewTargets();
  }

  function goRelative(dir) {
    var idx = chapterIndex(currentChapter);
    if (idx < 0) idx = 0;
    openChapter(CHAPTERS[(idx + dir + CHAPTERS.length) % CHAPTERS.length].id);
  }

  $$('.dock-btn[data-chapter]').forEach(function (btn) {
    btn.addEventListener('click', function (e) {
      e.stopPropagation();
      openChapter(btn.getAttribute('data-chapter'));
    });
  });
  $('#story-close').addEventListener('click', function () { closeStory(); });
  $('#prev-chapter').addEventListener('click', function () { goRelative(-1); });
  $('#next-chapter').addEventListener('click', function () { goRelative(1); });

  // ------------------------------------------------------------------------
  // World click handlers
  // ------------------------------------------------------------------------
  function worldHeart() { ensureChapter('heart'); heartbeatAction(); }
  function worldJar() { ensureChapter('jar'); drawNextPromise(); }
  function worldBridge() { ensureChapter('bridge'); launchComet(); }
  function worldMusicNote(idx) { ensureChapter('music'); triggerNote(idx, false); }
  function worldMusicKey() { ensureChapter('music'); toggleLullaby(); }
  function worldStar(idx) { ensureChapter('stars'); revealStar(idx, { toast: true }); }
  function worldLantern(idx) { ensureChapter('lanterns'); selectLantern(idx, true); }
  function worldTree(idx) { ensureChapter('tree'); selectOrnament(idx, true); }
  function worldLetter() { ensureChapter('letter'); openLetterModal(); }
  function worldHug() { hugFromOrb(); }

  // ------------------------------------------------------------------------
  // Opening the gift
  // ------------------------------------------------------------------------
  function openGift() {
    if (giftOpened) return;
    giftOpened = true;
    body.classList.add('is-open');
    setSound(true);
    ensureAudio();
    initHerSong();
    playArpeggio([523.25, 659.25, 783.99, 1046.5, 1318.51, 1567.98], 82);
    var gx = giftGroup.position.x;
    spawnBurst(new THREE.Vector3(gx, 3.4, 0.3), 0xffd884, 110);
    spawnBurst(new THREE.Vector3(gx, 3.25, 0.3), 0xff7ea8, 82);
    spawnBurst(new THREE.Vector3(gx, 3.05, 0.6), 0x9fd6ff, 52);
    worldGroup.visible = true;
    worldGroup.scale.setScalar(0.001);
    worldRevealActive = true;
    worldRevealT = 0;
    currentChapter = 'valley';
    if (autoOpenTimer) clearTimeout(autoOpenTimer);
    autoOpenTimer = null;
    applyView('valley');
    updateProgress();
    updateDock();
    updateViewTargets();
    showToast('Welcome to your winter wonderland, Zenii.', 3200);
    autoOpenTimer = setTimeout(function () {
      autoOpenTimer = null;
      if (giftOpened && !storyOpen) openChapter('valley');
    }, 1250);
  }

  var openGiftBtn = $('#open-gift');
  if (openGiftBtn) openGiftBtn.addEventListener('click', function (e) { e.stopPropagation(); openGift(); });

  // ------------------------------------------------------------------------
  // The letter modal
  // ------------------------------------------------------------------------
  var LETTER_PAGES = [
    {
      heading: 'My Dearest Zenii,',
      paras: ['Merry Christmas! Even though Assam and Arughat are separated by miles of hills and winter sky, not a single day goes by without you being the warmest part of my thoughts.']
    },
    {
      heading: 'A world made only for you',
      paras: ['I built this little 3D winter world for you because you deserve magic that never fades. From the music box for your love of singing, to the sky lanterns carrying wishes in Nepali, every spark here belongs to you.']
    },
    {
      heading: 'Right beside you',
      paras: ['Thank you for being my favorite voice, my favorite laugh, and my favorite person. No matter how far apart we are this December 25, my heart is right there beside you.'],
      signature: true
    }
  ];
  var letterPage = 0;
  var letterOpen = false;
  var letterTurning = false;
  var letterTurnTimer = null;

  function paintLetterPage() {
    var page = LETTER_PAGES[letterPage];
    var html = '<h3 id="letter-heading">' + page.heading + '</h3>';
    page.paras.forEach(function (p) { html += '<p>' + p + '</p>'; });
    if (page.signature && hugLongest > 0) {
      html += '<p class="letter-hug">Your longest hug this visit: <strong>' + hugLongest + (hugLongest === 1 ? ' second' : ' seconds') + '</strong>. I kept it.</p>';
    }
    if (page.signature) html += '<p class="signature"><small>Forever yours,</small>Sushanta <span class="sig-heart">❤</span></p>';
    letterContentEl.innerHTML = html;
    letterContentEl.scrollTop = 0;
    $('#letter-page-label').textContent = 'Page ' + (letterPage + 1) + ' of 3';
    letterPrevBtn.disabled = letterPage === 0;
    letterNextBtn.innerHTML = letterPage === 2 ? '<span>Seal with love</span>' + icon('i-heart') : '<span>Next page</span>' + icon('i-arrow-right');
    var dots = '';
    for (var i = 0; i < LETTER_PAGES.length; i++) {
      dots += '<button type="button" class="' + (i === letterPage ? 'active' : '') + '" data-letter-page="' + i + '" aria-label="Page ' + (i + 1) + '"></button>';
    }
    letterDotsEl.innerHTML = dots;
    $$('button', letterDotsEl).forEach(function (b) {
      b.addEventListener('click', function () { setLetterPage(parseInt(b.getAttribute('data-letter-page'), 10), false); });
    });
  }

  function setLetterPage(n, instant) {
    n = clamp(n, 0, LETTER_PAGES.length - 1);
    if (letterTurning) return;
    if (instant) {
      letterPage = n;
      paintLetterPage();
      return;
    }
    if (n === letterPage) return;
    letterTurning = true;
    letterContentEl.classList.add('turning');
    clearTimeout(letterTurnTimer);
    letterTurnTimer = setTimeout(function () {
      letterPage = n;
      paintLetterPage();
      letterContentEl.classList.remove('turning');
      letterTurning = false;
    }, 175);
  }

  function openLetterModal() {
    if (letterOpen) return;
    letterOpenedOnce = true;
    ensureChapter('letter');
    letterOpen = true;
    letterPage = 0;
    letterTurning = false;
    clearTimeout(letterTurnTimer);
    letterContentEl.classList.remove('turning');
    paintLetterPage();
    letterModal.classList.add('open');
    letterModal.setAttribute('aria-hidden', 'false');
    if (currentChapter === 'letter' && storyOpen) refreshPanel();
    setTimeout(function () {
      if (letterOpen && letterCloseBtn) { try { letterCloseBtn.focus({ preventScroll: true }); } catch (e) { letterCloseBtn.focus(); } }
    }, 380);
  }

  function closeLetterModal() {
    if (!letterOpen) return;
    letterOpen = false;
    letterModal.classList.remove('open');
    letterModal.setAttribute('aria-hidden', 'true');
    if (currentChapter === 'letter' && storyOpen) refreshPanel();
    var btn = document.getElementById('open-letter-btn');
    if (btn) { try { btn.focus({ preventScroll: true }); } catch (e) {} }
  }

  letterNextBtn.addEventListener('click', function () {
    if (letterTurning) return;
    if (letterPage >= LETTER_PAGES.length - 1) closeLetterModal();
    else setLetterPage(letterPage + 1, false);
  });
  letterPrevBtn.addEventListener('click', function () { setLetterPage(letterPage - 1, false); });
  letterCloseBtn.addEventListener('click', closeLetterModal);
  var letterScrim = $('.letter-scrim', letterModal);
  if (letterScrim) letterScrim.addEventListener('click', closeLetterModal);

  // ------------------------------------------------------------------------
  // Camera views and smooth orbit controls
  // ------------------------------------------------------------------------
  var VIEWS = {
    valley: { yaw: 0.05, pitch: 0.24, dist: 36.0, target: [0, 5.0, -1.5] },
    heart: { yaw: 0.13, pitch: 0.1, dist: 13.0, target: [1.70, 5.5, 0.4] },
    jar: { yaw: -0.46, pitch: 0.16, dist: 9.8, target: [-12.4, 3.0, 6.4] },
    bridge: { yaw: 0.0, pitch: 0.14, dist: 24.0, target: [0, 5.4, -15.5] },
    music: { yaw: -0.56, pitch: 0.2, dist: 12.6, target: [12.8, 2.9, 5.6] },
    stars: { yaw: 0.0, pitch: 0.05, dist: 23.5, target: [0, 14.2, -27.4] },
    lanterns: { yaw: 0.02, pitch: 0.06, dist: 28.0, target: [-0.5, 9.7, -9.5] },
    tree: { yaw: 0.42, pitch: 0.16, dist: 17.4, target: [13.0, 5.3, -8.0] },
    hug: { yaw: -0.34, pitch: 0.14, dist: 9.2, target: [-8.6, 2.9, 12.0] },
    photo: { yaw: 0.02, pitch: 0.12, dist: 24.0, target: [0, 6.0, -4.0] },
    chat: { yaw: 0.02, pitch: 0.12, dist: 24.0, target: [0, 6.0, -4.0] },
    surprise: { yaw: 0.06, pitch: 0.2, dist: 32.0, target: [0, 6.5, -6.0] },
    letter: { yaw: Math.PI, pitch: 0.22, dist: 10.0, target: [0, 2.3, 14.2] }
  };
  var PITCH_MIN = 0.015, PITCH_MAX = 1.02, DIST_MIN = 4.5, DIST_MAX = 70.0;
  var camState = {
    yaw: 0.035, pitch: 0.12, dist: 9.9,
    target: new THREE.Vector3(0, 2.08, 0),
    goalYaw: 0.035, goalPitch: 0.12, goalDist: 9.9,
    goalTarget: new THREE.Vector3(0, 2.08, 0),
    velYaw: 0, velPitch: 0, isPreset: false
  };
  var raycaster = new THREE.Raycaster();
  var pointerNdc = new THREE.Vector2();
  var pointers = new Map();
  var isDragging = false, dragMoved = 0, prevX = 0, prevY = 0, prevMoveTime = 0, prevPinch = 0;

  function shortestAngleDelta(from, to) {
    var d = (to - from) % (Math.PI * 2);
    if (d > Math.PI) d -= Math.PI * 2;
    if (d < -Math.PI) d += Math.PI * 2;
    return d;
  }
  function getPanelMode() {
    var w = window.innerWidth, h = window.innerHeight;
    return (w <= 860 && !(h <= 560 && w > h)) ? 'bottom' : 'side';
  }
  function getFov() {
    var w = window.innerWidth, h = window.innerHeight;
    if (w <= 860) return (h <= 560 && w > h) ? 46 : 50;
    return 46;
  }
  function getResponsiveDist(base) {
    var w = window.innerWidth, h = window.innerHeight, aspect = w / Math.max(1, h), f = 1;
    if (w <= 860) f = aspect < 0.8 ? Math.min(1.56, 0.84 / aspect) : 1.04;
    else if (w < 1150) f = 1.08;
    return clamp(base * f, DIST_MIN, DIST_MAX);
  }
  function applyCameraTransform() {
    var cp = Math.cos(camState.pitch), sp = Math.sin(camState.pitch);
    var x = camState.target.x + camState.dist * cp * Math.sin(camState.yaw);
    var y = Math.max(1.0, camState.target.y + camState.dist * sp);
    var z = camState.target.z + camState.dist * cp * Math.cos(camState.yaw);
    if (isFinite(x) && isFinite(y) && isFinite(z)) {
      camera.position.set(x, y, z);
      camera.lookAt(camState.target);
    }
  }
  function setView(yaw, pitch, dist, tx, ty, tz, instant, rawDist) {
    camState.velYaw = 0;
    camState.velPitch = 0;
    camState.isPreset = true;
    camState.goalYaw = camState.yaw + shortestAngleDelta(camState.yaw, yaw);
    camState.goalPitch = clamp(pitch, PITCH_MIN, PITCH_MAX);
    camState.goalDist = clamp(rawDist ? dist : getResponsiveDist(dist), DIST_MIN, DIST_MAX);
    camState.goalTarget.set(tx, ty, tz);
    if (instant) {
      camState.yaw = camState.goalYaw;
      camState.pitch = camState.goalPitch;
      camState.dist = camState.goalDist;
      camState.target.copy(camState.goalTarget);
      camState.isPreset = false;
      applyCameraTransform();
    }
  }
  function applyView(id, instant) {
    var v = VIEWS[id];
    if (!v) return;
    setView(v.yaw, v.pitch, v.dist, v.target[0], v.target[1], v.target[2], !!instant, false);
  }

  function getIntroSpec() {
    var w = window.innerWidth, h = window.innerHeight;
    if (w > 860) return { giftX: 2.65, target: [0, 2.08, 0], yaw: 0.035, pitch: 0.12, dist: 9.9 };
    if (h <= 560 && w > 620 && w > h) return { giftX: 2.35, target: [0.1, 2.55, 0], yaw: 0.03, pitch: 0.13, dist: 9.2 };
    return { giftX: 0, target: [0, 5.8, 0], yaw: 0, pitch: 0.05, dist: 14.3 };
  }
  function setIntroView(instant) {
    var s = getIntroSpec();
    giftGroup.position.x = s.giftX;
    giftGroundGlow.position.x = s.giftX;
    setView(s.yaw, s.pitch, s.dist, s.target[0], s.target[1], s.target[2], !!instant, true);
  }

  function updateCamera(dt) {
    if (!isDragging && pointers.size === 0 && !camState.isPreset) {
      if (Math.abs(camState.velYaw) > 0.0001 || Math.abs(camState.velPitch) > 0.0001) {
        camState.goalYaw += camState.velYaw * dt;
        camState.goalPitch = clamp(camState.goalPitch + camState.velPitch * dt, PITCH_MIN, PITCH_MAX);
        var decay = Math.exp(-6.2 * dt);
        camState.velYaw *= decay;
        camState.velPitch *= decay;
      } else {
        camState.velYaw = 0;
        camState.velPitch = 0;
      }
    }
    var rotRate = (isDragging || pointers.size > 0) ? 20.0 : (camState.isPreset ? 5.4 : 11.0);
    var kRot = 1 - Math.exp(-rotRate * dt);
    var kZoom = 1 - Math.exp(-(pointers.size === 2 ? 18.0 : 7.5) * dt);
    var kTarget = 1 - Math.exp(-6.4 * dt);
    camState.yaw += (camState.goalYaw - camState.yaw) * kRot;
    camState.pitch += (camState.goalPitch - camState.pitch) * kRot;
    camState.dist += (camState.goalDist - camState.dist) * kZoom;
    camState.target.lerp(camState.goalTarget, kTarget);
    if (camState.isPreset &&
        Math.abs(camState.goalYaw - camState.yaw) < 0.003 &&
        Math.abs(camState.goalPitch - camState.pitch) < 0.003 &&
        Math.abs(camState.goalDist - camState.dist) < 0.035) {
      camState.isPreset = false;
    }
    applyCameraTransform();
  }

  // Shifts the 3D focus into the area that stays visible beside / above the story panel.
  var viewOffset = { x: 0, y: 0, tx: 0, ty: 0, applied: false };
  function updateViewTargets() {
    if (!giftOpened || !storyOpen) {
      viewOffset.tx = 0;
      viewOffset.ty = 0;
      return;
    }
    var vw = window.innerWidth, vh = window.innerHeight;
    if (getPanelMode() === 'bottom') {
      var top = storyEl.offsetTop;
      var centerY = (62 + top) / 2 + 2;
      viewOffset.tx = 0;
      viewOffset.ty = Math.max(0, vh / 2 - centerY);
    } else {
      var left = storyEl.offsetLeft;
      viewOffset.tx = Math.max(0, vw / 2 - left / 2);
      viewOffset.ty = 0;
    }
  }
  function updateViewOffset(dt, force) {
    var k = force ? 1 : 1 - Math.exp(-6.2 * dt);
    viewOffset.x += (viewOffset.tx - viewOffset.x) * k;
    viewOffset.y += (viewOffset.ty - viewOffset.y) * k;
    var done = viewOffset.tx === 0 && viewOffset.ty === 0 && Math.abs(viewOffset.x) < 0.08 && Math.abs(viewOffset.y) < 0.08;
    if (done) {
      viewOffset.x = 0;
      viewOffset.y = 0;
      if (viewOffset.applied) {
        camera.clearViewOffset();
        viewOffset.applied = false;
      }
      return;
    }
    var vw = window.innerWidth, vh = window.innerHeight;
    camera.setViewOffset(vw, vh, viewOffset.x, viewOffset.y, vw, vh);
    viewOffset.applied = true;
  }

  // ------------------------------------------------------------------------
  // Pointer, touch orbit, pinch zoom and world taps
  // ------------------------------------------------------------------------
  dom.addEventListener('pointerdown', function (e) {
    ensureAudio();
    camState.isPreset = false;
    camState.velYaw = 0;
    camState.velPitch = 0;
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    try { dom.setPointerCapture(e.pointerId); } catch (err) {}
    if (pointers.size === 1) {
      isDragging = true;
      dragMoved = 0;
      prevX = e.clientX;
      prevY = e.clientY;
      prevMoveTime = performance.now();
      if (giftOpened) body.classList.add('is-dragging');
    } else if (pointers.size === 2) {
      isDragging = false;
      dragMoved = 999;
      body.classList.remove('is-dragging');
      var pts = Array.from(pointers.values());
      prevPinch = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
    }
  });

  dom.addEventListener('pointermove', function (e) {
    if (!pointers.has(e.pointerId)) return;
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.size === 2) {
      var pts = Array.from(pointers.values());
      var d = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      if (prevPinch > 8 && d > 8 && giftOpened) {
        camState.isPreset = false;
        camState.goalDist = clamp(camState.goalDist * (prevPinch / d), DIST_MIN, DIST_MAX);
      }
      prevPinch = d;
      dragMoved = 999;
      return;
    }
    if (isDragging && pointers.size === 1) {
      var now = performance.now();
      var dtMove = Math.max(0.008, (now - prevMoveTime) / 1000);
      prevMoveTime = now;
      var dx = e.clientX - prevX;
      var dy = e.clientY - prevY;
      dragMoved += Math.hypot(dx, dy);
      prevX = e.clientX;
      prevY = e.clientY;
      if (!giftOpened) return;
      camState.isPreset = false;
      var sensX = (Math.PI * 1.15) / Math.max(320, Math.min(window.innerWidth, 900));
      var sensY = (Math.PI * 0.65) / Math.max(480, Math.min(window.innerHeight, 900));
      var dYaw = -dx * sensX;
      var dPitch = dy * sensY;
      camState.goalYaw += dYaw;
      camState.goalPitch = clamp(camState.goalPitch + dPitch, PITCH_MIN, PITCH_MAX);
      var instVY = clamp(dYaw / dtMove, -7, 7);
      var instVP = clamp(dPitch / dtMove, -4, 4);
      camState.velYaw = camState.velYaw * 0.45 + instVY * 0.55;
      camState.velPitch = camState.velPitch * 0.45 + instVP * 0.55;
    }
  });

  function handlePointerUp(e) {
    pointers.delete(e.pointerId);
    if (pointers.size < 2) prevPinch = 0;
    if (pointers.size === 1) {
      var rem = Array.from(pointers.values())[0];
      prevX = rem.x;
      prevY = rem.y;
      prevMoveTime = performance.now();
      isDragging = true;
      dragMoved = 999;
      camState.velYaw = 0;
      camState.velPitch = 0;
      return;
    }
    if (pointers.size === 0) {
      body.classList.remove('is-dragging');
      if (isDragging && dragMoved < 10) {
        camState.velYaw = 0;
        camState.velPitch = 0;
        var rect = dom.getBoundingClientRect();
        pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
        raycaster.setFromCamera(pointerNdc, camera);
        var activeList = clickables.filter(isVisibleInScene);
        var hits = raycaster.intersectObjects(activeList, false);
        if (hits.length > 0 && hits[0].object.userData.onClick) {
          hits[0].object.userData.onClick();
        }
      } else if (performance.now() - prevMoveTime > 90) {
        camState.velYaw = 0;
        camState.velPitch = 0;
      }
      isDragging = false;
    }
  }
  dom.addEventListener('pointerup', handlePointerUp);
  dom.addEventListener('pointercancel', handlePointerUp);

  dom.addEventListener('wheel', function (e) {
    e.preventDefault();
    if (!giftOpened) return;
    camState.isPreset = false;
    camState.goalDist = clamp(camState.goalDist * (1 + e.deltaY * 0.0011), DIST_MIN, DIST_MAX);
  }, { passive: false });

  // ------------------------------------------------------------------------
  // Keyboard shortcuts
  // ------------------------------------------------------------------------
  window.addEventListener('keydown', function (e) {
    if (deckOpen) {
      if (e.key === 'Escape') { e.preventDefault(); closeDeck(); }
      else if (e.key === 'ArrowRight') { e.preventDefault(); if (deckIndex >= DECK_SLIDES.length - 1) closeDeck(); else setDeck(deckIndex + 1); }
      else if (e.key === 'ArrowLeft') { e.preventDefault(); setDeck(deckIndex - 1); }
      return;
    }
    if (letterOpen) {
      if (e.key === 'Escape') { e.preventDefault(); closeLetterModal(); }
      else if (e.key === 'ArrowRight') { e.preventDefault(); if (letterPage >= LETTER_PAGES.length - 1) closeLetterModal(); else setLetterPage(letterPage + 1, false); }
      else if (e.key === 'ArrowLeft') { e.preventDefault(); setLetterPage(letterPage - 1, false); }
      return;
    }
    if (e.key === 'Escape') {
      if (storyOpen) closeStory();
      return;
    }
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    var tag = (e.target && e.target.tagName) || '';
    if (tag === 'INPUT' || tag === 'TEXTAREA') return;
    var k = (e.key || '').toUpperCase();
    var idx = noteKeys.indexOf(k);
    if (idx !== -1 && giftOpened) {
      if (!(storyOpen && currentChapter === 'music')) ensureChapter('music');
      triggerNote(idx, false);
    }
  });

  // ------------------------------------------------------------------------
  // Resize
  // ------------------------------------------------------------------------
  function handleResize() {
    var w = window.innerWidth, h = window.innerHeight;
    camera.clearViewOffset();
    viewOffset.applied = false;
    camera.aspect = w / Math.max(1, h);
    camera.fov = getFov();
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(w, h);
    if (!giftOpened) {
      setIntroView(true);
    } else {
      if (currentChapter) applyView(currentChapter, true);
      updateViewTargets();
    }
    updateViewOffset(0, true);
  }
  window.addEventListener('resize', handleResize);

  // ------------------------------------------------------------------------
  // Animation loop
  // ------------------------------------------------------------------------
  var clock = new THREE.Clock();
  var time = 0;
  var hugScaleVec = new THREE.Vector3(1, 1, 1);

  function animate() {
    requestAnimationFrame(animate);
    var dt = Math.min(clock.getDelta(), 0.05);
    time += dt;

    updateCamera(dt);
    updateViewOffset(dt, false);

    // Aurora and sky
    auroraMat.uniforms.uTime.value = time;
    bgStars.material.opacity = 0.82 + Math.sin(time * 0.7) * 0.05;
    warmStars.material.opacity = 0.78 + Math.sin(time * 0.9 + 1.2) * 0.08;
    var moonSize = 30 + Math.sin(time * 0.8) * 1.3;
    moonHalo.scale.set(moonSize, moonSize, 1);

    // Snowfall
    var sp = snowGeo.attributes.position.array;
    for (var i = 0; i < snowCount; i++) {
      sp[i * 3 + 1] -= snowSpd[i] * dt;
      sp[i * 3] += Math.sin(time * 0.65 + snowPhase[i]) * 0.24 * dt;
      sp[i * 3 + 2] += Math.cos(time * 0.42 + snowPhase[i]) * 0.1 * dt;
      if (sp[i * 3 + 1] < 0) {
        sp[i * 3 + 1] = 35;
        sp[i * 3] = (Math.random() - 0.5) * 92;
        sp[i * 3 + 2] = (Math.random() - 0.5) * 92;
      }
    }
    snowGeo.attributes.position.needsUpdate = true;

    // Gift: idle sway, then lid lift and dissolve
    if (!giftOpened) {
      giftGroup.rotation.y = Math.sin(time * 0.48) * 0.27;
      giftGroup.position.y = 1.85 + Math.sin(time * 1.65) * 0.12;
      giftHalo.material.opacity = 0.22 + Math.sin(time * 1.8) * 0.05;
      giftSparkles.rotation.y = time * 0.16;
      giftSparkles.rotation.x = Math.sin(time * 0.27) * 0.08;
      giftSparkles.material.opacity = 0.75 + Math.sin(time * 2.1) * 0.12;
      giftGroundGlow.material.opacity = 0.5 + Math.sin(time * 1.8) * 0.07;
    } else if (giftOpenAnim < 1) {
      giftOpenAnim = Math.min(1, giftOpenAnim + dt * 1.02);
      var ge = easeOutCubic(giftOpenAnim);
      giftGroup.rotation.y += (0 - giftGroup.rotation.y) * Math.min(1, dt * 8);
      giftGroup.position.y += (1.85 - giftGroup.position.y) * Math.min(1, dt * 8);
      var le = easeOutCubic(Math.min(1, giftOpenAnim * 1.15));
      lidGroup.position.y = 1.58 + 4.8 * le;
      lidGroup.position.x = 1.15 * le;
      lidGroup.rotation.z = 0.4 * le;
      lidGroup.rotation.x = -0.8 * le;
      var shrink = Math.max(0.001, 1 - easeInCubic(clamp((giftOpenAnim - 0.28) / 0.72, 0, 1)));
      giftGroup.scale.setScalar(shrink);
      giftHalo.material.opacity = Math.max(0, 0.25 * (1 - ge));
      giftGroundGlow.material.opacity = Math.max(0, 0.5 * (1 - ge));
      if (giftOpenAnim >= 1) {
        giftGroup.visible = false;
        giftGroundGlow.visible = false;
      }
    }

    // World reveal
    if (worldRevealActive) {
      worldRevealT += dt;
      var rp = Math.min(1, worldRevealT / 1.35);
      worldGroup.scale.setScalar(Math.max(0.001, easeOutBack(rp)));
      if (rp >= 1) {
        worldGroup.scale.setScalar(1);
        worldRevealActive = false;
      }
    }

    if (worldGroup.visible) {
      // Heart and love meter
      heartPulseBoost = Math.max(0, heartPulseBoost - dt * 2.3);
      var beat = 1 + Math.sin(time * 3.6) * 0.045 + heartPulseBoost * 0.2;
      heartPts.scale.set(beat, beat, beat);
      heartPts.rotation.y = time * 0.22;
      heartOrbit.rotation.y = -time * 0.3;
      heartOrbit.rotation.x = Math.sin(time * 0.24) * 0.15;
      heartGlow.material.opacity = 0.18 + Math.sin(time * 2.1) * 0.035 + heartPulseBoost * 0.1;

      // Jar
      if (corkPop > 0) {
        corkPop = Math.max(0, corkPop - dt * 1.5);
        jarCork.position.y = 3.56 + Math.sin(corkPop * Math.PI) * 1.0;
        jarCork.rotation.z = corkPop * 0.35;
      } else {
        jarCork.position.y = 3.56;
        jarCork.rotation.z = 0;
      }
      jarFlies.forEach(function (f) {
        var yy = f.base.y + Math.sin(time * f.speed + f.phase) * 0.22;
        var xx = f.base.x + Math.cos(time * f.speed * 0.7 + f.phase) * 0.1;
        f.mesh.position.set(xx, yy, f.base.z + Math.sin(time * 0.5 + f.phase) * 0.08);
        f.glow.position.copy(f.mesh.position);
        f.glow.material.opacity = 0.45 + Math.sin(time * 2.3 + f.phase) * 0.18;
      });

      // Comet
      if (cometFlying) {
        cometT += cometDir * dt * 0.36;
        if (cometT >= 0.95) {
          cometT = 0.95;
          cometFlying = false;
          onCometArrival(1);
        } else if (cometT <= 0.05) {
          cometT = 0.05;
          cometFlying = false;
          onCometArrival(-1);
        }
      }
      cometMesh.position.copy(bridgeCurve.getPoint(cometT));
      cometHalo.material.opacity = 0.82 + Math.sin(time * 5.2) * 0.14;
      cometTrail.forEach(function (tr, idx) {
        var tt = cometT - cometDir * tr.offset;
        tr.sprite.visible = cometFlying && tt > 0.01 && tt < 0.99;
        if (tr.sprite.visible) tr.sprite.position.copy(bridgeCurve.getPoint(tt));
      });
      var dotEl = document.getElementById('comet-dot');
      if (dotEl) dotEl.style.left = (8 + cometT * 84).toFixed(2) + '%';

      // Music pillars and key
      pillars.forEach(function (p) {
        if (p.glow > 0) p.glow = Math.max(0, p.glow - dt * 2.2);
        p.mat.emissiveIntensity = 0.32 + p.glow * 1.3;
        p.mesh.scale.y = 1 + p.glow * 0.15;
        p.mesh.position.y = p.baseY + p.height * p.glow * 0.075;
      });
      if (lullabyPlaying) keyGroup.rotation.y += dt * 3.0;
      keyGroup.rotation.z = lullabyPlaying ? Math.sin(time * 9) * 0.04 : Math.sin(time * 0.8) * 0.16;

      // Stars
      starMeshes.forEach(function (sm, idx) {
        sm.rotation.y = time * 0.85 + idx;
        sm.rotation.x = time * 0.45 + idx * 0.4;
        var halo = sm.userData.halo;
        var hs = (starsLit[idx] ? 3.0 : 2.2) + Math.sin(time * 2.2 + idx) * 0.16;
        halo.scale.set(hs, hs, 1);
      });

      // Lanterns
      lanterns.forEach(function (l) {
        l.lift = Math.max(0, l.lift - dt * 0.85);
        l.group.position.y = l.baseY + Math.sin(time * 1.05 + l.phase) * 0.42 + l.lift;
        l.group.rotation.y = time * 0.22 + l.phase;
        l.group.rotation.z = Math.sin(time * 0.8 + l.phase) * 0.05;
        l.halo.material.opacity = 0.42 + Math.sin(time * 2.0 + l.phase) * 0.08 + l.lift * 0.02;
      });

      // Tree
      treeStar.rotation.y = time * 1.3;
      treeStarHalo.material.opacity = 0.72 + Math.sin(time * 2.4) * 0.12;
      var tss = 2.8 + Math.sin(time * 2.4) * 0.22;
      treeStarHalo.scale.set(tss, tss, 1);
      ornaments.forEach(function (o, idx) {
        o.mesh.rotation.y = time * 0.4 + idx;
        var os = 1 + Math.sin(time * 2.0 + idx) * 0.06;
        o.halo.scale.set(1.45 * os, 1.45 * os, 1);
        o.halo.material.opacity = 0.44 + Math.sin(time * 2.0 + idx) * 0.1;
      });

      // Letter station
      letterHalo.material.opacity = 0.3 + Math.sin(time * 1.7) * 0.06;

      // Hug orb
      hugRing1.rotation.x = time * 0.8;
      hugRing1.rotation.y = time * 1.05;
      hugRing2.rotation.z = time * 0.45;
      hugRing2.rotation.x = 1.1 + Math.sin(time * 0.4) * 0.2;
      var targetHugInt = isHugging ? 2.6 : 0.0;
      hugLight.intensity += (targetHugInt - hugLight.intensity) * Math.min(1, dt * 4);
      var hugS = isHugging ? 1.28 + Math.sin(time * 6) * 0.055 : 1 + Math.sin(time * 2.1) * 0.035;
      hugScaleVec.set(hugS, hugS, hugS);
      hugOrb.scale.lerp(hugScaleVec, Math.min(1, dt * 5));
      hugHalo.material.opacity = isHugging ? 0.78 + Math.sin(time * 5) * 0.1 : 0.52 + Math.sin(time * 2.1) * 0.07;
      var hugHaloSize = isHugging ? 6.2 : 5.0 + Math.sin(time * 2.1) * 0.25;
      hugHalo.scale.set(hugHaloSize, hugHaloSize, 1);
    }

    // Bursts
    for (var bi = bursts.length - 1; bi >= 0; bi--) {
      var b = bursts[bi];
      b.life += dt;
      if (b.life >= b.maxLife) {
        scene.remove(b.pts);
        b.pts.geometry.dispose();
        b.pts.material.dispose();
        bursts.splice(bi, 1);
        continue;
      }
      var arr = b.pts.geometry.attributes.position.array;
      for (var k = 0; k < b.vels.length; k++) {
        b.vels[k].y -= 2.3 * dt;
        arr[k * 3] += b.vels[k].x * dt;
        arr[k * 3 + 1] += b.vels[k].y * dt;
        arr[k * 3 + 2] += b.vels[k].z * dt;
      }
      b.pts.geometry.attributes.position.needsUpdate = true;
      b.pts.material.opacity = Math.max(0, 1 - b.life / b.maxLife);
    }

    renderer.render(scene, camera);
  }

  // ------------------------------------------------------------------------
  // Boot
  // ------------------------------------------------------------------------
  camera.fov = getFov();
  camera.updateProjectionMatrix();
  setIntroView(true);
  updateProgress();
  updateDock();
  updateHugUI();

  window.__zenii = {
    openGift: openGift,
    openChapter: openChapter,
    getState: function () {
      return {
        giftOpened: giftOpened, storyOpen: storyOpen, currentChapter: currentChapter,
        discovered: Array.from(discovered), loveLevel: loveLevel, promiseIdx: promiseIdx,
        starsLit: starsLit.slice(), cometT: cometT, cometFlying: cometFlying,
        lullabyPlaying: lullabyPlaying, isHugging: isHugging, hugSource: hugSource,
        hugLongest: hugLongest, hugStayOffer: hugStayOffer, hugStage: hugStage,
        bridgeSends: bridgeSends, heartTapCount: heartTapCount,
        letterOpen: letterOpen, letterPage: letterPage, soundOn: soundOn,
        discoveredCount: discovered.size
      };
    }
  };

  animate();
})();
