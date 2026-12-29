// ==========================================
// МОДУЛЬ "ЖИВАЯ БАЗА ЗНАНИЙ ПО ПРОТОКОЛАМ"
// ==========================================
const WIKI_ARTICLES = [
  {
    id: 'can-basics',
    category: 'can',
    badge: 'ISO 11898 • CAN 2.0B',
    title: 'Физический уровень CAN-шины и адресация ЭБУ',
    summary: 'Дифференциальная пара CAN-High / CAN-Low, терминаторы 120 Ом и логика арбитража идентификаторов 11-bit и 29-bit.',
    body: `
      <p>Высокоскоростная диагностическая шина (<strong>HS-CAN, 500 кбит/с</strong>) использует витую пару проводов (контакты <strong>6 — CAN-H</strong> и <strong>14 — CAN-L</strong> в разъёме OBD-II). На концах магистрали установлены согласующие резисторы по <strong>120 Ом</strong> (общее сопротивление исправной обесточенной шины — <strong>60 Ом</strong>).</p>
      <ul>
        <li><strong>Функциональный запрос (Broadcast):</strong> <code>0x7DF</code> — сканер обращается ко всем блокам сразу (обычно для базового OBD-II).</li>
        <li><strong>Физическая адресация (1-на-1):</strong> запрос идёт на ID блока, ответ возвращается с ID <code>+0x08</code>:</li>
        <li><code>0x7E0 → 0x7E8</code> — Двигатель (ECM)</li>
        <li><code>0x7E1 → 0x7E9</code> — Коробка передач (TCM)</li>
        <li><code>0x760 → 0x768</code> — Тормозная система (ABS / ESP)</li>
        <li><code>0x720 → 0x728</code> — Кузовная электроника / Приборная панель (BCM / IPC)</li>
      </ul>
    `,
    actions: [
      { type: 'stand', label: '▶️ Отправить 01 0C на стенд', cmd: '01 0C' },
      { type: 'parse', label: '🔍 Разобрать кадр 7DF → 7E8', hex: '7DF: 02 01 0C 00 00 00 00 00\n7E8: 04 41 0C 0C D0 00 00 00' }
    ]
  },
  {
    id: 'isotp-transport',
    category: 'isotp',
    badge: 'ISO 15765-2 • ISO-TP',
    title: 'Транспортный протокол ISO-TP и многокадровые посылки',
    summary: 'Как передать VIN (17 байт) или прошивку поверх классического CAN-кадра, вмещающего максимум 8 байт.',
    body: `
      <p>Классический кадр CAN 2.0 вмещает только <strong>8 байт</strong>. Чтобы передать длинные данные (VIN-номер, список из десятка ошибок или дамп памяти), используется транспортный уровень <strong>ISO-TP</strong>. Тип кадра кодируется в старшем полубайте первого байта (<strong>PCI</strong>):</p>
      <ul>
        <li><code>0x</code> — <strong>Single Frame (SF):</strong> одиночный кадр, <code>x</code> = длина данных (1..7 байт).</li>
        <li><code>1x xx</code> — <strong>First Frame (FF):</strong> первый кадр длинной посылки, <code>xxx</code> = общая длина сообщения (до 4095 байт).</li>
        <li><code>30 00 00</code> — <strong>Flow Control (FC):</strong> ответ приёмника «Готов принимать оставшиеся кадры без задержки».</li>
        <li><code>21, 22... 2F</code> — <strong>Consecutive Frames (CF):</strong> последующие кадры с порядковым номером <code>1..F</code>.</li>
      </ul>
    `,
    actions: [
      { type: 'stand', label: '▶️ Запросить VIN (09 02) на стенде', cmd: '09 02' },
      { type: 'parse', label: '🔍 Разобрать многокадровый VIN', hex: '7E0: 03 22 F1 90 00 00 00 00\n7E8: 10 14 62 F1 90 58 54 41\n7E0: 30 00 00 00 00 00 00 00\n7E8: 21 32 31 39 30 30 30 30' }
    ]
  },
  {
    id: 'obd2-modes',
    category: 'obd',
    badge: 'SAE J1979 • ISO 15031-5',
    title: 'Стандартные режимы (Services) OBD-II от 0x01 до 0x0A',
    summary: 'Универсальный экологический протокол, обязательный для всех легковых автомобилей: живые PID, стоп-кадры и сброс Check Engine.',
    body: `
      <p>В протоколе OBD-II положительный ответ ЭБУ всегда формируется прибавлением <strong>0x40</strong> к байту запрошенного сервиса (например, запрос <code>01</code> → ответ <code>41</code>, запрос <code>03</code> → ответ <code>43</code>):</p>
      <ul>
        <li><code>0x01</code> — Текущие параметры работы двигателя (RPM <code>0C</code>, ECT <code>05</code>, STFT <code>06</code>, MAP <code>0B</code>).</li>
        <li><code>0x02</code> — Freeze Frame (стоп-кадр параметров в момент возникновения неисправности).</li>
        <li><code>0x03</code> — Чтение подтверждённых (Stored) кодов неисправностей DTC.</li>
        <li><code>0x04</code> — Очистка DTC, стоп-кадра и сброс топливных адаптаций.</li>
        <li><code>0x09</code> — Чтение VIN (PID <code>02</code>) и калибровочных ID прошивки (CVN).</li>
      </ul>
    `,
    actions: [
      { type: 'stand', label: '▶️ Прочитать DTC (03) на стенде', cmd: '03' },
      { type: 'stand', label: '🧹 Сбросить DTC (04) на стенде', cmd: '04' }
    ]
  },
  {
    id: 'uds-overview',
    category: 'uds',
    badge: 'ISO 14229-1 • UDS',
    title: 'Unified Diagnostic Services (UDS): Сессии, DID и SecurityAccess',
    summary: 'Профессиональный дилерский и инженерный протокол для кодирования, адаптаций и репрограмминга любых блоков авто.',
    body: `
      <p>В отличие от OBD-II (который видит только базовые параметры мотора), <strong>UDS</strong> работает со всеми блоками автомобиля и использует 2-байтные идентификаторы параметров (<strong>DID</strong>):</p>
      <ul>
        <li><code>0x10</code> (DiagnosticSessionControl) — перевод блока из стандартной сессии (<code>01</code>) в расширенную (<code>03</code>) или режим программирования (<code>02</code>).</li>
        <li><code>0x22</code> (ReadDataByIdentifier) — чтение любых заводских параметров (например, <code>F190</code> — VIN, <code>1104</code> — температура АКПП).</li>
        <li><code>0x27</code> (SecurityAccess) — криптографическая разблокировка блока по алгоритму <em>Seed &amp; Key</em> перед записью или чип-тюнингом.</li>
        <li><code>0x31</code> (RoutineControl) — запуск сервисных процедур (прокачка ABS, адаптация точки схватывания робота, прожиг сажевого фильтра).</li>
      </ul>
    `,
    actions: [
      { type: 'parse', label: '🔍 Разобрать UDS Seed/Key (0x27)', hex: '7E0: 02 27 01 00 00 00 00 00\n7E8: 06 67 01 4A 9F 12 C8 00' }
    ]
  },
  {
    id: 'uds-nrc',
    category: 'uds',
    badge: 'ISO 14229 • Ошибки протокола',
    title: 'Отрицательные ответы 0x7F и расшифровка кодов NRC',
    summary: 'Почему ЭБУ отвечает кадром вида 7F 2E 33 или 7F 31 22 вместо выполнения команды.',
    body: `
      <p>Если блок управления не может выполнить запрос, он возвращает кадр с первым байтом <strong>0x7F</strong>, вторым байтом — кодом отклонённого сервиса, и третьим байтом — <strong>NRC (Negative Response Code)</strong>:</p>
      <ul>
        <li><code>0x11</code> (serviceNotSupported) — блок вообще не поддерживает этот сервис.</li>
        <li><code>0x22</code> (conditionsNotCorrect) — не соблюдены условия (например, попытка адаптации при заведённом моторе или нажатой педали тормоза).</li>
        <li><code>0x31</code> (requestOutOfRange) — такого DID не существует в этом блоке.</li>
        <li><code>0x33</code> (securityAccessDenied) — закрытый доступ: сначала нужно пройти авторизацию <code>0x27</code>.</li>
        <li><code>0x78</code> (ResponsePending) — «Запрос принят, блок занят записью во Flash, подождите» (не является ошибкой!).</li>
      </ul>
    `,
    actions: [
      { type: 'parse', label: '🔍 Разобрать ответ 7F 2E 33 в парсере', hex: '7E0: 05 2E F1 90 58 54 00 00\n7E8: 03 7F 2E 33 00 00 00 00' }
    ]
  },
  {
    id: 'kline-j1939',
    category: 'legacy',
    badge: 'ISO 9141-2 • KWP2000 • SAE J1939',
    title: 'K-Line (старые авто) и SAE J1939 (грузовой транспорт и спецтехника)',
    summary: 'Особенности однопроводной линии K-Line на 10.4 кбод и 29-битных PGN/SPN пакетов в коммерческом транспорте.',
    body: `
      <p>Помимо легкового CAN, в диагностике широко применяются ещё два стандарта, которые также поддерживаются архитектурой вашего стенда:</p>
      <ul>
        <li><strong>K-Line (Контакт 7 DLC):</strong> однопроводная шина с уровнями 0..12 В на скорости <strong>10 400 бод</strong>. Требует процедуры инициализации (<em>5-baud init</em> или <em>Fast Init</em> в KWP2000) перед началом обмена.</li>
        <li><strong>SAE J1939 (Грузовики, автобусы, тракторы):</strong> работает поверх 29-битного CAN (250 или 500 кбит/с). Вместо привычных PID используются <strong>PGN</strong> (Parameter Group Number) и <strong>SPN</strong> (Suspect Parameter Number), а данные передаются широковещательно без запроса.</li>
      </ul>
    `,
    actions: [
      { type: 'stand', label: '▶️ Проверить протокол ELM (ATDP)', cmd: 'ATDP' }
    ]
  }
];

// ==========================================
// ИНТЕРАКТИВНАЯ РАСПИНОВКА РАЗЪЁМА OBD-II
// ==========================================
const OBD_PINS_DATA = [
  { pin: 1,  short: 'OEM',   group: 'oem',   title: 'Pin 1 — На усмотрение производителя (OEM)', voltage: 'Зависит от марки (0..12 В)', desc: 'Используется производителями для доп. шин: например, SW-CAN (GM), зажигание IGN (VAG/BMW) или диагностика ABS/SRS на старых авто.' },
  { pin: 2,  short: 'J1850+',group: 'j1850', title: 'Pin 2 — SAE J1850 Bus+ (PWM / VPW)', voltage: 'PWM: 0..5 В | VPW: 0..7 В', desc: 'Линия данных старых американских протоколов: J1850 PWM (Ford, 41.6 кбод) и J1850 VPW (GM / Chrysler, 10.4 кбод).' },
  { pin: 3,  short: 'OEM',   group: 'oem',   title: 'Pin 3 — На усмотрение производителя (OEM)', voltage: 'Зависит от марки', desc: 'Часто задействован под вторую CAN-шину (MS-CAN High у Ford/Mazda, 125 кбит/с) или диагностику кузовных блоков.' },
  { pin: 4,  short: 'GND-C', group: 'power', title: 'Pin 4 — Масса кузова (Chassis Ground)', voltage: '0 В (Минус АКБ / Кузов)', desc: 'Силовая масса автомобиля. Перед подключением сканера убедитесь в надёжном контакте с минусовой клеммой АКБ.' },
  { pin: 5,  short: 'GND-S', group: 'power', title: 'Pin 5 — Сигнальная масса (Signal Ground)', voltage: '0 В (Опорный ноль ЭБУ)', desc: 'Опорная сигнальная земля для приёмопередатчиков CAN и K-Line. В исправной проводке звонится накоротко с Pin 4.' },
  { pin: 6,  short: 'CAN-H', group: 'can',   title: 'Pin 6 — CAN High (ISO 15765-4)', voltage: 'Рецессивный ~2.5 В, доминантный ~3.5 В', desc: 'Высокий провод диагностической шины HS-CAN (500 кбит/с). Сопротивление между Pin 6 и Pin 14 при выключенном зажигании ~60 Ом.' },
  { pin: 7,  short: 'K-LINE',group: 'kline', title: 'Pin 7 — K-Line (ISO 9141-2 / KWP2000)', voltage: 'Подтяжка ~12 В (обмен 0..12 В)', desc: 'Основная двунаправленная линия диагностики (10.4 кбод) для автомобилей до ~2008 года и отечественных ЭБУ (Январь, М73, М74, Bosch M7.9.7).' },
  { pin: 8,  short: 'OEM',   group: 'oem',   title: 'Pin 8 — На усмотрение производителя (OEM)', voltage: 'Зависит от марки', desc: 'На многих авто (Renault, Nissan, BMW) сюда выводится сигнал наличия зажигания (+12 В IGN) или доп. K-Line.' },
  { pin: 9,  short: 'OEM',   group: 'oem',   title: 'Pin 9 — На усмотрение производителя (OEM)', voltage: 'Зависит от марки', desc: 'Резервный контакт производителя (напр., линия тахометра или спец. шина диагностики на ранних моделях).' },
  { pin: 10, short: 'J1850-',group: 'j1850', title: 'Pin 10 — SAE J1850 Bus- (только PWM)', voltage: 'Дифференциальный 0..5 В', desc: 'Инверсный провод дифференциальной пары протокола Ford SAE J1850 PWM. В протоколе VPW не используется.' },
  { pin: 11, short: 'OEM',   group: 'oem',   title: 'Pin 11 — На усмотрение производителя (OEM)', voltage: 'Зависит от марки', desc: 'Часто используется как MS-CAN Low (Ford/Mazda) или линия диагностики АКПП/иммобилайзера.' },
  { pin: 12, short: 'OEM',   group: 'oem',   title: 'Pin 12 — На усмотрение производителя (OEM)', voltage: 'Зависит от марки', desc: 'Дополнительная K-Line для блоков ABS, Airbag или электроусилителя руля на ряде европейских и азиатских моделей.' },
  { pin: 13, short: 'OEM',   group: 'oem',   title: 'Pin 13 — На усмотрение производителя (OEM)', voltage: 'Зависит от марки', desc: 'В некоторых авто (Toyota/Lexus) замыкание Pin 13 и Pin 4 запускает режим самодиагностики и калибровки датчика рыскания.' },
  { pin: 14, short: 'CAN-L', group: 'can',   title: 'Pin 14 — CAN Low (ISO 15765-4)', voltage: 'Рецессивный ~2.5 В, доминантный ~1.5 В', desc: 'Низкий провод дифференциальной витой пары HS-CAN. При передаче данных напряжение проседает с 2.5 В до 1.5 В зеркально Pin 6.' },
  { pin: 15, short: 'L-LINE',group: 'kline', title: 'Pin 15 — L-Line (ISO 9141-2 / KWP2000)', voltage: '0..12 В (однонаправленная)', desc: 'Линия пробуждения (инициализации) старых ЭБУ при 5-baud init. В современных авто с Fast Init почти не используется.' },
  { pin: 16, short: 'BAT +12',group:'power', title: 'Pin 16 — Питание АКБ (+12 В / +24 В)', voltage: 'Постоянный плюс АКБ (12.0–14.5 В)', desc: 'Постоянное питание от аккумулятора через отдельный предохранитель (обычно 7.5–10 А). Присутствует даже при выключенном зажигании.' }
];

function selectObdPin(pinNum) {
  const info = OBD_PINS_DATA.find((p) => p.pin === pinNum);
  if (!info) return;

  document.querySelectorAll('.obd-pin-btn').forEach((btn) => {
    btn.classList.toggle('selected', Number(btn.dataset.pin) === pinNum);
  });

  document.getElementById('pinInspTitle').textContent = info.title;
  document.getElementById('pinInspBadge').textContent = info.short;
  document.getElementById('pinInspVoltage').textContent = `Уровень сигнала: ${info.voltage}`;
  document.getElementById('pinInspDesc').textContent = info.desc;
}

function initObdPinout() {
  const topRow = document.getElementById('obdRowTop');
  const botRow = document.getElementById('obdRowBottom');
  if (!topRow || !botRow) return;

  topRow.innerHTML = '';
  botRow.innerHTML = '';

  OBD_PINS_DATA.forEach((item) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `obd-pin-btn grp-${item.group}`;
    btn.dataset.pin = item.pin;
    btn.dataset.group = item.group;
    btn.innerHTML = `<span class="pin-num">${item.pin}</span><span class="pin-tag">${item.short}</span>`;
    btn.addEventListener('click', () => selectObdPin(item.pin));

    if (item.pin <= 8) topRow.appendChild(btn);
    else botRow.appendChild(btn);
  });

  // Фильтры групп пинов
  document.querySelectorAll('#pinGroupBtns .btn-mini').forEach((fBtn) => {
    fBtn.addEventListener('click', () => {
      document.querySelectorAll('#pinGroupBtns .btn-mini').forEach((b) => b.classList.remove('active', 'btn-primary'));
      fBtn.classList.add('active', 'btn-primary');
      const grp = fBtn.dataset.group;

      document.querySelectorAll('.obd-pin-btn').forEach((pBtn) => {
        const match = grp === 'all' || pBtn.dataset.group === grp;
        pBtn.classList.toggle('dimmed', !match);
      });
    });
  });

  // По умолчанию выделяем Pin 6 (CAN-H)
  selectObdPin(6);
}

function renderWikiArticles(filterCat = 'all', searchQuery = '') {
  const grid = document.getElementById('wikiArticlesGrid');
  if (!grid) return;

  const q = searchQuery.trim().toLowerCase();
  grid.innerHTML = '';

  const filtered = WIKI_ARTICLES.filter((art) => {
    const matchCat = filterCat === 'all' || art.category === filterCat;
    const matchQuery = !q ||
      art.title.toLowerCase().includes(q) ||
      art.summary.toLowerCase().includes(q) ||
      art.badge.toLowerCase().includes(q) ||
      art.body.toLowerCase().includes(q);
    return matchCat && matchQuery;
  });

  if (filtered.length === 0) {
    grid.innerHTML = '<div class="card"><p class="muted">По вашему запросу статьи не найдены. Попробуйте изменить фильтр или поисковый запрос.</p></div>';
    return;
  }

  filtered.forEach((art) => {
    const card = document.createElement('article');
    card.className = 'card wiki-card';

    card.innerHTML = `
      <div class="card-head" style="margin-bottom: 8px;">
        <span class="pill">${art.badge}</span>
      </div>
      <h3 style="margin: 0 0 6px 0; font-size: 16px;">${art.title}</h3>
      <p class="muted" style="font-size: 13px; margin-bottom: 12px;">${art.summary}</p>
      <div class="wiki-body">${art.body}</div>
      <div class="wiki-actions"></div>
    `;

        const actionsBox = card.querySelector('.wiki-actions');
    (art.actions || []).forEach((act) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = act.type === 'stand' ? 'btn-primary btn-mini' : 'btn-mini';
      btn.textContent = act.label;

      btn.addEventListener('click', () => {
        if (act.type === 'stand') {
          // Переключаемся на стенд и выполняем команду
          document.querySelector('.nav-btn[data-tab="simulator"]')?.click();
          setTimeout(() => {
            if (typeof executeBusCommand === 'function') {
              executeBusCommand(act.cmd);
            }
          }, 120);
        } else if (act.type === 'parse') {
          // Переключаемся в парсер и разбираем пример
          document.querySelector('.nav-btn[data-tab="parser"]')?.click();
          setTimeout(() => {
            const input = document.getElementById('parserHexInput');
            if (input) input.value = act.hex;
            if (typeof runHexParser === 'function') {
              runHexParser();
            }
          }, 120);
        }
      });

      actionsBox.appendChild(btn);
    });

    grid.appendChild(card);
  });
}

function initWiki() {
  initObdPinout();
  let currentCat = 'all';
  let currentSearch = '';

  document.querySelectorAll('.wiki-chip[data-cat]').forEach((chip) => {
    chip.addEventListener('click', () => {
      document.querySelectorAll('.wiki-chip').forEach((c) => c.classList.remove('active'));
      chip.classList.add('active');
      currentCat = chip.dataset.cat;
      renderWikiArticles(currentCat, currentSearch);
    });
  });

  document.getElementById('wikiSearchInput')?.addEventListener('input', (e) => {
    currentSearch = e.target.value;
    renderWikiArticles(currentCat, currentSearch);
  });

  renderWikiArticles();
}

initWiki();
