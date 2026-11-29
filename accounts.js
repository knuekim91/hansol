const status = document.querySelector('#portal-status');
const login = document.querySelector('#login');

async function post(path, value) {
  const response = await fetch(path, {
    method:'POST', headers:{'X-Flower-Pilot':'1','Content-Type':'application/json'},
    body:JSON.stringify(value)
  });
  const data = await response.json();
  if(!response.ok) throw new Error(data.error);
  return data;
}

async function openPortal() {
  const response = await fetch('/api/me');
  if(!response.ok) return;
  const account = await response.json();
  if(account.role==='student') { location.replace('/student#home'); return; }
  location.replace('/classroom#home');
}

async function enableLocalNamePicker() {
  const response=await fetch('/api/local-roster');
  if(!response.ok) return;
  const students=await response.json();
  const select=document.createElement('select');
  select.name='id';
  select.required=true;
  select.add(new Option('내 이름을 골라요',''));
  for(const student of students) {
    select.add(new Option('3학년 '+student.room+'반 · '+student.name,student.id));
  }
  const label=login.elements.id.closest('label');
  label.replaceChildren(document.createTextNode('이름 선택 '),select);
  login.elements.password.inputMode='numeric';
  login.elements.password.maxLength=4;
  document.querySelector('#signin .page-title p').textContent='이 컴퓨터에서 이름 선택과 학생 로그인을 확인해요. 테스트 소리만 녹음해 주세요.';
}
login.addEventListener('submit',async event=>{
  event.preventDefault();
  const submit=login.querySelector('button');
  submit.disabled=true;
  try {
    await post('/api/login',Object.fromEntries(new FormData(login)));
    login.reset();
    status.textContent='';
    await openPortal();
  } catch(error) { status.textContent=error.message; }
  finally { submit.disabled=false; }
});
Promise.all([openPortal(),enableLocalNamePicker()]).catch(()=>{status.textContent='로그인 화면을 연결하지 못했어요.';});
