  const loginForm = el('loginForm');
  if (loginForm) {
    loginForm.addEventListener('submit', async e => {
      e.preventDefault();
      if (!loginForm.checkValidity()) { loginForm.classList.add('was-validated'); return; }
      const errorDiv = el('loginError');
      if (errorDiv) errorDiv.classList.add('d-none');
      const res = await CrecheNowAuth.login(el('email').value.trim(), el('senha').value, el('lgpdConsent').checked);
      if (res.success) { 
        const session = await CrecheNowStorage.getSession();
        const map = { parent: 'dashboard-parent.html', secretary: 'dashboard-staff.html', teacher: 'dashboard-teacher.html' }; 
        location.href = CrecheNowConfig.BASE_PATH + map[session.role]; 
      } else {
        if (errorDiv) {
          errorDiv.textContent = res.msg;
          errorDiv.classList.remove('d-none');
        }
      }
    });
  }
