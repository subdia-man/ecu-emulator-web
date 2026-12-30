// ==========================================
// МОДУЛЬНЫЙ ЗАГРУЗЧИК ВКЛАДОК И РОУТЕР
// ==========================================
async function loadViews() {
  const panels = document.querySelectorAll('.tab-panel[data-view]');
  const tasks = Array.from(panels).map(async (panel) => {
    const url = panel.dataset.view;
    try {
      const res = await fetch(url);
      if (res.ok) {
        panel.innerHTML = await res.text();
      } else {
        panel.innerHTML = `<div class="card"><p class="muted">Раздел в разработке (${url})</p></div>`;
      }
    } catch (err) {
      console.error(`Ошибка загрузки ${url}:`, err);
    }
  });

  await Promise.all(tasks);
}

function loadScript(src) {
  return new Promise((resolve) => {
    const s = document.createElement('script');
    s.src = `${src}?v=${Date.now()}`; // Всегда грузим свежую версию скрипта
    s.onload = resolve;
    s.onerror = () => {
      console.warn(`Скрипт ${src} ещё не создан, пропускаем.`);
      resolve();
    };
    document.body.appendChild(s);
  });
}

function initNavigation() {
  const buttons = document.querySelectorAll('.nav-btn[data-tab]');
  const panels = document.querySelectorAll('.tab-panel');

  buttons.forEach((btn) => {
    btn.addEventListener('click', () => {
      const target = btn.dataset.tab;
      buttons.forEach((b) => b.classList.toggle('active', b === btn));
      panels.forEach((p) => p.classList.toggle('active', p.id === `tab-${target}`));

      // Сообщаем модулям о переключении вкладки (пригодится для синхронизации Гаража и Стенда)
      window.dispatchEvent(new CustomEvent('tabChanged', { detail: { tab: target } }));
    });
  });
}

async function initFooterAndStats() {
  // 1. Клики по карте сайта в подвале -> плавный переход на вкладку и скролл вверх
  document.querySelectorAll('[data-goto-tab]').forEach((link) => {
    link.addEventListener('click', (e) => {
      e.preventDefault();
      const tabName = link.dataset.gotoTab;
      document.querySelector(`.nav-btn[data-tab="${tabName}"]`)?.click();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
  });

  // 2. Кнопка "Наверх"
  document.getElementById('btnScrollTop')?.addEventListener('click', () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  });

  // 3. Запрос к реальному счётчику посетителей на бэкенде
  try {
    const res = await fetch('/api/stats/hit', { method: 'POST' });
    if (res.ok) {
      const data = await res.json();
      const uEl = document.getElementById('statUniqueCount');
      const tEl = document.getElementById('statTodayCount');
      if (uEl) uEl.textContent = data.unique_visitors.toLocaleString('ru-RU');
      if (tEl) tEl.textContent = data.online_today.toLocaleString('ru-RU');
    }
  } catch (err) {
    console.warn('Stats unavailable:', err);
  }
}

document.addEventListener('DOMContentLoaded', async () => {
  await loadViews();
  await loadScript('js/i18n.js');
  if (typeof initI18n === 'function') initI18n();
  await loadScript('js/auth.js');
  if (typeof initAuth === 'function') await initAuth();

  initNavigation();
  initFooterAndStats();

  // Последовательно подключаем модули вкладок после того, как вся HTML-разметка в DOM
  await loadScript('js/simulator.js');
  await loadScript('js/profiles.js');
  await loadScript('js/garage.js');
  await loadScript('js/parser.js');
  await loadScript('js/wiki.js');
  await loadScript('js/oscilloscope.js');
});
