(() => {
  'use strict';

  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  const overlay = document.getElementById('overlay');
  const playButton = document.getElementById('play-button');
  const scoreElement = document.getElementById('score');
  const bestElement = document.getElementById('best-score');
  const tensionValue = document.getElementById('tension-value');
  const tensionFill = document.getElementById('tension-fill');
  const statusElement = document.getElementById('game-status');
  const livesElements = Array.from(document.querySelectorAll('.life'));

  // Start menu & modal elements
  const startMenu = document.getElementById('start-menu');
  const menuPlayBtn = document.getElementById('menu-play-btn');
  const menuInstructionsBtn = document.getElementById('menu-instructions-btn');
  const menuLevelsBtn = document.getElementById('menu-levels-btn');
  const menuSoundBtn = document.getElementById('menu-sound-btn');
  const soundIcon = document.getElementById('sound-icon');
  const soundLabel = document.getElementById('sound-label');
  const selectedLevelName = document.getElementById('selected-level-name');
  const instructionsModal = document.getElementById('instructions-modal');
  const levelsModal = document.getElementById('levels-modal');
  const confirmLevelBtn = document.getElementById('confirm-level-btn');
  const openMenuBtn = document.getElementById('open-menu-btn');
  const homeLink = document.getElementById('home-link');

  const LEVELS = {
    apprentice: { label: 'Apprentice', snagChance: 0.28, baseInterval: 1.32, minInterval: 0.72, baseFall: 0.21 },
    artisan: { label: 'Artisan', snagChance: 0.37, baseInterval: 1.18, minInterval: 0.56, baseFall: 0.25 },
    master: { label: 'Master Weaver', snagChance: 0.46, baseInterval: 0.96, minInterval: 0.42, baseFall: 0.31 }
  };

  let soundEnabled = localStorage.getItem('loom-potentiometer-sound') !== 'off';
  let currentLevelKey = localStorage.getItem('loom-potentiometer-level') || 'apprentice';
  if (!LEVELS[currentLevelKey]) currentLevelKey = 'apprentice';

  let audioCtx = null;
  function playTone(freq, duration = 0.09, type = 'sine', volume = 0.08) {
    if (!soundEnabled) return;
    try {
      if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      if (audioCtx.state === 'suspended') audioCtx.resume();
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, audioCtx.currentTime);
      gain.gain.setValueAtTime(volume, audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + duration);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start();
      osc.stop(audioCtx.currentTime + duration);
    } catch (_) {}
  }

  function updateSoundUI() {
    menuSoundBtn.setAttribute('aria-pressed', String(soundEnabled));
    soundIcon.textContent = soundEnabled ? '♪' : '🔇';
    soundLabel.textContent = soundEnabled ? 'Sound: On' : 'Sound: Off';
  }

  function updateLevelUI() {
    selectedLevelName.textContent = LEVELS[currentLevelKey].label;
    document.querySelectorAll('.level-card').forEach((card) => {
      card.classList.toggle('active', card.dataset.level === currentLevelKey);
    });
  }

  function openMenu() {
    state.running = false;
    state.paused = false;
    startMenu.classList.remove('hidden');
    playTone(392, 0.08, 'triangle', 0.06);
  }

  function closeMenuAndPlay() {
    playTone(523.25, 0.14, 'triangle', 0.09);
    startMenu.classList.add('hidden');
    instructionsModal.classList.add('hidden');
    levelsModal.classList.add('hidden');
    resizeCanvas();
    startGame();
  }

  updateSoundUI();
  updateLevelUI();

  menuPlayBtn.addEventListener('click', closeMenuAndPlay);
  menuInstructionsBtn.addEventListener('click', () => {
    playTone(440, 0.07, 'sine', 0.06);
    instructionsModal.classList.remove('hidden');
  });
  menuLevelsBtn.addEventListener('click', () => {
    playTone(440, 0.07, 'sine', 0.06);
    levelsModal.classList.remove('hidden');
  });
  menuSoundBtn.addEventListener('click', () => {
    soundEnabled = !soundEnabled;
    localStorage.setItem('loom-potentiometer-sound', soundEnabled ? 'on' : 'off');
    updateSoundUI();
    if (soundEnabled) playTone(587.33, 0.09, 'triangle', 0.08);
  });

  document.querySelectorAll('[data-close]').forEach((btn) => {
    btn.addEventListener('click', () => {
      playTone(330, 0.06, 'sine', 0.05);
      document.getElementById(btn.dataset.close).classList.add('hidden');
    });
  });

  document.querySelectorAll('.level-card').forEach((card) => {
    card.addEventListener('click', () => {
      currentLevelKey = card.dataset.level;
      localStorage.setItem('loom-potentiometer-level', currentLevelKey);
      updateLevelUI();
      playTone(493.88, 0.07, 'triangle', 0.07);
    });
  });

  confirmLevelBtn.addEventListener('click', closeMenuAndPlay);
  openMenuBtn.addEventListener('click', openMenu);
  homeLink.addEventListener('click', (event) => {
    event.preventDefault();
    openMenu();
  });

  const keys = new Set();
  const colors = {
    background: '#131b21',
    thread: '#526456',
    lime: '#d3ef75',
    coral: '#ff8872',
    yarn: '#f4c778'
  };
  const state = {
    running: false,
    paused: false,
    score: 0,
    best: Number(localStorage.getItem('loom-potentiometer-best') || 0),
    lives: 3,
    tension: 50,
    player: { x: 0.5, y: 0.79, radius: 11 },
    objects: [],
    particles: [],
    spawnClock: 0,
    elapsed: 0,
    lastFrame: 0,
    width: 0,
    height: 0
  };

  bestElement.textContent = formatScore(state.best);

  function formatScore(value) {
    return String(Math.floor(value)).padStart(4, '0');
  }

  function resizeCanvas() {
    const bounds = canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    state.width = bounds.width;
    state.height = bounds.height;
    canvas.width = Math.round(bounds.width * dpr);
    canvas.height = Math.round(bounds.height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    draw();
  }

  function startGame() {
    state.running = true;
    state.paused = false;
    state.score = 0;
    state.lives = 3;
    state.tension = 50;
    state.player.x = 0.5;
    state.objects = [];
    state.particles = [];
    state.elapsed = 0;
    state.spawnClock = 0;
    state.lastFrame = performance.now();
    scoreElement.textContent = formatScore(0);
    setStatus('WEAVING IN PROGRESS');
    updateHud();
    overlay.classList.add('hidden');
    requestAnimationFrame(gameLoop);
  }

  function setStatus(text) {
    statusElement.textContent = text;
  }

  function updateHud() {
    tensionValue.textContent = `${Math.round(state.tension)}%`;
    tensionFill.style.width = `${state.tension}%`;
    tensionFill.style.background = state.tension >= 40 && state.tension <= 65 ? colors.lime : colors.coral;
    livesElements.forEach((heart, index) => heart.classList.toggle('lost', index >= state.lives));
  }

  function endGame() {
    state.running = false;
    setStatus('THREAD COMPLETE');
    if (state.score > state.best) {
      state.best = state.score;
      localStorage.setItem('loom-potentiometer-best', String(state.best));
      bestElement.textContent = formatScore(state.best);
    }
    document.getElementById('overlay-symbol').textContent = '✳';
    document.getElementById('overlay-kicker').textContent = 'A LOVELY LITTLE RUN';
    document.getElementById('overlay-title').innerHTML = `You scored ${formatScore(state.score)}.<br>One more?`;
    document.getElementById('overlay-copy').innerHTML = 'The loom will be right here<br>when you are ready.';
    playButton.innerHTML = 'Weave again <span aria-hidden="true">→</span>';
    overlay.classList.remove('hidden');
  }

  function togglePause() {
    if (!state.running) return;
    state.paused = !state.paused;
    if (state.paused) {
      setStatus('LOOM PAUSED');
      document.getElementById('overlay-symbol').textContent = 'Ⅱ';
      document.getElementById('overlay-kicker').textContent = 'TAKE A BREATH';
      document.getElementById('overlay-title').innerHTML = 'Paused.<br>Hold your place.';
      document.getElementById('overlay-copy').textContent = 'Your thread is safe.';
      playButton.innerHTML = 'Keep weaving <span aria-hidden="true">→</span>';
      overlay.classList.remove('hidden');
    } else {
      setStatus('WEAVING IN PROGRESS');
      overlay.classList.add('hidden');
      state.lastFrame = performance.now();
      requestAnimationFrame(gameLoop);
    }
  }

  function spawnObject() {
    const level = LEVELS[currentLevelKey];
    const snag = Math.random() < level.snagChance;
    state.objects.push({
      x: 0.08 + Math.random() * 0.84,
      y: -0.05,
      radius: snag ? 11 : 9,
      type: snag ? 'snag' : 'bobbin',
      phase: Math.random() * Math.PI * 2
    });
  }

  function addBurst(x, y, color) {
    for (let i = 0; i < 9; i++) {
      const angle = (Math.PI * 2 * i) / 9;
      state.particles.push({ x, y, vx: Math.cos(angle) * 55, vy: Math.sin(angle) * 55, life: 0.42, color });
    }
  }

  function loseLife() {
    state.lives -= 1;
    playTone(170, 0.16, 'sawtooth', 0.08);
    addBurst(state.player.x * state.width, state.player.y * state.height, colors.coral);
    updateHud();
    if (state.lives <= 0) endGame();
  }

  function update(delta) {
    state.elapsed += delta;
    const speed = state.width * 0.62 * delta;
    if (keys.has('ArrowLeft') || keys.has('a')) state.player.x -= speed / state.width;
    if (keys.has('ArrowRight') || keys.has('d')) state.player.x += speed / state.width;
    if (keys.has('ArrowUp') || keys.has('w')) state.tension += 48 * delta;
    if (keys.has('ArrowDown') || keys.has('s')) state.tension -= 48 * delta;
    state.player.x = Math.max(0.055, Math.min(0.945, state.player.x));
    state.tension = Math.max(0, Math.min(100, state.tension));

    state.spawnClock += delta;
    const level = LEVELS[currentLevelKey];
    const interval = Math.max(level.minInterval, level.baseInterval - state.elapsed * 0.009);
    if (state.spawnClock >= interval) {
      state.spawnClock = 0;
      spawnObject();
    }

    const fallSpeed = state.height * (level.baseFall + Math.min(state.elapsed * 0.002, 0.14));
    const playerX = state.player.x * state.width;
    const playerY = state.player.y * state.height;
    for (let index = state.objects.length - 1; index >= 0; index--) {
      const object = state.objects[index];
      object.y += fallSpeed * delta / state.height;
      object.phase += delta * 3;
      const dx = playerX - object.x * state.width;
      const dy = playerY - object.y * state.height;
      const hit = Math.hypot(dx, dy) < state.player.radius + object.radius;

      if (hit) {
        if (object.type === 'snag') {
          loseLife();
        } else {
          const inSweetSpot = state.tension >= 40 && state.tension <= 65;
          state.score += inSweetSpot ? 150 : 75;
          playTone(inSweetSpot ? 659.25 : 523.25, 0.1, 'triangle', 0.07);
          addBurst(object.x * state.width, object.y * state.height, colors.yarn);
          scoreElement.textContent = formatScore(state.score);
        }
        state.objects.splice(index, 1);
        if (!state.running) return;
      } else if (object.y > 1.08) {
        state.objects.splice(index, 1);
      }
    }

    state.particles = state.particles.filter((particle) => {
      particle.life -= delta;
      particle.x += particle.vx * delta;
      particle.y += particle.vy * delta;
      return particle.life > 0;
    });
    updateHud();
  }

  function drawBackground() {
    const { width, height } = state;
    ctx.fillStyle = colors.background;
    ctx.fillRect(0, 0, width, height);

    const glow = ctx.createRadialGradient(width * 0.52, height * 0.4, 10, width * 0.52, height * 0.4, width * 0.68);
    glow.addColorStop(0, 'rgba(68, 91, 73, .19)');
    glow.addColorStop(1, 'rgba(19, 27, 33, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, width, height);

    ctx.save();
    ctx.strokeStyle = 'rgba(171, 194, 170, .11)';
    ctx.lineWidth = 1;
    for (let x = 26; x < width; x += 34) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, height);
      ctx.stroke();
    }
    const scroll = (state.elapsed * height * 0.12) % 29;
    for (let y = -29 + scroll; y < height; y += 29) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(width, y);
      ctx.stroke();
    }
    ctx.restore();

    ctx.save();
    ctx.setLineDash([3, 8]);
    ctx.strokeStyle = 'rgba(211, 239, 117, .12)';
    ctx.beginPath();
    ctx.moveTo(width * 0.5, 0);
    ctx.lineTo(width * 0.5, height);
    ctx.stroke();
    ctx.restore();
  }

  function drawThread() {
    const x = state.player.x * state.width;
    const y = state.player.y * state.height;
    ctx.save();
    ctx.strokeStyle = 'rgba(211, 239, 117, .32)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    for (let py = 0; py <= y; py += 8) {
      const wave = Math.sin(py * 0.045 + state.elapsed * 3) * (state.tension < 40 || state.tension > 65 ? 8 : 3);
      ctx.lineTo(x + wave, py);
    }
    ctx.stroke();
    ctx.restore();
  }

  function drawPlayer() {
    const x = state.player.x * state.width;
    const y = state.player.y * state.height;
    const unstable = state.tension < 40 || state.tension > 65;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(Math.sin(state.elapsed * 3) * 0.08);
    ctx.shadowColor = unstable ? colors.coral : colors.lime;
    ctx.shadowBlur = 16;
    ctx.fillStyle = '#1c2829';
    ctx.strokeStyle = unstable ? colors.coral : colors.lime;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-14, -8);
    ctx.lineTo(14, -8);
    ctx.lineTo(10, 8);
    ctx.lineTo(-10, 8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = '#f1f0dc';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(-8, -3);
    ctx.lineTo(8, 3);
    ctx.moveTo(-8, 3);
    ctx.lineTo(8, -3);
    ctx.stroke();
    ctx.restore();
  }

  function drawObject(object) {
    const x = object.x * state.width;
    const y = object.y * state.height;
    ctx.save();
    ctx.translate(x, y);
    if (object.type === 'bobbin') {
      ctx.rotate(Math.sin(object.phase) * 0.18);
      ctx.shadowColor = colors.yarn;
      ctx.shadowBlur = 12;
      ctx.fillStyle = colors.yarn;
      ctx.beginPath();
      ctx.ellipse(0, 0, 6, 10, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.strokeStyle = '#76543b';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(-4, -4);
      ctx.lineTo(4, 4);
      ctx.moveTo(4, -4);
      ctx.lineTo(-4, 4);
      ctx.stroke();
    } else {
      ctx.rotate(object.phase * 0.35);
      ctx.strokeStyle = colors.coral;
      ctx.lineWidth = 2;
      ctx.shadowColor = colors.coral;
      ctx.shadowBlur = 9;
      ctx.beginPath();
      ctx.moveTo(-8, -8);
      ctx.lineTo(7, 7);
      ctx.moveTo(7, -8);
      ctx.lineTo(-8, 7);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, 10, 0.2, Math.PI * 1.7);
      ctx.stroke();
    }
    ctx.restore();
  }

  function draw() {
    if (!state.width || !state.height) return;
    drawBackground();
    drawThread();
    state.objects.forEach(drawObject);
    state.particles.forEach((particle) => {
      ctx.globalAlpha = Math.max(0, particle.life / 0.42);
      ctx.fillStyle = particle.color;
      ctx.fillRect(particle.x - 2, particle.y - 2, 4, 4);
    });
    ctx.globalAlpha = 1;
    drawPlayer();
  }

  function gameLoop(timestamp) {
    if (!state.running || state.paused) return;
    const delta = Math.min((timestamp - state.lastFrame) / 1000, 0.04);
    state.lastFrame = timestamp;
    update(delta);
    draw();
    if (state.running && !state.paused) requestAnimationFrame(gameLoop);
  }

  playButton.addEventListener('click', () => {
    if (state.running && state.paused) togglePause();
    else startGame();
  });

  window.addEventListener('keydown', (event) => {
    const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
    if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', ' '].includes(event.key)) event.preventDefault();
    if (event.key === ' ' && !event.repeat) {
      if (!state.running && !overlay.classList.contains('hidden')) startGame();
      else togglePause();
      return;
    }
    keys.add(key);
  });
  window.addEventListener('keyup', (event) => {
    keys.delete(event.key.length === 1 ? event.key.toLowerCase() : event.key);
  });
  window.addEventListener('blur', () => keys.clear());

  document.querySelectorAll('.touch-button').forEach((button) => {
    const key = button.dataset.key;
    const release = () => keys.delete(key);
    button.addEventListener('pointerdown', (event) => {
      event.preventDefault();
      keys.add(key);
      button.setPointerCapture(event.pointerId);
    });
    button.addEventListener('pointerup', release);
    button.addEventListener('pointercancel', release);
    button.addEventListener('lostpointercapture', release);
  });

  canvas.addEventListener('pointermove', (event) => {
    if (!state.running || event.pointerType !== 'touch') return;
    const bounds = canvas.getBoundingClientRect();
    state.player.x = Math.max(0.055, Math.min(0.945, (event.clientX - bounds.left) / bounds.width));
  });

  window.addEventListener('resize', resizeCanvas);
  resizeCanvas();
})();
