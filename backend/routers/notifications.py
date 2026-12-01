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
      <!-- BOTÕES CENTRAIS -->
      <div class="d-flex justify-content-center gap-3 my-4 flex-wrap">
        <button type="button" class="btn btn-primary btn-lg px-4" id="btn-abrir-cadastro">
          👤 Cadastrar Pessoa
        </button>
        <button type="button" class="btn btn-warning btn-lg px-4" id="btn-abrir-login">
          🔑 Adicionar Login
        </button>
      </div>

      <!-- LISTA DE PESSOAS -->
      <div class="card shadow-sm mt-4">
        <div class="card-header bg-info text-white">
          <h5 class="mb-0">📋 Pessoas Cadastradas no Sistema</h5>
        </div>
        <div class="card-body">
          <div id="people-list-table">Carregando...</div>
        </div>
      </div>

      <!-- MODAL: CADASTRAR PESSOA -->
      <div class="modal-overlay" id="modalCadastrarPessoa">
        <div class="modal-content" style="max-width: 600px;">
          <div class="modal-header bg-primary text-white">
            <h5 class="mb-0">👤 Cadastrar Nova Pessoa</h5>
            <button type="button" class="btn-close btn-close-white" data-close="modalCadastrarPessoa"></button>
          </div>
          <div class="modal-body">
            <div class="mb-3">
              <label class="form-label fw-bold">Tipo *</label>
              <select class="form-select" id="modal-person-type">
                <option value="">Selecione...</option>
                <option value="student">Aluno</option>
                <option value="parent">Responsável</option>
                <option value="teacher">Professor</option>
                <option value="secretary">Secretaria</option>
              </select>
            </div>

            <div id="modal-person-fields" style="display:none;">
              <div class="mb-3">
                <label class="form-label fw-bold">Nome Completo *</label>
                <input type="text" class="form-control" id="modal-person-name">
              </div>
              <div class="row mb-3">
                <div class="col-md-6">
                  <label class="form-label">Telefone</label>
                  <input type="text" class="form-control" id="modal-person-phone" placeholder="(00) 00000-0000">
                </div>
                <div class="col-md-6">
                  <label class="form-label">Data de Nascimento</label>
                  <input type="date" class="form-control" id="modal-person-birth">
                </div>
              </div>
              <div class="mb-3" id="modal-person-class-container" style="display:none;">
                <label class="form-label fw-bold">Turma *</label>
                <select class="form-select" id="modal-person-class">
                  <option value="A">Turma A</option>
                  <option value="B">Turma B</option>
                </select>
              </div>
              <div class="mb-3" id="modal-person-allergies-container" style="display:none;">
                <label class="form-label">Alergias / Observações de Saúde</label>
                <textarea class="form-control" id="modal-person-allergies" rows="2"></textarea>
              </div>
              <div class="mb-3" id="modal-person-junior-container" style="display:none;">
                <div class="form-check">
                  <input class="form-check-input" type="checkbox" id="modal-person-junior">
                  <label class="form-check-label" for="modal-person-junior">Secretaria Júnior (sem permissão de cadastro)</label>
                </div>
              </div>
            </div>
          </div>
          <div class="modal-footer">
            <button type="button" class="btn btn-secondary" data-close="modalCadastrarPessoa">Cancelar</button>
            <button type="button" class="btn btn-success" id="btn-save-person-modal">💾 Salvar Pessoa</button>
          </div>
        </div>
      </div>

      <!-- MODAL: CRIAR LOGIN -->
      <div class="modal-overlay" id="modalCriarLogin">
        <div class="modal-content" style="max-width: 500px;">
          <div class="modal-header bg-warning text-dark">
            <h5 class="mb-0">🔑 Adicionar Login de Acesso</h5>
            <button type="button" class="btn-close" data-close="modalCriarLogin"></button>
          </div>
          <div class="modal-body">
            <div class="alert alert-info small">
              <strong>Nota:</strong> Alunos não aparecem nesta lista, pois não possuem acesso ao sistema.
            </div>
            <div class="mb-3">
              <label class="form-label fw-bold">Selecione a Pessoa *</label>
              <select class="form-select" id="modal-login-person-select">
                <option value="">Carregando pessoas elegíveis...</option>
              </select>
            </div>
            <div class="mb-3">
              <label class="form-label fw-bold">Email de Login *</label>
              <input type="email" class="form-control" id="modal-login-email">
            </div>
            <div class="mb-3">
              <label class="form-label fw-bold">Senha *</label>
              <input type="password" class="form-control" id="modal-login-password" minlength="6">
              <small class="text-muted">Mínimo 6 caracteres</small>
            </div>
          </div>
          <div class="modal-footer">
            <button type="button" class="btn btn-secondary" data-close="modalCriarLogin">Cancelar</button>
            <button type="button" class="btn btn-warning" id="btn-save-login-modal">🔐 Criar Login</button>
          </div>
        </div>
      </div>
    `;

    el('btn-abrir-cadastro').addEventListener('click', () => openModal('modalCadastrarPessoa'));
    el('btn-abrir-login').addEventListener('click', () => {
      loadPeopleForLoginDropdown();
      openModal('modalCriarLogin');
    });

    el('modal-person-type').addEventListener('change', () => {
      const type = el('modal-person-type').value;
      el('modal-person-fields').style.display = type ? 'block' : 'none';
      el('modal-person-class-container').style.display = (type === 'student' || type === 'teacher') ? 'block' : 'none';
      el('modal-person-allergies-container').style.display = type === 'student' ? 'block' : 'none';
      el('modal-person-junior-container').style.display = type === 'secretary' ? 'block' : 'none';
    });

    el('btn-save-person-modal').addEventListener('click', submitPersonForm);
    el('btn-save-login-modal').addEventListener('click', submitLoginForm);

    await loadPeopleList();
  };

  const submitPersonForm = async () => {
    const type = el('modal-person-type').value;
    const name = el('modal-person-name').value.trim();
    
    if (!type || !name) return showToast('Tipo e Nome são obrigatórios.', 'warning');
    if ((type === 'student' || type === 'teacher') && !el('modal-person-class').value) {
      return showToast('Turma é obrigatória.', 'warning');
    }

    const data = {
      name,
      phone: el('modal-person-phone').value.trim() || null,
      birth_date: el('modal-person-birth').value || null,
      role: type,
      class_: (type === 'student' || type === 'teacher') ? el('modal-person-class').value : null,
      allergies: type === 'student' ? (el('modal-person-allergies').value.trim() || null) : null,
      is_junior: type === 'secretary' ? el('modal-person-junior').checked : false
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
      closeModal('modalCadastrarPessoa');
      
      el('modal-person-type').value = '';
      el('modal-person-fields').style.display = 'none';
      el('modal-person-name').value = '';
      el('modal-person-phone').value = '';
      el('modal-person-birth').value = '';
      el('modal-person-allergies').value = '';
      
      await loadPeopleList();
    } catch (err) {
      showToast(err.message, 'danger');
    }
  };

  const submitLoginForm = async () => {
    const personId = el('modal-login-person-select').value;
    const email = el('modal-login-email').value.trim();
    const password = el('modal-login-password').value;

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
      closeModal('modalCriarLogin');
      
      el('modal-login-person-select').value = '';
      el('modal-login-email').value = '';
      el('modal-login-password').value = '';
      
      await loadPeopleList();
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
      if (!res.ok) throw new Error('Falha na autenticação. Faça login novamente.');
      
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
    const select = el('modal-login-person-select');
    select.innerHTML = '<option value="">Carregando...</option>';
    try {
      const session = await getSession();
      const res = await fetch(`${CrecheNowConfig.API_BASE}/setup/people-without-login`, {
        headers: { 'Authorization': `Bearer ${session.token}` }
      });
      if (!res.ok) throw new Error('Falha na autenticação');
      
      const people = (await res.json()).filter(p => !p.has_login);
      const typeLabels = { parent: 'Responsável', teacher: 'Professor', secretary: 'Secretaria' };
      
      if (people.length === 0) {
        select.innerHTML = '<option value="">Todas as pessoas elegíveis já possuem login</option>';
        return;
      }
      
      select.innerHTML = '<option value="">Selecione uma pessoa...</option>' +
        people.map(p => `<option value="${p.id}">${esc(p.name)} (${typeLabels[p.type] || p.type}${p.class_ ? ` - ${esc(p.class_)}` : ''})</option>`).join('');
        
    } catch (err) {
      select.innerHTML = '<option value="">Erro ao carregar lista</option>';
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
      console.error("Erro no feed:", err);
    }
  };

  const renderSent = async () => {
    const t = el('sent-notifications');
    if (!t) return;
    try {
      const n = await store.getNotifications();
      t.innerHTML = n.length ? n.map(s => `<tr><td class="small">${esc(s.title)}</td><td>${esc(s.type)}</td><td class="small text-muted">${utils.formatDateTimeBR(s.date)}</td></tr>`).join('') : '<tr><td colspan="3" class="text-center text-muted py-3">Nenhum envio.</td></tr>';
    } catch (err) {
      console.error("Erro em sent:", err);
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
      today.onclick = () => { if(r.comment) alert(`Comentário: ${r.comment}`); };
    } catch (err) {
      console.error("Erro rotina:", err);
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
      console.error("Erro teacher dash:", err);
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
