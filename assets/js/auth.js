const CrecheNowAuth = (() => {
  const rolePage = role => ({ parent: 'dashboard-parent.html', secretary: 'dashboard-staff.html', teacher: 'dashboard-teacher.html' }[role] || 'index.html');
  
  return {
    init: async () => { 
      const s = await CrecheNowStorage.getSession(); 
      if (s && (location.pathname.endsWith('index.html') || location.pathname.endsWith('/'))) 
        location.href = CrecheNowConfig.BASE_PATH + rolePage(s.role); 
    },
    
    login: async (email, senha, lgpd) => {
      if (!lgpd) return { success: false, msg: 'Aceite a política de privacidade.' };
      try {
        console.log('Tentando login em:', `${CrecheNowConfig.API_BASE}/login`);
        const res = await fetch(`${CrecheNowConfig.API_BASE}/login`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email, senha })
        });
        console.log('Status da resposta:', res.status);
        if (!res.ok) {
          const err = await res.json().catch(() => ({}));
          return { success: false, msg: err.detail || 'Credenciais inválidas.' };
        }
        const data = await res.json();
        console.log('Login bem-sucedido:', data);
        await CrecheNowStorage.setSession({
          token: data.token,
          personId: data.person_id,
          role: data.role,
          name: data.name,
          email,
          class: data.class_,
          isJunior: data.is_junior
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
      if (!s && !location.pathname.endsWith('index.html')) 
        location.href = CrecheNowConfig.BASE_PATH + 'index.html'; 
    },
    
    canManagePeople: async () => { 
      const s = await CrecheNowStorage.getSession(); 
      return !!s && s.role === 'secretary' && !s.isJunior; 
    }
  };
})();
