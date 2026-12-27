// Переключение вкладок верхнего меню
document.querySelectorAll('.nav-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.nav-btn').forEach(b => b.classList.remove('active'));
    document.querySelectorAll('.tab-panel').forEach(p => p.classList.remove('active'));
    btn.classList.add('active');
    document.getElementById(`tab-${btn.dataset.tab}`).classList.add('active');
  });
});

async function refreshProfilesCatalog() {
  const res = await fetch('/api/profiles');
  if (!res.ok) return;
  const list = await res.json();

  simState.slots = list;
  renderTftScreen();

  // Автозагрузка первого слота в симулятор при старте
  if (list.length > 0 && !simState.rawProfile) {
    const first = await fetch(`/api/profiles/${list[0].id}`);
    if (first.ok) loadProfileIntoSimulator(await first.json());
  }

  const grid = document.getElementById('profilesGrid');
  grid.innerHTML = '';
  list.forEach((item, idx) => {
    const card = document.createElement('div');
    card.className = 'profile-card';
    card.innerHTML = `
      <div>
        <div class="muted" style="font-size:12px;">SLOT #0${idx + 1} • Код марки: 0x${item.makeCode.toString(16).toUpperCase().padStart(2, '0')}</div>
        <h3>${item.make} ${item.model}</h3>
        <p class="muted" style="margin-top:6px;">${item.desc || 'Конфигурация ЭБУ'}</p>
      </div>
      <div class="profile-actions">
        <button class="btn-primary" data-run="${item.id}">▶️ Запустить на стенде</button>
        <button data-dl="${item.id}">⬇️ JSON</button>
      </div>
    `;

    card.querySelector('[data-run]').addEventListener('click', async () => {
      const pRes = await fetch(`/api/profiles/${item.id}`);
      if (pRes.ok) {
        simState.activeSlotIdx = idx;
        simState.cursorIdx = idx;
        loadProfileIntoSimulator(await pRes.json());
        document.querySelector('.nav-btn[data-tab="simulator"]').click();
      }
    });

    card.querySelector('[data-dl]').addEventListener('click', () => {
      window.location.href = `/api/profiles/${item.id}`;
    });

    grid.appendChild(card);
  });
}

document.getElementById('uploadProfileInput').addEventListener('change', async (e) => {
  const file = e.target.files?.[0];
  if (!file) return;
  const form = new FormData();
  form.append('file', file);

  const res = await fetch('/api/profiles/upload', { method: 'POST', body: form });
  if (res.ok) {
    await refreshProfilesCatalog();
  } else {
    const err = await res.json();
    alert(err.detail || 'Ошибка загрузки профиля');
  }
  e.target.value = '';
});

refreshProfilesCatalog();