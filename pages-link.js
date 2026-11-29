if (location.hostname === 'knuekim91.github.io' && location.pathname.startsWith('/hansol/')) {
  document.querySelector('#profile').closest('label').hidden = true;
  const main = document.querySelector('#app');
  const template = document.querySelector('#pages-login');
  function placeLogin() {
    const hero = main.querySelector('.hero');
    if (!hero || pagesSession.signedIn || hero.querySelector('.hero-login')) return;
    hero.classList.add('hero-with-login');
    hero.append(template.content.cloneNode(true));
    const form=hero.querySelector('form');
    const status=hero.querySelector('.login-message');
    const submit=form.querySelector('button');
    form.addEventListener('submit',async event=>{
      event.preventDefault();
      submit.disabled=true;
      status.hidden=true;
      try {
        const values=new FormData(form);
        await pagesSession.login(values.get('id'),values.get('password'));
        history.replaceState(null,'','/hansol/#home');
        location.reload();
      } catch(error) {
        status.textContent=error instanceof TypeError ? '로그인 서버에 연결하지 못했어요. 잠시 뒤 다시 시도해 주세요.' : error.message;
        status.hidden=false;
      } finally { submit.disabled=false; }
    });
  }
  new MutationObserver(placeLogin).observe(main, {childList:true});
  placeLogin();
}
