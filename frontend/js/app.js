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
  return new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = src;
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

document.addEventListener('DOMContentLoaded', async () => {
  await loadViews();
  await loadScript('js/i18n.js');
  if (typeof initI18n === 'function') initI18n();
  initNavigation();

  // Последовательно подключаем модули вкладок после того, как вся HTML-разметка в DOM
  await loadScript('js/simulator.js');
  await loadScript('js/profiles.js');
  await loadScript('js/garage.js');
  await loadScript('js/parser.js');
  await loadScript('js/wiki.js');
  await loadScript('js/oscilloscope.js');
});
