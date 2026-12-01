const CrecheNowStorage = (() => {
  const { utils } = CrecheNowConfig;
  
  const getToken = () => {
    const s = JSON.parse(localStorage.getItem('crechenow_session'));
    return s?.token || null;
  };
  
  const fetchAPI = async (endpoint, options = {}) => {
    const token = getToken();
    const headers = {
      'Content-Type': 'application/json',
      ...(token && { 'Authorization': `Bearer ${token}` })
    };
    const res = await fetch(`${CrecheNowConfig.API_BASE}${endpoint}`, { ...options, headers });
    if (!res.ok) throw new Error(`API error: ${res.status}`);
    return res.json();
  };

  const get = key => { try { return JSON.parse(localStorage.getItem(key)); } catch { return null; } };
  const set = (key, value) => {
    try { localStorage.setItem(key, JSON.stringify(value)); return true; } catch { return false; }
  };

  const setSession = async (data) => set('crechenow_session', { ...data, createdAt: Date.now() });
  const getSession = async () => { 
    const s = get('crechenow_session'); 
    if (!s) return null; 
    if ((Date.now() - s.createdAt) / 3600000 > CrecheNowConfig.SESSION_TTL_HOURS) { 
      set('crechenow_session', null); 
      return null; 
    } 
    return s; 
  };

  return {
    get, set, clear: () => localStorage.clear(),
    setSession, getSession,
    
    // People
    getPeople: async () => await fetchAPI('/people/'),
    getPerson: async (id) => await fetchAPI(`/people/${id}`),
    addPerson: async (person) => await fetchAPI('/people/', { method: 'POST', body: JSON.stringify(person) }),
    updatePerson: async (id, patch) => await fetchAPI(`/people/${id}`, { method: 'PUT', body: JSON.stringify(patch) }),
    removePerson: async (id) => await fetchAPI(`/people/${id}`, { method: 'DELETE' }),
    getStudents: async () => await fetchAPI('/people/students'),
    getParents: async () => await fetchAPI('/people/parents'),
    getTeachers: async () => await fetchAPI('/people/teachers'),
    
    // Notifications
    getNotifications: async () => await fetchAPI('/notifications/'),
    addNotification: async (n) => await fetchAPI('/notifications/', { method: 'POST', body: JSON.stringify(n) }),
    markAsRead: async (id, personId) => await fetchAPI(`/notifications/${id}/read`, { method: 'POST' }),
    isRead: (n, personId) => (n.read_by || []).includes(personId),
    addNoticeResponse: async (r) => await fetchAPI('/notifications/responses/', { method: 'POST', body: JSON.stringify(r) }),
    getResponsesForNotice: async (id) => await fetchAPI(`/notifications/${id}/responses`),
    getMyResponse: async (noticeId, personId) => {
      const responses = await fetchAPI(`/notifications/${noticeId}/responses`);
      return responses.find(r => r.person_id === personId);
    },
    
    // Routines
    getRoutines: async () => await fetchAPI('/routines/'),
    addRoutine: async (r) => await fetchAPI('/routines/', { method: 'POST', body: JSON.stringify(r) }),
    getRoutinesByStudent: async (id) => await fetchAPI(`/routines/student/${id}`),
    hasRoutineTodayForStudent: async (id) => {
      try {
        await fetchAPI(`/routines/today/${id}`);
        return true;
      } catch { return false; }
    },
    
    // Agenda
    getAgenda: async () => await fetchAPI('/agenda/'),
    getAgendaForWeek: async (cls, week) => {
      const all = await fetchAPI('/agenda/');
      return all.filter(a => (!cls || a.class === cls) && week.includes(a.date));
    },
    setAgendaWeek: async (cls, week, items) => await fetchAPI(`/agenda/week/${cls}`, { method: 'POST', body: JSON.stringify(items) }),
    
    // Cardapio
    getCardapio: async () => await fetchAPI('/cardapio/'),
    
    // Calendar
    getSchoolCalendar: async () => await fetchAPI('/calendar/school'),
    setSchoolCalendar: async (cal) => await fetchAPI('/calendar/school', { method: 'PUT', body: JSON.stringify(cal) }),
    isSchoolDay: async (iso) => {
      const data = await fetchAPI(`/calendar/is-school-day/${iso}`);
      return data.is_school_day;
    },
    setSchoolCalendarOverride: async (iso, has) => {
      const cal = await fetchAPI('/calendar/school');
      cal.overrides = cal.overrides || {};
      cal.overrides[iso] = has;
      await fetchAPI('/calendar/school', { method: 'PUT', body: JSON.stringify(cal) });
    },
    getCalendarAccess: async (role) => {
      const cal = await fetchAPI('/calendar/school');
      return role === 'parent' ? cal.access_parent : cal.access_teacher;
    },
    setCalendarAccess: async (role, level) => {
      const cal = await fetchAPI('/calendar/school');
      if (role === 'parent') cal.access_parent = level; else cal.access_teacher = level;
      await fetchAPI('/calendar/school', { method: 'PUT', body: JSON.stringify(cal) });
    },
    getEvents: async () => await fetchAPI('/calendar/events'),
    addEvent: async (ev) => await fetchAPI('/calendar/events', { method: 'POST', body: JSON.stringify(ev) }),
    removeEvent: async (id) => await fetchAPI(`/calendar/events/${id}`, { method: 'DELETE' }),
    
    // Messages
    getMessages: async () => await fetchAPI('/messages/'),
    addMessage: async (m) => await fetchAPI('/messages/', { method: 'POST', body: JSON.stringify(m) }),
    markMessageAsRead: async (id) => await fetchAPI(`/messages/${id}/read`, { method: 'POST' })
  };
})();
