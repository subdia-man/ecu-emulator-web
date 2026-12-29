// ==========================================
// МОДУЛЬ "ЖИВАЯ БАЗА ЗНАНИЙ ПО ПРОТОКОЛАМ" (RU / EN)
// ==========================================

function isWikiEn() {
  return document.documentElement.lang === 'en' || localStorage.getItem('ecu_lang') === 'en';
}

const WIKI_ARTICLES = [
  {
    id: 'can-basics',
    category: 'can',
    badge: 'ISO 11898 • CAN 2.0B',
    titleRu: 'Физический уровень CAN-шины и адресация ЭБУ',
    titleEn: 'CAN Bus Physical Layer & ECU Addressing',
    summaryRu: 'Дифференциальная пара CAN-High / CAN-Low, терминаторы 120 Ом и логика арбитража идентификаторов 11-bit и 29-bit.',
    summaryEn: 'Differential CAN-High / CAN-Low pair, 120 Ω terminators, and 11-bit / 29-bit identifier arbitration logic.',
    bodyRu: `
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
    bodyEn: `
      <p>High-Speed diagnostic CAN (<strong>HS-CAN, 500 kbps</strong>) uses a twisted pair (pins <strong>6 — CAN-H</strong> and <strong>14 — CAN-L</strong> on the OBD-II connector). Two <strong>120 Ω</strong> terminating resistors are installed at both ends of the bus (total unpowered resistance — <strong>60 Ω</strong>).</p>
      <ul>
        <li><strong>Functional Broadcast:</strong> <code>0x7DF</code> — scan tool queries all modules simultaneously (standard for basic OBD-II).</li>
        <li><strong>Physical Addressing (1-to-1):</strong> request goes to module ID, response returns at ID <code>+0x08</code>:</li>
        <li><code>0x7E0 → 0x7E8</code> — Engine Control Module (ECM)</li>
        <li><code>0x7E1 → 0x7E9</code> — Transmission Control Module (TCM)</li>
        <li><code>0x760 → 0x768</code> — Brake System (ABS / ESP)</li>
        <li><code>0x720 → 0x728</code> — Body Control / Instrument Cluster (BCM / IPC)</li>
      </ul>
    `,
    actions: [
      { type: 'stand', labelRu: '▶️ Отправить 01 0C на стенд', labelEn: '▶️ Send 01 0C to Bench', cmd: '01 0C' },
      { type: 'parse', labelRu: '🔍 Разобрать кадр 7DF → 7E8', labelEn: '🔍 Decode 7DF → 7E8 Frame', hex: '7DF: 02 01 0C 00 00 00 00 00\n7E8: 04 41 0C 0C D0 00 00 00' }
    ]
  },
  {
    id: 'isotp-transport',
    category: 'isotp',
    badge: 'ISO 15765-2 • ISO-TP',
    titleRu: 'Транспортный протокол ISO-TP и многокадровые посылки',
    titleEn: 'ISO-TP Transport Protocol & Multi-Frame Transfers',
    summaryRu: 'Как передать VIN (17 байт) или прошивку поверх классического CAN-кадра, вмещающего максимум 8 байт.',
    summaryEn: 'How to transmit a 17-byte VIN or firmware blocks over classic 8-byte CAN frames.',
    bodyRu: `
      <p>Классический кадр CAN 2.0 вмещает только <strong>8 байт</strong>. Чтобы передать длинные данные (VIN-номер, список из десятка ошибок или дамп памяти), используется транспортный уровень <strong>ISO-TP</strong>. Тип кадра кодируется в старшем полубайте первого байта (<strong>PCI</strong>):</p>
      <ul>
        <li><code>0x</code> — <strong>Single Frame (SF):</strong> одиночный кадр, <code>x</code> = длина данных (1..7 байт).</li>
        <li><code>1x xx</code> — <strong>First Frame (FF):</strong> первый кадр длинной посылки, <code>xxx</code> = общая длина сообщения (до 4095 байт).</li>
        <li><code>30 00 00</code> — <strong>Flow Control (FC):</strong> ответ приёмника «Готов принимать оставшиеся кадры без задержки».</li>
        <li><code>21, 22... 2F</code> — <strong>Consecutive Frames (CF):</strong> последующие кадры с порядковым номером <code>1..F</code>.</li>
      </ul>
    `,
    bodyEn: `
      <p>A classic CAN 2.0 frame carries at most <strong>8 bytes</strong>. To transfer longer payloads (VIN, DTC lists, memory dumps), <strong>ISO-TP</strong> encodes the frame type in the upper nibble of the first byte (<strong>PCI</strong>):</p>
      <ul>
        <li><code>0x</code> — <strong>Single Frame (SF):</strong> single frame, <code>x</code> = payload length (1..7 bytes).</li>
        <li><code>1x xx</code> — <strong>First Frame (FF):</strong> first frame of a multi-frame transfer, <code>xxx</code> = total byte length (up to 4095 bytes).</li>
        <li><code>30 00 00</code> — <strong>Flow Control (FC):</strong> receiver reply "Clear to send remaining frames without delay".</li>
        <li><code>21, 22... 2F</code> — <strong>Consecutive Frames (CF):</strong> subsequent frames with sequence index <code>1..F</code>.</li>
      </ul>
    `,
    actions: [
      { type: 'stand', labelRu: '▶️ Запросить VIN (09 02) на стенде', labelEn: '▶️ Request VIN (09 02) on Bench', cmd: '09 02' },
      { type: 'parse', labelRu: '🔍 Разобрать многокадровый VIN', labelEn: '🔍 Decode Multi-Frame VIN', hex: '7E0: 03 22 F1 90 00 00 00 00\n7E8: 10 14 62 F1 90 58 54 41\n7E0: 30 00 00 00 00 00 00 00\n7E8: 21 32 31 39 30 30 30 30' }
    ]
  },
  {
    id: 'obd2-modes',
    category: 'obd',
    badge: 'SAE J1979 • ISO 15031-5',
    titleRu: 'Стандартные режимы (Services) OBD-II от 0x01 до 0x0A',
    titleEn: 'Standard OBD-II Services (Modes 0x01 to 0x0A)',
    summaryRu: 'Универсальный экологический протокол, обязательный для всех легковых автомобилей: живые PID, стоп-кадры и сброс Check Engine.',
    summaryEn: 'Mandatory emissions diagnostic protocol for passenger vehicles: live PIDs, freeze frames, and clearing Check Engine.',
    bodyRu: `
      <p>В протоколе OBD-II положительный ответ ЭБУ всегда формируется прибавлением <strong>0x40</strong> к байту запрошенного сервиса (например, запрос <code>01</code> → ответ <code>41</code>, запрос <code>03</code> → ответ <code>43</code>):</p>
      <ul>
        <li><code>0x01</code> — Текущие параметры работы двигателя (RPM <code>0C</code>, ECT <code>05</code>, STFT <code>06</code>, MAP <code>0B</code>).</li>
        <li><code>0x02</code> — Freeze Frame (стоп-кадр параметров в момент возникновения неисправности).</li>
        <li><code>0x03</code> — Чтение подтверждённых (Stored) кодов неисправностей DTC.</li>
        <li><code>0x04</code> — Очистка DTC, стоп-кадра и сброс топливных адаптаций.</li>
        <li><code>0x09</code> — Чтение VIN (PID <code>02</code>) и калибровочных ID прошивки (CVN).</li>
      </ul>
    `,
    bodyEn: `
      <p>In OBD-II, a positive ECU response adds <strong>0x40</strong> to the requested service ID (e.g. request <code>01</code> → response <code>41</code>, request <code>03</code> → response <code>43</code>):</p>
      <ul>
        <li><code>0x01</code> — Show Current Powertrain Data (RPM <code>0C</code>, ECT <code>05</code>, STFT <code>06</code>, MAP <code>0B</code>).</li>
        <li><code>0x02</code> — Freeze Frame Data captured at the moment a fault occurred.</li>
        <li><code>0x03</code> — Show Stored Diagnostic Trouble Codes (DTCs).</li>
        <li><code>0x04</code> — Clear DTCs, freeze frame, and fuel trim adaptations.</li>
        <li><code>0x09</code> — Request Vehicle Information: VIN (PID <code>02</code>) and Calibration Verification Numbers (CVN).</li>
      </ul>
    `,
    actions: [
      { type: 'stand', labelRu: '▶️ Прочитать DTC (03) на стенде', labelEn: '▶️ Read DTCs (03) on Bench', cmd: '03' },
      { type: 'stand', labelRu: '🧹 Сбросить DTC (04) на стенде', labelEn: '🧹 Clear DTCs (04) on Bench', cmd: '04' }
    ]
  },
  {
    id: 'uds-overview',
    category: 'uds',
    badge: 'ISO 14229-1 • UDS',
    titleRu: 'Unified Diagnostic Services (UDS): Сессии, DID и SecurityAccess',
    titleEn: 'Unified Diagnostic Services (UDS): Sessions, DIDs & SecurityAccess',
    summaryRu: 'Профессиональный дилерский и инженерный протокол для кодирования, адаптаций и репрограмминга любых блоков авто.',
    summaryEn: 'OEM engineering protocol for coding, adaptations, actuator tests, and ECU reflashing across all vehicle modules.',
    bodyRu: `
      <p>В отличие от OBD-II (который видит только базовые параметры мотора), <strong>UDS</strong> работает со всеми блоками автомобиля и использует 2-байтные идентификаторы параметров (<strong>DID</strong>):</p>
      <ul>
        <li><code>0x10</code> (DiagnosticSessionControl) — перевод блока из стандартной сессии (<code>01</code>) в расширенную (<code>03</code>) или режим программирования (<code>02</code>).</li>
        <li><code>0x22</code> (ReadDataByIdentifier) — чтение любых заводских параметров (например, <code>F190</code> — VIN, <code>1104</code> — температура АКПП).</li>
        <li><code>0x27</code> (SecurityAccess) — криптографическая разблокировка блока по алгоритму <em>Seed &amp; Key</em> перед записью или чип-тюнингом.</li>
        <li><code>0x31</code> (RoutineControl) — запуск сервисных процедур (прокачка ABS, адаптация точки схватывания робота, прожиг сажевого фильтра).</li>
      </ul>
    `,
        bodyEn: `
      <p>Unlike OBD-II (limited to basic powertrain emissions data), <strong>UDS</strong> communicates with every module in the vehicle using 2-byte Data Identifiers (<strong>DID</strong>):</p>
      <ul>
        <li><code>0x10</code> (DiagnosticSessionControl) — switch from default session (<code>01</code>) to extended (<code>03</code>) or programming mode (<code>02</code>).</li>
        <li><code>0x22</code> (ReadDataByIdentifier) — read OEM parameters (e.g. <code>F190</code> — VIN, <code>1104</code> — ATF oil temperature).</li>
        <li><code>0x27</code> (SecurityAccess) — cryptographic unlocking via <em>Seed &amp; Key</em> challenge before coding or flashing.</li>
        <li><code>0x31</code> (RoutineControl) — execute service routines (ABS bleeding, clutch kiss-point adaptation, DPF regeneration).</li>
      </ul>
    `,
    actions: [
      { type: 'parse', labelRu: '🔍 Разобрать UDS Seed/Key (0x27)', labelEn: '🔍 Decode UDS Seed/Key (0x27)', hex: '7E0: 02 27 01 00 00 00 00 00\n7E8: 06 67 01 4A 9F 12 C8 00' }
    ]
  },
  {
    id: 'uds-nrc',
    category: 'uds',
    badge: 'ISO 14229 • Ошибки протокола',
    titleRu: 'Отрицательные ответы 0x7F и расшифровка кодов NRC',
    titleEn: 'Negative Responses (0x7F) & NRC Code Reference',
    summaryRu: 'Почему ЭБУ отвечает кадром вида 7F 2E 33 или 7F 31 22 вместо выполнения команды.',
    summaryEn: 'Why an ECU replies with frames like 7F 2E 33 or 7F 31 22 instead of executing a request.',
    bodyRu: `
      <p>Если блок управления не может выполнить запрос, он возвращает кадр с первым байтом <strong>0x7F</strong>, вторым байтом — кодом отклонённого сервиса, и третьим байтом — <strong>NRC (Negative Response Code)</strong>:</p>
      <ul>
        <li><code>0x11</code> (serviceNotSupported) — блок вообще не поддерживает этот сервис.</li>
        <li><code>0x22</code> (conditionsNotCorrect) — не соблюдены условия (например, попытка адаптации при заведённом моторе или нажатой педали тормоза).</li>
        <li><code>0x31</code> (requestOutOfRange) — такого DID не существует в этом блоке.</li>
        <li><code>0x33</code> (securityAccessDenied) — закрытый доступ: сначала нужно пройти авторизацию <code>0x27</code>.</li>
        <li><code>0x78</code> (ResponsePending) — «Запрос принят, блок занят записью во Flash, подождите» (не является ошибкой!).</li>
      </ul>
    `,
    bodyEn: `
      <p>When a control module cannot execute a command, it replies with <strong>0x7F</strong>, followed by the rejected Service ID and an <strong>NRC (Negative Response Code)</strong>:</p>
      <ul>
        <li><code>0x11</code> (serviceNotSupported) — the ECU does not support this service.</li>
        <li><code>0x22</code> (conditionsNotCorrect) — preconditions not met (e.g. engine running or vehicle moving).</li>
        <li><code>0x31</code> (requestOutOfRange) — requested DID or parameter does not exist in this ECU.</li>
        <li><code>0x33</code> (securityAccessDenied) — locked: authenticate via <code>0x27</code> Seed/Key first.</li>
        <li><code>0x78</code> (ResponsePending) — "Request accepted, ECU is busy writing Flash, please wait" (not an error!).</li>
      </ul>
    `,
    actions: [
      { type: 'parse', labelRu: '🔍 Разобрать ответ 7F 2E 33 в парсере', labelEn: '🔍 Decode 7F 2E 33 in Parser', hex: '7E0: 05 2E F1 90 58 54 00 00\n7E8: 03 7F 2E 33 00 00 00 00' }
    ]
  },
  {
    id: 'kline-j1939',
    category: 'legacy',
    badge: 'ISO 9141-2 • KWP2000 • SAE J1939',
    titleRu: 'K-Line (старые авто) и SAE J1939 (грузовой транспорт и спецтехника)',
    titleEn: 'K-Line (Legacy Vehicles) & SAE J1939 (Heavy-Duty Trucks)',
    summaryRu: 'Особенности однопроводной линии K-Line на 10.4 кбод и 29-битных PGN/SPN пакетов в коммерческом транспорте.',
    summaryEn: 'Single-wire 10.4 kbaud K-Line initialization and 29-bit PGN/SPN broadcasting in commercial vehicles.',
    bodyRu: `
      <p>Помимо легкового CAN, в диагностике широко применяются ещё два стандарта, которые также поддерживаются архитектурой вашего стенда:</p>
      <ul>
        <li><strong>K-Line (Контакт 7 DLC):</strong> однопроводная шина с уровнями 0..12 В на скорости <strong>10 400 бод</strong>. Требует процедуры инициализации (<em>5-baud init</em> или <em>Fast Init</em> в KWP2000) перед началом обмена.</li>
        <li><strong>SAE J1939 (Грузовики, автобусы, тракторы):</strong> работает поверх 29-битного CAN (250 или 500 кбит/с). Вместо привычных PID используются <strong>PGN</strong> (Parameter Group Number) и <strong>SPN</strong> (Suspect Parameter Number), а данные передаются широковещательно без запроса.</li>
      </ul>
    `,
    bodyEn: `
      <p>In addition to passenger CAN, two other standards are widely used in automotive diagnostics and supported by your bench:</p>
      <ul>
        <li><strong>K-Line (DLC Pin 7):</strong> single-wire 0..12 V bus at <strong>10,400 baud</strong>. Requires <em>5-baud init</em> or <em>Fast Init</em> (KWP2000) before data exchange.</li>
        <li><strong>SAE J1939 (Trucks, Buses, Machinery):</strong> runs over 29-bit CAN (250 or 500 kbps) using <strong>PGN</strong> (Parameter Group Number) and <strong>SPN</strong> (Suspect Parameter Number) broadcasts.</li>
      </ul>
    `,
    actions: [
      { type: 'stand', labelRu: '▶️ Проверить протокол ELM (ATDP)', labelEn: '▶️ Check ELM Protocol (ATDP)', cmd: 'ATDP' }
    ]
  }
];

// ==========================================
// ИНТЕРАКТИВНАЯ РАСПИНОВКА РАЗЪЁМА OBD-II (RU / EN)
// ==========================================
const OBD_PINS_DATA = [
  {
    pin: 1, short: 'OEM', group: 'oem',
    titleRu: 'Pin 1 — На усмотрение производителя (OEM)',
    titleEn: 'Pin 1 — Manufacturer Discretion (OEM)',
    voltageRu: 'Зависит от марки (0..12 В)',
    voltageEn: 'Brand dependent (0..12 V)',
    descRu: 'Используется производителями для доп. шин: например, SW-CAN (GM), зажигание IGN (VAG/BMW) или диагностика ABS/SRS на старых авто.',
    descEn: 'Used by OEMs for auxiliary buses: e.g. SW-CAN (GM), ignition sense IGN (VAG/BMW), or ABS/SRS diagnostics on older cars.'
  },
  {
    pin: 2, short: 'J1850+', group: 'j1850',
    titleRu: 'Pin 2 — SAE J1850 Bus+ (PWM / VPW)',
    titleEn: 'Pin 2 — SAE J1850 Bus+ (PWM / VPW)',
    voltageRu: 'PWM: 0..5 В | VPW: 0..7 В',
    voltageEn: 'PWM: 0..5 V | VPW: 0..7 V',
    descRu: 'Линия данных старых американских протоколов: J1850 PWM (Ford, 41.6 кбод) и J1850 VPW (GM / Chrysler, 10.4 кбод).',
    descEn: 'Data line for legacy US protocols: J1850 PWM (Ford, 41.6 kbaud) and J1850 VPW (GM / Chrysler, 10.4 kbaud).'
  },
  {
    pin: 3, short: 'OEM', group: 'oem',
    titleRu: 'Pin 3 — На усмотрение производителя (OEM)',
    titleEn: 'Pin 3 — Manufacturer Discretion (OEM)',
    voltageRu: 'Зависит от марки',
    voltageEn: 'Brand dependent',
    descRu: 'Часто задействован под вторую CAN-шину (MS-CAN High у Ford/Mazda, 125 кбит/с) или диагностику кузовных блоков.',
    descEn: 'Often used for a secondary CAN bus (MS-CAN High on Ford/Mazda, 125 kbps) or body control modules.'
  },
  {
    pin: 4, short: 'GND-C', group: 'power',
    titleRu: 'Pin 4 — Масса кузова (Chassis Ground)',
    titleEn: 'Pin 4 — Chassis Ground',
    voltageRu: '0 В (Минус АКБ / Кузов)',
    voltageEn: '0 V (Battery Negative / Chassis)',
    descRu: 'Силовая масса автомобиля. Перед подключением сканера убедитесь в надёжном контакте с минусовой клеммой АКБ.',
    descEn: 'Vehicle power ground. Ensure a solid connection to battery negative before plugging in a scan tool.'
  },
  {
    pin: 5, short: 'GND-S', group: 'power',
    titleRu: 'Pin 5 — Сигнальная масса (Signal Ground)',
    titleEn: 'Pin 5 — Signal Ground',
    voltageRu: '0 В (Опорный ноль ЭБУ)',
    voltageEn: '0 V (ECU Reference Zero)',
    descRu: 'Опорная сигнальная земля для приёмопередатчиков CAN и K-Line. В исправной проводке звонится накоротко с Pin 4.',
    descEn: 'Reference signal ground for CAN and K-Line transceivers. Should have near-zero continuity to Pin 4.'
  },
  {
    pin: 6, short: 'CAN-H', group: 'can',
    titleRu: 'Pin 6 — CAN High (ISO 15765-4)',
    titleEn: 'Pin 6 — CAN High (ISO 15765-4)',
    voltageRu: 'Рецессивный ~2.5 В, доминантный ~3.5 В',
    voltageEn: 'Recessive ~2.5 V, Dominant ~3.5 V',
    descRu: 'Высокий провод диагностической шины HS-CAN (500 кбит/с). Сопротивление между Pin 6 и Pin 14 при выключенном зажигании ~60 Ом.',
    descEn: 'High wire of diagnostic HS-CAN bus (500 kbps). Resistance between Pin 6 and Pin 14 with ignition off should be ~60 Ω.'
  },
  {
    pin: 7, short: 'K-LINE', group: 'kline',
    titleRu: 'Pin 7 — K-Line (ISO 9141-2 / KWP2000)',
    titleEn: 'Pin 7 — K-Line (ISO 9141-2 / KWP2000)',
    voltageRu: 'Подтяжка ~12 В (обмен 0..12 В)',
    voltageEn: 'Pull-up ~12 V (swing 0..12 V)',
    descRu: 'Основная двунаправленная линия диагностики (10.4 кбод) для автомобилей до ~2008 года и отечественных ЭБУ (Январь, М73, М74, Bosch M7.9.7).',
    descEn: 'Primary bidirectional diagnostic line (10.4 kbaud) for pre-2008 vehicles and legacy ECUs (Janvar, M73, M74, Bosch M7.9.7).'
  },
  {
    pin: 8, short: 'OEM', group: 'oem',
    titleRu: 'Pin 8 — На усмотрение производителя (OEM)',
    titleEn: 'Pin 8 — Manufacturer Discretion (OEM)',
    voltageRu: 'Зависит от марки',
    voltageEn: 'Brand dependent',
    descRu: 'На многих авто (Renault, Nissan, BMW) сюда выводится сигнал наличия зажигания (+12 В IGN) или доп. K-Line.',
    descEn: 'On many vehicles (Renault, Nissan, BMW), carries ignition sense (+12 V IGN) or an auxiliary K-Line.'
  },
   {
    pin: 9, short: 'OEM', group: 'oem',
    titleRu: 'Pin 9 — На усмотрение производителя (OEM)',
    titleEn: 'Pin 9 — Manufacturer Discretion (OEM)',
    voltageRu: 'Зависит от марки',
    voltageEn: 'Brand dependent',
    descRu: 'Резервный контакт производителя (напр., линия тахометра или спец. шина диагностики на ранних моделях).',
    descEn: 'Reserved OEM pin (e.g. tachometer pulse or proprietary diagnostic bus on earlier models).'
  },
  {
    pin: 10, short: 'J1850-', group: 'j1850',
    titleRu: 'Pin 10 — SAE J1850 Bus- (только PWM)',
    titleEn: 'Pin 10 — SAE J1850 Bus- (PWM only)',
    voltageRu: 'Дифференциальный 0..5 В',
    voltageEn: 'Differential 0..5 V',
    descRu: 'Инверсный провод дифференциальной пары протокола Ford SAE J1850 PWM. В протоколе VPW не используется.',
    descEn: 'Inverted wire of Ford SAE J1850 PWM differential pair. Not used in VPW mode.'
  },
  {
    pin: 11, short: 'OEM', group: 'oem',
    titleRu: 'Pin 11 — На усмотрение производителя (OEM)',
    titleEn: 'Pin 11 — Manufacturer Discretion (OEM)',
    voltageRu: 'Зависит от марки',
    voltageEn: 'Brand dependent',
    descRu: 'Часто используется как MS-CAN Low (Ford/Mazda) или линия диагностики АКПП/иммобилайзера.',
    descEn: 'Commonly used as MS-CAN Low (Ford/Mazda) or TCM/immobilizer diagnostic line.'
  },
  {
    pin: 12, short: 'OEM', group: 'oem',
    titleRu: 'Pin 12 — На усмотрение производителя (OEM)',
    titleEn: 'Pin 12 — Manufacturer Discretion (OEM)',
    voltageRu: 'Зависит от марки',
    voltageEn: 'Brand dependent',
    descRu: 'Дополнительная K-Line для блоков ABS, Airbag или электроусилителя руля на ряде европейских и азиатских моделей.',
    descEn: 'Auxiliary K-Line for ABS, Airbag, or EPS modules on several European and Asian models.'
  },
  {
    pin: 13, short: 'OEM', group: 'oem',
    titleRu: 'Pin 13 — На усмотрение производителя (OEM)',
    titleEn: 'Pin 13 — Manufacturer Discretion (OEM)',
    voltageRu: 'Зависит от марки',
    voltageEn: 'Brand dependent',
    descRu: 'В некоторых авто (Toyota/Lexus) замыкание Pin 13 и Pin 4 запускает режим самодиагностики и калибровки датчика рыскания.',
    descEn: 'On some vehicles (Toyota/Lexus), bridging Pin 13 to Pin 4 triggers flash-code self-diagnostics and yaw-rate calibration.'
  },
  {
    pin: 14, short: 'CAN-L', group: 'can',
    titleRu: 'Pin 14 — CAN Low (ISO 15765-4)',
    titleEn: 'Pin 14 — CAN Low (ISO 15765-4)',
    voltageRu: 'Рецессивный ~2.5 В, доминантный ~1.5 В',
    voltageEn: 'Recessive ~2.5 V, Dominant ~1.5 V',
    descRu: 'Низкий провод дифференциальной витой пары HS-CAN. При передаче данных напряжение проседает с 2.5 В до 1.5 В зеркально Pin 6.',
    descEn: 'Low wire of diagnostic HS-CAN twisted pair. Drops from 2.5 V to 1.5 V during transmission, mirroring Pin 6.'
  },
  {
    pin: 15, short: 'L-LINE', group: 'kline',
    titleRu: 'Pin 15 — L-Line (ISO 9141-2 / KWP2000)',
    titleEn: 'Pin 15 — L-Line (ISO 9141-2 / KWP2000)',
    voltageRu: '0..12 В (однонаправленная)',
    voltageEn: '0..12 V (unidirectional)',
    descRu: 'Линия пробуждения (инициализации) старых ЭБУ при 5-baud init. В современных авто с Fast Init почти не используется.',
    descEn: 'Wake-up (initialization) line for legacy ECUs during 5-baud init. Rarely used on modern Fast-Init vehicles.'
  },
  {
    pin: 16, short: 'BAT +12', group: 'power',
    titleRu: 'Pin 16 — Питание АКБ (+12 В / +24 В)',
    titleEn: 'Pin 16 — Battery Power (+12 V / +24 V)',
    voltageRu: 'Постоянный плюс АКБ (12.0–14.5 В)',
    voltageEn: 'Constant battery positive (12.0–14.5 V)',
    descRu: 'Постоянное питание от аккумулятора через отдельный предохранитель (обычно 7.5–10 А). Присутствует даже при выключенном зажигании.',
    descEn: 'Constant battery power protected by a dedicated fuse (typically 7.5–10 A). Present even with ignition off.'
  }
];

let selectedObdPinNum = 6;

function selectObdPin(pinNum) {
  selectedObdPinNum = pinNum;
  const info = OBD_PINS_DATA.find((p) => p.pin === pinNum);
  if (!info) return;

  const en = isWikiEn();

  document.querySelectorAll('.obd-pin-btn').forEach((btn) => {
    btn.classList.toggle('selected', Number(btn.dataset.pin) === pinNum);
  });

  document.getElementById('pinInspTitle').textContent = en ? info.titleEn : info.titleRu;
  document.getElementById('pinInspBadge').textContent = info.short;
  document.getElementById('pinInspVoltage').textContent = en
    ? `Signal level: ${info.voltageEn}`
    : `Уровень сигнала: ${info.voltageRu}`;
  document.getElementById('pinInspDesc').textContent = en ? info.descEn : info.descRu;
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

  selectObdPin(6);
}

function renderWikiArticles(filterCat = 'all', searchQuery = '') {
  const grid = document.getElementById('wikiArticlesGrid');
  if (!grid) return;

  const en = isWikiEn();
  const q = searchQuery.trim().toLowerCase();
  grid.innerHTML = '';

  const filtered = WIKI_ARTICLES.filter((art) => {
    const title = en ? art.titleEn : art.titleRu;
    const summary = en ? art.summaryEn : art.summaryRu;
    const body = en ? art.bodyEn : art.bodyRu;

    const matchCat = filterCat === 'all' || art.category === filterCat;
    const matchQuery = !q ||
      title.toLowerCase().includes(q) ||
      summary.toLowerCase().includes(q) ||
      art.badge.toLowerCase().includes(q) ||
      body.toLowerCase().includes(q);
    return matchCat && matchQuery;
  });

  if (filtered.length === 0) {
    grid.innerHTML = `<div class="card"><p class="muted">${
      en
        ? 'No articles found matching your query. Try changing the filter or search terms.'
        : 'По вашему запросу статьи не найдены. Попробуйте изменить фильтр или поисковый запрос.'
    }</p></div>`;
    return;
  }

  filtered.forEach((art) => {
    const card = document.createElement('article');
    card.className = 'card wiki-card';

    const title = en ? art.titleEn : art.titleRu;
    const summary = en ? art.summaryEn : art.summaryRu;
    const body = en ? art.bodyEn : art.bodyRu;

    card.innerHTML = `
      <div class="card-head" style="margin-bottom: 8px;">
        <span class="pill">${art.badge}</span>
      </div>
      <h3 style="margin: 0 0 6px 0; font-size: 16px;">${title}</h3>
      <p class="muted" style="font-size: 13px; margin-bottom: 12px;">${summary}</p>
      <div class="wiki-body">${body}</div>
      <div class="wiki-actions"></div>
    `;

    const actionsBox = card.querySelector('.wiki-actions');
    (art.actions || []).forEach((act) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = act.type === 'stand' ? 'btn-primary btn-mini' : 'btn-mini';
      btn.textContent = en ? act.labelEn : act.labelRu;

      btn.addEventListener('click', () => {
        if (act.type === 'stand') {
          document.querySelector('.nav-btn[data-tab="simulator"]')?.click();
          setTimeout(() => {
            if (typeof executeBusCommand === 'function') {
              executeBusCommand(act.cmd);
            }
          }, 120);
        } else if (act.type === 'parse') {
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

  window.addEventListener('langChanged', () => {
    selectObdPin(selectedObdPinNum);
    renderWikiArticles(currentCat, currentSearch);
  });

  renderWikiArticles();
}

initWiki();