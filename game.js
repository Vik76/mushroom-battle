(() => {
  const canvas = document.getElementById('game-canvas');
  const ctx = canvas.getContext('2d');

  // UI elements
  const sporeCountEl = document.getElementById('spore-count');
  const sporeMaxEl = document.getElementById('spore-max');
  const levelLabelEl = document.getElementById('level-label');
  const playerHpFill = document.getElementById('player-hp-fill');
  const enemyHpFill = document.getElementById('enemy-hp-fill');
  const playerHpText = document.getElementById('player-hp-text');
  const enemyHpText = document.getElementById('enemy-hp-text');
  const unitBarEl = document.getElementById('unit-bar');
  const upgradeBtn = document.getElementById('btn-upgrade');
  const upgradeMeta = document.getElementById('upgrade-meta');
  const rainBtn = document.getElementById('btn-rain');
  const rainMeta = document.getElementById('rain-meta');
  const rainCdEl = document.getElementById('rain-cd');

  const overlayStart = document.getElementById('overlay-start');
  const overlayPause = document.getElementById('overlay-pause');
  const overlayEnd = document.getElementById('overlay-end');
  const endTitle = document.getElementById('end-title');
  const endDesc = document.getElementById('end-desc');
  const endStats = document.getElementById('end-stats');
  const btnNextLevel = document.getElementById('btn-next-level');
  const btnSound = document.getElementById('btn-sound');
  const btnPause = document.getElementById('btn-pause');
  const btnFullscreen = document.getElementById('btn-fullscreen');

  // Web Audio sound synthesizer
  let soundEnabled = true;
  let audioCtx = null;
  function ensureAudio() {
    if (!audioCtx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) audioCtx = new AC();
    }
  }
  function playTone(freq, endFreq, dur, type = 'sine', vol = 0.08) {
    if (!soundEnabled || !audioCtx) return;
    const now = audioCtx.currentTime;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + dur);
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start(now);
    osc.stop(now + dur);
  }

  // Unit definitions matching the 6 extracted sprites
  const UNITS = [
    {
      id: 'chanterelle',
      name: 'Лисичка',
      img: 'assets/chanterelle.png',
      cost: 25,
      cd: 1.4,
      hp: 85,
      dmg: 14,
      atkRate: 0.72,
      speed: 78,
      range: 40,
      size: 62,
      role: 'fast',
      color: '#ffbe33',
    },
    {
      id: 'porcini',
      name: 'Белый гриб',
      img: 'assets/porcini.png',
      cost: 40,
      cd: 2.2,
      hp: 210,
      dmg: 18,
      atkRate: 1.05,
      speed: 44,
      range: 44,
      size: 74,
      role: 'tank',
      color: '#c98249',
    },
    {
      id: 'warrior',
      name: 'Гриб-воин',
      img: 'assets/warrior.png',
      cost: 55,
      cd: 2.6,
      hp: 150,
      dmg: 32,
      atkRate: 0.92,
      speed: 58,
      range: 74,
      size: 76,
      role: 'spear',
      color: '#8bc95b',
    },
    {
      id: 'fly_agaric',
      name: 'Мухомор',
      img: 'assets/fly_agaric.png',
      cost: 70,
      cd: 3.4,
      hp: 195,
      dmg: 30,
      atkRate: 1.15,
      speed: 52,
      range: 52,
      size: 78,
      splash: 75,
      role: 'aoe',
      color: '#e8473f',
    },
    {
      id: 'trio',
      name: 'Тройка',
      img: 'assets/trio.png',
      cost: 85,
      cd: 4.0,
      hp: 270,
      dmg: 38,
      atkRate: 0.85,
      speed: 50,
      range: 56,
      size: 82,
      role: 'swarm',
      color: '#d49a5f',
    },
    {
      id: 'purple',
      name: 'Фиолетовый',
      img: 'assets/purple.png',
      cost: 95,
      cd: 4.4,
      hp: 120,
      dmg: 34,
      atkRate: 1.25,
      speed: 46,
      range: 245,
      size: 74,
      ranged: true,
      role: 'mage',
      color: '#b86bff',
    },
  ];

  // Level settings
  const LEVELS = {
    1: { name: '1. Поляна', enemyBaseHp: 480, spawnInterval: 3.4, enemyScale: 0.92, pool: ['chanterelle', 'porcini', 'warrior'] },
    2: { name: '2. Чаща', enemyBaseHp: 680, spawnInterval: 2.7, enemyScale: 1.04, pool: ['chanterelle', 'porcini', 'warrior', 'fly_agaric', 'purple'] },
    3: { name: '3. Глухомань', enemyBaseHp: 900, spawnInterval: 2.2, enemyScale: 1.16, pool: ['chanterelle', 'porcini', 'warrior', 'fly_agaric', 'trio', 'purple'] },
  };

  // Preload hero sprites & frame animations from assets/frames/manifest.json
  const sprites = {};
  const animFrames = {};
  UNITS.forEach((u) => {
    const img = new Image();
    img.src = u.img;
    sprites[u.id] = img;
    animFrames[u.id] = { idle: [], walk: [], attack: [], hit: [], death: [] };
  });

  const ANIM_MANIFEST = {"fly_agaric": {"idle": ["assets/frames/fly_agaric_walk_0.png"], "walk": ["assets/frames/fly_agaric_walk_0.png", "assets/frames/fly_agaric_walk_1.png", "assets/frames/fly_agaric_walk_2.png", "assets/frames/fly_agaric_walk_3.png"], "attack": ["assets/frames/fly_agaric_attack_0.png", "assets/frames/fly_agaric_attack_1.png", "assets/frames/fly_agaric_attack_2.png", "assets/frames/fly_agaric_attack_3.png"], "hit": [], "death": []}, "porcini": {"idle": ["assets/frames/porcini_walk_0.png"], "walk": ["assets/frames/porcini_walk_0.png", "assets/frames/porcini_walk_1.png", "assets/frames/porcini_walk_2.png", "assets/frames/porcini_walk_3.png"], "attack": ["assets/frames/porcini_attack_0.png", "assets/frames/porcini_attack_1.png", "assets/frames/porcini_attack_2.png", "assets/frames/porcini_attack_3.png"], "hit": [], "death": []}, "purple": {"idle": ["assets/frames/purple_walk_0.png"], "walk": ["assets/frames/purple_walk_0.png", "assets/frames/purple_walk_1.png", "assets/frames/purple_walk_2.png", "assets/frames/purple_walk_3.png"], "attack": ["assets/frames/purple_attack_0.png", "assets/frames/purple_attack_1.png", "assets/frames/purple_attack_2.png", "assets/frames/purple_attack_3.png"], "hit": [], "death": []}, "chanterelle": {"idle": ["assets/frames/chanterelle_walk_0.png"], "walk": ["assets/frames/chanterelle_walk_0.png", "assets/frames/chanterelle_walk_1.png", "assets/frames/chanterelle_walk_2.png", "assets/frames/chanterelle_walk_3.png"], "attack": ["assets/frames/chanterelle_attack_0.png", "assets/frames/chanterelle_attack_1.png", "assets/frames/chanterelle_attack_2.png", "assets/frames/chanterelle_attack_3.png"], "hit": [], "death": []}, "trio": {"idle": ["assets/frames/trio_walk_0.png"], "walk": ["assets/frames/trio_walk_0.png", "assets/frames/trio_walk_1.png", "assets/frames/trio_walk_2.png", "assets/frames/trio_walk_3.png"], "attack": ["assets/frames/trio_attack_0.png", "assets/frames/trio_attack_1.png", "assets/frames/trio_attack_2.png", "assets/frames/trio_attack_3.png"], "hit": [], "death": []}, "warrior": {"idle": ["assets/frames/warrior_walk_0.png"], "walk": ["assets/frames/warrior_walk_0.png", "assets/frames/warrior_walk_1.png", "assets/frames/warrior_walk_2.png", "assets/frames/warrior_walk_3.png"], "attack": ["assets/frames/warrior_attack_0.png", "assets/frames/warrior_attack_1.png", "assets/frames/warrior_attack_2.png", "assets/frames/warrior_attack_3.png"], "hit": [], "death": []}};
  Object.entries(ANIM_MANIFEST).forEach(([id, anims]) => {
    if (!animFrames[id]) return;
    Object.entries(anims).forEach(([animName, paths]) => {
      animFrames[id][animName] = paths.map((p) => {
        const im = new Image();
        im.src = p;
        return im;
      });
    });
  });

  // World dimensions (logical coordinates)
  const WORLD_W = 1200;
  const WORLD_H = 560;
  const GROUND_Y = 445;
  const PLAYER_BASE_X = 95;
  const ENEMY_BASE_X = WORLD_W - 95;

  // Game state
  let mode = 'menu'; // menu | playing | paused | end
  let selectedLevel = 1;
  let spores = 60;
  let maxSpores = 180;
  let sporeRate = 12;
  let myceliumLvl = 1;
  let playerHp = 500;
  let playerMaxHp = 500;
  let enemyHp = 480;
  let enemyMaxHp = 480;
  let units = [];
  let projectiles = [];
  let particles = [];
  let floats = [];
  let unitCooldowns = {};
  let rainCooldown = 0;
  const RAIN_CD_MAX = 18;
  let rainActiveTimer = 0;
  let enemySpawnTimer = 1.6;
  let timeElapsed = 0;
  let kills = 0;
  let spawnedCount = 0;
  let shake = 0;
  let ambientSpores = [];

  for (let i = 0; i < 36; i++) {
    ambientSpores.push({
      x: Math.random() * WORLD_W,
      y: Math.random() * (GROUND_Y - 20),
      r: 1.5 + Math.random() * 2.5,
      vx: -10 + Math.random() * 20,
      vy: -6 + Math.random() * 12,
      a: 0.25 + Math.random() * 0.45,
    });
  }

  // Build bottom unit buttons
  const cardRefs = {};
  UNITS.forEach((u, idx) => {
    const btn = document.createElement('button');
    btn.className = 'unit-card';
    btn.innerHTML = `
      <span class="unit-hotkey">${idx + 1}</span>
      <img src="${u.img}" alt="${u.name}" />
      <span class="unit-name">${u.name}</span>
      <span class="unit-cost">✨ ${u.cost}</span>
      <div class="cd-overlay"></div>
    `;
    btn.addEventListener('click', () => {
      ensureAudio();
      summonUnit(u.id);
    });
    unitBarEl.appendChild(btn);
    cardRefs[u.id] = { btn, cd: btn.querySelector('.cd-overlay') };
  });

  // Resize canvas
  function resize() {
    const rect = canvas.parentElement.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.max(1, Math.floor(rect.width * dpr));
    canvas.height = Math.max(1, Math.floor(rect.height * dpr));
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  window.addEventListener('resize', resize);
  resize();

  // Start / reset
  function startGame(level) {
    selectedLevel = level || selectedLevel;
    const cfg = LEVELS[selectedLevel];
    mode = 'playing';
    spores = 65;
    myceliumLvl = 1;
    maxSpores = 180;
    sporeRate = 12;
    playerMaxHp = 520;
    playerHp = playerMaxHp;
    enemyMaxHp = cfg.enemyBaseHp;
    enemyHp = enemyMaxHp;
    units = [];
    projectiles = [];
    particles = [];
    floats = [];
    unitCooldowns = {};
    UNITS.forEach((u) => { unitCooldowns[u.id] = 0; });
    rainCooldown = 0;
    rainActiveTimer = 0;
    enemySpawnTimer = 1.4;
    timeElapsed = 0;
    kills = 0;
    spawnedCount = 0;
    shake = 0;

    levelLabelEl.textContent = cfg.name;
    overlayStart.classList.remove('active');
    overlayPause.classList.remove('active');
    overlayEnd.classList.remove('active');
    updateHud();
    playTone(320, 560, 0.22, 'triangle', 0.1);
  }

  function summonUnit(id, team = 'player') {
    if (mode !== 'playing') return;
    const def = UNITS.find((u) => u.id === id);
    if (!def) return;

    if (team === 'player') {
      if (spores < def.cost || unitCooldowns[id] > 0) return;
      spores -= def.cost;
      unitCooldowns[id] = def.cd;
      spawnedCount++;
      playTone(260, 420, 0.12, 'triangle', 0.07);
    }

    const scale = team === 'enemy' ? LEVELS[selectedLevel].enemyScale : 1;
    const maxHp = Math.round(def.hp * scale);
    const laneJitter = (Math.random() - 0.5) * 26;
    const x = team === 'player' ? PLAYER_BASE_X + 42 : ENEMY_BASE_X - 42;

    units.push({
      id: def.id,
      team,
      def,
      x,
      y: GROUND_Y + laneJitter,
      hp: maxHp,
      maxHp,
      dmg: Math.round(def.dmg * scale),
      atkTimer: 0.25,
      walkPhase: Math.random() * Math.PI * 2,
      hitFlash: 0,
      atkAnim: 0,
      dead: false,
      deathTimer: 0,
    });

    spawnBurst(x, GROUND_Y + laneJitter - 20, team === 'player' ? '#9be868' : '#d66bff', 6);
  }

  function upgradeMycelium() {
    if (mode !== 'playing') return;
    const cost = 75 + (myceliumLvl - 1) * 55;
    if (myceliumLvl >= 5 || spores < cost) return;
    spores -= cost;
    myceliumLvl++;
    sporeRate += 5.5;
    maxSpores += 60;
    playTone(380, 760, 0.25, 'sine', 0.1);
    spawnBurst(PLAYER_BASE_X + 10, GROUND_Y - 70, '#ffe285', 16);
    floats.push({ x: PLAYER_BASE_X + 15, y: GROUND_Y - 115, text: `Грибница ур. ${myceliumLvl}!`, color: '#ffe285', life: 1.1 });
  }

  function triggerRain() {
    if (mode !== 'playing' || rainCooldown > 0) return;
    rainCooldown = RAIN_CD_MAX;
    rainActiveTimer = 2.6;
    shake = 7;
    playTone(220, 90, 0.35, 'sawtooth', 0.08);
    // Immediate damage + periodic ticks handled in update
    units.forEach((u) => {
      if (u.team === 'enemy' && !u.dead) {
        dealDamage(u, 55, '#d58cff');
      }
    });
    for (let i = 0; i < 40; i++) {
      particles.push({
        x: 240 + Math.random() * (WORLD_W - 340),
        y: 30 + Math.random() * 140,
        vx: -25 + Math.random() * 50,
        vy: 160 + Math.random() * 180,
        r: 4 + Math.random() * 5,
        color: i % 2 === 0 ? '#c77dff' : '#ffe285',
        life: 0.7 + Math.random() * 0.5,
      });
    }
  }

  function spawnBurst(x, y, color, count = 8) {
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 40 + Math.random() * 110;
      particles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 40,
        r: 2.5 + Math.random() * 3.5,
        color,
        life: 0.35 + Math.random() * 0.35,
      });
    }
  }

  function dealDamage(target, amount, color = '#fff2a6') {
    target.hp -= amount;
    target.hitFlash = 0.16;
    floats.push({
      x: target.x + (Math.random() - 0.5) * 18,
      y: target.y - target.def.size + 6,
      text: `-${amount}`,
      color,
      life: 0.65,
    });
    if (target.hp <= 0 && !target.dead) {
      target.dead = true;
      target.deathTimer = 0.55;
      spawnBurst(target.x, target.y - 26, target.def.color, 12);
      if (target.team === 'enemy') {
        kills++;
        const reward = Math.round(target.def.cost * 0.38);
        spores = Math.min(maxSpores, spores + reward);
        floats.push({ x: target.x, y: target.y - target.def.size - 10, text: `+${reward} ✨`, color: '#ffe285', life: 0.9 });
      }
      playTone(180, 70, 0.14, 'square', 0.05);
    }
  }

  function update(dt) {
    if (mode !== 'playing') return;

    timeElapsed += dt;
    spores = Math.min(maxSpores, spores + sporeRate * dt);
    if (shake > 0) shake = Math.max(0, shake - dt * 22);

    // Cooldowns
    UNITS.forEach((u) => {
      if (unitCooldowns[u.id] > 0) unitCooldowns[u.id] = Math.max(0, unitCooldowns[u.id] - dt);
    });
    if (rainCooldown > 0) rainCooldown = Math.max(0, rainCooldown - dt);
    if (rainActiveTimer > 0) {
      rainActiveTimer -= dt;
      if (Math.random() < 0.7) {
        particles.push({
          x: 220 + Math.random() * (WORLD_W - 320),
          y: 20,
          vx: -15 + Math.random() * 30,
          vy: 230 + Math.random() * 140,
          r: 3.5 + Math.random() * 4,
          color: Math.random() < 0.6 ? '#c77dff' : '#ffe285',
          life: 0.9,
        });
      }
      units.forEach((u) => {
        if (u.team === 'enemy' && !u.dead) {
          u.hp -= 24 * dt;
          if (u.hp <= 0) {
            u.dead = true;
            u.deathTimer = 0.5;
            kills++;
            spores = Math.min(maxSpores, spores + Math.round(u.def.cost * 0.35));
            spawnBurst(u.x, u.y - 24, '#c77dff', 10);
          }
        }
      });
    }

    // Enemy AI spawner
    enemySpawnTimer -= dt;
    if (enemySpawnTimer <= 0) {
      const cfg = LEVELS[selectedLevel];
      const pick = cfg.pool[Math.floor(Math.random() * cfg.pool.length)];
      summonUnit(pick, 'enemy');
      enemySpawnTimer = cfg.spawnInterval * (0.72 + Math.random() * 0.56);
    }

    // Ambient spores
    ambientSpores.forEach((s) => {
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      if (s.x < 0) s.x = WORLD_W;
      if (s.x > WORLD_W) s.x = 0;
      if (s.y < 10) s.y = GROUND_Y - 30;
      if (s.y > GROUND_Y - 20) s.y = 20;
    });

    // Update units
    for (const u of units) {
      if (u.hitFlash > 0) u.hitFlash = Math.max(0, u.hitFlash - dt);
      if (u.atkAnim > 0) u.atkAnim = Math.max(0, u.atkAnim - dt);

      if (u.dead) {
        u.deathTimer -= dt;
        continue;
      }

      const dir = u.team === 'player' ? 1 : -1;
      // Find closest living target in front or within range
      let target = null;
      let minDist = Infinity;
      for (const other of units) {
        if (other.dead || other.team === u.team) continue;
        const dist = (other.x - u.x) * dir;
        if (dist >= -18 && dist < minDist) {
          minDist = dist;
          target = other;
        }
      }

      const enemyBaseX = u.team === 'player' ? ENEMY_BASE_X - 28 : PLAYER_BASE_X + 28;
      const distToBase = (enemyBaseX - u.x) * dir;
      const hittingBase = distToBase <= u.def.range && (!target || distToBase < minDist);

      if (hittingBase || (target && minDist <= u.def.range)) {
        // Attack state
        u.atkTimer -= dt;
        if (u.atkTimer <= 0) {
          u.atkTimer = u.def.atkRate;
          u.atkAnim = 0.22;
          if (u.def.ranged) {
            const tx = hittingBase ? enemyBaseX : target.x;
            const ty = hittingBase ? GROUND_Y - 60 : target.y - 32;
            projectiles.push({
              x: u.x + dir * 24,
              y: u.y - 42,
              tx,
              ty,
              speed: 440,
              team: u.team,
              dmg: u.dmg,
              color: u.team === 'player' ? '#b86bff' : '#ff5e99',
              hitBase: hittingBase,
              targetUnit: hittingBase ? null : target,
            });
            playTone(520, 260, 0.1, 'sine', 0.05);
          } else {
            if (hittingBase) {
              if (u.team === 'player') {
                enemyHp = Math.max(0, enemyHp - u.dmg);
                floats.push({ x: ENEMY_BASE_X - 20, y: GROUND_Y - 120, text: `-${u.dmg}`, color: '#ffb399', life: 0.65 });
              } else {
                playerHp = Math.max(0, playerHp - u.dmg);
                floats.push({ x: PLAYER_BASE_X + 20, y: GROUND_Y - 120, text: `-${u.dmg}`, color: '#ff8a80', life: 0.65 });
              }
              shake = Math.max(shake, 3);
              spawnBurst(enemyBaseX, GROUND_Y - 45, u.def.color, 5);
            } else if (u.def.splash) {
              for (const other of units) {
                if (!other.dead && other.team !== u.team && Math.abs(other.x - target.x) <= u.def.splash) {
                  dealDamage(other, u.dmg, '#ff9f8e');
                }
              }
              spawnBurst(target.x, target.y - 30, '#ff5f57', 10);
            } else {
              dealDamage(target, u.dmg);
            }
            playTone(150, 95, 0.08, 'triangle', 0.05);
          }
        }
      } else {
        // Walk state
        u.x += dir * u.def.speed * dt;
        u.walkPhase += dt * (u.def.speed * 0.16);
      }
    }

    units = units.filter((u) => !u.dead || u.deathTimer > 0);

    // Update projectiles
    for (const p of projectiles) {
      const dx = p.tx - p.x;
      const dy = p.ty - p.y;
      const dist = Math.hypot(dx, dy);
      const step = p.speed * dt;
      if (dist <= step + 10) {
        p.done = true;
        spawnBurst(p.tx, p.ty, p.color, 9);
        if (p.hitBase) {
          if (p.team === 'player') {
            enemyHp = Math.max(0, enemyHp - p.dmg);
          } else {
            playerHp = Math.max(0, playerHp - p.dmg);
          }
        } else if (p.targetUnit && !p.targetUnit.dead) {
          dealDamage(p.targetUnit, p.dmg, '#e3b3ff');
        }
      } else {
        p.x += (dx / dist) * step;
        p.y += (dy / dist) * step;
      }
    }
    projectiles = projectiles.filter((p) => !p.done);

    // Particles & floating texts
    for (const pt of particles) {
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vy += 120 * dt;
      pt.life -= dt;
    }
    particles = particles.filter((pt) => pt.life > 0);

    for (const f of floats) {
      f.y -= 36 * dt;
      f.life -= dt;
    }
    floats = floats.filter((f) => f.life > 0);

    // Check victory / defeat
    if (enemyHp <= 0 || playerHp <= 0) {
      finishGame(enemyHp <= 0);
    }

    updateHud();
  }

  function finishGame(win) {
    mode = 'end';
    overlayEnd.classList.add('active');
    endTitle.textContent = win ? 'Победа! 🏆' : 'Поражение';
    endDesc.textContent = win
      ? 'Ты разгромил вражью кору и защитил свой пень!'
      : 'Вражеские грибы оказались быстрее. Попробуй другую тактику!';
    endStats.innerHTML = `<span>⏱ ${Math.floor(timeElapsed)} с</span><span>🍄 Призвано: ${spawnedCount}</span><span>💥 Побеждено: ${kills}</span>`;
    btnNextLevel.style.display = win && selectedLevel < 3 ? 'inline-block' : 'none';
    playTone(win ? 440 : 180, win ? 880 : 90, 0.45, 'triangle', 0.12);
  }

  function updateHud() {
    sporeCountEl.textContent = Math.floor(spores);
    sporeMaxEl.textContent = `/${maxSpores}`;
    playerHpFill.style.width = `${(playerHp / playerMaxHp) * 100}%`;
    enemyHpFill.style.width = `${(enemyHp / enemyMaxHp) * 100}%`;
    playerHpText.textContent = Math.ceil(playerHp);
    enemyHpText.textContent = Math.ceil(enemyHp);

    UNITS.forEach((u) => {
      const ref = cardRefs[u.id];
      const cd = unitCooldowns[u.id] || 0;
      ref.btn.disabled = spores < u.cost || cd > 0 || mode !== 'playing';
      ref.cd.style.height = `${(cd / u.cd) * 100}%`;
    });

    const upCost = 75 + (myceliumLvl - 1) * 55;
    if (myceliumLvl >= 5) {
      upgradeMeta.textContent = 'Макс.';
      upgradeBtn.disabled = true;
    } else {
      upgradeMeta.textContent = `Ур. ${myceliumLvl} • ${upCost}`;
      upgradeBtn.disabled = spores < upCost || mode !== 'playing';
    }

    if (rainCooldown > 0) {
      rainMeta.textContent = `${Math.ceil(rainCooldown)} с`;
      rainCdEl.style.height = `${(rainCooldown / RAIN_CD_MAX) * 100}%`;
      rainBtn.disabled = true;
    } else {
      rainMeta.textContent = 'Готово';
      rainCdEl.style.height = '0%';
      rainBtn.disabled = mode !== 'playing';
    }
  }

  // Rendering
  function drawBackground() {
    // Sky gradient
    const sky = ctx.createLinearGradient(0, 0, 0, GROUND_Y);
    sky.addColorStop(0, '#2a4d34');
    sky.addColorStop(0.55, '#4b7a4c');
    sky.addColorStop(1, '#7ea862');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, WORLD_W, GROUND_Y);

    // Sunbeams
    ctx.save();
    ctx.fillStyle = 'rgba(255, 244, 184, 0.08)';
    for (let i = 0; i < 4; i++) {
      ctx.beginPath();
      const bx = 180 + i * 260;
      ctx.moveTo(bx, 0);
      ctx.lineTo(bx + 120, 0);
      ctx.lineTo(bx - 40, GROUND_Y);
      ctx.lineTo(bx - 160, GROUND_Y);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    // Distant hills
    ctx.fillStyle = '#385e38';
    ctx.beginPath();
    ctx.moveTo(0, GROUND_Y);
    ctx.quadraticCurveTo(220, 290, 480, 360);
    ctx.quadraticCurveTo(780, 270, 1020, 355);
    ctx.quadraticCurveTo(1140, 315, WORLD_W, 345);
    ctx.lineTo(WORLD_W, GROUND_Y);
    ctx.closePath();
    ctx.fill();

    // Background trees
    for (let i = 0; i < 11; i++) {
      const tx = 50 + i * 115;
      const th = 140 + (i % 3) * 38;
      ctx.fillStyle = i % 2 === 0 ? '#2b4728' : '#243d22';
      ctx.fillRect(tx - 12, GROUND_Y - th, 24, th);
      ctx.beginPath();
      ctx.arc(tx, GROUND_Y - th, 48 + (i % 2) * 14, 0, Math.PI * 2);
      ctx.fill();
    }

    // Ground
    const ground = ctx.createLinearGradient(0, GROUND_Y - 12, 0, WORLD_H);
    ground.addColorStop(0, '#5a8f3b');
    ground.addColorStop(0.24, '#3e6929');
    ground.addColorStop(0.55, '#4b3723');
    ground.addColorStop(1, '#2b1e12');
    ctx.fillStyle = ground;
    ctx.fillRect(0, GROUND_Y - 12, WORLD_W, WORLD_H - GROUND_Y + 12);

    // Path strip
    ctx.fillStyle = '#735739';
    ctx.beginPath();
    ctx.roundRect(40, GROUND_Y - 4, WORLD_W - 80, 28, 12);
    ctx.fill();

    // Ambient spores
    ambientSpores.forEach((s) => {
      ctx.fillStyle = `rgba(255, 244, 175, ${s.a})`;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();
    });
  }

  function drawBase(x, isPlayer) {
    ctx.save();
    ctx.translate(x, GROUND_Y + 6);

    // Shadow
    ctx.fillStyle = 'rgba(0,0,0,0.32)';
    ctx.beginPath();
    ctx.ellipse(0, 6, 62, 16, 0, 0, Math.PI * 2);
    ctx.fill();

    // Stump body
    ctx.fillStyle = isPlayer ? '#6e4726' : '#3d2a3d';
    ctx.beginPath();
    ctx.moveTo(-48, 0);
    ctx.lineTo(-34, -95);
    ctx.lineTo(34, -95);
    ctx.lineTo(48, 0);
    ctx.closePath();
    ctx.fill();

    // Cap roof
    ctx.fillStyle = isPlayer ? '#4d9b44' : '#7b3fa0';
    ctx.beginPath();
    ctx.ellipse(0, -96, 56, 26, 0, Math.PI, 0, false);
    ctx.quadraticCurveTo(0, -78, -56, -96);
    ctx.fill();

    // Spots on cap
    ctx.fillStyle = isPlayer ? 'rgba(255,240,170,0.75)' : 'rgba(255,130,220,0.7)';
    [[-22, -106, 7], [6, -112, 9], [28, -103, 6]].forEach(([sx, sy, sr]) => {
      ctx.beginPath();
      ctx.arc(sx, sy, sr, 0, Math.PI * 2);
      ctx.fill();
    });

    // Door
    ctx.fillStyle = '#1e140c';
    ctx.beginPath();
    ctx.arc(0, -2, 18, Math.PI, 0);
    ctx.fill();

    ctx.restore();
  }

  function drawUnit(u) {
    let img = sprites[u.id];
    const anims = animFrames[u.id];
    if (anims) {
      let list = anims.walk;
      let idx = 0;
      if (u.dead && anims.death.length) {
        list = anims.death;
        const p = Math.min(0.999, Math.max(0, 1 - u.deathTimer / 0.55));
        idx = Math.floor(p * list.length);
      } else if (u.hitFlash > 0 && anims.hit.length) {
        list = anims.hit;
        const p = Math.min(0.999, Math.max(0, 1 - u.hitFlash / 0.16));
        idx = Math.floor(p * list.length);
      } else if (u.atkAnim > 0 && anims.attack.length) {
        list = anims.attack;
        const p = Math.min(0.999, Math.max(0, 1 - u.atkAnim / 0.22));
        idx = Math.floor(p * list.length);
      } else if (anims.walk.length) {
        list = anims.walk;
        idx = Math.floor((u.walkPhase * 1.4) % list.length);
        if (idx < 0) idx = 0;
      }
      const candidate = list && list[idx];
      if (candidate && candidate.complete && candidate.naturalWidth > 0) {
        img = candidate;
      }
    }
    const sz = u.def.size;
    ctx.save();
    ctx.translate(u.x, u.y);

    // Shadow
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.beginPath();
    ctx.ellipse(0, 2, sz * 0.36, 9, 0, 0, Math.PI * 2);
    ctx.fill();

    if (u.dead) {
      ctx.globalAlpha = Math.max(0, u.deathTimer / 0.55);
      if (!anims || !anims.death.length) {
        ctx.rotate((u.team === 'player' ? -1 : 1) * (1 - u.deathTimer / 0.55) * 1.4);
      }
    } else {
      const hasWalkFrames = anims && anims.walk.length > 0;
      const stepWave = Math.sin(u.walkPhase * 2);
      const bob = hasWalkFrames ? Math.abs(Math.sin(u.walkPhase)) * 4 : Math.abs(Math.sin(u.walkPhase)) * 6;
      const tilt = Math.sin(u.walkPhase) * (hasWalkFrames ? 0.045 : 0.07);
      const lunge = u.atkAnim > 0 ? Math.sin((u.atkAnim / 0.22) * Math.PI) * 11 * (u.team === 'player' ? 1 : -1) : 0;
      const squash = u.atkAnim > 0
        ? 1 + Math.sin((u.atkAnim / 0.22) * Math.PI) * 0.08
        : 1 + stepWave * 0.035;
      ctx.translate(lunge, -bob);
      ctx.rotate(tilt);
      ctx.scale(squash, 1 / squash);
    }

    if (u.team === 'enemy') {
      ctx.scale(-1, 1);
    }

    if (img && img.complete && img.naturalWidth > 0) {
      if (u.team === 'enemy') {
        ctx.filter = 'hue-rotate(28deg) saturate(1.15) brightness(0.92)';
      }
      if (u.hitFlash > 0) {
        ctx.filter = 'brightness(1.75)';
      }
      const aspect = img.naturalWidth / img.naturalHeight;
      const drawH = sz;
      const drawW = sz * aspect;
      ctx.drawImage(img, -drawW / 2, -drawH + 6, drawW, drawH);
      ctx.filter = 'none';
    }
    ctx.restore();

    // Health bar above damaged living unit
    if (!u.dead && u.hp < u.maxHp) {
      const bw = 44;
      const bx = u.x - bw / 2;
      const by = u.y - sz - 8;
      ctx.fillStyle = 'rgba(0,0,0,0.6)';
      ctx.fillRect(bx, by, bw, 6);
      ctx.fillStyle = u.team === 'player' ? '#70e052' : '#ff5e5e';
      ctx.fillRect(bx + 1, by + 1, Math.max(0, (u.hp / u.maxHp) * (bw - 2)), 4);
    }
  }

  function render() {
    const viewW = canvas.clientWidth;
    const viewH = canvas.clientHeight;
    ctx.clearRect(0, 0, viewW, viewH);

    // Letterbox / cover scaling keeping the whole battlefield visible
    const scale = Math.min(viewW / WORLD_W, viewH / WORLD_H);
    const drawW = WORLD_W * scale;
    const drawH = WORLD_H * scale;
    const ox = (viewW - drawW) / 2;
    const oy = (viewH - drawH) / 2;

    ctx.fillStyle = '#182b1d';
    ctx.fillRect(0, 0, viewW, viewH);

    ctx.save();
    const sx = shake > 0 ? (Math.random() - 0.5) * shake : 0;
    const sy = shake > 0 ? (Math.random() - 0.5) * shake : 0;
    ctx.translate(ox + sx, oy + sy);
    ctx.scale(scale, scale);

    drawBackground();
    drawBase(PLAYER_BASE_X, true);
    drawBase(ENEMY_BASE_X, false);

    // Sort units by Y for natural depth
    const sorted = [...units].sort((a, b) => a.y - b.y);
    sorted.forEach(drawUnit);

    // Projectiles
    projectiles.forEach((p) => {
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.65)';
      ctx.beginPath();
      ctx.arc(p.x - 2, p.y - 2, 3, 0, Math.PI * 2);
      ctx.fill();
    });

    // Particles
    particles.forEach((pt) => {
      ctx.globalAlpha = Math.max(0, pt.life);
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.globalAlpha = 1;

    // Floating texts
    ctx.font = 'bold 17px "Trebuchet MS", sans-serif';
    ctx.textAlign = 'center';
    floats.forEach((f) => {
      ctx.globalAlpha = Math.max(0, f.life);
      ctx.fillStyle = '#120a04';
      ctx.fillText(f.text, f.x + 1.5, f.y + 1.5);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, f.x, f.y);
    });
    ctx.globalAlpha = 1;

    ctx.restore();
  }

  // Main loop
  let lastTs = performance.now();
  function loop(ts) {
    const dt = Math.min(0.05, (ts - lastTs) / 1000);
    lastTs = ts;
    update(dt);
    render();
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);

  // Events
  document.querySelectorAll('.lvl-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.lvl-btn').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      selectedLevel = Number(btn.dataset.level);
    });
  });

  document.getElementById('btn-start').addEventListener('click', () => {
    ensureAudio();
    const isMobile = window.matchMedia('(max-width: 900px) and (pointer: coarse)').matches;
    const fsEl = document.fullscreenElement || document.webkitFullscreenElement;
    if (isMobile && !fsEl) {
      const el = document.documentElement;
      if (el.requestFullscreen) el.requestFullscreen().catch(() => {});
      else if (el.webkitRequestFullscreen) el.webkitRequestFullscreen();
    }
    startGame(selectedLevel);
  });

  upgradeBtn.addEventListener('click', () => {
    ensureAudio();
    upgradeMycelium();
  });

  rainBtn.addEventListener('click', () => {
    ensureAudio();
    triggerRain();
  });

  btnSound.addEventListener('click', () => {
    soundEnabled = !soundEnabled;
    btnSound.textContent = soundEnabled ? '🔊' : '🔇';
  });

  if (btnFullscreen) {
    btnFullscreen.addEventListener('click', () => {
      const el = document.documentElement;
      const fsEl = document.fullscreenElement || document.webkitFullscreenElement;
      if (!fsEl) {
        if (el.requestFullscreen) el.requestFullscreen().catch(() => {});
        else if (el.webkitRequestFullscreen) el.webkitRequestFullscreen();
      } else {
        if (document.exitFullscreen) document.exitFullscreen().catch(() => {});
        else if (document.webkitExitFullscreen) document.webkitExitFullscreen();
      }
    });
  }

  btnPause.addEventListener('click', () => {
    if (mode === 'playing') {
      mode = 'paused';
      overlayPause.classList.add('active');
    } else if (mode === 'paused') {
      mode = 'playing';
      overlayPause.classList.remove('active');
    }
  });

  document.getElementById('btn-resume').addEventListener('click', () => {
    mode = 'playing';
    overlayPause.classList.remove('active');
  });

  document.getElementById('btn-restart-pause').addEventListener('click', () => startGame(selectedLevel));
  document.getElementById('btn-restart').addEventListener('click', () => startGame(selectedLevel));
  btnNextLevel.addEventListener('click', () => startGame(Math.min(3, selectedLevel + 1)));

  window.addEventListener('keydown', (e) => {
    if (mode !== 'playing') return;
    const idx = Number(e.key) - 1;
    if (idx >= 0 && idx < UNITS.length) {
      ensureAudio();
      summonUnit(UNITS[idx].id);
    } else if (e.code === 'Space') {
      e.preventDefault();
      ensureAudio();
      triggerRain();
    } else if (e.code === 'Escape') {
      mode = 'paused';
      overlayPause.classList.add('active');
    }
  });
})();
