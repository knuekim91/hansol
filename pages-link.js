if (location.hostname === 'knuekim91.github.io' && location.pathname.startsWith('/hansol/')) {
  const login = document.querySelector('#pages-login');
  login.hidden = false;
  if (!location.hash || location.hash === '#') {
    location.replace(login.querySelector('a').href);
  }
}
