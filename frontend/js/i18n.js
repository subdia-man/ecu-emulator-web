// ==========================================
// МОДУЛЬ МУЛЬТИЯЗЫЧНОСТИ (RU / EN)
// ==========================================
const I18N_DICT = {
  ru: {
    'nav.simulator': '🎛️ Виртуальный стенд',
    'nav.garage': '🔧 Виртуальный гараж',
    'nav.parser': '🔍 Парсер CAN / UDS',
    'nav.profiles': '📁 Библиотека профилей',
    'nav.wiki': '📚 База знаний',
    'nav.about': '⚙️ О системе',

    // Виртуальный стенд
    'sim.title': 'Интерактивный цифровой двойник ECU Emulator HW',
    'sim.quest': '⚡ Квест: Сымитировать поломку',
    'sim.export': '💾 Скачать JSON для Studio',
    'sim.keyHint': 'Подсказка: Можно также управлять с клавиатуры ПК — стрелки ↑ ↓ ← →, Enter, Esc.',
    'sim.pidsHead': '🎚️ Быстрая регулировка PID (Service 01)',
    'sim.aiHead': '🧠 Бортовой ИИ-диагност (TinyML ESP32-S3)',
    'sim.aiOk': '✅ Двигатель работает в штатном режиме',
    'sim.dtcNone': 'Активные DTC: нет',
    'sim.busHead': '📡 Монитор шины ISO-TP (CAN 500 кбит/с & ELM327)',
    'sim.usbConnect': '🔌 Подключить USB',
    'sim.remoteConnect': '🌐 Удалённый стенд',
    'sim.shareUsb': 'Раздавать USB в сеть',
    'sim.filterAll': 'Все кадры',
    'sim.filterManual': 'Только ручные',
    'sim.filterDtc': 'DTC / Ошибки',
    'sim.pause': '⏸ Пауза',
    'sim.clear': '🗑 Очистить',
    'sim.quickCmds': 'Быстрые команды:',
    'sim.cmdPlaceholder': 'Введите OBD-II HEX (напр. 01 0D, 03, 09 02) или AT-команду (ATZ, ATRV)...',
    'sim.send': 'Отправить ↵',

    // Виртуальный гараж
    'gar.title': '🔧 Интерактивный гараж и физическая модель ДВС',
    'gar.subtitle': 'Кликайте по узлам двигателя на схеме, чтобы моделировать неисправности, менять детали и наблюдать реакцию ЭБУ.',
    'gar.examBtn': '🎲 Режим экзамена (скрытая поломка)',
    'gar.fixAllBtn': '✨ Капремонт (всё исправно)',
    'gar.schemeHead': '⚙️ Схема узлов ДВС (кликните по детали для осмотра)',
    'gar.sandboxBadge': 'Режим песочницы',
    'gar.selectPrompt': '🔍 Выберите узел на схеме',
    'gar.selectDesc': 'Нажмите на любой блок на схеме двигателя слева (Впуск, Свеча, Топливо, Охлаждение или Выхлоп), чтобы провести дефектовку или внести неисправность.',
    'gar.replaceBtn': '🛠️ Заменить узел на новый (Ремонт)',

    // Парсер CAN / UDS
    'par.title': '🔍 Инженерный анализатор CAN / ISO-TP / UDS и мульти-ЭБУ',
    'par.subtitle': 'Побайтовая расшифровка сырых HEX-кадров (OBD-II & UDS ISO 14229) и эмуляция общения с блоками ДВС, АКПП, ABS/ESP и BCM.',
    'par.sampleMulti': '📋 Пример ISO-TP (VIN)',
    'par.sampleNrc': '⚠️ Пример ошибки (7F NRC)',
    'par.decodeHead': '🧬 Побайтовый декодер кадров (HEX / Лог шины)',
    'par.parseBtn': '🔍 Разобрать кадры',
    'par.ecuHead': '🚘 Песочница блоков управления (UDS / OBD-II)',

    // Библиотека профилей
    'prof.title': 'Облачный каталог конфигураций ЭБУ (Формат V2)',
    'prof.subtitle': 'Готовые слепки реальных автомобилей для загрузки в ECU Emulator Studio или мгновенного запуска на виртуальном стенде.',
    'prof.upload': '⬆️ Загрузить свой .json',

    // База знаний
    'wiki.title': '📚 Интерактивная база знаний по автомобильным протоколам',
    'wiki.subtitle': 'Справочник по CAN, ISO-TP, OBD-II, UDS (ISO 14229), K-Line и J1939 с возможностью мгновенного запуска команд на стенде или разбора в парсере.',
    'wiki.searchPlaceholder': '🔎 Поиск: VIN, UDS, 0x7F, CAN, K-Line, J1939...',
    'wiki.pinoutHead': '🔌 Интерактивная распиновка разъёма OBD-II (SAE J1962 / DLC 16-pin, вид со стороны авто)',
    'wiki.catAll': 'Все разделы',

    // Подвал (Footer)
    'foot.desc': 'Открытая инженерная платформа для разработки, диагностики и изучения автомобильных протоколов CAN, ISO-TP, OBD-II и UDS.',
    'foot.sitemap': 'Карта сайта',
    'foot.ecosystem': 'Экосистема проекта',
    'foot.contacts': 'Сообщество и связь',
    'foot.visitors': 'Посетителей портала:',
    'foot.today': 'сегодня:',
    'foot.github': '🐙 GitHub Профиль',
    'foot.telegram': '✈️ Telegram: @ecuemulator_ru',
    'foot.email': '✉️ Написать автору',
    'foot.top': '⬆️ Наверх страницы',
  },

  en: {
    'nav.simulator': '🎛️ Virtual Bench',
    'nav.garage': '🔧 Virtual Garage',
    'nav.parser': '🔍 CAN / UDS Parser',
    'nav.profiles': '📁 Profile Library',
    'nav.wiki': '📚 Knowledge Base',
    'nav.about': '⚙️ About System',

    // Virtual Bench
    'sim.title': 'Interactive Digital Twin of ECU Emulator HW',
    'sim.quest': '⚡ Quest: Simulate Fault',
    'sim.export': '💾 Download JSON for Studio',
    'sim.keyHint': 'Tip: You can also use PC keyboard — arrows ↑ ↓ ← →, Enter, Esc.',
    'sim.pidsHead': '🎚️ Quick PID Adjustment (Service 01)',
    'sim.aiHead': '🧠 Onboard AI Diagnostician (TinyML ESP32-S3)',
    'sim.aiOk': '✅ Engine operating normally',
    'sim.dtcNone': 'Active DTCs: none',
    'sim.busHead': '📡 ISO-TP Bus Monitor (CAN 500 kbps & ELM327)',
    'sim.usbConnect': '🔌 Connect USB',
    'sim.remoteConnect': '🌐 Remote Bench',
    'sim.shareUsb': 'Share USB over Network',
    'sim.filterAll': 'All frames',
    'sim.filterManual': 'Manual only',
    'sim.filterDtc': 'DTC / Errors',
    'sim.pause': '⏸ Pause',
    'sim.clear': '🗑 Clear',
    'sim.quickCmds': 'Quick commands:',
    'sim.cmdPlaceholder': 'Enter OBD-II HEX (e.g. 01 0D, 03, 09 02) or AT command (ATZ, ATRV)...',
    'sim.send': 'Send ↵',

    // Virtual Garage
    'gar.title': '🔧 Interactive Garage & Engine Physics Model',
    'gar.subtitle': 'Click on engine components to simulate faults, replace parts, and observe live ECU response.',
    'gar.examBtn': '🎲 Exam Mode (Hidden Fault)',
    'gar.fixAllBtn': '✨ Full Overhaul (All Healthy)',
    'gar.schemeHead': '⚙️ Engine Cutaway Diagram (click a part to inspect)',
    'gar.sandboxBadge': 'Sandbox Mode',
    'gar.selectPrompt': '🔍 Select a component on the diagram',
    'gar.selectDesc': 'Click any module on the engine diagram on the left (Intake, Ignition, Fuel, Cooling, or Exhaust) to inspect or inject a fault.',
    'gar.replaceBtn': '🛠️ Replace Part with New (Repair)',

    // CAN / UDS Parser
    'par.title': '🔍 Engineering CAN / ISO-TP / UDS Analyzer & Multi-ECU',
    'par.subtitle': 'Byte-by-byte decoding of raw HEX frames (OBD-II & UDS ISO 14229) and simulation of ECM, TCM, ABS/ESP, and BCM modules.',
    'par.sampleMulti': '📋 ISO-TP Sample (VIN)',
    'par.sampleNrc': '⚠️ Error Sample (7F NRC)',
    'par.decodeHead': '🧬 Byte-level Frame Decoder (HEX / Bus Log)',
    'par.parseBtn': '🔍 Decode Frames',
    'par.ecuHead': '🚘 ECU Module Sandbox (UDS / OBD-II)',

    // Profile Library
    'prof.title': 'Cloud ECU Configuration Catalog (Format V2)',
    'prof.subtitle': 'Ready-to-use snapshots of real vehicles for ECU Emulator Studio or instant launch on the virtual bench.',
    'prof.upload': '⬆️ Upload custom .json',

    // Knowledge Base
    'wiki.title': '📚 Interactive Automotive Protocols Knowledge Base',
    'wiki.subtitle': 'Reference guide for CAN, ISO-TP, OBD-II, UDS (ISO 14229), K-Line, and J1939 with 1-click execution on the bench or parser.',
    'wiki.searchPlaceholder': '🔎 Search: VIN, UDS, 0x7F, CAN, K-Line, J1939...',
    'wiki.pinoutHead': '🔌 Interactive OBD-II Connector Pinout (SAE J1962 / DLC 16-pin, vehicle side)',
    'wiki.catAll': 'All Topics',

    // Footer
    'foot.desc': 'Open engineering platform for developing, diagnosing, and studying automotive CAN, ISO-TP, OBD-II, and UDS protocols.',
    'foot.sitemap': 'Site Map',
    'foot.ecosystem': 'Project Ecosystem',
    'foot.contacts': 'Community & Links',
    'foot.visitors': 'Total Visitors:',
    'foot.today': 'today:',
    'foot.github': '🐙 GitHub Profile',
    'foot.telegram': '✈️ Telegram: @ecuemulator_ru',
    'foot.email': '✉️ Contact Author',
    'foot.top': '⬆️ Back to Top',
  }
};

let currentLang = localStorage.getItem('ecu_lang') ||
  ((navigator.language || '').toLowerCase().startsWith('ru') ? 'ru' : 'en');

function t(key) {
  return (I18N_DICT[currentLang] && I18N_DICT[currentLang][key]) ||
         (I18N_DICT.ru && I18N_DICT.ru[key]) ||
         key;
}

function applyTranslations() {
  document.documentElement.lang = currentLang;

  document.querySelectorAll('[data-i18n]').forEach((el) => {
    const key = el.dataset.i18n;
    const translated = t(key);
    if (translated) el.textContent = translated;
  });

  document.querySelectorAll('[data-i18n-placeholder]').forEach((el) => {
    const key = el.dataset.i18nPlaceholder;
    const translated = t(key);
    if (translated) el.placeholder = translated;
  });

  const toggleBtn = document.getElementById('btnLangToggle');
  if (toggleBtn) {
    toggleBtn.textContent = currentLang === 'ru' ? '🌐 EN' : '🌐 RU';
  }
}

function initI18n() {
  const toggleBtn = document.getElementById('btnLangToggle');
  toggleBtn?.addEventListener('click', () => {
    currentLang = currentLang === 'ru' ? 'en' : 'ru';
    localStorage.setItem('ecu_lang', currentLang);
    applyTranslations();
    window.dispatchEvent(new CustomEvent('langChanged', { detail: { lang: currentLang } }));
  });

  applyTranslations();
}
