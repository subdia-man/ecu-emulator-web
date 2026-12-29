// ==========================================
// МОДУЛЬ ПАРСЕРА CAN / ISO-TP / UDS И МУЛЬТИ-ЭБУ
// ==========================================

const UDS_SERVICES = {
  0x01: 'OBD-II: Show Current Data (Текущие параметры)',
  0x02: 'OBD-II: Show Freeze Frame Data (Стоп-кадр)',
  0x03: 'OBD-II: Show Stored DTCs (Сохранённые ошибки)',
  0x04: 'OBD-II: Clear DTCs & Stored Values (Сброс ошибок)',
  0x07: 'OBD-II: Show Pending DTCs (Ожидающие ошибки)',
  0x09: 'OBD-II: Request Vehicle Information (Данные об авто / VIN)',
  0x0A: 'OBD-II: Permanent DTCs (Постоянные ошибки)',
  0x10: 'UDS: DiagnosticSessionControl (Переключение сессии)',
  0x11: 'UDS: ECUReset (Перезагрузка блока)',
  0x14: 'UDS: ClearDiagnosticInformation (Очистка памяти DTC)',
  0x19: 'UDS: ReadDTCInformation (Чтение статусов и снимков DTC)',
  0x22: 'UDS: ReadDataByIdentifier (Чтение параметра по DID)',
  0x23: 'UDS: ReadMemoryByAddress (Чтение памяти по адресу)',
  0x27: 'UDS: SecurityAccess (Авторизация Seed/Key)',
  0x2E: 'UDS: WriteDataByIdentifier (Запись параметра / кодирование)',
  0x2F: 'UDS: InputOutputControlByIdentifier (Тест исполнительных механизмов)',
  0x31: 'UDS: RoutineControl (Запуск сервисной процедуры / адаптации)',
  0x34: 'UDS: RequestDownload (Запрос загрузки прошивки)',
  0x36: 'UDS: TransferData (Передача блока данных прошивки)',
  0x37: 'UDS: RequestTransferExit (Завершение передачи данных)',
  0x3E: 'UDS: TesterPresent (Поддержание активной сессии)'
};

const UDS_NRC_CODES = {
  0x10: 'generalReject (Общий отказ)',
  0x11: 'serviceNotSupported (Сервис не поддерживается блоком)',
  0x12: 'subFunctionNotSupported (Подфункция / PID не поддерживается)',
  0x13: 'incorrectMessageLengthOrInvalidFormat (Неверная длина или формат кадра)',
  0x14: 'responseTooLong (Ответ превышает допустимую длину)',
  0x22: 'conditionsNotCorrect (Не выполнены условия: напр. работает ДВС или авто движется)',
  0x24: 'requestSequenceError (Нарушена последовательность команд)',
  0x31: 'requestOutOfRange (Запрошенный DID / параметр вне диапазона)',
  0x33: 'securityAccessDenied (Доступ запрещён — требуется разблокировка 0x27 Seed/Key)',
  0x35: 'invalidKey (Неверный ключ доступа SecurityAccess)',
  0x36: 'exceededNumberOfAttempts (Превышено число попыток ввода ключа)',
  0x37: 'requiredTimeDelayNotExpired (Не истекла задержка безопасности перед новой попыткой)',
  0x72: 'generalProgrammingFailure (Ошибка записи во Flash/EEPROM)',
  0x78: 'requestCorrectlyReceived-ResponsePending (Запрос принят, блок готовит ответ — ждите)'
};

const UDS_DIDS = {
  'F186': 'ActiveDiagnosticSession (Текущая диагностическая сессия)',
  'F187': 'VehicleManufacturerSparePartNumber (Каталожный номер детали)',
  'F189': 'VehicleManufacturerECUHardwareVersion (Версия аппаратной части)',
  'F18A': 'SystemSupplierIdentifier (Идентификатор поставщика ЭБУ)',
  'F190': 'VIN (Идентификационный номер автомобиля)',
  'F191': 'VehicleManufacturerECUHardwareNumber (Аппаратный номер блока)',
  'F194': 'SystemSupplierECUSoftwareNumber (Номер версии ПО)',
  '1104': 'ATF Oil Temperature (Температура масла АКПП)',
  '1105': 'Current Engaged Gear (Текущая включённая передача)',
  '2B01': 'Wheel Speed Sensors FL/FR/RL/RR (Скорость вращения 4-х колёс)',
  'DD01': 'Odometer Value (Пробег в приборной панели)'
};

// Конфигурация 4-х виртуальных блоков автомобиля
const MULTI_ECU_MODULES = {
  ecm: {
    name: 'ECM — Блок управления двигателем',
    reqId: '7E0',
    respId: '7E8',
    desc: 'Отвечает за впрыск, зажигание и токсичность. Поддерживает как стандартный OBD-II (0x7DF/0x7E0), так и расширенные UDS-сервисы.',
    presets: [
      { label: '01 0C — Обороты двигателя (OBD-II)', req: '02 01 0C 00 00 00 00 00', resp: '04 41 0C 0C D0 00 00 00' },
      { label: '10 03 — Расширенная диагностическая сессия', req: '02 10 03 00 00 00 00 00', resp: '06 50 03 00 32 01 F4 00' },
      { label: '22 F1 90 — Чтение VIN по UDS (Multi-frame)', req: '03 22 F1 90 00 00 00 00', resp: '10 14 62 F1 90 58 54 41\n21 32 31 39 30 30 30 30\n22 31 32 33 34 35 36 37' },
      { label: '27 01 — Запрос Seed для SecurityAccess', req: '02 27 01 00 00 00 00 00', resp: '06 67 01 4A 9F 12 C8 00' },
      { label: '2E F1 90 — Попытка записи без авторизации (NRC 33)', req: '05 2E F1 90 58 54 00 00', resp: '03 7F 2E 33 00 00 00 00' }
    ]
  },
  tcm: {
    name: 'TCM — Блок управления АКПП / Роботом',
    reqId: '7E1',
    respId: '7E9',
    desc: 'Контролирует переключение передач, давление в гидроблоке и блокировку гидротрансформатора. Физическая адресация 0x7E1 → 0x7E9.',
    presets: [
      { label: '10 01 — Стандартная сессия АКПП', req: '02 10 01 00 00 00 00 00', resp: '06 50 01 00 32 01 F4 00' },
      { label: '22 11 04 — Температура масла ATF (84 °C)', req: '03 22 11 04 00 00 00 00', resp: '04 62 11 04 7C 00 00 00' },
      { label: '22 11 05 — Текущая передача (D4)', req: '03 22 11 05 00 00 00 00', resp: '04 62 11 05 04 00 00 00' },
      { label: '19 02 08 — Чтение ошибок АКПП (P0741)', req: '03 19 02 08 00 00 00 00', resp: '06 59 02 FF 07 41 28 00' },
      { label: '31 01 02 01 — Сброс адаптаций сцеплений (NRC 22)', req: '04 31 01 02 01 00 00 00', resp: '03 7F 31 22 00 00 00 00' }
    ]
  },
  abs: {
    name: 'ABS / ESP — Антиблокировочная система и стабилизация',
    reqId: '760',
    respId: '768',
    desc: 'Обрабатывает датчики скорости колёс, датчик угла поворота руля и гироскоп. Использует адресацию 0x760 → 0x768.',
    presets: [
      { label: '22 F1 87 — Номер блока ABS (Bosch ESP 9.0)', req: '03 22 F1 87 00 00 00 00', resp: '10 0D 62 F1 87 30 32 36\n21 35 39 35 36 31 32 00' },
      { label: '22 2B 01 — Скорость колёс FL/FR/RL/RR (62 км/ч)', req: '03 22 2B 01 00 00 00 00', resp: '07 62 2B 01 3E 3E 3D 3E' },
      { label: '19 02 0F — Ошибка датчика колеса (C0034)', req: '03 19 02 0F 00 00 00 00', resp: '06 59 02 FF 40 34 2F 00' },
      { label: '2F 30 01 03 — Тест клапана сброса давления', req: '04 2F 30 01 03 00 00 00', resp: '04 6F 30 01 03 00 00 00' }
    ]
  },
  bcm: {
    name: 'BCM / IPC — Блок кузовной электроники и приборка',
    reqId: '720',
    respId: '728',
    desc: 'Управляет светом, центральным замком, иммобилайзером и одометром приборной панели. Адресация 0x720 → 0x728.',
    presets: [
      { label: '22 DD 01 — Чтение одометра (124 560 км)', req: '03 22 DD 01 00 00 00 00', resp: '06 62 DD 01 01 E6 90 00' },
      { label: '2E DD 01 — Попытка скрутить пробег (NRC 33)', req: '06 2E DD 01 00 C3 50 00', resp: '03 7F 2E 33 00 00 00 00' },
      { label: '3E 00 — TesterPresent (поддержание сессии)', req: '02 3E 00 00 00 00 00 00', resp: '02 7E 00 00 00 00 00 00' },
      { label: '11 01 — Жёсткая перезагрузка блока (Hard Reset)', req: '02 11 01 00 00 00 00 00', resp: '02 51 01 00 00 00 00 00' }
    ]
  }
};

function decodeSingleCanLine(rawLine) {
  let clean = rawLine.trim().toUpperCase();
  if (!clean) return null;

  // Извлекаем опциональный префикс CAN ID (например "7E8:" или "[11:20:01] 7DF:")
  let canId = null;
  const idMatch = clean.match(/\b([0-9A-F]{3}|[0-9A-F]{8})\s*:/);
  if (idMatch) {
    canId = idMatch[1];
    clean = clean.slice(clean.indexOf(':') + 1);
  }

  // Если в строке есть стрелка "->", берём правую часть или разбираем отдельно
  const hexOnly = clean.replace(/[^0-9A-F]/g, '');
  if (hexOnly.length < 2 || hexOnly.length % 2 !== 0) {
    return { error: `Некорректная HEX-последовательность: "${rawLine.trim()}"` };
  }

  const bytes = hexOnly.match(/.{2}/g).map((b) => parseInt(b, 16));
  const hexStrs = hexOnly.match(/.{2}/g);

  const pciByte = bytes[0];
  const frameTypeNibble = (pciByte >> 4) & 0x0F;

  let pciDesc = '';
  let payloadBytes = [];
  let payloadHex = [];

  if (frameTypeNibble === 0) {
    const len = pciByte & 0x0F;
    pciDesc = `Single Frame (SF) — одиночный кадр, полезных байт: ${len}`;
    payloadBytes = bytes.slice(1, 1 + len);
    payloadHex = hexStrs.slice(1, 1 + len);
  } else if (frameTypeNibble === 1) {
    const totalLen = ((pciByte & 0x0F) << 8) | (bytes[1] || 0);
    pciDesc = `First Frame (FF) — первый кадр многокадровой передачи ISO-TP, общая длина: ${totalLen} байт`;
    payloadBytes = bytes.slice(2);
    payloadHex = hexStrs.slice(2);
  } else if (frameTypeNibble === 2) {
    const seq = pciByte & 0x0F;
    pciDesc = `Consecutive Frame (CF) — последующий кадр #${seq} (продолжение данных ISO-TP)`;
    return {
      canId,
      hexStrs,
      pciDesc,
      serviceDesc: 'Продолжение многокадрового блока данных (ASCII: "' + bytes.slice(1).map(b => (b >= 32 && b <= 126) ? String.fromCharCode(b) : '.').join('') + '")',
      details: []
    };
  } else if (frameTypeNibble === 3) {
    const fsMap = { 0: 'ContinueToSend (Разрешить передачу)', 1: 'Wait (Подождать)', 2: 'Overflow (Переполнение буфера)' };
    const fs = pciByte & 0x0F;
    pciDesc = `Flow Control (FC) — управление потоком: ${fsMap[fs] || fs}, BlockSize=${bytes[1] ?? 0}, STmin=${bytes[2] ?? 0} мс`;
    return { canId, hexStrs, pciDesc, serviceDesc: 'Служебный кадр квитирования ISO-TP', details: [] };
  } else {
    // Возможно, ввели без PCI байта (как в ELM327: "01 0C" или "41 0C 0C D0")
    pciDesc = 'Без ISO-TP PCI (формат ELM327 / сырой payload)';
    payloadBytes = bytes;
    payloadHex = hexStrs;
  }

  if (payloadBytes.length === 0) {
    return { canId, hexStrs, pciDesc, serviceDesc: 'Пустой полезный груз', details: [] };
  }

  const sid = payloadBytes[0];
  const details = [];
  let serviceDesc = '';

    // 1. Отрицательный ответ (Negative Response 0x7F)
  if (sid === 0x7F) {
    const rejectedSid = payloadBytes[1] ?? 0;
    const nrc = payloadBytes[2] ?? 0;
    serviceDesc = `❌ NEGATIVE RESPONSE (0x7F) — Блок отклонил запрос`;
    details.push(`Отклонённый сервис: 0x${rejectedSid.toString(16).toUpperCase().padStart(2, '0')} (${UDS_SERVICES[rejectedSid] || 'Неизвестный сервис'})`);
    details.push(`Код причины (NRC): 0x${nrc.toString(16).toUpperCase().padStart(2, '0')} — ${UDS_NRC_CODES[nrc] || 'Специфический код производителя'}`);
    return { canId, hexStrs, pciDesc, serviceDesc, details, isError: true };
  }

  // 2. Определяем запрос или положительный ответ (SID >= 0x40)
  const isPositiveResp = (sid >= 0x41 && sid <= 0x4A) || (sid >= 0x50 && sid <= 0x7E);
  const baseSid = isPositiveResp ? (sid - 0x40) : sid;
  const dirLabel = isPositiveResp ? '✅ ПОЛОЖИТЕЛЬНЫЙ ОТВЕТ ЭБУ' : '➡️ ЗАПРОС ДИАГНОСТА';
  serviceDesc = `${dirLabel}: ${UDS_SERVICES[baseSid] || `Сервис 0x${baseSid.toString(16).toUpperCase()}`}`;

  // Разбор специфики популярных сервисов
  if (baseSid === 0x01 && payloadBytes.length >= 2) {
    const pid = payloadBytes[1];
    const pidHex = pid.toString(16).toUpperCase().padStart(2, '0');
    details.push(`PID: 0x${pidHex}`);
    if (isPositiveResp && payloadBytes.length >= 3) {
      const A = payloadBytes[2];
      const B = payloadBytes[3] ?? 0;
      if (pid === 0x0C) details.push(`Расчёт RPM: ((0x${payloadHex[2]} * 256) + 0x${payloadHex[3]}) / 4 = ${((A * 256 + B) / 4).toFixed(0)} об/мин`);
      else if (pid === 0x05) details.push(`Расчёт ECT: ${A} - 40 = ${A - 40} °C`);
      else if (pid === 0x0D) details.push(`Расчёт скорости: ${A} км/ч`);
      else if (pid === 0x0B) details.push(`Давление во впуске MAP: ${A} кПа`);
      else if (pid === 0x0A) details.push(`Давление топлива: ${A * 3} кПа`);
      else if (pid === 0x06) details.push(`Коррекция STFT1: ${((A / 1.28) - 100).toFixed(1)} %`);
      else if (pid === 0x11) details.push(`Положение дросселя: ${((A * 100) / 255).toFixed(1)} %`);
    }
  } else if (baseSid === 0x22 || baseSid === 0x2E) {
    if (payloadBytes.length >= 3) {
      const didHex = `${payloadHex[1]}${payloadHex[2]}`;
      details.push(`DID (Data Identifier): 0x${didHex} — ${UDS_DIDS[didHex] || 'Параметр производителя (OEM)'}`);
      if (payloadBytes.length > 3) {
        const dataSlice = payloadBytes.slice(3);
        const ascii = dataSlice.map(b => (b >= 32 && b <= 126) ? String.fromCharCode(b) : '.').join('');
        details.push(`Значение (HEX): ${payloadHex.slice(3).join(' ')} | ASCII: "${ascii}"`);
      }
    }
  } else if (baseSid === 0x10 && payloadBytes.length >= 2) {
    const sessMap = { 0x01: 'DefaultSession (Стандартная)', 0x02: 'ProgrammingSession (Программирование/Flash)', 0x03: 'ExtendedDiagnosticSession (Расширенная)' };
    details.push(`Тип сессии: 0x${payloadHex[1]} — ${sessMap[payloadBytes[1]] || 'OEM Session'}`);
  } else if (baseSid === 0x27 && payloadBytes.length >= 2) {
    const sub = payloadBytes[1];
    details.push(`Уровень доступа: 0x${payloadHex[1]} (${sub % 2 === 1 ? 'Запрос Seed от ЭБУ' : 'Отправка вычисленного Key'})`);
    if (payloadBytes.length > 2) {
      details.push(`Крипто-токен (Seed/Key): ${payloadHex.slice(2).join(' ')}`);
    }
  }

  return { canId, hexStrs, pciDesc, serviceDesc, details, isError: false };
}

function runHexParser() {
  const input = document.getElementById('parserHexInput')?.value || '';
  const box = document.getElementById('parserResultBox');
  if (!box) return;

  box.innerHTML = '';
  const lines = input.split(/\r?\n/).filter(l => l.trim());
  if (lines.length === 0) {
    box.innerHTML = '<div class="muted">Введите хотя бы одну строку с HEX-байтами.</div>';
    return;
  }

  lines.forEach((line) => {
    // Если пользователь скопировал строку из монитора вида "7DF: 02 01 0C ... -> 7E8: 04 41 0C ..."
    const parts = line.includes('->') ? line.split('->') : [line];

    parts.forEach((part) => {
      // Убираем скобки с комментариями и временные метки, если скопировали из лога
      const cleanedPart = part.replace(/\(.*\)/g, '').replace(/\[.*\]/g, '').trim();
      if (!cleanedPart) return;

      const parsed = decodeSingleCanLine(cleanedPart);
      if (!parsed) return;

      const card = document.createElement('div');
      card.className = 'parsed-frame-card' + (parsed.isError ? ' err' : '');

      if (parsed.error) {
        card.innerHTML = `<div style="color:#f87171;">⚠️ ${parsed.error}</div>`;
      } else {
        const bytesBadges = parsed.hexStrs.map((b, idx) => {
          let cls = 'byte-chip';
          if (idx === 0) cls += ' pci';
          else if (idx === 1) cls += ' sid';
          return `<span class="${cls}">${b}</span>`;
        }).join('');

        const detailsHtml = parsed.details.length > 0
          ? `<ul class="parsed-details-list">${parsed.details.map(d => `<li>${d}</li>`).join('')}</ul>`
          : '';

        card.innerHTML = `
          <div class="parsed-frame-top">
            ${parsed.canId ? `<span class="pill">CAN ID: 0x${parsed.canId}</span>` : ''}
            <div class="byte-strip">${bytesBadges}</div>
          </div>
          <div class="parsed-pci">${parsed.pciDesc}</div>
          <div class="parsed-sid">${parsed.serviceDesc}</div>
          ${detailsHtml}
        `;
      }
      box.appendChild(card);
    });
  });
}

function selectMultiEcu(ecuKey) {
  const mod = MULTI_ECU_MODULES[ecuKey];
  if (!mod) return;

  document.querySelectorAll('.ecu-tab').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.ecu === ecuKey);
  });

  document.getElementById('ecuIdBadge').textContent = `0x${mod.reqId} → 0x${mod.respId}`;
  document.getElementById('ecuModuleDesc').textContent = mod.desc;

  const list = document.getElementById('ecuPresetList');
  list.innerHTML = '';

  mod.presets.forEach((p) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'btn-mini ecu-preset-btn';
    btn.textContent = p.label;
    btn.addEventListener('click', () => {
      const miniLog = document.getElementById('ecuMiniLog');
      const ts = new Date().toISOString().slice(11, 22);
      const respLines = p.resp.split('\n');
      const fullExchange = `${mod.reqId}: ${p.req}\n` + respLines.map(r => `${mod.respId}: ${r}`).join('\n');

      const row = document.createElement('div');
      row.className = 'log-line manual';
      row.style.cursor = 'pointer';
      row.title = 'Нажмите, чтобы разобрать этот обмен по байтам слева';
      row.textContent = `[${ts}] ${mod.reqId}: ${p.req}  ->  ${mod.respId}: ${respLines[0]}${respLines.length > 1 ? ' (+CF)' : ''}`;
      row.addEventListener('click', () => {
        document.getElementById('parserHexInput').value = fullExchange;
        runHexParser();
      });

      miniLog.appendChild(row);
      miniLog.scrollTop = miniLog.scrollHeight;

      // Сразу передаём кадры в парсер слева для наглядности
      document.getElementById('parserHexInput').value = fullExchange;
      runHexParser();
    });
    list.appendChild(btn);
  });
}

function initParser() {
  document.getElementById('btnRunParse')?.addEventListener('click', runHexParser);

  document.getElementById('btnParserClear')?.addEventListener('click', () => {
    document.getElementById('parserHexInput').value = '';
    document.getElementById('parserResultBox').innerHTML = '';
  });

  document.getElementById('btnParserSampleMulti')?.addEventListener('click', () => {
    document.getElementById('parserHexInput').value =
      '7E0: 03 22 F1 90 00 00 00 00\n7E8: 10 14 62 F1 90 58 54 41\n7E0: 30 00 00 00 00 00 00 00\n7E8: 21 32 31 39 30 30 30 30';
    runHexParser();
  });

  document.getElementById('btnParserSampleNrc')?.addEventListener('click', () => {
    document.getElementById('parserHexInput').value =
      '7E1: 04 31 01 02 01 00 00 00\n7E9: 03 7F 31 22 00 00 00 00';
    runHexParser();
  });

  document.querySelectorAll('.ecu-tab').forEach(tab => {
    tab.addEventListener('click', () => selectMultiEcu(tab.dataset.ecu));
  });

  // Запускаем стартовый разбор и выбираем ECM по умолчанию
  runHexParser();
  selectMultiEcu('ecm');
}

initParser();
