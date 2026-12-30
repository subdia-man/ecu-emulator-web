// ==========================================
// МОДУЛЬ "ВИРТУАЛЬНЫЙ ГАРАЖ" И ФИЗИКА ДВС (RU / EN)
// ==========================================
const GARAGE_NODES = {
  intake: {
    title: 'Впускной тракт (ДМРВ / Коллектор)',
    titleEn: 'Intake Tract (MAF / Manifold)',
    desc: 'Отвечает за подачу и учёт воздуха. Подсос неучтённого воздуха вызывает обеднение смеси и рост топливных коррекций.',
    descEn: 'Controls air delivery and metering. Unmetered air leaks cause a lean mixture and elevated fuel trims.',
    faults: [
      { id: 'vacuum_leak', label: '💨 Трещина коллектора (подсос воздуха)', labelEn: '💨 Intake manifold crack (vacuum leak)', dtc: 'P0171' },
      { id: 'maf_dirty', label: '🌫️ Загрязнение ДМРВ', labelEn: '🌫️ Contaminated MAF sensor', dtc: 'P0101' }
    ]
  },
  ignition: {
    title: 'Система зажигания (Катушка и свеча №1)',
    titleEn: 'Ignition System (Coil & Spark Plug #1)',
    desc: 'Формирует высоковольтный разряд для воспламенения смеси. При пробое возникают пропуски воспламенения и вибрация.',
    descEn: 'Generates high-voltage spark to ignite the mixture. Failure causes misfires and rough idle.',
    faults: [
      { id: 'coil_dead', label: '⚡ Пробой катушки зажигания №1', labelEn: '⚡ Ignition coil #1 breakdown', dtc: 'P0301' },
      { id: 'plug_worn', label: '🕯️ Износ / зазор свечи зажигания', labelEn: '🕯️ Worn spark plug / excessive gap', dtc: 'P0300' }
    ]
  },
  fuel: {
    title: 'Топливная рампа и форсунки',
    titleEn: 'Fuel Rail & Injectors',
    desc: 'Обеспечивает давление топлива (норма 350–380 кПа) и распыл. Снижение давления приводит к бедной смеси под нагрузкой.',
    descEn: 'Maintains fuel pressure (normal 350–380 kPa) and atomization. Low pressure leads to lean mixture under load.',
    faults: [
      { id: 'pump_weak', label: '⛽ Износ бензонасоса (низкое давление)', labelEn: '⛽ Weak fuel pump (low rail pressure)', dtc: 'P0087' },
      { id: 'injector_clog', label: '💧 Забита форсунка цилиндра №1', labelEn: '💧 Clogged fuel injector #1', dtc: 'P0201' }
    ]
  },
  cooling: {
    title: 'Система охлаждения (Термостат / ДТОЖ)',
    titleEn: 'Cooling System (Thermostat / ECT)',
    desc: 'Поддерживает рабочую температуру ДВС (88–95 °C). Заклинивание термостата на малом круге ведёт к перегреву.',
    descEn: 'Maintains operating engine temperature (88–95 °C). A thermostat stuck closed causes overheating.',
    faults: [
      { id: 'thermostat_stuck', label: '🔥 Заклинивание термостата (перегрев)', labelEn: '🔥 Thermostat stuck closed (overheating)', dtc: 'P0217' }
    ]
  },
  exhaust: {
    title: 'Выпускной тракт (Лямбда-зонд / Катализатор)',
    titleEn: 'Exhaust System (O2 Sensor / Catalyst)',
    desc: 'Контролирует остаточный кислород в выхлопе и дожиг газов. Влияет на обратную связь по топливоподаче.',
    descEn: 'Monitors residual exhaust oxygen and catalytic conversion. Affects closed-loop fuel trim feedback.',
    faults: [
      { id: 'cat_bad', label: '🧪 Снижение эффективности катализатора', labelEn: '🧪 Catalyst efficiency below threshold', dtc: 'P0420' }
    ]
  }
};

const GARAGE_NODES_EN = {
  intake: {
    title: 'Intake Tract (MAF / Manifold)',
    desc: 'Controls air delivery and metering. Unmetered air leaks cause a lean mixture and elevated fuel trims.',
    faults: {
      vacuum_leak: '💨 Intake manifold crack (vacuum leak)',
      maf_dirty: '🌫️ Contaminated MAF sensor'
    }
  },
  ignition: {
    title: 'Ignition System (Coil & Spark Plug #1)',
    desc: 'Generates high-voltage spark to ignite the mixture. Failure causes misfires and rough idle.',
    faults: {
      coil_dead: '⚡ Ignition coil #1 breakdown',
      plug_worn: '🕯️ Worn spark plug / excessive gap'
    }
  },
  fuel: {
    title: 'Fuel Rail & Injectors',
    desc: 'Maintains fuel pressure (normal 350–380 kPa) and atomization. Low pressure leads to lean mixture under load.',
    faults: {
      pump_weak: '⛽ Weak fuel pump (low rail pressure)',
      injector_clog: '💧 Clogged fuel injector #1'
    }
  },
  cooling: {
    title: 'Cooling System (Thermostat / ECT)',
    desc: 'Maintains operating engine temperature (88–95 °C). A thermostat stuck closed causes overheating.',
    faults: {
      thermostat_stuck: '🔥 Thermostat stuck closed (overheating)'
    }
  },
  exhaust: {
    title: 'Exhaust System (O2 Sensor / Catalyst)',
    desc: 'Monitors residual exhaust oxygen and catalytic conversion. Affects closed-loop fuel trim feedback.',
    faults: {
      cat_bad: '🧪 Catalyst efficiency below threshold'
    }
  }
};

function isEnLang() {
  return document.documentElement.lang === 'en' || localStorage.getItem('ecu_lang') === 'en';
}

function getLocalizedGarageNode(nodeKey) {
  const base = GARAGE_NODES[nodeKey];
  if (!base) return null;
  if (!isEnLang()) return base;
  const en = GARAGE_NODES_EN[nodeKey];
  return {
    title: en.title,
    desc: en.desc,
    faults: base.faults.map(f => ({ ...f, label: en.faults[f.id] || f.label }))
  };
}

function isGarageEn() {
  return document.documentElement.lang === 'en' || localStorage.getItem('ecu_lang') === 'en';
}

const garageState = {
  selectedNode: null,
  examMode: false,
  hiddenFaultNode: null,
  examStatus: 'idle', // 'idle' | 'active' | 'solved' | 'wrong' | 'revealed'
  wrongNodeKey: null,
  nodes: {
    intake: null,
    ignition: null,
    fuel: null,
    cooling: null,
    exhaust: null
  }
};

function recalculateEnginePhysics() {
  if (typeof simState === 'undefined') return;

  let rpm = 820;
  let ect = 90;
  let load = 23;
  let map = 33;
  let stft = 0.8;
  let fuel = 360;
  let throttle = 12.2;
  const activeDtcs = [];

  if (garageState.nodes.intake?.id === 'vacuum_leak') {
    map += 15;
    stft += 23.5;
    rpm += 130;
    load += 7;
    activeDtcs.push('P0171');
  } else if (garageState.nodes.intake?.id === 'maf_dirty') {
    stft += 16.0;
    load -= 5;
    activeDtcs.push('P0101');
  }

  if (garageState.nodes.ignition?.id === 'coil_dead') {
    rpm = 690;
    map += 11;
    stft += 14.0;
    load += 12;
    activeDtcs.push('P0301');
  } else if (garageState.nodes.ignition?.id === 'plug_worn') {
    rpm = 750;
    stft += 8.5;
    activeDtcs.push('P0300');
  }

  if (garageState.nodes.fuel?.id === 'pump_weak') {
    fuel = 195;
    stft += 21.0;
    rpm -= 60;
    activeDtcs.push('P0087');
  } else if (garageState.nodes.fuel?.id === 'injector_clog') {
    stft += 17.5;
    rpm -= 45;
    activeDtcs.push('P0201');
  }

  if (garageState.nodes.cooling?.id === 'thermostat_stuck') {
    ect = 114;
    rpm += 80;
    activeDtcs.push('P0217');
  }

  if (garageState.nodes.exhaust?.id === 'cat_bad') {
    activeDtcs.push('P0420');
  }

  simState.pids['0x0C'] = rpm;
  simState.pids['0x05'] = ect;
  simState.pids['0x04'] = load;
  simState.pids['0x0B'] = map;
  simState.pids['0x06'] = Number(stft.toFixed(1));
  simState.pids['0x0A'] = fuel;
  simState.pids['0x11'] = throttle;

  Object.keys(simState.dynamicRules || {}).forEach((k) => {
    simState.dynamicRules[k].mode = 'STATIC';
  });

  activeDtcs.forEach((code) => {
    if (!simState.dtcs.includes(code)) {
      simState.dtcs.push(code);
    }
  });

  if (typeof renderSliders === 'function') renderSliders();
  if (typeof renderTftScreen === 'function') renderTftScreen();
  if (typeof evaluateTinyMl === 'function') evaluateTinyMl();

  updateGarageVisuals();
}

function renderExamHint() {
  const hintEl = document.getElementById('examHintText');
  if (!hintEl) return;
  const en = isGarageEn();

  if (garageState.examStatus === 'active') {
    hintEl.innerHTML = en
      ? 'A hidden fault has been injected into the engine! Switch to the <strong>"Virtual Bench"</strong> tab, analyze PIDs, fuel trims, and DTC codes, then return here and replace the faulty component.'
      : 'В двигателе скрыта неисправность! Перейдите во вкладку <strong>«Виртуальный стенд»</strong>, изучите показания PID, топливные коррекции и коды DTC, затем вернитесь сюда и замените нужный узел.';
  } else if (garageState.examStatus === 'solved' && garageState.selectedNode) {
    const title = en ? GARAGE_NODES[garageState.selectedNode].titleEn : GARAGE_NODES[garageState.selectedNode].title;
    hintEl.innerHTML = en
      ? `Great diagnosis! You accurately identified the faulty component (<strong>${title}</strong>) and replaced it. Don't forget to clear DTC memory (command <code>04</code>) on the bench.`
      : `Отличная диагностика! Вы точно определили неисправный узел (<strong>${title}</strong>) и заменили его. Не забудьте очистить память ошибок (команда <code>04</code>) на стенде.`;
  } else if (garageState.examStatus === 'wrong' && garageState.wrongNodeKey) {
    const title = en ? GARAGE_NODES[garageState.wrongNodeKey].titleEn : GARAGE_NODES[garageState.wrongNodeKey].title;
    hintEl.innerHTML = en
      ? `❌ Component <strong>${title}</strong> turned out to be healthy! You wasted a spare part. Check the sensor readings more carefully.`
      : `❌ Узел <strong>${title}</strong> оказался исправным! Вы зря потратили деталь. Проверьте показания датчиков внимательнее.`;
  } else if (garageState.examStatus === 'revealed' && garageState.hiddenFaultNode) {
    const node = GARAGE_NODES[garageState.hiddenFaultNode];
    const fault = garageState.nodes[garageState.hiddenFaultNode];
    const title = en ? node.titleEn : node.title;
    const fLabel = fault ? (en ? fault.labelEn : fault.label) : '';
    hintEl.innerHTML = en
      ? `The hidden fault was located in: <strong>${title}</strong> (${fLabel}). You can now replace it.`
      : `Скрытая поломка была в узле: <strong>${title}</strong> (${fLabel}). Теперь вы можете заменить её.`;
  }
}

function updateGarageVisuals() {
  if (typeof simState !== 'undefined') {
    const setTxt = (id, txt) => {
      const el = document.getElementById(id);
      if (el) el.textContent = txt;
    };

    const en = isGarageEn();
    const rpmUnit = en ? 'rpm' : 'об/мин';
    const kpaUnit = en ? 'kPa' : 'кПа';

    setTxt('gLiveRpm', `${Math.round(simState.pids['0x0C'])} ${rpmUnit}`);
    const stft = simState.pids['0x06'];
    setTxt('gLiveStft', `${stft > 0 ? '+' : ''}${stft.toFixed(1)} %`);
    setTxt('gLiveMap', `${Math.round(simState.pids['0x0B'])} ${kpaUnit}`);
    setTxt('gLiveFuel', `${Math.round(simState.pids['0x0A'])} ${kpaUnit}`);
    setTxt('gLiveEct', `${Math.round(simState.pids['0x05'])} °C`);
    setTxt('svgTempLabel', `ECT: ${Math.round(simState.pids['0x05'])} °C`);
  }

  const leakEl = document.getElementById('svgLeakEffect');
  if (leakEl) {
    const showLeak = !garageState.examMode && garageState.nodes.intake?.id === 'vacuum_leak';
    leakEl.style.display = showLeak ? '' : 'none';
  }

  document.querySelectorAll('.svg-node[data-node]').forEach((nodeEl) => {
    const key = nodeEl.dataset.node;
    const isBroken = Boolean(garageState.nodes[key]);
    const rect = nodeEl.querySelector('rect');
    const dot = nodeEl.querySelector('.node-dot');

    nodeEl.classList.toggle('selected', garageState.selectedNode === key);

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
  renderExamHint();
}

function renderNodeInspector(nodeKey) {
  garageState.selectedNode = nodeKey;
  const meta = getLocalizedGarageNode(nodeKey);
  if (!meta) return;

  const en = isEnLang();
  const currentFault = garageState.nodes[nodeKey];
  document.getElementById('inspNodeTitle').textContent = `🔧 ${meta.title}`;
  document.getElementById('inspNodeDesc').textContent = meta.desc;
  document.getElementById('inspControls').style.display = 'block';

  const statusPill = document.getElementById('inspNodeStatus');
  if (garageState.examMode) {
    statusPill.textContent = en ? 'Inspection Needed' : 'Требуется проверка';
    statusPill.className = 'pill warn';
  } else if (currentFault) {
    statusPill.textContent = en ? `Faulty (${currentFault.dtc})` : `Неисправен (${currentFault.dtc})`;
    statusPill.className = 'pill danger';
  } else {
    statusPill.textContent = en ? 'Healthy' : 'Исправен';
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
    btnGroup.innerHTML = `<span class="muted" style="font-size:12px;">${
      en ? 'Manual fault injection is disabled during Exam Mode.' : 'В режиме экзамена ручное внесение поломок отключено.'
    }</span>`;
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
    const en = isEnLang();
    const nodeTitle = getLocalizedGarageNode(key)?.title || GARAGE_NODES[key].title;

    if (garageState.examMode) {
      if (garageState.hiddenFaultNode === key) {
        garageState.nodes[key] = null;
        garageState.examMode = false;
        garageState.hiddenFaultNode = null;
        document.getElementById('garageModeBadge').textContent = en ? 'Sandbox Mode' : 'Режим песочницы';
        document.getElementById('garageModeBadge').className = 'pill ok';
        document.getElementById('examScoreBadge').textContent = en ? '🎉 Solved!' : '🎉 Успешно решено!';
        document.getElementById('examScoreBadge').className = 'pill ok';
        document.getElementById('examHintText').innerHTML = en
          ? `Great diagnosis! You accurately identified the faulty component (<strong>${nodeTitle}</strong>) and replaced it. Don't forget to clear fault memory (command <code>04</code>) on the bench.`
          : `Отличная диагностика! Вы точно определили неисправный узел (<strong>${nodeTitle}</strong>) и заменили его. Не забудьте очистить память ошибок (команда <code>04</code>) на стенде.`;
        recalculateEnginePhysics();
      } else {
        document.getElementById('examHintText').innerHTML = en
          ? `❌ Component <strong>${nodeTitle}</strong> turned out to be healthy! You wasted a spare part. Check the sensor readings more carefully.`
          : `❌ Узел <strong>${nodeTitle}</strong> оказался исправным! Вы зря потратили деталь. Проверьте показания датчиков внимательнее.`;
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
    const en = isEnLang();
    Object.keys(garageState.nodes).forEach((k) => { garageState.nodes[k] = null; });
    garageState.examMode = false;
    garageState.hiddenFaultNode = null;
    document.getElementById('examCard').style.display = 'none';
    document.getElementById('garageModeBadge').textContent = en ? 'Sandbox Mode' : 'Режим песочницы';
    document.getElementById('garageModeBadge').className = 'pill ok';
    if (typeof simState !== 'undefined') simState.dtcs = [];
    recalculateEnginePhysics();
  });

  // Кнопка "Режим экзамена"
  document.getElementById('btnGarageExam')?.addEventListener('click', () => {
    const en = isEnLang();
    Object.keys(garageState.nodes).forEach((k) => { garageState.nodes[k] = null; });
    if (typeof simState !== 'undefined') simState.dtcs = [];

    const keys = Object.keys(GARAGE_NODES);
    const randomKey = keys[Math.floor(Math.random() * keys.length)];
    const faults = GARAGE_NODES[randomKey].faults;
    const randomFault = faults[Math.floor(Math.random() * faults.length)];

    garageState.nodes[randomKey] = randomFault;
    garageState.examMode = true;
    garageState.hiddenFaultNode = randomKey;

    document.getElementById('garageModeBadge').textContent = en ? 'Exam Active' : 'Экзамен активен';
    document.getElementById('garageModeBadge').className = 'pill danger';
    document.getElementById('examCard').style.display = 'block';
    document.getElementById('examScoreBadge').textContent = en ? 'Fault Search' : 'Поиск поломки';
    document.getElementById('examScoreBadge').className = 'pill warn';
    document.getElementById('examHintText').innerHTML = en
      ? 'A fault is hidden in the engine! Go to the <strong>"Virtual Bench"</strong> tab, analyze PID readings, fuel trims, and DTCs, then return here and replace the faulty component.'
      : 'В двигателе скрыта неисправность! Перейдите во вкладку <strong>«Виртуальный стенд»</strong>, изучите показания PID, топливные коррекции и коды DTC, затем вернитесь сюда и замените нужный узел.';

    recalculateEnginePhysics();
  });

  document.getElementById('btnGoToStandFromGarage')?.addEventListener('click', () => {
    document.querySelector('.nav-btn[data-tab="simulator"]')?.click();
  });

  document.getElementById('btnGiveUpExam')?.addEventListener('click', () => {
    if (!garageState.hiddenFaultNode) return;
    const en = isEnLang();
    const key = garageState.hiddenFaultNode;
    const locNode = getLocalizedGarageNode(key);
    const currentFault = garageState.nodes[key];
    const faultLabel = locNode?.faults.find(f => f.id === currentFault?.id)?.label || currentFault?.label || '';

    garageState.examMode = false;
    document.getElementById('garageModeBadge').textContent = en ? 'Hint Revealed' : 'Подсказка открыта';
    document.getElementById('examHintText').innerHTML = en
      ? `The hidden fault was in: <strong>${locNode.title}</strong> (${faultLabel}). Now you can replace it.`
      : `Скрытая поломка была в узле: <strong>${locNode.title}</strong> (${faultLabel}). Теперь вы можете заменить её.`;
    updateGarageVisuals();
  });

  // Анимация поршня и вспышки в цилиндре в реальном времени
  let crankAngle = 0;
  let uiTick = 0;

  setInterval(() => {
    const tab = document.getElementById('tab-garage');
    if (!tab || !tab.classList.contains('active')) return;

    // Раз в ~120 мс синхронизируем нижнюю плашку и температуру на схеме с живым simState
    if (++uiTick >= 3) {
      uiTick = 0;
      if (typeof simState !== 'undefined') {
        const isEn = document.documentElement.lang === 'en' || localStorage.getItem('ecu_lang') === 'en';
        const rpmUnit = isEn ? 'rpm' : 'об/мин';
        const kpaUnit = isEn ? 'kPa' : 'кПа';

        const setTxt = (id, txt) => {
          const el = document.getElementById(id);
          if (el && el.textContent !== txt) el.textContent = txt;
        };

        setTxt('gLiveRpm', `${Math.round(simState.pids['0x0C'])} ${rpmUnit}`);
        const stft = simState.pids['0x06'];
        setTxt('gLiveStft', `${stft > 0 ? '+' : ''}${stft.toFixed(1)} %`);
        setTxt('gLiveMap', `${Math.round(simState.pids['0x0B'])} ${kpaUnit}`);
        setTxt('gLiveFuel', `${Math.round(simState.pids['0x0A'])} ${kpaUnit}`);
        setTxt('gLiveEct', `${Math.round(simState.pids['0x05'])} °C`);
        setTxt('svgTempLabel', `ECT: ${Math.round(simState.pids['0x05'])} °C`);
      }
    }

    const rpm = (typeof simState !== 'undefined' ? simState.pids['0x0C'] : 820) || 820;
    const isRunning = typeof simState !== 'undefined' ? simState.dynamicRunning : true;
    if (!isRunning) return;

    const misfireJitter = garageState.nodes.ignition ? (Math.random() * 0.45 + 0.65) : 1;
    crankAngle = (crankAngle + (rpm / 800) * 0.38 * misfireJitter) % (Math.PI * 2);

    const strokeY = Math.sin(crankAngle) * 28 + 28;
    const pistonEl = document.getElementById('pistonGroup');
    if (pistonEl) {
      pistonEl.setAttribute('transform', `translate(0, ${strokeY.toFixed(1)})`);
    }

    const flashEl = document.getElementById('combustionFlash');
    if (flashEl) {
      const coilBroken = garageState.nodes.ignition?.id === 'coil_dead';
      const isTop = strokeY < 10 && !coilBroken;
      flashEl.setAttribute('opacity', isTop ? '0.95' : '0.05');
    }
  }, 40);
}

window.addEventListener('tabChanged', (e) => {
  if (e.detail?.tab === 'garage' && typeof updateGarageVisuals === 'function') {
    updateGarageVisuals();
  }
});

initGarage();