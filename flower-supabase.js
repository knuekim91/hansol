function makeFlowerSupabase(endpoint, apiKey) {
  const key = 'hansol.flower.supabase';
  const read = () => JSON.parse(sessionStorage.getItem(key) || 'null');
  const save = value => value ? sessionStorage.setItem(key, JSON.stringify(value)) : sessionStorage.removeItem(key);
  const json = (body, status=200) => new Response(JSON.stringify(body), {status});
  function remote(path, options={}, token) {
    const headers = new Headers(options.headers);
    headers.set('apikey', apiKey);
    if(token) headers.set('Authorization', 'Bearer '+token);
    return fetch(new URL(path,endpoint), {...options,headers,cache:'no-store'});
  }
  const post = (body, headers={}) => ({method:'POST',headers:{'Content-Type':'application/json',...headers},body:JSON.stringify(body)});
  let renewal;
  async function session() {
    const previous=read();
    if(!previous || previous.expires_at>Date.now()/1000+30) return previous;
    renewal ??= (async()=>{
      const res=await remote('/auth/v1/token?grant_type=refresh_token',post({refresh_token:previous.refresh_token}));
      if(res.status===400 || res.status===401) { save(null); return null; }
      if(!res.ok) throw new Error('로그인 연결을 확인해 주세요.');
      const next=await res.json(); save(next); return next;
    })().finally(()=>{renewal=null;});
    return renewal;
  }
  async function login(id,password) {
    const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(id.trim().normalize('NFC')));
    const email=Array.from(new Uint8Array(digest),byte=>byte.toString(16).padStart(2,'0')).join('')+'@hansol.invalid';
    const res=await remote('/auth/v1/token?grant_type=password',post({email,password}));
    if(!res.ok) throw new Error('이름 또는 비밀번호를 확인해 주세요.');
    save(await res.json());
  }
  const lessonsOf = (rows,id) => ({lessons:Object.fromEntries(rows.filter(r=>r.student===id).map(r=>[r.lesson,r.record]))});
  async function request(path,options={}) {
    const auth=await session();
    if(!auth) return json({error:'다시 로그인해 주세요.'},401);
    const uid=auth.user.id;
    const fetchApi=(path, options)=>remote(path,options,auth.access_token);
    const rest=(table,query='')=>fetchApi('/rest/v1/'+table+'?'+query);
    const upsert=(table,body)=>fetchApi('/rest/v1/'+table+'?on_conflict=student,lesson',post(body,{Prefer:'resolution=merge-duplicates'}));
    if(path==='/api/logout') {
      const res=await fetchApi('/auth/v1/logout?scope=local',{method:'POST'});
      if(res.ok) save(null);
      return res;
    }
    if(path==='/api/me'||path==='/api/students') {
      const personal=path==='/api/me';
      const [people,progress,recordings]=await Promise.all([
        rest('flower_profiles',personal?'id=eq.'+uid:'role=eq.student&order=name'),
        rest('flower_progress',personal?'student=eq.'+uid:''),
        personal?null:rest('flower_recordings')
      ]);
      for(const res of [people,progress,recordings]) if(res&&!res.ok) return res;
      const rows=await progress.json();
      const profiles=await people.json();
      if(personal) return profiles[0]?json({...profiles[0],progress:lessonsOf(rows,uid)}):json({},403);
      const audio=await recordings.json();
      return json(profiles.map(person=>({...person,progress:lessonsOf(rows,person.id),recordings:audio.filter(r=>r.student===person.id).map(r=>({lesson:r.lesson,submitted:Date.parse(r.submitted)/1000}))})));
    }
    const write=path.match(/^\/api\/(progress|recording)\/([1-9]|1[0-6])$/);
    if(write&&options.method==='POST') {
      const lesson=Number(write[2]);
      if(schedule.mode!=='preview' && schedule.dates[lesson-1]>localDate()) return json({error:'예정일에 열려요.'},403);
      if(write[1]==='progress') return upsert('flower_progress',{student:uid,lesson,record:JSON.parse(options.body)});
      const mime=new Headers(options.headers).get('Content-Type')?.split(';')[0];
      const upload=await fetchApi('/storage/v1/object/flower-recordings/'+uid+'/'+lesson,{method:'POST',headers:{'Content-Type':mime,'x-upsert':'true'},body:options.body});
      return upload.ok?upsert('flower_recordings',{student:uid,lesson,submitted:new Date().toISOString()}):upload;
    }
    const audio=path.match(/^\/api\/recordings\/([a-f0-9-]{36})\/([1-9]|1[0-6])$/);
    if(audio) return fetchApi('/storage/v1/object/authenticated/flower-recordings/'+audio[1]+'/'+audio[2]);
    return json({error:'요청을 찾을 수 없어요.'},404);
  }
  async function restore() {
    if(!read()) return null;
    const res=await request('/api/me');
    if(res.status===401 || res.status===403) { save(null); return null; }
    if(!res.ok) throw new Error('로그인 상태를 확인하지 못했어요.');
    return res.json();
  }
  return {active:true,request,restore,login,forget:()=>save(null),get signedIn(){return Boolean(read());}};
}
