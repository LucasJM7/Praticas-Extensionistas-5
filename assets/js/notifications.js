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

  const responseZoneHTML = (n, s) => {
    if (!n.response_type || s?.role !== 'parent') return '';
    return `<div class="response-zone mt-2"><small class="fw-bold">Responder:</small>
      <button class="btn btn-sm ms-2 btn-outline-success" data-action="respond" data-notice="${n.id}" data-value="sim">Sim</button>
      <button class="btn btn-sm ms-1 btn-outline-danger" data-action="respond" data-notice="${n.id}" data-value="nao">Não</button></div>`;
  };

  const renderFeed = async (filter = 'all', containerId = 'carousel-inner-notifs') => {
    const c = el(containerId);
    if (!c) return;
    const s = await getSession();
    const cls = await getMyClasses();
    let all = await store.getNotifications();
    if (cls) all = all.filter(n => !n.target_class || n.target_class === 'all' || cls.includes(n.target_class));
    const list = all.filter(n => filter === 'all' || n.type === filter);
    const isSecretary = s?.role === 'secretary';
    if (list.length === 0) {
      c.innerHTML = '<div class="carousel-item active"><div class="notify-card"><div class="text-center text-muted">Nenhum comunicado encontrado.</div></div></div>';
    } else {
      c.innerHTML = list.map((n, i) => `
        <div class="carousel-item ${i === 0 ? 'active' : ''}">
          <div class="notify-card ${!isSecretary && isUnread(n, s) ? 'unread' : ''}" data-type="${esc(n.type)}">
            <div class="d-flex justify-content-between align-items-start mb-1"><h5 class="fw-bold mb-0">${esc(n.title)}</h5>
            <span class="badge ${!isSecretary && isUnread(n, s) ? 'bg-warning text-dark' : 'bg-secondary'}">${!isSecretary && isUnread(n, s) ? 'Novo' : (isSecretary ? 'Enviado' : 'Lido')}</span></div>
            <p class="text-muted mb-1 notify-body">${esc(n.body)}</p>${!isSecretary ? responseZoneHTML(n, s) : ''}
            <div class="d-flex justify-content-between align-items-center mt-auto gap-2"><small class="text-muted">${utils.formatDateTimeBR(n.date)}</small></div>
          </div></div>`).join('');
    }
    refreshCarousel(containerId.replace('inner-', ''));
  };

  const refreshCarousel = (id = 'notifications-carousel') => {
    const n = el(id);
    if (!n || !window.bootstrap?.Carousel) return;
    bootstrap.Carousel.getInstance(n)?.dispose();
    new bootstrap.Carousel(n, { interval: 6000, ride: 'carousel' });
  };

  const renderCalendarPreview = async (id = 'cal-preview') => {
    const c = el(id);
    if (!c) return;
    const cls = await getMyClasses();
    const week = utils.getWeekDates();
    const allAgenda = await store.getAgenda();
    const agenda = allAgenda.filter(a => !cls || a.class === cls);
    const events = await store.getEvents();
    const chips = week.map(d => {
      const on = store.isSchoolDay(d);
      const ag = on ? agenda.find(a => a.date === d) : null;
      const ev = events.find(e => e.date === d);
      return `<div class="cal-chip ${on ? '' : 'off'}"><div class="chip-day">${WEEKDAYS[utils.getWeekdayIndex(d)]} ${+d.slice(8)}</div>
        <div class="chip-icon">${on ? (ag ? esc(ag.icon || '📌') : '·') : (ev ? '📣' : '🚫')}</div>${ev ? '<span class="chip-dot" title="Evento"></span>' : ''}</div>`;
    }).join('');
    c.innerHTML = `<div class="card-header hud-a py-2 d-flex justify-content-between align-items-center">
        <h5 class="mb-0 fs-6">Calendário</h5><small class="text-white-50">clique para expandir</small></div>
      <div class="card-body py-2"><div class="cal-chips">${chips}</div></div>`;
  };

  const renderAgenda = async () => {
    const c = el('agenda-list');
    if (!c) return;
    const cls = await getMyClasses();
    const week = utils.getWeekDates();
    const allAgenda = await store.getAgenda();
    const weekAgenda = allAgenda.filter(a => (!cls || a.class === cls) && week.includes(a.date));
    const byDate = {};
    weekAgenda.forEach(a => byDate[a.date] = a);
    const items = week.map(d => {
      const wd = WEEKDAYS_LONG[utils.getWeekdayIndex(d)];
      const dl = utils.formatDateBR(d);
      if (!store.isSchoolDay(d)) {
        return `<div class="agenda-card no-school"><div class="flex-grow-1"><strong class="d-block text-muted" style="font-size:.9rem">Sem aula</strong><small class="text-muted">${wd} ${dl}</small></div></div>`;
      }
      const it = byDate[d];
      if (!it || !it.title) {
        return `<div class="agenda-card empty"><div class="flex-grow-1"><strong class="d-block text-muted" style="font-size:.9rem">(sem atividade)</strong><small class="text-muted">${wd} ${dl}</small></div></div>`;
      }
      return `<div class="agenda-card"><div class="me-2 fs-4">${esc(it.icon || '')}</div><div class="flex-grow-1">
        <strong class="d-block text-primary" style="font-size:.9rem">${esc(it.title)}</strong><small class="text-muted">${wd} ${dl} • ${esc(it.time || '')}</small></div></div>`;
    }).join('');
    c.innerHTML = items;
  };

  const renderCardapio = async () => {
    const c = el('cardapio-list');
    if (!c) return;
    const allCardapio = await store.getCardapio();
    const byDate = {};
    allCardapio.forEach(x => { if (x.meal && x.meal.trim()) byDate[x.date] = x; });
    const items = utils.getWeekDates().map(d => {
      const wd = WEEKDAYS_LONG[utils.getWeekdayIndex(d)].slice(0, 3);
      const dl = utils.formatDateBR(d);
      const head = `<div class="me-2" style="min-width:80px;font-size:.85rem"><div class="fw-bold ${store.isSchoolDay(d) ? 'text-success' : 'text-muted'}">${wd}</div><small class="text-muted">${dl}</small></div>`;
      if (!store.isSchoolDay(d)) return `<div class="cardapio-item no-school">${head}<div class="small text-muted fst-italic">Sem aula</div></div>`;
      const it = byDate[d];
      return `<div class="cardapio-item">${head}<div class="small text-muted">${it ? esc(it.meal) : '<em>não definido</em>'}</div></div>`;
    }).join('');
    c.innerHTML = items;
  };

  const renderRoutineForParent = async (studentId) => {
    const today = el('routine-today');
    const hist = el('routine-history');
    if (!today) return;
    const routines = await store.getRoutinesByStudent(studentId);
    const iso = utils.todayISO();
    const r = routines.find(x => x.date.startsWith(iso));
    if (!r) {
      today.innerHTML = '<p class="text-muted text-center mt-4">Nenhum registro de rotina para hoje ainda.</p>';
      if (hist) hist.innerHTML = '';
      return;
    }
    if (!r.attendance) {
      today.innerHTML = '<div class="absent-message"><div><div style="font-size:2.5rem">😷</div><div class="mt-2">A criança não foi hoje</div></div></div>';
      if (hist) hist.innerHTML = '';
      return;
    }
    const q = r.questions || {};
    const ic = v => v === 'sim' ? '<span class="text-success fw-bold">Sim</span>' : '<span class="text-danger fw-bold">Não</span>';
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
    if (sel) sel.innerHTML = '<option value="">Escolha um aluno...</option>' + students.map(x => `<option value="${x.person_id}">${esc(x.name)}</option>`).join('');
    const list = el('teacher-students-list');
    if (list) {
      const today = utils.todayISO();
      const allRoutines = await store.getRoutines();
      const rows = [];
      for (const x of students) {
        const r = allRoutines.find(y => y.student_id === x.id && y.date.startsWith(today));
        const st = !r ? '<span class="text-muted small">—</span>' : r.attendance ? '<span class="text-success">Presente</span>' : '<span class="text-danger">Falta</span>';
        rows.push(`<tr data-action="open-student-view" data-id="${x.person_id}" style="cursor:pointer"><td class="small">${esc(x.name)}</td><td>${st}</td></tr>`);
      }
      list.innerHTML = rows.join('');
    }
  };

  const updateInboxBadge = async () => {
    const b = el('inboxBadge');
    if (!b) return;
    const s = await getSession();
    if (!s) return;
    const msgs = await store.getMessages();
    let unread = msgs.filter(m => m.to_person_id === s.personId && !m.read).length;
    if (s.role !== 'secretary') {
      const cls = await getMyClasses();
      const notifs = await store.getNotifications();
      unread += notifs.filter(n => !store.isRead(n, s.personId) && (!cls || !n.target_class || n.target_class === 'all' || cls.includes(n.target_class))).length;
    }
    b.textContent = unread;
    b.style.display = unread ? 'inline-block' : 'none';
  };

  const renderMessageForm = async () => {
    const s = await getSession();
    const c = el('messageFormBody');
    if (!c) return;
    let recipients = [];
    if (s.role === 'parent') {
      const cls = await getMyClasses();
      const teachers = await store.getTeachers();
      recipients = teachers.filter(t => cls.includes(t.class_)).map(t => ({ id: t.person_id, label: `Prof. ${t.name} (Turma ${t.class_})` }));
      const people = await store.getPeople();
      people.filter(p => p.type === 'secretary').forEach(p => recipients.push({ id: p.id, label: `Secretaria — ${p.name}` }));
    } else if (s.role === 'teacher') {
      const students = await store.getStudents();
      for (const st of students.filter(x => x.class_ === s.class)) {
        if (st.parents) {
          for (const p of st.parents) {
            recipients.push({ id: p.id, label: `${p.name} (resp. de ${st.name})`, childId: st.id });
          }
        }
      }
    } else {
      const teachers = await store.getTeachers();
      teachers.forEach(t => recipients.push({ id: t.person_id, label: `Prof. ${t.name} (Turma ${t.class_})` }));
      const parents = await store.getParents();
      parents.forEach(p => recipients.push({ id: p.person_id, label: `${p.name} (responsável)` }));
    }
    c.innerHTML = `<div class="mb-3"><label class="form-label small fw-bold">Destinatário</label><select class="form-select" id="mf-recipient"><option value="">Escolha...</option>${recipients.map(r => `<option value="${r.id}" data-child="${r.childId || ''}">${esc(r.label)}</option>`).join('')}</select></div>
      <div class="mb-3"><label class="form-label small fw-bold">Mensagem</label><textarea class="form-control" id="mf-message" rows="5"></textarea></div>
      <button type="button" class="btn btn-success w-100" data-action="send-message">Enviar Recado</button>`;
  };

  const renderInbox = async (tab = 'received') => {
    const c = el('inbox-content');
    if (!c) return;
    const s = await getSession();
    const msgs = await store.getMessages();
    if (tab === 'received') {
      let html = '';
      if (s.role === 'parent' || s.role === 'teacher') {
        const notifs = await store.getNotifications();
        const cls = await getMyClasses();
        const filtered = notifs.filter(n => !cls || !n.target_class || n.target_class === 'all' || cls.includes(n.target_class));
        html += filtered.map(n => `
          <div class="message-item ${isUnread(n, s) ? 'unread' : ''}"><div class="msg-header"><strong>[Comunicado] ${esc(n.title)}</strong><small>${utils.formatDateTimeBR(n.date)}</small></div>
          <div class="msg-body">${esc(n.body)}</div>${responseZoneHTML(n, s)}
          ${isUnread(n, s) ? `<button class="btn btn-sm btn-success mt-2" data-action="mark-read" data-item-id="${n.id}">Marcar como lido</button>` : '<span class="badge bg-success mt-2">Lido</span>'}</div>`).join('');
      }
      const map = new Map();
      msgs.filter(m => m.to_person_id === s.personId).forEach(m => {
        const t = m.thread_id || ('solo_' + m.id);
        if (!map.has(t)) map.set(t, []);
        map.get(t).push(m);
      });
      const sorted = [...map.entries()].sort((a, b) => new Date(b[1][b[1].length - 1].date) - new Date(a[1][a[1].length - 1].date));
      html += sorted.map(([tid, list]) => {
        const last = list[list.length - 1];
        const unread = list.filter(m => !m.read).length;
        return `<div class="message-item ${unread ? 'unread' : ''}"><div class="msg-header"><strong>Conversa com ${esc(last.from_name)}</strong><small>${utils.formatDateTimeBR(last.date)}</small></div>
        <div class="msg-body">${esc(last.message)}</div><div class="mt-2 d-flex gap-2 align-items-center"><button class="btn btn-sm btn-success" data-action="open-thread" data-thread="${tid}">Abrir e responder</button>${unread ? `<span class="badge bg-danger">${unread} nova(s)</span>` : ''}</div></div>`;
      }).join('');
      c.innerHTML = html || '<p class="text-center text-muted py-3">Nada recebido.</p>';
    } else {
      const sent = msgs.filter(m => m.from_person_id === s.personId).sort((a, b) => new Date(b.date) - new Date(a.date));
      c.innerHTML = sent.length ? sent.map(m => `<div class="message-item sent"><div class="msg-header"><strong>Para: ${esc(m.to_name)}</strong><small>${utils.formatDateTimeBR(m.date)}</small></div><div class="msg-body">${esc(m.message)}</div><button class="btn btn-sm btn-outline-success mt-2" data-action="open-thread" data-thread="${m.thread_id || ('solo_' + m.id)}">Abrir conversa</button></div>`).join('') : '<p class="text-center text-muted py-3">Nada enviado.</p>';
    }
  };

  const openThread = async (tid) => {
    const s = await getSession();
    const allMsgs = await store.getMessages();
    const list = allMsgs.filter(m => (m.thread_id || ('solo_' + m.id)) === tid).sort((a, b) => new Date(a.date) - new Date(b.date));
    if (!list.length) return;
    list.filter(m => m.to_person_id === s.personId && !m.read).forEach(m => store.markMessageAsRead(m.id));
    const otherId = list.find(m => m.from_person_id !== s.personId)?.from_person_id || list[0].to_person_id;
    const other = await store.getPerson(otherId);
    el('threadModalBody').innerHTML = `<h6 class="small fw-bold mb-2">Conversa com ${esc(other?.name || '?')}</h6><div class="thread-list mb-3">` +
      list.map(m => `<div class="thread-bubble ${m.from_person_id === s.personId ? 'mine' : ''}"><small class="text-muted">${esc(m.from_name)} • ${utils.formatDateTimeBR(m.date)}</small><div>${esc(m.message)}</div></div>`).join('') +
      `</div><textarea class="form-control mb-2" id="thread-reply" rows="3" placeholder="Escreva sua resposta..."></textarea>
      <button class="btn btn-success w-100" data-action="send-reply" data-thread="${tid}" data-to="${otherId}">Enviar resposta</button>`;
    openModal('threadModal');
    await updateInboxBadge();
  };

  const renderMyData = async () => {
    const s = await getSession();
    if (!s) return;
    const p = await store.getPerson(s.personId);
    el('myDataBody').innerHTML = `<dl class="row small"><dt class="col-4">Nome</dt><dd class="col-8">${esc(p?.name || s.name)}</dd>
      <dt class="col-4">E-mail</dt><dd class="col-8">${esc(s.email)}</dd><dt class="col-4">Função</dt><dd class="col-8">${esc(s.role)}</dd>
      <dt class="col-4">Nascimento</dt><dd class="col-8">${utils.formatDateBR(p?.birth_date)}</dd><dt class="col-4">Telefone</dt><dd class="col-8">${esc(p?.phone || '—')}</dd></dl>
      <button class="btn btn-outline-secondary btn-sm w-100" data-action="export-my-data">Exportar JSON</button>`;
    openModal('myDataModal');
  };

  const renderSent = async () => {
    const t = el('sent-notifications');
    if (!t) return;
    const n = await store.getNotifications();
    t.innerHTML = n.length ? n.map(s => `<tr data-action="open-responses" data-id="${s.id}" style="cursor:pointer"><td class="small">${esc(s.title)}</td><td><span class="badge bg-light text-dark border">${esc(s.type)}</span></td><td class="small text-muted">${utils.formatDateTimeBR(s.date)}</td><td><span class="badge bg-secondary">0 resposta(s)</span></td></tr>`).join('') : '<tr><td colspan="4" class="text-center text-muted py-3 small">Nenhum envio.</td></tr>';
  };

  const openResponsesModal = async (id) => {
    const allNotifs = await store.getNotifications();
    const n = allNotifs.find(x => x.id === +id);
    if (!n) return;
    const rs = await store.getResponsesForNotice(n.id);
    el('noticeResponsesBody').innerHTML = `<p class="small"><strong>${esc(n.title)}</strong> — resposta esperada: ${esc(n.response_type || '—')}</p>` +
      (rs.length ? rs.map(r => { const v = r.kind === 'yesno' ? (r.value === 'sim' ? 'Sim' : 'Não') : r.value;
        return `<div class="message-item mb-2"><div class="msg-header"><strong>${esc(r.person_id)}</strong><small>${utils.formatDateTimeBR(r.date)}</small></div><div class="msg-body">${esc(v)}</div></div>`; }).join('') : '<p class="text-muted small">Nenhuma resposta recebida ainda.</p>');
    openModal('noticeResponsesModal');
  };

  const renderStudentManagement = async () => {
    const t = el('students-list');
    if (!t) return;
    const st = await store.getStudents();
    t.innerHTML = st.length ? st.map(s => `<tr data-action="open-student" data-id="${s.person_id}" style="cursor:pointer"><td class="small">${esc(s.name)}</td><td><span class="badge bg-info text-dark">Turma ${esc(s.class_)}</span></td></tr>`).join('') : '<tr><td colspan="2" class="text-center text-muted py-3">Nenhum aluno cadastrado.</td></tr>';
  };

  const renderTeachersList = async () => {
    const t = el('teachers-list');
    if (!t) return;
    const l = await store.getTeachers();
    t.innerHTML = l.length ? l.map(x => `<tr data-action="open-person" data-id="${x.person_id}" style="cursor:pointer"><td class="small">${esc(x.name)}</td><td><span class="badge bg-warning text-dark">Turma ${esc(x.class_)}</span></td></tr>`).join('') : '<tr><td colspan="2" class="text-center text-muted py-3 small">Nenhum professor.</td></tr>';
  };

  const renderParentsList = async () => {
    const t = el('parents-list');
    if (!t) return;
    const l = await store.getParents();
    t.innerHTML = l.length ? l.map(p => `<tr data-action="open-person" data-id="${p.person_id}" style="cursor:pointer"><td class="small">${esc(p.name)}</td><td class="small">${esc((p.students || []).map(s => s.name).filter(Boolean).join(', ') || '—')}</td></tr>`).join('') : '<tr><td colspan="2" class="text-center text-muted py-3 small">Nenhum responsável.</td></tr>';
  };

  const renderPermissionsList = async () => {
    const t = el('permissions-list');
    if (!t) return;
    const cal = await store.getSchoolCalendar();
    t.innerHTML = `
      <tr><td class="small fw-bold" colspan="3">📅 Permissões do Calendário</td></tr>
      <tr><td class="small">Calendário - Pais podem ver até</td><td><span class="badge bg-info">${MODE_LABEL[cal.access_parent || 'year']}</span></td>
        <td><button class="btn btn-sm btn-outline-primary" data-action="edit-access" data-role="parent">Alterar</button></td></tr>
      <tr><td class="small">Calendário - Professores podem ver até</td><td><span class="badge bg-info">${MODE_LABEL[cal.access_teacher || 'year']}</span></td>
        <td><button class="btn btn-sm btn-outline-primary" data-action="edit-access" data-role="teacher">Alterar</button></td></tr>
      <tr><td colspan="3"><hr class="my-2"><h6 class="small fw-bold mb-2">🔑 Gerenciamento</h6></td></tr>
      <tr><td colspan="3"><small class="text-muted">Cadastros feitos via painel administrativo.</small></td></tr>`;
  };

  const renderPersonCreateForm = type => {
    const c = el('personCreateBody');
    if (!c) return;
    let html = `<input type="hidden" id="pc-type" value="${type}"><div class="mb-3"><label class="form-label small fw-bold">Nome Completo</label><input type="text" class="form-control" id="pc-name"></div>
      <div class="row"><div class="col-md-6 mb-3"><label class="form-label small fw-bold">Nascimento</label><input type="date" class="form-control" id="pc-birth"></div>
      <div class="col-md-6 mb-3"><label class="form-label small fw-bold">Telefone</label><input type="text" class="form-control" id="pc-phone"></div></div>
      <div class="mb-3"><label class="form-label small fw-bold">E-mail</label><input type="email" class="form-control" id="pc-email"></div>`;
    if (type === 'student') html += `<div class="row"><div class="col-md-6 mb-3"><label class="form-label small fw-bold">Turma</label><select class="form-select" id="pc-class"><option value="A">A</option><option value="B">B</option></select></div>
      <div class="col-md-6 mb-3"><label class="form-label small fw-bold">Alergias</label><input type="text" class="form-control" id="pc-allergies"></div></div>`;
    else if (type === 'teacher') html += `<div class="mb-3"><label class="form-label small fw-bold">Turma que leciona</label><select class="form-select" id="pc-class"><option value="A">A</option><option value="B">B</option></select></div>`;
    else if (type === 'secretary') html += `<div class="form-check mb-3"><input class="form-check-input" type="checkbox" id="pc-junior"><label class="form-check-label small" for="pc-junior">Secretaria Júnior</label></div>`;
    c.innerHTML = html + `<button type="button" class="btn btn-success w-100" data-action="create-person">Cadastrar</button>`;
  };

  const renderPersonEdit = async (id) => {
    const p = await store.getPerson(id);
    if (!p) return;
    let html = `<input type="hidden" id="pe-id" value="${p.id}"><div class="mb-3"><label class="form-label small fw-bold">Nome</label><input type="text" class="form-control" id="pe-name" value="${esc(p.name)}"></div>
      <div class="row"><div class="col-md-6 mb-3"><label class="form-label small fw-bold">Nascimento</label><input type="date" class="form-control" id="pe-birth" value="${p.birth_date || ''}"></div>
      <div class="col-md-6 mb-3"><label class="form-label small fw-bold">Telefone</label><input type="text" class="form-control" id="pe-phone" value="${esc(p.phone || '')}"></div></div>
      <div class="mb-3"><label class="form-label small fw-bold">E-mail</label><input type="email" class="form-control" id="pe-email" value="${esc(p.email || '')}"></div>`;
    if (p.type === 'teacher') html += `<div class="mb-3"><label class="form-label small fw-bold">Turma que leciona</label><select class="form-select" id="pe-class"><option value="A" ${p.class_ === 'A' ? 'selected' : ''}>A</option><option value="B" ${p.class_ === 'B' ? 'selected' : ''}>B</option></select></div>`;
    html += `<button type="button" class="btn btn-success w-100 mb-2" data-action="update-person">Salvar alterações</button><button type="button" class="btn btn-outline-danger w-100" data-action="delete-person">Excluir cadastro</button>`;
    el('personEditBody').innerHTML = html;
    openModal('personEditModal');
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

  const navBar = (prefix, view, ref, allowed) => `
    <div class="d-flex justify-content-between align-items-center mb-2">
      <button type="button" class="btn btn-sm btn-outline-secondary" data-action="${prefix}-prev">‹</button>
      ${allowed.length ? `<div class="btn-group btn-group-sm">${allowed.map(m => `<button type="button" class="btn ${view === m ? 'btn-success' : 'btn-outline-success'}" data-action="${prefix}-view" data-view="${m}">${MODE_LABEL[m]}</button>`).join('')}</div>` : '<span></span>'}
      <button type="button" class="btn btn-sm btn-outline-secondary" data-action="${prefix}-next">›</button>
    </div>`;

  const handleNav = (e, prefix, modalId, rerender) => {
    const btn = e.target.closest(`[data-action^="${prefix}-"]`);
    if (!btn) return false;
    const modal = el(modalId);
    if (!modal || !modal.classList.contains('active')) return false;
    const view = modal.dataset.view || 'week';
    const ref = utils.parseISO(modal.dataset.ref || utils.todayISO());
    const act = btn.dataset.action;
    if (act === `${prefix}-view`) {
      modal.dataset.view = btn.dataset.view;
      modal.dataset.ref = utils.toISODate(ref);
    } else {
      const dir = act.endsWith('next') ? 1 : -1;
      if (view === 'week') ref.setDate(ref.getDate() + 7 * dir);
      else if (view === 'month') ref.setMonth(ref.getMonth() + dir);
      else ref.setFullYear(ref.getFullYear() + dir);
      modal.dataset.ref = utils.toISODate(ref);
    }
    rerender();
    return true;
  };

  const renderCalendarView = async () => {
    const modal = el('calendarModal');
    const body = el('calendarViewBody');
    if (!body) return;
    const mode = modal.dataset.view || 'week';
    const ref = utils.parseISO(modal.dataset.ref || utils.todayISO());
    const cls = await getMyClasses();
    const allAgenda = await store.getAgenda();
    const agenda = allAgenda.filter(a => !cls || a.class === cls);
    const events = await store.getEvents();
    const allCardapio = await store.getCardapio();
    const dates = mode === 'year'
      ? Array.from({ length: 12 }, (_, m) => utils.getMonthDates(ref.getFullYear(), m)).flat()
      : (mode === 'month' ? utils.getMonthDates(ref.getFullYear(), ref.getMonth()) : utils.getWeekDates(utils.mondayOf(ref)));
    const cells = [];
    for (const d of dates) {
      const dt = utils.parseISO(d);
      const on = store.isSchoolDay(d);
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
      html += '</div>';
      cells.push(html);
    }
    body.innerHTML = cells.join('');
    const header = el('calendarViewHeader');
    const allowed = MODES;
    header.innerHTML = `<button class="btn btn-sm btn-outline-secondary" data-action="cal-prev">‹</button>
      <div class="btn-group btn-group-sm">${allowed.map(m => `<button class="btn btn-outline-primary cal-mode-btn ${mode === m ? 'active' : ''}" data-action="cal-view" data-view="${m}">${MODE_LABEL[m]}</button>`).join('')}</div>
      <button class="btn btn-sm btn-outline-secondary" data-action="cal-next">›</button>`;
  };

  const renderAgendaEditor = async () => {
    const box = el('agendaEditorContainer');
    const modal = el('agendaEditorModal');
    if (!box) return;
    const weekStart = modal.dataset.week || utils.toISODate(utils.getWeekStart());
    const week = utils.getWeekDates(weekStart);
    const s = await getSession();
    const allAgenda = await store.getAgenda();
    const byDate = {};
    allAgenda.filter(a => a.class === s.class && week.includes(a.date)).forEach(a => byDate[a.date] = a);
    let html = `<div class="d-flex justify-content-between align-items-center mb-2">
      <button type="button" class="btn btn-sm btn-outline-secondary" data-action="agenda-week-prev">‹</button>
      <strong class="small">Semana de ${utils.formatDateBR(week[0])} a ${utils.formatDateBR(week[5])}</strong>
      <button type="button" class="btn btn-sm btn-outline-secondary" data-action="agenda-week-next">›</button></div>`;
    week.forEach((d, i) => {
      const wd = WEEKDAYS[utils.getWeekdayIndex(d)];
      if (!store.isSchoolDay(d)) {
        html += `<div class="editor-item disabled-row"><input type="date" class="form-control form-control-sm" value="${d}" disabled style="width:140px"><span class="small text-muted">Sem aula (${wd})</span></div>`;
      } else {
        const it = byDate[d] || { icon: '📌', title: '', time: '08:00' };
        html += `<div class="editor-item" data-date="${d}"><input type="date" class="form-control form-control-sm" value="${d}" disabled style="width:140px">
          <span class="fs-4 agenda-icon-btn" data-index="${i}" data-date="${d}" title="Trocar emoji">${esc(it.icon || '📌')}</span>
          <input type="time" class="form-control form-control-sm" style="width:110px" value="${it.time || '08:00'}" data-field="time">
          <input type="text" class="form-control form-control-sm flex-grow-1" value="${esc(it.title || '')}" placeholder="Atividade" data-field="title">
          <button type="button" class="btn btn-danger btn-sm btn-remove" data-action="remove-agenda" data-date="${d}">×</button></div>`;
      }
    });
    box.innerHTML = html;
  };

  const renderCardapioEditor = async () => {
    const box = el('cardapioEditorContainer');
    const modal = el('cardapioEditorModal');
    if (!box) return;
    const view = modal.dataset.view || 'week';
    const ref = utils.parseISO(modal.dataset.ref || utils.toISODate(utils.getWeekStart()));
    const allCardapio = await store.getCardapio();
    const byDate = {};
    allCardapio.forEach(c => byDate[c.date] = c);
    let html = navBar('cd', view, ref, MODES);
    if (view === 'week') {
      const week = utils.getWeekDates(utils.mondayOf(ref));
      html += `<strong class="d-block small mb-2">Semana de ${utils.formatDateBR(week[0])} a ${utils.formatDateBR(week[5])}</strong>`;
      week.forEach(d => {
        const wd = WEEKDAYS[utils.getWeekdayIndex(d)];
        if (!store.isSchoolDay(d)) {
          html += `<div class="editor-item disabled-row"><input type="date" class="form-control form-control-sm" value="${d}" disabled style="width:140px"><span class="small text-muted">Sem aula (${wd})</span></div>`;
        } else {
          html += `<div class="editor-item" data-date="${d}"><input type="date" class="form-control form-control-sm" value="${d}" disabled style="width:140px">
            <input type="text" class="form-control form-control-sm flex-grow-1" value="${esc(byDate[d]?.meal || '')}" placeholder="Refeição do dia" data-field="meal" data-date="${d}">
            <button type="button" class="btn btn-danger btn-sm btn-remove" data-action="remove-cardapio" data-date="${d}">×</button></div>`;
        }
      });
    }
    box.innerHTML = html;
  };

  const renderSchoolCalendarEditor = async () => {
    const body = el('schoolCalendarBody');
    const modal = el('schoolCalendarModal');
    if (!body) return;
    const view = modal.dataset.view || 'week';
    const ref = utils.parseISO(modal.dataset.ref || utils.todayISO());
    const cal = await store.getSchoolCalendar();
    const events = await store.getEvents();
    const schoolDays = JSON.parse(cal.school_days || '[1,2,3,4,5]');
    let html = `<div class="mb-2"><small class="fw-bold">Dias padrão da semana:</small><div class="d-flex flex-wrap gap-2 mt-1">` +
      WEEKDAYS_LONG.map((label, idx) => `<div class="form-check form-check-inline"><input class="form-check-input school-day-check" type="checkbox" value="${idx}" id="sc-day-${idx}" ${schoolDays.includes(idx) ? 'checked' : ''}><label class="form-check-label small" for="sc-day-${idx}">${WEEKDAYS[idx]}</label></div>`).join('') +
      `</div></div>` + navBar('sc', view, ref, MODES);
    if (view === 'week') {
      const week = utils.getWeekDates(utils.mondayOf(ref));
      week.forEach(d => {
        const on = store.isSchoolDay(d);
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
    const s = await store.getPerson(id);
    if (!s) return;
    el('studentViewBody').innerHTML = `<dl class="row small mb-2"><dt class="col-5">Nome</dt><dd class="col-7">${esc(s.name)}</dd>
      <dt class="col-5">Nascimento</dt><dd class="col-7">${utils.formatDateBR(s.birth_date)}</dd><dt class="col-5">Turma</dt><dd class="col-7">${esc(s.class_)}</dd>
      <dt class="col-5">Alergias</dt><dd class="col-7">${esc(s.allergies || 'Nenhuma registrada')}</dd></dl>
      <button class="btn btn-sm btn-outline-primary mt-2" data-action="print-day" data-id="${s.id}">🖨️ Imprimir dia</button>`;
    openModal('studentViewModal');
  };

  const openStudentDetail = async (id) => {
    const s = await store.getPerson(id);
    if (!s) return;
    el('studentDetailBody').innerHTML = `<input type="hidden" id="sd-id" value="${s.id}">
      <div class="mb-3"><label class="form-label small fw-bold">Nome Completo</label><input type="text" class="form-control" id="sd-name" value="${esc(s.name)}"></div>
      <div class="row"><div class="col-md-6 mb-3"><label class="form-label small fw-bold">Nascimento</label><input type="date" class="form-control" id="sd-birth" value="${s.birth_date || ''}"></div>
      <div class="col-md-6 mb-3"><label class="form-label small fw-bold">Turma</label><select class="form-select" id="sd-class"><option value="A" ${s.class_ === 'A' ? 'selected' : ''}>A</option><option value="B" ${s.class_ === 'B' ? 'selected' : ''}>B</option></select></div></div>
      <div class="mb-3"><label class="form-label small fw-bold">Alergias / Observações de Saúde</label><textarea class="form-control" id="sd-allergies" rows="2">${esc(s.allergies || '')}</textarea></div>
      <div class="d-flex gap-2"><button class="btn btn-success flex-fill" data-action="save-student">Salvar</button><button class="btn btn-outline-danger" data-action="delete-student">Excluir</button></div>`;
    openModal('studentDetailModal');
  };

  const renderUserManagement = async () => {
    const container = el('user-management-container');
    if (!container) return;

    container.innerHTML = `
      <!-- ABA: CADASTRAR PESSOA -->
      <div class="card shadow-sm mb-4">
        <div class="card-header bg-primary text-white">
          <h5 class="mb-0">👤 Cadastrar Pessoa</h5>
        </div>
        <div class="card-body">
          <p class="text-muted small">Registre uma pessoa no sistema. O login será criado separadamente (exceto para alunos, que não acessam o sistema).</p>
          
          <div class="row mb-3">
            <div class="col-md-4">
              <label class="form-label fw-bold">Tipo *</label>
              <select class="form-select" id="person-type">
                <option value="">Selecione...</option>
                <option value="student">Aluno (não terá login)</option>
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
                <input type="text" class="form-control" id="person-name" required>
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
                  <label class="form-check-label" for="person-junior">
                    Secretaria Júnior (sem permissão para criar pessoas/logins)
                  </label>
                </div>
              </div>
            </div>

            <button type="button" class="btn btn-success" id="submit-person-btn">
              💾 Cadastrar Pessoa
            </button>
          </div>
        </div>
      </div>

      <!-- ABA: CRIAR LOGIN -->
      <div class="card shadow-sm mb-4">
        <div class="card-header bg-warning text-dark">
          <h5 class="mb-0">🔑 Criar Login</h5>
        </div>
        <div class="card-body">
          <p class="text-muted small">Vincule uma conta de acesso a uma pessoa já cadastrada. Alunos não podem ter login.</p>
          
          <div class="row mb-3">
            <div class="col-md-6">
              <label class="form-label fw-bold">Pessoa *</label>
              <select class="form-select" id="login-person">
                <option value="">Carregando...</option>
              </select>
            </div>
          </div>

          <div class="row mb-3">
            <div class="col-md-6">
              <label class="form-label fw-bold">Email de Login *</label>
              <input type="email" class="form-control" id="login-email" required>
            </div>
            <div class="col-md-6">
              <label class="form-label fw-bold">Senha *</label>
              <input type="password" class="form-control" id="login-password" minlength="6" required>
              <small class="text-muted">Mínimo 6 caracteres</small>
            </div>
          </div>

          <button type="button" class="btn btn-warning" id="submit-login-btn">
            🔐 Criar Login
          </button>
        </div>
      </div>

      <!-- LISTA: PESSOAS CADASTRADAS -->
      <div class="card shadow-sm mb-4">
        <div class="card-header bg-info text-white">
          <h5 class="mb-0">📋 Pessoas Cadastradas</h5>
        </div>
        <div class="card-body">
          <div id="people-list">Carregando...</div>
        </div>
      </div>

      <!-- LISTA: LOGINS EXISTENTES -->
      <div class="card shadow-sm">
        <div class="card-header bg-secondary text-white">
          <h5 class="mb-0">🔑 Logins do Sistema</h5>
        </div>
        <div class="card-body">
          <div id="logins-list">Carregando...</div>
        </div>
      </div>
    `;

    // Event listeners
    el('person-type').addEventListener('change', () => {
      const type = el('person-type').value;
      const formFields = el('person-form-fields');
      const classContainer = el('person-class-container');
      const allergiesContainer = el('person-allergies-container');
      const juniorContainer = el('person-junior-container');

      if (!type) {
        formFields.style.display = 'none';
        return;
      }

      formFields.style.display = 'block';
      classContainer.style.display = (type === 'student' || type === 'teacher') ? 'block' : 'none';
      allergiesContainer.style.display = type === 'student' ? 'block' : 'none';
      juniorContainer.style.display = type === 'secretary' ? 'block' : 'none';
    });

    el('submit-person-btn').addEventListener('click', submitPersonForm);
    el('submit-login-btn').addEventListener('click', submitLoginForm);

    await loadPeopleList();
    await loadLoginsList();
    await loadPeopleWithoutLogin();
  };

  const submitPersonForm = async () => {
    const type = el('person-type').value;
    const name = el('person-name').value.trim();
    const phone = el('person-phone').value.trim();
    const birthDate = el('person-birth').value;
    const class_ = el('person-class').value;
    const allergies = el('person-allergies').value.trim();
    const isJunior = el('person-junior').checked;

    if (!type) {
      showToast('Selecione o tipo de pessoa.', 'warning');
      return;
    }

    if (!name) {
      showToast('Nome é obrigatório.', 'warning');
      return;
    }

    if ((type === 'student' || type === 'teacher') && !class_) {
      showToast('Turma é obrigatória.', 'warning');
      return;
    }

    const data = {
      name,
      phone: phone || null,
      birth_date: birthDate || null,
      role: type,
      class_: (type === 'student' || type === 'teacher') ? class_ : null,
      allergies: type === 'student' ? (allergies || null) : null,
      is_junior: type === 'secretary' ? isJunior : false
    };

    try {
      const session = await CrecheNowStorage.getSession();
      const response = await fetch(`${CrecheNowConfig.API_BASE}/setup/create-person`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${session.token}`
        },
        body: JSON.stringify(data)
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.detail || 'Erro ao cadastrar pessoa');
      }

      const result = await response.json();
      showToast(result.message, 'success');

      // Limpa formulário
      el('person-type').value = '';
      el('person-form-fields').style.display = 'none';
      el('person-name').value = '';
      el('person-phone').value = '';
      el('person-birth').value = '';
      el('person-allergies').value = '';
      el('person-junior').checked = false;

      await loadPeopleList();
      await loadPeopleWithoutLogin();
    } catch (error) {
      showToast(error.message, 'danger');
    }
  };

  const submitLoginForm = async () => {
    const personId = el('login-person').value;
    const email = el('login-email').value.trim();
    const password = el('login-password').value;

    if (!personId) {
      showToast('Selecione uma pessoa.', 'warning');
      return;
    }

    if (!email) {
      showToast('Email é obrigatório.', 'warning');
      return;
    }

    if (!password || password.length < 6) {
      showToast('Senha deve ter no mínimo 6 caracteres.', 'warning');
      return;
    }

    const data = {
      person_id: +personId,
      email,
      senha: password
    };

    try {
      const session = await CrecheNowStorage.getSession();
      const response = await fetch(`${CrecheNowConfig.API_BASE}/setup/create-login`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${session.token}`
        },
        body: JSON.stringify(data)
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.detail || 'Erro ao criar login');
      }

      const result = await response.json();
      showToast(result.message, 'success');

      // Limpa formulário
      el('login-person').value = '';
      el('login-email').value = '';
      el('login-password').value = '';

      await loadPeopleList();
      await loadLoginsList();
      await loadPeopleWithoutLogin();
    } catch (error) {
      showToast(error.message, 'danger');
    }
  };

  const loadPeopleList = async () => {
    const listContainer = el('people-list');
    if (!listContainer) return;

    try {
      const session = await CrecheNowStorage.getSession();
      const response = await fetch(`${CrecheNowConfig.API_BASE}/people/`, {
        headers: { 'Authorization': `Bearer ${session.token}` }
      });

      if (!response.ok) throw new Error('Erro ao carregar pessoas');

      const people = await response.json();

      if (people.length === 0) {
        listContainer.innerHTML = '<p class="text-muted">Nenhuma pessoa cadastrada.</p>';
        return;
      }

      const typeLabels = {
        student: 'Aluno',
        parent: 'Responsável',
        teacher: 'Professor',
        secretary: 'Secretaria'
      };

      const typeColors = {
        student: 'primary',
        parent: 'success',
        teacher: 'warning',
        secretary: 'info'
      };

      listContainer.innerHTML = `
        <div class="table-responsive">
          <table class="table table-sm table-hover">
            <thead class="table-light">
              <tr>
                <th>Nome</th>
                <th>Tipo</th>
                <th>Turma</th>
                <th>Telefone</th>
              </tr>
            </thead>
            <tbody>
              ${people.map(p => `
                <tr>
                  <td>${esc(p.name)}</td>
                  <td><span class="badge bg-${typeColors[p.type] || 'secondary'}">${typeLabels[p.type] || p.type}</span></td>
                  <td>${esc(p.class_ || '—')}</td>
                  <td>${esc(p.phone || '—')}</td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      `;
    } catch (error) {
      listContainer.innerHTML = `<p class="text-danger">Erro ao carregar pessoas: ${esc(error.message)}</p>`;
    }
  };

  const loadLoginsList = async () => {
    const listContainer = el('logins-list');
    if (!listContainer) return;

    try {
      const session = await CrecheNowStorage.getSession();
      const response = await fetch(`${CrecheNowConfig.API_BASE}/setup/logins`, {
        headers: { 'Authorization': `Bearer ${session.token}` }
      });

      if (!response.ok) throw new Error('Erro ao carregar logins');

      const logins = await response.json();

      if (logins.length === 0) {
        listContainer.innerHTML = '<p class="text-muted">Nenhum login cadastrado.</p>';
        return;
      }

      const roleLabels = {
        parent: 'Responsável',
        teacher: 'Professor',
        secretary: 'Secretaria'
      };

      const roleColors = {
        parent: 'success',
        teacher: 'warning',
        secretary: 'info'
      };

      listContainer.innerHTML = `
        <div class="table-responsive">
          <table class="table table-sm table-hover">
            <thead class="table-light">
              <tr>
                <th>Pessoa</th>
                <th>Email</th>
                <th>Perfil</th>
                <th>Nível</th>
              </tr>
            </thead>
            <tbody>
              ${logins.map(l => `
                <tr>
                  <td>${esc(l.person_name)}</td>
                  <td>${esc(l.email)}</td>
                  <td><span class="badge bg-${roleColors[l.role] || 'secondary'}">${roleLabels[l.role] || l.role}</span></td>
                  <td>${l.is_junior ? '<span class="badge bg-secondary">Júnior</span>' : '<span class="badge bg-dark">Pleno</span>'}</td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      `;
    } catch (error) {
      listContainer.innerHTML = `<p class="text-danger">Erro ao carregar logins: ${esc(error.message)}</p>`;
    }
  };

  const loadPeopleWithoutLogin = async () => {
    const select = el('login-person');
    if (!select) return;

    try {
      const session = await CrecheNowStorage.getSession();
      const response = await fetch(`${CrecheNowConfig.API_BASE}/setup/people-without-login`, {
        headers: { 'Authorization': `Bearer ${session.token}` }
      });

      if (!response.ok) throw new Error('Erro ao carregar pessoas');

      const people = await response.json();
      const available = people.filter(p => !p.has_login);

      if (available.length === 0) {
        select.innerHTML = '<option value="">Todas as pessoas já têm login</option>';
        return;
      }

      const typeLabels = {
        parent: 'Responsável',
        teacher: 'Professor',
        secretary: 'Secretaria'
      };

      select.innerHTML = '<option value="">Selecione uma pessoa...</option>' +
        available.map(p => `<option value="${p.id}">${esc(p.name)} (${typeLabels[p.type] || p.type}${p.class_ ? ` - Turma ${esc(p.class_)}` : ''})</option>`).join('');
    } catch (error) {
      select.innerHTML = `<option value="">Erro ao carregar</option>`;
    }
  };

  const activeFilter = () => document.querySelector('[data-filter].active')?.dataset.filter || 'all';
  const activeTab = () => document.querySelector('[data-inbox-tab].active')?.dataset.inboxTab || 'received';

  const ACTIONS = {
    'open-msg': async () => { await renderMessageForm(); openModal('messageFormModal'); },
    'send-message': async () => {
      const sel = el('mf-recipient');
      const msg = el('mf-message').value.trim();
      const s = await getSession();
      if (!sel.value || !msg) return showToast('Preencha todos os campos.', 'warning');
      const r = await store.getPerson(+sel.value);
      await store.addMessage({ thread_id: 't_' + Date.now(), from_person_id: s.personId, to_person_id: +sel.value, from_name: s.name, to_name: r?.name || '', from_role: s.role, to_role: r?.type || '', child_id: sel.options[sel.selectedIndex].dataset.child || null, message: msg });
      showToast('Recado enviado.');
      closeModal('messageFormModal');
      await updateInboxBadge();
    },
    'open-inbox': async () => { await renderInbox('received'); openModal('inboxModal'); },
    'open-thread': async (t) => await openThread(t.dataset.thread),
    'send-reply': async (t) => {
      const s = await getSession();
      const v = el('thread-reply').value.trim();
      if (!v) return showToast('Escreva sua resposta.', 'warning');
      const to = await store.getPerson(+t.dataset.to);
      await store.addMessage({ thread_id: t.dataset.thread, from_person_id: s.personId, to_person_id: +t.dataset.to, from_name: s.name, to_name: to?.name || '', from_role: s.role, to_role: to?.type || '', child_id: null, message: v });
      showToast('Resposta enviada.');
      await openThread(t.dataset.thread);
    },
    'mark-read': async (t) => {
      const s = await getSession();
      await store.markAsRead(+t.dataset.itemId, s.personId);
      await renderFeed(activeFilter());
      await renderInbox(activeTab());
      await updateInboxBadge();
    },
    'respond': async (t) => {
      const s = await getSession();
      await store.addNoticeResponse({ notice_id: +t.dataset.notice, person_id: s.personId, kind: 'yesno', value: t.dataset.value });
      showToast('Resposta enviada.');
      await renderFeed(activeFilter());
    },
    'respond-text': async (t) => {
      const s = await getSession();
      const v = t.closest('.response-zone').querySelector('[data-role="response-text"]').value.trim();
      if (!v) return showToast('Escreva sua resposta.', 'warning');
      await store.addNoticeResponse({ notice_id: +t.dataset.notice, person_id: s.personId, kind: 'text', value: v });
      showToast('Resposta enviada.');
      await renderFeed(activeFilter());
    },
    'open-calendar': async () => {
      const m = el('calendarModal');
      m.dataset.view = 'year';
      m.dataset.ref = utils.todayISO();
      await renderCalendarView();
      openModal('calendarModal');
    },
    'open-cardapio-editor': async () => {
      const m = el('cardapioEditorModal');
      m.dataset.view = 'week';
      m.dataset.ref = utils.toISODate(utils.getWeekStart());
      await renderCardapioEditor();
      openModal('cardapioEditorModal');
    },
    'save-cardapio': async () => {
      showToast('Funcionalidade em desenvolvimento.', 'warning');
    },
    'open-school-calendar': async () => {
      const m = el('schoolCalendarModal');
      m.dataset.view = 'week';
      m.dataset.ref = utils.todayISO();
      await renderSchoolCalendarEditor();
      openModal('schoolCalendarModal');
    },
    'toggle-school-day': async (t) => {
      const current = store.isSchoolDay(t.dataset.date);
      await store.setSchoolCalendarOverride(t.dataset.date, !current);
      await renderSchoolCalendarEditor();
      await renderAgenda();
      await renderCardapio();
      await renderCalendarPreview();
    },
    'add-event': async () => {
      const title = el('ev-title').value.trim();
      const date = el('ev-date').value;
      if (!title || !date) return showToast('Preencha título e data.', 'warning');
      await store.addEvent({ type: el('ev-type').value, date, title });
      await renderSchoolCalendarEditor();
      await renderCalendarPreview();
      showToast('Evento adicionado.');
    },
    'remove-event': async (t) => {
      await store.removeEvent(+t.dataset.id);
      await renderSchoolCalendarEditor();
      await renderCalendarPreview();
    },
    'open-agenda-editor': async () => {
      el('agendaEditorModal').dataset.week = utils.toISODate(utils.getWeekStart());
      await renderAgendaEditor();
      openModal('agendaEditorModal');
    },
    'save-agenda': async () => {
      showToast('Funcionalidade em desenvolvimento.', 'warning');
    },
    'remove-agenda': async (t) => {
      showToast('Funcionalidade em desenvolvimento.', 'warning');
    },
    'pick-icon': async (t) => {
      showToast('Funcionalidade em desenvolvimento.', 'warning');
    },
    'open-student-view': (t) => openStudentView(+t.dataset.id),
    'print-day': (t) => showToast('Funcionalidade em desenvolvimento.', 'warning'),
    'open-notice': () => { renderNoticeForm(); openModal('noticeFormModal'); },
    'send-notice': async () => {
      const title = el('nf-title').value.trim();
      const body = el('nf-body').value.trim();
      if (!title || !body) return showToast('Preencha título e mensagem.', 'warning');
      await store.addNotification({ title, body, type: el('nf-type').value, target_class: el('nf-target').value, response_type: el('nf-response').value, date: `${el('nf-date').value}T${el('nf-time').value}:00` });
      showToast('Comunicado enviado.');
      await renderSent();
      await renderFeed('all', 'staff-carousel-inner-notifs');
      closeModal('noticeFormModal');
    },
    'open-responses': (t) => openResponsesModal(+t.dataset.id),
    'open-add-person': () => { renderPersonCreateForm('student'); openModal('personCreateModal'); },
    'create-person': async () => {
      const type = el('pc-type').value;
      const name = el('pc-name').value.trim();
      if (!name) return showToast('Informe o nome.', 'warning');
      const base = { name, birth_date: el('pc-birth').value, phone: el('pc-phone').value.trim(), email: el('pc-email').value.trim() };
      if (type === 'student') {
        base.class_ = el('pc-class').value;
        base.allergies = el('pc-allergies').value.trim();
        await store.addPerson({ ...base, type });
      } else if (type === 'parent') {
        await store.addPerson({ ...base, type });
      } else if (type === 'teacher') {
        base.class_ = el('pc-class').value;
        await store.addPerson({ ...base, type });
      } else if (type === 'secretary') {
        base.is_junior = el('pc-junior').checked;
        await store.addPerson({ ...base, type });
      }
      showToast('Cadastro realizado.');
      closeModal('personCreateModal');
      await renderStudentManagement();
      await renderTeachersList();
      await renderParentsList();
      await renderPermissionsList();
    },
    'open-student': (t) => openStudentDetail(+t.dataset.id),
    'save-student': async () => {
      const id = +el('sd-id').value;
      await store.updatePerson(id, { name: el('sd-name').value.trim(), birth_date: el('sd-birth').value, class_: el('sd-class').value, allergies: el('sd-allergies').value.trim() });
      await renderStudentManagement();
      await renderCalendarPreview();
      showToast('Aluno atualizado.');
      closeModal('studentDetailModal');
    },
    'delete-student': async () => {
      const id = +el('sd-id').value;
      if (!confirm('Remover este aluno do sistema?')) return;
      await store.removePerson(id);
      await renderStudentManagement();
      showToast('Aluno removido.');
      closeModal('studentDetailModal');
    },
    'open-person': (t) => renderPersonEdit(+t.dataset.id),
    'update-person': async () => {
      const id = +el('pe-id').value;
      const patch = { name: el('pe-name').value.trim(), birth_date: el('pe-birth').value, phone: el('pe-phone').value.trim(), email: el('pe-email').value.trim() };
      if (el('pe-class')) patch.class_ = el('pe-class').value;
      await store.updatePerson(id, patch);
      showToast('Cadastro atualizado.');
      closeModal('personEditModal');
      await renderStudentManagement();
      await renderTeachersList();
      await renderParentsList();
      await renderPermissionsList();
    },
    'delete-person': async () => {
      const id = +el('pe-id').value;
      if (!confirm('Excluir este cadastro?')) return;
      await store.removePerson(id);
      showToast('Cadastro excluído.');
      closeModal('personEditModal');
      await renderStudentManagement();
      await renderTeachersList();
      await renderParentsList();
      await renderPermissionsList();
    },
    'open-my-data': renderMyData,
    'export-my-data': async () => {
      const s = await getSession();
      const p = await store.getPerson(s.personId);
      const blob = new Blob([JSON.stringify({ person: p }, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'meus-dados.json';
      a.click();
      URL.revokeObjectURL(url);
    },
    'edit-access': async (t) => {
      const role = t.dataset.role;
      const current = await store.getCalendarAccess(role);
      const levels = ['week', 'month', 'year'];
      const html = `<div class="mb-3"><label class="form-label small fw-bold">Nível máximo para ${role === 'parent' ? 'pais' : 'professores'}</label>
        <select class="form-select" id="access-level">${levels.map(l => `<option value="${l}" ${l === current ? 'selected' : ''}>${MODE_LABEL[l]}</option>`).join('')}</select></div>
        <button class="btn btn-success w-100" data-action="save-access" data-role="${role}">Salvar</button>`;
      el('personEditBody').innerHTML = html;
      openModal('personEditModal');
    },
    'save-access': async (t) => {
      const role = t.dataset.role;
      const level = el('access-level').value;
      await store.setCalendarAccess(role, level);
      showToast(`Permissão de ${role === 'parent' ? 'pais' : 'professores'} atualizada.`);
      closeModal('personEditModal');
      await renderPermissionsList();
    },
    'logout': () => CrecheNowAuth.logout(),
    'tutorial-skip': () => closeModal('tutorialModal'),
    'repeat-tutorial': () => { window.__tutStep = 0; renderTutorial(0); },
    'tutorial-next': () => {
      const total = 4;
      if ((window.__tutStep || 0) < total - 1) { window.__tutStep++; renderTutorial(window.__tutStep); }
      else { closeModal('tutorialModal'); }
    },
    'tutorial-prev': () => { if ((window.__tutStep || 0) > 0) { window.__tutStep--; renderTutorial(window.__tutStep); } }
  };

  const renderTutorial = step => {
    const s = CrecheNowStorage.get('crechenow_session');
    if (!s) return;
    const steps = ['Bem-vindo ao CrecheNow!', 'Use o menu para navegar.', 'Entre em contato com a secretaria se precisar.', 'Boa utilização!'];
    el('tutorialBody').innerHTML = `<h4 class="mb-3">Guia rápido</h4>
      <div class="tutorial-steps">${steps.map((_, i) => `<span class="${i <= step ? 'on' : ''}"></span>`).join('')}</div>
      <p class="mb-4">${esc(steps[step] || '')}</p>
      <div class="d-flex justify-content-between">
        <button class="btn btn-sm btn-outline-secondary" data-action="tutorial-skip">Pular</button>
        <div class="d-flex gap-2">
          ${step > 0 ? `<button class="btn btn-sm btn-outline-primary" data-action="tutorial-prev">Anterior</button>` : ''}
          <button class="btn btn-sm btn-success" data-action="tutorial-next">${step < steps.length - 1 ? 'Próximo' : 'Concluir'}</button>
        </div>
      </div>`;
    openModal('tutorialModal');
  };

  const startTutorialIfFirstRun = () => {
    const s = CrecheNowStorage.get('crechenow_session');
    if (!s) return;
    const done = store.get('crechenow_tutorial_done') || {};
    if (!done[s.personId]) { window.__tutStep = 0; renderTutorial(0); }
  };

  const handleClick = e => {
    const close = e.target.closest('[data-close]');
    if (close) return closeModal(close.dataset.close);
    const overlay = e.target.closest('.modal-overlay');
    if (overlay && e.target === overlay) return overlay.classList.remove('active');
    if (handleNav(e, 'cd', 'cardapioEditorModal', renderCardapioEditor)) return;
    if (handleNav(e, 'sc', 'schoolCalendarModal', renderSchoolCalendarEditor)) return;
    if (handleNav(e, 'cal', 'calendarModal', renderCalendarView)) return;
    const agNav = e.target.closest('[data-action="agenda-week-prev"], [data-action="agenda-week-next"]');
    if (agNav) {
      const m = el('agendaEditorModal');
      const d = utils.parseISO(m.dataset.week);
      d.setDate(d.getDate() + (agNav.dataset.action.endsWith('next') ? 7 : -7));
      m.dataset.week = utils.toISODate(d);
      renderAgendaEditor();
      return;
    }
    const staffTab = e.target.closest('[data-staff-tab]');
    if (staffTab) {
      document.querySelectorAll('[data-staff-tab]').forEach(b => b.classList.remove('active'));
      staffTab.classList.add('active');
      document.querySelectorAll('.staff-tab-panel').forEach(p => p.classList.add('d-none'));
      document.querySelector(`.staff-tab-panel[data-staff-panel="${staffTab.dataset.staffTab}"]`).classList.remove('d-none');
      return;
    }
    const inboxTab = e.target.closest('[data-inbox-tab]');
    if (inboxTab) {
      document.querySelectorAll('[data-inbox-tab]').forEach(b => b.classList.remove('active'));
      inboxTab.classList.add('active');
      renderInbox(inboxTab.dataset.inboxTab);
      return;
    }
    const filterBtn = e.target.closest('[data-filter]');
    if (filterBtn) {
      document.querySelectorAll('[data-filter]').forEach(b => b.classList.remove('active'));
      filterBtn.classList.add('active');
      renderFeed(filterBtn.dataset.filter);
      return;
    }
    const personType = e.target.closest('[data-person-type]');
    if (personType) return renderPersonCreateForm(personType.dataset.personType);
    const btn = e.target.closest('[data-action]');
    if (!btn) return;
    const act = ACTIONS[btn.dataset.action];
    if (act) { e.preventDefault(); act(btn); }
  };

  const initRole = async (s) => {
    resetCache();
    currentSession = s;

    // Renderiza interface de cadastro para secretários plenos
    if (s.role === 'secretary' && !s.isJunior) {
      await renderUserManagement();
    }

    if (s.role === 'parent') {
      const p = await store.getPerson(s.personId);
      const kids = (p?.linkedStudentIds || []).map(id => store.getPerson(id)).filter(Boolean);
      const sel = el('childSelect');
      const render = async (kidId) => { await renderRoutineForParent(kidId); await renderAgenda(); };
      if (sel && kids.length) {
        sel.innerHTML = kids.map(k => `<option value="${k.id}">${esc(k.name)} — Turma ${esc(k.class_)}</option>`).join('');
        sel.addEventListener('change', () => render(+sel.value));
        render(+sel.value);
      } else {
        const any = (await store.getStudents())[0];
        if (any) render(any.person_id);
      }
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
    init: () => {
      document.addEventListener('click', handleClick);
    },
    initRole,
    startTutorialIfFirstRun,
    showToast,
    renderFeed,
    renderAgenda,
    renderCardapio,
    renderCalendarPreview,
    renderCalendarView
  };
})();
