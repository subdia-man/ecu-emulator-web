// ==========================================
// МОДУЛЬ РЕГИСТРАЦИИ И АВТОРИЗАЦИИ (JWT / BEARER)
// ==========================================
window.currentUser = null;

function getAuthToken() {
  return localStorage.getItem('ecu_auth_token') || '';
}

function setAuthSession(token, user) {
  if (token && user) {
    localStorage.setItem('ecu_auth_token', token);
    window.currentUser = user;
  } else {
    localStorage.removeItem('ecu_auth_token');
    window.currentUser = null;
  }
  updateAuthHeaderUi();
  window.dispatchEvent(new CustomEvent('authChanged', { detail: { user: window.currentUser } }));
}

function updateAuthHeaderUi() {
  const btn = document.getElementById('btnAuthOpen');
  if (!btn) return;
  const isEn = document.documentElement.lang === 'en' || localStorage.getItem('ecu_lang') === 'en';

  if (window.currentUser) {
    const isAdmin = window.currentUser.role === 'admin';
    const roleTag = isAdmin ? ' [ADMIN]' : '';
    btn.textContent = `👤 ${window.currentUser.username}${roleTag}`;
    btn.classList.add('logged-in');
    btn.style.borderColor = isAdmin ? '#f59e0b' : 'rgba(34, 197, 94, 0.35)';
    btn.style.color = isAdmin ? '#fbbf24' : '#4ade80';
  } else {
    btn.textContent = isEn ? '👤 Sign In' : '👤 Войти';
    btn.classList.remove('logged-in');
    btn.style.borderColor = '';
    btn.style.color = '';
  }
}

function localizeAuthModal() {
  const isEn = document.documentElement.lang === 'en' || localStorage.getItem('ecu_lang') === 'en';
  const setTxt = (id, ru, en) => {
    const el = document.getElementById(id);
    if (el) el.textContent = isEn ? en : ru;
  };
  setTxt('tabAuthLogin', '🔑 Вход', '🔑 Sign In');
  setTxt('tabAuthRegister', '📝 Регистрация', '📝 Sign Up');
  setTxt('lblLoginUser', 'Логин или Email', 'Username or Email');
  setTxt('lblLoginPass', 'Пароль', 'Password');
  setTxt('btnSubmitLogin', 'Войти в аккаунт', 'Sign In');
  setTxt('lblRegUser', 'Имя пользователя (Логин)', 'Username');
  setTxt('lblRegEmail', 'Email', 'Email');
  setTxt('lblRegPass', 'Пароль (от 6 символов)', 'Password (min 6 chars)');
  setTxt('btnSubmitReg', 'Создать аккаунт', 'Create Account');
}

function openAuthModal(mode = 'login') {
  const modal = document.getElementById('authModal');
  if (!modal) return;
  localizeAuthModal();
  switchAuthMode(mode);
  modal.style.display = 'flex';
}

function closeAuthModal() {
  const modal = document.getElementById('authModal');
  if (modal) modal.style.display = 'none';
}

function switchAuthMode(mode) {
  document.querySelectorAll('.auth-tab').forEach((t) => {
    t.classList.toggle('active', t.dataset.authMode === mode);
  });
  document.getElementById('formLogin').style.display = mode === 'login' ? 'flex' : 'none';
  document.getElementById('formRegister').style.display = mode === 'register' ? 'flex' : 'none';
  document.getElementById('authErrorBox').style.display = 'none';
  document.getElementById('regErrorBox').style.display = 'none';
  document.getElementById('formVerifyCode').style.display = 'none';
}

async function openProfileModal() {
  const modal = document.getElementById('profileModal');
  if (!modal || !window.currentUser) return;

  const isEn = document.documentElement.lang === 'en' || localStorage.getItem('ecu_lang') === 'en';
  const u = window.currentUser;

  const nameEl = document.getElementById('profModalName');
  const emailEl = document.getElementById('profModalEmail');
  const roleBadge = document.getElementById('profModalRole');
  const adminSection = document.getElementById('adminUsersSection');

  if (nameEl) nameEl.textContent = u.username;
  if (emailEl) emailEl.textContent = u.email || '';

  if (roleBadge) {
    roleBadge.textContent = u.role === 'admin'
      ? (u.is_root ? '👑 ROOT ADMIN' : '🛡️ ADMIN')
      : (isEn ? '👤 USER' : '👤 ПОЛЬЗОВАТЕЛЬ');
    roleBadge.className = u.role === 'admin' ? 'pill warn' : 'pill ok';
  }

  if (adminSection) {
    if (u.role === 'admin') {
      adminSection.style.display = 'block';
      await loadUsersForAdminPanel();
    } else {
      adminSection.style.display = 'none';
    }
  }

  modal.style.display = 'flex';
}

async function loadUsersForAdminPanel() {
  const listEl = document.getElementById('adminUsersList');
  if (!listEl) return;
  const isEn = document.documentElement.lang === 'en' || localStorage.getItem('ecu_lang') === 'en';
  const canGrant = Boolean(window.currentUser?.is_root);

  listEl.innerHTML = `<div class="muted" style="font-size:12px;">${isEn ? 'Loading users...' : 'Загрузка списка пользователей...'}</div>`;

  try {
    const res = await fetch('/api/auth/users', {
      headers: { Authorization: `Bearer ${getAuthToken()}` }
    });
    if (!res.ok) {
      listEl.innerHTML = `<div class="auth-error">${isEn ? 'Access denied' : 'Нет прав для просмотра списка'}</div>`;
      return;
    }
    const users = await res.json();

    listEl.innerHTML = '';
    users.forEach((item) => {
      const row = document.createElement('div');
      row.style.cssText = 'display:flex; justify-content:space-between; align-items:center; gap:8px; padding:8px 10px; background:#1e293b; border-radius:6px; font-size:12px;';

      const info = document.createElement('div');
      info.innerHTML = `<strong>${item.username}</strong> <span class="muted">(${item.email})</span>`;

      const right = document.createElement('div');
      if (item.is_root) {
        right.innerHTML = `<span class="pill warn">${isEn ? '👑 Root Admin' : '👑 Главный админ'}</span>`;
      } else if (canGrant) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = item.role === 'admin' ? 'btn-mini btn-warn' : 'btn-mini';
        btn.textContent = item.role === 'admin'
          ? (isEn ? 'Revoke Admin' : 'Снять админа')
          : (isEn ? 'Make Admin' : 'Назначить админом');

        btn.addEventListener('click', async () => {
          const nextRole = item.role === 'admin' ? 'user' : 'admin';
          const r = await fetch('/api/auth/set_role', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${getAuthToken()}`
            },
            body: JSON.stringify({ user_id: item.id, role: nextRole })
          });
          if (r.ok) {
            await loadUsersForAdminPanel();
          }
        });
        right.appendChild(btn);
      } else {
        right.innerHTML = `<span class="pill">${item.role.toUpperCase()}</span>`;
      }

      row.appendChild(info);
      row.appendChild(right);
      listEl.appendChild(row);
    });
  } catch (e) {
    listEl.innerHTML = `<div class="auth-error">${isEn ? 'Failed to load users' : 'Ошибка загрузки пользователей'}</div>`;
  }
}

async function initAuth() {
  const openBtn = document.getElementById('btnAuthOpen');
  const closeBtn = document.getElementById('btnAuthClose');
  const modal = document.getElementById('authModal');
  const profModal = document.getElementById('profileModal');

  // Открытие окна входа (для гостя) или окна профиля/админки (для авторизованного)
  openBtn?.addEventListener('click', () => {
    if (window.currentUser) {
      openProfileModal();
    } else {
      openAuthModal('login');
    }
  });

  // Закрытие модального окна входа/регистрации
  closeBtn?.addEventListener('click', closeAuthModal);
  modal?.addEventListener('click', (e) => {
    if (e.target === modal) closeAuthModal();
  });

  // Закрытие модального окна профиля/админки и кнопка выхода
  document.getElementById('btnProfClose')?.addEventListener('click', () => {
    if (profModal) profModal.style.display = 'none';
  });
  profModal?.addEventListener('click', (e) => {
    if (e.target === profModal) profModal.style.display = 'none';
  });
  document.getElementById('btnLogoutConfirm')?.addEventListener('click', () => {
    if (profModal) profModal.style.display = 'none';
    setAuthSession(null, null);
  });

  // Переключение вкладок Вход / Регистрация
  document.querySelectorAll('.auth-tab').forEach((tab) => {
    tab.addEventListener('click', () => switchAuthMode(tab.dataset.authMode));
  });

  // Отправка формы Входа
  document.getElementById('formLogin')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const errBox = document.getElementById('authErrorBox');
    errBox.style.display = 'none';

    const login = document.getElementById('inpLoginUser').value;
    const password = document.getElementById('inpLoginPass').value;

    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ login, password })
      });
      const data = await res.json();
      if (!res.ok) {
        errBox.textContent = data.detail || 'Ошибка входа';
        errBox.style.display = 'block';
        return;
      }
      setAuthSession(data.token, data.user);
      closeAuthModal();
    } catch (err) {
      errBox.textContent = 'Ошибка соединения с сервером';
      errBox.style.display = 'block';
    }
  });

  let pendingVerifyEmail = '';
  // Отправка формы Регистрации (Шаг 1 -> отправка кода на Email)
  document.getElementById('formRegister')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const errBox = document.getElementById('regErrorBox');
    errBox.style.display = 'none';

    const username = document.getElementById('inpRegUser').value;
    const email = document.getElementById('inpRegEmail').value;
    const password = document.getElementById('inpRegPass').value;

    const submitBtn = document.getElementById('btnSubmitReg');
    if (submitBtn) submitBtn.disabled = true;

    try {
      const res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, email, password })
      });
      const data = await res.json();
      if (!res.ok) {
        errBox.textContent = data.detail || 'Ошибка регистрации';
        errBox.style.display = 'block';
        return;
      }

      if (data.step === 'verify_code') {
        pendingVerifyEmail = data.email;
        document.getElementById('formRegister').style.display = 'none';
        document.getElementById('verifyEmailTarget').textContent = pendingVerifyEmail;
        document.getElementById('inpVerifyCode').value = '';
        document.getElementById('verifyErrorBox').style.display = 'none';
        document.getElementById('formVerifyCode').style.display = 'flex';
      } else if (data.token) {
        setAuthSession(data.token, data.user);
        closeAuthModal();
      }
    } catch (err) {
      errBox.textContent = 'Ошибка соединения с сервером';
      errBox.style.display = 'block';
    } finally {
      if (submitBtn) submitBtn.disabled = false;
    }
  });

  // Шаг 2: Проверка 6-значного кода
  document.getElementById('formVerifyCode')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const errBox = document.getElementById('verifyErrorBox');
    errBox.style.display = 'none';

    const code = document.getElementById('inpVerifyCode').value.trim();
    try {
      const res = await fetch('/api/auth/verify_code', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: pendingVerifyEmail, code })
      });
      const data = await res.json();
      if (!res.ok) {
        errBox.textContent = data.detail || 'Неверный код';
        errBox.style.display = 'block';
        return;
      }
      setAuthSession(data.token, data.user);
      closeAuthModal();
    } catch (err) {
      errBox.textContent = 'Ошибка соединения с сервером';
      errBox.style.display = 'block';
    }
  });

  document.getElementById('btnBackToReg')?.addEventListener('click', () => {
    switchAuthMode('register');
  });

  // Проверка сохранённого токена при загрузке страницы (подтягивает актуальную роль из БД)
  const savedToken = getAuthToken();
  if (savedToken) {
    try {
      const res = await fetch('/api/auth/me', {
        headers: { Authorization: `Bearer ${savedToken}` }
      });
      if (res.ok) {
        const data = await res.json();
        setAuthSession(savedToken, data.user);
      } else {
        setAuthSession(null, null);
      }
    } catch {
      updateAuthHeaderUi();
    }
  } else {
    updateAuthHeaderUi();
  }
}

window.addEventListener('langChanged', () => {
  updateAuthHeaderUi();
  localizeAuthModal();
});
