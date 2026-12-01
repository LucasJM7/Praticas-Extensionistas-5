const CrecheNowNotifications = (() => {
  const { utils, NOTICE_TYPES, RESPONSE_TYPES, EVENT_TYPES, WEEKDAYS, WEEKDAYS_LONG } = CrecheNowConfig;
  const store = CrecheNowStorage;
  const esc = utils.escapeHtml;
  const el = id => document.getElementById(id);
  const openModal = id => el(id)?.classList.add('active');
  const closeModal = id => el(id)?.classList.remove('active');
  const MODES = ['week', 'month', 'year'];
  const MODE_LABEL = { week: 'Semana', month: 'Mês', year: 'Ano' };

  let currentSession = null;
  let currentClasses = null;

  const getSession = async () => {
    if (!currentSession) currentSession = await store.getSession();
    return currentSession;
  };

  const getMyClasses = async () => {
    if (currentClasses !== null) return currentClasses;
    const s = await getSession();
    if (!s) { currentClasses = []; return []; }
    if (s.role === 'parent') {
      const p = await store.getPerson(s.personId);
      currentClasses = [...new Set((p?.linkedStudentIds || []).map(id => store.getPerson(id)?.class_).filter(Boolean))];
    } else if (s.role === 'teacher') {
      currentClasses = [s.class];
    } else {
      currentClasses = null;
    }
    return currentClasses;
  };

  const resetCache = () => { currentSession = null; currentClasses = null; };
  const isUnread = (n, s) => s && s.role !== 'secretary' && !store.isRead(n, s.personId);

  const showToast = (msg, type = 'success') => {
    const c = el('toast-container') || document.body;
    const t = document.createElement('div');
    t.className = `toast align-items-center text-bg-${type} border-0 show`;
    t.innerHTML = `<div class="d-flex"><div class="toast-body">${esc(msg)}</div><button type="button" class="btn-close btn-close-white me-2 m-auto" data-bs-dismiss="toast"></button></div>`;
    c.appendChild(t);
    setTimeout(() => t.remove(), 4000);
  };

  const renderUserManagement = async () => {
    const container = el('user-management-container');
    if (!container) return;

    container.innerHTML = `
      <!-- CARD 1: CADASTRAR PESSOA -->
      <div class="card shadow-sm mb-4">
        <div class="card-header bg-primary text-white">
          <h5 class="mb-0">👤 Cadastrar Pessoa no Sistema</h5>
        </div>
        <div class="card-body">
          <div class="row mb-3">
            <div class="col-md-4">
              <label class="form-label fw-bold">Tipo *</label>
              <select class="form-select" id="person-type">
                <option value="">Selecione...</option>
                <option value="student">Aluno</option>
                <option value="parent">Responsável</option>
                <option value="teacher">Professor</option>
                <option value="secretary">Secretaria</option>
              </select>
            </div>
          </div>

          <div id="person-form-fields" style="display:none;">
            <div class="row mb-3">
              <div class="col-md-6">
                <label class="form-label fw-bold">Nome Completo *</label>
                <input type="text" class="form-control" id="person-name">
              </div>
              <div class="col-md-6">
                <label class="form-label">Telefone</label>
                <input type="text" class="form-control" id="person-phone" placeholder="(00) 00000-0000">
              </div>
            </div>

            <div class="row mb-3">
              <div class="col-md-6">
                <label class="form-label">Data de Nascimento</label>
                <input type="date" class="form-control" id="person-birth">
              </div>
              <div class="col-md-6" id="person-class-container" style="display:none;">
                <label class="form-label fw-bold">Turma *</label>
                <select class="form-select" id="person-class">
                  <option value="A">Turma A</option>
                  <option value="B">Turma B</option>
                </select>
              </div>
            </div>

            <div class="row mb-3" id="person-allergies-container" style="display:none;">
              <div class="col-md-12">
                <label class="form-label">Alergias / Observações de Saúde</label>
                <textarea class="form-control" id="person-allergies" rows="2"></textarea>
              </div>
            </div>

            <div class="row mb-3" id="person-junior-container" style="display:none;">
              <div class="col-md-12">
                <div class="form-check">
                  <input class="form-check-input" type="checkbox" id="person-junior">
                  <label class="form-check-label" for="person-junior">Secretaria Júnior (sem permissão de cadastro)</label>
                </div>
              </div>
            </div>

            <button type="button" class="btn btn-success" id="btn-save-person">💾 Salvar Pessoa</button>
          </div>
        </div>
      </div>

      <!-- CARD 2: CRIAR LOGIN (Abaixo do cadastro) -->
      <div class="card shadow-sm mb-4">
        <div class="card-header bg-warning text-dark">
          <h5 class="mb-0">🔑 Criar Login de Acesso</h5>
        </div>
        <div class="card-body">
          <p class="text-muted small mb-3">Vincule uma conta de acesso a uma pessoa já cadastrada. <strong>Alunos não aparecem aqui</strong>, pois não acessam o sistema.</p>
          
          <div class="row mb-3">
            <div class="col-md-6">
              <label class="form-label fw-bold">Selecione a Pessoa *</label>
              <select class="form-select" id="login-person-select">
                <option value="">Carregando pessoas...</option>
              </select>
            </div>
          </div>

          <div class="row mb-3">
            <div class="col-md-6">
              <label class="form-label fw-bold">Email de Login *</label>
              <input type="email" class="form-control" id="login-email">
            </div>
            <div class="col-md-6">
              <label class="form-label fw-bold">Senha *</label>
              <input type="password" class="form-control" id="login-password" minlength="6">
              <small class="text-muted">Mínimo 6 caracteres</small>
            </div>
          </div>

          <button type="button" class="btn btn-warning" id="btn-save-login">🔐 Criar Login</button>
        </div>
      </div>

      <!-- CARD 3: LISTA DE PESSOAS -->
      <div class="card shadow-sm">
        <div class="card-header bg-info text-white">
          <h5 class="mb-0">📋 Pessoas Cadastradas</h5>
        </div>
        <div class="card-body">
          <div id="people-list-table">Carregando...</div>
        </div>
      </div>
    `;

    el('person-type').addEventListener('change', () => {
      const type = el('person-type').value;
      el('person-form-fields').style.display = type ? 'block' : 'none';
      el('person-class-container').style.display = (type === 'student' || type === 'teacher') ? 'block' : 'none';
      el('person-allergies-container').style.display = type === 'student' ? 'block' : 'none';
      el('person-junior-container').style.display = type === 'secretary' ? 'block' : 'none';
    });

    el('btn-save-person').addEventListener('click', submitPersonForm);
    el('btn-save-login').addEventListener('click', submitLoginForm);

    await loadPeopleList();
    await loadPeopleForLoginDropdown();
  };

  const submitPersonForm = async () => {
    const type = el('person-type').value;
    const name = el('person-name').value.trim();
    
    if (!type || !name) return showToast('Tipo e Nome são obrigatórios.', 'warning');
    if ((type === 'student' || type === 'teacher') && !el('person-class').value) {
      return showToast('Turma é obrigatória.', 'warning');
    }

    const data = {
      name,
      phone: el('person-phone').value.trim() || null,
      birth_date: el('person-birth').value || null,
      role: type,
      class_: (type === 'student' || type === 'teacher') ? el('person-class').value : null,
      allergies: type === 'student' ? (el('person-allergies').value.trim() || null) : null,
      is_junior: type === 'secretary' ? el('person-junior').checked : false
    };

    try {
      const session = await getSession();
      const res = await fetch(`${CrecheNowConfig.API_BASE}/setup/create-person`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${session.token}` },
        body: JSON.stringify(data)
      });
      
      if (!res.ok) throw new Error((await res.json()).detail || 'Erro ao cadastrar');
      
      showToast((await res.json()).message, 'success');
      // Limpar form
      el('person-type').value = '';
      el('person-form-fields').style.display = 'none';
      el('person-name').value = '';
      el('person-phone').value = '';
      el('person-birth').value = '';
      el('person-allergies').value = '';
      
      await loadPeopleList();
      await loadPeopleForLoginDropdown();
    } catch (err) {
      showToast(err.message, 'danger');
    }
  };

  const submitLoginForm = async () => {
    const personId = el('login-person-select').value;
    const email = el('login-email').value.trim();
    const password = el('login-password').value;

    if (!personId || !email || password.length < 6) {
      return showToast('Selecione a pessoa, informe email e senha (mín. 6 caracteres).', 'warning');
    }

    try {
      const session = await getSession();
      const res = await fetch(`${CrecheNowConfig.API_BASE}/setup/create-login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${session.token}` },
        body: JSON.stringify({ person_id: +personId, email, senha: password })
      });
      
      if (!res.ok) throw new Error((await res.json()).detail || 'Erro ao criar login');
      
      showToast((await res.json()).message, 'success');
      el('login-person-select').value = '';
      el('login-email').value = '';
      el('login-password').value = '';
      
      await loadPeopleList();
      await loadPeopleForLoginDropdown();
    } catch (err) {
      showToast(err.message, 'danger');
    }
  };

  const loadPeopleList = async () => {
    const container = el('people-list-table');
    try {
      const session = await getSession();
      const res = await fetch(`${CrecheNowConfig.API_BASE}/people/`, {
        headers: { 'Authorization': `Bearer ${session.token}` }
      });
      if (!res.ok) throw new Error('Falha na autenticação (401). Faça login novamente.');
      
      const people = await res.json();
      const typeLabels = { student: 'Aluno', parent: 'Responsável', teacher: 'Professor', secretary: 'Secretaria' };
      const typeColors = { student: 'primary', parent: 'success', teacher: 'warning', secretary: 'info' };

      container.innerHTML = `
        <div class="table-responsive">
          <table class="table table-sm table-hover">
            <thead class="table-light"><tr><th>Nome</th><th>Tipo</th><th>Turma</th><th>Telefone</th></tr></thead>
            <tbody>
              ${people.map(p => `<tr>
                <td>${esc(p.name)}</td>
                <td><span class="badge bg-${typeColors[p.type] || 'secondary'}">${typeLabels[p.type] || p.type}</span></td>
                <td>${esc(p.class_ || '—')}</td>
                <td>${esc(p.phone || '—')}</td>
              </tr>`).join('')}
            </tbody>
          </table>
        </div>`;
    } catch (err) {
      container.innerHTML = `<p class="text-danger">Erro: ${esc(err.message)}. <a href="#" onclick="localStorage.clear(); location.reload();">Clique aqui para fazer login novamente</a>.</p>`;
    }
  };

  const loadPeopleForLoginDropdown = async () => {
    const select = el('login-person-select');
    try {
      const session = await getSession();
      const res = await fetch(`${CrecheNowConfig.API_BASE}/setup/people-without-login`, {
        headers: { 'Authorization': `Bearer ${session.token}` }
      });
      if (!res.ok) throw new Error('Falha na autenticação');
      
      const people = (await res.json()).filter(p => !p.has_login);
      const typeLabels = { parent: 'Responsável', teacher: 'Professor', secretary: 'Secretaria' };
      
      select.innerHTML = '<option value="">Selecione uma pessoa...</option>' +
        people.map(p => `<option value="${p.id}">${esc(p.name)} (${typeLabels[p.type] || p.type}${p.class_ ? ` - ${esc(p.class_)}` : ''})</option>`).join('');
        
      if (people.length === 0) {
        select.innerHTML = '<option value="">Todas as pessoas elegíveis já possuem login</option>';
      }
    } catch (err) {
      select.innerHTML = '<option value="">Erro ao carregar</option>';
    }
  };

  const renderFeed = async (filter = 'all', containerId = 'carousel-inner-notifs') => {
    const c = el(containerId);
    if (!c) return;
    try {
      const s = await getSession();
      const cls = await getMyClasses();
      let all = await store.getNotifications();
      if (cls) all = all.filter(n => !n.target_class || n.target_class === 'all' || cls.includes(n.target_class));
      const list = all.filter(n => filter === 'all' || n.type === filter);
      const isSecretary = s?.role === 'secretary';
      
      c.innerHTML = list.length ? list.map((n, i) => `
        <div class="carousel-item ${i === 0 ? 'active' : ''}">
          <div class="notify-card ${!isSecretary && isUnread(n, s) ? 'unread' : ''}">
            <div class="d-flex justify-content-between"><h5 class="fw-bold mb-0">${esc(n.title)}</h5>
            <span class="badge ${!isSecretary && isUnread(n, s) ? 'bg-warning text-dark' : 'bg-secondary'}">${!isSecretary && isUnread(n, s) ? 'Novo' : 'Lido'}</span></div>
            <p class="text-muted mb-1">${esc(n.body)}</p>
            <small class="text-muted">${utils.formatDateTimeBR(n.date)}</small>
          </div>
        </div>`).join('') : '<div class="carousel-item active"><div class="notify-card text-center text-muted">Nenhum comunicado.</div></div>';
    } catch (err) {
      if (err.message.includes('401')) CrecheNowAuth.logout();
    }
  };

  const renderSent = async () => {
    const t = el('sent-notifications');
    if (!t) return;
    try {
      const n = await store.getNotifications();
      t.innerHTML = n.length ? n.map(s => `<tr><td class="small">${esc(s.title)}</td><td>${esc(s.type)}</td><td class="small text-muted">${utils.formatDateTimeBR(s.date)}</td></tr>`).join('') : '<tr><td colspan="3" class="text-center text-muted py-3">Nenhum envio.</td></tr>';
    } catch (err) {
      if (err.message.includes('401')) CrecheNowAuth.logout();
    }
  };

  const updateInboxBadge = async () => {
    const b = el('inboxBadge');
    if (b) { b.textContent = '0'; b.style.display = 'none'; }
  };

  const renderCalendarPreview = async () => {
    const c = el('cal-preview');
    if (!c) return;
    c.innerHTML = '<div class="card-body py-2 text-center text-muted">Calendário</div>';
  };

  const renderAgenda = async () => {
    const c = el('agenda-list');
    if (!c) return;
    c.innerHTML = '<div class="text-center text-muted py-3">Agenda</div>';
  };

  const renderCardapio = async () => {
    const c = el('cardapio-list');
    if (!c) return;
    c.innerHTML = '<div class="text-center text-muted py-3">Cardápio</div>';
  };

  const renderRoutineForParent = async (studentId) => {
    const today = el('routine-today');
    if (!today) return;
    try {
      const routines = await store.getRoutinesByStudent(studentId);
      const iso = utils.todayISO();
      const r = routines.find(x => x.date.startsWith(iso));
      if (!r) {
        today.innerHTML = '<p class="text-muted text-center mt-4">Nenhum registro de rotina para hoje ainda.</p>';
        return;
      }
      if (!r.attendance) {
        today.innerHTML = '<div class="absent-message text-center"><div style="font-size:2.5rem">😷</div><div class="mt-2">A criança não foi hoje</div></div>';
        return;
      }
      const q = r.questions || {};
      const ic = v => v === 'sim' ? '<span class="text-success fw-bold">Sim</span>' : '<span class="text-danger fw-bold">Não</span>';
      today.innerHTML = `<div class="routine-grid">
        <div class="routine-item">Atenção: ${ic(q.attention)}</div><div class="routine-item">Deveres: ${ic(q.homework)}</div>
        <div class="routine-item">Colegas: ${ic(q.peers)}</div>
        <div class="routine-item" style="grid-column:1/-1">Alimentação: ${ic(q.food)}</div></div>
        ${r.comment ? '<div class="click-hint mt-2 text-primary">Clique para ver detalhes</div>' : ''}`;
      today.onclick = () => {
        if(r.comment) alert(`Comentário: ${r.comment}`);
      };
    } catch (err) {
      if (err.message.includes('401')) CrecheNowAuth.logout();
    }
  };

  const renderTeacherDashboard = async () => {
    const s = await getSession();
    if (!s || s.role !== 'teacher') return;
    try {
      const allStudents = await store.getStudents();
      const students = allStudents.filter(x => x.class_ === s.class);
      const sel = el('routineStudentSelect');
      if (sel) sel.innerHTML = '<option value="">Escolha um aluno...</option>' + students.map(x => `<option value="${x.person_id}">${esc(x.name)}</option>`).join('');
    } catch (err) {
      if (err.message.includes('401')) CrecheNowAuth.logout();
    }
  };

  const initRole = async (s) => {
    resetCache();
    currentSession = s;

    if (s.role === 'secretary' && !s.isJunior) {
      await renderUserManagement();
    }

    if (s.role === 'parent') {
      await renderFeed();
      await renderCardapio();
      await renderCalendarPreview();
      await updateInboxBadge();
    } else if (s.role === 'teacher') {
      el('teacherClassDisplay').textContent = s.class || '';
      await renderFeed();
      await renderTeacherDashboard();
      await renderAgenda();
      await renderCardapio();
      await renderCalendarPreview();
      await updateInboxBadge();
    } else if (s.role === 'secretary') {
      await renderSent();
      await renderFeed('all', 'staff-carousel-inner-notifs');
      await renderCalendarPreview();
      await updateInboxBadge();
    }
  };

  return {
    init: () => {},
    initRole,
    showToast,
    renderFeed,
    renderAgenda,
    renderCardapio,
    renderCalendarPreview
  };
})();
