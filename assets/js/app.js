(function () {
  'use strict';
  const el = (id) => document.getElementById(id);

  async function init() {
    await CrecheNowAuth.init();
    if (!(await CrecheNowAuth.checkSession())) return;

    if (typeof CrecheNowNotifications !== 'undefined') CrecheNowNotifications.init();

    const s = await CrecheNowStorage.getSession();
    document.body.dataset.role = s?.role || 'guest';

    const nameEl = el('userNameDisplay') || el('teacherInfo');
    if (s && nameEl) nameEl.textContent = s.name + (s.class ? ` (Turma ${s.class})` : '') + (s.isJunior ? ' [Júnior]' : '');

    if (s && typeof CrecheNowNotifications !== 'undefined') {
      try {
        await CrecheNowNotifications.initRole(s);
        CrecheNowNotifications.startTutorialIfFirstRun();
      } catch (e) {
        if (typeof CrecheNowNotifications !== 'undefined') CrecheNowNotifications.showToast('Erro ao carregar o painel: ' + e.message, 'danger');
        console.error(e);
      }
    }

    setupLoginForm();
    setupMobileSwitcher();
    setupTeacherView();
    setupRoutineForm();
    setupKeyboard();
    setupServiceWorker();
  }

  function setupLoginForm() {
    const loginForm = el('loginForm');
    if (!loginForm) return;
    loginForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (!loginForm.checkValidity()) { loginForm.classList.add('was-validated'); return; }
      const errorDiv = el('loginError');
      if (errorDiv) errorDiv.classList.add('d-none');
      const email = el('email').value.trim();
      const senha = el('senha').value;
      const lgpd = el('lgpdConsent').checked;
      const res = await CrecheNowAuth.login(email, senha, lgpd);
      if (res.success) {
        const session = await CrecheNowStorage.getSession();
        const iface = localStorage.getItem('crechenow_interface') || 'A';
        const suffix = iface === 'B' ? '-b' : '';
        const map = { 
          parent: `dashboard-parent${suffix}.html`, 
          secretary: `dashboard-staff${suffix}.html`, 
          teacher: `dashboard-teacher${suffix}.html` 
        };
        console.log('[APP] Login bem-sucedido. Interface:', iface, '→', map[session.role]);
        location.href = CrecheNowConfig.BASE_PATH + map[session.role];
      } else {
        if (errorDiv) { errorDiv.textContent = res.msg; errorDiv.classList.remove('d-none'); }
        if (typeof CrecheNowNotifications !== 'undefined') CrecheNowNotifications.showToast(res.msg, 'danger');
      }
    });
  }

  function setupMobileSwitcher() {
    const main = document.querySelector('.dashboard-main');
    if (!main) return;
    const cols = main.querySelectorAll('.dashboard-row > *');
    if (!cols.length) return;
    const bar = document.createElement('div');
    bar.className = 'mobile-switcher';
    cols.forEach((c, i) => {
      c.dataset.mobilePanel = i;
      const b = document.createElement('button');
      b.className = 'btn btn-sm btn-outline-primary mobile-switch-btn';
      b.textContent = c.dataset.mobileLabel || 'Seção ' + (i + 1);
      b.dataset.mobilePanel = i;
      bar.appendChild(b);
    });
    main.prepend(bar);
    const activate = (i) => {
      cols.forEach((c) => c.classList.toggle('mobile-active', c.dataset.mobilePanel === String(i)));
      bar.querySelectorAll('.mobile-switch-btn').forEach((b) => b.classList.toggle('active', b.dataset.mobilePanel === String(i)));
    };
    bar.addEventListener('click', (e) => {
      const b = e.target.closest('.mobile-switch-btn');
      if (b) activate(b.dataset.mobilePanel);
    });
    activate(cols.length > 1 ? '1' : '0');
  }

  function setupTeacherView() {
    document.querySelectorAll('[data-teacher-view]').forEach((b) => {
      b.addEventListener('click', () => {
        document.querySelectorAll('.teacher-view').forEach((v) => (v.style.display = 'none'));
        document.querySelectorAll('[data-teacher-view]').forEach((x) => x.classList.remove('active'));
        b.classList.add('active');
        const target = document.querySelector(`.teacher-view[data-view="${b.dataset.teacherView}"]`);
        if (target) target.style.display = 'flex';
      });
    });
  }

  function setupRoutineForm() {
    const form = el('teacherRoutineForm');
    if (!form) return;
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const s = await CrecheNowStorage.getSession();
      const studentId = el('routineStudentSelect').value;
      const att = el('routineAttendance').value;
      if (!studentId) return CrecheNowNotifications.showToast('Selecione um aluno.', 'warning');
      if (!att) return CrecheNowNotifications.showToast('Marque presença ou falta.', 'warning');
      if ((await CrecheNowStorage.hasRoutineTodayForStudent(studentId)) &&
          !confirm('Já existe registro de rotina para este aluno hoje. Sobrescrever?')) return;
      const gr = (n) => document.querySelector(`input[name="${n}"]:checked`)?.value || 'nao';
      const isPresent = att === 'present';
      try {
        await CrecheNowStorage.addRoutine({
          student_id: +studentId,
          teacher_person_id: s.personId,
          attendance: isPresent,
          questions: isPresent ? { attention: gr('q2'), homework: gr('q3'), peers: gr('q4'), food: gr('q5') } : null,
          comment: isPresent ? el('routineComment').value : ''
        });
        form.reset();
        const qc = el('routineQuestionsContainer');
        if (qc) qc.classList.add('d-none');
        CrecheNowNotifications.showToast('Rotina registrada.');
        await CrecheNowNotifications.initRole(s);
      } catch (err) {
        CrecheNowNotifications.showToast('Erro ao salvar: ' + err.message, 'danger');
      }
    });
    const attSelect = el('routineAttendance');
    if (attSelect) attSelect.addEventListener('change', (e) => {
      const qc = el('routineQuestionsContainer');
      if (qc) qc.classList.toggle('d-none', e.target.value !== 'present');
    });
    const toggleHist = el('toggleRoutineHistory');
    if (toggleHist) toggleHist.addEventListener('click', () => el('routine-history')?.classList.toggle('d-none'));
  }

  function setupKeyboard() {
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') document.querySelectorAll('.modal-overlay.active').forEach((m) => m.classList.remove('active'));
    });
  }

  function setupServiceWorker() {
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register(CrecheNowConfig.BASE_PATH + 'service-worker.js', { scope: CrecheNowConfig.BASE_PATH }).catch(() => {});
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
