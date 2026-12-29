// ==========================================
// МОДУЛЬ "ВИРТУАЛЬНЫЙ ГАРАЖ" И ФИЗИКА ДВС
// ==========================================
const GARAGE_NODES = {
  intake: {
    title: 'Впускной тракт (ДМРВ / Коллектор)',
    desc: 'Отвечает за подачу и учёт воздуха. Подсос неучтённого воздуха вызывает обеднение смеси и рост топливных коррекций.',
    faults: [
      { id: 'vacuum_leak', label: '💨 Трещина коллектора (подсос воздуха)', dtc: 'P0171' },
      { id: 'maf_dirty', label: '🌫️ Загрязнение ДМРВ', dtc: 'P0101' }
    ]
  },
  ignition: {
    title: 'Система зажигания (Катушка и свеча №1)',
    desc: 'Формирует высоковольтный разряд для воспламенения смеси. При пробое возникают пропуски воспламенения и вибрация.',
    faults: [
      { id: 'coil_dead', label: '⚡ Пробой катушки зажигания №1', dtc: 'P0301' },
      { id: 'plug_worn', label: '🕯️ Износ / зазор свечи зажигания', dtc: 'P0300' }
    ]
  },
  fuel: {
    title: 'Топливная рампа и форсунки',
    desc: 'Обеспечивает давление топлива (норма 350–380 кПа) и распыл. Снижение давления приводит к бедной смеси под нагрузкой.',
    faults: [
      { id: 'pump_weak', label: '⛽ Износ бензонасоса (низкое давление)', dtc: 'P0087' },
      { id: 'injector_clog', label: '💧 Забита форсунка цилиндра №1', dtc: 'P0201' }
    ]
  },
  cooling: {
    title: 'Система охлаждения (Термостат / ДТОЖ)',
    desc: 'Поддерживает рабочую температуру ДВС (88–95 °C). Заклинивание термостата на малом круге ведёт к перегреву.',
    faults: [
      { id: 'thermostat_stuck', label: '🔥 Заклинивание термостата (перегрев)', dtc: 'P0217' }
    ]
  },
  exhaust: {
    title: 'Выпускной тракт (Лямбда-зонд / Катализатор)',
    desc: 'Контролирует остаточный кислород в выхлопе и дожиг газов. Влияет на обратную связь по топливоподаче.',
    faults: [
      { id: 'cat_bad', label: '🧪 Снижение эффективности катализатора', dtc: 'P0420' }
    ]
  }
};

const garageState = {
  selectedNode: null,
  examMode: false,
  hiddenFaultNode: null,
  nodes: {
    intake: null,   // null = исправен, либо объект fault
    ignition: null,
    fuel: null,
    cooling: null,
    exhaust: null
  }
};

// Пересчёт физических параметров двигателя в simState на основе состояния узлов
function recalculateEnginePhysics() {
  if (typeof simState === 'undefined') return;

  // Базовые значения исправного прогретого мотора на ХХ
  let rpm = 820;
  let ect = 90;
  let load = 23;
  let map = 33;
  let stft = 0.8;
  let fuel = 360;
  let throttle = 12.2;
  const activeDtcs = [];

  // 1. Влияние впуска
  if (garageState.nodes.intake?.id === 'vacuum_leak') {
    map += 15;       // падает разрежение
    stft += 23.5;    // ЭБУ льёт топливо, компенсируя лишний воздух
    rpm += 130;      // завышенные обороты ХХ
    load += 7;
    activeDtcs.push('P0171');
  } else if (garageState.nodes.intake?.id === 'maf_dirty') {
    stft += 16.0;
    load -= 5;
    activeDtcs.push('P0101');
  }

  // 2. Влияние зажигания
  if (garageState.nodes.ignition?.id === 'coil_dead') {
    rpm = 690;       // мотор троит, обороты проседают
    map += 11;
    stft += 14.0;    // несгоревший кислород в выхлопе обманывает лямбду
    load += 12;
    activeDtcs.push('P0301');
  } else if (garageState.nodes.ignition?.id === 'plug_worn') {
    rpm = 750;
    stft += 8.5;
    activeDtcs.push('P0300');
  }

  // 3. Влияние топлива
  if (garageState.nodes.fuel?.id === 'pump_weak') {
    fuel = 195;      // критически низкое давление
    stft += 21.0;
    rpm -= 60;
    activeDtcs.push('P0087');
  } else if (garageState.nodes.fuel?.id === 'injector_clog') {
    stft += 17.5;
    rpm -= 45;
    activeDtcs.push('P0201');
  }

  // 4. Влияние охлаждения
  if (garageState.nodes.cooling?.id === 'thermostat_stuck') {
    ect = 114;       // перегрев
    rpm += 80;       // ЭБУ поднимает обороты для лучшей циркуляции помпы
    activeDtcs.push('P0217');
  }

  // 5. Влияние выхлопа
  if (garageState.nodes.exhaust?.id === 'cat_bad') {
    activeDtcs.push('P0420');
  }

  // Записываем рассчитанную физику в главный симулятор
  simState.pids['0x0C'] = rpm;
  simState.pids['0x05'] = ect;
  simState.pids['0x04'] = load;
  simState.pids['0x0B'] = map;
  simState.pids['0x06'] = Number(stft.toFixed(1));
  simState.pids['0x0A'] = fuel;
  simState.pids['0x11'] = throttle;

  // Переводим PID в статику, чтобы авто-свип не перетирал физику гаража
  Object.keys(simState.dynamicRules || {}).forEach((k) => {
    simState.dynamicRules[k].mode = 'STATIC';
  });

  // Добавляем новые DTC (не затирая уже накопленные до сброса через 04)
  activeDtcs.forEach((code) => {
    if (!simState.dtcs.includes(code)) {
      simState.dtcs.push(code);
    }
  });

  // Обновляем интерфейс обеих вкладок
  if (typeof renderSliders === 'function') renderSliders();
  if (typeof renderTftScreen === 'function') renderTftScreen();
  if (typeof evaluateTinyMl === 'function') evaluateTinyMl();

  updateGarageVisuals();
}

function updateGarageVisuals() {
  // Обновляем плашку живых параметров под SVG
  if (typeof simState !== 'undefined') {
    const setTxt = (id, txt) => {
      const el = document.getElementById(id);
      if (el) el.textContent = txt;
    };

    const isEn = document.documentElement.lang === 'en' || localStorage.getItem('ecu_lang') === 'en';
    const rpmUnit = isEn ? 'rpm' : 'об/мин';
    const kpaUnit = isEn ? 'kPa' : 'кПа';

    setTxt('gLiveRpm', `${Math.round(simState.pids['0x0C'])} ${rpmUnit}`);
    const stft = simState.pids['0x06'];
    setTxt('gLiveStft', `${stft > 0 ? '+' : ''}${stft.toFixed(1)} %`);
    setTxt('gLiveMap', `${Math.round(simState.pids['0x0B'])} ${kpaUnit}`);
    setTxt('gLiveFuel', `${Math.round(simState.pids['0x0A'])} ${kpaUnit}`);
    setTxt('gLiveEct', `${Math.round(simState.pids['0x05'])} °C`);
    setTxt('svgTempLabel', `ECT: ${Math.round(simState.pids['0x05'])} °C`);
  }

  // Эффект подсоса воздуха на SVG
  const leakEl = document.getElementById('svgLeakEffect');
  if (leakEl) {
    const showLeak = !garageState.examMode && garageState.nodes.intake?.id === 'vacuum_leak';
    leakEl.style.display = showLeak ? '' : 'none';
  }

  // Подсветка узлов на SVG
  document.querySelectorAll('.svg-node[data-node]').forEach((nodeEl) => {
    const key = nodeEl.dataset.node;
    const isBroken = Boolean(garageState.nodes[key]);
    const rect = nodeEl.querySelector('rect');
    const dot = nodeEl.querySelector('.node-dot');

    nodeEl.classList.toggle('selected', garageState.selectedNode === key);

    // В режиме экзамена скрываем красную подсветку до тех пор, пока пользователь не угадает
    if (garageState.examMode) {
      if (rect) rect.setAttribute('stroke', garageState.selectedNode === key ? '#f59e0b' : '#38bdf8');
      if (dot) dot.setAttribute('fill', '#64748b');
    } else {
      if (rect) rect.setAttribute('stroke', isBroken ? '#ef4444' : '#38bdf8');
      if (dot) dot.setAttribute('fill', isBroken ? '#ef4444' : '#22c55e');
    }
  });

  if (garageState.selectedNode) {
    renderNodeInspector(garageState.selectedNode);
  }
}

function renderNodeInspector(nodeKey) {
  garageState.selectedNode = nodeKey;
  const meta = GARAGE_NODES[nodeKey];
  if (!meta) return;

  const currentFault = garageState.nodes[nodeKey];
  document.getElementById('inspNodeTitle').textContent = `🔧 ${meta.title}`;
  document.getElementById('inspNodeDesc').textContent = meta.desc;
  document.getElementById('inspControls').style.display = 'block';

  const statusPill = document.getElementById('inspNodeStatus');
  if (garageState.examMode) {
    statusPill.textContent = 'Требуется проверка';
    statusPill.className = 'pill warn';
  } else if (currentFault) {
    statusPill.textContent = `Неисправен (${currentFault.dtc})`;
    statusPill.className = 'pill danger';
  } else {
    statusPill.textContent = 'Исправен';
    statusPill.className = 'pill ok';
  }

  const btnGroup = document.getElementById('inspFaultButtons');
  btnGroup.innerHTML = '';

  // В режиме экзамена не даём вносить новые поломки вручную
  if (!garageState.examMode) {
    meta.faults.forEach((f) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'btn-mini' + (currentFault?.id === f.id ? ' btn-warn' : '');
      btn.textContent = f.label;
      btn.addEventListener('click', () => {
        garageState.nodes[nodeKey] = f;
        if (typeof appendBusLog === 'function') {
          appendBusLog(`[GARAGE] ⚠️ Внесена неисправность: ${f.label} -> код ${f.dtc}`, 'dtc');
        }
        recalculateEnginePhysics();
      });
      btnGroup.appendChild(btn);
    });
  } else {
    btnGroup.innerHTML = '<span class="muted" style="font-size:12px;">В режиме экзамена ручное внесение поломок отключено.</span>';
  }
}

function initGarage() {
  // Клик по узлам SVG
  document.querySelectorAll('.svg-node[data-node]').forEach((el) => {
    el.style.cursor = 'pointer';
    el.addEventListener('click', () => {
      renderNodeInspector(el.dataset.node);
      updateGarageVisuals();
    });
  });

window.addEventListener('langChanged', () => {
  if (typeof updateGarageVisuals === 'function') {
    updateGarageVisuals();
  }
});

  // Кнопка замены детали (Ремонт)
  document.getElementById('btnReplacePart')?.addEventListener('click', () => {
    const key = garageState.selectedNode;
    if (!key) return;

        if (garageState.examMode) {
      if (garageState.hiddenFaultNode === key) {
        garageState.nodes[key] = null;
        garageState.examMode = false;
        garageState.hiddenFaultNode = null;
        document.getElementById('garageModeBadge').textContent = 'Режим песочницы';
        document.getElementById('garageModeBadge').className = 'pill ok';
        document.getElementById('examScoreBadge').textContent = '🎉 Успешно решено!';
        document.getElementById('examScoreBadge').className = 'pill ok';
        document.getElementById('examHintText').innerHTML =
          `Отличная диагностика! Вы точно определили неисправный узел (<strong>${GARAGE_NODES[key].title}</strong>) и заменили его. Не забудьте очистить память ошибок (команда <code>04</code>) на стенде.`;
        recalculateEnginePhysics();
      } else {
        document.getElementById('examHintText').innerHTML =
          `❌ Узел <strong>${GARAGE_NODES[key].title}</strong> оказался исправным! Вы зря потратили деталь. Проверьте показания датчиков внимательнее.`;
      }
      return;
    }

    garageState.nodes[key] = null;
    if (typeof appendBusLog === 'function') {
      appendBusLog(`[GARAGE] 🛠️ Узел "${GARAGE_NODES[key].title}" заменён на новый.`, 'elm');
    }
    recalculateEnginePhysics();
  });

  // Кнопка "Капремонт (всё исправно)"
  document.getElementById('btnGarageFixAll')?.addEventListener('click', () => {
    Object.keys(garageState.nodes).forEach((k) => { garageState.nodes[k] = null; });
    garageState.examMode = false;
    garageState.hiddenFaultNode = null;
    document.getElementById('examCard').style.display = 'none';
    document.getElementById('garageModeBadge').textContent = 'Режим песочницы';
    document.getElementById('garageModeBadge').className = 'pill ok';
    if (typeof simState !== 'undefined') simState.dtcs = [];
    recalculateEnginePhysics();
  });

  // Кнопка "Режим экзамена"
  document.getElementById('btnGarageExam')?.addEventListener('click', () => {
    Object.keys(garageState.nodes).forEach((k) => { garageState.nodes[k] = null; });
    if (typeof simState !== 'undefined') simState.dtcs = [];

    const keys = Object.keys(GARAGE_NODES);
    const randomKey = keys[Math.floor(Math.random() * keys.length)];
    const faults = GARAGE_NODES[randomKey].faults;
    const randomFault = faults[Math.floor(Math.random() * faults.length)];

    garageState.nodes[randomKey] = randomFault;
    garageState.examMode = true;
    garageState.hiddenFaultNode = randomKey;

    document.getElementById('garageModeBadge').textContent = 'Экзамен активен';
    document.getElementById('garageModeBadge').className = 'pill danger';
    document.getElementById('examCard').style.display = 'block';
    document.getElementById('examScoreBadge').textContent = 'Поиск поломки';
    document.getElementById('examScoreBadge').className = 'pill warn';
    document.getElementById('examHintText').innerHTML =
      'В двигателе скрыта неисправность! Перейдите во вкладку <strong>«Виртуальный стенд»</strong>, изучите показания PID, топливные коррекции и коды DTC, затем вернитесь сюда и замените нужный узел.';

    recalculateEnginePhysics();
  });

  document.getElementById('btnGoToStandFromGarage')?.addEventListener('click', () => {
    document.querySelector('.nav-btn[data-tab="simulator"]')?.click();
  });

  document.getElementById('btnGiveUpExam')?.addEventListener('click', () => {
    if (!garageState.hiddenFaultNode) return;
    const key = garageState.hiddenFaultNode;
    const fault = garageState.nodes[key];
    garageState.examMode = false;
    document.getElementById('garageModeBadge').textContent = 'Подсказка открыта';
    document.getElementById('examHintText').innerHTML =
      `Скрытая поломка была в узле: <strong>${GARAGE_NODES[key].title}</strong> (${fault?.label || ''}). Теперь вы можете заменить её.`;
    updateGarageVisuals();
  });

  // Анимация поршня и вспышки в цилиндре в реальном времени
  let crankAngle = 0;
  setInterval(() => {
    const tab = document.getElementById('tab-garage');
    if (!tab || !tab.classList.contains('active')) return;

    const rpm = (typeof simState !== 'undefined' ? simState.pids['0x0C'] : 820) || 820;
    const isRunning = typeof simState !== 'undefined' ? simState.dynamicRunning : true;
    if (!isRunning) return;

    // Скорость движения пропорциональна RPM, при пропусках зажигания ход неравномерный
    const misfireJitter = garageState.nodes.ignition ? (Math.random() * 0.45 + 0.65) : 1;
    crankAngle = (crankAngle + (rpm / 800) * 0.38 * misfireJitter) % (Math.PI * 2);

    const strokeY = Math.sin(crankAngle) * 28 + 28; // от 0 до 56 px
    const pistonEl = document.getElementById('pistonGroup');
    if (pistonEl) {
      pistonEl.setAttribute('transform', `translate(0, ${strokeY.toFixed(1)})`);
    }

    // Вспышка в ВМТ (если катушка исправна)
    const flashEl = document.getElementById('combustionFlash');
    if (flashEl) {
      const coilBroken = garageState.nodes.ignition?.id === 'coil_dead';
      const isTop = strokeY < 10 && !coilBroken;
      flashEl.setAttribute('opacity', isTop ? '0.95' : '0.05');
    }
  }, 40);
}

initGarage();
