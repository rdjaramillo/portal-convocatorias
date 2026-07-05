/**
 * login.js — Vista de login y registro con pestañas.
 */
const LoginView = (() => {

  function render(container) {
    container.innerHTML = `
      <div class="auth-page">
        <div class="auth-card">
          <div class="auth-header">
            <h1>🏛️ Portal de Convocatorias</h1>
            <p>Accede para gestionar tus convocatorias favoritas</p>
          </div>
          <div class="auth-tabs">
            <button class="auth-tab active" data-tab="login">Iniciar Sesión</button>
            <button class="auth-tab" data-tab="register">Registrarse</button>
          </div>

          <!-- Login Form -->
          <form id="loginForm" class="auth-form">
            <div class="form-group">
              <label for="loginEmail">Email</label>
              <input type="email" id="loginEmail" placeholder="correo@ejemplo.com" required autocomplete="email">
            </div>
            <div class="form-group">
              <label for="loginPassword">Contraseña</label>
              <input type="password" id="loginPassword" placeholder="••••••••" required autocomplete="current-password">
            </div>
            <div class="form-error" id="loginError"></div>
            <button type="submit" class="btn btn-primary btn-full">Ingresar</button>
          </form>

          <!-- Register Form -->
          <form id="registerForm" class="auth-form" style="display:none">
            <div class="form-group">
              <label for="regName">Nombre</label>
              <input type="text" id="regName" placeholder="Tu nombre" required minlength="1" maxlength="100">
            </div>
            <div class="form-group">
              <label for="regEmail">Email</label>
              <input type="email" id="regEmail" placeholder="correo@ejemplo.com" required autocomplete="email">
            </div>
            <div class="form-group">
              <label for="regPassword">Contraseña</label>
              <input type="password" id="regPassword" placeholder="Mínimo 8 caracteres" required minlength="8">
            </div>
            <div class="form-group">
              <label for="regPassword2">Confirmar Contraseña</label>
              <input type="password" id="regPassword2" placeholder="Repite la contraseña" required minlength="8">
            </div>
            <div class="form-error" id="registerError"></div>
            <button type="submit" class="btn btn-primary btn-full">Crear Cuenta</button>
          </form>
        </div>
      </div>
    `;

    bindEvents(container);
  }

  function bindEvents(container) {
    const loginForm = container.querySelector('#loginForm');
    const registerForm = container.querySelector('#registerForm');
    const tabs = container.querySelectorAll('.auth-tab');
    const loginError = container.querySelector('#loginError');
    const registerError = container.querySelector('#registerError');

    // Tabs
    tabs.forEach(tab => {
      tab.addEventListener('click', () => {
        tabs.forEach(t => t.classList.remove('active'));
        tab.classList.add('active');
        const target = tab.dataset.tab;
        loginForm.style.display = target === 'login' ? 'block' : 'none';
        registerForm.style.display = target === 'register' ? 'block' : 'none';
        loginError.textContent = '';
        registerError.textContent = '';
      });
    });

    // Login submit
    loginForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      loginError.textContent = '';
      const email = container.querySelector('#loginEmail').value.trim();
      const password = container.querySelector('#loginPassword').value;

      if (!email || !password) {
        loginError.textContent = 'Completa todos los campos.';
        return;
      }

      try {
        const { data } = await API.post('/api/auth/login', { username: email, password });
        localStorage.setItem('token', data.access_token);
        localStorage.setItem('user', JSON.stringify(data.user));
        window.location.hash = 'search';
      } catch (err) {
        loginError.textContent = err.message;
      }
    });

    // Register submit
    registerForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      registerError.textContent = '';
      const name = container.querySelector('#regName').value.trim();
      const email = container.querySelector('#regEmail').value.trim();
      const password = container.querySelector('#regPassword').value;
      const password2 = container.querySelector('#regPassword2').value;

      if (!name || !email || !password) {
        registerError.textContent = 'Completa todos los campos.';
        return;
      }
      if (password !== password2) {
        registerError.textContent = 'Las contraseñas no coinciden.';
        return;
      }
      if (password.length < 8) {
        registerError.textContent = 'La contraseña debe tener al menos 8 caracteres.';
        return;
      }

      try {
        await API.post('/api/auth/register', { name, email, password });
        showToast('¡Registro exitoso! Ahora inicia sesión.', 'success');
        // Switch to login tab
        tabs[0].click();
        container.querySelector('#loginEmail').value = email;
      } catch (err) {
        registerError.textContent = err.message;
      }
    });
  }

  return { render };
})();
