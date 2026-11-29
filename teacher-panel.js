function mountTeacherPanel(existing) {
  if(document.querySelector('.teacher-panel')) return;
  const main=document.querySelector('#app');
  const profile=document.querySelector('#profile').closest('label');
  profile.hidden=true;
  document.querySelector('#student-name').hidden=true;
  document.querySelector('#learning-status-trigger').hidden=true;
  const logout=document.querySelector('#student-logout');
  logout.hidden=false;

  const panel=document.createElement('aside');
  panel.className='teacher-panel panel';
  panel.setAttribute('aria-labelledby','class-heading');
  panel.innerHTML=`
    <div class="teacher-panel-heading"><div><h2 id="class-heading">담당 학생</h2><p id="teacher-name"></p></div>
    <button type="button" class="soft" id="refresh-students">새로 확인</button></div>
    <div id="students"></div><p role="status" id="teacher-status"></p>`;
  const layout=document.createElement('div');
  layout.className='teacher-layout';
  main.before(layout);
  layout.append(main,panel);
  const studentsButton=document.createElement('button');
  studentsButton.type='button';
  studentsButton.className='soft teacher-jump';
  studentsButton.textContent='담당 학생';
  logout.before(studentsButton);
  panel.tabIndex=-1;
  studentsButton.addEventListener('click',()=>{
    panel.scrollIntoView({block:'start'});
    panel.focus({preventScroll:true});
  });

  async function showStudents() {
    const response = await pagesSession.request('/api/students');
    if(response.status===401 || response.status===403) { pagesSession.forget(); location.replace(logoutHome); return; }
    if(!response.ok) throw new Error('학습 기록을 불러오지 못했어요.');
    const records = await response.json();
    const content = records.map(student=>{
      const card = document.createElement('article');
      card.className = 'teacher-student';
      const heading = document.createElement('h3');
      heading.textContent = student.name;
      const summary = document.createElement('p');
      const progress = Object.fromEntries(Object.entries(student.progress.lessons || {}).filter(([,entry])=>entry.course===courseId));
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
        const title=document.createElement('h4');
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
          const path='/api/recordings/'+encodeURIComponent(student.id)+'/'+number;
          audio.setAttribute('aria-label',student.name+'의 '+number+'차시 녹음');
          if(pagesSession.active) {
            const play=document.createElement('button');
            play.type='button';
            play.className='soft';
            play.textContent='녹음 듣기';
            audio.hidden=true;
            play.addEventListener('click',async()=>{
              play.disabled=true;
              try {
                const response=await pagesSession.request(path);
                if(!response.ok) throw new Error();
                const objectURL=URL.createObjectURL(await response.blob());
                if(!audio.isConnected) { URL.revokeObjectURL(objectURL); return; }
                audio.src=objectURL;
                audio.hidden=false;
                play.hidden=true;
                audio.play().catch(()=>{});
              } catch {
                play.textContent='녹음 다시 불러오기';
              } finally { play.disabled=false; }
            });
            row.append(date,play,audio);
          } else {
            audio.src=path;
            row.append(date,audio);
          }
        }
        card.append(row);
      });
      return card;
    });
    panel.querySelectorAll('audio[src^="blob:"]').forEach(audio=>{audio.pause();URL.revokeObjectURL(audio.src);});
    panel.querySelector('#students').replaceChildren(...content);
  }

  async function openClassroom() {
    const response=existing ? null : await pagesSession.request('/api/me');
    const account=existing || (response.ok ? await response.json() : null);
    if(account?.role!=='teacher') { pagesSession.forget(); location.replace(logoutHome); return; }
    panel.querySelector('#class-heading').textContent='3학년 '+account.room+'반 담당 학생';
    panel.querySelector('#teacher-name').textContent=account.name+' 선생님';
    await showStudents();
  }
  function reportFailure() {
    panel.querySelector('#teacher-status').textContent='학습 기록을 불러오지 못했어요. 새로 확인을 눌러 주세요.';
  }
  panel.querySelector('#refresh-students').addEventListener('click',()=>{
    panel.querySelector('#teacher-status').textContent='';
    showStudents().catch(reportFailure);
  });
  logout.addEventListener('click',async()=>{
    try {
      await accountPost('/api/logout','{}');
      pagesSession.forget();
      location.replace(logoutHome);
    } catch {
      panel.querySelector('#teacher-status').textContent='로그아웃을 다시 시도해 주세요.';
    }
  });
  openClassroom().catch(reportFailure);
}

if(location.pathname==='/classroom') mountTeacherPanel();
