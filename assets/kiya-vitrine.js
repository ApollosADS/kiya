(() => {
  const preferenceKey = 'kiya-vitrine-theme';
  const localFile = location.protocol === 'file:';
  const isTheme = (value) => value === 'light' || value === 'dark';
  const localTheme = new URLSearchParams(location.search).get('theme');

  function storedTheme() {
    try {
      return localStorage.getItem(preferenceKey);
    } catch {
      return null;
    }
  }

  function saveTheme(theme) {
    try {
      localStorage.setItem(preferenceKey, theme);
    } catch {
      // Some browsers block persistent storage for local files.
    }
  }

  function applyTheme(theme) {
    const dark = theme === 'dark';
    document.documentElement.dataset.theme = dark ? 'dark' : 'light';
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? '#111111' : '#FFFFFF');
    document.querySelector('.theme-toggle')?.setAttribute('aria-pressed', String(dark));
  }

  function passThemeToLocalPages(theme) {
    if (!localFile || !isTheme(theme)) return;
    // File URLs can have separate storage for each page.
    const vitrinePath = /\/(?:site_web_kiya_[^/]+\/code\.html|web-(?:home|solutions-pricing|partners-couriers|tracking)\/[^/]+\.html)$/i;
    for (const link of document.querySelectorAll('a[href]')) {
      const href = link.getAttribute('href');
      if (href.startsWith('#')) continue;
      const destination = new URL(link.href);
      if (destination.protocol !== 'file:' || !vitrinePath.test(destination.pathname)) continue;
      destination.searchParams.set('theme', theme);
      // Keep relative addresses portable when the presentation folder is moved.
      const path = href.split(/[?#]/, 1)[0];
      link.setAttribute('href', path + destination.search + destination.hash);
    }
  }

  function initialize() {
    const themeToggle = document.querySelector('.theme-toggle');
    if (themeToggle) {
      themeToggle.hidden = false;
      themeToggle.setAttribute('aria-pressed', String(theme === 'dark'));
      themeToggle.addEventListener('click', () => {
        theme = theme === 'dark' ? 'light' : 'dark';
        applyTheme(theme);
        saveTheme(theme);
        if (localFile) {
          try {
            history.replaceState({ ...history.state, kiyaTheme: theme }, '');
          } catch {
            // The theme still applies to this page and its local links.
          }
        }
        passThemeToLocalPages(theme);
      });
    }
    passThemeToLocalPages(savedChoice);

    const menuToggle = document.querySelector('.site-bar .menu-toggle');
    const navigation = menuToggle && document.getElementById(menuToggle.getAttribute('aria-controls'));
    if (!navigation) return;
    const mobile = window.matchMedia('(max-width: 850px)');
    menuToggle.hidden = false;
    navigation.dataset.collapsible = '';

    function setMenu(open) {
      navigation.toggleAttribute('data-open', open);
      menuToggle.setAttribute('aria-expanded', String(open));
      menuToggle.textContent = open ? 'Fermer' : 'Menu';
    }

    menuToggle.addEventListener('click', () => setMenu(menuToggle.getAttribute('aria-expanded') !== 'true'));
    navigation.addEventListener('click', (event) => {
      if (event.target.closest('a') && mobile.matches) setMenu(false);
    });
    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && menuToggle.getAttribute('aria-expanded') === 'true') {
        setMenu(false);
        menuToggle.focus();
      }
    });
    mobile.addEventListener('change', () => setMenu(false));
  }

  const fileTheme = history.state?.kiyaTheme ?? localTheme;
  const savedChoice = localFile && isTheme(fileTheme) ? fileTheme : storedTheme();
  let theme = isTheme(savedChoice) ? savedChoice : 'light';
  applyTheme(theme);
  if (localFile && isTheme(fileTheme)) saveTheme(theme);
  document.addEventListener('DOMContentLoaded', initialize, { once: true });
})();
