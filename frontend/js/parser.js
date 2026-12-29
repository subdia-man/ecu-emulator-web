// ==========================================
// МОДУЛЬ ПАРСЕРА CAN / ISO-TP / UDS И МУЛЬТИ-ЭБУ (RU / EN)
// ==========================================

function isParserEn() {
  return document.documentElement.lang === 'en' || localStorage.getItem('ecu_lang') === 'en';
}

const UDS_SERVICES_RU = {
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

const UDS_SERVICES_EN = {
  0x01: 'OBD-II: Show Current Data',
  0x02: 'OBD-II: Show Freeze Frame Data',
  0x03: 'OBD-II: Show Stored DTCs',
  0x04: 'OBD-II: Clear DTCs & Stored Values',
  0x07: 'OBD-II: Show Pending DTCs',
  0x09: 'OBD-II: Request Vehicle Information (VIN)',
  0x0A: 'OBD-II: Permanent DTCs',
  0x10: 'UDS: DiagnosticSessionControl',
  0x11: 'UDS: ECUReset',
  0x14: 'UDS: ClearDiagnosticInformation',
  0x19: 'UDS: ReadDTCInformation',
  0x22: 'UDS: ReadDataByIdentifier (DID)',
  0x23: 'UDS: ReadMemoryByAddress',
  0x27: 'UDS: SecurityAccess (Seed/Key)',
  0x2E: 'UDS: WriteDataByIdentifier',
  0x2F: 'UDS: InputOutputControlByIdentifier',
  0x31: 'UDS: RoutineControl',
  0x34: 'UDS: RequestDownload',
  0x36: 'UDS: TransferData',
  0x37: 'UDS: RequestTransferExit',
  0x3E: 'UDS: TesterPresent'
};

const UDS_NRC_CODES_RU = {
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

const UDS_NRC_CODES_EN = {
  0x10: 'generalReject (General rejection by module)',
  0x11: 'serviceNotSupported (Service not supported by ECU)',
  0x12: 'subFunctionNotSupported (Sub-function / PID not supported)',
  0x13: 'incorrectMessageLengthOrInvalidFormat (Invalid message length or format)',
  0x14: 'responseTooLong (Response exceeds maximum length)',
  0x22: 'conditionsNotCorrect (Preconditions not met: e.g. engine running or vehicle moving)',
  0x24: 'requestSequenceError (Command sequence error)',
  0x31: 'requestOutOfRange (Requested DID / parameter out of range)',
  0x33: 'securityAccessDenied (Access denied — 0x27 Seed/Key unlock required)',
  0x35: 'invalidKey (Invalid SecurityAccess key)',
  0x36: 'exceededNumberOfAttempts (Maximum key attempts exceeded)',
  0x37: 'requiredTimeDelayNotExpired (Required security time delay not expired)',
  0x72: 'generalProgrammingFailure (Flash/EEPROM programming failure)',
  0x78: 'requestCorrectlyReceived-ResponsePending (Request received, ECU preparing response — wait)'
};

const UDS_DIDS_RU = {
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

const UDS_DIDS_EN = {
  'F186': 'ActiveDiagnosticSession (Current diagnostic session)',
  'F187': 'VehicleManufacturerSparePartNumber (OEM spare part number)',
  'F189': 'VehicleManufacturerECUHardwareVersion (ECU hardware version)',
  'F18A': 'SystemSupplierIdentifier (ECU supplier identifier)',
  'F190': 'VIN (Vehicle Identification Number)',
  'F191': 'VehicleManufacturerECUHardwareNumber (ECU hardware number)',
  'F194': 'SystemSupplierECUSoftwareNumber (ECU software version number)',
  '1104': 'ATF Oil Temperature (Automatic transmission fluid temperature)',
  '1105': 'Current Engaged Gear (Currently selected gear)',
  '2B01': 'Wheel Speed Sensors FL/FR/RL/RR (4-wheel rotational speeds)',
  'DD01': 'Odometer Value (Instrument cluster mileage)'
};

// Конфигурация 4-х виртуальных блоков автомобиля
const MULTI_ECU_MODULES = {
  ecm: {
    nameRu: 'ECM — Блок управления двигателем',
    nameEn: 'ECM — Engine Control Module',
    reqId: '7E0',
    respId: '7E8',
    descRu: 'Отвечает за впрыск, зажигание и токсичность. Поддерживает как стандартный OBD-II (0x7DF/0x7E0), так и расширенные UDS-сервисы.',
    descEn: 'Controls fuel injection, ignition, and emissions. Supports both standard OBD-II (0x7DF/0x7E0) and extended UDS services.',
    presets: [
      { labelRu: '01 0C — Обороты двигателя (OBD-II)', labelEn: '01 0C — Engine RPM (OBD-II)', req: '02 01 0C 00 00 00 00 00', resp: '04 41 0C 0C D0 00 00 00' },
      { labelRu: '10 03 — Расширенная диагностическая сессия', labelEn: '10 03 — Extended Diagnostic Session', req: '02 10 03 00 00 00 00 00', resp: '06 50 03 00 32 01 F4 00' },
      { labelRu: '22 F1 90 — Чтение VIN по UDS (Multi-frame)', labelEn: '22 F1 90 — Read VIN via UDS (Multi-frame)', req: '03 22 F1 90 00 00 00 00', resp: '10 14 62 F1 90 58 54 41\n21 32 31 39 30 30 30 30\n22 31 32 33 34 35 36 37' },
      { labelRu: '27 01 — Запрос Seed для SecurityAccess', labelEn: '27 01 — Request Seed for SecurityAccess', req: '02 27 01 00 00 00 00 00', resp: '06 67 01 4A 9F 12 C8 00' },
      { labelRu: '2E F1 90 — Попытка записи без авторизации (NRC 33)', labelEn: '2E F1 90 — Write attempt without auth (NRC 33)', req: '05 2E F1 90 58 54 00 00', resp: '03 7F 2E 33 00 00 00 00' }
    ]
  },
  tcm: {
    nameRu: 'TCM — Блок управления АКПП / Роботом',
    nameEn: 'TCM — Transmission Control Module',
    reqId: '7E1',
    respId: '7E9',
    descRu: 'Контролирует переключение передач, давление в гидроблоке и блокировку гидротрансформатора. Физическая адресация 0x7E1 → 0x7E9.',
    descEn: 'Controls gear shifting, hydraulic line pressure, and torque converter lockup. Physical addressing 0x7E1 → 0x7E9.',
    presets: [
      { labelRu: '10 01 — Стандартная сессия АКПП', labelEn: '10 01 — Default TCM Session', req: '02 10 01 00 00 00 00 00', resp: '06 50 01 00 32 01 F4 00' },
      { labelRu: '22 11 04 — Температура масла ATF (84 °C)', labelEn: '22 11 04 — ATF Oil Temperature (84 °C)', req: '03 22 11 04 00 00 00 00', resp: '04 62 11 04 7C 00 00 00' },
      { labelRu: '22 11 05 — Текущая передача (D4)', labelEn: '22 11 05 — Current Engaged Gear (D4)', req: '03 22 11 05 00 00 00 00', resp: '04 62 11 05 04 00 00 00' },
      { labelRu: '19 02 08 — Чтение ошибок АКПП (P0741)', labelEn: '19 02 08 — Read TCM DTCs (P0741)', req: '03 19 02 08 00 00 00 00', resp: '06 59 02 FF 07 41 28 00' },
      { labelRu: '31 01 02 01 — Сброс адаптаций сцеплений (NRC 22)', labelEn: '31 01 02 01 — Reset clutch adaptations (NRC 22)', req: '04 31 01 02 01 00 00 00', resp: '03 7F 31 22 00 00 00 00' }
    ]
  },
  abs: {
    nameRu: 'ABS / ESP — Антиблокировочная система и стабилизация',
    nameEn: 'ABS / ESP — Anti-Lock Braking & Stability',
    reqId: '760',
    respId: '768',
    descRu: 'Обрабатывает датчики скорости колёс, датчик угла поворота руля и гироскоп. Использует адресацию 0x760 → 0x768.',
    descEn: 'Processes wheel speed sensors, steering angle sensor, and yaw gyroscope. Addressing 0x760 → 0x768.',
    presets: [
      { labelRu: '22 F1 87 — Номер блока ABS (Bosch ESP 9.0)', labelEn: '22 F1 87 — ABS Part Number (Bosch ESP 9.0)', req: '03 22 F1 87 00 00 00 00', resp: '10 0D 62 F1 87 30 32 36\n21 35 39 35 36 31 32 00' },
      { labelRu: '22 2B 01 — Скорость колёс FL/FR/RL/RR (62 км/ч)', labelEn: '22 2B 01 — Wheel Speeds FL/FR/RL/RR (62 km/h)', req: '03 22 2B 01 00 00 00 00', resp: '07 62 2B 01 3E 3E 3D 3E' },
            { labelRu: '19 02 0F — Ошибка датчика колеса (C0034)', labelEn: '19 02 0F — Wheel Speed Sensor Fault (C0034)', req: '03 19 02 0F 00 00 00 00', resp: '06 59 02 FF 40 34 2F 00' },
      { labelRu: '2F 30 01 03 — Тест клапана сброса давления', labelEn: '2F 30 01 03 — Pressure release valve actuator test', req: '04 2F 30 01 03 00 00 00', resp: '04 6F 30 01 03 00 00 00' }
    ]
  },
  bcm: {
    nameRu: 'BCM / IPC — Блок кузовной электроники и приборка',
    nameEn: 'BCM / IPC — Body Control & Instrument Cluster',
    reqId: '720',
    respId: '728',
    descRu: 'Управляет светом, центральным замком, иммобилайзером и одометром приборной панели. Адресация 0x720 → 0x728.',
    descEn: 'Manages lighting, central locking, immobilizer, and cluster odometer. Addressing 0x720 → 0x728.',
    presets: [
      { labelRu: '22 DD 01 — Чтение одометра (124 560 км)', labelEn: '22 DD 01 — Read Odometer (124,560 km)', req: '03 22 DD 01 00 00 00 00', resp: '06 62 DD 01 01 E6 90 00' },
      { labelRu: '2E DD 01 — Попытка скрутить пробег (NRC 33)', labelEn: '2E DD 01 — Attempt odometer rollback (NRC 33)', req: '06 2E DD 01 00 C3 50 00', resp: '03 7F 2E 33 00 00 00 00' },
      { labelRu: '3E 00 — TesterPresent (поддержание сессии)', labelEn: '3E 00 — TesterPresent (keep session alive)', req: '02 3E 00 00 00 00 00 00', resp: '02 7E 00 00 00 00 00 00' },
      { labelRu: '11 01 — Жёсткая перезагрузка блока (Hard Reset)', labelEn: '11 01 — ECU Hard Reset', req: '02 11 01 00 00 00 00 00', resp: '02 51 01 00 00 00 00 00' }
    ]
  }
};

let activeEcuKey = 'ecm';

function decodeSingleCanLine(rawLine) {
  const en = isParserEn();
  const servicesDict = en ? UDS_SERVICES_EN : UDS_SERVICES_RU;
  const nrcDict = en ? UDS_NRC_CODES_EN : UDS_NRC_CODES_RU;
  const didsDict = en ? UDS_DIDS_EN : UDS_DIDS_RU;

  let clean = rawLine.trim().toUpperCase();
  if (!clean) return null;

  // Извлекаем опциональный префикс CAN ID (например "7E8:" или "[11:20:01] 7DF:")
  let canId = null;
  const idMatch = clean.match(/\b([0-9A-F]{3}|[0-9A-F]{8})\s*:/);
  if (idMatch) {
    canId = idMatch[1];
    clean = clean.slice(clean.indexOf(':') + 1);
  }

  const hexOnly = clean.replace(/[^0-9A-F]/g, '');
  if (hexOnly.length < 2 || hexOnly.length % 2 !== 0) {
    return {
      error: en
        ? `Invalid HEX sequence: "${rawLine.trim()}"`
        : `Некорректная HEX-последовательность: "${rawLine.trim()}"`
    };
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
    pciDesc = en
      ? `Single Frame (SF) — single frame, payload bytes: ${len}`
      : `Single Frame (SF) — одиночный кадр, полезных байт: ${len}`;
    payloadBytes = bytes.slice(1, 1 + len);
    payloadHex = hexStrs.slice(1, 1 + len);
  } else if (frameTypeNibble === 1) {
    const totalLen = ((pciByte & 0x0F) << 8) | (bytes[1] || 0);
    pciDesc = en
      ? `First Frame (FF) — first frame of ISO-TP multi-frame transfer, total length: ${totalLen} bytes`
      : `First Frame (FF) — первый кадр многокадровой передачи ISO-TP, общая длина: ${totalLen} байт`;
    payloadBytes = bytes.slice(2);
    payloadHex = hexStrs.slice(2);
  } else if (frameTypeNibble === 2) {
    const seq = pciByte & 0x0F;
    pciDesc = en
      ? `Consecutive Frame (CF) — consecutive frame #${seq} (ISO-TP data continuation)`
      : `Consecutive Frame (CF) — последующий кадр #${seq} (продолжение данных ISO-TP)`;
    const asciiStr = bytes.slice(1).map(b => (b >= 32 && b <= 126) ? String.fromCharCode(b) : '.').join('');
    return {
      canId,
      hexStrs,
      pciDesc,
      serviceDesc: en
        ? `Continuation of multi-frame data block (ASCII: "${asciiStr}")`
        : `Продолжение многокадрового блока данных (ASCII: "${asciiStr}")`,
      details: []
    };
  } else if (frameTypeNibble === 3) {
    const fsMap = en
      ? { 0: 'ContinueToSend (Allow transfer)', 1: 'Wait (Pause transfer)', 2: 'Overflow (Buffer overflow)' }
      : { 0: 'ContinueToSend (Разрешить передачу)', 1: 'Wait (Подождать)', 2: 'Overflow (Переполнение буфера)' };
    const fs = pciByte & 0x0F;
    pciDesc = en
      ? `Flow Control (FC) — stream control: ${fsMap[fs] || fs}, BlockSize=${bytes[1] ?? 0}, STmin=${bytes[2] ?? 0} ms`
      : `Flow Control (FC) — управление потоком: ${fsMap[fs] || fs}, BlockSize=${bytes[1] ?? 0}, STmin=${bytes[2] ?? 0} мс`;
    return {
      canId,
      hexStrs,
      pciDesc,
      serviceDesc: en ? 'ISO-TP flow acknowledgment frame' : 'Служебный кадр квитирования ISO-TP',
      details: []
    };
  } else {
    pciDesc = en
      ? 'Without ISO-TP PCI (ELM327 format / raw payload)'
      : 'Без ISO-TP PCI (формат ELM327 / сырой payload)';
    payloadBytes = bytes;
    payloadHex = hexStrs;
  }

  if (payloadBytes.length === 0) {
    return {
      canId,
      hexStrs,
      pciDesc,
      serviceDesc: en ? 'Empty payload' : 'Пустой полезный груз',
      details: []
    };
  }

  const sid = payloadBytes[0];
  const details = [];
  let serviceDesc = '';

  // 1. Отрицательный ответ (Negative Response 0x7F)
  if (sid === 0x7F) {
    const rejectedSid = payloadBytes[1] ?? 0;
    const nrc = payloadBytes[2] ?? 0;
    const rejHex = rejectedSid.toString(16).toUpperCase().padStart(2, '0');
    const nrcHex = nrc.toString(16).toUpperCase().padStart(2, '0');

    serviceDesc = en
      ? '❌ NEGATIVE RESPONSE (0x7F) — ECU rejected the request'
      : '❌ NEGATIVE RESPONSE (0x7F) — Блок отклонил запрос';

    details.push(
      en
        ? `Rejected service: 0x${rejHex} (${servicesDict[rejectedSid] || 'Unknown service'})`
        : `Отклонённый сервис: 0x${rejHex} (${servicesDict[rejectedSid] || 'Неизвестный сервис'})`
    );
    details.push(
      en
        ? `Reason code (NRC): 0x${nrcHex} — ${nrcDict[nrc] || 'Manufacturer-specific code'}`
        : `Код причины (NRC): 0x${nrcHex} — ${nrcDict[nrc] || 'Специфический код производителя'}`
    );
    return { canId, hexStrs, pciDesc, serviceDesc, details, isError: true };
  }

  // 2. Положительный ответ (SID >= 0x40) или запрос
  const isPositiveResp = (sid >= 0x41 && sid <= 0x4A) || (sid >= 0x50 && sid <= 0x7E);
  const baseSid = isPositiveResp ? (sid - 0x40) : sid;
  const dirLabel = isPositiveResp
    ? (en ? '✅ POSITIVE ECU RESPONSE' : '✅ ПОЛОЖИТЕЛЬНЫЙ ОТВЕТ ЭБУ')
    : (en ? '➡️ TESTER REQUEST' : '➡️ ЗАПРОС ДИАГНОСТА');

  serviceDesc = `${dirLabel}: ${servicesDict[baseSid] || (en ? `Service 0x${baseSid.toString(16).toUpperCase()}` : `Сервис 0x${baseSid.toString(16).toUpperCase()}`)}`;

  // Разбор специфики популярных сервисов
  if (baseSid === 0x01 && payloadBytes.length >= 2) {
    const pid = payloadBytes[1];
    const pidHex = pid.toString(16).toUpperCase().padStart(2, '0');
    details.push(`PID: 0x${pidHex}`);

    if (isPositiveResp && payloadBytes.length >= 3) {
      const A = payloadBytes[2];
      const B = payloadBytes[3] ?? 0;
      if (pid === 0x0C) {
        const rpmVal = ((A * 256 + B) / 4).toFixed(0);
        details.push(
          en
            ? `RPM calculation: ((0x${payloadHex[2]} * 256) + 0x${payloadHex[3]}) / 4 = ${rpmVal} rpm`
            : `Расчёт RPM: ((0x${payloadHex[2]} * 256) + 0x${payloadHex[3]}) / 4 = ${rpmVal} об/мин`
        );
      } else if (pid === 0x05) {
        details.push(en ? `ECT calculation: ${A} - 40 = ${A - 40} °C` : `Расчёт ECT: ${A} - 40 = ${A - 40} °C`);
      } else if (pid === 0x0D) {
        details.push(en ? `Vehicle speed: ${A} km/h` : `Расчёт скорости: ${A} км/ч`);
      } else if (pid === 0x0B) {
        details.push(en ? `Intake MAP pressure: ${A} kPa` : `Давление во впуске MAP: ${A} кПа`);
      } else if (pid === 0x0A) {
        details.push(en ? `Fuel rail pressure: ${A * 3} kPa` : `Давление топлива: ${A * 3} кПа`);
      } else if (pid === 0x06) {
        details.push(en ? `STFT1 fuel trim: ${((A / 1.28) - 100).toFixed(1)} %` : `Коррекция STFT1: ${((A / 1.28) - 100).toFixed(1)} %`);
      } else if (pid === 0x11) {
        details.push(en ? `Throttle position: ${((A * 100) / 255).toFixed(1)} %` : `Положение дросселя: ${((A * 100) / 255).toFixed(1)} %`);
      }
    }
  } else if (baseSid === 0x22 || baseSid === 0x2E) {
    if (payloadBytes.length >= 3) {
      const didHex = `${payloadHex[1]}${payloadHex[2]}`;
      details.push(
        `DID (Data Identifier): 0x${didHex} — ${didsDict[didHex] || (en ? 'OEM manufacturer parameter' : 'Параметр производителя (OEM)')}`
      );
      if (payloadBytes.length > 3) {
        const dataSlice = payloadBytes.slice(3);
        const ascii = dataSlice.map(b => (b >= 32 && b <= 126) ? String.fromCharCode(b) : '.').join('');
        details.push(
          en
            ? `Value (HEX): ${payloadHex.slice(3).join(' ')} | ASCII: "${ascii}"`
            : `Значение (HEX): ${payloadHex.slice(3).join(' ')} | ASCII: "${ascii}"`
        );
      }
    }
  } else if (baseSid === 0x10 && payloadBytes.length >= 2) {
    const sessMap = en
      ? { 0x01: 'DefaultSession (Standard)', 0x02: 'ProgrammingSession (Flashing)', 0x03: 'ExtendedDiagnosticSession (Extended)' }
      : { 0x01: 'DefaultSession (Стандартная)', 0x02: 'ProgrammingSession (Программирование/Flash)', 0x03: 'ExtendedDiagnosticSession (Расширенная)' };
    details.push(
      en
        ? `Session type: 0x${payloadHex[1]} — ${sessMap[payloadBytes[1]] || 'OEM Session'}`
        : `Тип сессии: 0x${payloadHex[1]} — ${sessMap[payloadBytes[1]] || 'OEM Session'}`
    );
  } else if (baseSid === 0x27 && payloadBytes.length >= 2) {
    const sub = payloadBytes[1];
    const subDesc = sub % 2 === 1
      ? (en ? 'Request Seed from ECU' : 'Запрос Seed от ЭБУ')
      : (en ? 'Send calculated Key' : 'Отправка вычисленного Key');
        details.push(
      en
        ? `Security level: 0x${payloadHex[1]} (${subDesc})`
        : `Уровень доступа: 0x${payloadHex[1]} (${subDesc})`
    );
    if (payloadBytes.length > 2) {
      details.push(
        en
          ? `Crypto token (Seed/Key): ${payloadHex.slice(2).join(' ')}`
          : `Крипто-токен (Seed/Key): ${payloadHex.slice(2).join(' ')}`
      );
    }
  }

  return { canId, hexStrs, pciDesc, serviceDesc, details, isError: false };
}

function runHexParser() {
  const input = document.getElementById('parserHexInput')?.value || '';
  const box = document.getElementById('parserResultBox');
  if (!box) return;

  const en = isParserEn();
  box.innerHTML = '';
  const lines = input.split(/\r?\n/).filter(l => l.trim());
  if (lines.length === 0) {
    box.innerHTML = `<div class="muted">${en ? 'Enter at least one line with HEX bytes.' : 'Введите хотя бы одну строку с HEX-байтами.'}</div>`;
    return;
  }

  lines.forEach((line) => {
    const parts = line.includes('->') ? line.split('->') : [line];

    parts.forEach((part) => {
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
  activeEcuKey = ecuKey;
  const mod = MULTI_ECU_MODULES[ecuKey];
  if (!mod) return;

  const en = isParserEn();

  document.querySelectorAll('.ecu-tab').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.ecu === ecuKey);
  });

  document.getElementById('ecuIdBadge').textContent = `0x${mod.reqId} → 0x${mod.respId}`;
  document.getElementById('ecuModuleDesc').textContent = en ? mod.descEn : mod.descRu;

  const list = document.getElementById('ecuPresetList');
  list.innerHTML = '';

  mod.presets.forEach((p) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'btn-mini ecu-preset-btn';
    btn.textContent = en ? p.labelEn : p.labelRu;
    btn.addEventListener('click', () => {
      const miniLog = document.getElementById('ecuMiniLog');
      const ts = new Date().toISOString().slice(11, 22);
      const respLines = p.resp.split('\n');
      const fullExchange = `${mod.reqId}: ${p.req}\n` + respLines.map(r => `${mod.respId}: ${r}`).join('\n');

      const row = document.createElement('div');
      row.className = 'log-line manual';
      row.style.cursor = 'pointer';
      row.title = isParserEn()
        ? 'Click to decode this exchange byte-by-byte on the left'
        : 'Нажмите, чтобы разобрать этот обмен по байтам слева';
      row.textContent = `[${ts}] ${mod.reqId}: ${p.req}  ->  ${mod.respId}: ${respLines[0]}${respLines.length > 1 ? ' (+CF)' : ''}`;
      row.addEventListener('click', () => {
        document.getElementById('parserHexInput').value = fullExchange;
        runHexParser();
      });

      miniLog.appendChild(row);
      miniLog.scrollTop = miniLog.scrollHeight;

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

  window.addEventListener('langChanged', () => {
    runHexParser();
    selectMultiEcu(activeEcuKey);
  });

  // Запускаем стартовый разбор и выбираем ECM по умолчанию
  runHexParser();
  selectMultiEcu('ecm');
}

initParser();

