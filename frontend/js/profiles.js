// ==========================================
// МОДУЛЬ БИБЛИОТЕКИ ПРОФИЛЕЙ ЭБУ (RU / EN)
// ==========================================

function isProfilesEn() {
  return document.documentElement.lang === 'en' || localStorage.getItem('ecu_lang') === 'en';
}

const PROFILE_DESC_EN_MAP = {
  '2.0 Duratec HE • Исправный ХХ': '2.0 Duratec HE • Healthy Idle',
  '1.6 H4M • Подсос воздуха (STFT +24%)': '1.6 H4M • Intake Vacuum Leak (STFT +24%)',
  '1.5 Turbo • Разгон в движении': '1.5 Turbo • Driving Acceleration',
  '2.0T GW4N20 • Нормальная работа': '2.0T GW4N20 • Normal Operation',
  '1.6 K7M • Пропуски 1-го цилиндра': '1.6 K7M • Cylinder #1 Misfire'
};

async function refreshProfilesCatalog() {
  const res = await fetch('api/profiles');
  if (!res.ok) return;
  const list = await res.json();

  simState.slots = list;
  renderTftScreen();

  // Автозагрузка первого слота в симулятор при старте
  if (list.length > 0 && !simState.rawProfile) {
    const first = await fetch(`api/profiles/${list[0].id}`);
    if (first.ok) loadProfileIntoSimulator(await first.json());
  }

  const grid = document.getElementById('profilesGrid');
  if (!grid) return;
  grid.innerHTML = '';

  const isEn = isProfilesEn();
  const curUser = window.currentUser || null;
  const isAdmin = curUser?.role === 'admin';

  list.forEach((item, idx) => {
    const canDelete = Boolean(curUser && (isAdmin || (item.author && item.author === curUser.username)));
    const authorLabel = item.author || 'Official';

    const card = document.createElement('div');
    card.className = 'profile-card';
    card.innerHTML = `
      <div>
        <div class="muted" style="font-size:12px;">
          SLOT #0${idx + 1} • ${isEn ? 'Make' : 'Код марки'}: 0x${item.makeCode.toString(16).toUpperCase().padStart(2, '0')} • 👤 ${authorLabel}
        </div>
        <h3>${item.make} ${item.model}</h3>
        <p class="muted" style="margin-top:6px;">${item.desc || (isEn ? 'ECU Configuration' : 'Конфигурация ЭБУ')}</p>
      </div>
      <div class="profile-actions">
        <button class="btn-primary" data-run="${item.id}">${isEn ? '▶️ Launch on Bench' : '▶️ Запустить на стенде'}</button>
        <button data-dl="${item.id}">⬇️ JSON</button>
        ${canDelete ? `<button type="button" class="btn-warn" data-del="${item.id}" title="${isEn ? 'Delete profile' : 'Удалить профиль'}">🗑️</button>` : ''}
      </div>
    `;

    card.querySelector('[data-run]').addEventListener('click', async () => {
      const pRes = await fetch(`api/profiles/${item.id}`);
      if (pRes.ok) {
        simState.activeSlotIdx = idx;
        simState.cursorIdx = idx;
        loadProfileIntoSimulator(await pRes.json());
        document.querySelector('.nav-btn[data-tab="simulator"]')?.click();
      }
    });

    card.querySelector('[data-dl]').addEventListener('click', () => {
      window.location.href = `api/profiles/${item.id}`;
    });

    const delBtn = card.querySelector('[data-del]');
    if (delBtn) {
      delBtn.addEventListener('click', async () => {
        const confirmMsg = isEn
          ? `Delete profile "${item.make} ${item.model}"?`
          : `Удалить профиль «${item.make} ${item.model}»?`;
        if (!confirm(confirmMsg)) return;

        const token = typeof getAuthToken === 'function' ? getAuthToken() : '';
        const delRes = await fetch(`api/profiles/${item.id}`, {
          method: 'DELETE',
          headers: token ? { Authorization: `Bearer ${token}` } : {}
        });

        if (delRes.ok) {
          await refreshProfilesCatalog();
        } else {
          const errData = await delRes.json().catch(() => ({}));
          alert(errData.detail || (isEn ? 'Failed to delete profile' : 'Не удалось удалить профиль'));
        }
      });
    }

    grid.appendChild(card);
  });
}

document.getElementById('uploadProfileInput')?.addEventListener('change', async (e) => {
  const file = e.target.files?.[0];
  if (!file) return;
  const form = new FormData();
  form.append('file', file);
  const headers = {};

  if (typeof getAuthToken === 'function' && getAuthToken()) {
    headers['Authorization'] = `Bearer ${getAuthToken()}`;
  }

  const res = await fetch('api/profiles/upload', { 
    method: 'POST',
    headers, 
    body: form 
  });

  if (res.ok) {
    await refreshProfilesCatalog();
  } else {
    const err = await res.json();
    alert(err.detail || (isProfilesEn() ? 'Profile upload error' : 'Ошибка загрузки профиля'));
  }
  e.target.value = '';
});

window.addEventListener('authChanged', () => {
  if (typeof refreshProfilesCatalog === 'function') {
    refreshProfilesCatalog();
  }
});

window.addEventListener('langChanged', () => {
  if (typeof refreshProfilesCatalog === 'function') {
    refreshProfilesCatalog();
  }
});

refreshProfilesCatalog();