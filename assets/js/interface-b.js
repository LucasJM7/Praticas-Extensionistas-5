(function() {
  'use strict';
  
  const el = id => document.getElementById(id);
  
  const setupMenu = () => {
    document.querySelectorAll('.ib-menu-item').forEach(item => {
      item.addEventListener('click', () => {
        document.querySelectorAll('.ib-menu-item').forEach(i => i.classList.remove('active'));
        item.classList.add('active');
        const section = item.dataset.section;
        document.querySelectorAll('.ib-section').forEach(s => s.classList.remove('active'));
        document.querySelector(`.ib-section[data-section="${section}"]`)?.classList.add('active');
      });
    });
  };
  
  const initInterfaceB = async () => {
    setupMenu();
  };
  
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initInterfaceB);
  } else {
    initInterfaceB();
  }
})();
