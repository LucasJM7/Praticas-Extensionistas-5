(function() {
  'use strict';
  
  const el = id => document.getElementById(id);
  const esc = str => str == null ? '' : String(str).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const { utils } = CrecheNowConfig;
  const store = CrecheNowStorage;
  
  const setupMenu = () => {
    document.querySelectorAll('.ib-menu-item').forEach(item => {
      item.addEventListener('click', () => {
        document.querySelectorAll('.ib-menu-item').forEach(i => i.classList.remove('active'));
        item.classList.add('active');
        const section = item.dataset.section;
        document.querySelectorAll('.ib-section').forEach(s => s.classList.remove('active'));
        document.querySelector(`.ib-section[data-section="${section}"]`)?.classList.add('active');
        
        if (section === 'notices') loadNotices();
        if (section === 'routine') loadRoutineHistory();
        if (section === 'agenda') loadAgenda();
        if (section === 'menu') loadMenu();
        if (section === 'messages') loadMessages();
        if (section === 'students') loadStudents();
        if (section === 'parents') loadParents();
        if (section === 'staff') loadStaff();
        if (section === 'logins') loadLogins();
        if (section === 'calendar') loadCalendar();
      });
    });
  };
  
  const initInterfaceB = async () => {
    const session = await store.getSession();
    if (!session) return;
    
    const nameEl = el('userNameDisplay');
    if (nameEl) nameEl.textContent = session.name;
    
    setupMenu();
    
    if (session.role === 'parent') {
      await loadParentDashboard(session);
    } else if (session.role === 'teacher') {
      await loadTeacherDashboard(session);
    } else if (session.role === 'secretary') {
      await loadSecretaryDashboard(session);
    }
  };
  
  const loadParentDashboard = async (session) => {
    const person = await store.getPerson(session.personId);
    const students = await store.getStudents();
    const kids = students.filter(st => (person?.linkedStudentIds || []).includes(st.id));
    
    const statChildren = el('stat-children');
    if (statChildren) statChildren.textContent = kids.length;
    
    const notifs = await store.getNotifications();
    const unreadNotices = notifs.filter(n => !store.isRead(n, session.personId)).length;
    const statNotices = el('stat-unread-notices');
    if (statNotices) statNotices.textContent = unreadNotices;
    
    const msgs = await store.getMessages();
    const unreadMsgs = msgs.filter(m => m.to_person_id === session.personId && !m.read).length;
    const statMsgs = el('stat-unread-messages');
    if (statMsgs) statMsgs.textContent = unreadMsgs;
    
    const childSelect = el('childSelect');
    if (childSelect && kids.length) {
      childSelect.innerHTML = kids.map(k => `<option value="${k.id}">${esc(k.name)} — Turma ${esc(k.class_)}</option>`).join('');
      childSelect.addEventListener('change', () => loadChildRoutine(+childSelect.value));
      loadChildRoutine(+childSelect.value);
    }
  };
  
  const loadChildRoutine = async (studentId) => {
    const routines = await store.getRoutinesByStudent(studentId);
    const today = utils.todayISO();
    const r = routines.find(x => x.date.startsWith(today));
    const container = el('routine-today');
    if (!container) return;
    
    if (!r) {
      container.innerHTML = '<p class="text-muted text-center py-4">Nenhum registro de rotina para hoje.</p>';
      return;
    }
    
    const q = r.questions || {};
    const ic = v => v === 'sim' ? '<span style="color:#28a745">✅ Sim</span>' : '<span style="color:#dc3545">❌ Não</span>';
    container.innerHTML = `
      <div class="ib-routine-grid">
        <div class="ib-routine-item">
          <strong>Presença</strong>
          <div class="value">${r.attendance ? '<span style="color:#28a745">✅ Presente</span>' : '<span style="color:#dc3545">❌ Falta</span>'}</div>
        </div>
        ${r.attendance ? `
          <div class="ib-routine-item"><strong>Atenção</strong><div class="value">${ic(q.attention)}</div></div>
          <div class="ib-routine-item"><strong>Deveres</strong><div class="value">${ic(q.homework)}</div></div>
          <div class="ib-routine-item"><strong>Colegas</strong><div class="value">${ic(q.peers)}</div></div>
          <div class="ib-routine-item"><strong>Alimentação</strong><div class="value">${ic(q.food)}</div></div>
        ` : ''}
      </div>
      ${r.comment ? `<div class="ib-routine-comment"><strong>Comentário do professor:</strong><br>${esc(r.comment)}</div>` : ''}
    `;
  };
  
  const loadNotices = async () => {
    const container = el('notices-list');
    if (!container) return;
    const session = await store.getSession();
    const notifs = await store.getNotifications();
    const filtered = notifs.filter(n => !session || n.target_class === 'all' || n.target_class === session.class);
    
    if (!filtered.length) {
      container.innerHTML = '<div class="text-center text-muted py-4">Nenhum comunicado encontrado.</div>';
      return;
    }
    
    container.innerHTML = filtered.map(n => `
      <div class="ib-notice-card ${!store.isRead(n, session.personId) ? 'unread' : ''}" 
           data-type="${esc(n.type)}" 
           data-action="open-notice-full" 
           data-id="${n.id}">
        <div class="ib-notice-title">
          <span>${esc(n.title)}</span>
          <span class="ib-badge ib-badge-${n.type === 'Eventos' ? 'success' : n.type === 'Avisos' ? 'primary' : 'warning'}">${esc(n.type)}</span>
        </div>
        <div class="ib-notice-body">${esc(n.body)}</div>
        <div class="ib-notice-meta">
          <span>${utils.formatDateTimeBR(n.date)}</span>
          ${!store.isRead(n, session.personId) ? '<span class="ib-badge ib-badge-warning">Novo</span>' : '<span class="ib-badge ib-badge-secondary">Lido</span>'}
        </div>
      </div>
    `).join('');
  };
  
  const loadRoutineHistory = async () => {
    const container = el('routine-history');
    if (!container) return;
    const session = await store.getSession();
    const person = await store.getPerson(session.personId);
    const students = await store.getStudents();
    const kids = students.filter(st => (person?.linkedStudentIds || []).includes(st.id));
    if (!kids.length) {
      container.innerHTML = '<p class="text-muted text-center py-4">Nenhuma criança vinculada.</p>';
      return;
    }
    const routines = await store.getRoutinesByStudent(kids[0].id);
    if (!routines.length) {
      container.innerHTML = '<p class="text-muted text-center py-4">Nenhum histórico de rotina.</p>';
      return;
    }
    container.innerHTML = `<table class="ib-table">
      <thead><tr><th>Data</th><th>Presença</th><th>Comentário</th></tr></thead>
      <tbody>${routines.slice(0, 20).map(r => `
        <tr>
          <td>${utils.formatDateBR(r.date)}</td>
          <td><span class="ib-badge ib-badge-${r.attendance ? 'success' : 'danger'}">${r.attendance ? 'Presente' : 'Falta'}</span></td>
          <td>${esc(r.comment || '—')}</td>
        </tr>
      `).join('')}</tbody>
    </table>`;
  };
  
  const loadAgenda = async () => {
    const container = el('agenda-list');
    if (!container) return;
    const week = utils.getWeekDates();
    const allAgenda = await store.getAgenda();
    const weekAgenda = allAgenda.filter(a => week.includes(a.date));
    const byDate = {};
    weekAgenda.forEach(a => { (byDate[a.date] = byDate[a.date] || []).push(a); });
    
    container.innerHTML = `<table class="ib-table">
      <thead><tr><th>Dia</th><th>Atividade</th><th>Horário</th></tr></thead>
      <tbody>${week.map(d => {
        const wd = ['Dom','Seg','Ter','Qua','Qui','Sex','Sáb'][utils.parseISO(d).getDay()];
        const items = byDate[d] || [];
        if (!items.length) return `<tr><td><strong>${wd}</strong> ${utils.formatDateBR(d)}</td><td colspan="2" class="text-muted">Sem atividade</td></tr>`;
        return items.map(it => `<tr><td><strong>${wd}</strong> ${utils.formatDateBR(d)}</td><td>${esc(it.icon || '')} ${esc(it.title)}</td><td>${esc(it.time || '—')}</td></tr>`).join('');
      }).join('')}</tbody>
    </table>`;
  };
  
  const loadMenu = async () => {
    const container = el('cardapio-list');
    if (!container) return;
    const allCardapio = await store.getCardapio();
    const byDate = {};
    allCardapio.forEach(x => { if (x.meal && x.meal.trim()) byDate[x.date] = x; });
    const week = utils.getWeekDates();
    
    container.innerHTML = `<table class="ib-table">
      <thead><tr><th>Dia</th><th>Refeição</th></tr></thead>
      <tbody>${week.map(d => {
        const wd = ['Dom','Seg','Ter','Qua','Qui','Sex','Sáb'][utils.parseISO(d).getDay()];
        const it = byDate[d];
        return `<tr><td><strong>${wd}</strong> ${utils.formatDateBR(d)}</td><td>${it ? esc(it.meal) : '<em class="text-muted">Não definido</em>'}</td></tr>`;
      }).join('')}</tbody>
    </table>`;
  };
  
  const loadMessages = async () => {
    const container = el('inbox-content');
    if (!container) return;
    const session = await store.getSession();
    const msgs = await store.getMessages();
    const received = msgs.filter(m => m.to_person_id === session.personId);
    
    if (!received.length) {
      container.innerHTML = '<p class="text-muted text-center py-4">Nenhuma mensagem recebida.</p>';
      return;
    }
    
    container.innerHTML = `<table class="ib-table">
      <thead><tr><th>De</th><th>Mensagem</th><th>Data</th><th>Status</th></tr></thead>
      <tbody>${received.map(m => `
        <tr>
          <td><strong>${esc(m.from_name)}</strong></td>
          <td>${esc(m.message.substring(0, 50))}${m.message.length > 50 ? '...' : ''}</td>
          <td>${utils.formatDateTimeBR(m.date)}</td>
          <td><span class="ib-badge ib-badge-${m.read ? 'secondary' : 'warning'}">${m.read ? 'Lida' : 'Nova'}</span></td>
        </tr>
      `).join('')}</tbody>
    </table>`;
  };
  
  const loadTeacherDashboard = async (session) => {
    const students = await store.getStudents();
    const myStudents = students.filter(x => x.class_ === session.class);
    
    const statStudents = el('stat-students');
    if (statStudents) statStudents.textContent = myStudents.length;
    
    const today = utils.todayISO();
    const routines = await store.getRoutines();
    const todayRoutines = routines.filter(r => r.date.startsWith(today) && myStudents.some(s => s.id === r.student_id));
    const statToday = el('stat-today-routines');
    if (statToday) statToday.textContent = `${todayRoutines.length}/${myStudents.length}`;
    
    const notifs = await store.getNotifications();
    const unreadNotices = notifs.filter(n => !store.isRead(n, session.personId)).length;
    const statNotices = el('stat-unread-notices');
    if (statNotices) statNotices.textContent = unreadNotices;
    
    const studentsList = el('teacher-students-list');
    if (studentsList) {
      studentsList.innerHTML = `<table class="ib-table">
        <thead><tr><th>Nome</th><th>Presença hoje</th><th>Alergias</th></tr></thead>
        <tbody>${myStudents.map(x => {
          const r = todayRoutines.find(y => y.student_id === x.id);
          const st = !r ? '<span class="ib-badge ib-badge-secondary">—</span>' : r.attendance ? '<span class="ib-badge ib-badge-success">Presente</span>' : '<span class="ib-badge ib-badge-danger">Falta</span>';
          const allergy = x.allergies ? `<span class="ib-badge ib-badge-warning" title="${esc(x.allergies)}">⚠️ Alergia</span>` : '';
          return `<tr data-action="open-student-view" data-id="${x.person_id}"><td><strong>${esc(x.name)}</strong></td><td>${st}</td><td>${allergy}</td></tr>`;
        }).join('')}</tbody>
      </table>`;
    }
  };
  
  const loadSecretaryDashboard = async (session) => {
    const people = await store.getPeople();
    const students = people.filter(p => p.type === 'student');
    const parents = people.filter(p => p.type === 'parent');
    const teachers = people.filter(p => p.type === 'teacher');
    const secretaries = people.filter(p => p.type === 'secretary');
    
    const statStudents = el('stat-students');
    if (statStudents) statStudents.textContent = students.length;
    const statParents = el('stat-parents');
    if (statParents) statParents.textContent = parents.length;
    const statTeachers = el('stat-teachers');
    if (statTeachers) statTeachers.textContent = teachers.length;
    const statSecretaries = el('stat-secretaries');
    if (statSecretaries) statSecretaries.textContent = secretaries.length;
    
    const notifs = await store.getNotifications();
    const statNotices = el('stat-notices');
    if (statNotices) statNotices.textContent = notifs.length;
    
    const noticesList = el('secretary-notices-list');
    if (noticesList) {
      noticesList.innerHTML = `<table class="ib-table">
        <thead><tr><th>Título</th><th>Tipo</th><th>Data</th><th>Ações</th></tr></thead>
        <tbody>${notifs.slice(0, 10).map(n => `
          <tr>
            <td><strong>${esc(n.title)}</strong></td>
            <td><span class="ib-badge ib-badge-${n.type === 'Eventos' ? 'success' : n.type === 'Avisos' ? 'primary' : 'warning'}">${esc(n.type)}</span></td>
            <td>${utils.formatDateTimeBR(n.date)}</td>
            <td>
              <button class="ib-action-btn" data-action="open-notice-edit" data-id="${n.id}">Editar</button>
              <button class="ib-action-btn danger" data-action="delete-notice" data-id="${n.id}">Apagar</button>
            </td>
          </tr>
        `).join('')}</tbody>
      </table>`;
    }
  };
  
  const loadStudents = async () => {
    const container = el('students-list');
    if (!container) return;
    const students = await store.getStudents();
    container.innerHTML = `<table class="ib-table">
      <thead><tr><th>Nome</th><th>Turma</th><th>Alergias</th><th>Responsáveis</th></tr></thead>
      <tbody>${students.map(s => `
        <tr data-action="open-student" data-id="${s.person_id}">
          <td><strong>${esc(s.name)}</strong></td>
          <td><span class="ib-badge ib-badge-info">Turma ${esc(s.class_)}</span></td>
          <td>${s.allergies ? `<span class="ib-badge ib-badge-warning" title="${esc(s.allergies)}">⚠️ Sim</span>` : '<span class="text-muted">—</span>'}</td>
          <td>${(s.parents || []).map(p => esc(p.name)).join(', ') || '<span class="text-muted">—</span>'}</td>
        </tr>
      `).join('')}</tbody>
    </table>`;
  };
  
  const loadParents = async () => {
    const container = el('parents-list');
    if (!container) return;
    const parents = await store.getParents();
    container.innerHTML = `<table class="ib-table">
      <thead><tr><th>Nome</th><th>Telefone</th><th>Email</th><th>Filhos</th></tr></thead>
      <tbody>${parents.map(p => `
        <tr data-action="open-person" data-id="${p.person_id}">
          <td><strong>${esc(p.name)}</strong></td>
          <td>${esc(p.phone || '—')}</td>
          <td>${esc(p.email || '—')}</td>
          <td>${(p.students || []).map(s => esc(s.name)).join(', ') || '<span class="text-muted">—</span>'}</td>
        </tr>
      `).join('')}</tbody>
    </table>`;
  };
  
  const loadStaff = async () => {
    const container = el('staff-list');
    if (!container) return;
    const people = await store.getPeople();
    const staff = people.filter(p => p.type === 'secretary' || p.type === 'teacher');
    container.innerHTML = `<table class="ib-table">
      <thead><tr><th>Nome</th><th>Tipo</th><th>Email</th><th>Cargo</th></tr></thead>
      <tbody>${staff.map(s => `
        <tr data-action="open-person" data-id="${s.id}">
          <td><strong>${esc(s.name)}</strong></td>
          <td><span class="ib-badge ib-badge-${s.type === 'teacher' ? 'info' : 'primary'}">${s.type === 'teacher' ? 'Professor' : 'Secretaria'}</span></td>
          <td>${esc(s.email || '—')}</td>
          <td>${esc(s.job_title || '—')}</td>
        </tr>
      `).join('')}</tbody>
    </table>`;
  };
  
  const loadLogins = async () => {
    const container = el('logins-list');
    if (!container) return;
    try {
      const session = await store.getSession();
      const res = await fetch(`${CrecheNowConfig.API_BASE}/setup/permissions`, { headers: { 'Authorization': `Bearer ${session.token}` } });
      if (!res.ok) throw new Error('Falha ao carregar');
      const users = await res.json();
      const roleLabel = { secretary: 'Secretaria', teacher: 'Professor', parent: 'Responsável' };
      container.innerHTML = `<table class="ib-table">
        <thead><tr><th>Papel</th><th>Nome</th><th>Email</th><th>Ações</th></tr></thead>
        <tbody>${users.map(u => `
          <tr data-action="open-login-edit" data-id="${u.id}">
            <td><span class="ib-badge ib-badge-${u.role === 'secretary' ? 'primary' : u.role === 'teacher' ? 'info' : 'success'}">${roleLabel[u.role] || u.role}</span></td>
            <td><strong>${esc(u.name)}</strong></td>
            <td>${esc(u.email || '—')}</td>
            <td><button class="ib-action-btn primary" data-action="open-permissions-for" data-id="${u.id}">Permissões</button></td>
          </tr>
        `).join('')}</tbody>
      </table>`;
    } catch (e) {
      container.innerHTML = `<p class="text-danger text-center py-4">Erro: ${esc(e.message)}</p>`;
    }
  };
  
  const loadCalendar = async () => {
    const container = el('calendar-view-b');
    if (!container) return;
    container.innerHTML = '<p class="text-muted text-center py-4">Use o botão "Calendário" no menu para visualizar o calendário completo.</p>';
  };
  
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initInterfaceB);
  } else {
    initInterfaceB();
  }
})();
