const SIM_PIDS_META = [
  { key: '0x0C', name: 'RPM (Обороты)', unit: 'об/мин', min: 650, max: 6500, step: 10, val: 820 },
  { key: '0x0D', name: 'Скорость', unit: 'км/ч', min: 0, max: 220, step: 1, val: 0 },
  { key: '0x05', name: 'Темп. ОЖ (ECT)', unit: '°C', min: 20, max: 125, step: 1, val: 90 },
  { key: '0x04', name: 'Нагрузка ДВС', unit: '%', min: 10, max: 100, step: 1, val: 23 },
  { key: '0x0B', name: 'Давление MAP', unit: 'кПа', min: 20, max: 250, step: 1, val: 33 },
  { key: '0x06', name: 'Коррекция STFT1', unit: '%', min: -30, max: 35, step: 0.5, val: 0.8 },
  { key: '0x0A', name: 'Давл. топлива', unit: 'кПа', min: 150, max: 550, step: 5, val: 360 },
  { key: '0x11', name: 'Дроссель', unit: '%', min: 0, max: 100, step: 0.5, val: 12.2 }
];

const simState = {
  screenMode: 'SLOTS', // 'SLOTS' | 'DETAILS'
  slots: [],
  activeSlotIdx: 0,
  cursorIdx: 0,
  dynamicRunning: true,
  bleConnected: false,
  loraCount: 0,
  lastLoraTag: 'NONE',
  dtcs: [],
  pids: {},
  dynamicRules: {},
  rawProfile: null
};

SIM_PIDS_META.forEach(p => { simState.pids[p.key] = p.val; });

function loadProfileIntoSimulator(profileData) {
  simState.rawProfile = profileData;
  const s01 = profileData.service01 || {};
  SIM_PIDS_META.forEach(p => {
    if (s01[p.key] && s01[p.key].value !== undefined) {
      simState.pids[p.key] = Number(s01[p.key].value);
    }
  });
  simState.dynamicRules = s01;
  simState.dtcs = [...(profileData.dtc?.stored || [])];

  const meta = profileData.meta || {};
  document.getElementById('activeCarTag').textContent = `${meta.make || ''} ${meta.model || ''}`.trim();
  renderSliders();
  renderTftScreen();
  evaluateTinyMl();
}

function renderSliders() {
  const box = document.getElementById('pidSliders');
  box.innerHTML = '';
  SIM_PIDS_META.forEach(p => {
    const val = simState.pids[p.key];
    const div = document.createElement('div');
    div.className = 'slider-item';
    div.innerHTML = `
      <label>
        <span>${p.name}</span>
        <strong id="lbl_${p.key}">${Number(val).toFixed(p.step < 1 ? 1 : 0)} ${p.unit}</strong>
      </label>
      <input type="range" min="${p.min}" max="${p.max}" step="${p.step}" value="${val}" data-pid="${p.key}" />
    `;
    div.querySelector('input').addEventListener('input', (e) => {
      const v = Number(e.target.value);
      simState.pids[p.key] = v;
      // При ручном сдвиге ползунка отключаем авто-свип для этого PID
      if (simState.dynamicRules[p.key]) {
        simState.dynamicRules[p.key].mode = 'STATIC';
      }
      document.getElementById(`lbl_${p.key}`).textContent = `${v.toFixed(p.step < 1 ? 1 : 0)} ${p.unit}`;
      renderTftScreen();
      evaluateTinyMl();
    });
    box.appendChild(div);
  });
}

function renderTftScreen() {
  const titleEl = document.getElementById('tftTitle');
  const bodyEl = document.getElementById('tftBody');
  const leftBtn = document.getElementById('tftBtnLeft');
  const rightBtn = document.getElementById('tftBtnRight');

  document.getElementById('badgeBle').classList.toggle('on', simState.bleConnected);
  document.getElementById('oledClients').textContent = `STU:Y ELM:- BLE:${simState.bleConnected ? 'Y' : '-'}`;
  document.getElementById('oledLora').textContent = `LoRa:OK #${simState.loraCount} ${simState.lastLoraTag}`;

  bodyEl.innerHTML = '';

  if (simState.screenMode === 'SLOTS') {
    const total = simState.slots.length;
    titleEl.textContent = `[OBD-II] SLOTS (${total}/64)`;
    leftBtn.textContent = 'VIEW / LOAD';
    rightBtn.textContent = simState.dynamicRunning ? 'RUN: ON' : 'RUN: PAUSE';

    simState.slots.slice(0, 5).forEach((s, idx) => {
      const row = document.createElement('div');
      row.className = 'tft-row' + (idx === simState.cursorIdx ? ' selected' : '');
      const isAct = idx === simState.activeSlotIdx;
      row.innerHTML = `
        <span>[0${idx + 1}] ${s.make}*${s.model}</span>
        <span class="${isAct ? 'tag-active' : ''}">${isAct ? '[ACTIVE] >' : '0x' + (0xF00E4DF0 + idx * 17).toString(16).toUpperCase()}</span>
      `;
      bodyEl.appendChild(row);
    });
  } else {
    const curSlot = simState.slots[simState.activeSlotIdx] || { make: 'ECU', model: 'Active' };
    titleEl.textContent = `${curSlot.make} ${curSlot.model} [PIDs]`;
    leftBtn.textContent = '4/6: EDIT';
    rightBtn.textContent = 'B: BACK';

    SIM_PIDS_META.slice(0, 5).forEach((p, idx) => {
      const row = document.createElement('div');
      row.className = 'tft-row' + (idx === simState.cursorIdx ? ' selected' : '');
      const val = Number(simState.pids[p.key]).toFixed(p.step < 1 ? 1 : 0);
      row.innerHTML = `
        <span>${p.key} ${p.name.split(' ')[0]}</span>
        <span>${val} ${p.unit}</span>
      `;
      bodyEl.appendChild(row);
    });
  }
}

function evaluateTinyMl() {
  const verdictEl = document.getElementById('aiVerdict');
  const confEl = document.getElementById('aiConfidence');
  const dtcEl = document.getElementById('aiDtcRow');

  const ect = simState.pids['0x05'];
  const stft = simState.pids['0x06'];
  const fuel = simState.pids['0x0A'];

  dtcEl.textContent = simState.dtcs.length > 0
    ? `Активные DTC (${simState.dtcs.length}): ${simState.dtcs.join(', ')}`
    : 'Активные DTC: нет';

  if (ect >= 108) {
    verdictEl.textContent = '🔥 Обнаружен перегрев двигателя (ECT > 108 °C)';
    confEl.textContent = '99.1%';
    confEl.className = 'pill danger';
  } else if (stft >= 18) {
    verdictEl.textContent = '⚠️ Бедная смесь / Подсос воздуха во впуске (STFT > +18%)';
    confEl.textContent = '96.8%';
    confEl.className = 'pill danger';
  } else if (fuel <= 230) {
    verdictEl.textContent = '⚠️ Низкое давление в топливной рампе (< 230 кПа)';
    confEl.textContent = '94.5%';
    confEl.className = 'pill danger';
  } else if (simState.dtcs.includes('P0301')) {
    verdictEl.textContent = '⚠️ Пропуски воспламенения в 1-м цилиндре (P0301)';
    confEl.textContent = '97.9%';
    confEl.className = 'pill danger';
  } else {
    verdictEl.textContent = '✅ Двигатель работает в штатном режиме';
    confEl.textContent = '98.7%';
    confEl.className = 'pill ok';
  }
}

async function handleHardwareKey(key) {
  const btn = document.querySelector(`.hw-key[data-key="${key}"]`);
  if (btn) {
    btn.classList.add('pressed');
    setTimeout(() => btn.classList.remove('pressed'), 140);
  }

  if (key === '2') { // Вверх
    const maxLen = simState.screenMode === 'SLOTS' ? Math.min(5, simState.slots.length) : 5;
    simState.cursorIdx = (simState.cursorIdx - 1 + maxLen) % maxLen;
  } else if (key === '8') { // Вниз
    const maxLen = simState.screenMode === 'SLOTS' ? Math.min(5, simState.slots.length) : 5;
    simState.cursorIdx = (simState.cursorIdx + 1) % maxLen;
  } else if (key === '5' || key === 'A') { // Выбор / Вход
    if (simState.screenMode === 'SLOTS') {
      simState.activeSlotIdx = simState.cursorIdx;
      const slot = simState.slots[simState.activeSlotIdx];
      if (slot) {
        const res = await fetch(`/api/profiles/${slot.id}`);
        if (res.ok) loadProfileIntoSimulator(await res.json());
      }
      simState.screenMode = 'DETAILS';
      simState.cursorIdx = 0;
    }
  } else if (key === 'B') { // Назад
    simState.screenMode = 'SLOTS';
    simState.cursorIdx = simState.activeSlotIdx;
  } else if (key === '4' || key === '6') { // Уменьшить / Увеличить PID на экране деталей
    if (simState.screenMode === 'DETAILS') {
      const meta = SIM_PIDS_META[simState.cursorIdx];
      if (meta) {
        const delta = (key === '6' ? 1 : -1) * meta.step * 5;
        simState.pids[meta.key] = Math.min(meta.max, Math.max(meta.min, simState.pids[meta.key] + delta));
        renderSliders();
        evaluateTinyMl();
      }
    }
  } else if (key === 'C') { // Вброс / сброс DTC
    simState.dtcs = simState.dtcs.length > 0 ? [] : ['P0301', 'P0420'];
    evaluateTinyMl();
  } else if (key === '#') { // Имитация подключения CarScanner по BLE
    simState.bleConnected = !simState.bleConnected;
    setLedState('led-bt', simState.bleConnected);
  } else if (key === 'D') { // Пауза / старт динамики
    simState.dynamicRunning = !simState.dynamicRunning;
  }

  renderTftScreen();
}

// Обработка кнопок пульта LoRa вокруг OLED
document.querySelectorAll('.hw-rf-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    simState.loraCount++;
    const act = btn.dataset.rf;
    if (act === 'dtc_inject') {
      simState.lastLoraTag = '02:03';
      if (!simState.dtcs.includes('P0301')) simState.dtcs.push('P0301');
    } else if (act === 'dtc_clear') {
      simState.lastLoraTag = '03:00';
      simState.dtcs = [];
    } else {
      simState.lastLoraTag = '01:00';
      handleHardwareKey(act === 'slot_next' ? '8' : '2');
    }
    evaluateTinyMl();
    renderTftScreen();
  });
});

document.querySelectorAll('.hw-key').forEach(btn => {
  btn.addEventListener('click', () => handleHardwareKey(btn.dataset.key));
});

window.addEventListener('keydown', (e) => {
  if (!document.getElementById('tab-simulator').classList.contains('active')) return;
  const map = { ArrowUp: '2', ArrowDown: '8', ArrowLeft: '4', ArrowRight: '6', Enter: '5', Escape: 'B' };
  if (map[e.key]) {
    e.preventDefault();
    handleHardwareKey(map[e.key]);
  }
});

// Квест: имитация поломки
document.getElementById('btnSimScenario').addEventListener('click', () => {
  simState.pids['0x06'] = 24.5; // Завышенная топливная коррекция STFT
  simState.pids['0x0C'] = 960;
  simState.dtcs = ['P0171'];
  renderSliders();
  renderTftScreen();
  evaluateTinyMl();
});

// Экспорт текущей настройки стенда в JSON формата V2 для ECU Emulator Studio
document.getElementById('btnExportSimJson').addEventListener('click', () => {
  const curSlot = simState.slots[simState.activeSlotIdx] || { makeCode: 2, make: 'Ford', model: 'Custom' };
  const s01 = {};
  SIM_PIDS_META.forEach(p => {
    s01[p.key] = { value: Number(simState.pids[p.key]), mode: 'STATIC' };
  });

    const exportObj = {
    format: 'ECU_EMULATOR_PROFILE_V2',
    meta: { makeCode: curSlot.makeCode || 2, make: curSlot.make || 'Custom', model: curSlot.model || 'WebSim' },
    vin: simState.rawProfile?.vin || 'XTA21900001234567',
    ecuName: simState.rawProfile?.ecuName || 'ECM-WebSim',
    service01: s01,
    dtc: { stored: simState.dtcs, pending: [], permanent: [] }
  };

  const blob = new Blob([JSON.stringify(exportObj, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `${(curSlot.model || 'profile').toLowerCase()}_websim.json`;
  a.click();
});

// Короткая вспышка светодиода (имитация TX/RX импульса)
function pulseLed(ledId, duration = 75) {
  const el = document.getElementById(ledId);
  if (!el) return;
  el.classList.add('active');
  clearTimeout(el._ledTimer);
  el._ledTimer = setTimeout(() => {
    el.classList.remove('active');
  }, duration);
}

// Переключение постоянного состояния светодиода (вкл/выкл)
function setLedState(ledId, isOn) {
  const el = document.getElementById(ledId);
  if (!el) return;
  el.classList.toggle('active', Boolean(isOn));
}

// Анимация SWEEP/WAVE и генерация потока кадров в монитор шины
setInterval(() => {
  const now = performance.now();
  if (simState.dynamicRunning && simState.dynamicRules) {
    let changed = false;
    SIM_PIDS_META.forEach(p => {
      const rule = simState.dynamicRules[p.key];
      if (rule && (rule.mode === 'WAVE' || rule.mode === 'SWEEP')) {
        const period = rule.periodMs || 3000;
        const phase = (now % period) / period;
        const k = rule.mode === 'WAVE' ? (0.5 - 0.5 * Math.cos(phase * Math.PI * 2)) : phase;
        simState.pids[p.key] = rule.min + (rule.max - rule.min) * k;
        const lbl = document.getElementById(`lbl_${p.key}`);
        if (lbl) lbl.textContent = `${simState.pids[p.key].toFixed(p.step < 1 ? 1 : 0)} ${p.unit}`;
        changed = true;
      }
    });
    if (changed && simState.screenMode === 'DETAILS') renderTftScreen();
  }

  // Вывод живых кадров CAN ISO-TP
  const logEl = document.getElementById('canBusLog');
  if (logEl) {
    const rpmRaw = Math.round(simState.pids['0x0C'] * 4);
    const rpmH = ((rpmRaw >> 8) & 0xFF).toString(16).toUpperCase().padStart(2, '0');
    const rpmL = (rpmRaw & 0xFF).toString(16).toUpperCase().padStart(2, '0');
    const ectHex = Math.round(simState.pids['0x05'] + 40).toString(16).toUpperCase().padStart(2, '0');
    const spdHex = Math.round(simState.pids['0x0D']).toString(16).toUpperCase().padStart(2, '0');

    const ts = new Date().toISOString().slice(11, 22);
    const line = `[${ts}] 7DF: 02 01 0C 00 00 00 00 00  ->  7E8: 04 41 0C ${rpmH} ${rpmL} | ECT:${ectHex} SPD:${spdHex}`;
    logEl.textContent += (logEl.textContent ? '\n' : '') + line;
    if (logEl.textContent.length > 2500) {
      logEl.textContent = logEl.textContent.slice(-1800);
    }
    pulseLed('led-can', 80);
    logEl.scrollTop = logEl.scrollHeight;
  }
}, 350);