const pagesSession = (() => {
  const endpoint = document.querySelector('meta[name="flower-api"]')?.content;
  const active = Boolean(endpoint && location.hostname === 'knuekim91.github.io' && location.pathname.startsWith('/hansol/'));
  const publishable = document.querySelector('meta[name="flower-publishable-key"]')?.content;
  if(active && publishable) return makeFlowerSupabase(endpoint,publishable);
  const key = 'hansol.flower.session';
  const storage = active ? sessionStorage : null;

  function request(path, options={}) {
    if(!active) return fetch(path,options);
    const headers=new Headers(options.headers);
    const token=storage.getItem(key);
    if(token) headers.set('Authorization','Bearer '+token);
    return fetch(new URL(path,endpoint),{...options,headers,credentials:'omit',cache:'no-store'});
  }

  async function restore() {
    if(!active || !storage.getItem(key)) return null;
    const response=await request('/api/me');
    if(response.status===401) { storage.removeItem(key); return null; }
    if(!response.ok) throw new Error('로그인 상태를 확인하지 못했어요.');
    return response.json();
  }

  async function login(id,password) {
    const response=await request('/api/login',{
      method:'POST', headers:{'Content-Type':'application/json','X-Flower-Pilot':'1'},
      body:JSON.stringify({id,password})
    });
    const body=await response.json();
    if(!response.ok || !body.token) throw new Error(body.error || '로그인할 수 없어요.');
    storage.setItem(key,body.token);
  }

  function forget() {
    if(active) storage.removeItem(key);
  }

  return {active, request, restore, login, forget, get signedIn(){return Boolean(storage?.getItem(key));}};
})();
