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
  const PERMS_BY_ROLE = {
    secretary: ALL_PERMS,
    teacher: ['can_edit_agenda','can_register_routines','can_send_messages','can_respond_notices','can_edit_menu','can_edit_calendar'],
    parent: ['can_send_messages','can_respond_notices']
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
    'open-permissions-management':'can_manage_permissions','open-notice-manager':'can_send_notices'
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

  const responseZoneHTML = (n, s, inline = true) => {
    if (!n.response_type || s?.role !== 'parent') return '';
    if (n.response_type === 'Sim/Não') {
      return `<div class="response-zone mt-2"><small class="fw-bold">Responder:</small>
        <button class="btn btn-sm ms-2 btn-outline-success" data-action="respond" data-notice="${n.id}" data-value="sim">Sim</button>
        <button class="btn btn-sm ms-1 btn-outline-danger" data-action="respond" data-notice="${n.id}" data-value="nao">Não</button></div>`;
    }
    if (inline) {
      return `<div class="response-zone mt-2">
        <button class="btn btn-sm btn-outline-primary w-100" data-action="open-notice-full" data-id="${n.id}">
          Abrir para responder
        </button></div>`;
    }
    return `<div class="notice-full-response">
      <label class="form-label small fw-bold">Sua resposta:</label>
      <textarea class="form-control" id="notice-full-response-text" rows="3" placeholder="Escreva sua resposta..."></textarea>
      <button class="btn btn-success w-100 mt-2" data-action="respond-text-full" data-notice="${n.id}">Enviar resposta</button>
    </div>`;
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

  const TUTORIAL_BY_ROLE = {
    parent: [
      { title: '👋 Bem-vindo(a) ao CrecheNow!', text: 'Este é seu painel de responsável. Aqui você acompanha o dia a dia do seu filho na creche.' },
      { title: '📅 Agenda e Cardápio', text: 'Na coluna da esquerda veja a Agenda Semanal. Na direita, o Cardápio da semana. Clique no Calendário no topo para ver o ano inteiro.' },
      { title: '📢 Comunicados', text: 'No centro aparecem os comunicados da creche. Você pode responder "Sim/Não" ou escrever uma mensagem quando solicitado.' },
      { title: '📋 Rotina de Hoje', text: 'Abaixo dos comunicados, veja como foi o dia do seu filho: presença, atenção, alimentação e comentários do professor.' },
      { title: '💬 Recados e Mensagens', text: 'Use "Enviar Recado" para falar com a professora ou secretaria. O botão "Mensagens" mostra sua caixa de entrada.' },
      { title: '👤 Seus Dados', text: 'Clique no seu nome no topo para ver seus dados e alterar sua senha. Use "LGPD" para exportar seus dados.' }
    ],
    teacher: [
      { title: '👋 Bem-vindo(a), Professor(a)!', text: 'Este é seu painel de professor. Aqui você registra a rotina da sua turma e se comunica com os responsáveis.' },
      { title: '👥 Minha Turma', text: 'Na coluna da esquerda está a lista dos seus alunos. Clique em um aluno para ver a ficha completa dele.' },
      { title: '📋 Registro de Rotina', text: 'No centro, use a aba "Rotina" para registrar presença e avaliação diária de cada aluno. As abas "Agenda" e "Cardápio" mostram o que está planejado.' },
      { title: '📢 Comunicados', text: 'Aqui você vê os comunicados da secretaria. Pode responder quando solicitado.' },
      { title: '📝 Editar Agenda', text: 'Na aba Agenda, clique em "Editar Agenda" para planejar as atividades da semana da sua turma.' },
      { title: '💬 Recados', text: 'Use "Enviar Recado" para falar com responsáveis dos seus alunos ou com a secretaria.' },
      { title: '👤 Seus Dados', text: 'Clique no seu nome no topo para ver seus dados e alterar sua senha.' }
    ],
    secretary: [
      { title: '👋 Bem-vindo(a) à Secretaria!', text: 'Este é o painel administrativo. Aqui você gerencia cadastros, comunicados, cardápio e calendário da creche.' },
      { title: '📢 Comunicados', text: 'Na coluna da esquerda está o histórico de comunicados enviados. No centro, o carrossel de comunicados ativos. Use "Novo Comunicado" para criar um.' },
      { title: '🧑‍🤝‍🧑 Realizar Cadastro', text: 'Em "Cadastros", clique em "Realizar Cadastro" para cadastrar uma criança (com responsáveis), um responsável separado ou um funcionário.' },
      { title: '🔑 Criar Login', text: 'Use "Criar Login de Acesso" para dar credenciais a uma pessoa já cadastrada. Você define as permissões no mesmo momento.' },
      { title: '🍽️ Cardápio e Calendário', text: 'Edite o cardápio semanal e o calendário de aulas/eventos. O calendário compartilhado aparece para todos os usuários.' },
      { title: '👥 Abas da Direita', text: 'As abas Alunos, Responsáveis, Professores, Secretaria e Logins listam todos os cadastros. Clique em qualquer um para editar.' },
      { title: '⚙️ Permissões', text: 'Na aba "Logins", clique em um usuário para ajustar o que ele pode fazer. O Admin sempre tem todas as permissões.' },
      { title: '👤 Seus Dados', text: 'Clique no seu nome no topo para ver seus dados e alterar sua senha.' }
    ]
  };

  const showTutorial = () => {
    const s = currentSession || store.get('crechenow_session');
    if (!s) return;
    const steps = TUTORIAL_BY_ROLE[s.role] || TUTORIAL_BY_ROLE.parent;
    if (!window.__tutStep) window.__tutStep = 0;
    const step = steps[window.__tutStep];
    if (!step) return;
    el('tutorialBody').innerHTML = `
      <h4 class="mb-2">${esc(step.title)}</h4>
      <div class="tutorial-steps mb-3">${steps.map((_, i) => `<span class="${i <= window.__tutStep ? 'on' : ''}"></span>`).join('')}</div>
      <p class="mb-4">${esc(step.text)}</p>
      <div class="d-flex justify-content-between">
        <button class="btn btn-sm btn-outline-secondary" data-action="tutorial-skip">Pular</button>
        <div class="d-flex gap-2">
          ${window.__tutStep > 0 ? `<button class="btn btn-sm btn-outline-primary" data-action="tutorial-prev">Anterior</button>` : ''}
          <button class="btn btn-sm btn-success" data-action="tutorial-next">${window.__tutStep < steps.length - 1 ? 'Próximo' : 'Concluir'}</button>
        </div>
      </div>`;
    openModal('tutorialModal');
  };

  const startTutorialIfFirstRun = () => {
    const s = currentSession || store.get('crechenow_session');
    if (!s) return;
    const done = store.get('crechenow_tutorial_done') || {};
    if (!done[s.personId]) {
      window.__tutStep = 0;
      showTutorial();
    }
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
          <div class="notify-card ${!isSecretary && isUnread(n, s) ? 'unread' : ''}" data-type="${esc(n.type)}" data-action="open-notice-full" data-id="${n.id}">
            <div class="d-flex justify-content-between align-items-start mb-1">
              <h5 class="fw-bold mb-0" title="${esc(n.title)}">${esc(n.title)}</h5>
              <span class="badge ${!isSecretary && isUnread(n, s) ? 'bg-warning text-dark' : 'bg-secondary'}">
                ${!isSecretary && isUnread(n, s) ? 'Novo' : (isSecretary ? 'Enviado' : 'Lido')}
              </span>
            </div>
            <p class="text-muted mb-1 notify-body" title="Clique para ver o comunicado completo">${esc(n.body)}</p>
            ${!isSecretary ? responseZoneHTML(n, s, true) : ''}
            <div class="notify-footer d-flex justify-content-between align-items-center gap-2">
              <small class="text-muted">${utils.formatDateTimeBR(n.date)}</small>
              ${isSecretary ? `
                <button class="btn btn-sm btn-outline-primary" data-action="open-notice-edit" data-id="${n.id}" onclick="event.stopPropagation()">Editar</button>
                <button class="btn btn-sm btn-outline-danger" data-action="delete-notice" data-id="${n.id}" onclick="event.stopPropagation()">Apagar</button>
                <button class="btn btn-sm btn-outline-info" data-action="open-notice-responses" data-id="${n.id}" onclick="event.stopPropagation()">Respostas</button>
              ` : ''}
              ${s?.role === 'teacher' && n.target_class && (n.target_class === 'all' || n.target_class === s.class) ? `
                <button class="btn btn-sm btn-outline-info" data-action="open-notice-responses" data-id="${n.id}" onclick="event.stopPropagation()">Respostas</button>
              ` : ''}
            </div>
          </div>
        </div>`).join('')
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

  const renderSchoolCalendarEditor = async () => {
    const body = el('schoolCalendarBody'); const modal = el('schoolCalendarModal'); if (!body) return;
    const view = modal.dataset.view || 'week'; const ref = utils.parseISO(modal.dataset.ref || utils.todayISO());
    const cal = await store.getSchoolCalendar(); const events = await store.getEvents();
    const schoolDays = cal.school_days || [1, 2, 3, 4, 5];
    let html = `<div class="mb-2"><small class="fw-bold">Dias padrão da semana:</small><div class="d-flex flex-wrap gap-2 mt-1">` +
      WEEKDAYS_LONG.map((label, idx) => `<div class="form-check form-check-inline"><input class="form-check-input school-day-check" type="checkbox" value="${idx}" id="sc-day-${idx}" ${schoolDays.includes(idx) ? 'checked' : ''}><label class="form-check-label small" for="sc-day-${idx}">${WEEKDAYS[idx]}</label></div>`).join('') +
      `<button type="button" class="btn btn-sm btn-outline-success" data-action="save-school-days">Salvar dias padrão</button></div></div>` + navBar('sc', view, ref, MODES);
    if (view === 'week') {
      utils.getWeekDates(utils.mondayOf(ref)).forEach(d => {
        const on = store.isSchoolDaySync(d);
        html += `<div class="editor-item justify-content-between"><span class="small">${WEEKDAYS_LONG[utils.getWeekdayIndex(d)]} — ${utils.formatDateBR(d)}</span>
          <span><span class="badge ${on ? 'bg-success' : 'bg-secondary'} me-2">${on ? 'Com aula' : 'Sem aula'}</span>
          <button type="button" class="btn btn-sm ${on ? 'btn-outline-secondary' : 'btn-outline-success'}" data-action="toggle-school-day" data-date="${d}">${on ? 'Marcar sem aula' : 'Marcar com aula'}</button></span></div>`;
      });
    } else if (view === 'month') {
      const dates = utils.getMonthDates(ref.getFullYear(), ref.getMonth());
      html += `<strong class="d-block small mb-2">${MONTH_NAMES[ref.getMonth()]} ${ref.getFullYear()}</strong>`;
      dates.forEach(d => {
        const on = store.isSchoolDaySync(d);
        const evs = events.filter(e => e.date === d);
        html += `<div class="editor-item justify-content-between"><span class="small">${WEEKDAYS_LONG[utils.getWeekdayIndex(d)]} ${utils.formatDateBR(d)} ${on ? '' : '<span class="badge bg-secondary">Sem aula</span>'}</span>
          <span>${evs.map(e => `<span class="badge bg-info me-1">${esc(e.title)}</span>`).join('')}
          <button type="button" class="btn btn-sm ${on ? 'btn-outline-secondary' : 'btn-outline-success'}" data-action="toggle-school-day" data-date="${d}">${on ? 'Marcar sem aula' : 'Marcar com aula'}</button></span></div>`;
      });
    } else if (view === 'year') {
      html += `<strong class="d-block small mb-2">${ref.getFullYear()}</strong><div class="row">`;
      for (let m = 0; m < 12; m++) {
        const monthDates = utils.getMonthDates(ref.getFullYear(), m);
        const schoolDaysInMonth = monthDates.filter(d => store.isSchoolDaySync(d)).length;
        html += `<div class="col-md-3 mb-2"><div class="border rounded p-2"><strong class="small d-block">${MONTH_NAMES[m]}</strong>
          <small class="text-muted">${schoolDaysInMonth} dias de aula</small>
          <button class="btn btn-sm btn-outline-primary mt-1 w-100" data-action="goto-month-editor" data-month="${m}">Editar mês</button></div></div>`;
      }
      html += '</div>';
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
    const s = await getSession();
    if (!s || s.role !== 'teacher') return;
    const allStudents = await store.getStudents();
    const students = allStudents.filter(x => x.class_ === s.class);
    const sel = el('routineStudentSelect');
    if (sel) sel.innerHTML = '<option value="">Escolha um aluno...</option>' + students.map(x => `<option value="${x.id}">${esc(x.name)}</option>`).join('');
    const list = el('teacher-students-list');
    if (list) {
      const today = utils.todayISO();
      const allRoutines = await store.getRoutines();
      const rows = [];
      for (const x of students) {
        const r = allRoutines.find(y => y.student_id === x.id && y.date.startsWith(today));
        const st = !r ? '<span class="text-muted small">—</span>' : r.attendance ? '<span class="text-success">Presente</span>' : '<span class="text-danger">Falta</span>';
        const allergyIcon = (x.allergies && x.allergies.trim()) ? ' ⚠️' : '';
        rows.push(`<tr data-action="open-student-view" data-id="${x.person_id}" style="cursor:pointer" title="${esc(x.allergies || '')}">
          <td class="small">${esc(x.name)}${allergyIcon}</td><td>${st}</td></tr>`);
      }
      list.innerHTML = rows.join('');
    }
    const allergyList = el('teacher-allergy-list');
    if (allergyList) {
      const allergicStudents = students.filter(x => x.allergies && x.allergies.trim());
      if (allergicStudents.length === 0) {
        allergyList.innerHTML = '<span class="text-success">✅ Nenhuma alergia registrada na turma.</span>';
      } else {
        allergyList.innerHTML = allergicStudents.map(x => `
          <div class="allergy-alert mb-1">
            <strong>${esc(x.name)}</strong>: ${esc(x.allergies)}
          </div>`).join('');
      }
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
    t.innerHTML = n.length ? n.map(s => `<tr data-action="open-notice-edit" data-id="${s.id}" style="cursor:pointer"><td class="small">${esc(s.title)}</td><td><span class="badge bg-light text-dark border">${esc(s.type)}</span></td><td class="small text-muted">${utils.formatDateTimeBR(s.date)}</td><td><span class="badge bg-info">Editar/Ver</span></td></tr>`).join('') : '<tr><td colspan="4" class="text-center text-muted py-3 small">Nenhum envio.</td></tr>';
  };

  const renderNoticeManager = async () => {
    const body = el('noticeManagerBody'); if (!body) return;
    body.innerHTML = '<div class="text-center text-muted py-4">Carregando comunicados...</div>';
    try {
      const notifs = await store.getNotifications();
      if (!notifs.length) { body.innerHTML = '<div class="alert alert-info">Nenhum comunicado cadastrado.</div>'; return; }
      body.innerHTML = `<div class="table-responsive"><table class="table table-sm table-hover">
        <thead class="table-light"><tr><th>Título</th><th>Tipo</th><th>Turma</th><th>Data</th><th>Ações</th></tr></thead>
        <tbody>${notifs.map(n => `<tr>
          <td class="small"><strong>${esc(n.title)}</strong><br><small class="text-muted">${esc(n.body.substring(0, 60))}${n.body.length > 60 ? '...' : ''}</small></td>
          <td><span class="badge bg-light text-dark">${esc(n.type)}</span></td>
          <td><span class="badge bg-info">${esc(n.target_class || 'Todas')}</span></td>
          <td class="small text-muted">${utils.formatDateTimeBR(n.date)}</td>
          <td>
            <button class="btn btn-sm btn-outline-primary" data-action="open-notice-edit" data-id="${n.id}">Editar</button>
            <button class="btn btn-sm btn-outline-info" data-action="open-notice-responses" data-id="${n.id}">Respostas</button>
            <button class="btn btn-sm btn-outline-danger" data-action="delete-notice" data-id="${n.id}">Apagar</button>
          </td></tr>`).join('')}</tbody></table></div>`;
    } catch (e) { body.innerHTML = `<div class="alert alert-danger">Erro: ${esc(e.message)}</div>`; }
  };

  const renderNoticeEdit = async (id) => {
    const notifs = await store.getNotifications();
    const n = notifs.find(x => x.id === +id);
    if (!n) return showToast('Comunicado não encontrado.', 'danger');
    el('noticeFormBody').innerHTML = `<input type="hidden" id="ne-id" value="${n.id}">
      <div class="mb-3"><label class="form-label small fw-bold">Tipo</label><select class="form-select" id="nf-type">${NOTICE_TYPES.map(t => `<option ${t === n.type ? 'selected' : ''}>${t}</option>`).join('')}</select></div>
      <div class="mb-3"><label class="form-label small fw-bold">Público-alvo</label><select class="form-select" id="nf-target"><option value="all" ${n.target_class === 'all' ? 'selected' : ''}>Todas as turmas</option><option value="A" ${n.target_class === 'A' ? 'selected' : ''}>Apenas Turma A</option><option value="B" ${n.target_class === 'B' ? 'selected' : ''}>Apenas Turma B</option></select></div>
      <div class="mb-3"><label class="form-label small fw-bold">Tipo de Resposta Esperada</label><select class="form-select" id="nf-response">${RESPONSE_TYPES.map(t => `<option ${t === n.response_type ? 'selected' : ''}>${t}</option>`).join('')}</select></div>
      <div class="mb-3"><label class="form-label small fw-bold">Título</label><input type="text" class="form-control" id="nf-title" value="${esc(n.title)}"></div>
      <div class="row mb-3"><div class="col-6"><label class="form-label small fw-bold">Data</label><input type="date" class="form-control" id="nf-date" value="${n.date ? n.date.split('T')[0] : utils.todayISO()}"></div>
      <div class="col-6"><label class="form-label small fw-bold">Hora</label><input type="time" class="form-control" id="nf-time" value="${n.date ? n.date.split('T')[1]?.substring(0,5) || '08:00' : '08:00'}"></div></div>
      <div class="mb-3"><label class="form-label small fw-bold">Mensagem</label><textarea class="form-control" id="nf-body" rows="4">${esc(n.body)}</textarea></div>
      <button type="button" class="btn btn-warning w-100 mb-2" data-action="update-notice">💾 Salvar Alterações</button>
      <button type="button" class="btn btn-outline-danger w-100" data-action="delete-notice" data-id="${n.id}">🗑️ Apagar Comunicado</button>`;
    openModal('noticeFormModal');
  };

  const openNoticeResponses = async (id) => {
    const notifs = await store.getNotifications();
    const n = notifs.find(x => x.id === +id);
    if (!n) return;
    const rs = await store.getResponsesForNotice(n.id);
    const s = await getSession();
    const canReply = s.role === 'secretary' || (s.role === 'teacher' && (!n.target_class || n.target_class === 'all' || n.target_class === s.class));
    el('noticeResponsesBody').innerHTML = `<p class="small"><strong>${esc(n.title)}</strong> — resposta esperada: ${esc(n.response_type || '—')}</p>` +
      (rs.length ? rs.map(r => `<div class="message-item mb-2">
        <div class="msg-header"><strong>${esc(r.person_name || 'Resp. #' + r.person_id)}</strong><small>${utils.formatDateTimeBR(r.date)}</small>
        ${r.kind === 'reply' ? '<span class="badge bg-secondary ms-2">Resposta da escola</span>' : ''}</div>
        <div class="msg-body">${esc(r.value)}</div>
        ${canReply && r.kind !== 'reply' ? `<button class="btn btn-sm btn-outline-primary mt-2" data-action="reply-to-response" data-notice-id="${n.id}" data-response-id="${r.id}" data-person-name="${esc(r.person_name || '')}">Responder</button>` : ''}
      </div>`).join('') : '<p class="text-muted small">Nenhuma resposta recebida ainda.</p>');
    openModal('noticeResponsesModal');
  };

  const openNoticeFull = async (id) => {
    const notifs = await store.getNotifications();
    const n = notifs.find(x => x.id === +id);
    if (!n) return showToast('Comunicado não encontrado.', 'danger');
    const s = await getSession();
    el('noticeFullTitle').textContent = n.title;
    el('noticeFullMeta').innerHTML = `
      <span class="badge bg-${n.type === 'Eventos' ? 'success' : n.type === 'Avisos' ? 'primary' : 'warning'} text-${n.type === 'Avisos' ? 'white' : 'dark'} me-2">${esc(n.type)}</span>
      <span class="text-muted">${utils.formatDateTimeBR(n.date)}</span>
      ${n.target_class && n.target_class !== 'all' ? `<span class="badge bg-info ms-2">Turma ${esc(n.target_class)}</span>` : ''}`;
    el('noticeFullBody').textContent = n.body;
    const responseArea = el('noticeFullResponseArea');
    if (s?.role === 'parent' && n.response_type) {
      if (n.response_type === 'Sim/Não') {
        responseArea.innerHTML = `<div class="notice-full-response">
          <label class="form-label small fw-bold">Responder:</label>
          <div class="d-flex gap-2">
            <button class="btn btn-outline-success flex-fill" data-action="respond" data-notice="${n.id}" data-value="sim">✅ Sim</button>
            <button class="btn btn-outline-danger flex-fill" data-action="respond" data-notice="${n.id}" data-value="nao">❌ Não</button>
          </div></div>`;
      } else {
        responseArea.innerHTML = responseZoneHTML(n, s, false);
      }
    } else {
      responseArea.innerHTML = '';
    }
    if (s?.role === 'parent' && !store.isRead(n, s.personId)) {
      await store.markAsRead(n.id);
      await renderFeed(activeFilter());
    }
    openModal('noticeFullModal');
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
      <hr><h6 class="small fw-bold mb-2">👨‍👩‍👧 Responsáveis</h6>${parentsHtml}
      <hr>
      <div class="d-grid gap-2">
        <button class="btn btn-outline-primary btn-sm" data-action="preview-report" data-id="${s.id}" data-period="day">📄 Visualizar relatório do dia</button>
        <button class="btn btn-outline-primary btn-sm" data-action="preview-report" data-id="${s.id}" data-period="week">📄 Visualizar relatório da semana</button>
        <button class="btn btn-outline-primary btn-sm" data-action="preview-report" data-id="${s.id}" data-period="month">📄 Visualizar relatório do mês</button>
        <button class="btn btn-outline-primary btn-sm" data-action="preview-report" data-id="${s.id}" data-period="year">📄 Visualizar relatório do ano</button>
      </div>`;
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
      <div class="mb-3"><label class="form-label small fw-bold">Nome Completo</label><input type="text" class="form-control" id="sd-name" value="${esc(s.name)}" disabled></div>
      <div class="row"><div class="col-md-6 mb-3"><label class="form-label small fw-bold">Nascimento</label><input type="date" class="form-control" id="sd-birth" value="${s.birth_date || ''}" disabled></div>
      <div class="col-md-6 mb-3"><label class="form-label small fw-bold">Turma</label><select class="form-select" id="sd-class" disabled><option value="A" ${s.class_ === 'A' ? 'selected' : ''}>A</option><option value="B" ${s.class_ === 'B' ? 'selected' : ''}>B</option></select></div></div>
      <div class="mb-3"><label class="form-label small fw-bold">Sexo</label><select class="form-select" id="sd-sex" disabled><option value="" ${!s.sex ? 'selected' : ''}>—</option><option value="M" ${s.sex === 'M' ? 'selected' : ''}>Masculino</option><option value="F" ${s.sex === 'F' ? 'selected' : ''}>Feminino</option></select></div>
      <div class="mb-3"><label class="form-label small fw-bold">Alergias</label><textarea class="form-control" id="sd-allergies" rows="2" disabled>${esc(s.allergies || '')}</textarea></div>
      <div class="mb-3"><label class="form-label small fw-bold">Observações</label><textarea class="form-control" id="sd-obs" rows="2" disabled>${esc(s.observations || '')}</textarea></div>
      <hr><h6 class="small fw-bold mb-2">👨‍👩‍👧 Responsáveis vinculados</h6>${parentsHtml}
      <button type="button" class="btn btn-sm btn-outline-primary mb-3" data-action="link-parent-to-student" data-student-id="${s.id}">+ Vincular responsável existente</button>
      <div id="link-parent-container"></div>
      <div class="d-flex gap-2 mt-3">
        <button class="btn btn-warning flex-fill" data-action="toggle-edit-student" id="btn-edit-student">✏️ Editar</button>
        <button class="btn btn-success flex-fill d-none" data-action="save-student" id="btn-save-student">💾 Salvar</button>
        <button class="btn btn-outline-danger" data-action="delete-student">Excluir</button>
      </div>`;
    openModal('studentDetailModal');
  };

  const renderPersonEdit = async (id) => {
    const p = await store.getPerson(id); if (!p) return;
    let html = `<input type="hidden" id="pe-id" value="${p.id}"><div class="mb-3"><label class="form-label small fw-bold">Nome</label><input type="text" class="form-control" id="pe-name" value="${esc(p.name)}" disabled></div>
      <div class="row"><div class="col-md-6 mb-3"><label class="form-label small fw-bold">Nascimento</label><input type="date" class="form-control" id="pe-birth" value="${p.birth_date || ''}" disabled></div>
      <div class="col-md-6 mb-3"><label class="form-label small fw-bold">Telefone</label><input type="text" class="form-control" id="pe-phone" value="${esc(p.phone || '')}" disabled></div></div>
      <div class="mb-3"><label class="form-label small fw-bold">E-mail</label><input type="email" class="form-control" id="pe-email" value="${esc(p.email || '')}" disabled></div>
      <div class="mb-3"><label class="form-label small fw-bold">Função/Cargo</label><input type="text" class="form-control" id="pe-job" value="${esc(p.job_title || '')}" placeholder="ex: Coordenador" disabled></div>`;
    if (p.type === 'teacher') html += `<div class="mb-3"><label class="form-label small fw-bold">Turma que leciona</label><select class="form-select" id="pe-class" disabled><option value="A" ${p.class_ === 'A' ? 'selected' : ''}>A</option><option value="B" ${p.class_ === 'B' ? 'selected' : ''}>B</option></select></div>`;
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
    html += `<div class="d-flex gap-2 mt-3">
      <button type="button" class="btn btn-warning flex-fill" data-action="toggle-edit-person" id="btn-edit-person">✏️ Editar</button>
      <button type="button" class="btn btn-success flex-fill d-none" data-action="update-person" id="btn-save-person">💾 Salvar</button>
      <button type="button" class="btn btn-outline-danger" data-action="delete-person">Excluir</button>
    </div>`;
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
      await renderStudentManagement(); await renderParentsList(); await renderTeachersList(); await renderSecretaryList(); await renderLoginsList();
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
    const role = el('lm-person').selectedOptions[0]?.dataset.type;
    const allowed = PERMS_BY_ROLE[role] || ALL_PERMS;
    box.innerHTML = allowed.map(p => `<div class="col-md-6"><div class="form-check">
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
      showToast(out.message, 'success'); closeModal('loginManagementModal'); await renderLoginsList();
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
        const isAdmin = u.role === 'secretary' && !u.is_junior;
        const allowed = PERMS_BY_ROLE[u.role] || ALL_PERMS;
        return `<div class="card mb-3 border" ${focusId && +focusId === u.id ? 'id="perm-focus"' : ''}>
          <div class="card-header bg-light d-flex justify-content-between align-items-center">
            <strong>${roleLabel[u.role] || ''} ${esc(u.name)} ${isAdmin ? '<span class="badge bg-warning text-dark ms-2">Admin</span>' : ''}</strong>
            <small class="text-muted">${esc(u.email || '—')}</small></div>
          <div class="card-body">
            ${isAdmin ? '<div class="alert alert-warning small py-2 mb-2">🔒 Admin tem todas as permissões e não podem ser alteradas.</div>' : ''}
            <div class="row g-2">
            ${allowed.map(p => `<div class="col-md-6"><div class="form-check">
              <input class="form-check-input perm-check" type="checkbox" data-person-id="${u.id}" data-perm="${p}" id="perm-${u.id}-${p}" ${perms[p] !== false ? 'checked' : ''} ${isAdmin ? 'disabled' : ''}>
              <label class="form-check-label small" for="perm-${u.id}-${p}">${PERM_LABELS[p]}</label></div></div>`).join('')}
          </div>
          ${!isAdmin ? `<button class="btn btn-sm btn-outline-primary mt-3" data-action="save-permissions" data-person-id="${u.id}">💾 Salvar permissões</button>` : ''}</div></div>`;
      }).join('');
      if (focusId) el('perm-focus')?.scrollIntoView({ behavior: 'smooth' });
    } catch (e) { body.innerHTML = `<div class="alert alert-danger">Erro: ${esc(e.message)}</div>`; }
  };

  const savePermissions = (btn) => {
    const personId = +btn.dataset.personId;
    const checks = document.querySelectorAll(`.perm-check[data-person-id="${personId}"]`);
    const permissions = {}; checks.forEach(c => permissions[c.dataset.perm] = c.checked);
    showConfirm('Confirmar alteração', 'Tem certeza que deseja alterar as permissões deste usuário?', async () => {
      try {
        const session = await getSession();
        const res = await fetch(`${CrecheNowConfig.API_BASE}/setup/permissions/${personId}`, { method: 'PUT', headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${session.token}` }, body: JSON.stringify({ permissions }) });
        if (!res.ok) throw new Error((await res.json()).detail || 'Erro ao salvar');
        showToast('Permissões atualizadas!', 'success');
        if (personId === session.personId) { session.permissions = permissions; await store.setSession(session); currentSession = session; applyPermissions(); }
        await renderLoginsList();
      } catch (e) { showToast('Erro: ' + e.message, 'danger'); }
    });
  };

  const applyPermissions = () => {
    document.querySelectorAll('[data-action]').forEach(b => {
      const perm = ACTION_PERMS[b.dataset.action]; if (!perm) return;
      const ok = hasPermission(perm); b.disabled = !ok; b.classList.toggle('opacity-50', !ok); b.title = ok ? '' : 'Sem permissão';
    });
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
  const renderSecretaryList = async () => {
    const t = el('secretary-list'); if (!t) return;
    const people = await store.getPeople();
    const secs = people.filter(p => p.type === 'secretary');
    t.innerHTML = secs.length ? secs.map(s => `<tr data-action="open-person" data-id="${s.id}" style="cursor:pointer"><td class="small">${esc(s.name)}${s.job_title ? ` <span class="text-muted">(${esc(s.job_title)})</span>` : ''}</td><td class="small">${esc(s.email || '—')}</td><td>${s.is_junior ? '<span class="badge bg-secondary">Júnior</span>' : '<span class="badge bg-warning">Admin</span>'}</td></tr>`).join('') : '<tr><td colspan="3" class="text-center text-muted py-3 small">Nenhum secretário.</td></tr>';
  };
  const renderLoginsList = async () => {
    const t = el('logins-list'); if (!t) return;
    try {
      const session = await getSession();
      const res = await fetch(`${CrecheNowConfig.API_BASE}/setup/permissions`, { headers: { 'Authorization': `Bearer ${session.token}` } });
      if (!res.ok) throw new Error('Falha ao carregar');
      const users = await res.json();
      const roleLabel = { secretary: '🗂️ Secretaria', teacher: '👩‍🏫 Professor', parent: '👨‍👩‍👧 Responsável' };
      t.innerHTML = users.length ? users.map(u => {
        const granted = ALL_PERMS.filter(p => (u.permissions || {})[p] !== false);
        const icons = granted.map(p => PERM_LABELS[p].split(' ')[0]).join(' ');
        return `<tr data-action="open-login-edit" data-id="${u.id}" style="cursor:pointer">
          <td class="small">${roleLabel[u.role] || u.role}</td>
          <td class="small">${esc(u.name)}</td>
          <td class="small">${esc(u.email || '—')}</td>
          <td title="${esc(granted.map(p => PERM_LABELS[p]).join(', ') || 'Nenhuma')}">${esc(icons || '🚫')}</td></tr>`;
      }).join('') : '<tr><td colspan="4" class="text-center text-muted py-3 small">Nenhum login cadastrado.</td></tr>';
    } catch (e) { t.innerHTML = `<tr><td colspan="4" class="text-center text-danger py-3 small">Erro: ${esc(e.message)}</td></tr>`; }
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

  const printReport = async (studentId, period) => {
    const s = await store.getPerson(studentId);
    if (!s) return showToast('Aluno não encontrado.', 'danger');
    const routines = await store.getRoutinesByStudent(studentId);
    const today = new Date();
    const sameDay = (iso1, iso2) => {
      const d1 = new Date(iso1); const d2 = new Date(iso2);
      return d1.getFullYear() === d2.getFullYear() && d1.getMonth() === d2.getMonth() && d1.getDate() === d2.getDate();
    };
    const inSameWeek = (iso, weekDates) => weekDates.some(d => sameDay(iso, d));
    const inSameMonth = (iso, y, m) => { const d = new Date(iso); return d.getFullYear() === y && d.getMonth() === m; };
    let routinesFiltered = [];
    let title = '';
    let periodLabel = '';
    if (period === 'day') {
      routinesFiltered = routines.filter(r => sameDay(r.date, today));
      title = `Relatório Diário — ${utils.formatDateBR(utils.todayISO())}`;
      periodLabel = 'dia';
    } else if (period === 'week') {
      const week = utils.getWeekDates();
      routinesFiltered = routines.filter(r => inSameWeek(r.date, week));
      title = `Relatório Semanal — ${utils.formatDateBR(week[0])} a ${utils.formatDateBR(week[5])}`;
      periodLabel = 'semana';
    } else if (period === 'month') {
      routinesFiltered = routines.filter(r => inSameMonth(r.date, today.getFullYear(), today.getMonth()));
      title = `Relatório Mensal — ${MONTH_NAMES[today.getMonth()]} ${today.getFullYear()}`;
      periodLabel = 'mês';
    } else if (period === 'year') {
      routinesFiltered = routines.filter(r => new Date(r.date).getFullYear() === today.getFullYear());
      title = `Relatório Anual — ${today.getFullYear()}`;
      periodLabel = 'ano';
    }
    if (!routinesFiltered.length) {
      const todayWeekday = new Date().getDay();
      const isWeekend = todayWeekday === 0 || todayWeekday === 6;
      const weekdayName = ['Domingo','Segunda','Terça','Quarta','Quinta','Sexta','Sábado'][todayWeekday];
      el('printPreviewBody').innerHTML = `
        <div class="text-center py-4">
          <div style="font-size:4rem">${isWeekend ? '🏖️' : '📭'}</div>
          <h4 class="mt-3">Nenhum registro encontrado</h4>
          <p class="text-muted">Não há rotina registrada para este ${periodLabel}.</p>
          ${isWeekend && period === 'day' ? `<div class="alert alert-info mt-3"><strong>Hoje é ${weekdayName}</strong> — dia sem aula no sistema.<br>Tente imprimir a <strong>semana</strong> para ver os registros de segunda a sexta.</div>` : `<p class="small text-muted">O professor da turma ainda não registrou a rotina de <strong>${esc(s.name)}</strong> para este período. Tente novamente mais tarde ou escolha outro período.</p>`}
          <button class="btn btn-outline-secondary mt-3" data-close="printPreviewModal">Voltar</button>
        </div>`;
      openModal('printPreviewModal');
      return;
    }
    const parents = s.parents || [];
    const parentsHtml = parents.map(p => `<span class="badge bg-light text-dark me-1">${esc(p.name)} (${esc(p.relationship || 'Resp.')})</span>`).join('') || '<em class="text-muted">—</em>';
    let contentHtml = '';
    if (period === 'day') {
      const r = routinesFiltered[0];
      const q = r.questions || {};
      const ic = v => v === 'sim' ? '<span class="text-success fw-bold">✅ Sim</span>' : '<span class="text-danger fw-bold">❌ Não</span>';
      contentHtml = `<div class="preview-day">
        <div class="info-row"><strong>Presença:</strong> ${r.attendance ? '<span class="text-success">✅ Presente</span>' : '<span class="text-danger">❌ Falta</span>'}</div>
        ${r.attendance ? `<div class="info-row"><strong>Prestou atenção?</strong> ${ic(q.attention)}</div>
          <div class="info-row"><strong>Fez os deveres?</strong> ${ic(q.homework)}</div>
          <div class="info-row"><strong>Se deu bem com colegas?</strong> ${ic(q.peers)}</div>
          <div class="info-row"><strong>Comeu toda a comida?</strong> ${ic(q.food)}</div>
          ${r.comment ? `<div class="comment-box"><strong>Comentário do professor:</strong><br>${esc(r.comment)}</div>` : '<div class="text-muted fst-italic mt-2">Sem comentários adicionais.</div>'}
        ` : '<div class="alert alert-warning mt-3">A criança não compareceu hoje.</div>'}
      </div>`;
    } else {
      const groupByMonth = period === 'year';
      const months = {};
      routinesFiltered.forEach(r => { const m = new Date(r.date).getMonth(); if (!months[m]) months[m] = []; months[m].push(r); });
      const tableRows = (rs) => rs.map(r => {
        const q = r.questions || {};
        const ic = v => v === 'sim' ? '✅' : (v === 'nao' ? '❌' : '—');
        return `<tr><td>${utils.formatDateBR(r.date)}</td><td>${r.attendance ? '✅' : '❌'}</td><td>${r.attendance ? ic(q.attention) : '—'}</td><td>${r.attendance ? ic(q.homework) : '—'}</td><td>${r.attendance ? ic(q.peers) : '—'}</td><td>${r.attendance ? ic(q.food) : '—'}</td><td>${esc(r.comment || '—')}</td></tr>`;
      }).join('');
      if (groupByMonth) {
        contentHtml = Object.entries(months).map(([m, rs]) => `<h4 class="mt-3 mb-2">${MONTH_NAMES[+m]} ${today.getFullYear()}</h4><table class="preview-table"><thead><tr><th>Data</th><th>Presença</th><th>Atenção</th><th>Deveres</th><th>Colegas</th><th>Alimentação</th><th>Comentário</th></tr></thead><tbody>${tableRows(rs)}</tbody></table>`).join('');
      } else {
        contentHtml = `<table class="preview-table"><thead><tr><th>Data</th><th>Presença</th><th>Atenção</th><th>Deveres</th><th>Colegas</th><th>Alimentação</th><th>Comentário</th></tr></thead><tbody>${tableRows(routinesFiltered)}</tbody></table>`;
      }
    }
    el('printPreviewBody').innerHTML = `
      <div class="preview-header"><h3 class="mb-1">${esc(s.name)}</h3><div class="text-muted small">Turma ${esc(s.class_ || '—')} • ${title}</div></div>
      <div class="preview-info">
        <div><strong>Nascimento:</strong> ${utils.formatDateBR(s.birth_date)}</div>
        <div><strong>Sexo:</strong> ${esc(s.sex === 'M' ? 'Masculino' : s.sex === 'F' ? 'Feminino' : '—')}</div>
        <div><strong>Alergias:</strong> ${esc(s.allergies || 'Nenhuma registrada')}</div>
        <div><strong>Responsáveis:</strong> ${parentsHtml}</div>
      </div>
      <h4 class="mt-3 mb-2">${esc(title)}</h4>
      ${contentHtml}
      <div class="preview-footer"><small class="text-muted">Gerado em ${utils.formatDateTimeBR(new Date().toISOString())} • CrecheNow</small></div>
      <div class="d-flex gap-2 mt-4">
        <button class="btn btn-outline-secondary flex-fill" data-close="printPreviewModal">← Voltar</button>
        <button class="btn btn-primary flex-fill" id="btn-do-print">🖨️ Imprimir / Salvar PDF</button>
      </div>`;
    el('btn-do-print').onclick = () => doPrint(studentId, period, s, routinesFiltered, title, parents);
    openModal('printPreviewModal');
  };

  const doPrint = (studentId, period, s, routinesFiltered, title, parents) => {
    const today = new Date();
    const parentsHtml = parents.map(p => `<div><strong>${esc(p.name)}</strong> (${esc(p.relationship || 'Responsável')})</div>`).join('');
    let contentHtml = '';
    if (period === 'day') {
      const r = routinesFiltered[0];
      const q = r.questions || {};
      const ic = v => v === 'sim' ? '✅ Sim' : '❌ Não';
      contentHtml = `<div class="day-report">
        <div class="info-row"><strong>Presença:</strong> ${r.attendance ? '✅ Presente' : '❌ Falta'}</div>
        ${r.attendance ? `<div class="info-row"><strong>Atenção:</strong> ${ic(q.attention)}</div>
          <div class="info-row"><strong>Deveres:</strong> ${ic(q.homework)}</div>
          <div class="info-row"><strong>Colegas:</strong> ${ic(q.peers)}</div>
          <div class="info-row"><strong>Alimentação:</strong> ${ic(q.food)}</div>
          ${r.comment ? `<div class="comment-box"><strong>Comentário:</strong> ${esc(r.comment)}</div>` : ''}
        ` : '<div class="info-row">A criança não compareceu hoje.</div>'}
      </div>`;
    } else {
      const groupByMonth = period === 'year';
      const months = {};
      routinesFiltered.forEach(r => { const m = new Date(r.date).getMonth(); if (!months[m]) months[m] = []; months[m].push(r); });
      const tableRows = (rs) => rs.map(r => {
        const q = r.questions || {};
        const ic = v => v === 'sim' ? '✅' : (v === 'nao' ? '❌' : '—');
        return `<tr><td>${utils.formatDateBR(r.date)}</td><td>${r.attendance ? '✅' : '❌'}</td><td>${r.attendance ? ic(q.attention) : '—'}</td><td>${r.attendance ? ic(q.homework) : '—'}</td><td>${r.attendance ? ic(q.peers) : '—'}</td><td>${r.attendance ? ic(q.food) : '—'}</td><td>${esc(r.comment || '—')}</td></tr>`;
      }).join('');
      if (groupByMonth) {
        contentHtml = Object.entries(months).map(([m, rs]) => `<div class="month-page"><h3>${MONTH_NAMES[+m]} ${today.getFullYear()}</h3><table><thead><tr><th>Data</th><th>Presença</th><th>Atenção</th><th>Deveres</th><th>Colegas</th><th>Alimentação</th><th>Comentário</th></tr></thead><tbody>${tableRows(rs)}</tbody></table></div>`).join('');
      } else {
        contentHtml = `<table><thead><tr><th>Data</th><th>Presença</th><th>Atenção</th><th>Deveres</th><th>Colegas</th><th>Alimentação</th><th>Comentário</th></tr></thead><tbody>${tableRows(routinesFiltered)}</tbody></table>`;
      }
    }
    const printHTML = `<!DOCTYPE html><html lang="pt-BR"><head><meta charset="UTF-8">
      <title>${esc(title)} — ${esc(s.name)}</title>
      <style>
        @page { size: A4; margin: 1.5cm; }
        body { font-family: 'Segoe UI', Arial, sans-serif; color: #222; line-height: 1.4; font-size: 11pt; }
        .header { text-align: center; border-bottom: 2px solid #2a66b4; padding-bottom: .8rem; margin-bottom: 1rem; }
        .header h1 { color: #2a66b4; margin: 0; font-size: 1.4rem; }
        .header p { margin: .2rem 0 0; color: #666; font-size: .85rem; }
        .student-info { background: #f8f9fa; padding: .8rem; border-radius: 6px; margin-bottom: 1rem; }
        .student-info strong { color: #2a66b4; }
        h2 { color: #2a66b4; font-size: 1.1rem; border-left: 4px solid #2a66b4; padding-left: .5rem; }
        h3 { color: #2a66b4; font-size: 1rem; margin-top: 1.5rem; border-bottom: 1px solid #ddd; padding-bottom: .3rem; }
        table { width: 100%; border-collapse: collapse; margin-top: .5rem; font-size: 10pt; }
        th, td { border: 1px solid #ddd; padding: .3rem .5rem; text-align: left; }
        th { background: #2a66b4; color: #fff; }
        tr:nth-child(even) { background: #f8f9fa; }
        .day-report .info-row { padding: .3rem 0; border-bottom: 1px dotted #ccc; }
        .comment-box { background: #fffbe6; border-left: 3px solid #e19504; padding: .5rem; margin-top: .5rem; font-style: italic; }
        .month-page { page-break-after: always; }
        .month-page:last-child { page-break-after: auto; }
        .footer { margin-top: 1.5rem; text-align: center; font-size: .75rem; color: #999; border-top: 1px solid #eee; padding-top: .5rem; }
      </style></head><body>
      <div class="header"><h1>CRECHENOW — ${esc(title)}</h1><p>Gerado em ${utils.formatDateTimeBR(new Date().toISOString())}</p></div>
      <div class="student-info">
        <strong>Aluno:</strong> ${esc(s.name)} | <strong>Turma:</strong> ${esc(s.class_ || '—')} | <strong>Nascimento:</strong> ${utils.formatDateBR(s.birth_date)}<br>
        <strong>Alergias:</strong> ${esc(s.allergies || 'Nenhuma')} | <strong>Responsáveis:</strong> ${parentsHtml || '—'}
      </div>
      <h2>${esc(title)}</h2>
      ${contentHtml}
      <div class="footer">CrecheNow — Agenda Eletrônica • Documento gerado automaticamente</div>
      </body></html>`;
    const w = window.open('', '_blank', 'width=900,height=1000');
    if (!w) return showToast('Permita pop-ups para imprimir.', 'warning');
    w.document.write(printHTML);
    w.document.close();
    w.focus();
    setTimeout(() => { try { w.print(); } catch {} }, 400);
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
          <div class="msg-body">${esc(n.body)}</div>${responseZoneHTML(n, s, false)}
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
    'respond-text': async (t) => {
      const input = t.closest('.response-zone')?.querySelector('[data-role="response-text"]') || el('notice-full-response-text');
      const v = input?.value.trim();
      if (!v) return showToast('Escreva sua resposta.', 'warning');
      try {
        await store.addNoticeResponse({ notice_id: +t.dataset.notice, kind: 'text', value: v });
        showToast('Resposta enviada!', 'success');
        if (el('noticeFullModal')?.classList.contains('active')) closeModal('noticeFullModal');
        await renderFeed(activeFilter());
      } catch (e) { showToast('Erro: ' + e.message, 'danger'); }
    },
    'respond-text-full': async (t) => {
      const v = el('notice-full-response-text').value.trim();
      if (!v) return showToast('Escreva sua resposta.', 'warning');
      try {
        await store.addNoticeResponse({ notice_id: +t.dataset.notice, kind: 'text', value: v });
        showToast('Resposta enviada!', 'success');
        closeModal('noticeFullModal');
        await renderFeed(activeFilter());
      } catch (e) { showToast('Erro: ' + e.message, 'danger'); }
    },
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
    'goto-month-editor': async (t) => { const m = el('schoolCalendarModal'); m.dataset.view = 'month'; const month = +t.dataset.month; m.dataset.ref = `${new Date().getFullYear()}-${utils.pad(month + 1)}-01`; await renderSchoolCalendarEditor(); },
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
    'preview-report': (t) => printReport(+t.dataset.id, t.dataset.period),
    'open-notice': () => { renderNoticeForm(); openModal('noticeFormModal'); },
    'open-notice-manager': async () => { await renderNoticeManager(); openModal('noticeManagerModal'); },
    'open-notice-edit': async (t) => { await renderNoticeEdit(+t.dataset.id); },
    'open-notice-full': async (t) => { await openNoticeFull(+t.dataset.id); },
    'update-notice': async () => {
      const id = +el('ne-id').value;
      const title = el('nf-title').value.trim(); const body = el('nf-body').value.trim();
      if (!title || !body) return showToast('Preencha título e mensagem.', 'warning');
      try {
        await fetch(`${CrecheNowConfig.API_BASE}/notifications/${id}`, {
          method: 'PUT', headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${(await getSession()).token}` },
          body: JSON.stringify({ title, body, type: el('nf-type').value, target_class: el('nf-target').value, response_type: el('nf-response').value, date: `${el('nf-date').value}T${el('nf-time').value}:00` })
        });
        showToast('Comunicado atualizado!', 'success');
        closeModal('noticeFormModal');
        await renderSent(); await renderFeed('all', 'staff-carousel-inner-notifs');
        if (el('noticeManagerBody')?.offsetParent) await renderNoticeManager();
      } catch (e) { showToast('Erro: ' + e.message, 'danger'); }
    },
    'delete-notice': (t) => {
      const id = +t.dataset.id;
      showConfirm('Apagar comunicado', 'Tem certeza que deseja apagar este comunicado? Esta ação não pode ser desfeita.', async () => {
        try {
          await fetch(`${CrecheNowConfig.API_BASE}/notifications/${id}`, { method: 'DELETE', headers: { 'Authorization': `Bearer ${(await getSession()).token}` } });
          showToast('Comunicado apagado!', 'success');
          closeModal('noticeFormModal');
          await renderSent(); await renderFeed('all', 'staff-carousel-inner-notifs');
          if (el('noticeManagerBody')?.offsetParent) await renderNoticeManager();
        } catch (e) { showToast('Erro: ' + e.message, 'danger'); }
      });
    },
    'open-notice-responses': async (t) => { await openNoticeResponses(+t.dataset.id); },
    'reply-to-response': async (t) => {
      const noticeId = +t.dataset.noticeId;
      const responseId = +t.dataset.responseId;
      const personName = t.dataset.personName;
      const reply = prompt(`Responder a ${personName}:`);
      if (!reply) return;
      try {
        await fetch(`${CrecheNowConfig.API_BASE}/notifications/${noticeId}/responses/${responseId}/reply`, {
          method: 'POST', headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${(await getSession()).token}` },
          body: JSON.stringify({ reply })
        });
        showToast('Resposta enviada!', 'success');
        await openNoticeResponses(noticeId);
        await renderFeed(activeFilter());
      } catch (e) { showToast('Erro: ' + e.message, 'danger'); }
    },
    'send-notice': async () => { const title = el('nf-title').value.trim(); const body = el('nf-body').value.trim(); if (!title || !body) return showToast('Preencha título e mensagem.', 'warning'); try { await store.addNotification({ title, body, type: el('nf-type').value, target_class: el('nf-target').value, response_type: el('nf-response').value, date: `${el('nf-date').value}T${el('nf-time').value}:00` }); showToast('Comunicado enviado.'); await renderSent(); await renderFeed('all', 'staff-carousel-inner-notifs'); closeModal('noticeFormModal'); } catch (e) { showToast('Erro: ' + e.message, 'danger'); } },
    'open-responses': (t) => openNoticeResponses(+t.dataset.id),
    'open-staff-management': () => { renderStaffManagement(); openModal('staffManagementModal'); },
    'open-login-management': async () => { await renderLoginManagement(); openModal('loginManagementModal'); },
    'open-permissions-management': async () => { await renderPermissionsManagement(); openModal('permissionsModal'); },
    'open-permissions-for': async (t) => { await renderPermissionsManagement(t.dataset.id); openModal('permissionsModal'); },
    'open-login-edit': async (t) => { await renderPermissionsManagement(+t.dataset.id); openModal('permissionsModal'); },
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
    'toggle-edit-student': () => {
      const inputs = document.querySelectorAll('#studentDetailBody input, #studentDetailBody select, #studentDetailBody textarea');
      inputs.forEach(i => i.disabled = !i.disabled);
      el('btn-edit-student').classList.toggle('d-none');
      el('btn-save-student').classList.toggle('d-none');
    },
    'save-student': async () => { const id = +el('sd-id').value; await store.updatePerson(id, { name: el('sd-name').value.trim(), birth_date: el('sd-birth').value, class_: el('sd-class').value, sex: el('sd-sex').value, allergies: el('sd-allergies').value.trim(), observations: el('sd-obs').value.trim() }); await renderStudentManagement(); await renderCalendarPreview(); showToast('Aluno atualizado.'); closeModal('studentDetailModal'); },
    'delete-student': () => { const id = +el('sd-id').value; showConfirm('Excluir aluno', 'Remover este aluno do sistema? Esta ação não pode ser desfeita.', async () => { await store.removePerson(id); await renderStudentManagement(); showToast('Aluno removido.'); closeModal('studentDetailModal'); }); },
    'open-person': (t) => renderPersonEdit(+t.dataset.id),
    'toggle-edit-person': () => {
      const inputs = document.querySelectorAll('#personEditBody input, #personEditBody select, #personEditBody textarea');
      inputs.forEach(i => i.disabled = !i.disabled);
      el('btn-edit-person').classList.toggle('d-none');
      el('btn-save-person').classList.toggle('d-none');
    },
    'update-person': async () => { const id = +el('pe-id').value; const patch = { name: el('pe-name').value.trim(), birth_date: el('pe-birth').value, phone: el('pe-phone').value.trim(), email: el('pe-email').value.trim(), job_title: el('pe-job').value.trim() }; if (el('pe-class')) patch.class_ = el('pe-class').value; await store.updatePerson(id, patch); showToast('Cadastro atualizado.'); closeModal('personEditModal'); await renderStudentManagement(); await renderTeachersList(); await renderParentsList(); await renderSecretaryList(); await renderLoginsList(); },
    'delete-person': () => { const id = +el('pe-id').value; showConfirm('Excluir cadastro', 'Excluir este cadastro? Esta ação não pode ser desfeita.', async () => { await store.removePerson(id); showToast('Cadastro excluído.'); closeModal('personEditModal'); await renderStudentManagement(); await renderTeachersList(); await renderParentsList(); await renderSecretaryList(); await renderLoginsList(); }); },
    'open-my-data': renderMyData,
    'change-password': async () => { const atual = el('cp-atual').value; const nova = el('cp-nova').value; if (!atual || nova.length < 6) return showToast('Informe a senha atual e a nova (mín. 6).', 'warning'); showConfirm('Alterar senha', 'Tem certeza que deseja alterar a sua senha?', async () => { try { await store.changePassword(atual, nova); showToast('Senha alterada com sucesso!'); el('cp-atual').value = ''; el('cp-nova').value = ''; } catch (e) { showToast(e.message, 'danger'); } }); },
    'export-my-data': async () => { const s = await getSession(); const p = await store.getPerson(s.personId); const blob = new Blob([JSON.stringify({ person: p }, null, 2)], { type: 'application/json' }); const url = URL.createObjectURL(blob); const a = document.createElement('a'); a.href = url; a.download = 'meus-dados.json'; a.click(); URL.revokeObjectURL(url); },
    'logout': () => CrecheNowAuth.logout(),
    'tutorial-skip': () => { closeModal('tutorialModal'); const s = currentSession || store.get('crechenow_session'); if (s) { const done = store.get('crechenow_tutorial_done') || {}; done[s.personId] = true; store.set('crechenow_tutorial_done', done); } },
    'repeat-tutorial': () => { window.__tutStep = 0; showTutorial(); },
    'tutorial-next': () => { const s = currentSession || store.get('crechenow_session'); const steps = TUTORIAL_BY_ROLE[s?.role] || TUTORIAL_BY_ROLE.parent; if (window.__tutStep < steps.length - 1) { window.__tutStep++; showTutorial(); } else { closeModal('tutorialModal'); const done = store.get('crechenow_tutorial_done') || {}; if (s) { done[s.personId] = true; store.set('crechenow_tutorial_done', done); } } },
    'tutorial-prev': () => { if (window.__tutStep > 0) { window.__tutStep--; showTutorial(); } },
    'goto-month': (t) => { const m = el('calendarModal'); m.dataset.view = 'month'; const month = +t.dataset.month; m.dataset.ref = `${new Date().getFullYear()}-${utils.pad(month + 1)}-01`; renderCalendarView(); },
    'unlink-parent': async (t) => { showConfirm('Desvincular responsável', 'Tem certeza que deseja desvincular este responsável da criança?', async () => { try { await store.unlinkParent(+t.dataset.studentId, +t.dataset.parentId); showToast('Responsável desvinculado!', 'success'); await openStudentDetail(+t.dataset.studentId); await renderStudentManagement(); await renderParentsList(); } catch (e) { showToast(e.message, 'danger'); } }); },
    'link-parent-to-student': async (t) => { const container = el('link-parent-container'); if (!container) return; container.innerHTML = `<div class="border rounded p-3 mb-3 bg-light"><div class="d-flex gap-2 mb-2"><input type="text" class="form-control form-control-sm" id="search-parent-input" placeholder="Digite o nome do responsável..."><button class="btn btn-sm btn-outline-primary" data-action="search-parent-to-link" data-student-id="${t.dataset.studentId}">🔎 Buscar</button></div><div id="search-parent-results"></div></div>`; },
    'search-parent-to-link': async (t) => { const q = el('search-parent-input')?.value || ''; const resultsDiv = el('search-parent-results'); if (!resultsDiv) return; try { const results = await store.searchParents(q); if (!results.length) { resultsDiv.innerHTML = '<p class="text-muted small">Nenhum responsável encontrado.</p>'; return; } resultsDiv.innerHTML = results.map(p => `<div class="editor-item justify-content-between mb-2"><span class="small"><strong>${esc(p.name)}</strong><br><span class="text-muted">${esc((p.students || []).map(s => s.name + ' (T' + esc(s.class_) + ')').join(', ') || 'sem filhos vinculados')}<br>${esc(p.phone || '')} ${esc(p.email || '')}</span></span><button class="btn btn-sm btn-success" data-action="confirm-link-parent" data-student-id="${t.dataset.studentId}" data-parent-id="${p.parent_id}">Vincular</button></div>`).join(''); } catch (e) { resultsDiv.innerHTML = `<p class="text-danger small">Erro: ${esc(e.message)}</p>`; } },
    'confirm-link-parent': async (t) => { const relationship = prompt('Qual o parentesco?', 'Responsável'); if (!relationship) return; try { await store.linkParent(+t.dataset.studentId, +t.dataset.parentId, relationship); showToast('Responsável vinculado!', 'success'); await openStudentDetail(+t.dataset.studentId); await renderStudentManagement(); await renderParentsList(); } catch (e) { showToast(e.message, 'danger'); } },
    'unlink-child': async (t) => { showConfirm('Desvincular criança', 'Tem certeza que deseja desvincular esta criança do responsável?', async () => { try { await store.unlinkChild(+t.dataset.parentId, +t.dataset.studentId); showToast('Criança desvinculada!', 'success'); await renderPersonEdit(+t.dataset.parentId); await renderStudentManagement(); await renderParentsList(); } catch (e) { showToast(e.message, 'danger'); } }); },
    'link-child-to-parent': async (t) => { const container = el('link-child-container'); if (!container) return; container.innerHTML = `<div class="border rounded p-3 mb-3 bg-light"><div class="d-flex gap-2 mb-2"><input type="text" class="form-control form-control-sm" id="search-child-input" placeholder="Digite o nome da criança..."><button class="btn btn-sm btn-outline-primary" data-action="search-child-to-link" data-parent-id="${t.dataset.parentId}">🔎 Buscar</button></div><div id="search-child-results"></div></div>`; },
    'search-child-to-link': async (t) => { const q = el('search-child-input')?.value || ''; const resultsDiv = el('search-child-results'); if (!resultsDiv) return; try { const results = await store.searchStudents(q); if (!results.length) { resultsDiv.innerHTML = '<p class="text-muted small">Nenhuma criança encontrada.</p>'; return; } resultsDiv.innerHTML = results.map(s => `<div class="editor-item justify-content-between mb-2"><span class="small"><strong>${esc(s.name)}</strong> — Turma ${esc(s.class_)}</span><button class="btn btn-sm btn-success" data-action="confirm-link-child" data-parent-id="${t.dataset.parentId}" data-student-id="${s.student_id}">Vincular</button></div>`).join(''); } catch (e) { resultsDiv.innerHTML = `<p class="text-danger small">Erro: ${esc(e.message)}</p>`; } },
    'confirm-link-child': async (t) => { const relationship = prompt('Qual o parentesco?', 'Responsável'); if (!relationship) return; try { await store.linkChild(+t.dataset.parentId, +t.dataset.studentId, relationship); showToast('Criança vinculada!', 'success'); await renderPersonEdit(+t.dataset.parentId); await renderStudentManagement(); await renderParentsList(); } catch (e) { showToast(e.message, 'danger'); } }
  };

  const handleClick = e => {
  const noticeCard = e.target.closest('.notify-card[data-action="open-notice-full"]');
  if (noticeCard && !e.target.closest('button')) {
    e.preventDefault();
    openNoticeFull(+noticeCard.dataset.id);
    return;
  }
    const close = e.target.closest('[data-close]'); if (close) return closeModal(close.dataset.close);
    const overlay = e.target.closest('.modal-overlay'); if (overlay && e.target === overlay && overlay.id !== 'confirmModal') return overlay.classList.remove('active');
    if (handleNav(e, 'cd', 'cardapioEditorModal', renderCardapioEditor)) return;
    if (handleNav(e, 'sc', 'schoolCalendarModal', renderSchoolCalendarEditor)) return;
    if (handleNav(e, 'cal', 'calendarModal', renderCalendarView)) return;
    const agNav = e.target.closest('[data-action="agenda-week-prev"], [data-action="agenda-week-next"]');
    if (agNav) { const m = el('agendaEditorModal'); const d = utils.parseISO(m.dataset.week); d.setDate(d.getDate() + (agNav.dataset.action.endsWith('next') ? 7 : -7)); m.dataset.week = utils.toISODate(d); renderAgendaEditor(); return; }
    const staffTab = e.target.closest('[data-staff-tab]');
    if (staffTab) { document.querySelectorAll('[data-staff-tab]').forEach(b => b.classList.remove('active')); staffTab.classList.add('active'); document.querySelectorAll('.staff-tab-panel').forEach(p => p.classList.add('d-none')); document.querySelector(`.staff-tab-panel[data-staff-panel="${staffTab.dataset.staffTab}"]`)?.classList.remove('d-none'); const panel = staffTab.dataset.staffTab; if (panel === 'students') renderStudentManagement(); if (panel === 'parents') renderParentsList(); if (panel === 'teachers') renderTeachersList(); if (panel === 'secretary') renderSecretaryList(); if (panel === 'logins') renderLoginsList(); return; }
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
      await renderStudentManagement(); await renderParentsList(); await renderTeachersList(); await renderSecretaryList(); await renderLoginsList(); applyPermissions();
    }
    startTutorialIfFirstRun();
  };

  return { init: () => { document.addEventListener('click', handleClick); }, initRole, startTutorialIfFirstRun, showToast, renderFeed, renderAgenda, renderCardapio, renderCalendarPreview, renderCalendarView };
})();
