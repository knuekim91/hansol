const status = document.querySelector('#portal-status');
const login = document.querySelector('#login');
const classroom = document.querySelector('#classroom');
const logout = document.querySelector('#logout');

async function post(path, value) {
  const response = await fetch(path, {
    method:'POST', headers:{'X-Flower-Pilot':'1','Content-Type':'application/json'},
    body:JSON.stringify(value)
  });
  const data = await response.json();
  if(!response.ok) throw new Error(data.error);
  return data;
}

async function showStudents() {
  const response = await fetch('/api/students');
  if(!response.ok) { location.reload(); return; }
  const records = await response.json();
  const content = records.map(student=>{
    const card = document.createElement('article');
    card.className = 'panel';
    const heading = document.createElement('h2');
    heading.textContent = student.name;
    const summary = document.createElement('p');
    const progress = student.progress.lessons || (student.progress.done ? {1:student.progress} : {});
    const recordings = new Map(student.recordings.map(item=>[item.lesson,item.submitted]));
    const completed = Object.values(progress).filter(record=>record.finished).length;
    summary.textContent = '완료 '+completed+' / '+lessons.length+'차시 · 녹음 제출 '+recordings.size+'차시';
    card.append(heading,summary);
    lessons.forEach((item,index)=>{
      const number=index+1;
      const record=progress[number];
      const submitted=recordings.get(number);
      if(!record && !submitted) return;
      const row=document.createElement('section');
      row.className='student-lesson';
      const title=document.createElement('h3');
      title.textContent=number+'차시 · '+item.title;
      const stats=document.createElement('p');
      stats.textContent='진도 '+(record?.done?.length || 0)+' / 4단계 · 복습할 문제 '+Object.keys(record?.mistakes || {}).length+'개';
      row.append(title,stats);
      if(submitted) {
        const date=document.createElement('p');
        date.textContent='녹음 제출 · '+new Date(submitted*1000).toLocaleString('ko-KR');
        const audio=document.createElement('audio');
        audio.controls=true;
        audio.preload='none';
        audio.src='/api/recordings/'+encodeURIComponent(student.id)+'/'+number;
        audio.setAttribute('aria-label',student.name+'의 '+number+'차시 녹음');
        row.append(date,audio);
      }
      card.append(row);
    });
    return card;
  });
  document.querySelector('#students').replaceChildren(...content);
}

async function openPortal() {
  const response = await fetch('/api/me');
  if(!response.ok) return;
  const account = await response.json();
  if(account.role==='student') { location.replace('/student#home'); return; }
  document.querySelector('#signin').hidden = true;
  classroom.hidden = false;
  logout.hidden = false;
  document.querySelector('#class-heading').textContent = '3학년 '+account.room+'반 · '+account.name+' 선생님';
  await showStudents();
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
logout.addEventListener('click',async()=>{
  try { await post('/api/logout',{}); location.reload(); }
  catch(error) { status.textContent=error.message; }
});
document.querySelector('#refresh').addEventListener('click',()=>showStudents().catch(()=>{status.textContent='학습 기록을 불러오지 못했어요.';}));
openPortal().catch(()=>{status.textContent='로그인 화면을 연결하지 못했어요.';});
