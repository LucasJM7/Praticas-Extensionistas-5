const CrecheNowStorage = (() => {
  const { utils } = CrecheNowConfig;
  const get = key => { try { return JSON.parse(localStorage.getItem(key)); } catch { return null; } };
  const set = (key, value) => { try { localStorage.setItem(key, JSON.stringify(value)); return true; } catch { return false; } };
  const getToken = () => get('crechenow_session')?.token || null;

  const fetchAPI = async (endpoint, options = {}) => {
    const token = getToken();
    const headers = { 'Content-Type': 'application/json', ...(token && { 'Authorization': `Bearer ${token}` }) };
    let res;
    try { res = await fetch(`${CrecheNowConfig.API_BASE}${endpoint}`, { ...options, headers }); }
    catch { throw new Error('Servidor indisponível (o Render pode estar acordando). Tente novamente.'); }
    if (!res.ok) {
      let msg = `Erro ${res.status}`;
      try { const e = await res.json(); if (e.detail) msg = e.detail; } catch {}
      throw new Error(msg);
    }
    return res.json();
  };

  const setSession = async (data) => set('crechenow_session', { ...data, createdAt: Date.now() });
  const getSession = async () => {
    const s = get('crechenow_session');
    if (!s) return null;
    if ((Date.now() - s.createdAt) / 3600000 > CrecheNowConfig.SESSION_TTL_HOURS) { set('crechenow_session', null); return null; }
    return s;
  };

  let _cal = null;
  const ensureCalendar = async () => { if (!_cal) _cal = await fetchAPI('/calendar/school'); return _cal; };
  const invalidateCalendar = () => { _cal = null; };
  const isSchoolDaySync = (iso) => {
    if (!_cal) return true;
    const ov = _cal.overrides || {};
    if (Object.prototype.hasOwnProperty.call(ov, iso)) return !!ov[iso];
    const wd = utils.parseISO(iso).getDay();
    return (_cal.school_days || [1, 2, 3, 4, 5]).includes(wd);
  };

  return {
    get, set, clear: () => localStorage.clear(), setSession, getSession,
    ensureCalendar, invalidateCalendar, isSchoolDaySync,
    changePassword: (atual, nova) => fetchAPI('/auth/change-password', { method: 'POST', body: JSON.stringify({ atual, nova }) }),
    getPeople: () => fetchAPI('/people/'),
    getPerson: (id) => fetchAPI(`/people/${id}`),
    addPerson: (person) => fetchAPI('/people/', { method: 'POST', body: JSON.stringify(person) }),
    createStudentWithParents: (data) => fetchAPI('/people/students/with-parents', { method: 'POST', body: JSON.stringify(data) }),
    searchParents: (q) => fetchAPI(`/people/search-parents?q=${encodeURIComponent(q || '')}`),
    searchStudents: (q) => fetchAPI(`/people/search-students?q=${encodeURIComponent(q || '')}`),
    linkParent: (personId, parentId, relationship) => fetchAPI(`/people/${personId}/link-parent`, { method: 'POST', body: JSON.stringify({ parent_id: parentId, relationship }) }),
    unlinkParent: (personId, parentId) => fetchAPI(`/people/${personId}/unlink-parent/${parentId}`, { method: 'DELETE' }),
    linkChild: (personId, studentId, relationship) => fetchAPI(`/people/${personId}/link-child`, { method: 'POST', body: JSON.stringify({ student_id: studentId, relationship }) }),
    unlinkChild: (personId, studentId) => fetchAPI(`/people/${personId}/unlink-child/${studentId}`, { method: 'DELETE' }),
    updatePerson: (id, patch) => fetchAPI(`/people/${id}`, { method: 'PUT', body: JSON.stringify(patch) }),
    removePerson: (id) => fetchAPI(`/people/${id}`, { method: 'DELETE' }),
    getStudents: () => fetchAPI('/people/students'),
    getParents: () => fetchAPI('/people/parents'),
    getTeachers: () => fetchAPI('/people/teachers'),
    getNotifications: () => fetchAPI('/notifications/'),
    addNotification: (n) => fetchAPI('/notifications/', { method: 'POST', body: JSON.stringify(n) }),
    markAsRead: (id) => fetchAPI(`/notifications/${id}/read`, { method: 'POST' }),
    isRead: (n, personId) => Array.isArray(n.read_by) ? n.read_by.includes(personId) : false,
    addNoticeResponse: (r) => fetchAPI('/notifications/responses/', { method: 'POST', body: JSON.stringify(r) }),
    getResponsesForNotice: (id) => fetchAPI(`/notifications/${id}/responses`),
    getRoutines: () => fetchAPI('/routines/'),
    addRoutine: (r) => fetchAPI('/routines/', { method: 'POST', body: JSON.stringify(r) }),
    getRoutinesByStudent: (id) => fetchAPI(`/routines/student/${id}`),
    hasRoutineTodayForStudent: async (id) => { try { await fetchAPI(`/routines/today/${id}`); return true; } catch { return false; } },
    getAgenda: () => fetchAPI('/agenda/'),
    setAgendaWeek: (cls, week, items) => fetchAPI(`/agenda/week/${cls}`, { method: 'POST', body: JSON.stringify(items) }),
    getCardapio: () => fetchAPI('/cardapio/'),
    upsertCardapio: (item) => fetchAPI('/cardapio/', { method: 'POST', body: JSON.stringify(item) }),
    deleteCardapio: (id) => fetchAPI(`/cardapio/${id}`, { method: 'DELETE' }),
    getSchoolCalendar: async () => await ensureCalendar(),
    setSchoolCalendar: async (cal) => { const r = await fetchAPI('/calendar/school', { method: 'PUT', body: JSON.stringify(cal) }); invalidateCalendar(); return r; },
    setSchoolCalendarOverride: async (iso, has) => {
      const cal = await ensureCalendar(); cal.overrides = cal.overrides || {}; cal.overrides[iso] = has;
      await fetchAPI('/calendar/school', { method: 'PUT', body: JSON.stringify({ overrides: cal.overrides }) }); invalidateCalendar();
    },
    getCalendarAccess: async (role) => { const c = await ensureCalendar(); return role === 'parent' ? (c.access_parent || 'year') : (c.access_teacher || 'year'); },
    setCalendarAccess: async (role, level) => { await fetchAPI('/calendar/school', { method: 'PUT', body: JSON.stringify(role === 'parent' ? { access_parent: level } : { access_teacher: level }) }); invalidateCalendar(); },
    getEvents: () => fetchAPI('/calendar/events'),
    addEvent: (ev) => fetchAPI('/calendar/events', { method: 'POST', body: JSON.stringify(ev) }),
    removeEvent: (id) => fetchAPI(`/calendar/events/${id}`, { method: 'DELETE' }),
    getMessages: () => fetchAPI('/messages/'),
    addMessage: (m) => fetchAPI('/messages/', { method: 'POST', body: JSON.stringify(m) }),
    markMessageAsRead: (id) => fetchAPI(`/messages/${id}/read`, { method: 'POST' })
  };
})();
