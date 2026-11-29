if (location.hostname === 'knuekim91.github.io' && location.pathname.startsWith('/hansol/')) {
  document.querySelector('#profile').closest('label').hidden = true;
  const main = document.querySelector('#app');
  const template = document.querySelector('#pages-login');
  const notices = {
    invalid: '실명과 비밀번호를 다시 확인해 주세요.',
    wait: '잠시 뒤 다시 로그인해 주세요.'
  };
  function placeLogin() {
    const hero = main.querySelector('.hero');
    if (!hero || hero.querySelector('.hero-login')) return;
    hero.classList.add('hero-with-login');
    hero.append(template.content.cloneNode(true));
    const key = new URLSearchParams(location.search).get('login');
    if (Object.hasOwn(notices,key)) {
      const status = hero.querySelector('.login-message');
      status.textContent = notices[key];
      status.hidden = false;
    }
  }
  new MutationObserver(placeLogin).observe(main, {childList:true});
  placeLogin();
}
