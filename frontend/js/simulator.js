// ==========================================
// МОДУЛЬ АНТИСПАМА И ЗАЩИТЫ КАНАЛОВ (MQTT / USB / UI)
// ==========================================
class EcuAntiSpam {
  constructor() {
    // 1. Лимитер для исходящих команд пользователя (Guest / Local / USB)
    this.outTokens = 12;
    this.outMax = 12;
    this.outRate = 8; // токенов в секунду
    this.outLastRefill = performance.now();
    this.outRecent = new Map(); // cmd -> timestamp

    // 2. Лимитер для входящих команд из интернета на ШЛЮЗЕ (Host -> USB)
    this.hostTokens = 10;
    this.hostMax = 10;
    this.hostRate = 6; // не более 6 команд/сек в реальный UART
    this.hostLastRefill = performance.now();
    this.hostLastCmd = '';
    this.hostLastTime = 0;

    // 3. Очередь схлопывания для ползунков (Throttle)
    this.pidTimers = new Map();

    // 4. Отображение счётчика срабатываний защиты от спама
    this.blockedCount = 0;
  }

    _registerBlock(reasonText) {
    this.blockedCount++;
    appendBusLog(reasonText, 'dtc');
    if (typeof renderTftScreen === 'function') {
      renderTftScreen();
    }
  }

  resetStats() {
    this.blockedCount = 0;
    this.outRecent.clear();
    if (typeof renderTftScreen === 'function') {
      renderTftScreen();
    }
  }

  _consume(type) {
    const now = performance.now();
    if (type === 'out') {
      const dt = (now - this.outLastRefill) / 1000;
      this.outTokens = Math.min(this.outMax, this.outTokens + dt * this.outRate);
      this.outLastRefill = now;
      if (this.outTokens >= 1) {
        this.outTokens -= 1;
        return true;
      }
      return false;
    } else {
      const dt = (now - this.hostLastRefill) / 1000;
      this.hostTokens = Math.min(this.hostMax, this.hostTokens + dt * this.hostRate);
      this.hostLastRefill = now;
      if (this.hostTokens >= 1) {
        this.hostTokens -= 1;
        return true;
      }
      return false;
    }
  }

  // Проверка команд от локального пользователя (кнопки, ввод, пульт)
  allowOutgoing(cmdKey, dedupMs = 250) {
    const now = performance.now();
    const last = this.outRecent.get(cmdKey);
    if (last && (now - last) < dedupMs) {
      this._registerBlock(`[SYS] 🛡️ Антиспам: дубликат "${cmdKey}" заблокирован`, 'dtc');
      return false;
    }
    if (!this._consume('out')) {
      this._registerBlock(`[SYS] 🛡️ Антиспам: дубликат "${cmdKey}" заблокирован`, 'dtc');
      return false;
    }
    this.outRecent.set(cmdKey, now);
    if (this.outRecent.size > 50) {
      for (const [k, t] of this.outRecent.entries()) {
        if (now - t > 1000) this.outRecent.delete(k);
      }
    }
    return true;
  }

  // Защита USB-порта на Host-машине от флуда через публичный MQTT
  allowIncomingHost(cmd) {
    const now = performance.now();
    if (cmd === this.hostLastCmd && (now - this.hostLastTime) < 200) {
      return false; // Молча отбрасываем дубль из сети, чтобы не спамить лог
    }
    if (!this._consume('host')) {
      this._registerBlock('[NET] 🛡️ ШЛЮЗ: превышен лимит входящих запросов из сети (флуд отброшен)', 'dtc');
      return false;
    }
    this.hostLastCmd = cmd;
    this.hostLastTime = now;
    return true;
  }

  // Схлопывание частых событий (ползунки PID)
  throttleAction(key, fn, delayMs = 100) {
    if (this.pidTimers.has(key)) {
      clearTimeout(this.pidTimers.get(key));
    }
    const timer = setTimeout(() => {
      this.pidTimers.delete(key);
      fn();
    }, delayMs);
    this.pidTimers.set(key, timer);
  }
}

const antiSpam = new EcuAntiSpam();

// ==========================================
// ОСНОВНАЯ ЛОГИКА СИМУЛЯТОРА ЭБУ
// ==========================================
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

function getLocalizedUnit(unit) {
  const isEn = document.documentElement.lang === 'en' || localStorage.getItem('ecu_lang') === 'en';
  if (isEn) {
    if (unit === 'об/мин') return 'rpm';
    if (unit === 'км/ч') return 'km/h';
    if (unit === 'кПа') return 'kPa';
  }
  return unit;
}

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
        <strong id="lbl_${p.key}">${Number(val).toFixed(p.step < 1 ? 1 : 0)} ${getLocalizedUnit(p.unit)}</strong>
      </label>
      <input type="range" min="${p.min}" max="${p.max}" step="${p.step}" value="${val}" data-pid="${p.key}" />
    `;
    div.querySelector('input').addEventListener('input', (e) => {
      const v = Number(e.target.value);
      simState.pids[p.key] = v;
      if (simState.dynamicRules[p.key]) {
        simState.dynamicRules[p.key].mode = 'STATIC';
      }
      // Текст меняем мгновенно для плавности ползунка
      document.getElementById(`lbl_${p.key}`).textContent = `${v.toFixed(p.step < 1 ? 1 : 0)} ${getLocalizedUnit(p.unit)}`;

      // А пересчёт экрана, AI и возможную отправку схлопываем раз в 100 мс
      antiSpam.throttleAction(`slider_${p.key}`, () => {
        renderTftScreen();
        evaluateTinyMl();
      }, 100);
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
  const oledLoraEl = document.getElementById('oledLora');
  if (oledLoraEl) {
    if (typeof antiSpam !== 'undefined' && antiSpam.blockedCount > 0) {
      oledLoraEl.textContent = `SHIELD:ON DROP:${antiSpam.blockedCount}`;
      oledLoraEl.style.color = '#fbbf24';
    } else {
      oledLoraEl.textContent = `LoRa:OK #${simState.loraCount} ${simState.lastLoraTag}`;
      oledLoraEl.style.color = '';
    }
  }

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
        <span>${val} ${getLocalizedUnit(p.unit)}</span>
      `;
      bodyEl.appendChild(row);
    });
  }
}

function evaluateTinyMl() {
  const verdictEl = document.getElementById('aiVerdict');
  const confEl = document.getElementById('aiConfidence');
  const dtcEl = document.getElementById('aiDtcRow');
  if (!verdictEl || !confEl || !dtcEl) return;

  const isEn = document.documentElement.lang === 'en' || localStorage.getItem('ecu_lang') === 'en';
  const ect = simState.pids['0x05'];
  const stft = simState.pids['0x06'];
  const fuel = simState.pids['0x0A'];

  if (simState.dtcs.length > 0) {
    dtcEl.textContent = isEn
      ? `Active DTCs (${simState.dtcs.length}): ${simState.dtcs.join(', ')}`
      : `Активные DTC (${simState.dtcs.length}): ${simState.dtcs.join(', ')}`;
  } else {
    dtcEl.textContent = isEn ? 'Active DTCs: none' : 'Активные DTC: нет';
  }

  if (ect >= 108) {
    verdictEl.textContent = isEn
      ? '🔥 Engine overheating detected (ECT > 108 °C)'
      : '🔥 Обнаружен перегрев двигателя (ECT > 108 °C)';
    confEl.textContent = '99.1%';
    confEl.className = 'pill danger';
  } else if (stft >= 18) {
    verdictEl.textContent = isEn
      ? '⚠️ Lean mixture / Intake vacuum leak (STFT > +18%)'
      : '⚠️ Бедная смесь / Подсос воздуха во впуске (STFT > +18%)';
    confEl.textContent = '96.8%';
    confEl.className = 'pill danger';
  } else if (fuel <= 230) {
    verdictEl.textContent = isEn
      ? '⚠️ Low fuel rail pressure (< 230 kPa)'
      : '⚠️ Низкое давление в топливной рампе (< 230 кПа)';
    confEl.textContent = '94.5%';
    confEl.className = 'pill danger';
  } else if (simState.dtcs.includes('P0301')) {
    verdictEl.textContent = isEn
      ? '⚠️ Cylinder 1 misfire detected (P0301)'
      : '⚠️ Пропуски воспламенения в 1-м цилиндре (P0301)';
    confEl.textContent = '97.9%';
    confEl.className = 'pill danger';
  } else {
    verdictEl.textContent = isEn
      ? '✅ Engine operating normally'
      : '✅ Двигатель работает в штатном режиме';
    confEl.textContent = '98.7%';
    confEl.className = 'pill ok';
  }
}

async function handleHardwareKey(key) {
  // Защита от спама клавиатурой 4x4 (особенно при загрузке профиля по сети '5'/'A')
  const cooldown = (key === '5' || key === 'A') ? 400 : 90;
  if (!antiSpam.allowOutgoing(`KEY_${key}`, cooldown)) return;

  const btn = document.querySelector(`.hw-key[data-key="${key}"]`);
  if (btn) {
    btn.classList.add('pressed');
    setTimeout(() => btn.classList.remove('pressed'), 140);
  }

  if (key === '2') { // Вверх
    const maxLen = simState.screenMode === 'SLOTS' ? Math.min(5, simState.slots.length) : 5;
    if (maxLen > 0) simState.cursorIdx = (simState.cursorIdx - 1 + maxLen) % maxLen;
  } else if (key === '8') { // Вниз
    const maxLen = simState.screenMode === 'SLOTS' ? Math.min(5, simState.slots.length) : 5;
    if (maxLen > 0) simState.cursorIdx = (simState.cursorIdx + 1) % maxLen;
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
    const act = btn.dataset.rf;
    if (!antiSpam.allowOutgoing(`RF_${act}`, 250)) return;

    simState.loraCount++;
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
  if (e.repeat) return; // Блокируем спам при зажатии клавиши на клавиатуре ПК
  const map = { ArrowUp: '2', ArrowDown: '8', ArrowLeft: '4', ArrowRight: '6', Enter: '5', Escape: 'B' };
  if (map[e.key]) {
    e.preventDefault();
    handleHardwareKey(map[e.key]);
  }
});

// Квест: имитация поломки
document.getElementById('btnSimScenario').addEventListener('click', () => {
  if (!antiSpam.allowOutgoing('QUEST_SCENARIO', 500)) return;
  simState.pids['0x06'] = 24.5; // Завышенная топливная коррекция STFT
  simState.pids['0x0C'] = 960;
  simState.dtcs = ['P0171'];
  renderSliders();
  renderTftScreen();
  evaluateTinyMl();
});

// Экспорт текущей настройки стенда в JSON формата V2 для ECU Emulator Studio
document.getElementById('btnExportSimJson').addEventListener('click', () => {
  if (!antiSpam.allowOutgoing('EXPORT_JSON', 1000)) return;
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

// Состояние монитора шины ISO-TP
const busMonitor = {
  paused: false,
  filter: 'all' // 'all' | 'manual' | 'dtc'
};

const BUS_LOG_EN_REPLACEMENTS = [
  ['Подключено к облачному брокеру стенда. Ожидание статуса платы...', 'Connected to cloud bench broker. Waiting for board status...'],
  ['Реальный стенд ОНЛАЙН! Ваши команды передаются на физическое железо.', 'Physical bench is ONLINE! Your commands are forwarded to real hardware.'],
  ['Физический стенд сейчас ОФЛАЙН. Отключитесь или используйте локальный эмулятор.', 'Physical bench is OFFLINE. Disconnect or use the local emulator.'],
  ['Отключено от удалённого стенда. Активен локальный эмулятор.', 'Disconnected from remote bench. Local emulator active.'],
  ['Режим ШЛЮЗА активен: ваш USB-стенд доступен из интернета!', 'GATEWAY mode active: your USB bench is accessible online!'],
  ['Трансляция USB в сеть остановлена.', 'USB network sharing stopped.'],
  ['Сначала отключите локальный USB-порт.', 'Disconnect local USB port first.'],
  ['Библиотека MQTT.js не загружена.', 'MQTT.js library is not loaded.'],
  ['Ошибка сети:', 'Network error:'],
  ['Заблокирована неразрешённая команда гостя:', 'Blocked unauthorized guest command:'],
  ['транзит в USB', 'forwarding to USB'],
  ['Ваш браузер не поддерживает Web Serial API. Используйте Chrome, Edge или Яндекс.Браузер по HTTPS / localhost.', 'Your browser does not support Web Serial API. Use Chrome, Edge, or Yandex Browser over HTTPS / localhost.'],
  ['Порт открыт (', 'Port opened ('],
  ['бод). Виртуальный авто-опрос приостановлен, включён режим прямого обмена с MCU.', 'baud). Virtual auto-polling paused, direct MCU exchange enabled.'],
  ['Ошибка открытия порта:', 'Port open error:'],
  ['Соединение разорвано. Возврат к программной эмуляции.', 'Connection closed. Reverted to software emulation.'],
  ['Сбой чтения порта:', 'Port read error:'],
  ['Ошибка отправки:', 'Send error:'],
  ['USB-устройство физически отключено!', 'USB device physically disconnected!'],
  ['неверный формат (ожидается HEX или AT)', 'invalid format (expected HEX or AT)'],
  ['Ошибок нет', 'No DTCs'],
  ['DTC очищены', 'DTCs cleared'],
  ['Антиспам: дубликат', 'AntiSpam: duplicate'],
  ['заблокирован', 'blocked'],
  ['Антиспам: слишком частая отправка команд (Rate Limit)', 'AntiSpam: command rate limit exceeded'],
  ['ШЛЮЗ: превышен лимит входящих запросов из сети (флуд отброшен)', 'GATEWAY: incoming network rate limit exceeded (flood dropped)'],
  ['Внесена неисправность:', 'Fault injected:'],
  ['код', 'code'],
  ['заменён на новый.', 'replaced with a new part.'],
  ['Узел', 'Component']
];

function appendBusLog(text, type = 'auto') {
  const logEl = document.getElementById('canBusLog');
  if (!logEl) return;

  const isEn = document.documentElement.lang === 'en' || localStorage.getItem('ecu_lang') === 'en';
  let displayStr = text;
  if (isEn) {
    for (const [ruPart, enPart] of BUS_LOG_EN_REPLACEMENTS) {
      if (displayStr.includes(ruPart)) {
        displayStr = displayStr.replace(ruPart, enPart);
      }
    }
  }

  const isAtBottom = logEl.scrollHeight - logEl.scrollTop - logEl.clientHeight <= 24;

  const row = document.createElement('div');
  row.className = `log-line ${type}`;
  row.dataset.type = type;
  row.textContent = displayStr;

  if (busMonitor.filter !== 'all' && busMonitor.filter !== type) {
    row.style.display = 'none';
  }

  logEl.appendChild(row);

  while (logEl.children.length > 250) {
    logEl.removeChild(logEl.firstChild);
  }

  if (isAtBottom) {
    logEl.scrollTop = logEl.scrollHeight;
  }
}

function applyBusFilter() {
  const logEl = document.getElementById('canBusLog');
  if (!logEl) return;
  Array.from(logEl.children).forEach(row => {
    const show = busMonitor.filter === 'all' || row.dataset.type === busMonitor.filter;
    row.style.display = show ? '' : 'none';
  });
  logEl.scrollTop = logEl.scrollHeight;
}

function toHexByte(num) {
  return Math.max(0, Math.min(255, Math.round(num))).toString(16).toUpperCase().padStart(2, '0');
}

function encodeDtcBytes(code) {
  const prefixMap = { P: 0, C: 1, B: 2, U: 3 };
  const clean = code.trim().toUpperCase();
  if (!/^[PCBU][0-9A-F]{4}$/.test(clean)) return ['00', '00'];
  const highNibble = (prefixMap[clean[0]] << 2) | parseInt(clean[1], 16);
  const b1 = toHexByte((highNibble << 4) | parseInt(clean[2], 16));
  const b2 = clean.slice(3, 5);
  return [b1, b2];
}

function executeBusCommand(rawCmd) {
  const cmd = rawCmd.trim().toUpperCase();
  if (!cmd) return;

  // ГЛАВНЫЙ ФИЛЬТР АНТИСПАМА ДЛЯ ВСЕХ КОМАНД ШИНЫ (MQTT, USB и локальных)
  if (!antiSpam.allowOutgoing(`BUS_${cmd}`, 250)) {
    return;
  }

  if (remoteBridge.mode === 'guest' && remoteBridge.client?.connected) {
    const ts = new Date().toISOString().slice(11, 22);
    remoteBridge.client.publish(`${remoteBridge.baseTopic}/cmd`, cmd);
    appendBusLog(`[${ts}] ME  > ${cmd}`, 'hw-tx');
    return;
  }

  // Если подключено реальное железо по USB — шлём команду напрямую в UART
  if (serialBridge.isConnected) {
    sendSerialCommand(cmd);
    return;
  }

  const ts = new Date().toISOString().slice(11, 22);
  pulseLed('led-can', 120);

  // 1. Обработка AT-команд ELM327
  if (cmd.startsWith('AT')) {
    let reply = '?';
    if (cmd === 'ATZ') reply = 'ELM327 v1.5 (ECU-EMULATOR RF-Bridge)';
    else if (cmd === 'ATI') reply = 'ELM327 v1.5';
    else if (cmd === 'ATRV') reply = '13.8V';
    else if (cmd === 'ATDP') reply = 'ISO 15765-4 (CAN 11/500)';
    else if (cmd.startsWith('ATSP') || cmd.startsWith('ATE') || cmd.startsWith('ATH') || cmd.startsWith('ATL')) reply = 'OK';

    appendBusLog(`[${ts}] ELM > ${cmd}  ->  ${reply}`, 'manual');
    return;
  }

  // 2. Разбор HEX-байтов OBD-II
  const cleanHex = cmd.replace(/[^0-9A-F]/g, '');
  if (cleanHex.length < 2 || cleanHex.length % 2 !== 0) {
    appendBusLog(`[${ts}] ERR > "${cmd}" — неверный формат (ожидается HEX или AT)`, 'dtc');
    return;
  }

  const bytes = cleanHex.match(/.{2}/g);
  const service = bytes[0];
  const pid = bytes[1] || '00';
  const reqPad = [toHexByte(bytes.length), ...bytes, ...Array(Math.max(0, 7 - bytes.length)).fill('00')].slice(0, 8).join(' ');

    // Service 01: Текущие данные
  if (service === '01') {
    let dataBytes = null;
    if (pid === '00') dataBytes = ['BE', '3F', 'A8', '13'];
    else if (pid === '04') dataBytes = [toHexByte((simState.pids['0x04'] * 255) / 100)];
    else if (pid === '05') dataBytes = [toHexByte(simState.pids['0x05'] + 40)];
    else if (pid === '06') dataBytes = [toHexByte((simState.pids['0x06'] + 100) * 1.28)];
    else if (pid === '0A') dataBytes = [toHexByte(simState.pids['0x0A'] / 3)];
    else if (pid === '0B') dataBytes = [toHexByte(simState.pids['0x0B'])];
    else if (pid === '0C') {
      const rpmRaw = Math.round(simState.pids['0x0C'] * 4);
      dataBytes = [toHexByte((rpmRaw >> 8) & 0xFF), toHexByte(rpmRaw & 0xFF)];
    } else if (pid === '0D') dataBytes = [toHexByte(simState.pids['0x0D'])];
    else if (pid === '11') dataBytes = [toHexByte((simState.pids['0x11'] * 255) / 100)];

    if (dataBytes) {
      const len = toHexByte(2 + dataBytes.length);
      const respPad = [len, '41', pid, ...dataBytes, ...Array(Math.max(0, 5 - dataBytes.length)).fill('00')].slice(0, 8).join(' ');
      appendBusLog(`[${ts}] 7DF: ${reqPad}  ->  7E8: ${respPad}`, 'manual');
    } else {
      appendBusLog(`[${ts}] 7DF: ${reqPad}  ->  7E8: 03 7F 01 12 00 00 00 00 (NRC: SubFunctionNotSupported)`, 'dtc');
    }
    return;
  }

  // Service 03: Чтение сохранённых DTC
  if (service === '03') {
    const count = simState.dtcs.length;
    if (count === 0) {
      appendBusLog(`[${ts}] 7DF: ${reqPad}  ->  7E8: 02 43 00 00 00 00 00 00 (Ошибок нет)`, 'manual');
    } else {
      const dtcHex = simState.dtcs.slice(0, 2).flatMap(encodeDtcBytes);
      const len = toHexByte(2 + dtcHex.length);
      const respPad = [len, '43', toHexByte(count), ...dtcHex, ...Array(Math.max(0, 5 - dtcHex.length)).fill('00')].slice(0, 8).join(' ');
      appendBusLog(`[${ts}] 7DF: ${reqPad}  ->  7E8: ${respPad} [${simState.dtcs.join(', ')}]`, 'dtc');
    }
    return;
  }

  // Service 04: Сброс DTC
  if (service === '04') {
    simState.dtcs = [];
    evaluateTinyMl();
    renderTftScreen();
    appendBusLog(`[${ts}] 7DF: ${reqPad}  ->  7E8: 01 44 00 00 00 00 00 00 (DTC очищены)`, 'manual');
    return;
  }

  // Service 09 PID 02: Многокадровый VIN (ISO-TP FF + CF)
  if (service === '09' && pid === '02') {
    const vin = (simState.rawProfile?.vin || 'XTA21900001234567').padEnd(17, '0').slice(0, 17);
    const vBytes = Array.from(vin).map(c => toHexByte(c.charCodeAt(0)));
    appendBusLog(
      `[${ts}] 7DF: ${reqPad}  ->  7E8 [FF]: 10 14 49 02 01 ${vBytes.slice(0, 3).join(' ')} (VIN: ${vin})\n` +
      `             7E0 [FC]: 30 00 00 00 00 00 00 00\n` +
      `             7E8 [CF]: 21 ${vBytes.slice(3, 10).join(' ')}\n` +
      `             7E8 [CF]: 22 ${vBytes.slice(10, 17).join(' ')}`,
      'manual'
    );
    return;
  }

  // Неподдерживаемый сервис
  appendBusLog(`[${ts}] 7DF: ${reqPad}  ->  7E8: 03 7F ${service} 11 00 00 00 00 (NRC: ServiceNotSupported)`, 'dtc');
}

// Инициализация кнопок управления монитором
function updateBusPauseBtnUi() {
  const btn = document.getElementById('btnBusPause');
  if (!btn) return;
  const isEn = document.documentElement.lang === 'en' || localStorage.getItem('ecu_lang') === 'en';
  btn.textContent = busMonitor.paused
    ? (isEn ? '▶ Start' : '▶ Старт')
    : (isEn ? '⏸ Pause' : '⏸ Пауза');
  btn.classList.toggle('btn-warn', busMonitor.paused);
}

document.getElementById('btnBusPause')?.addEventListener('click', () => {
  busMonitor.paused = !busMonitor.paused;
  updateBusPauseBtnUi();
});

document.getElementById('btnBusClear')?.addEventListener('click', () => {
  const logEl = document.getElementById('canBusLog');
  if (logEl) logEl.innerHTML = '';

  if (typeof antiSpam !== 'undefined') {
    antiSpam.resetStats();
  }
});

document.getElementById('busFilter')?.addEventListener('change', (e) => {
  busMonitor.filter = e.target.value;
  applyBusFilter();
});

document.getElementById('btnBusSend')?.addEventListener('click', () => {
  const input = document.getElementById('busCmdInput');
  if (!input) return;
  executeBusCommand(input.value);
  input.value = '';
});

document.getElementById('busCmdInput')?.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') {
    e.preventDefault();
    document.getElementById('btnBusSend')?.click();
  }
});

document.querySelectorAll('.preset-chip').forEach(chip => {
  chip.addEventListener('click', () => {
    const cmd = chip.dataset.cmd;
    if (cmd) executeBusCommand(cmd);
  });
});

// ==========================================
// МОДУЛЬ ПОДКЛЮЧЕНИЯ РЕАЛЬНОГО ЖЕЛЕЗА (WEB SERIAL API)
// ==========================================
const serialBridge = {
  port: null,
  reader: null,
  writer: null,
  isConnected: false,
  keepReading: false,
  rxBuffer: ''
};

function updateSerialUi(connected) {
  const hostWrap = document.getElementById('hostToggleWrap');
  if (hostWrap) hostWrap.style.display = connected ? 'inline-flex' : 'none';
  if (!connected) {
    const chk = document.getElementById('chkShareUsb');
    if (chk) chk.checked = false;
    if (remoteBridge.mode === 'host') stopMqttBridge();
  }
  serialBridge.isConnected = connected;
  const btn = document.getElementById('btnSerialConnect');
  const baudSelect = document.getElementById('serialBaud');
  if (btn) {
    const isEn = document.documentElement.lang === 'en' || localStorage.getItem('ecu_lang') === 'en';
    btn.textContent = connected
      ? (isEn ? '🟢 USB Connected' : '🟢 USB Подключен')
      : (isEn ? '🔌 Connect USB' : '🔌 Подключить USB');
    btn.classList.toggle('connected', connected);
  }
  if (baudSelect) {
    baudSelect.disabled = connected;
  }
}

// === КОНТРОЛЬ USB СОЕДИНЕНИЯ ТОЛЬКО У АДМИНА ===
function updateAdminHardwareControls() {
  const isAdmin = window.currentUser?.role === 'admin';
  const baudEl = document.getElementById('serialBaud');
  const btnEl = document.getElementById('btnSerialConnect');
  const hostWrap = document.getElementById('hostToggleWrap');

  if (baudEl) baudEl.style.display = isAdmin ? '' : 'none';
  if (btnEl) btnEl.style.display = isAdmin ? '' : 'none';

  if (!isAdmin) {
    if (hostWrap) hostWrap.style.display = 'none';
    if (serialBridge.isConnected && typeof disconnectSerial === 'function') {
      disconnectSerial();
    }
  }
}

window.addEventListener('authChanged', updateAdminHardwareControls);
// ======================

async function toggleSerialConnection() {
  if (window.currentUser?.role !== 'admin') {
    appendBusLog('[SYS] 🛡️ Доступ к USB-порту разрешён только администратору.', 'dtc');
    return;
  }

  if (!('serial' in navigator)) {
    appendBusLog('[SYS] ❌ Ваш браузер не поддерживает Web Serial API. Используйте Chrome, Edge или Яндекс.Браузер по HTTPS / localhost.', 'dtc');
    return;
  }

  if (serialBridge.isConnected) {
    await disconnectSerial();
    return;
  }

  try {
    const baudRate = parseInt(document.getElementById('serialBaud')?.value || '115200', 10);
    const port = await navigator.serial.requestPort();
    await port.open({ baudRate });

    serialBridge.port = port;
    serialBridge.keepReading = true;
    serialBridge.rxBuffer = '';
    serialBridge.writer = port.writable.getWriter();

    updateSerialUi(true);
    appendBusLog(`[USB] ✅ Порт открыт (${baudRate} бод). Виртуальный авто-опрос приостановлен, включён режим прямого обмена с MCU.`, 'elm');
    pulseLed('led-pwr', 500);

    readSerialLoop();
  } catch (err) {
    if (err.name !== 'NotFoundError') {
      appendBusLog(`[USB] ❌ Ошибка открытия порта: ${err.message}`, 'dtc');
    }
  }
}

async function disconnectSerial() {
  serialBridge.keepReading = false;
  try {
    if (serialBridge.reader) {
      await serialBridge.reader.cancel();
      serialBridge.reader.releaseLock();
      serialBridge.reader = null;
    }
    if (serialBridge.writer) {
      serialBridge.writer.releaseLock();
      serialBridge.writer = null;
    }
    if (serialBridge.port) {
      await serialBridge.port.close();
      serialBridge.port = null;
    }
  } catch (e) {
    console.warn('Serial close warning:', e);
  } finally {
    updateSerialUi(false);
    appendBusLog('[USB] 🔌 Соединение разорвано. Возврат к программной эмуляции.', 'elm');
  }
}

async function readSerialLoop() {
  const decoder = new TextDecoder();
  while (serialBridge.port && serialBridge.port.readable && serialBridge.keepReading) {
    serialBridge.reader = serialBridge.port.readable.getReader();
    try {
      while (true) {
        const { value, done } = await serialBridge.reader.read();
        if (done) break;
        if (value) {
          pulseLed('led-can', 80);
          serialBridge.rxBuffer += decoder.decode(value, { stream: true });

          const lines = serialBridge.rxBuffer.split(/\r?\n/);
          serialBridge.rxBuffer = lines.pop();

          for (const rawLine of lines) {
            const cleanLine = rawLine.replace(/>/g, '').trim();
            if (cleanLine) {
              const ts = new Date().toISOString().slice(11, 22);
              const isError = cleanLine.includes('7F') ||
                              cleanLine.includes('ERR') ||
                              cleanLine.includes('NO DATA') ||
                              cleanLine.includes('BUSY') ||
                              cleanLine.includes('BUFFER FULL');
              appendBusLog(`[${ts}] MCU < ${cleanLine}`, isError ? 'dtc' : 'hw-rx');
              if (remoteBridge.mode === 'host' && remoteBridge.client?.connected) {
                remoteBridge.client.publish(`${remoteBridge.baseTopic}/resp`, cleanLine);
              }
            }
          }
        }
      }
    } catch (err) {
      if (serialBridge.keepReading) {
        appendBusLog(`[USB] ⚠️ Сбой чтения порта: ${err.message}`, 'dtc');
      }
    } finally {
      if (serialBridge.reader) {
        serialBridge.reader.releaseLock();
        serialBridge.reader = null;
      }
    }
  }
}

async function sendSerialCommand(cmdText) {
  if (!serialBridge.writer) return;
  const encoder = new TextEncoder();
  const payload = cmdText.trim() + '\r\n';
  const ts = new Date().toISOString().slice(11, 22);

  try {
    await serialBridge.writer.write(encoder.encode(payload));
    pulseLed('led-can', 120);
    appendBusLog(`[${ts}] PC  > ${cmdText.trim()}`, 'hw-tx');
  } catch (err) {
    appendBusLog(`[USB] ❌ Ошибка отправки: ${err.message}`, 'dtc');
    await disconnectSerial();
  }
}

if ('serial' in navigator) {
  navigator.serial.addEventListener('disconnect', (e) => {
    if (serialBridge.port === e.target) {
      appendBusLog('[USB] ⚠️ USB-устройство физически отключено!', 'dtc');
      disconnectSerial();
    }
  });
}

document.getElementById('btnSerialConnect')?.addEventListener('click', toggleSerialConnection);

// ==========================================
// СЕТЕВОЙ МОСТ ДЛЯ УДАЛЁННОГО СТЕНДА (MQTT WSS)
// ==========================================
const remoteBridge = {
  client: null,
  mode: 'off', // 'off' | 'guest' | 'host'
  baseTopic: 'ecu_emulator_lab/krasnodar_stand_9482',
  brokerUrl: 'wss://broker.emqx.io:8084/mqtt',
  allowedRegex: /^(AT[A-Z0-9]{1,4}|0[1349](\s?[0-9A-F]{2}){0,2})$/
};

function startMqttBridge(targetMode) {
  if (typeof mqtt === 'undefined') {
    appendBusLog('[NET] ❌ Библиотека MQTT.js не загружена.', 'dtc');
    return;
  }

  stopMqttBridge();

    const clientId = 'ecu_web_' + Math.random().toString(16).slice(2, 10);
  const options = {
    clientId,
    clean: true,
    connectTimeout: 5000
  };

  if (targetMode === 'host') {
    options.will = {
      topic: `${remoteBridge.baseTopic}/status`,
      payload: 'offline',
      qos: 1,
      retain: true
    };
  }

  const client = mqtt.connect(remoteBridge.brokerUrl, options);
  remoteBridge.client = client;
  remoteBridge.mode = targetMode;

  client.on('connect', () => {
    if (targetMode === 'host') {
      client.publish(`${remoteBridge.baseTopic}/status`, 'online', { retain: true });
      client.subscribe(`${remoteBridge.baseTopic}/cmd`);
      appendBusLog('[NET] 📡 Режим ШЛЮЗА активен: ваш USB-стенд доступен из интернета!', 'elm');
    } else if (targetMode === 'guest') {
      client.subscribe(`${remoteBridge.baseTopic}/status`);
      client.subscribe(`${remoteBridge.baseTopic}/resp`);
      updateRemoteUi(true);
      appendBusLog('[NET] 🌐 Подключено к облачному брокеру стенда. Ожидание статуса платы...', 'elm');
    }
  });

  client.on('message', (topic, message) => {
    const text = message.toString().trim();

    // 1. Проверка статуса стенда для гостя
    if (topic === `${remoteBridge.baseTopic}/status` && remoteBridge.mode === 'guest') {
      if (text === 'online') {
        appendBusLog('[NET] 🟢 Реальный стенд ОНЛАЙН! Ваши команды передаются на физическое железо.', 'elm');
      } else {
        appendBusLog('[NET] ⚠️ Физический стенд сейчас ОФЛАЙН. Отключитесь или используйте локальный эмулятор.', 'dtc');
      }
      return;
    }

    // 2. Host получил команду от удалённого гостя -> проверяем формат И АНТИСПАМ -> шлём в USB
    if (topic === `${remoteBridge.baseTopic}/cmd` && remoteBridge.mode === 'host') {
      const upper = text.toUpperCase();
      if (!remoteBridge.allowedRegex.test(upper)) {
        appendBusLog(`[NET] 🛡️ Заблокирована неразрешённая команда гостя: "${upper}"`, 'dtc');
        return;
      }
      // ЗАЩИТА UART ОТ ВНЕШНЕГО ФЛУДА ЧЕРЕЗ БРОКЕР
      if (!antiSpam.allowIncomingHost(upper)) {
        return;
      }
      if (serialBridge.isConnected) {
        const ts = new Date().toISOString().slice(11, 22);
        appendBusLog(`[${ts}] WEB > ${upper} (транзит в USB)`, 'net-rx');
        sendSerialCommand(upper);
      }
      return;
    }

    // 3. Гость получил ответ от реального железа
    if (topic === `${remoteBridge.baseTopic}/resp` && remoteBridge.mode === 'guest') {
      const ts = new Date().toISOString().slice(11, 22);
      const isAlert = text.includes('7F') ||
                      text.includes('ERR') ||
                      text.includes('NO DATA') ||
                      text.includes('BUSY') ||
                      text.includes('BUFFER FULL');
      pulseLed('led-can', 100);
      appendBusLog(`[${ts}] HW  < ${text}`, isAlert ? 'dtc' : 'net-rx');
    }
  });

  client.on('error', (err) => {
    appendBusLog(`[NET] ❌ Ошибка сети: ${err.message}`, 'dtc');
  });
}

function stopMqttBridge() {
  if (remoteBridge.client) {
    if (remoteBridge.mode === 'host' && remoteBridge.client.connected) {
      remoteBridge.client.publish(`${remoteBridge.baseTopic}/status`, 'offline', { retain: true });
    }
    remoteBridge.client.end(true);
    remoteBridge.client = null;
  }
  remoteBridge.mode = 'off';
  updateRemoteUi(false);
}

function updateRemoteUi(connected) {
  const btn = document.getElementById('btnRemoteConnect');
  if (!btn) return;
  const isEn = document.documentElement.lang === 'en' || localStorage.getItem('ecu_lang') === 'en';
  btn.textContent = connected
    ? (isEn ? '🟣 Bench Connected' : '🟣 Стенд подключен')
    : (isEn ? '🌐 Remote Bench' : '🌐 Удалённый стенд');
  btn.classList.toggle('connected', connected);
}

document.getElementById('btnRemoteConnect')?.addEventListener('click', () => {
  if (!antiSpam.allowOutgoing('MQTT_TOGGLE', 600)) return;
  if (remoteBridge.mode === 'guest') {
    stopMqttBridge();
    appendBusLog('[NET] 🔌 Отключено от удалённого стенда. Активен локальный эмулятор.', 'elm');
  } else {
    if (serialBridge.isConnected) {
      appendBusLog('[SYS] Сначала отключите локальный USB-порт.', 'dtc');
      return;
    }
    startMqttBridge('guest');
  }
});

document.getElementById('chkShareUsb')?.addEventListener('change', (e) => {
  if (e.target.checked && serialBridge.isConnected) {
    startMqttBridge('host');
  } else {
    stopMqttBridge();
    appendBusLog('[NET] Трансляция USB в сеть остановлена.', 'elm');
  }
});

// Анимация SWEEP/WAVE и генерация фонового потока кадров в монитор шины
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
        if (lbl) lbl.textContent = `${simState.pids[p.key].toFixed(p.step < 1 ? 1 : 0)} ${getLocalizedUnit(p.unit)}`;
        changed = true;
      }
    });
    if (changed && simState.screenMode === 'DETAILS') renderTftScreen();
  }

  // Вывод живых кадров CAN ISO-TP (если монитор не на паузе)
  if (!busMonitor.paused && !serialBridge.isConnected && remoteBridge.mode !== 'guest') {
    const rpmRaw = Math.round(simState.pids['0x0C'] * 4);
    const rpmH = toHexByte((rpmRaw >> 8) & 0xFF);
    const rpmL = toHexByte(rpmRaw & 0xFF);
    const ectHex = toHexByte(simState.pids['0x05'] + 40);
    const spdHex = toHexByte(simState.pids['0x0D']);

    const ts = new Date().toISOString().slice(11, 22);
    const line = `[${ts}] 7DF: 02 01 0C 00 00 00 00 00  ->  7E8: 04 41 0C ${rpmH} ${rpmL} | ECT:${ectHex} SPD:${spdHex}`;
    appendBusLog(line, 'auto');
    pulseLed('led-can', 80);
  }
}, 350);

updateAdminHardwareControls();

window.addEventListener('langChanged', () => {
  if (typeof renderSliders === 'function') renderSliders();
  if (typeof renderTftScreen === 'function') renderTftScreen();
  if (typeof evaluateTinyMl === 'function') evaluateTinyMl();
  if (typeof updateBusPauseBtnUi === 'function') updateBusPauseBtnUi();
  if (typeof updateRemoteUi === 'function') updateRemoteUi(remoteBridge.mode === 'guest');
  if (typeof updateSerialUi === 'function') updateSerialUi(serialBridge.isConnected);
});
