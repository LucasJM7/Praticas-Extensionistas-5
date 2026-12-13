const CrecheNowAuth = (() => {
  const rolePage = role => {
    const iface = localStorage.getItem('crechenow_interface') || 'A';
    const suffix = iface === 'B' ? '-b' : '';
    const page = { 
      parent: `dashboard-parent${suffix}.html`, 
      secretary: `dashboard-staff${suffix}.html`, 
      teacher: `dashboard-teacher${suffix}.html` 
    }[role] || 'index.html';
    
    console.log('[AUTH] Interface:', iface, '→ Página:', page);
    return page;
  };
  
  const isLoginPage = () => location.pathname.endsWith('index.html') || location.pathname.endsWith('/');
  
  return {
    init: async () => {
      const s = await CrecheNowStorage.getSession();
      if (s && isLoginPage()) {
        const page = rolePage(s.role);
        console.log('[AUTH] Redirecionando para:', page);
        location.href = CrecheNowConfig.BASE_PATH + page;
      }
    },
    
    login: async (email, senha, lgpd) => {
      if (!lgpd) return { success: false, msg: 'Aceite a política de privacidade.' };
      try {
        const res = await fetch(`${CrecheNowConfig.API_BASE}/login`, { 
          method: 'POST', 
          headers: { 'Content-Type': 'application/json' }, 
          body: JSON.stringify({ email, senha }) 
        });
        if (!res.ok) { 
          const err = await res.json().catch(() => ({})); 
          return { success: false, msg: err.detail || 'Credenciais inválidas.' }; 
        }
        const data = await res.json();
        await CrecheNowStorage.setSession({ 
          token: data.token, 
          personId: data.person_id, 
          role: data.role, 
          name: data.name, 
          email, 
          class: data.class_, 
          isJunior: data.is_junior, 
          permissions: data.permissions || null 
        });
        return { success: true };
      } catch (e) { 
        console.error('Erro no login:', e); 
        return { success: false, msg: 'Erro de conexão com o servidor. Tente novamente.' }; 
      }
    },
    
    logout: async () => { 
      await CrecheNowStorage.set('crechenow_session', null); 
      location.href = CrecheNowConfig.BASE_PATH + 'index.html'; 
    },
    
    checkSession: async () => {
      const s = await CrecheNowStorage.getSession();
      if (!s && !isLoginPage()) { 
        location.href = CrecheNowConfig.BASE_PATH + 'index.html'; 
        return false; 
      }
      return true;
    },
    
    canManagePeople: async () => { 
      const s = await CrecheNowStorage.getSession(); 
      return !!s && s.role === 'secretary' && !s.isJunior; 
    }
  };
})();
