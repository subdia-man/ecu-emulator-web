// ==========================================
// ПОЛНЫЙ ДВИЖОК ЛОКАЛИЗАЦИИ ПОРТАЛА (RU / EN)
// ==========================================
const RU_TO_EN_MAP = new Map([
  // Навигация и общие кнопки
  ['🎛️ Виртуальный стенд', '🎛️ Virtual Bench'],
  ['🔧 Виртуальный гараж', '🔧 Virtual Garage'],
  ['🔍 Парсер CAN / UDS', '🔍 CAN / UDS Parser'],
  ['📁 Библиотека профилей', '📁 Profile Library'],
  ['📚 База знаний', '📚 Knowledge Base'],
  ['⚙️ О системе', '⚙️ About System'],
  ['⚙️ О системе и протоколе', '⚙️ About System & Protocol'],
  ['⏸ Пауза', '⏸ Pause'],
  ['▶ Старт', '▶ Start'],
  ['🗑 Очистить', '🗑 Clear'],
  ['🗑 Сброс', '🗑 Reset'],
  ['Отправить ↵', 'Send ↵'],

  // Вкладка 1: Виртуальный стенд
  ['Интерактивный цифровой двойник ECU Emulator HW', 'Interactive Digital Twin of ECU Emulator HW'],
  ['⚡ Квест: Сымитировать поломку', '⚡ Quest: Simulate Fault'],
  ['💾 Скачать JSON для Studio', '💾 Download JSON for Studio'],
  ['🎚️ Быстрая регулировка PID (Service 01)', '🎚️ Quick PID Adjustment (Service 01)'],
  ['Подсказка: Можно также управлять с клавиатуры ПК — стрелки', 'Tip: You can also control using PC keyboard — arrow keys'],
  ['🧠 Бортовой ИИ-диагност (TinyML ESP32-S3)', '🧠 Onboard AI Diagnostician (TinyML ESP32-S3)'],
  ['✅ Двигатель работает в штатном режиме', '✅ Engine operating normally'],
  ['Активные DTC: нет', 'Active DTCs: none'],
  ['📡 Монитор шины ISO-TP (CAN 500 кбит/с & ELM327)', '📡 ISO-TP Bus Monitor (CAN 500 kbps & ELM327)'],
  ['🔌 Подключить USB', '🔌 Connect USB'],
  ['🟢 USB Подключен', '🟢 USB Connected'],
  ['🌐 Удалённый стенд', '🌐 Remote Bench'],
  ['🟣 Стенд подключен', '🟣 Bench Connected'],
  ['Раздавать USB в сеть', 'Share USB over Network'],
  ['Все кадры', 'All frames'],
  ['Только ручные', 'Manual only'],
  ['DTC / Ошибки', 'DTC / Errors'],
  ['Быстрые команды:', 'Quick commands:'],
  ['📈 Осциллограф / Мотор-тестер (Live PIDs)', '📈 Oscilloscope / Motor Tester (Live PIDs)'],

  // Названия PID и единицы
  ['RPM (Обороты)', 'RPM (Engine Speed)'],
  ['Скорость', 'Vehicle Speed'],
  ['Темп. ОЖ (ECT)', 'Coolant Temp (ECT)'],
  ['Нагрузка ДВС', 'Engine Load'],
  ['Давление MAP', 'Manifold Pressure (MAP)'],
  ['Коррекция STFT1', 'Fuel Trim STFT1'],
  ['Давл. топлива', 'Fuel Rail Pressure'],
  ['Дроссель', 'Throttle Position'],
  ['об/мин', 'rpm'],
  ['об/м', 'rpm'],
  ['км/ч', 'km/h'],
  ['кПа', 'kPa'],
  ['Топливо:', 'Fuel:'],
  ['Нагр.:', 'Load:'],
  ['Дросс.:', 'Thr.:'],
  ['Скор.:', 'Speed:'],
  ['Обороты:', 'RPM:'],
  ['115200 бод', '115200 baud'],
  ['500000 бод', '500000 baud'],
  ['921600 бод', '921600 baud'],
  ['38400 бод (HC-06)', '38400 baud (HC-06)'],
  ['9600 бод', '9600 baud'],
  ['03 (Чтение DTC)', '03 (Read DTCs)'],
  ['04 (Сброс DTC)', '04 (Clear DTCs)'],

  // Вкладка 2: Виртуальный гараж
  ['🔧 Интерактивный гараж и физическая модель ДВС', '🔧 Interactive Garage & Engine Physics Model'],
  ['Кликайте по узлам двигателя на схеме, чтобы моделировать неисправности, менять детали и наблюдать реакцию ЭБУ.', 'Click on engine components to simulate faults, replace parts, and observe live ECU response.'],
  ['Нажимайте клавиши на клавиатуре корпуса (', 'Press keys on the hardware keypad ('],
  ['— навигация,', '— navigation,'],
  ['— выбор,', '— select,'],
  ['— назад,', '— back,'],
  ['— вброс DTC,', '— inject DTC,'],
  ['— динамика), меняйте параметры и скачивайте готовый профиль', '— dynamics), adjust parameters, and download a ready'],
  ['для загрузки в реальный прибор.', 'profile to flash into the real hardware.'],

  ['🎲 Режим экзамена (скрытая поломка)', '🎲 Exam Mode (Hidden Fault)'],
  ['✨ Капремонт (всё исправно)', '✨ Full Overhaul (All Healthy)'],
  ['⚙️ Схема узлов ДВС (кликните по детали для осмотра)', '⚙️ Engine Cutaway Diagram (click a part to inspect)'],
  ['Режим песочницы', 'Sandbox Mode'],
  ['Экзамен активен', 'Exam Active'],
  ['Поиск поломки', 'Fault Search'],
  ['Подсказка открыта', 'Hint Revealed'],
  ['🎉 Успешно решено!', '🎉 Solved!'],
  ['🔍 Выберите узел на схеме', '🔍 Select a component on the diagram'],
  ['Исправен', 'Healthy'],
  ['Требуется проверка', 'Inspection Needed'],
  ['Нажмите на любой блок на схеме двигателя слева (Впуск, Свеча, Топливо, Охлаждение или Выхлоп), чтобы провести дефектовку или внести неисправность.', 'Click any module on the engine diagram on the left (Intake, Ignition, Fuel, Cooling, or Exhaust) to inspect or inject a fault.'],
  ['Моделирование неисправности:', 'Simulate fault:'],
  ['🛠️ Заменить узел на новый (Ремонт)', '🛠️ Replace Part with New (Repair)'],
  ['🎓 Режим экзамена: Поиск неисправности', '🎓 Exam Mode: Fault Finding'],
  ['В процессе', 'In Progress'],
  ['🎛️ Открыть сканер на стенде', '🎛️ Open Scanner on Bench'],
  ['🏳️ Показать ответ', '🏳️ Show Answer'],
  ['📈 Мотор-тестер: реакция датчиков ДВС', '📈 Motor Tester: Engine Sensor Response'],
  ['ВПУСК', 'INTAKE'],
  ['ДМРВ / MAP', 'MAF / MAP'],
  ['СВЕЧА', 'IGNITION'],
  ['Катушка №1', 'Coil #1'],
  ['ТОПЛИВО', 'FUEL'],
  ['Рампа / Форс.', 'Rail / Inj.'],
  ['ОХЛАЖДЕНИЕ', 'COOLING'],
  ['Термостат / ДТОЖ', 'Thermostat / ECT'],
  ['ВЫХЛОП / O2', 'EXHAUST / O2'],
  ['Лямбда / Катал.', 'O2 / Catalyst'],
  ['ПОДСОС ВОЗДУХА!', 'VACUUM LEAK!'],

  // Вкладка 3: Парсер CAN / UDS
  ['🔍 Инженерный анализатор CAN / ISO-TP / UDS и мульти-ЭБУ', '🔍 Engineering CAN / ISO-TP / UDS Analyzer & Multi-ECU'],
  ['Побайтовая расшифровка сырых HEX-кадров (OBD-II & UDS ISO 14229) и эмуляция общения с блоками ДВС, АКПП, ABS/ESP и BCM.', 'Byte-by-byte decoding of raw HEX frames (OBD-II & UDS ISO 14229) and simulation of ECM, TCM, ABS/ESP, and BCM modules.'],
  ['📋 Пример ISO-TP (VIN)', '📋 ISO-TP Sample (VIN)'],
  ['⚠️ Пример ошибки (7F NRC)', '⚠️ Error Sample (7F NRC)'],
  ['🧬 Побайтовый декодер кадров (HEX / Лог шины)', '🧬 Byte-level Frame Decoder (HEX / Bus Log)'],
  ['🔍 Разобрать кадры', '🔍 Decode Frames'],
  ['🚘 Песочница блоков управления (UDS / OBD-II)', '🚘 ECU Module Sandbox (UDS / OBD-II)'],
  ['⚙️ ДВС (ECM)', '⚙️ Engine (ECM)'],
  ['🕹️ АКПП (TCM)', '🕹️ Trans. (TCM)'],
  ['🛑 ABS / ESP', '🛑 ABS / ESP'],
  ['💡 Кузов (BCM)', '💡 Body (BCM)'],
  ['Типовые диагностические запросы к выбранному блоку:', 'Typical diagnostic requests for selected module:'],
  ['Обмен с выбранным блоком (кликните по строке для разбора):', 'Module traffic (click a line to decode):'],  
  ['Поддерживаются префиксы CAN ID (', 'CAN ID prefixes ('],
  ['), пробелы и многострочные дампы.', '), spaces, and multi-line dumps are supported.'],

  // Вкладка 4: Библиотека профилей
  ['Облачный каталог конфигураций ЭБУ (Формат V2)', 'Cloud ECU Configuration Catalog (Format V2)'],
  ['Готовые слепки реальных автомобилей для загрузки в ECU Emulator Studio или мгновенного запуска на виртуальном стенде.', 'Ready-to-use snapshots of real vehicles for ECU Emulator Studio or instant launch on the virtual bench.'],
  ['⬆️ Загрузить свой .json', '⬆️ Upload custom .json'],
  ['▶️ Запустить на стенде', '▶️ Launch on Bench'],

  // Вкладка 5: База знаний и распиновка OBD-II
  ['📚 Интерактивная база знаний по автомобильным протоколам', '📚 Interactive Automotive Protocols Knowledge Base'],
  ['Справочник по CAN, ISO-TP, OBD-II, UDS (ISO 14229), K-Line и J1939 с возможностью мгновенного запуска команд на стенде или разбора в парсере.', 'Reference guide for CAN, ISO-TP, OBD-II, UDS (ISO 14229), K-Line, and J1939 with 1-click execution on the bench or parser.'],
  ['🔌 Интерактивная распиновка разъёма OBD-II (SAE J1962 / DLC 16-pin, вид со стороны авто)', '🔌 Interactive OBD-II Connector Pinout (SAE J1962 / DLC 16-pin, vehicle side)'],
  ['Все пины', 'All Pins'],
  ['Питание / GND (4, 5, 16)', 'Power / GND (4, 5, 16)'],
  ['Кликните по любому контакту (1–16) для просмотра уровней сигнала и правил проверки', 'Click any pin (1–16) to view signal levels and testing rules'],
  ['Все разделы', 'All Topics'],
  ['CAN & Физика шины', 'CAN & Bus Physics'],
  ['K-Line & J1939', 'K-Line & J1939'],

  // Вкладка 6: О системе
  ['🔧 Аппаратная платформа (STM32F401)', '🔧 Hardware Platform (STM32F401)'],
  ['Аппаратный эмулятор автомобильных ЭБУ с поддержкой CAN (MCP2515, 11/29-bit, ISO 15765-4), K-Line (ISO 9141-2 / KWP2000), энергонезависимой памятью W25Q128 на 64 профиля и автономным дисплеем ST7789.', 'Hardware automotive ECU emulator supporting CAN (MCP2515, 11/29-bit, ISO 15765-4), K-Line (ISO 9141-2 / KWP2000), 64-slot W25Q128 Flash memory, and standalone ST7789 TFT display.'],
  ['📶 Беспроводной мост RF-Bridge + AI (ESP32-S3)', '📶 Wireless RF-Bridge + AI (ESP32-S3)'],
  ['Модуль на базе Heltec WiFi LoRa 32 V3 обеспечивает одновременную работу по Wi-Fi (TCP :8888 для Studio и :35000 для автосканеров), Bluetooth LE (CarScanner / Torque), радиоканалу LoRa 433 МГц и встроенную нейросеть TinyML на 24 класса неисправностей.', 'Based on Heltec WiFi LoRa 32 V3, providing simultaneous Wi-Fi (TCP :8888 for Studio & :35000 for scanners), Bluetooth LE (CarScanner / Torque), 433 MHz LoRa remote control, and a 24-class TinyML fault classifier.'],
  ['💻 ECU Emulator Studio', '💻 ECU Emulator Studio'],
  ['Кроссплатформенный конфигуратор для создания профилей Service 01 / 02 / 03 / 05 / 06 / 09 / 0A, генерации динамических сигналов (SWEEP, RAMP, WAVE) и пакетной прошивки слотов во Flash-память по USB и Wi-Fi.', 'Cross-platform configurator for creating Service 01 / 02 / 03 / 05 / 06 / 09 / 0A profiles, generating dynamic signals (SWEEP, RAMP, WAVE), and batch flashing slots via USB and Wi-Fi.'],

  // Подвал (Footer)
  ['Открытая инженерная платформа для разработки, диагностики и изучения автомобильных протоколов CAN, ISO-TP, OBD-II и UDS.', 'Open engineering platform for developing, diagnosing, and studying automotive CAN, ISO-TP, OBD-II, and UDS protocols.'],
  ['Посетителей портала:', 'Total Visitors:'],
  ['сегодня:', 'today:'],
  ['Карта сайта', 'Site Map'],
  ['Экосистема на GitHub', 'GitHub Ecosystem'],
  ['Сообщество и связь', 'Community & Links'],
  ['🐙 GitHub Профиль', '🐙 GitHub Profile'],
  ['✉️ Написать автору', '✉️ Contact Author'],
  ['⬆️ Наверх страницы', '⬆️ Back to Top']
]);

// Обратный словарь EN -> RU для переключения обратно на русский
const EN_TO_RU_MAP = new Map();
RU_TO_EN_MAP.forEach((en, ru) => EN_TO_RU_MAP.set(en, ru));

const PLACEHOLDER_MAP = {
  ru: {
    busCmdInput: 'Введите OBD-II HEX (напр. 01 0D, 03, 09 02) или AT-команду (ATZ, ATRV)...',
    parserHexInput: 'Вставьте HEX-байты (например: 03 22 F1 90 00 00 00 00) или скопируйте строку из Монитора шины...',
    wikiSearchInput: '🔎 Поиск: VIN, UDS, 0x7F, CAN, K-Line, J1939...'
  },
  en: {
    busCmdInput: 'Enter OBD-II HEX (e.g. 01 0D, 03, 09 02) or AT command (ATZ, ATRV)...',
    parserHexInput: 'Paste HEX bytes (e.g. 03 22 F1 90 00 00 00 00) or copy a line from the Bus Monitor...',
    wikiSearchInput: '🔎 Search: VIN, UDS, 0x7F, CAN, K-Line, J1939...'
  }
};

let currentLang = localStorage.getItem('ecu_lang') ||
  ((navigator.language || '').toLowerCase().startsWith('ru') ? 'ru' : 'en');

function translateString(str) {
  if (!str) return str;
  const trimmed = str.replace(/\s+/g, ' ').trim();
  if (!trimmed) return str;

  const lead = str.match(/^\s*/)[0];
  const trail = str.match(/\s*$/)[0];

  if (currentLang === 'en') {
    if (RU_TO_EN_MAP.has(trimmed)) {
      return lead + RU_TO_EN_MAP.get(trimmed) + trail;
    }
    return str
      .replace('Активные DTC:', 'Active DTCs:')
      .replace('Активные DTC (', 'Active DTCs (')
      .replace('Уровень сигнала:', 'Signal level:')
      .replace('об/мин', 'rpm')
      .replace('об/м', 'rpm')
      .replace('км/ч', 'km/h')
      .replace('кПа', 'kPa');
  } else {
    if (EN_TO_RU_MAP.has(trimmed)) {
      return lead + EN_TO_RU_MAP.get(trimmed) + trail;
    }
    return str
      .replace('Active DTCs:', 'Активные DTC:')
      .replace('Active DTCs (', 'Активные DTC (')
      .replace('Signal level:', 'Уровень сигнала:')
      .replace(/\brpm\b/g, 'об/мин')
      .replace(/\bkm\/h\b/g, 'км/ч')
      .replace(/\bkPa\b/g, 'кПа');
  }
}

function translateDomTree(rootNode) {
  if (!rootNode) return;
  const walker = document.createTreeWalker(rootNode, NodeFilter.SHOW_TEXT, null);
  let node;
  while ((node = walker.nextNode())) {
    // Не трогаем лог шины и поля ввода
    if (node.parentElement && (node.parentElement.closest('#canBusLog') || node.parentElement.tagName === 'TEXTAREA')) {
      continue;
    }
    const nextVal = translateString(node.nodeValue);
    if (nextVal !== node.nodeValue) {
      node.nodeValue = nextVal;
    }
  }
}

function applyTranslations() {
  window.currentLang = currentLang;
  document.documentElement.lang = currentLang;

  // Переводим весь текстовый DOM
  translateDomTree(document.body);

  // Переводим placeholder-ы полей ввода
  const phDict = PLACEHOLDER_MAP[currentLang] || PLACEHOLDER_MAP.ru;
  Object.entries(phDict).forEach(([id, text]) => {
    const el = document.getElementById(id);
    if (el) el.placeholder = text;
  });

  // Обновляем кнопку переключения языка
  const toggleBtn = document.getElementById('btnLangToggle');
  if (toggleBtn) {
    toggleBtn.textContent = currentLang === 'ru' ? '🌐 EN' : '🌐 RU';
  }
}

function initI18n() {
  window.currentLang = currentLang;
  const toggleBtn = document.getElementById('btnLangToggle');
  toggleBtn?.addEventListener('click', () => {
    currentLang = currentLang === 'ru' ? 'en' : 'ru';
    localStorage.setItem('ecu_lang', currentLang);
    applyTranslations();
    window.dispatchEvent(new CustomEvent('langChanged', { detail: { lang: currentLang } }));
  });

  // Автоматически переводим динамически появляющиеся элементы (карточки профилей, парсера, гаража)
  const observer = new MutationObserver((mutations) => {
    mutations.forEach((m) => {
      m.addedNodes.forEach((n) => {
        if (n.nodeType === Node.ELEMENT_NODE && !n.closest('#canBusLog')) {
          translateDomTree(n);
        }
      });
    });
  });

  observer.observe(document.body, { childList: true, subtree: true });
  applyTranslations();
}
