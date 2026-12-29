// ==========================================
// МОДУЛЬ МНОГОКАНАЛЬНОГО ОСЦИЛЛОГРАФА (CANVAS)
// ==========================================
const SCOPE_CHANNELS = [
  { key: '0x0C', label: 'RPM',     unit: 'об/м', min: 600,  max: 6500, color: '#38bdf8', active: true },
  { key: '0x06', label: 'STFT1',   unit: '%',    min: -30,  max: 35,   color: '#f59e0b', active: true },
  { key: '0x0B', label: 'MAP',     unit: 'кПа',  min: 20,   max: 250,  color: '#a855f7', active: true },
  { key: 'O2_V', label: 'O2 B1S1', unit: 'В',    min: 0.0,  max: 1.0,  color: '#22c55e', active: true },
  { key: '0x05', label: 'ECT',     unit: '°C',   min: 20,   max: 125,  color: '#ef4444', active: false },
  { key: '0x0A', label: 'Топливо', unit: 'кПа',  min: 150,  max: 550,  color: '#ec4899', active: false },
  { key: '0x04', label: 'Нагр.',   unit: '%',    min: 0,    max: 100,  color: '#14b8a6', active: false },
  { key: '0x11', label: 'Дросс.',  unit: '%',    min: 0,    max: 100,  color: '#eab308', active: false },
  { key: '0x0D', label: 'Скор.',   unit: 'км/ч', min: 0,    max: 220,  color: '#6366f1', active: false }
];

const scopeState = {
  paused: false,
  maxPoints: 140,
  history: {}, // key -> array of numbers
  instances: [] // [{ mountId, canvas, activeKeys: Set }]
};

SCOPE_CHANNELS.forEach((ch) => {
  scopeState.history[ch.key] = [];
});

// Расчёт реалистичного напряжения лямбда-зонда O2 (Bank 1 Sensor 1) на основе STFT и топлива
function computeSimulatedO2Voltage(nowMs) {
  if (typeof simState === 'undefined') return 0.45;
  const stft = simState.pids['0x06'] ?? 0;
  const fuel = simState.pids['0x0A'] ?? 360;

  // При сильной бедной смеси (подсос воздуха или низкое давление топлива) O2 зависает внизу (~0.08..0.15 В)
  if (stft >= 18 || fuel <= 230) {
    return 0.11 + Math.sin(nowMs / 180) * 0.03;
  }
  // В нормальном замкнутом контуре (Closed Loop) O2 переключается 1–2 раза в секунду между 0.15 В и 0.85 В
  const rpmFactor = Math.max(1, (simState.pids['0x0C'] || 820) / 850);
  const wave = Math.sin((nowMs / 320) * rpmFactor);
  return 0.5 + wave * 0.36;
}

function syncCanvasResolution(inst) {
  if (!inst || !inst.canvas) return;
  const rect = inst.canvas.getBoundingClientRect();
  if (rect.width === 0 || rect.height === 0) return;

  const dpr = Math.min(window.devicePixelRatio || 1, 3); // Ограничиваем до 3x для экономии ресурсов
  const targetW = Math.round(rect.width * dpr);
  const targetH = Math.round(rect.height * dpr);

  if (inst.canvas.width !== targetW || inst.canvas.height !== targetH) {
    inst.canvas.width = targetW;
    inst.canvas.height = targetH;
    inst.dpr = dpr;
    inst.cssWidth = rect.width;
    inst.cssHeight = rect.height;
  }
}

function createScopeInstance(mountId, titleText, defaultActiveKeys) {
  const mount = document.getElementById(mountId);
  if (!mount) return;

  const activeSet = new Set(defaultActiveKeys);

  mount.innerHTML = `
    <div class="card scope-card">
      <div class="card-head" style="flex-wrap: wrap; gap: 6px; margin-bottom: 8px;">
        <span>📈 ${titleText}</span>
        <div style="display: flex; gap: 6px; align-items: center;">
          <button type="button" class="btn-mini scope-pause-btn">⏸ Пауза</button>
          <button type="button" class="btn-mini scope-clear-btn">🗑 Сброс</button>
        </div>
      </div>
      <div class="scope-channels-bar"></div>
      <div class="scope-canvas-wrap">
        <canvas></canvas>
      </div>
    </div>
  `;

  const bar = mount.querySelector('.scope-channels-bar');
  const canvas = mount.querySelector('canvas');
  const pauseBtn = mount.querySelector('.scope-pause-btn');
  const clearBtn = mount.querySelector('.scope-clear-btn');

  const chipRefs = {};
  SCOPE_CHANNELS.forEach((ch) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'scope-ch-chip' + (activeSet.has(ch.key) ? ' active' : '');
    btn.style.setProperty('--ch-color', ch.color);
    btn.innerHTML = `<span class="ch-dot"></span><span>${ch.label}:</span> <strong class="ch-val">--</strong>`;
    btn.addEventListener('click', () => {
      if (activeSet.has(ch.key)) {
        if (activeSet.size > 1) activeSet.delete(ch.key);
      } else {
        activeSet.add(ch.key);
      }
      btn.classList.toggle('active', activeSet.has(ch.key));
      drawScopeInstance(instance);
    });
    bar.appendChild(btn);
    chipRefs[ch.key] = btn.querySelector('.ch-val');
  });

  pauseBtn.addEventListener('click', () => {
    scopeState.paused = !scopeState.paused;
    const isEn = document.documentElement.lang === 'en' || localStorage.getItem('ecu_lang') === 'en';
    document.querySelectorAll('.scope-pause-btn').forEach((b) => {
      b.textContent = scopeState.paused
        ? (isEn ? '▶ Start' : '▶ Старт')
        : (isEn ? '⏸ Pause' : '⏸ Пауза');
      b.classList.toggle('btn-warn', scopeState.paused);
    });
  });

  clearBtn.addEventListener('click', () => {
    SCOPE_CHANNELS.forEach((ch) => { scopeState.history[ch.key] = []; });
    scopeState.instances.forEach(drawScopeInstance);
  });

  const instance = {
    mount,
    canvas,
    activeSet,
    chipRefs,
    dpr: 1,
    cssWidth: 640,
    cssHeight: 165
  };

  // Автоматически пересчитываем физические пиксели при любом изменении размера карточки или переключении вкладки
  if ('ResizeObserver' in window) {
    const ro = new ResizeObserver(() => {
      syncCanvasResolution(instance);
      drawScopeInstance(instance);
    });
    ro.observe(canvas);
  }

  scopeState.instances.push(instance);
}

function drawScopeInstance(inst) {
  if (!inst || !inst.canvas) return;
  if (inst.canvas.offsetParent === null) return;

  syncCanvasResolution(inst);

  const ctx = inst.canvas.getContext('2d');
  const w = inst.cssWidth;
  const h = inst.cssHeight;

  // Масштабируем контекст под плотность пикселей экрана (Retina / HiDPI)
  ctx.save();
  ctx.scale(inst.dpr, inst.dpr);

  // Фон экрана мотор-тестера
  ctx.fillStyle = '#070b12';
  ctx.fillRect(0, 0, w, h);

  // Координатная сетка (со смещением 0.5px для идеально тонких линий толщиной в 1 физический пиксель)
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.1)';
  ctx.lineWidth = 1;
  const cols = 10;
  const rows = 4;
  for (let i = 1; i < cols; i++) {
    const x = Math.round((w / cols) * i) + 0.5;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, h);
    ctx.stroke();
  }
  for (let j = 1; j < rows; j++) {
    const y = Math.round((h / rows) * j) + 0.5;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();
  }

  // Отрисовка кривых по выбранным каналам
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  SCOPE_CHANNELS.forEach((ch) => {
    const data = scopeState.history[ch.key];
    if (!data || data.length === 0) return;

    const lastVal = data[data.length - 1];
    if (inst.chipRefs[ch.key]) {
      const decimals = ch.key === 'O2_V' ? 2 : (ch.key === '0x06' ? 1 : 0);
      const isEn = document.documentElement.lang === 'en' || localStorage.getItem('ecu_lang') === 'en';
      let unitStr = ch.unit;
      if (isEn) {
        if (unitStr === 'об/м') unitStr = ' rpm';
        else if (unitStr === 'кПа') unitStr = ' kPa';
        else if (unitStr === 'В') unitStr = ' V';
        else if (unitStr === 'км/ч') unitStr = ' km/h';
      }
      inst.chipRefs[ch.key].textContent = `${lastVal.toFixed(decimals)}${unitStr}`;
    }

    if (!inst.activeSet.has(ch.key) || data.length < 2) return;

    ctx.strokeStyle = ch.color;
    ctx.lineWidth = 1.8;
    ctx.beginPath();

    const stepX = w / (scopeState.maxPoints - 1);
    const startIdx = Math.max(0, scopeState.maxPoints - data.length);

    data.forEach((val, i) => {
      const norm = Math.max(0, Math.min(1, (val - ch.min) / (ch.max - ch.min)));
      const x = (startIdx + i) * stepX;
      const y = h - 10 - norm * (h - 20);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });

    ctx.stroke();
  });

  ctx.restore();
}

function initOscilloscopes() {
  // 1. Осциллограф на вкладке "Виртуальный стенд"
  createScopeInstance(
    'simScopeMount',
    'Осциллограф / Мотор-тестер (Live PIDs)',
    ['0x0C', '0x06', 'O2_V']
  );

  // 2. Осциллограф на вкладке "Виртуальный гараж"
  createScopeInstance(
    'garageScopeMount',
    'Мотор-тестер: реакция датчиков ДВС',
    ['0x0C', '0x06', '0x0B', 'O2_V']
  );

  // Цикл сбора данных (15 кадров/сек)
  setInterval(() => {
    if (scopeState.paused) return;
    if (typeof simState === 'undefined') return;

    const now = performance.now();
    SCOPE_CHANNELS.forEach((ch) => {
      let val = 0;
      if (ch.key === 'O2_V') {
        val = computeSimulatedO2Voltage(now);
      } else {
        val = Number(simState.pids[ch.key] ?? ch.min);
      }

      const arr = scopeState.history[ch.key];
      arr.push(val);
      if (arr.length > scopeState.maxPoints) {
        arr.shift();
      }
    });

    scopeState.instances.forEach(drawScopeInstance);
  }, 66);
}

initOscilloscopes();
