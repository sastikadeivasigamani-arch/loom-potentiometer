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
  const hudTimer = document.getElementById('hud-timer');
  const livesElements = Array.from(document.querySelectorAll('.life'));

  // Shuttle-weft potentiometer elements
  const potTrack = document.getElementById('pot-track');
  const potWiper = document.getElementById('pot-wiper');
  const potFill = document.getElementById('pot-fill');
  const potVoltage = document.getElementById('pot-voltage');
  const potResistance = document.getElementById('pot-resistance');
  const motorAVoltage = document.getElementById('motor-a-voltage');
  const motorBVoltage = document.getElementById('motor-b-voltage');
  const motorAFill = document.getElementById('motor-a-fill');
  const motorBFill = document.getElementById('motor-b-fill');
  const motorARotor = document.getElementById('motor-a-rotor');
  const motorBRotor = document.getElementById('motor-b-rotor');
  const motorARpm = document.getElementById('motor-a-rpm');
  const motorBRpm = document.getElementById('motor-b-rpm');

  let motorAAngle = 0;
  let motorBAngle = 0;
  let lastMotorTime = performance.now();

  function animateMotors(now) {
    const dt = Math.min((now - lastMotorTime) / 1000, 0.05);
    lastMotorTime = now;
    const pct = Math.max(0, Math.min(100, state.tension));
    const vA = (pct / 100) * 5.0;
    const vB = Math.max(0, 5.0 - vA);
    const rpmA = Math.round((vA / 5.0) * 1200);
    const rpmB = Math.round((vB / 5.0) * 1200);

    // Rotation speed proportional to received voltage (degrees per second)
    motorAAngle = (motorAAngle + vA * 140 * dt) % 360;
    motorBAngle = (motorBAngle + vB * 140 * dt) % 360;

    if (motorARotor) motorARotor.style.transform = `rotate(${motorAAngle.toFixed(1)}deg)`;
    if (motorBRotor) motorBRotor.style.transform = `rotate(${motorBAngle.toFixed(1)}deg)`;
    if (motorARpm) motorARpm.textContent = rpmA > 0 ? `${rpmA} RPM` : 'IDLE';
    if (motorBRpm) motorBRpm.textContent = rpmB > 0 ? `${rpmB} RPM` : 'IDLE';

    requestAnimationFrame(animateMotors);
  }
  requestAnimationFrame(animateMotors);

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
  const restartBtn = document.getElementById('restart-btn');
  const homeLink = document.getElementById('home-link');

  const LEVELS = {
    apprentice: {
      label: 'Level 1 · Beginner Loft',
      bg: '#131b21',
      glow: 'rgba(68, 91, 73, .22)',
      thread: 'rgba(171, 194, 170, .11)',
      snagChance: 0.22,
      tangleShare: 0.30,
      baseInterval: 1.55,
      minInterval: 0.88,
      baseFall: 0.18,
      barrierInterval: 7.4,
      barrierSpeedScale: 0.78,
      voltageTrim: 0.0,
      winBarriers: 6
    },
    artisan: {
      label: 'Level 2 · Artisan Loft',
      bg: '#1d161b',
      glow: 'rgba(176, 104, 58, .22)',
      thread: 'rgba(235, 186, 132, .12)',
      snagChance: 0.38,
      tangleShare: 0.50,
      baseInterval: 1.12,
      minInterval: 0.54,
      baseFall: 0.26,
      barrierInterval: 5.8,
      barrierSpeedScale: 1.15,
      voltageTrim: 0.15,
      winBarriers: 9
    },
    master: {
      label: 'Level 3 · Master Weaver',
      bg: '#111324',
      glow: 'rgba(122, 74, 178, .24)',
      thread: 'rgba(154, 184, 240, .12)',
      snagChance: 0.46,
      tangleShare: 0.58,
      baseInterval: 0.94,
      minInterval: 0.42,
      baseFall: 0.31,
      barrierInterval: 4.8,
      barrierSpeedScale: 1.32,
      voltageTrim: 0.22,
      winBarriers: 12
    }
  };

  let soundEnabled = localStorage.getItem('loom-potentiometer-sound') !== 'off';
  let currentLevelKey = localStorage.getItem('loom-potentiometer-level') || 'apprentice';
  if (!LEVELS[currentLevelKey]) currentLevelKey = 'apprentice';

  let audioCtx = null;
  let bgmTimer = null;
  const BGM_NOTES = [261.63, 329.63, 392.00, 329.63, 293.66, 349.23, 440.00, 349.23];
  let bgmIndex = 0;

  function ensureAudio() {
    if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    if (audioCtx.state === 'suspended') audioCtx.resume();
  }

  function startBgm() {
    if (!soundEnabled || bgmTimer) return;
    bgmTimer = setInterval(() => {
      if (!soundEnabled || !state.running || state.paused) return;
      const freq = BGM_NOTES[bgmIndex % BGM_NOTES.length];
      bgmIndex += 1;
      playTone(freq, 0.35, 'sine', 0.022);
    }, 520);
  }

  function stopBgm() {
    if (bgmTimer) {
      clearInterval(bgmTimer);
      bgmTimer = null;
    }
  }

  function playTone(freq, duration = 0.09, type = 'sine', volume = 0.08) {
    if (!soundEnabled) return;
    try {
      ensureAudio();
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
    if (soundEnabled) startBgm();
    else stopBgm();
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
  if (restartBtn) {
    restartBtn.addEventListener('click', () => {
      keys.clear();
      playTone(493.88, 0.1, 'triangle', 0.08);
      startMenu.classList.add('hidden');
      instructionsModal.classList.add('hidden');
      levelsModal.classList.add('hidden');
      startGame();
    });
  }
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
    player: { x: 0.5, y: 0.78, vx: 0, vy: 0, radius: 18, facing: 1, walkPhase: 0, hurtTimer: 0 },
    objects: [],
    barriers: [],
    particles: [],
    barrierClock: 2.2,
    barriersCleared: 0,
    sequenceStep: 0,
    warningTimer: 0,
    warningText: '',
    spawnClock: 0,
    timeLeft: 300,
    elapsed: 0,
    lastFrame: 0,
    width: 0,
    height: 0
  };
  const canvasWrap = canvas.closest('.canvas-wrap');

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
    state.player.y = 0.78;
    state.player.vx = 0;
    state.player.vy = 0;
    state.player.facing = 1;
    state.player.walkPhase = 0;
    state.player.hurtTimer = 0;
    state.objects = [];
    state.barriers = [];
    state.particles = [];
    state.barrierClock = 2.2;
    state.barriersCleared = 0;
    state.sequenceStep = 0;
    state.warningTimer = 0;
    state.warningText = '';
    if (canvasWrap) canvasWrap.classList.remove('warning');
    state.elapsed = 0;
    state.timeLeft = 300;
    state.spawnClock = 0;
    if (hudTimer) hudTimer.textContent = '05:00';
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
    const pct = Math.max(0, Math.min(100, state.tension));
    const inSweetSpot = pct >= 40 && pct <= 65;
    const voltage = (pct / 100) * 5;
    const resistance = (pct / 100) * 10;

    tensionValue.textContent = `${Math.round(pct)}%`;
    tensionFill.style.width = `${pct}%`;
    tensionFill.style.background = inSweetSpot ? colors.lime : colors.coral;
    livesElements.forEach((heart, index) => heart.classList.toggle('lost', index >= state.lives));

    if (potWiper && potFill && potVoltage && potResistance && potTrack) {
      potWiper.style.left = `${pct}%`;
      potFill.style.width = `${pct}%`;
      potFill.classList.toggle('out', !inSweetSpot);
      potVoltage.textContent = `${voltage.toFixed(2)} V`;
      potVoltage.classList.toggle('out', !inSweetSpot);
      potResistance.textContent = `${resistance.toFixed(1)} kΩ`;
      potTrack.setAttribute('aria-valuenow', voltage.toFixed(2));
    }

    // Dual-motor voltage divider (V_in = 5.00 V split between Motor A and Motor B)
    const vIn = 5.0;
    const vMotorA = voltage;
    const vMotorB = Math.max(0, vIn - vMotorA);
    if (motorAVoltage && motorBVoltage && motorAFill && motorBFill) {
      motorAVoltage.textContent = `${vMotorA.toFixed(2)} V`;
      motorBVoltage.textContent = `${vMotorB.toFixed(2)} V`;
      motorAFill.style.width = `${pct}%`;
      motorBFill.style.width = `${100 - pct}%`;
    }
  }

  // Interactive horizontal potentiometer wiper dragging (mouse & touch)
  if (potTrack) {
    let draggingPot = false;
    const setPotFromClientX = (clientX) => {
      const rect = potTrack.getBoundingClientRect();
      if (!rect.width) return;
      const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
      state.tension = ratio * 100;
      updateHud();
    };

    potTrack.addEventListener('pointerdown', (event) => {
      draggingPot = true;
      potTrack.setPointerCapture(event.pointerId);
      setPotFromClientX(event.clientX);
    });
    potTrack.addEventListener('pointermove', (event) => {
      if (!draggingPot) return;
      setPotFromClientX(event.clientX);
    });
    const endPotDrag = () => { draggingPot = false; };
    potTrack.addEventListener('pointerup', endPotDrag);
    potTrack.addEventListener('pointercancel', endPotDrag);
    potTrack.addEventListener('lostpointercapture', endPotDrag);

    potTrack.addEventListener('keydown', (event) => {
      if (event.key === 'ArrowLeft') {
        event.preventDefault();
        state.tension = Math.max(0, state.tension - 2);
        updateHud();
      } else if (event.key === 'ArrowRight') {
        event.preventDefault();
        state.tension = Math.min(100, state.tension + 2);
        updateHud();
      }
    });
  }

  function winGame() {
    state.running = false;
    setStatus('VICTORY · WEAVING COMPLETE');
    playTone(523.25, 0.14, 'triangle', 0.09);
    setTimeout(() => playTone(659.25, 0.14, 'triangle', 0.09), 120);
    setTimeout(() => playTone(783.99, 0.24, 'triangle', 0.1), 240);
    if (state.score > state.best) {
      state.best = state.score;
      localStorage.setItem('loom-potentiometer-best', String(state.best));
      bestElement.textContent = formatScore(state.best);
    }
    document.getElementById('overlay-symbol').textContent = '★';
    document.getElementById('overlay-kicker').textContent = 'VICTORY!';
    document.getElementById('overlay-title').innerHTML = `Masterpiece woven!<br>Score: ${formatScore(state.score)}`;
    document.getElementById('overlay-copy').innerHTML = `Completed all ${LEVELS[currentLevelKey].winBarriers} barriers with ${formatTime(state.timeLeft)} left.`;
    playButton.innerHTML = 'Play again <span aria-hidden="true">→</span>';
    overlay.classList.remove('hidden');
  }

  function endGame(reason = 'Out of thread lives.') {
    state.running = false;
    setStatus('GAME OVER');
    if (state.score > state.best) {
      state.best = state.score;
      localStorage.setItem('loom-potentiometer-best', String(state.best));
      bestElement.textContent = formatScore(state.best);
    }
    document.getElementById('overlay-symbol').textContent = '✳';
    document.getElementById('overlay-kicker').textContent = 'GAME OVER';
    document.getElementById('overlay-title').innerHTML = `You scored ${formatScore(state.score)}.<br>Try again?`;
    document.getElementById('overlay-copy').innerHTML = `${reason}<br>Cleared ${state.barriersCleared} / ${LEVELS[currentLevelKey].winBarriers} barriers.`;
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
    const roll = Math.random();
    let type = 'bobbin';
    if (roll < level.snagChance * (1 - level.tangleShare)) type = 'snag';
    else if (roll < level.snagChance) type = 'tangle';
    state.objects.push({
      x: 0.08 + Math.random() * 0.84,
      y: -0.05,
      radius: type === 'tangle' ? 15 : (type === 'snag' ? 11 : 9),
      type,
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
    if (state.player.hurtTimer > 0) return;
    state.lives -= 1;
    state.player.hurtTimer = 1.0;
    playTone(170, 0.16, 'sawtooth', 0.08);
    addBurst(state.player.x * state.width, state.player.y * state.height, colors.coral);
    updateHud();
    if (state.lives <= 0) endGame();
  }

  function formatTime(seconds) {
    const s = Math.max(0, Math.ceil(seconds));
    const mins = Math.floor(s / 60);
    const secs = s % 60;
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }

  function update(delta) {
    state.elapsed += delta;
    state.timeLeft = Math.max(0, state.timeLeft - delta);
    if (hudTimer) hudTimer.textContent = formatTime(state.timeLeft);
    if (state.timeLeft <= 0) {
      endGame('Time expired!');
      return;
    }
    const p = state.player;
    if (p.hurtTimer > 0) p.hurtTimer = Math.max(0, p.hurtTimer - delta);

    // Smooth 2D movement with Arrow keys or WASD
    let inputX = 0;
    let inputY = 0;
    if (keys.has('ArrowLeft') || keys.has('a')) inputX -= 1;
    if (keys.has('ArrowRight') || keys.has('d')) inputX += 1;
    if (keys.has('ArrowUp') || keys.has('w')) inputY -= 1;
    if (keys.has('ArrowDown') || keys.has('s')) inputY += 1;

    if (inputX !== 0 && inputY !== 0) {
      const inv = 1 / Math.SQRT2;
      inputX *= inv;
      inputY *= inv;
    }

    const accel = 4.2;
    const friction = 9.5;
    const maxSpeed = 0.62;
    if (inputX !== 0 || inputY !== 0) {
      p.vx += inputX * accel * delta;
      p.vy += inputY * accel * delta;
      const mag = Math.hypot(p.vx, p.vy);
      if (mag > maxSpeed) {
        p.vx = (p.vx / mag) * maxSpeed;
        p.vy = (p.vy / mag) * maxSpeed;
      }
      if (inputX !== 0) p.facing = inputX > 0 ? 1 : -1;
      p.walkPhase += delta * 12;
    } else {
      const damp = Math.exp(-friction * delta);
      p.vx *= damp;
      p.vy *= damp;
      if (Math.hypot(p.vx, p.vy) < 0.005) { p.vx = 0; p.vy = 0; }
    }

    p.x += p.vx * delta;
    p.y += p.vy * delta;

    // Proper screen boundaries accounting for character size
    const padX = state.width ? Math.min(0.12, (p.radius + 8) / state.width) : 0.06;
    const padYTop = state.height ? Math.min(0.18, (p.radius + 18) / state.height) : 0.12;
    const padYBot = state.height ? Math.min(0.15, (p.radius + 10) / state.height) : 0.09;
    if (p.x < padX) { p.x = padX; p.vx = 0; }
    if (p.x > 1 - padX) { p.x = 1 - padX; p.vx = 0; }
    if (p.y < padYTop) { p.y = padYTop; p.vy = 0; }
    if (p.y > 1 - padYBot) { p.y = 1 - padYBot; p.vy = 0; }

    // Tension gently drifts based on vertical position (sweet spot near middle) or Q/E
    if (keys.has('e')) state.tension += 48 * delta;
    if (keys.has('q')) state.tension -= 48 * delta;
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
      // Slightly forgiving hitbox for hazards so collisions feel fair and smooth
      const hitboxScale = object.type === 'bobbin' ? 1.15 : 0.85;
      const hit = Math.hypot(dx, dy) < (state.player.radius * hitboxScale + object.radius);

      if (hit) {
        if (object.type === 'snag') {
          loseLife();
        } else if (object.type === 'tangle') {
          state.score = Math.max(0, state.score - 50);
          scoreElement.textContent = formatScore(state.score);
          state.warningTimer = 1.0;
          state.warningText = '⚠ TANGLED WARP THREAD! −50 PTS';
          if (canvasWrap) {
            canvasWrap.classList.remove('warning');
            void canvasWrap.offsetWidth;
            canvasWrap.classList.add('warning');
          }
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

    // Red barriers (Phase 1 challenge): require correct voltage (2.00V - 3.25V) to pass safely
    if (state.warningTimer > 0) {
      state.warningTimer = Math.max(0, state.warningTimer - delta);
      if (state.warningTimer === 0 && canvasWrap) canvasWrap.classList.remove('warning');
    }

    const BARRIER_SEQUENCE = [
      { type: 'red',   label: 'PHASE 1 · RED BARRIER',   minV: 2.0, maxV: 3.25, speed: 0.14 },
      { type: 'amber', label: 'PHASE 2 · AMBER BARRIER', minV: 3.5, maxV: 4.5,  speed: 0.15 },
      { type: 'cyan',  label: 'PHASE 3 · CYAN BARRIER',  minV: 0.5, maxV: 1.5,  speed: 0.15 }
    ];

    state.barrierClock -= delta;
    if (state.barrierClock <= 0) {
      state.barrierClock = Math.max(4.4, level.barrierInterval - state.elapsed * 0.025);
      const config = BARRIER_SEQUENCE[state.sequenceStep % BARRIER_SEQUENCE.length];
      const trim = level.voltageTrim || 0;
      const minV = Number((config.minV + trim).toFixed(2));
      const maxV = Number((config.maxV - trim).toFixed(2));
      setStatus(`NEXT: ${config.label} (${minV.toFixed(2)}–${maxV.toFixed(2)} V)`);
      state.barriers.push({
        type: config.type,
        label: config.label,
        minV,
        maxV,
        y: -0.06,
        height: 18,
        speed: (config.speed + Math.min(state.elapsed * 0.001, 0.05)) * level.barrierSpeedScale,
        openProgress: 0,
        triggered: false
      });
    }

    const currentVoltage = (state.tension / 100) * 5.0;
    for (let i = state.barriers.length - 1; i >= 0; i--) {
      const b = state.barriers[i];
      b.y += b.speed * delta;
      const safe = currentVoltage >= b.minV && currentVoltage <= b.maxV;
      // Smoothly animate gate opening when voltage matches
      const targetOpen = safe ? 1 : 0;
      b.openProgress += (targetOpen - b.openProgress) * Math.min(1, delta * 8);

      const by = b.y * state.height;
      const hitY = Math.abs(playerY - by) < (p.radius + b.height * 0.5);
      if (hitY && !b.triggered) {
        b.triggered = true;
        if (safe) {
          state.barriersCleared += 1;
          state.score += b.type === 'cyan' ? 200 : (b.type === 'amber' ? 150 : 100);
          scoreElement.textContent = formatScore(state.score);
          playTone(b.type === 'cyan' ? 880 : (b.type === 'amber' ? 783.99 : 698.46), 0.12, 'triangle', 0.07);
          addBurst(playerX, by, b.type === 'cyan' ? '#4de1ff' : colors.lime);
          if (state.barriersCleared >= level.winBarriers) {
            winGame();
            return;
          }
          state.sequenceStep = (state.sequenceStep + 1) % BARRIER_SEQUENCE.length;
          const next = BARRIER_SEQUENCE[state.sequenceStep];
          setStatus(`✓ ${state.barriersCleared}/${level.winBarriers} · NEXT: ${next.label} (${next.minV.toFixed(2)}–${next.maxV.toFixed(2)} V)`);
        } else {
          state.warningTimer = 1.25;
          state.warningText = `⚠ WRONG VOLTAGE! TUNE TO ${b.minV.toFixed(2)}–${b.maxV.toFixed(2)} V`;
          if (canvasWrap) {
            canvasWrap.classList.remove('warning');
            void canvasWrap.offsetWidth;
            canvasWrap.classList.add('warning');
          }
          loseLife();
          if (!state.running) return;
        }
      }
      if (b.y > 1.12) state.barriers.splice(i, 1);
    }

    updateHud();
  }

  function drawBackground() {
    const { width, height } = state;
    const level = LEVELS[currentLevelKey];
    ctx.fillStyle = level.bg;
    ctx.fillRect(0, 0, width, height);

    const glow = ctx.createRadialGradient(width * 0.52, height * 0.4, 10, width * 0.52, height * 0.4, width * 0.68);
    glow.addColorStop(0, level.glow);
    glow.addColorStop(1, 'rgba(19, 27, 33, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, width, height);

    ctx.save();
    ctx.strokeStyle = level.thread;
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
    const p = state.player;
    const x = p.x * state.width;
    const y = p.y * state.height;
    const unstable = state.tension < 40 || state.tension > 65;
    const isMoving = Math.hypot(p.vx, p.vy) > 0.02;
    const bob = isMoving ? Math.sin(p.walkPhase) * 2.5 : Math.sin(state.elapsed * 2.5) * 1;
    const step = isMoving ? Math.sin(p.walkPhase) * 4 : 0;

    if (p.hurtTimer > 0 && Math.floor(p.hurtTimer * 16) % 2 === 0) return;

    ctx.save();
    ctx.translate(x, y + bob);

    // Soft ground shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.34)';
    ctx.beginPath();
    ctx.ellipse(0, 17 - bob, 14, 5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Flip horizontally based on facing direction
    ctx.scale(p.facing, 1);

    // Boots / feet
    ctx.fillStyle = '#5a3a22';
    ctx.beginPath();
    ctx.ellipse(-5 + step, 14, 4, 2.8, 0, 0, Math.PI * 2);
    ctx.ellipse(5 - step, 14, 4, 2.8, 0, 0, Math.PI * 2);
    ctx.fill();

    // Cozy tunic body
    ctx.fillStyle = '#3b6b6c';
    ctx.strokeStyle = unstable ? colors.coral : '#f4d89b';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.roundRect(-10, -4, 20, 17, 6);
    ctx.fill();
    ctx.stroke();

    // Cream woven apron
    ctx.fillStyle = '#f4ead6';
    ctx.fillRect(-5, -1, 10, 13);

    // Scarf
    ctx.fillStyle = '#d96b4e';
    ctx.beginPath();
    ctx.roundRect(-9, -6, 18, 5, 2.5);
    ctx.fill();
    ctx.fillRect(-8, -3, 4, 7);

    // Head
    ctx.fillStyle = '#f0c7a0';
    ctx.beginPath();
    ctx.arc(0, -13, 9, 0, Math.PI * 2);
    ctx.fill();

    // Hair & cozy bun
    ctx.fillStyle = '#523421';
    ctx.beginPath();
    ctx.arc(0, -15, 9.2, Math.PI, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(-8, -19, 4.5, 0, Math.PI * 2);
    ctx.fill();

    // Friendly eye
    ctx.fillStyle = '#241811';
    ctx.beginPath();
    ctx.arc(3.5, -12.5, 1.4, 0, Math.PI * 2);
    ctx.fill();

    // Wooden weaving shuttle held in front hand
    ctx.save();
    ctx.translate(12, 3);
    ctx.rotate(-0.25 + (isMoving ? Math.sin(p.walkPhase) * 0.12 : 0));
    ctx.shadowColor = unstable ? colors.coral : colors.lime;
    ctx.shadowBlur = 10;
    ctx.fillStyle = '#c88d4b';
    ctx.strokeStyle = unstable ? colors.coral : colors.lime;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.ellipse(0, 0, 8, 3.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();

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
    } else if (object.type === 'tangle') {
      // Dangerous tangled warp thread knot
      ctx.rotate(Math.sin(object.phase * 0.8) * 0.2);
      ctx.strokeStyle = '#ff4d6d';
      ctx.lineWidth = 2.2;
      ctx.shadowColor = '#ff4d6d';
      ctx.shadowBlur = 12;
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2 + object.phase * 0.25;
        const r = i % 2 === 0 ? 15 : 8;
        const px = Math.cos(a) * r;
        const py = Math.sin(a) * r;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.stroke();
      ctx.strokeStyle = '#c850ff';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(-12, -5);
      ctx.bezierCurveTo(-4, 14, 6, -14, 13, 6);
      ctx.moveTo(-8, 10);
      ctx.bezierCurveTo(6, 4, -6, -8, 10, -9);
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

  function drawBarriers() {
    const currentVoltage = (state.tension / 100) * 5.0;
    state.barriers.forEach((b) => {
      const y = b.y * state.height;
      const safe = currentVoltage >= b.minV && currentVoltage <= b.maxV;
      const isAmber = b.type === 'amber';
      const isCyan = b.type === 'cyan';
      ctx.save();
      if (safe) {
        ctx.fillStyle = isCyan ? 'rgba(77, 225, 255, 0.16)' : 'rgba(211, 239, 117, 0.18)';
        ctx.strokeStyle = isCyan ? 'rgba(77, 225, 255, 0.9)' : 'rgba(211, 239, 117, 0.9)';
        ctx.setLineDash([8, 6]);
      } else if (isCyan) {
        ctx.fillStyle = 'rgba(0, 198, 255, 0.28)';
        ctx.strokeStyle = '#4de1ff';
        ctx.shadowColor = '#4de1ff';
        ctx.shadowBlur = 14;
      } else if (isAmber) {
        ctx.fillStyle = 'rgba(245, 166, 35, 0.30)';
        ctx.strokeStyle = '#f5a623';
        ctx.shadowColor = '#f5a623';
        ctx.shadowBlur = 14;
      } else {
        ctx.fillStyle = 'rgba(255, 59, 71, 0.30)';
        ctx.strokeStyle = '#ff3b47';
        ctx.shadowColor = '#ff3b47';
        ctx.shadowBlur = 14;
      }
      ctx.lineWidth = 2;

      // Smooth split-gate opening animation
      const gap = (b.openProgress || 0) * state.width * 0.42;
      const panelW = Math.max(0, state.width * 0.5 - gap);
      if (panelW > 2) {
        ctx.fillRect(0, y - b.height * 0.5, panelW, b.height);
        ctx.strokeRect(0, y - b.height * 0.5, panelW, b.height);
        ctx.fillRect(state.width - panelW, y - b.height * 0.5, panelW, b.height);
        ctx.strokeRect(state.width - panelW, y - b.height * 0.5, panelW, b.height);
      }

      ctx.setLineDash([]);
      ctx.shadowBlur = 0;

      ctx.font = '600 10px "DM Mono", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = safe ? (isCyan ? '#bdf4ff' : '#e6f7a8') : (isCyan ? '#cbf6ff' : (isAmber ? '#ffe8b8' : '#ffd5d8'));
      ctx.fillText(
        safe
          ? `${b.label} · GATE OPEN — PASS!`
          : `${b.label} — TUNE TO ${b.minV.toFixed(2)}–${b.maxV.toFixed(2)} V`,
        state.width * 0.5,
        y
      );
      ctx.restore();
    });
  }

  function drawWarningOverlay() {
    if (state.warningTimer <= 0) return;
    const alpha = Math.min(1, state.warningTimer / 0.5);
    ctx.save();
    ctx.fillStyle = `rgba(255, 45, 58, ${0.22 * alpha})`;
    ctx.fillRect(0, 0, state.width, state.height);

    ctx.fillStyle = `rgba(28, 8, 10, ${0.88 * alpha})`;
    ctx.strokeStyle = `rgba(255, 70, 82, ${alpha})`;
    ctx.lineWidth = 1.5;
    const bw = Math.min(340, state.width - 28);
    const bh = 34;
    const bx = (state.width - bw) * 0.5;
    const by = 18;
    ctx.beginPath();
    ctx.roundRect(bx, by, bw, bh, 8);
    ctx.fill();
    ctx.stroke();

    ctx.font = '600 11px "DM Mono", monospace';
    ctx.fillStyle = `rgba(255, 224, 226, ${alpha})`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(state.warningText, state.width * 0.5, by + bh * 0.5);
    ctx.restore();
  }

  function draw() {
    if (!state.width || !state.height) return;
    drawBackground();
    drawThread();
    drawBarriers();
    state.objects.forEach(drawObject);
    state.particles.forEach((particle) => {
      ctx.globalAlpha = Math.max(0, particle.life / 0.42);
      ctx.fillStyle = particle.color;
      ctx.fillRect(particle.x - 2, particle.y - 2, 4, 4);
    });
    ctx.globalAlpha = 1;
    drawPlayer();
    drawWarningOverlay();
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
    if (key === 'r' && !event.repeat && startMenu.classList.contains('hidden')) {
      keys.clear();
      startGame();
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
      if (key === 'r' && !event.repeat && startMenu.classList.contains('hidden')) {
      keys.clear();
      startGame();
      return;
    }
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
