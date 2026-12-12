const CrecheNowNotifications = (() => {
  const { utils, NOTICE_TYPES, RESPONSE_TYPES, EVENT_TYPES, WEEKDAYS, WEEKDAYS_LONG, RELATIONSHIPS } = CrecheNowConfig;
  const store = CrecheNowStorage;
  const esc = utils.escapeHtml;
  const el = id => document.getElementById(id);
  const openModal = id => el(id)?.classList.add('active');
  const closeModal = id => el(id)?.classList.remove('active');
  const ICONS = ['🎵', '🤸', '📚', '🎭', '⚽', '🍎', '🎲', '🎂'];
  const MODES = ['week', 'month', 'year'];
  const MODE_LABEL = { week: 'Semana', month: 'Mês', year: 'Ano' };
  const MONTH_NAMES = ['Janeiro','Fevereiro','Março','Abril','Maio','Junho','Julho','Agosto','Setembro','Outubro','Novembro','Dezembro'];

  let currentSession = null;
  let currentClasses = null;
  const getSession = async () => { if (!currentSession) currentSession = await store.getSession(); return currentSession; };

  const ALL_PERMS = ['can_create_people','can_edit_menu','can_edit_calendar','can_send_notices',
    'can_edit_agenda','can_manage_logins','can_manage_permissions','can_register_routines','can_send_messages','can_respond_notices'];
  const PERM_LABELS = {
    can_create_people: '🧑‍🤝‍🧑 Cadastrar pessoas', can_edit_menu: '🍽️ Editar cardápio',
    can_edit_calendar: '📅 Editar calendário/eventos', can_send_notices: '📢 Enviar comunicados',
    can_edit_agenda: '📝 Editar agenda', can_manage_logins: '🔑 Criar logins',
    can_manage_permissions: '⚙️ Gerenciar permissões', can_register_routines: '📋 Registrar rotina',
    can_send_messages: '💬 Enviar recados', can_respond_notices: '✅ Responder comunicados'
  };
  const defaultPerms = (role) => {
    const b = {}; ALL_PERMS.forEach(p => b[p] = false);
    if (role === 'secretary') ALL_PERMS.forEach(p => b[p] = true);
    else if (role === 'teacher') { b.can_edit_agenda = true; b.can_register_routines = true; b.can_send_messages = true; }
    else if (role === 'parent') { b.can_send_messages = true; b.can_respond_notices = true; }
    return b;
  };
  const hasPermission = (perm) => {
    const s = currentSession || store.get('crechenow_session');
    if (!s) return false;
    const perms = s.permissions;
    if (!perms) return true;
    return perms[perm] !== false;
  };
  const ACTION_PERMS = {
    'open-cardapio-editor':'can_edit_menu','open-school-calendar':'can_edit_calendar','open-notice':'can_send_notices',
    'open-agenda-editor':'can_edit_agenda','open-staff-management':'can_create_people','open-login-management':'can_manage_logins',
    'open-permissions-management':'can_manage_permissions'
  };

  const getMyClasses = async () => {
    if (currentClasses !== null) return currentClasses;
    const s = await getSession();
    if (!s) { currentClasses = []; return []; }
    if (s.role === 'parent') {
      const p = await store.getPerson(s.personId);
      const students = await store.getStudents();
      const kids = students.filter(st => (p?.linkedStudentIds || []).includes(st.id));
      currentClasses = [...new Set(kids.map(k => k.class_).filter(Boolean))];
    } else if (s.role === 'teacher') currentClasses = [s.class];
    else currentClasses = null;
    return currentClasses;
  };
  const resetCache = () => { currentSession = null; currentClasses = null; };
  const isUnread = (n, s) => s && s.role !== 'secretary' && !store.isRead(n, s.personId);

  const responseZoneHTML = (n, s) => {
    if (!n.response_type || s?.role !== 'parent') return '';
    if (n.response_type === 'Sim/Não') return `<div class="response-zone mt-2"><small class="fw-bold">Responder:</small>
      <button class="btn btn-sm ms-2 btn-outline-success" data-action="respond" data-notice="${n.id}" data-value="sim">Sim</button>
      <button class="btn btn-sm ms-1 btn-outline-danger" data-action="respond" data-notice="${n.id}" data-value="nao">Não</button></div>`;
    return `<div class="response-zone mt-2"><small class="fw-bold">Responder:</small>
      <div class="d-flex gap-2 mt-1"><input type="text" class="form-control form-control-sm" data-role="response-text" placeholder="Sua resposta...">
      <button class="btn btn-sm btn-success" data-action="respond-text" data-notice="${n.id}">Enviar</button></div></div>`;
  };

  const showToast = (msg, type = 'success') => {
    const c = el('toast-container') || document.body;
    const t = document.createElement('div');
    t.className = `toast align-items-center text-bg-${type} border-0 show`;
    t.innerHTML = `<div class="d-flex"><div class="toast-body">${esc(msg)}</div><button type="button" class="btn-close btn-close-white me-2 m-auto" data-bs-dismiss="toast"></button></div>`;
    c.appendChild(t); setTimeout(() => t.remove(), 4000);
  };

  const showConfirm = (title, message, onYes) => {
    let ov = el('confirmModal');
    if (!ov) {
      ov = document.createElement('div');
      ov.id = 'confirmModal'; ov.className = 'modal-overlay';
      ov.innerHTML = `<div class="modal-box" style="max-width:420px;text-align:center">
        <h4 class="mb-2" id="confirmTitle"></h4><p class="text-muted small mb-4" id="confirmMsg"></p>
        <div class="d-flex gap-2 justify-content-center">
          <button class="btn btn-outline-secondary px-4" id="confirmNo">Cancelar</button>
          <button class="btn btn-danger px-4" id="confirmYes">Confirmar</button>
        </div></div>`;
      document.body.appendChild(ov);
      ov.addEventListener('click', e => { if (e.target === ov) ov.classList.remove('active'); });
    }
    el('confirmTitle').textContent = title;
    el('confirmMsg').textContent = message;
    const yes = el('confirmYes'), no = el('confirmNo');
    const close = () => ov.classList.remove('active');
    yes.onclick = () => { close(); onYes && onYes(); };
    no.onclick = close;
    ov.classList.add('active');
  };

  const renderFeed = async (filter = 'all', containerId = 'carousel-inner-notifs') => {
    const c = el(containerId); if (!c) return;
    try {
      const s = await getSession(); const cls = await getMyClasses();
      let all = await store.getNotifications();
      if (cls) all = all.filter(n => !n.target_class || n.target_class === 'all' || cls.includes(n.target_class));
      const list = all.filter(n => filter === 'all' || n.type === filter);
      const isSecretary = s?.role === 'secretary';
      c.innerHTML = list.length ? list.map((n, i) => `
        <div class="carousel-item ${i === 0 ? 'active' : ''}">
          <div class="notify-card ${!isSecretary && isUnread(n, s) ? 'unread' : ''}" data-type="${esc(n.type)}">
            <div class="d-flex justify-content-between align-items-start mb-1"><h5 class="fw-bold mb-0">${esc(n.title)}</h5>
            <span class="badge ${!isSecretary && isUnread(n, s) ? 'bg-warning text-dark' : 'bg-secondary'}">${!isSecretary && isUnread(n, s) ? 'Novo' : (isSecretary ? 'Enviado' : 'Lido')}</span></div>
            <p class="text-muted mb-1 notify-body">${esc(n.body)}</p>${!isSecretary ? responseZoneHTML(n, s) : ''}
            <div class="d-flex justify-content-between align-items-center mt-auto gap-2"><small class="text-muted">${utils.formatDateTimeBR(n.date)}</small>
            ${!isSecretary && isUnread(n, s) ? `<button class="btn btn-sm btn-outline-success" data-action="mark-read" data-item-id="${n.id}">Marcar lido</button>` : ''}</div>
          </div></div>`).join('')
        : '<div class="carousel-item active"><div class="notify-card"><div class="text-center text-muted">Nenhum comunicado encontrado.</div></div></div>';
      refreshCarousel(containerId.replace('inner-', ''));
    } catch (err) { showToast('Erro ao carregar comunicados: ' + err.message, 'danger'); }
  };

  const refreshCarousel = (id = 'notifications-carousel') => {
    const n = el(id); if (!n || !window.bootstrap?.Carousel) return;
    bootstrap.Carousel.getInstance(n)?.dispose();
    new bootstrap.Carousel(n, { interval: 6000, ride: 'carousel' });
  };

  const renderCalendarPreview = async (id = 'cal-preview') => {
    const c = el(id); if (!c) return;
    const cls = await getMyClasses(); const week = utils.getWeekDates();
    const allAgenda = await store.getAgenda(); const agenda = allAgenda.filter(a => !cls || cls.includes(a.class));
    const events = await store.getEvents();
    const chips = week.map(d => {
      const on = store.isSchoolDaySync(d);
      const ag = on ? agenda.find(a => a.date === d) : null; const ev = events.find(e => e.date === d);
      return `<div class="cal-chip ${on ? '' : 'off'}"><div class="chip-day">${WEEKDAYS[utils.getWeekdayIndex(d)]} ${+d.slice(8)}</div>
        <div class="chip-icon">${on ? (ag ? esc(ag.icon || '📌') : '·') : (ev ? '📣' : '🚫')}</div>${ev ? '<span class="chip-dot" title="Evento"></span>' : ''}</div>`;
    }).join('');
    c.innerHTML = `<div class="card-header hud-a py-2 d-flex justify-content-between align-items-center">
        <h5 class="mb-0 fs-6">Calendário</h5><small class="text-white-50">clique para expandir</small></div>
      <div class="card-body py-2"><div class="cal-chips">${chips}</div></div>`;
  };

  const maxMode = async () => { const s = await getSession(); if (s?.role === 'secretary') return 'year'; return store.getCalendarAccess(s?.role || 'parent'); };

  const navBar = (prefix, view, ref, allowed) => `
    <div class="d-flex justify-content-between align-items-center mb-2">
      <button type="button" class="btn btn-sm btn-outline-secondary" data-action="${prefix}-prev">‹</button>
      ${allowed.length ? `<div class="btn-group btn-group-sm">${allowed.map(m => `<button type="button" class="btn ${view === m ? 'btn-success' : 'btn-outline-success'}" data-action="${prefix}-view" data-view="${m}">${MODE_LABEL[m]}</button>`).join('')}</div>` : '<span></span>'}
      <button type="button" class="btn btn-sm btn-outline-secondary" data-action="${prefix}-next">›</button>
    </div>`;

  const handleNav = (e, prefix, modalId, rerender) => {
    const btn = e.target.closest(`[data-action^="${prefix}-"]`); if (!btn) return false;
    const modal = el(modalId); if (!modal || !modal.classList.contains('active')) return false;
    const view = modal.dataset.view || 'week'; const ref = utils.parseISO(modal.dataset.ref || utils.todayISO());
    const act = btn.dataset.action;
    if (act === `${prefix}-view`) { modal.dataset.view = btn.dataset.view; modal.dataset.ref = utils.toISODate(ref); }
    else { const dir = act.endsWith('next') ? 1 : -1;
      if (view === 'week') ref.setDate(ref.getDate() + 7 * dir); else if (view === 'month') ref.setMonth(ref.getMonth() + dir); else ref.setFullYear(ref.getFullYear() + dir);
      modal.dataset.ref = utils.toISODate(ref); }
    rerender(); return true;
  };

  const renderCalendarView = async () => {
    const modal = el('calendarModal'); const body = el('calendarViewBody'); if (!body) return;
    const mode = modal.dataset.view || 'week'; const ref = utils.parseISO(modal.dataset.ref || utils.todayISO());
    const cls = await getMyClasses();
    const allAgenda = await store.getAgenda(); const agenda = allAgenda.filter(a => !cls || cls.includes(a.class));
    const events = await store.getEvents(); const allCardapio = await store.getCardapio();
    const hasEvent = d => events.some(e => e.date === d);
    const hasAula = d => store.isSchoolDaySync(d);

    if (mode === 'year') {
      body.classList.add('cal-year-scroll');
      let html = `<div class="cal-year-legend"><span><i class="dot aula"></i>Dia de aula</span><span><i class="dot ev"></i>Tem evento</span><span><i class="dot off"></i>Sem aula</span></div>
        <div class="calendar-year-grid">`;
      for (let m = 0; m < 12; m++) {
        const first = new Date(ref.getFullYear(), m, 1);
        const lead = first.getDay();
        const nDays = utils.daysInMonth(ref.getFullYear(), m);
        let cells = '';
        for (let i = 0; i < lead; i++) cells += '<span class="mini-day empty"></span>';
        for (let day = 1; day <= nDays; day++) {
          const d = `${ref.getFullYear()}-${utils.pad(m + 1)}-${utils.pad(day)}`;
          const ev = hasEvent(d); const aula = hasAula(d);
          const color = ev ? 'ev' : (aula ? 'aula' : 'off');
          cells += `<span class="mini-day ${color}" title="${esc(d)}">${day}</span>`;
        }
        html += `<div class="mini-month" data-action="goto-month" data-month="${m}" title="Clique para ver ${MONTH_NAMES[m]}">
          <div class="mini-month-title">${MONTH_NAMES[m]}</div>
          <div class="mini-week">${WEEKDAYS.map(w => `<span class="mini-dow">${w}</span>`).join('')}</div>
          <div class="mini-grid">${cells}</div></div>`;
      }
      html += '</div>';
      body.innerHTML = html;
    } else {
      body.classList.remove('cal-year-scroll');
      const dates = mode === 'month' ? utils.getMonthDates(ref.getFullYear(), ref.getMonth()) : utils.getWeekDates(utils.mondayOf(ref));
      const cells = [];
      for (const d of dates) {
        const dt = utils.parseISO(d); const on = store.isSchoolDaySync(d);
        const ag = on ? agenda.filter(a => a.date === d) : [];
        const ca = on ? allCardapio.filter(c => c.date === d && c.meal) : [];
        const ev = events.filter(x => x.date === d);
        const hasContent = ag.length || ca.length || ev.length;
        let html = `<div class="calendar-cell ${!on && !ev.length ? 'no-school' : (hasContent ? 'has-content' : '')}">
          <div class="cell-header"><small class="text-muted">${WEEKDAYS[dt.getDay()]}</small><strong>${dt.getDate()}/${String(dt.getMonth() + 1).padStart(2, '0')}</strong></div>`;
        if (!on && !ev.length) html += '<div class="cell-item no-school">Sem aula</div>';
        ag.forEach(a => { html += `<div class="cell-item agenda">${esc(a.icon || '')} ${esc(a.time)} ${esc(a.title)}${a.class ? ` <em>(${esc(a.class)})</em>` : ''}</div>`; });
        ca.forEach(c => { html += `<div class="cell-item cardapio">${esc(c.meal)}</div>`; });
        ev.forEach(x => { html += `<div class="cell-item event">📣 ${esc(x.title)}</div>`; });
        html += '</div>'; cells.push(html);
      }
      body.innerHTML = cells.join('');
    }
    const header = el('calendarViewHeader');
    header.innerHTML = `<button class="btn btn-sm btn-outline-secondary" data-action="cal-prev">‹</button>
      <div class="btn-group btn-group-sm">${MODES.map(m => `<button class="btn btn-outline-primary cal-mode-btn ${mode === m ? 'active' : ''}" data-action="cal-view" data-view="${m}">${MODE_LABEL[m]}</button>`).join('')}</div>
      <button class="btn btn-sm btn-outline-secondary" data-action="cal-next">›</button>`;
  };

  const renderAgenda = async () => {
    const c = el('agenda-list'); if (!c) return;
    const cls = await getMyClasses(); const week = utils.getWeekDates();
    const allAgenda = await store.getAgenda();
    const weekAgenda = allAgenda.filter(a => (!cls || cls.includes(a.class)) && week.includes(a.date));
    const byDate = {}; weekAgenda.forEach(a => { (byDate[a.date] = byDate[a.date] || []).push(a); });
    const items = week.map(d => {
      const wd = WEEKDAYS_LONG[utils.getWeekdayIndex(d)]; const dl = utils.formatDateBR(d);
      if (!store.isSchoolDaySync(d)) return `<div class="agenda-card no-school"><div class="flex-grow-1"><strong class="d-block text-muted" style="font-size:.9rem">Sem aula</strong><small class="text-muted">${wd} ${dl}</small></div></div>`;
      const its = byDate[d] || [];
      if (!its.length) return `<div class="agenda-card empty"><div class="flex-grow-1"><strong class="d-block text-muted" style="font-size:.9rem">(sem atividade)</strong><small class="text-muted">${wd} ${dl}</small></div></div>`;
      return its.map(it => `<div class="agenda-card"><div class="me-2 fs-4">${esc(it.icon || '')}</div><div class="flex-grow-1">
        <strong class="d-block text-primary" style="font-size:.9rem">${esc(it.title)}</strong><small class="text-muted">${wd} ${dl} • ${esc(it.time || '')}</small></div></div>`).join('');
    }).join('');
    c.innerHTML = items;
  };

  const renderCardapio = async () => {
    const c = el('cardapio-list'); if (!c) return;
    const allCardapio = await store.getCardapio(); const byDate = {};
    allCardapio.forEach(x => { if (x.meal && x.meal.trim()) byDate[x.date] = x; });
    const items = utils.getWeekDates().map(d => {
      const wd = WEEKDAYS_LONG[utils.getWeekdayIndex(d)].slice(0, 3); const dl = utils.formatDateBR(d);
      const head = `<div class="me-2" style="min-width:80px;font-size:.85rem"><div class="fw-bold ${store.isSchoolDaySync(d) ? 'text-success' : 'text-muted'}">${wd}</div><small class="text-muted">${dl}</small></div>`;
      if (!store.isSchoolDaySync(d)) return `<div class="cardapio-item no-school">${head}<div class="small text-muted fst-italic">Sem aula</div></div>`;
      const it = byDate[d];
      return `<div class="cardapio-item">${head}<div class="small text-muted">${it ? esc(it.meal) : '<em>não definido</em>'}</div></div>`;
    }).join('');
    c.innerHTML = items;
  };

  const renderRoutineForParent = async (studentId) => {
    const today = el('routine-today'); const hist = el('routine-history'); if (!today) return;
    try {
      const routines = await store.getRoutinesByStudent(studentId); const iso = utils.todayISO();
      const r = routines.find(x => x.date.startsWith(iso));
      if (!r) { today.innerHTML = '<p class="text-muted text-center mt-4">Nenhum registro de rotina para hoje ainda.</p>'; if (hist) hist.innerHTML = ''; return; }
      if (!r.attendance) { today.innerHTML = '<div class="absent-message"><div><div style="font-size:2.5rem">😷</div><div class="mt-2">A criança não foi hoje</div></div></div>'; if (hist) hist.innerHTML = ''; return; }
      const q = r.questions || {}; const ic = v => v === 'sim' ? '<span class="text-success fw-bold">Sim</span>' : '<span class="text-danger fw-bold">Não</span>';
      today.innerHTML = `<div class="routine-grid">
        <div class="routine-item">Atenção: ${ic(q.attention)}</div><div class="routine-item">Deveres: ${ic(q.homework)}</div>
        <div class="routine-item">Colegas: ${ic(q.peers)}</div>
        <div class="routine-item" style="grid-column:1/-1">Alimentação: ${ic(q.food)}</div></div>
        ${r.comment ? '<div class="click-hint">Clique para ver detalhes</div>' : ''}`;
      today.onclick = () => openRoutineModal(r, ic);
      if (hist) {
        const h = routines.filter(x => !x.date.startsWith(iso)).slice(0, 10);
        hist.innerHTML = h.length ? '<h6 class="small fw-bold mb-2">Dias Anteriores:</h6>' + h.map(x => `<div class="border-bottom pb-2 mb-2 small"><div class="fw-bold text-muted">${utils.formatDateBR(x.date)} ${x.attendance === false ? '<span class="text-danger">(Faltou)</span>' : ''}</div><div>${esc(x.comment || 'Sem comentários.')}</div></div>`).join('') : '<p class="text-muted small mb-0">Sem histórico anterior.</p>';
      }
    } catch (err) { today.innerHTML = `<p class="text-danger small">Erro ao carregar rotina: ${esc(err.message)}</p>`; }
  };

  const openRoutineModal = (r, ic) => {
    const q = r.questions || {};
    el('routineModalContent').innerHTML = `<button class="modal-close" data-close="routineModal">×</button>
      <h4 class="mb-3">Rotina Completa de Hoje</h4>
      <div class="routine-grid mb-3"><div class="routine-item">Atenção: ${ic(q.attention)}</div>
      <div class="routine-item">Deveres: ${ic(q.homework)}</div><div class="routine-item">Colegas: ${ic(q.peers)}</div>
      <div class="routine-item" style="grid-column:1/-1">Alimentação: ${ic(q.food)}</div></div>
      ${r.comment ? `<div class="routine-comment"><strong>Comentário do professor:</strong><br>"${esc(r.comment)}"</div>` : '<p class="text-muted fst-italic">Sem comentários adicionais.</p>'}
      <div class="d-flex justify-content-between align-items-center mt-3"><small class="text-muted">Registrado em ${utils.formatDateTimeBR(r.date)}</small></div>`;
    openModal('routineModal');
  };

  const renderTeacherDashboard = async () => {
    const s = await getSession(); if (!s || s.role !== 'teacher') return;
    const allStudents = await store.getStudents(); const students = allStudents.filter(x => x.class_ === s.class);
    const sel = el('routineStudentSelect');
    if (sel) sel.innerHTML = '<option value="">Escolha um aluno...</option>' + students.map(x => `<option value="${x.id}">${esc(x.name)}</option>`).join('');
    const list = el('teacher-students-list');
    if (list) {
      const today = utils.todayISO(); const allRoutines = await store.getRoutines(); const rows = [];
      for (const x of students) {
        const r = allRoutines.find(y => y.student_id === x.id && y.date.startsWith(today));
        const st = !r ? '<span class="text-muted small">—</span>' : r.attendance ? '<span class="text-success">Presente</span>' : '<span class="text-danger">Falta</span>';
        rows.push(`<tr data-action="open-student-view" data-id="${x.person_id}" style="cursor:pointer"><td class="small">${esc(x.name)}</td><td>${st}</td></tr>`);
      }
      list.innerHTML = rows.join('');
    }
  };

  const updateInboxBadge = async () => {
    const b = el('inboxBadge'); if (!b) return;
    const s = await getSession(); if (!s) return;
    const msgs = await store.getMessages();
    let unread = msgs.filter(m => m.to_person_id === s.personId && !m.read).length;
    if (s.role !== 'secretary') {
      const cls = await getMyClasses(); const notifs = await store.getNotifications();
      unread += notifs.filter(n => !store.isRead(n, s.personId) && (!cls || !n.target_class || n.target_class === 'all' || cls.includes(n.target_class))).length;
    }
    b.textContent = unread; b.style.display = unread ? 'inline-block' : 'none';
  };

  const renderMyData = async () => {
    const s = await getSession(); if (!s) return;
    const p = await store.getPerson(s.personId);
    el('myDataBody').innerHTML = `
      <dl class="row small"><dt class="col-4">Nome</dt><dd class="col-8">${esc(p?.name || s.name)}</dd>
      <dt class="col-4">E-mail</dt><dd class="col-8">${esc(s.email || '—')}</dd><dt class="col-4">Função</dt><dd class="col-8">${esc(s.role)}${p?.job_title ? ' — ' + esc(p.job_title) : ''}</dd>
      <dt class="col-4">Nascimento</dt><dd class="col-8">${utils.formatDateBR(p?.birth_date)}</dd><dt class="col-4">Telefone</dt><dd class="col-8">${esc(p?.phone || '—')}</dd></dl>
      <hr><h6 class="small fw-bold mb-2">🔒 Alterar minha senha</h6>
      <div class="mb-2"><input type="password" class="form-control form-control-sm" id="cp-atual" placeholder="Senha atual"></div>
      <div class="mb-2"><input type="password" class="form-control form-control-sm" id="cp-nova" placeholder="Nova senha (mín. 6)"></div>
      <button class="btn btn-outline-primary btn-sm w-100 mb-3" data-action="change-password">Salvar nova senha</button>
      <button class="btn btn-outline-secondary btn-sm w-100" data-action="export-my-data">Exportar meus dados (JSON)</button>`;
    openModal('myDataModal');
  };

  const activeFilter = () => document.querySelector('[data-filter].active')?.dataset.filter || 'all';
  const activeTab = () => document.querySelector('[data-inbox-tab].active')?.dataset.inboxTab || 'received';

  const renderSent = async () => {
    const t = el('sent-notifications'); if (!t) return;
    const n = await store.getNotifications();
    t.innerHTML = n.length ? n.map(s => `<tr data-action="open-responses" data-id="${s.id}" style="cursor:pointer"><td class="small">${esc(s.title)}</td><td><span class="badge bg-light text-dark border">${esc(s.type)}</span></td><td class="small text-muted">${utils.formatDateTimeBR(s.date)}</td><td><span class="badge bg-info">Ver respostas</span></td></tr>`).join('') : '<tr><td colspan="4" class="text-center text-muted py-3 small">Nenhum envio.</td></tr>';
  };

  const openResponsesModal = async (id) => {
    const allNotifs = await store.getNotifications(); const n = allNotifs.find(x => x.id === +id); if (!n) return;
    const rs = await store.getResponsesForNotice(n.id);
    el('noticeResponsesBody').innerHTML = `<p class="small"><strong>${esc(n.title)}</strong> — resposta esperada: ${esc(n.response_type || '—')}</p>` +
      (rs.length ? rs.map(r => { const v = r.kind === 'yesno' ? (r.value === 'sim' ? 'Sim' : 'Não') : r.value;
        return `<div class="message-item mb-2"><div class="msg-header"><strong>Resp. #${r.person_id}</strong><small>${utils.formatDateTimeBR(r.date)}</small></div><div class="msg-body">${esc(v)}</div></div>`; }).join('') : '<p class="text-muted small">Nenhuma resposta recebida ainda.</p>');
    openModal('noticeResponsesModal');
  };

  const renderMessageForm = async () => {
    const s = await getSession(); const c = el('messageFormBody'); if (!c) return;
    let recipients = [];
    if (s.role === 'parent') {
      const cls = await getMyClasses(); const teachers = await store.getTeachers();
      recipients = teachers.filter(t => cls.includes(t.class_)).map(t => ({ id: t.person_id, label: `Prof. ${t.name} (Turma ${t.class_})` }));
      (await store.getPeople()).filter(p => p.type === 'secretary').forEach(p => recipients.push({ id: p.id, label: `Secretaria — ${p.name}` }));
    } else if (s.role === 'teacher') {
      const students = await store.getStudents();
      for (const st of students.filter(x => x.class_ === s.class)) for (const p of (st.parents || [])) recipients.push({ id: p.person_id || p.id, label: `${p.name} (resp. de ${st.name})`, childId: st.id });
    } else {
      (await store.getTeachers()).forEach(t => recipients.push({ id: t.person_id, label: `Prof. ${t.name} (Turma ${t.class_})` }));
      (await store.getParents()).forEach(p => recipients.push({ id: p.person_id, label: `${p.name} (responsável)` }));
    }
    c.innerHTML = `<div class="mb-3"><label class="form-label small fw-bold">Destinatário</label><select class="form-select" id="mf-recipient"><option value="">Escolha...</option>${recipients.map(r => `<option value="${r.id}" data-child="${r.childId || ''}">${esc(r.label)}</option>`).join('')}</select></div>
      <div class="mb-3"><label class="form-label small fw-bold">Mensagem</label><textarea class="form-control" id="mf-message" rows="5"></textarea></div>
      <button type="button" class="btn btn-success w-100" data-action="send-message">Enviar Recado</button>`;
  };

  const renderInbox = async (tab = 'received') => {
    const c = el('inbox-content'); if (!c) return;
    const s = await getSession(); const msgs = await store.getMessages();
    if (tab === 'received') {
      let html = '';
      if (s.role === 'parent' || s.role === 'teacher') {
        const notifs = await store.getNotifications(); const cls = await getMyClasses();
        const filtered = notifs.filter(n => !cls || !n.target_class || n.target_class === 'all' || cls.includes(n.target_class));
        html += filtered.map(n => `<div class="message-item ${isUnread(n, s) ? 'unread' : ''}"><div class="msg-header"><strong>[Comunicado] ${esc(n.title)}</strong><small>${utils.formatDateTimeBR(n.date)}</small></div>
          <div class="msg-body">${esc(n.body)}</div>${responseZoneHTML(n, s)}
          ${isUnread(n, s) ? `<button class="btn btn-sm btn-success mt-2" data-action="mark-read" data-item-id="${n.id}">Marcar como lido</button>` : '<span class="badge bg-success mt-2">Lido</span>'}</div>`).join('');
      }
      const map = new Map();
      msgs.filter(m => m.to_person_id === s.personId).forEach(m => { const t = m.thread_id || ('solo_' + m.id); if (!map.has(t)) map.set(t, []); map.get(t).push(m); });
      const sorted = [...map.entries()].sort((a, b) => new Date(b[1][b[1].length - 1].date) - new Date(a[1][a[1].length - 1].date));
      html += sorted.map(([tid, list]) => { const last = list[list.length - 1]; const unread = list.filter(m => !m.read).length;
        return `<div class="message-item ${unread ? 'unread' : ''}"><div class="msg-header"><strong>Conversa com ${esc(last.from_name)}</strong><small>${utils.formatDateTimeBR(last.date)}</small></div>
        <div class="msg-body">${esc(last.message)}</div><div class="mt-2 d-flex gap-2 align-items-center"><button class="btn btn-sm btn-success" data-action="open-thread" data-thread="${tid}">Abrir e responder</button>${unread ? `<span class="badge bg-danger">${unread} nova(s)</span>` : ''}</div></div>`; }).join('');
      c.innerHTML = html || '<p class="text-center text-muted py-3">Nada recebido.</p>';
    } else {
      const sent = msgs.filter(m => m.from_person_id === s.personId).sort((a, b) => new Date(b.date) - new Date(a.date));
      c.innerHTML = sent.length ? sent.map(m => `<div class="message-item sent"><div class="msg-header"><strong>Para: ${esc(m.to_name)}</strong><small>${utils.formatDateTimeBR(m.date)}</small></div><div class="msg-body">${esc(m.message)}</div><button class="btn btn-sm btn-outline-success mt-2" data-action="open-thread" data-thread="${m.thread_id || ('solo_' + m.id)}">Abrir conversa</button></div>`).join('') : '<p class="text-center text-muted py-3">Nada enviado.</p>';
    }
  };

  const openThread = async (tid) => {
    const s = await getSession(); const allMsgs = await store.getMessages();
    const list = allMsgs.filter(m => (m.thread_id || ('solo_' + m.id)) === tid).sort((a, b) => new Date(a.date) - new Date(b.date));
    if (!list.length) return;
    await Promise.all(list.filter(m => m.to_person_id === s.personId && !m.read).map(m => store.markMessageAsRead(m.id)));
    const otherId = list.find(m => m.from_person_id !== s.personId)?.from_person_id || list[0].to_person_id;
    const other = await store.getPerson(otherId);
    el('threadModalBody').innerHTML = `<h6 class="small fw-bold mb-2">Conversa com ${esc(other?.name || '?')}</h6><div class="thread-list mb-3">` +
      list.map(m => `<div class="thread-bubble ${m.from_person_id === s.personId ? 'mine' : ''}"><small class="text-muted">${esc(m.from_name)} • ${utils.formatDateTimeBR(m.date)}</small><div>${esc(m.message)}</div></div>`).join('') +
      `</div><textarea class="form-control mb-2" id="thread-reply" rows="3" placeholder="Escreva sua resposta..."></textarea>
      <button class="btn btn-success w-100" data-action="send-reply" data-thread="${tid}" data-to="${otherId}">Enviar resposta</button>`;
    openModal('threadModal'); await updateInboxBadge();
  };

  const renderStudentManagement = async () => {
    const t = el('students-list'); if (!t) return;
    const st = await store.getStudents();
    t.innerHTML = st.length ? st.map(s => `<tr data-action="open-student" data-id="${s.person_id}" style="cursor:pointer"><td class="small">${esc(s.name)}</td><td><span class="badge bg-info text-dark">Turma ${esc(s.class_)}</span></td></tr>`).join('') : '<tr><td colspan="2" class="text-center text-muted py-3">Nenhum aluno cadastrado.</td></tr>';
  };
  const renderTeachersList = async () => {
    const t = el('teachers-list'); if (!t) return;
    const l = await store.getTeachers();
    t.innerHTML = l.length ? l.map(x => `<tr data-action="open-person" data-id="${x.person_id}" style="cursor:pointer"><td class="small">${esc(x.name)}</td><td><span class="badge bg-warning text-dark">Turma ${esc(x.class_)}</span></td></tr>`).join('') : '<tr><td colspan="2" class="text-center text-muted py-3 small">Nenhum professor.</td></tr>';
  };
  const renderParentsList = async () => {
    const t = el('parents-list'); if (!t) return;
    const l = await store.getParents();
    t.innerHTML = l.length ? l.map(p => `<tr data-action="open-person" data-id="${p.person_id}" style="cursor:pointer"><td class="small">${esc(p.name)}</td><td class="small">${esc((p.students || []).map(s => s.name).filter(Boolean).join(', ') || '—')}</td></tr>`).join('') : '<tr><td colspan="2" class="text-center text-muted py-3 small">Nenhum responsável.</td></tr>';
  };
  const renderStaffList = async () => {
    const t = el('staff-list'); if (!t) return;
    const people = await store.getPeople();
    const staff = people.filter(p => p.type === 'secretary' || p.type === 'teacher');
    t.innerHTML = staff.length ? staff.map(s => {
      const granted = ALL_PERMS.filter(p => (s.permissions || {})[p] !== false);
      const icons = granted.map(p => PERM_LABELS[p].split(' ')[0]).join(' ');
      return `<tr data-action="open-permissions-for" data-id="${s.id}" style="cursor:pointer">
        <td class="small">${esc(s.name)}${s.job_title ? ` <span class="text-muted">(${esc(s.job_title)})</span>` : ''}</td>
        <td class="small">${esc(s.email || '—')}</td>
        <td title="${esc(granted.map(p => PERM_LABELS[p]).join(', ') || 'Nenhuma')}">${esc(icons || '🚫')}</td></tr>`;
    }).join('') : '<tr><td colspan="3" class="text-center text-muted py-3 small">Nenhum funcionário.</td></tr>';
  };

  const renderPersonEdit = async (id) => {
    const p = await store.getPerson(id); if (!p) return;
    let html = `<input type="hidden" id="pe-id" value="${p.id}"><div class="mb-3"><label class="form-label small fw-bold">Nome</label><input type="text" class="form-control" id="pe-name" value="${esc(p.name)}"></div>
      <div class="row"><div class="col-md-6 mb-3"><label class="form-label small fw-bold">Nascimento</label><input type="date" class="form-control" id="pe-birth" value="${p.birth_date || ''}"></div>
      <div class="col-md-6 mb-3"><label class="form-label small fw-bold">Telefone</label><input type="text" class="form-control" id="pe-phone" value="${esc(p.phone || '')}"></div></div>
      <div class="mb-3"><label class="form-label small fw-bold">E-mail</label><input type="email" class="form-control" id="pe-email" value="${esc(p.email || '')}"></div>
      <div class="mb-3"><label class="form-label small fw-bold">Função/Cargo</label><input type="text" class="form-control" id="pe-job" value="${esc(p.job_title || '')}" placeholder="ex: Coordenador"></div>`;
    if (p.type === 'teacher') html += `<div class="mb-3"><label class="form-label small fw-bold">Turma que leciona</label><select class="form-select" id="pe-class"><option value="A" ${p.class_ === 'A' ? 'selected' : ''}>A</option><option value="B" ${p.class_ === 'B' ? 'selected' : ''}>B</option></select></div>`;
    
    if (p.type === 'parent') {
      const children = p.children || [];
      const childrenHtml = children.length
        ? children.map(c => `<div class="border rounded p-2 mb-2 small d-flex justify-content-between align-items-center">
            <div><strong>${esc(c.name)}</strong> <span class="badge bg-info text-dark">Turma ${esc(c.class_)}</span> <span class="badge bg-light text-dark">${esc(c.relationship || 'Responsável')}</span></div>
            <button class="btn btn-sm btn-outline-danger" data-action="unlink-child" data-parent-id="${p.id}" data-student-id="${c.student_id}" title="Desvincular">×</button>
          </div>`).join('')
        : '<p class="text-muted small">Nenhuma criança vinculada.</p>';
      html += `<hr><h6 class="small fw-bold mb-2">👶 Crianças vinculadas</h6>${childrenHtml}
        <button type="button" class="btn btn-sm btn-outline-primary mb-3" data-action="link-child-to-parent" data-parent-id="${p.id}">+ Vincular criança existente</button>
        <div id="link-child-container"></div>`;
    }
    
    html += `<button type="button" class="btn btn-success w-100 mb-2" data-action="update-person">Salvar alterações</button><button type="button" class="btn btn-outline-danger w-100" data-action="delete-person">Excluir cadastro</button>`;
    el('personEditBody').innerHTML = html; openModal('personEditModal');
  };

  const renderNoticeForm = () => {
    el('noticeFormBody').innerHTML = `<div class="mb-3"><label class="form-label small fw-bold">Tipo</label><select class="form-select" id="nf-type">${NOTICE_TYPES.map(t => `<option>${t}</option>`).join('')}</select></div>
      <div class="mb-3"><label class="form-label small fw-bold">Público-alvo</label><select class="form-select" id="nf-target"><option value="all">Todas as turmas</option><option value="A">Apenas Turma A</option><option value="B">Apenas Turma B</option></select></div>
      <div class="mb-3"><label class="form-label small fw-bold">Tipo de Resposta Esperada</label><select class="form-select" id="nf-response">${RESPONSE_TYPES.map(t => `<option>${t}</option>`).join('')}</select></div>
      <div class="mb-3"><label class="form-label small fw-bold">Título</label><input type="text" class="form-control" id="nf-title"></div>
      <div class="row mb-3"><div class="col-6"><label class="form-label small fw-bold">Data</label><input type="date" class="form-control" id="nf-date" value="${utils.todayISO()}"></div>
      <div class="col-6"><label class="form-label small fw-bold">Hora</label><input type="time" class="form-control" id="nf-time" value="${utils.pad(new Date().getHours())}:${utils.pad(new Date().getMinutes())}"></div></div>
      <div class="mb-3"><label class="form-label small fw-bold">Mensagem</label><textarea class="form-control" id="nf-body" rows="4"></textarea></div>
      <button type="button" class="btn btn-success w-100" data-action="send-notice">Enviar Comunicado</button>`;
  };

  const renderAgendaEditor = async () => {
    const box = el('agendaEditorContainer'); const modal = el('agendaEditorModal'); if (!box) return;
    const weekStart = modal.dataset.week || utils.toISODate(utils.getWeekStart());
    const week = utils.getWeekDates(weekStart); const s = await getSession();
    const allAgenda = await store.getAgenda(); const byDate = {};
    allAgenda.filter(a => a.class === s.class && week.includes(a.date)).forEach(a => { (byDate[a.date] = byDate[a.date] || []).push(a); });
    let html = `<div class="d-flex justify-content-between align-items-center mb-2">
      <button type="button" class="btn btn-sm btn-outline-secondary" data-action="agenda-week-prev">‹</button>
      <strong class="small">Semana de ${utils.formatDateBR(week[0])} a ${utils.formatDateBR(week[5])}</strong>
      <button type="button" class="btn btn-sm btn-outline-secondary" data-action="agenda-week-next">›</button></div>`;
    week.forEach((d) => {
      const wd = WEEKDAYS[utils.getWeekdayIndex(d)];
      if (!store.isSchoolDaySync(d)) html += `<div class="editor-item disabled-row"><input type="date" class="form-control form-control-sm" value="${d}" disabled style="width:140px"><span class="small text-muted">Sem aula (${wd})</span></div>`;
      else {
        const it = (byDate[d] || [])[0] || { icon: '📌', title: '', time: '08:00' };
        html += `<div class="editor-item" data-date="${d}"><input type="date" class="form-control form-control-sm" value="${d}" disabled style="width:140px">
          <span class="fs-4 agenda-icon-btn" data-action="cycle-icon" data-date="${d}" title="Clique para trocar o ícone">${esc(it.icon || '📌')}</span>
          <input type="time" class="form-control form-control-sm" style="width:110px" value="${it.time || '08:00'}" data-field="time">
          <input type="text" class="form-control form-control-sm flex-grow-1" value="${esc(it.title || '')}" placeholder="Atividade" data-field="title">
          <button type="button" class="btn btn-danger btn-sm btn-remove" data-action="remove-agenda" data-date="${d}">×</button></div>`;
      }
    });
    box.innerHTML = html;
  };

  const renderCardapioEditor = async () => {
    const box = el('cardapioEditorContainer'); const modal = el('cardapioEditorModal'); if (!box) return;
    const view = modal.dataset.view || 'week'; const ref = utils.parseISO(modal.dataset.ref || utils.toISODate(utils.getWeekStart()));
    const allCardapio = await store.getCardapio(); const byDate = {}; allCardapio.forEach(c => byDate[c.date] = c);
    let html = navBar('cd', view, ref, MODES.filter(m => m !== 'year'));
    const dates = view === 'month' ? utils.getMonthDates(ref.getFullYear(), ref.getMonth()) : utils.getWeekDates(utils.mondayOf(ref));
    html += `<strong class="d-block small mb-2">${view === 'month' ? `Mês de ${ref.getMonth() + 1}/${ref.getFullYear()}` : `Semana de ${utils.formatDateBR(dates[0])} a ${utils.formatDateBR(dates[dates.length - 1])}`}</strong>`;
    dates.forEach(d => {
      const wd = WEEKDAYS[utils.getWeekdayIndex(d)]; if (!store.isSchoolDaySync(d)) return;
      html += `<div class="editor-item" data-date="${d}"><input type="date" class="form-control form-control-sm" value="${d}" disabled style="width:140px">
        <span class="small" style="width:60px">${wd}</span>
        <input type="text" class="form-control form-control-sm flex-grow-1" value="${esc(byDate[d]?.meal || '')}" placeholder="Refeição do dia" data-field="meal" data-date="${d}"></div>`;
    });
    box.innerHTML = html;
  };

  const renderSchoolCalendarEditor = async () => {
    const body = el('schoolCalendarBody'); const modal = el('schoolCalendarModal'); if (!body) return;
    const view = modal.dataset.view || 'week'; const ref = utils.parseISO(modal.dataset.ref || utils.todayISO());
    const cal = await store.getSchoolCalendar(); const events = await store.getEvents();
    const schoolDays = cal.school_days || [1, 2, 3, 4, 5];
    let html = `<div class="mb-2"><small class="fw-bold">Dias padrão da semana:</small><div class="d-flex flex-wrap gap-2 mt-1">` +
      WEEKDAYS_LONG.map((label, idx) => `<div class="form-check form-check-inline"><input class="form-check-input school-day-check" type="checkbox" value="${idx}" id="sc-day-${idx}" ${schoolDays.includes(idx) ? 'checked' : ''}><label class="form-check-label small" for="sc-day-${idx}">${WEEKDAYS[idx]}</label></div>`).join('') +
      `<button type="button" class="btn btn-sm btn-outline-success" data-action="save-school-days">Salvar dias padrão</button></div></div>` + navBar('sc', view, ref, MODES.filter(m => m !== 'year'));
    if (view === 'week') {
      utils.getWeekDates(utils.mondayOf(ref)).forEach(d => {
        const on = store.isSchoolDaySync(d);
        html += `<div class="editor-item justify-content-between"><span class="small">${WEEKDAYS_LONG[utils.getWeekdayIndex(d)]} — ${utils.formatDateBR(d)}</span>
          <span><span class="badge ${on ? 'bg-success' : 'bg-secondary'} me-2">${on ? 'Com aula' : 'Sem aula'}</span>
          <button type="button" class="btn btn-sm ${on ? 'btn-outline-secondary' : 'btn-outline-success'}" data-action="toggle-school-day" data-date="${d}">${on ? 'Marcar sem aula' : 'Marcar com aula'}</button></span></div>`;
      });
    }
    html += `<hr><h6 class="small fw-bold">Eventos do calendário</h6>
      <div class="d-flex gap-2 mb-2"><select class="form-select form-select-sm" id="ev-type">${Object.entries(EVENT_TYPES).map(([v, l]) => `<option value="${v}">${l}</option>`).join('')}</select>
      <input type="date" class="form-control form-control-sm" id="ev-date" value="${utils.todayISO()}">
      <input type="text" class="form-control form-control-sm" id="ev-title" placeholder="Título do evento">
      <button type="button" class="btn btn-sm btn-success" data-action="add-event">+</button></div>
      ${events.map(e => `<div class="editor-item justify-content-between"><span class="small">${EVENT_TYPES[e.type] || e.type} — ${utils.formatDateBR(e.date)}: <strong>${esc(e.title)}</strong></span>
        <button type="button" class="btn btn-sm btn-outline-danger" data-action="remove-event" data-id="${e.id}">×</button></div>`).join('') || '<small class="text-muted">Nenhum evento cadastrado.</small>'}`;
    body.innerHTML = html;
  };

  const openStudentView = async (id) => {
    const s = await store.getPerson(id); if (!s) return;
    const parents = s.parents || [];
    const parentsHtml = parents.length
      ? parents.map(p => `<div class="border rounded p-2 mb-2 small"><strong>${esc(p.name)}</strong> <span class="badge bg-light text-dark">${esc(p.relationship || 'Responsável')}</span>
          <div class="text-muted">${esc(p.phone || '—')} ${esc(p.email || '')}</div></div>`).join('')
      : '<p class="text-muted small">Nenhum responsável vinculado.</p>';
    el('studentViewBody').innerHTML = `<dl class="row small mb-2"><dt class="col-5">Nome</dt><dd class="col-7">${esc(s.name)}</dd>
      <dt class="col-5">Nascimento</dt><dd class="col-7">${utils.formatDateBR(s.birth_date)}</dd><dt class="col-5">Turma</dt><dd class="col-7">${esc(s.class_)}</dd>
      <dt class="col-5">Sexo</dt><dd class="col-7">${esc(s.sex || '—')}</dd>
      <dt class="col-5">Alergias</dt><dd class="col-7">${esc(s.allergies || 'Nenhuma registrada')}</dd>
      <dt class="col-5">Observações</dt><dd class="col-7">${esc(s.observations || '—')}</dd></dl>
      <hr><h6 class="small fw-bold mb-2">👨‍👩‍👧 Responsáveis</h6>${parentsHtml}`;
    openModal('studentViewModal');
  };

  const openStudentDetail = async (id) => {
    const s = await store.getPerson(id); if (!s) return;
    const parents = s.parents || [];
    const parentsHtml = parents.length
      ? parents.map(p => `<div class="border rounded p-2 mb-2 small d-flex justify-content-between align-items-center">
          <div><strong>${esc(p.name)}</strong> <span class="badge bg-light text-dark">${esc(p.relationship || 'Responsável')}</span>
            <div class="text-muted">${esc(p.phone || '—')} ${esc(p.email || '')}</div></div>
          <button class="btn btn-sm btn-outline-danger" data-action="unlink-parent" data-student-id="${s.id}" data-parent-id="${p.parent_id}" title="Desvincular">×</button>
        </div>`).join('')
      : '<p class="text-muted small">Nenhum responsável vinculado.</p>';
    el('studentDetailBody').innerHTML = `<input type="hidden" id="sd-id" value="${s.id}">
      <div class="mb-3"><label class="form-label small fw-bold">Nome Completo</label><input type="text" class="form-control" id="sd-name" value="${esc(s.name)}"></div>
      <div class="row"><div class="col-md-6 mb-3"><label class="form-label small fw-bold">Nascimento</label><input type="date" class="form-control" id="sd-birth" value="${s.birth_date || ''}"></div>
      <div class="col-md-6 mb-3"><label class="form-label small fw-bold">Turma</label><select class="form-select" id="sd-class"><option value="A" ${s.class_ === 'A' ? 'selected' : ''}>A</option><option value="B" ${s.class_ === 'B' ? 'selected' : ''}>B</option></select></div></div>
      <div class="mb-3"><label class="form-label small fw-bold">Sexo</label><select class="form-select" id="sd-sex"><option value="" ${!s.sex ? 'selected' : ''}>—</option><option value="M" ${s.sex === 'M' ? 'selected' : ''}>Masculino</option><option value="F" ${s.sex === 'F' ? 'selected' : ''}>Feminino</option></select></div>
      <div class="mb-3"><label class="form-label small fw-bold">Alergias</label><textarea class="form-control" id="sd-allergies" rows="2">${esc(s.allergies || '')}</textarea></div>
      <div class="mb-3"><label class="form-label small fw-bold">Observações</label><textarea class="form-control" id="sd-obs" rows="2">${esc(s.observations || '')}</textarea></div>
      <hr><h6 class="small fw-bold mb-2">👨‍👩‍👧 Responsáveis vinculados</h6>${parentsHtml}
      <button type="button" class="btn btn-sm btn-outline-primary mb-3" data-action="link-parent-to-student" data-student-id="${s.id}">+ Vincular responsável existente</button>
      <div id="link-parent-container"></div>
      <div class="d-flex gap-2 mt-3"><button class="btn btn-success flex-fill" data-action="save-student">Salvar</button><button class="btn btn-outline-danger" data-action="delete-student">Excluir</button></div>`;
    openModal('studentDetailModal');
  };

  let respDraft = [];
  const renderStaffManagement = () => {
    respDraft = [];
    const body = el('staffManagementBody'); if (!body) return;
    body.innerHTML = `
      <div class="row g-3 mb-4">
        <div class="col-md-4"><button class="btn btn-outline-primary w-100 p-3" data-action="quick-create" data-type="student">
          <div style="font-size:2rem">👶</div><strong class="d-block">Criança</strong><small class="text-muted">Aluno + vincular responsável existente</small></button></div>
        <div class="col-md-4"><button class="btn btn-outline-success w-100 p-3" data-action="quick-create" data-type="parent">
          <div style="font-size:2rem">👨‍👩‍👧</div><strong class="d-block">Responsável</strong><small class="text-muted">Novo responsável + vincular criança</small></button></div>
        <div class="col-md-4"><button class="btn btn-outline-warning w-100 p-3" data-action="quick-create" data-type="staff">
          <div style="font-size:2rem">👩‍🏫</div><strong class="d-block">Funcionário</strong><small class="text-muted">Professor ou secretaria</small></button></div>
      </div>
      <div id="quick-create-form"></div>`;
  };

  const renderQuickCreateForm = (type) => {
    const container = el('quick-create-form'); if (!container) return;
    if (type === 'student') {
      container.innerHTML = `<div class="alert alert-info small py-2"><strong>👶 Cadastro de Criança</strong></div>
        <div class="mb-3"><label class="form-label small fw-bold">Nome Completo *</label><input type="text" class="form-control" id="qc-name"></div>
        <div class="row"><div class="col-md-6 mb-3"><label class="form-label small fw-bold">Data de Nascimento</label><input type="date" class="form-control" id="qc-birth"></div>
        <div class="col-md-6 mb-3"><label class="form-label small fw-bold">Sexo</label><select class="form-select" id="qc-sex"><option value="">—</option><option value="M">Masculino</option><option value="F">Feminino</option></select></div></div>
        <div class="row"><div class="col-md-6 mb-3"><label class="form-label small fw-bold">Turma *</label><select class="form-select" id="qc-class"><option value="A">A</option><option value="B">B</option></select></div>
        <div class="col-md-6 mb-3"><label class="form-label small fw-bold">Alergias</label><input type="text" class="form-control" id="qc-allergies"></div></div>
        <div class="mb-3"><label class="form-label small fw-bold">Observações</label><textarea class="form-control" id="qc-obs" rows="2"></textarea></div>
        <hr><h6 class="small fw-bold mb-2">👨‍👩‍👧 Responsáveis (vincular existentes)</h6>
        <div id="resp-list"></div>
        <button type="button" class="btn btn-sm btn-outline-secondary mb-3" data-action="add-responsible">+ Vincular responsável existente</button>
        <button type="button" class="btn btn-success w-100" data-action="submit-quick-create" data-type="student">💾 Salvar Cadastro</button>`;
      renderRespList();
    } else if (type === 'parent') {
      container.innerHTML = `<div class="alert alert-info small py-2"><strong>👨‍👩‍👧 Cadastro de Responsável</strong></div>
        <div class="mb-3"><label class="form-label small fw-bold">Nome Completo *</label><input type="text" class="form-control" id="qc-name"></div>
        <div class="row"><div class="col-md-6 mb-3"><label class="form-label small fw-bold">Data de Nascimento</label><input type="date" class="form-control" id="qc-birth"></div>
        <div class="col-md-6 mb-3"><label class="form-label small fw-bold">Telefone</label><input type="text" class="form-control" id="qc-phone"></div></div>
        <div class="mb-3"><label class="form-label small fw-bold">E-mail (opcional)</label><input type="email" class="form-control" id="qc-email"></div>
        <hr><h6 class="small fw-bold mb-2">👶 Vincular a crianças existentes (opcional)</h6>
        <div id="parent-students-list"></div>
        <button type="button" class="btn btn-sm btn-outline-secondary mb-3" data-action="add-student-link">+ Vincular criança existente</button>
        <button type="button" class="btn btn-success w-100" data-action="submit-quick-create" data-type="parent">💾 Salvar Cadastro</button>`;
      renderParentStudentsList();
    } else {
      container.innerHTML = `<div class="alert alert-info small py-2"><strong>👩‍🏫 Cadastro de Funcionário</strong></div>
        <div class="mb-3"><label class="form-label small fw-bold">Nome Completo *</label><input type="text" class="form-control" id="qc-name"></div>
        <div class="row"><div class="col-md-6 mb-3"><label class="form-label small fw-bold">Data de Nascimento</label><input type="date" class="form-control" id="qc-birth"></div>
        <div class="col-md-6 mb-3"><label class="form-label small fw-bold">Telefone</label><input type="text" class="form-control" id="qc-phone"></div></div>
        <div class="mb-3"><label class="form-label small fw-bold">E-mail</label><input type="email" class="form-control" id="qc-email"></div>
        <div class="mb-3"><label class="form-label small fw-bold">Função *</label><select class="form-select" id="qc-role-sub"><option value="teacher">Professor</option><option value="secretary">Secretaria</option></select></div>
        <div class="mb-3" id="qc-class-container"><label class="form-label small fw-bold">Turma *</label><select class="form-select" id="qc-class"><option value="A">A</option><option value="B">B</option></select></div>
        <div class="mb-3"><label class="form-label small fw-bold">Cargo/Função (ex: Coordenador)</label><input type="text" class="form-control" id="qc-job"></div>
        <div class="form-check mb-3 d-none" id="qc-junior-container"><input class="form-check-input" type="checkbox" id="qc-is-junior"><label class="form-check-label small" for="qc-is-junior">Acesso restrito (visualização)</label></div>
        <button type="button" class="btn btn-success w-100" data-action="submit-quick-create" data-type="staff">💾 Salvar Cadastro</button>`;
      const roleSub = el('qc-role-sub');
      roleSub.addEventListener('change', () => {
        const isTeacher = roleSub.value === 'teacher';
        el('qc-class-container').classList.toggle('d-none', !isTeacher);
        el('qc-junior-container').classList.toggle('d-none', isTeacher);
      });
    }
  };

  const renderRespList = () => {
    const list = el('resp-list'); if (!list) return;
    list.innerHTML = respDraft.map((r, idx) => `
      <div class="card border mb-2"><div class="card-body py-2">
        <div class="d-flex justify-content-between align-items-center mb-2">
          <strong class="small">Responsável ${idx + 1}</strong>
          <button class="btn btn-sm btn-outline-danger" data-action="remove-responsible" data-idx="${idx}">×</button>
        </div>
        <div class="d-flex gap-2 mb-2"><input type="text" class="form-control form-control-sm" placeholder="Digite o nome para buscar..." value="${esc(r.search || '')}" data-rf="search" data-idx="${idx}">
        <button class="btn btn-sm btn-outline-primary" data-action="search-responsible" data-idx="${idx}">🔎 Buscar</button></div>
        <div id="resp-results-${idx}" class="small">${r.selected ? `<div class="alert alert-success py-1 mb-0">✅ Selecionado: <strong>${esc(r.selected.name)}</strong> — ${esc((r.selected.students || []).map(s => s.name + ' (T' + esc(s.class_) + ')').join(', ') || 'sem filhos vinculados')}</div>
          <div class="mt-1"><label class="small fw-bold">Parentesco:</label><select class="form-select form-select-sm" data-rf="relationship" data-idx="${idx}">${RELATIONSHIPS.map(rel => `<option ${r.relationship === rel ? 'selected' : ''}>${rel}</option>`).join('')}</select></div>` : (r.results ? r.results.map(p => `<div class="editor-item justify-content-between"><span class="small"><strong>${esc(p.name)}</strong><br><span class="text-muted">${esc((p.students || []).map(s => s.name + ' (T' + esc(s.class_) + ')').join(', ') || 'sem filhos')}<br>${esc(p.phone || '')} ${esc(p.email || '')}</span></span><button class="btn btn-sm btn-success" data-action="select-responsible" data-idx="${idx}" data-pid="${p.person_id}">Vincular</button></div>`).join('') : '<p class="text-muted small">Busque pelo nome para encontrar responsáveis existentes.</p>')}</div>
      </div></div>`).join('') || '<p class="text-muted small">Nenhum responsável vinculado (opcional).</p>';
  };

  let parentStudentsDraft = [];
  const renderParentStudentsList = () => {
    const list = el('parent-students-list'); if (!list) return;
    list.innerHTML = parentStudentsDraft.map((r, idx) => `
      <div class="card border mb-2"><div class="card-body py-2">
        <div class="d-flex justify-content-between align-items-center mb-2">
          <strong class="small">Criança ${idx + 1}</strong>
          <button class="btn btn-sm btn-outline-danger" data-action="remove-student-link" data-idx="${idx}">×</button>
        </div>
        <div class="d-flex gap-2 mb-2"><input type="text" class="form-control form-control-sm" placeholder="Digite o nome para buscar..." value="${esc(r.search || '')}" data-rf="search" data-idx="${idx}">
        <button class="btn btn-sm btn-outline-primary" data-action="search-student-link" data-idx="${idx}">🔎 Buscar</button></div>
        <div id="student-results-${idx}" class="small">${r.selected ? `<div class="alert alert-success py-1 mb-0">✅ Selecionado: <strong>${esc(r.selected.name)}</strong> — Turma ${esc(r.selected.class_)}</div>
          <div class="mt-1"><label class="small fw-bold">Parentesco:</label><select class="form-select form-select-sm" data-rf="relationship" data-idx="${idx}">${RELATIONSHIPS.map(rel => `<option ${r.relationship === rel ? 'selected' : ''}>${rel}</option>`).join('')}</select></div>` : (r.results ? r.results.map(p => `<div class="editor-item justify-content-between"><span class="small"><strong>${esc(p.name)}</strong> — Turma ${esc(p.class_)}</span><button class="btn btn-sm btn-success" data-action="select-student-link" data-idx="${idx}" data-sid="${p.student_id}">Vincular</button></div>`).join('') : '<p class="text-muted small">Busque pelo nome para encontrar crianças existentes.</p>')}</div>
      </div></div>`).join('') || '<p class="text-muted small">Nenhuma criança vinculada (opcional).</p>';
  };

  const submitQuickCreate = async (btn) => {
    const type = btn.dataset.type;
    const name = el('qc-name').value.trim();
    if (!name) return showToast('Nome é obrigatório.', 'warning');
    try {
      if (type === 'student') {
        const parents = respDraft.filter(r => r.selected?.person_id).map(r => ({
          mode: 'existing', person_id: r.selected.person_id, relationship: r.relationship || 'Responsável'
        }));
        await store.createStudentWithParents({ name, birth_date: el('qc-birth').value || null, sex: el('qc-sex').value || null,
          class_: el('qc-class').value, allergies: el('qc-allergies').value.trim() || null, observations: el('qc-obs').value.trim() || null, parents });
        showToast('Aluno cadastrado com responsáveis vinculados!', 'success');
      } else if (type === 'parent') {
        const students = parentStudentsDraft.filter(r => r.selected?.student_id).map(r => ({
          student_id: r.selected.student_id, relationship: r.relationship || 'Responsável'
        }));
        const res = await fetch(`${CrecheNowConfig.API_BASE}/people/parents/with-students`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${(await getSession()).token}` },
          body: JSON.stringify({ name, birth_date: el('qc-birth').value || null, phone: el('qc-phone').value.trim() || null,
            email: el('qc-email').value.trim() || null, students })
        });
        const out = await res.json(); if (!res.ok) throw new Error(out.detail || 'Erro ao criar responsável');
        showToast(out.message, 'success');
      } else {
        const role = el('qc-role-sub').value;
        await store.addPerson({ name, type: role, birth_date: el('qc-birth').value || null, phone: el('qc-phone').value.trim() || null,
          email: el('qc-email').value.trim() || null, job_title: el('qc-job').value.trim() || null,
          class_: role === 'teacher' ? el('qc-class').value : null, is_junior: role === 'secretary' && el('qc-is-junior').checked });
        showToast('Funcionário cadastrado!', 'success');
      }
      closeModal('staffManagementModal');
      await renderStudentManagement(); await renderParentsList(); await renderTeachersList(); await renderStaffList();
    } catch (e) { showToast('Erro: ' + e.message, 'danger'); }
  };

  let loginPermsDraft = {};
  const renderLoginManagement = async () => {
    const body = el('loginManagementBody'); if (!body) return;
    body.innerHTML = '<div class="text-center text-muted py-4">Carregando...</div>';
    try {
      const session = await getSession();
      const res = await fetch(`${CrecheNowConfig.API_BASE}/setup/people-without-login`, { headers: { 'Authorization': `Bearer ${session.token}` } });
      if (!res.ok) throw new Error((await res.json()).detail || 'Falha ao carregar');
      const people = await res.json();
      const labels = { parent: '👨‍👩‍👧 Responsável', teacher: '👩‍🏫 Professor', secretary: '🗂️ Secretaria' };
      if (!people.length) { body.innerHTML = '<div class="alert alert-info"><strong>Todas as pessoas elegíveis já possuem login.</strong></div>'; return; }
      body.innerHTML = `
        <div class="mb-3"><label class="form-label small fw-bold">Selecione a Pessoa *</label>
        <select class="form-select" id="lm-person"><option value="">Escolha...</option>
        ${people.map(p => `<option value="${p.id}" data-type="${p.type}">${esc(p.name)} — ${labels[p.type] || p.type}${p.class_ ? ` (Turma ${esc(p.class_)})` : ''}${p.job_title ? ` (${esc(p.job_title)})` : ''}</option>`).join('')}</select></div>
        <div class="mb-3"><label class="form-label small fw-bold">E-mail de Login *</label><input type="email" class="form-control" id="lm-email"></div>
        <div class="mb-3"><label class="form-label small fw-bold">Senha *</label><input type="password" class="form-control" id="lm-password" minlength="6"><small class="text-muted">Mínimo 6 caracteres</small></div>
        <div class="mb-3"><label class="form-label small fw-bold">Permissões deste login</label>
        <div class="row g-2 border rounded p-2" id="lm-perms"><div class="col-12 text-muted small">Selecione a pessoa para definir as permissões.</div></div></div>
        <button type="button" class="btn btn-warning w-100" data-action="submit-create-login">🔐 Criar Login</button>`;
      el('lm-person').addEventListener('change', () => {
        const opt = el('lm-person').selectedOptions[0];
        const role = opt?.dataset.type;
        loginPermsDraft = role ? defaultPerms(role) : {};
        renderLoginPerms();
      });
    } catch (e) { body.innerHTML = `<div class="alert alert-danger">Erro: ${esc(e.message)}</div>`; }
  };
  const renderLoginPerms = () => {
    const box = el('lm-perms'); if (!box) return;
    box.innerHTML = ALL_PERMS.map(p => `<div class="col-md-6"><div class="form-check">
      <input class="form-check-input lm-perm" type="checkbox" data-perm="${p}" id="lmp-${p}" ${loginPermsDraft[p] ? 'checked' : ''}>
      <label class="form-check-label small" for="lmp-${p}">${PERM_LABELS[p]}</label></div></div>`).join('');
  };
  const submitCreateLogin = async () => {
    const personId = el('lm-person').value;
    const email = el('lm-email').value.trim();
    const senha = el('lm-password').value;
    if (!personId || !email || senha.length < 6) return showToast('Preencha pessoa, e-mail e senha (mín. 6).', 'warning');
    const permissions = {}; document.querySelectorAll('.lm-perm').forEach(c => permissions[c.dataset.perm] = c.checked);
    try {
      const session = await getSession();
      const res = await fetch(`${CrecheNowConfig.API_BASE}/setup/create-login`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${session.token}` }, body: JSON.stringify({ person_id: +personId, email, senha, permissions }) });
      const out = await res.json(); if (!res.ok) throw new Error(out.detail || 'Erro ao criar login');
      showToast(out.message, 'success'); closeModal('loginManagementModal'); await renderStaffList();
    } catch (e) { showToast(e.message, 'danger'); }
  };

  const renderPermissionsManagement = async (focusId = null) => {
    const body = el('permissionsBody'); if (!body) return;
    body.innerHTML = '<div class="text-center text-muted py-4">Carregando usuários com login...</div>';
    try {
      const session = await getSession();
      const res = await fetch(`${CrecheNowConfig.API_BASE}/setup/permissions`, { headers: { 'Authorization': `Bearer ${session.token}` } });
      if (!res.ok) throw new Error((await res.json()).detail || 'Falha ao carregar');
      const users = await res.json();
      if (!users.length) { body.innerHTML = '<div class="alert alert-info">Nenhum usuário com login.</div>'; return; }
      const roleLabel = { secretary: '🗂️', teacher: '👩‍🏫', parent: '👨‍👩‍👧' };
      body.innerHTML = users.map(u => {
        const perms = u.permissions || {};
        return `<div class="card mb-3 border" ${focusId && +focusId === u.id ? 'id="perm-focus"' : ''}>
          <div class="card-header bg-light d-flex justify-content-between align-items-center">
            <strong>${roleLabel[u.role] || ''} ${esc(u.name)}</strong><small class="text-muted">${esc(u.email || '—')}</small></div>
          <div class="card-body"><div class="row g-2">
            ${ALL_PERMS.map(p => `<div class="col-md-6"><div class="form-check">
              <input class="form-check-input perm-check" type="checkbox" data-person-id="${u.id}" data-perm="${p}" id="perm-${u.id}-${p}" ${perms[p] !== false ? 'checked' : ''}>
              <label class="form-check-label small" for="perm-${u.id}-${p}">${PERM_LABELS[p]}</label></div></div>`).join('')}
          </div>
          <button class="btn btn-sm btn-outline-primary mt-3" data-action="save-permissions" data-person-id="${u.id}">💾 Salvar permissões</button></div></div>`;
      }).join('');
      if (focusId) el('perm-focus')?.scrollIntoView({ behavior: 'smooth' });
    } catch (e) { body.innerHTML = `<div class="alert alert-danger">Erro: ${esc(e.message)}</div>`; }
  };

  const savePermissions = (btn) => {
    const personId = +btn.dataset.personId;
    const checks = document.querySelectorAll(`.perm-check[data-person-id="${personId}"]`);
    const permissions = {}; checks.forEach(c => permissions[c.dataset.perm] = c.checked);
    showConfirm('Confirmar alteração', `Tem certeza que deseja alterar as permissões deste usuário?`, async () => {
      try {
        const session = await getSession();
        const res = await fetch(`${CrecheNowConfig.API_BASE}/setup/permissions/${personId}`, { method: 'PUT', headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${session.token}` }, body: JSON.stringify({ permissions }) });
        if (!res.ok) throw new Error((await res.json()).detail || 'Erro ao salvar');
        showToast('Permissões atualizadas!', 'success');
        if (personId === session.personId) { session.permissions = permissions; await store.setSession(session); currentSession = session; applyPermissions(); }
        await renderStaffList();
      } catch (e) { showToast('Erro: ' + e.message, 'danger'); }
    });
  };

  const applyPermissions = () => {
    document.querySelectorAll('[data-action]').forEach(b => {
      const perm = ACTION_PERMS[b.dataset.action]; if (!perm) return;
      const ok = hasPermission(perm); b.disabled = !ok; b.classList.toggle('opacity-50', !ok); b.title = ok ? '' : 'Sem permissão';
    });
  };

  const ACTIONS = {
    'open-msg': async () => { await renderMessageForm(); openModal('messageFormModal'); },
    'send-message': async () => {
      const sel = el('mf-recipient'); const msg = el('mf-message').value.trim();
      if (!sel.value || !msg) return showToast('Preencha todos os campos.', 'warning');
      await store.addMessage({ thread_id: 't_' + Date.now(), to_person_id: +sel.value, child_id: sel.options[sel.selectedIndex].dataset.child || null, message: msg });
      showToast('Recado enviado.'); closeModal('messageFormModal'); await updateInboxBadge();
    },
    'open-inbox': async () => { await renderInbox('received'); openModal('inboxModal'); },
    'open-thread': async (t) => await openThread(t.dataset.thread),
    'send-reply': async (t) => {
      const v = el('thread-reply').value.trim(); if (!v) return showToast('Escreva sua resposta.', 'warning');
      await store.addMessage({ thread_id: t.dataset.thread, to_person_id: +t.dataset.to, message: v });
      showToast('Resposta enviada.'); await openThread(t.dataset.thread);
    },
    'mark-read': async (t) => { await store.markAsRead(+t.dataset.itemId); await renderFeed(activeFilter()); await renderInbox(activeTab()); await updateInboxBadge(); },
    'respond': async (t) => { await store.addNoticeResponse({ notice_id: +t.dataset.notice, kind: 'yesno', value: t.dataset.value }); showToast('Resposta enviada.'); await renderFeed(activeFilter()); },
    'respond-text': async (t) => { const v = t.closest('.response-zone').querySelector('[data-role="response-text"]').value.trim(); if (!v) return showToast('Escreva sua resposta.', 'warning'); await store.addNoticeResponse({ notice_id: +t.dataset.notice, kind: 'text', value: v }); showToast('Resposta enviada.'); await renderFeed(activeFilter()); },
    'open-calendar': async () => { const m = el('calendarModal'); m.dataset.view = await maxMode(); m.dataset.ref = utils.todayISO(); await renderCalendarView(); openModal('calendarModal'); },
    'open-cardapio-editor': async () => { const m = el('cardapioEditorModal'); m.dataset.view = 'week'; m.dataset.ref = utils.toISODate(utils.getWeekStart()); await renderCardapioEditor(); openModal('cardapioEditorModal'); },
    'save-cardapio': async () => {
      const entries = Array.from(document.querySelectorAll('#cardapioEditorContainer [data-field="meal"][data-date]')).map(i => ({ date: i.dataset.date, meal: i.value.trim() }));
      const current = await store.getCardapio();
      try {
        for (const e of entries) { const ex = current.find(c => c.date === e.date); if (e.meal) await store.upsertCardapio(e); else if (ex) await store.deleteCardapio(ex.id); }
        await renderCardapio(); await renderCalendarPreview(); showToast('Cardápio atualizado.'); closeModal('cardapioEditorModal');
      } catch (e) { showToast('Erro ao salvar cardápio: ' + e.message, 'danger'); }
    },
    'open-school-calendar': async () => { const m = el('schoolCalendarModal'); m.dataset.view = 'week'; m.dataset.ref = utils.todayISO(); await renderSchoolCalendarEditor(); openModal('schoolCalendarModal'); },
    'save-school-days': async () => { const days = Array.from(document.querySelectorAll('.school-day-check:checked')).map(c => +c.value); await store.setSchoolCalendar({ school_days: days }); showToast('Dias padrão salvos.'); await renderSchoolCalendarEditor(); await renderAgenda(); await renderCardapio(); await renderCalendarPreview(); },
    'toggle-school-day': async (t) => { const cur = store.isSchoolDaySync(t.dataset.date); await store.setSchoolCalendarOverride(t.dataset.date, !cur); await renderSchoolCalendarEditor(); await renderAgenda(); await renderCardapio(); await renderCalendarPreview(); },
    'add-event': async () => { const title = el('ev-title').value.trim(); const date = el('ev-date').value; if (!title || !date) return showToast('Preencha título e data.', 'warning'); await store.addEvent({ type: el('ev-type').value, date, title }); await renderSchoolCalendarEditor(); await renderCalendarPreview(); showToast('Evento adicionado.'); },
    'remove-event': async (t) => { await store.removeEvent(+t.dataset.id); await renderSchoolCalendarEditor(); await renderCalendarPreview(); },
    'open-agenda-editor': async () => { el('agendaEditorModal').dataset.week = utils.toISODate(utils.getWeekStart()); await renderAgendaEditor(); openModal('agendaEditorModal'); },
    'save-agenda': async () => {
      const modal = el('agendaEditorModal'); const s = await getSession();
      const week = utils.getWeekDates(modal.dataset.week || utils.toISODate(utils.getWeekStart()));
      const items = Array.from(document.querySelectorAll('#agendaEditorContainer .editor-item[data-date]')).map(r => ({ class_: s.class, date: r.dataset.date, time: r.querySelector('[data-field="time"]').value, title: r.querySelector('[data-field="title"]').value.trim(), icon: r.querySelector('.agenda-icon-btn').textContent.trim() })).filter(a => a.title);
      try { await store.setAgendaWeek(s.class, week, items); await renderAgenda(); await renderCalendarPreview(); showToast('Agenda da semana salva.'); closeModal('agendaEditorModal'); } catch (e) { showToast('Erro ao salvar agenda: ' + e.message, 'danger'); }
    },
    'remove-agenda': async (t) => { const row = document.querySelector(`#agendaEditorContainer .editor-item[data-date="${t.dataset.date}"]`); if (row) { row.querySelector('[data-field="title"]').value = ''; row.querySelector('.agenda-icon-btn').textContent = '📌'; } showToast('Linha limpa. Salve a semana para confirmar.'); },
    'cycle-icon': (t) => { const idx = ICONS.indexOf(t.textContent.trim()); t.textContent = ICONS[(idx + 1) % ICONS.length]; },
    'open-student-view': (t) => openStudentView(+t.dataset.id),
    'print-day': () => showToast('Funcionalidade em desenvolvimento.', 'warning'),
    'open-notice': () => { renderNoticeForm(); openModal('noticeFormModal'); },
    'send-notice': async () => { const title = el('nf-title').value.trim(); const body = el('nf-body').value.trim(); if (!title || !body) return showToast('Preencha título e mensagem.', 'warning'); try { await store.addNotification({ title, body, type: el('nf-type').value, target_class: el('nf-target').value, response_type: el('nf-response').value, date: `${el('nf-date').value}T${el('nf-time').value}:00` }); showToast('Comunicado enviado.'); await renderSent(); await renderFeed('all', 'staff-carousel-inner-notifs'); closeModal('noticeFormModal'); } catch (e) { showToast('Erro: ' + e.message, 'danger'); } },
    'open-responses': (t) => openResponsesModal(+t.dataset.id),
    'open-staff-management': () => { renderStaffManagement(); openModal('staffManagementModal'); },
    'open-login-management': async () => { await renderLoginManagement(); openModal('loginManagementModal'); },
    'open-permissions-management': async () => { await renderPermissionsManagement(); openModal('permissionsModal'); },
    'open-permissions-for': async (t) => { await renderPermissionsManagement(t.dataset.id); openModal('permissionsModal'); },
    'quick-create': (t) => renderQuickCreateForm(t.dataset.type),
    'submit-quick-create': (t) => submitQuickCreate(t),
    'submit-create-login': () => submitCreateLogin(),
    'save-permissions': (t) => savePermissions(t),
    'add-responsible': () => { respDraft.push({ mode: 'existing' }); renderRespList(); },
    'remove-responsible': (t) => { respDraft.splice(+t.dataset.idx, 1); renderRespList(); },
    'search-responsible': async (t) => {
      const idx = +t.dataset.idx; const q = document.querySelector(`[data-rf="search"][data-idx="${idx}"]`)?.value || '';
      try { const results = await store.searchParents(q); respDraft[idx].results = results; respDraft[idx].selected = null; renderRespList(); } catch (e) { showToast('Erro na busca: ' + e.message, 'danger'); }
    },
    'select-responsible': (t) => { const idx = +t.dataset.idx; const pid = +t.dataset.pid; const found = (respDraft[idx].results || []).find(p => p.person_id === pid); if (found) { respDraft[idx].selected = found; renderRespList(); } },
    'add-student-link': () => { parentStudentsDraft.push({}); renderParentStudentsList(); },
    'remove-student-link': (t) => { parentStudentsDraft.splice(+t.dataset.idx, 1); renderParentStudentsList(); },
    'search-student-link': async (t) => {
      const idx = +t.dataset.idx; const q = document.querySelector(`[data-rf="search"][data-idx="${idx}"]`)?.value || '';
      try {
        const results = await store.searchStudents(q);
        parentStudentsDraft[idx].results = results; parentStudentsDraft[idx].selected = null; renderParentStudentsList();
      } catch (e) { showToast('Erro na busca: ' + e.message, 'danger'); }
    },
    'select-student-link': (t) => { const idx = +t.dataset.idx; const sid = +t.dataset.sid; const found = (parentStudentsDraft[idx].results || []).find(p => p.student_id === sid); if (found) { parentStudentsDraft[idx].selected = found; renderParentStudentsList(); } },
    'open-student': (t) => openStudentDetail(+t.dataset.id),
    'save-student': async () => { const id = +el('sd-id').value; await store.updatePerson(id, { name: el('sd-name').value.trim(), birth_date: el('sd-birth').value, class_: el('sd-class').value, sex: el('sd-sex').value, allergies: el('sd-allergies').value.trim(), observations: el('sd-obs').value.trim() }); await renderStudentManagement(); await renderCalendarPreview(); showToast('Aluno atualizado.'); closeModal('studentDetailModal'); },
    'delete-student': () => { const id = +el('sd-id').value; showConfirm('Excluir aluno', 'Remover este aluno do sistema? Esta ação não pode ser desfeita.', async () => { await store.removePerson(id); await renderStudentManagement(); showToast('Aluno removido.'); closeModal('studentDetailModal'); }); },
    'open-person': (t) => renderPersonEdit(+t.dataset.id),
    'update-person': async () => { const id = +el('pe-id').value; const patch = { name: el('pe-name').value.trim(), birth_date: el('pe-birth').value, phone: el('pe-phone').value.trim(), email: el('pe-email').value.trim(), job_title: el('pe-job').value.trim() }; if (el('pe-class')) patch.class_ = el('pe-class').value; await store.updatePerson(id, patch); showToast('Cadastro atualizado.'); closeModal('personEditModal'); await renderStudentManagement(); await renderTeachersList(); await renderParentsList(); await renderStaffList(); },
    'delete-person': () => { const id = +el('pe-id').value; showConfirm('Excluir cadastro', 'Excluir este cadastro? Esta ação não pode ser desfeita.', async () => { await store.removePerson(id); showToast('Cadastro excluído.'); closeModal('personEditModal'); await renderStudentManagement(); await renderTeachersList(); await renderParentsList(); await renderStaffList(); }); },
    'open-my-data': renderMyData,
    'change-password': async () => { const atual = el('cp-atual').value; const nova = el('cp-nova').value; if (!atual || nova.length < 6) return showToast('Informe a senha atual e a nova (mín. 6).', 'warning'); showConfirm('Alterar senha', 'Tem certeza que deseja alterar a sua senha?', async () => { try { await store.changePassword(atual, nova); showToast('Senha alterada com sucesso!'); el('cp-atual').value = ''; el('cp-nova').value = ''; } catch (e) { showToast(e.message, 'danger'); } }); },
    'export-my-data': async () => { const s = await getSession(); const p = await store.getPerson(s.personId); const blob = new Blob([JSON.stringify({ person: p }, null, 2)], { type: 'application/json' }); const url = URL.createObjectURL(blob); const a = document.createElement('a'); a.href = url; a.download = 'meus-dados.json'; a.click(); URL.revokeObjectURL(url); },
    'logout': () => CrecheNowAuth.logout(),
    'tutorial-skip': () => closeModal('tutorialModal'),
    'repeat-tutorial': () => { window.__tutStep = 0; renderTutorial(0); },
    'tutorial-next': () => { if ((window.__tutStep || 0) < 3) { window.__tutStep++; renderTutorial(window.__tutStep); } else closeModal('tutorialModal'); },
    'tutorial-prev': () => { if ((window.__tutStep || 0) > 0) { window.__tutStep--; renderTutorial(window.__tutStep); } },
    'goto-month': (t) => {
      const m = el('calendarModal');
      m.dataset.view = 'month';
      const month = +t.dataset.month;
      m.dataset.ref = `${new Date().getFullYear()}-${utils.pad(month + 1)}-01`;
      renderCalendarView();
    },
    'unlink-parent': async (t) => {
      showConfirm('Desvincular responsável', 'Tem certeza que deseja desvincular este responsável da criança?', async () => {
        try {
          await store.unlinkParent(+t.dataset.studentId, +t.dataset.parentId);
          showToast('Responsável desvinculado!', 'success');
          await openStudentDetail(+t.dataset.studentId);
          await renderStudentManagement(); await renderParentsList();
        } catch (e) { showToast(e.message, 'danger'); }
      });
    },
    'link-parent-to-student': async (t) => {
      const container = el('link-parent-container');
      if (!container) return;
      container.innerHTML = `
        <div class="border rounded p-3 mb-3 bg-light">
          <div class="d-flex gap-2 mb-2"><input type="text" class="form-control form-control-sm" id="search-parent-input" placeholder="Digite o nome do responsável...">
          <button class="btn btn-sm btn-outline-primary" data-action="search-parent-to-link" data-student-id="${t.dataset.studentId}">🔎 Buscar</button></div>
          <div id="search-parent-results"></div>
        </div>`;
    },
    'search-parent-to-link': async (t) => {
      const q = el('search-parent-input')?.value || '';
      const resultsDiv = el('search-parent-results');
      if (!resultsDiv) return;
      try {
        const results = await store.searchParents(q);
        if (!results.length) { resultsDiv.innerHTML = '<p class="text-muted small">Nenhum responsável encontrado.</p>'; return; }
        resultsDiv.innerHTML = results.map(p => `<div class="editor-item justify-content-between mb-2">
          <span class="small"><strong>${esc(p.name)}</strong><br><span class="text-muted">${esc((p.students || []).map(s => s.name + ' (T' + esc(s.class_) + ')').join(', ') || 'sem filhos vinculados')}<br>${esc(p.phone || '')} ${esc(p.email || '')}</span></span>
          <button class="btn btn-sm btn-success" data-action="confirm-link-parent" data-student-id="${t.dataset.studentId}" data-parent-id="${p.parent_id}">Vincular</button>
        </div>`).join('');
      } catch (e) { resultsDiv.innerHTML = `<p class="text-danger small">Erro: ${esc(e.message)}</p>`; }
    },
    'confirm-link-parent': async (t) => {
      const relationship = prompt('Qual o parentesco?', 'Responsável');
      if (!relationship) return;
      try {
        await store.linkParent(+t.dataset.studentId, +t.dataset.parentId, relationship);
        showToast('Responsável vinculado!', 'success');
        await openStudentDetail(+t.dataset.studentId);
        await renderStudentManagement(); await renderParentsList();
      } catch (e) { showToast(e.message, 'danger'); }
    },
    'unlink-child': async (t) => {
      showConfirm('Desvincular criança', 'Tem certeza que deseja desvincular esta criança do responsável?', async () => {
        try {
          await store.unlinkChild(+t.dataset.parentId, +t.dataset.studentId);
          showToast('Criança desvinculada!', 'success');
          await renderPersonEdit(+t.dataset.parentId);
          await renderStudentManagement(); await renderParentsList();
        } catch (e) { showToast(e.message, 'danger'); }
      });
    },
    'link-child-to-parent': async (t) => {
      const container = el('link-child-container');
      if (!container) return;
      container.innerHTML = `
        <div class="border rounded p-3 mb-3 bg-light">
          <div class="d-flex gap-2 mb-2"><input type="text" class="form-control form-control-sm" id="search-child-input" placeholder="Digite o nome da criança...">
          <button class="btn btn-sm btn-outline-primary" data-action="search-child-to-link" data-parent-id="${t.dataset.parentId}">🔎 Buscar</button></div>
          <div id="search-child-results"></div>
        </div>`;
    },
    'search-child-to-link': async (t) => {
      const q = el('search-child-input')?.value || '';
      const resultsDiv = el('search-child-results');
      if (!resultsDiv) return;
      try {
        const results = await store.searchStudents(q);
        if (!results.length) { resultsDiv.innerHTML = '<p class="text-muted small">Nenhuma criança encontrada.</p>'; return; }
        resultsDiv.innerHTML = results.map(s => `<div class="editor-item justify-content-between mb-2">
          <span class="small"><strong>${esc(s.name)}</strong> — Turma ${esc(s.class_)}</span>
          <button class="btn btn-sm btn-success" data-action="confirm-link-child" data-parent-id="${t.dataset.parentId}" data-student-id="${s.student_id}">Vincular</button>
        </div>`).join('');
      } catch (e) { resultsDiv.innerHTML = `<p class="text-danger small">Erro: ${esc(e.message)}</p>`; }
    },
    'confirm-link-child': async (t) => {
      const relationship = prompt('Qual o parentesco?', 'Responsável');
      if (!relationship) return;
      try {
        await store.linkChild(+t.dataset.parentId, +t.dataset.studentId, relationship);
        showToast('Criança vinculada!', 'success');
        await renderPersonEdit(+t.dataset.parentId);
        await renderStudentManagement(); await renderParentsList();
      } catch (e) { showToast(e.message, 'danger'); }
    }
  };

  const renderTutorial = step => {
    const s = CrecheNowStorage.get('crechenow_session'); if (!s) return;
    const steps = ['Bem-vindo ao CrecheNow!', 'Use o menu para navegar.', 'Entre em contato com a secretaria se precisar.', 'Boa utilização!'];
    el('tutorialBody').innerHTML = `<h4 class="mb-3">Guia rápido</h4><div class="tutorial-steps">${steps.map((_, i) => `<span class="${i <= step ? 'on' : ''}"></span>`).join('')}</div><p class="mb-4">${esc(steps[step] || '')}</p><div class="d-flex justify-content-between"><button class="btn btn-sm btn-outline-secondary" data-action="tutorial-skip">Pular</button><div class="d-flex gap-2">${step > 0 ? `<button class="btn btn-sm btn-outline-primary" data-action="tutorial-prev">Anterior</button>` : ''}<button class="btn btn-sm btn-success" data-action="tutorial-next">${step < steps.length - 1 ? 'Próximo' : 'Concluir'}</button></div></div>`;
    openModal('tutorialModal');
  };
  const startTutorialIfFirstRun = () => { const s = CrecheNowStorage.get('crechenow_session'); if (!s) return; const done = store.get('crechenow_tutorial_done') || {}; if (!done[s.personId]) { window.__tutStep = 0; renderTutorial(0); } };

  const handleClick = e => {
    const close = e.target.closest('[data-close]'); if (close) return closeModal(close.dataset.close);
    const overlay = e.target.closest('.modal-overlay'); if (overlay && e.target === overlay && overlay.id !== 'confirmModal') return overlay.classList.remove('active');
    if (handleNav(e, 'cd', 'cardapioEditorModal', renderCardapioEditor)) return;
    if (handleNav(e, 'sc', 'schoolCalendarModal', renderSchoolCalendarEditor)) return;
    if (handleNav(e, 'cal', 'calendarModal', renderCalendarView)) return;
    const agNav = e.target.closest('[data-action="agenda-week-prev"], [data-action="agenda-week-next"]');
    if (agNav) { const m = el('agendaEditorModal'); const d = utils.parseISO(m.dataset.week); d.setDate(d.getDate() + (agNav.dataset.action.endsWith('next') ? 7 : -7)); m.dataset.week = utils.toISODate(d); renderAgendaEditor(); return; }
    const staffTab = e.target.closest('[data-staff-tab]');
    if (staffTab) { document.querySelectorAll('[data-staff-tab]').forEach(b => b.classList.remove('active')); staffTab.classList.add('active'); document.querySelectorAll('.staff-tab-panel').forEach(p => p.classList.add('d-none')); document.querySelector(`.staff-tab-panel[data-staff-panel="${staffTab.dataset.staffTab}"]`)?.classList.remove('d-none'); const panel = staffTab.dataset.staffTab; if (panel === 'students') renderStudentManagement(); if (panel === 'parents') renderParentsList(); if (panel === 'teachers') renderTeachersList(); if (panel === 'staff') renderStaffList(); return; }
    const inboxTab = e.target.closest('[data-inbox-tab]');
    if (inboxTab) { document.querySelectorAll('[data-inbox-tab]').forEach(b => b.classList.remove('active')); inboxTab.classList.add('active'); renderInbox(inboxTab.dataset.inboxTab); return; }
    const filterBtn = e.target.closest('[data-filter]');
    if (filterBtn) { document.querySelectorAll('[data-filter]').forEach(b => b.classList.remove('active')); filterBtn.classList.add('active'); renderFeed(filterBtn.dataset.filter); return; }
    const rf = e.target.closest('[data-rf]');
    if (rf && (rf.tagName === 'INPUT' || rf.tagName === 'SELECT')) {
      const idx = +rf.dataset.idx; const f = rf.dataset.rf;
      if (f === 'search') {
        if (respDraft[idx] !== undefined) respDraft[idx].search = rf.value;
        else if (parentStudentsDraft[idx] !== undefined) parentStudentsDraft[idx].search = rf.value;
      } else {
        if (respDraft[idx] !== undefined) respDraft[idx][f] = rf.value;
        else if (parentStudentsDraft[idx] !== undefined) parentStudentsDraft[idx][f] = rf.value;
      }
      return;
    }
    const btn = e.target.closest('[data-action]'); if (!btn) return;
    const perm = ACTION_PERMS[btn.dataset.action];
    if (perm && !hasPermission(perm)) { e.preventDefault(); return showToast('Você não tem permissão para esta ação.', 'danger'); }
    const act = ACTIONS[btn.dataset.action]; if (act) { e.preventDefault(); act(btn); }
  };

  const initRole = async (s) => {
    resetCache(); currentSession = s; await store.ensureCalendar();
    if (s.role === 'parent') {
      const p = await store.getPerson(s.personId); const students = await store.getStudents();
      const kids = students.filter(st => (p?.linkedStudentIds || []).includes(st.id));
      const sel = el('childSelect'); const render = async (kidId) => { await renderRoutineForParent(kidId); await renderAgenda(); };
      if (sel && kids.length) { sel.innerHTML = kids.map(k => `<option value="${k.id}">${esc(k.name)} — Turma ${esc(k.class_)}</option>`).join(''); sel.addEventListener('change', () => render(+sel.value)); render(+sel.value); }
      await renderFeed(); await renderCardapio(); await renderCalendarPreview(); await updateInboxBadge();
    } else if (s.role === 'teacher') {
      el('teacherClassDisplay').textContent = s.class || '';
      await renderFeed(); await renderTeacherDashboard(); await renderAgenda(); await renderCardapio(); await renderCalendarPreview(); await updateInboxBadge(); applyPermissions();
    } else if (s.role === 'secretary') {
      await renderSent(); await renderFeed('all', 'staff-carousel-inner-notifs'); await renderCalendarPreview(); await updateInboxBadge();
      await renderStudentManagement(); await renderParentsList(); await renderTeachersList(); await renderStaffList(); applyPermissions();
    }
  };

  return { init: () => { document.addEventListener('click', handleClick); }, initRole, startTutorialIfFirstRun, showToast, renderFeed, renderAgenda, renderCardapio, renderCalendarPreview, renderCalendarView };
})();
