const app = document.querySelector('#app');
const profileSelect = document.querySelector('#profile');
const prefix = 'flower-path-v1:';
let lessonId=1;
const currentLesson = () => lessons[lessonId-1];
const routes = ['home','map','dictionary','review','garden','learn'];
const memory = new Map();
let storageFailed = false;
let profile = read('profile') === 'bear' ? 'bear' : 'rabbit';
let route = 'home';
let step = 0;
let reviewResolved = new Set();
let audioGeneration = 0;
let microphone = null;
let recordingURL = '';
let recordingPending = false;
let recordingTimer;
let narration;
let accountMode = location.pathname==='/student';
let teacherSignedIn = false;
const logoutHome = pagesSession.active || location.hostname.endsWith('.trycloudflare.com') ? 'https://knuekim91.github.io/hansol/' : '/';
let accountProgress = null;
let recordingBlob = null;
let submitting = false;
let submitted = false;
let saving = Promise.resolve();

async function accountPost(path, body, type='application/json') {
  const response = await pagesSession.request(path,{method:'POST',headers:{'Content-Type':type,'X-Flower-Pilot':'1'},body});
  if(!response.ok) throw new Error((await response.json()).error);
}


function read(key) {
  if(storageFailed && memory.has(key)) return memory.get(key);
  try { return JSON.parse(localStorage.getItem(prefix + key)); }
  catch { storageFailed = true; return memory.get(key); }
}

function write(key, value) {
  memory.set(key, value);
  try { localStorage.setItem(prefix + key, JSON.stringify(value)); }
  catch { storageFailed = true; }
}

function records() {
  const stored=accountMode ? accountProgress : read(profile);
  const entries=Object.entries(stored?.lessons || {});
  return Object.fromEntries(entries.filter(([,record])=>record.course===courseId));
}

function progress(id=lessonId) {
  return records()[id] || {version:2,course:courseId,done:[],answers:{},mistakes:{},finished:false};
}

function completedCount() {
  return Object.values(records()).filter(record=>record.finished).length;
}

function lessonLink(screen,id) {
  return '#'+screen+(id===1?'':'/'+id);
}

function update(change) {
  const id=lessonId;
  const all=records();
  const record=progress(id);
  change(record);
  const previous=accountMode ? accountProgress : read(profile);
  const legacy=previous?.archivedLessons || {};
  const older=Object.fromEntries(Object.entries(previous?.lessons || {}).filter(([,item])=>item.course!==courseId));
  if(previous?.done && !previous.lessons) older[1]=previous;
  const saved={lessons:{...all,[id]:record},archivedLessons:{...legacy,...older}};
  if(accountMode) {
    accountProgress=saved;
    const snapshot=JSON.stringify(record);
    saving=saving.then(()=>accountPost('/api/progress/'+id,snapshot))
      .catch(()=>notice('진도를 저장하지 못했어요. 연결을 확인한 뒤 학습을 이어 가요.'));
  } else {
    write(profile,saved);
  }
  return record;
}

const escapeAttribute = value => value.replaceAll('&','&amp;').replaceAll('"','&quot;');
const picture = (id, description='') => '<canvas class="art" data-art="'+id+'" '+(description ? 'role="img" aria-label="'+escapeAttribute(description)+'"' : 'aria-hidden="true"')+'></canvas>';
const button = (label, action, style='soft') => '<button type="button" class="'+style+'" data-action="'+action+'">'+label+'</button>';
const pageTitle = (title, subtitle) => '<div class="page-title"><h1>'+title+'</h1><p>'+subtitle+'</p></div>';

const dateParts = new Intl.DateTimeFormat('en-CA',{
  timeZone:'Asia/Seoul',year:'numeric',month:'2-digit',day:'2-digit'
});
const dateLabel = new Intl.DateTimeFormat('ko-KR',{
  timeZone:'Asia/Seoul',month:'long',day:'numeric',weekday:'short'
});

function localDate(now=new Date()) {
  const parts=Object.fromEntries(dateParts.formatToParts(now).map(({type,value})=>[type,value]));
  return [parts.year,parts.month,parts.day].join('-');
}

function lessonOpen(id) {
  return schedule.mode==='preview' || schedule.dates[id-1]<=localDate();
}

function scheduledDate(id) {
  return dateLabel.format(new Date(schedule.dates[id-1]+'T00:00:00+09:00'));
}

function lockedLesson() {
  return pageTitle(lessonId+'차시 · '+currentLesson().title,scheduledDate(lessonId)+'에 열려요.')+
    '<div class="panel"><a class="primary" href="#map">학습 지도 보기 →</a></div>';
}

function nextLesson(all=records()) {
  const available=lessons.filter((_,i)=>lessonOpen(i+1)).length;
  return lessons.findIndex((_,i)=>i<available && !all[i+1]?.finished)+1 || available;
}

function home() {
  const canStart=!pagesSession.active || accountMode || teacherSignedIn;
  const next=nextLesson();
  const p=progress(next);
  return `
    <section class="hero">
      <div class="hero-copy">
        <p class="eyebrow school-label"><span class="year-badge"><strong>2027</strong>년</span> <span>한솔초등학교 3학년 한국어 문해력</span></p>
        <h1>매일 15분,<br><em>우리말 꽃길</em></h1>
        <p class="intro">그림을 보고, 소리 내어 읽고,<br>새로 배운 낱말로 나만의 꽃을 피워요.</p>
        ${!canStart?'':next?`<a class="primary" href="${lessonLink('learn',next)}">${next}차시 ${p.finished ? '다시 보기' : p.done.length || Object.keys(p.answers).length ? '이어서 하기' : '학습 시작'} <span aria-hidden="true">→</span></a>`:'<a class="primary" href="#map">학습 일정 보기 →</a>'}
        <p class="hero-meta">${next?`${next}차시 · ${lessons[next-1].title} <span>•</span> 15~20분`:`1차시는 ${scheduledDate(1)}에 열려요.`}</p>
      </div>
      ${picture('hero')}
    </section>`;
}

const learningStatus=document.querySelector('#learning-status');
const statusButton=document.querySelector('#learning-status-trigger');

function openLearningStatus() {
  const all=records();
  const next=nextLesson(all);
  const current=progress(next);
  const complete=completedCount();
  const wrong=Object.values(all).reduce((total,record)=>total+Object.keys(record.mistakes).length,0);
  const firstReview=lessons.findIndex((_,i)=>lessonOpen(i+1) && Object.keys(all[i+1]?.mistakes || {}).length)+1 || next || 1;
  learningStatus.querySelector('#learning-status-summary').innerHTML=`
    <dl class="learning-stats">
      <div><dt>이번 차시 진도</dt><dd><progress aria-hidden="true" value="${current.done.length}" max="${steps.length}"></progress><span>${current.done.length} / ${steps.length}단계</span></dd></div>
      <div><dt>완료한 차시</dt><dd><progress aria-hidden="true" value="${complete}" max="${lessons.length}"></progress><span>${complete} / ${lessons.length}차시</span></dd></div>
      <div><dt>모은 꽃</dt><dd><span>${complete}송이</span></dd></div>
    </dl>
    <div class="status-links"><a class="soft" href="#map">학습 지도</a><a class="soft" href="#garden">꽃 정원</a><a class="soft" href="${lessonLink('review',firstReview)}">오답 복습 ${wrong}개</a></div>`;
  learningStatus.showModal();
}

statusButton.addEventListener('click',openLearningStatus);
document.querySelector('#close-learning-status').addEventListener('click',()=>learningStatus.close());
learningStatus.addEventListener('click',event=>{
  if(event.target.closest('a')) learningStatus.close();
});

function map() {
  return pageTitle('전체 학습 지도','4주 동안 16차시의 낱말을 만나요. '+(schedule.mode==='preview'?'제작 중에는 날짜와 관계없이 모든 차시를 열 수 있어요.':'예정일이 된 차시를 열 수 있어요. 지난 차시도 다시 학습할 수 있어요.')) +
    roadmap.map(([theme,...titles],week)=>`
      <section class="map-week"><h2><span class="tag">${week+1}주차</span> ${theme}</h2>
      <div class="map-grid">${titles.map((title,i)=>{
        const id=week*4+i+1;
        const details='<div class="map-top"><span class="map-number">'+String(id).padStart(2,'0')+'</span><span class="genre-tag">'+lessons[id-1].genre+'</span></div><strong>'+title+'</strong><span class="lesson-date">'+scheduledDate(id)+'</span>';
        if(!lessonOpen(id)) return '<div class="map-item" aria-disabled="true">'+details+'<small>예정일에 열려요</small></div>';
        const p=progress(id);
        const label=p.finished?'다시 보기 →':p.done.length?'이어서 하기':'학습 열기 →';
        return '<a href="'+lessonLink('learn',id)+'" class="map-item open'+(p.finished?' completed':'')+'">'+details+'<div class="map-footer"><small>'+label+'</small>'+(p.finished?'<span class="completion-tape">학습 완료</span>':'')+'</div></a>';
      }).join('')}</div></section>`).join('');
}

function photoFigure(photo) {
  return photo ? `<figure class="question-photo"><img src="${photo.src}" alt="${escapeAttribute(photo.alt)}" width="${photo.width}" height="${photo.height}" loading="lazy" decoding="async"><figcaption aria-hidden="true">${photo.alt}</figcaption></figure>` : '';
}

function wordCard(word,i) {
  const extraPhotos=[firstLessonWordPhotos,secondLessonWordPhotos][lessonId-1];
  const photo=currentLesson().quizzes[0][i]?.photo || extraPhotos?.[word[0]];
  return `<article class="word-card">${photoFigure(photo)}<div class="word-body">
    <h2>${word[0]}</h2><p>${word[1]}</p><p class="example">${word[2]}</p>${button('♪ 낱말과 예문 듣기','word-'+i)}</div></article>`;
}

function itemBlocks(items, kind, sequential=false) {
  const chosen=items.findIndex(item=>!item.status);
  const selected=chosen<0 ? 0 : chosen;
  const wordLesson=kind==='word' && sequential;
  const navigation=`<div class="item-deck-nav">
      <button class="soft" type="button" data-block-move="-1" ${selected===0?'disabled':''}>← 이전 ${kind==='word'?'낱말':'문제'}</button>
      <span class="item-counter" aria-live="polite">${selected+1} / ${items.length}</span>
      <button class="soft" type="button" data-block-move="1" ${selected===items.length-1?'disabled':''}>다음 ${kind==='word'?'낱말':'문제'} →</button>
    </div>`;
  return `<section class="item-deck item-deck-${kind}" ${sequential?'data-sequential':''} aria-label="${kind==='word'?'낱말 목록':'문제 목록'}">
    ${wordLesson?navigation:''}
    <div class="item-blocks" ${wordLesson?'hidden':''}>${items.map((item,i)=>`
      <button type="button" class="item-block" data-open-block="${i}" aria-pressed="${i===selected}" aria-controls="block-panel-${i}" ${sequential && chosen>=0 && i>chosen?'disabled':''} ${item.status?'data-result="'+item.status+'"':''}>
        <span class="block-label">${item.label}</span>${kind==='question'?'<span class="block-status">'+(item.status || '풀어 보기')+'</span>':''}
      </button>`).join('')}</div>
    ${items.map((item,i)=>`<div class="item-panel" id="block-panel-${i}" data-block-panel="${i}" tabindex="-1" ${i===selected?'':'hidden'}>${item.content}</div>`).join('')}
    ${wordLesson?'':navigation}
  </section>`;
}

function wordBlocks(words, record) {
  const seen=record?.seenWords || [];
  return itemBlocks(words.map((word,i)=>({
    label:word[0], status:record && (record.done.includes(0) || seen.includes(i))?'읽음':'',
    content:wordCard(word,i)
  })),'word',Boolean(record));
}

function questionBlocks(questions, record, reviewing=false) {
  return itemBlocks(questions.map((q,i)=>{
    const answer=record.answers[q.id];
    const resolved=reviewing && reviewResolved.has(q.id);
    const status=reviewing ? (resolved?'복습 완료':'') : answer ? (answer.correct?'정답':'오답') : '';
    return {label:(i+1)+'번',status,content:resolved
      ? '<div class="panel resolved"><h3>'+(i+1)+'. '+q.prompt+'</h3><p class="good">복습 완료 ✓</p></div>'
      : quiz(q,i,record,reviewing)};
  }),'question',!reviewing);
}

function refreshBlockLocks(deck) {
  const controls=[...deck.querySelectorAll('[data-open-block]')];
  const selected=controls.findIndex(button=>button.getAttribute('aria-pressed')==='true');
  const next=deck.hasAttribute('data-sequential')?controls.findIndex(button=>!button.dataset.result):-1;
  controls.forEach((button,i)=>{button.disabled=next>=0 && i>next;});
  const forward=deck.querySelector('[data-block-move="1"]');
  forward.disabled=!controls[selected+1] || controls[selected+1].disabled;
  forward.toggleAttribute('data-correct-next',!forward.disabled && controls[selected]?.dataset.result==='정답');
}

function completeStep(record) {
  if(!record.done.includes(step)) record.done.push(step);
  if(record.done.length===steps.length) record.finished=true;
}

function refreshLessonFlow(record) {
  const notice=app.querySelector('#lesson-flow');
  const summary=app.querySelector('[data-action="lesson-summary"]');
  if(!notice || !summary) return;
  const done=record.done.includes(step);
  notice.textContent=record.finished?'이번 차시를 모두 마쳤어요!':
    done?'위 메뉴에서 ‘'+steps[step+1]+'’를 눌러요.':
    step===0?'낱말을 하나씩 열어 봐요.':'답을 확인하면 다음 문제가 열려요.';
  summary.hidden=!record.finished;
  app.querySelectorAll('.steps button').forEach((button,i)=>{
    button.disabled=i>record.done.length;
    button.querySelector('span').textContent=record.done.includes(i)?'✓':i+1;
    button.toggleAttribute('data-next-step',done && !record.finished && i===step+1);
  });
}

function markWordOpened(control) {
  if(!control || route!=='learn' || step!==0 || control.dataset.result) return;
  const index=Number(control.dataset.openBlock);
  const saved=update(record=>{
    record.seenWords=[...(record.seenWords || []),index];
    if(record.seenWords.length===currentLesson().words.length) completeStep(record);
  });
  control.dataset.result='읽음';
  refreshBlockLocks(control.closest('.item-deck'));
  refreshLessonFlow(saved);
}

function selectBlock(control) {
  const deck=control.closest('.item-deck');
  const index=Number(control.dataset.openBlock);
  const tabs=[...deck.querySelectorAll('[data-open-block]')];
  tabs.forEach(tab=>tab.setAttribute('aria-pressed',String(tab===control)));
  const panels=[...deck.querySelectorAll('[data-block-panel]')];
  panels.forEach((panel,i)=>{panel.hidden=i!==index;});
  deck.querySelector('.item-counter').textContent=(index+1)+' / '+panels.length;
  deck.querySelector('[data-block-move="-1"]').disabled=index===0;
  refreshBlockLocks(deck);
  return panels[index];
}

function gardenPhotos(count) {
  if(!count) return '<img class="garden-empty" src="photos/garden-0.webp" alt="꽃이 피기 전의 화단">';
  const photos=Array.from({length:count},(_,i)=>`<img src="photos/garden-${i%4+1}.webp" alt="" decoding="async">`).join('');
  return `<div class="garden-photos" data-blooms="${count}" role="img" aria-label="코스모스 사진 ${count}송이">${photos}</div>`;
}

function garden() {
  const count=completedCount();
  const milestones=lessons.map((item,i)=>progress(i+1).finished?'<li>✿ '+(i+1)+'차시 · '+item.title+'</li>':'').join('');
  return pageTitle('나의 꽃 정원','차시를 마칠 때마다 꽃을 받아요.')+
    `<section class="garden panel">${gardenPhotos(count)}<div><h2>${count?'꽃 '+count+'송이가 피었어요!':'첫 번째 꽃을 기다리고 있어요'}</h2>
    <p class="tag">꽃 ${count}송이</p>
    ${milestones?'<ul class="flowers">'+milestones+'</ul>':'<p>네 가지 활동을 마치면 꽃이 피어요.</p>'}
    <div><a class="primary" href="#map">학습 지도 보기 →</a></div></div></section>`;
}

function lessonPicker(screen) {
  return `<label class="lesson-picker">차시 고르기 <select data-screen="${screen}">${lessons.map((item,i)=>`<option value="${i+1}" ${lessonId===i+1?'selected':''} ${lessonOpen(i+1)?'':'disabled'}>${i+1}차시 · ${item.title}</option>`).join('')}</select></label>`;
}

function dictionary() {
  const item=currentLesson();
  return pageTitle('낱말 사전','차시마다 새로 배운 낱말 여덟 개를 다시 만나요.')+
    lessonPicker('dictionary')+wordBlocks(item.words);
}

function passageText(item) {
  return `<div class="passage-meta"><span class="genre-tag">${item.genre}</span><span>${item.passage.length}문장</span></div><h2>${item.passageTitle}</h2><div class="passage-lines">${item.passage.map(line=>'<p>'+line+'</p>').join('')}</div>`;
}

function answerLocked(q, answer) {
  return Boolean(answer && (q.options || answer.correct));
}

function writtenHint(q) {
  const initials='ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ';
  const clue=Array.from(q.answer.normalize('NFC'),letter=>{
    const code=letter.codePointAt(0);
    return code>=0xac00 && code<=0xd7a3 ? initials[Math.floor((code-0xac00)/588)] : letter;
  }).join('');
  const example=q.hint.includes(q.answer) ? q.hint.replaceAll(q.answer,'____') : '';
  return `<p id="hint-${q.id}" class="written-hint" hidden><strong>초성</strong> ${clue}${example?`<br><strong>예문</strong> ${example}`:''}</p>`;
}

function quiz(q, index, record, reviewing=false) {
  const answer = !reviewing && record.answers[q.id];
  const locked=answerLocked(q,answer);
  const vocabulary=q.id.startsWith("v");
  return `<form class="question panel${vocabulary?" vocab-question":""}" data-question="${q.id}" data-review="${reviewing}" novalidate>
    <h3>${index+1}. ${q.instruction || q.prompt}</h3>
    ${q.instruction?'<p class="spelling-clue">'+q.prompt+'</p>':''}
    ${photoFigure(q.photo)}
    <div class="question-actions">${q.options ? `<fieldset><legend class="sr">알맞은 답 고르기</legend>${q.options.map((option,i)=>`<label class="option"><input type="radio" name="answer" value="${i}" ${answer?.value===option?'checked':''} ${locked?'disabled':''}><span>${option}</span></label>`).join('')}</fieldset>` :
    `<label class="write">답으로 쓸 낱말 <input name="answer" type="text" maxlength="24" autocomplete="off" spellcheck="false" ${locked?'disabled':''}></label>`}
    <button class="${vocabulary?"primary":"soft"}" type="submit" ${locked?'disabled':''}>정답 확인</button>
    ${q.options?'':`<button type="button" class="soft" data-hint-toggle aria-expanded="false" aria-controls="hint-${q.id}">힌트 보기</button>`}</div>
    ${q.options?'':writtenHint(q)}
    <div class="feedback ${answer?(answer.correct?'good':'retry'):''}" role="status">${answer?feedback(q,answer.correct):''}</div></form>`;
}

function celebrateWord() {
  document.querySelector('.word-celebration')?.remove();
  const effect=document.createElement('div');
  effect.className='word-celebration';
  effect.setAttribute('aria-hidden','true');
  effect.innerHTML='<div class="word-celebration-burst"><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i></div><strong>정답이에요!</strong>';
  document.body.append(effect);
  setTimeout(()=>effect.remove(),1450);
}

function feedback(q, correct) {
  if(q.instruction) {
    return `<strong class="answer-result">${correct?'맞았어요!':'틀렸어요.'}</strong><span class="answer-example"><b>예시</b> ${q.hint}</span>${!correct && !q.options?'<span class="answer-example">예시를 보고 다시 써 보세요.</span>':''}`;
  }
  return correct ? '맞았어요! '+q.hint : '정답은 ‘'+q.answer+'’이에요. '+q.hint+' 오답 복습에 담았어요.';
}

function review(p) {
  const item=currentLesson();
  const items = item.quizzes.flat().filter(q=>p.mistakes[q.id] || reviewResolved.has(q.id));
  return pageTitle('오답 복습','어려웠던 문제를 다시 풀어 봐요. 맞히면 오답 목록에서 빠져요.') +
    lessonPicker('review') + (items.some(q=>q.id.startsWith('r'))?'<details class="panel passage"><summary>독해 지문 다시 보기</summary>'+passageText(item)+'</details>':'') +
    (items.length ? questionBlocks(items,p,true) :
      '<div class="panel empty"><h2>복습할 문제가 없어요</h2><p>학습 중 틀린 문제가 여기에 모여요.</p><a class="primary" href="'+lessonLink('learn',lessonId)+'">이 차시로 가기 →</a></div>');
}

function readingRecorder() {
  return `<section class="reading-recorder" aria-labelledby="record-heading">
    <h3 id="record-heading">내 목소리로 글 읽기</h3>
    <p class="audio-note">${accountMode?'마이크를 켜고 읽어 봐요.<br>녹음은 선생님께 제출해요.':'마이크를 켜고 읽어 봐요.<br>이동하면 녹음이 지워져요.'}</p>
    <div class="controls">${button('녹음 시작','record','primary')}${button('녹음 멈추기','stop')}${accountMode?button('담임에게 제출','submit-recording'):''}</div>
    <audio id="playback" controls hidden aria-label="내 목소리 재생"></audio>
  </section>`;
}

function learn(p) {
  const lesson=currentLesson();
  if(step===steps.length) return `<section class="panel celebration"><div class="flower-sparks" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></div>${gardenPhotos(completedCount())}<h1>${lessonId}차시를 마쳤어요!</h1><p>‘${lesson.title}’의 네 가지 활동을 마쳤어요.</p><p class="tag">꽃 1송이</p><div class="controls"><a class="primary" href="#garden">꽃 정원 보기 →</a><a class="soft" href="${lessonLink('review',lessonId)}">오답 복습</a>${lessonId<lessons.length && lessonOpen(lessonId+1)?'<a class="soft" href="'+lessonLink('learn',lessonId+1)+'">다음 차시 →</a>':''}</div></section>`;
  const descriptions = [
    '사진과 쉬운 뜻, 예문으로 낱말을 익혀요.',
    '사진과 뜻을 보고 알맞은 낱말을 골라보세요.',
    '낱말을 바르게 고르고, 직접 써 봐요.',
    '글을 소리 내어 읽어 보고 세 가지 질문에 답해요.'
  ];
  const lastStep = steps.length-1;
  const available = Math.min(p.done.length,lastStep);
  const content = step===0 ? wordBlocks(lesson.words,p) :
    (step===lastStep ? `<article class="panel passage">${passageText(lesson)}${button('♪ 글 전체 듣기','passage')}${readingRecorder()}</article>` : '')+
    questionBlocks(lesson.quizzes[step-1],p);
  return `
    <div class="lesson-heading"><strong>${lessonId}차시 · ${lesson.title}</strong> <span>${scheduledDate(lessonId)}</span></div>
    <ol class="steps" aria-label="학습 단계">${steps.map((name,i)=>`<li><button type="button" data-action="step-${i}" ${i>available?'disabled':''} ${step===i?'aria-current="step"':''}><span>${p.done.includes(i)?'✓':i+1}</span>${name}</button></li>`).join('')}</ol>
    <p class="stage-instruction">${descriptions[step]}</p>
    <p id="lesson-flow" class="lesson-flow" role="status"></p>
    ${content}
    <button type="button" class="primary lesson-summary" data-action="lesson-summary" hidden>학습 완료 보기 ✿</button>`;
}

function render(focus=false) {
  const p = progress();
  profileSelect.value = profile;
  document.querySelectorAll('nav a').forEach(a=>{
    if(a.hash==='#'+route) a.setAttribute('aria-current','page');
    else a.removeAttribute('aria-current');
  });
  const screens = {home,map,garden,review,learn,dictionary};
  const gated=['learn','review','dictionary'].includes(route) && !lessonOpen(lessonId);
  const screen=gated ? lockedLesson : screens[route];
  app.dataset.screen = route;
  app.innerHTML = (storageFailed ? '<p class="warning" role="status">브라우저가 저장을 막고 있어요. 이 창을 닫으면 진도가 사라질 수 있어요.</p>' : '') +
    screen(p) + '<p id="sound-status" class="notice" role="status"></p>';
  app.querySelectorAll('canvas').forEach(drawPicture);
  app.querySelectorAll('.question[data-review="false"] input[type="text"]').forEach(input=>{
    input.value=p.answers[input.form.dataset.question]?.value ?? '';
  });
  syncRecorder();
  if(route==='learn' && !gated && step<steps.length) {
    refreshLessonFlow(p);
    const selected=app.querySelector('.item-deck [aria-pressed="true"]');
    if(selected) refreshBlockLocks(selected.closest('.item-deck'));
    markWordOpened(selected);
  }
  if(focus) { app.focus(); window.scrollTo(0,0); }
}

function cleanupAudio() {
  audioGeneration++;
  stopNarration();
  clearTimeout(recordingTimer);
  recordingPending=false;
  recordingBlob=null;
  submitting=false;
  submitted=false;
  if(microphone) {
    if(microphone.recorder.state!=='inactive') microphone.recorder.stop();
    microphone.stream.getTracks().forEach(track=>track.stop());
    microphone=null;
  }
  const player=document.querySelector('#playback');
  if(player) { player.pause(); player.removeAttribute('src'); player.load(); }
  if(recordingURL) { URL.revokeObjectURL(recordingURL); recordingURL=''; }
}

function navigate() {
  cleanupAudio();
  const [target,requested]=location.hash.slice(1).split('/');
  const number=Number(requested);
  lessonId=Number.isInteger(number) && number>=1 && number<=lessons.length ? number : 1;
  route=routes.includes(target)?target:'home';
  reviewResolved=new Set();
  const p=progress();
  step=p.finished?0:Math.min(p.done.length,steps.length-1);
  render(true);
}

function notice(text) {
  const status=document.querySelector('#sound-status');
  if(status) status.textContent=text;
}

function stopNarration() {
  if(narration) { narration.pause(); narration=null; }
  if(window.speechSynthesis) speechSynthesis.cancel();
}

async function speak(file, content) {
  if(recordingPending || microphone) { notice('녹음을 멈춘 뒤에 들을 수 있어요.'); return; }
  stopNarration();
  const path='2027/'+lessonId+'/'+file+'.mp3';
  const audio=new Audio('./audio/'+path);
  audio.preservesPitch=true;
  audio.playbackRate=1.26;
  narration=audio;
  audio.onended=()=>{ if(narration===audio) { narration=null; notice(''); } };
  try {
    await audio.play();
    if(narration===audio) notice('한국어로 읽고 있어요.');
  } catch {
    if(narration===audio) {
      narration=null;
      speakWithDevice(content);
    }
  }
}

function speakWithDevice(content) {
  if(!window.speechSynthesis || !window.SpeechSynthesisUtterance) { notice('이 브라우저에서는 읽어주기를 사용할 수 없어요.'); return; }
  speechSynthesis.cancel();
  const voice=speechSynthesis.getVoices().find(v=>/^ko(?:[-_]|$)/i.test(v.lang) && v.localService);
  if(!voice) { notice('기기에 한국어 읽기 음성을 설치하거나 켠 뒤 다시 눌러 주세요.'); return; }
  const utterance=new SpeechSynthesisUtterance(content);
  utterance.lang='ko-KR';
  utterance.voice=voice;
  utterance.rate=1.10;
  utterance.onerror=event=>{
    if(!['canceled','interrupted'].includes(event.error)) notice('읽어주기를 시작하지 못했어요. 기기의 한국어 음성 설정을 확인해 주세요.');
  };
  notice('한국어로 읽고 있어요.');
  utterance.onend=()=>notice('');
  speechSynthesis.speak(utterance);
}

function syncRecorder() {
  const start=app.querySelector('[data-action="record"]');
  if(!start) return;
  start.disabled=recordingPending || Boolean(microphone);
  start.textContent=recordingPending?'마이크 연결 중…':recordingURL?'다시 녹음':'녹음 시작';
  app.querySelector('[data-action="stop"]').disabled=!microphone || microphone.recorder.state!=='recording';
  const player=app.querySelector('#playback');
  if(recordingURL && player.getAttribute('src')!==recordingURL) player.src=recordingURL;
  player.hidden=!recordingURL;
  const send=app.querySelector('[data-action="submit-recording"]');
  if(send) {
    send.disabled=!recordingBlob || recordingPending || Boolean(microphone) || submitting || submitted;
    send.textContent=submitted?'제출 완료':submitting?'제출 중…':'담임에게 제출';
    start.disabled ||= submitting;
  }
}

function stopRecording() {
  if(!microphone || microphone.recorder.state!=='recording') return;
  clearTimeout(recordingTimer);
  microphone.recorder.stop();
  syncRecorder();
}

async function startRecording() {
  if(recordingPending || microphone) return;
  if(!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) {
    notice('녹음은 localhost 또는 HTTPS로 연 최신 브라우저에서 사용할 수 있어요.');
    return;
  }
  const generation=audioGeneration;
  stopNarration();
  app.querySelector('#playback').pause();
  recordingPending=true;
  syncRecorder();
  notice('마이크 사용을 허용하면 녹음이 시작돼요.');
  let stream;
  try {
    stream=await navigator.mediaDevices.getUserMedia({audio:true});
    if(generation!==audioGeneration) { stream.getTracks().forEach(track=>track.stop()); return; }
    const recorder=new MediaRecorder(stream);
    const chunks=[];
    recorder.ondataavailable=event=>{ if(event.data.size) chunks.push(event.data); };
    recorder.onstop=()=>{
      stream.getTracks().forEach(track=>track.stop());
      if(generation!==audioGeneration) return;
      clearTimeout(recordingTimer);
      microphone=null;
      if(chunks.length) {
        if(recordingURL) URL.revokeObjectURL(recordingURL);
        recordingBlob=new Blob(chunks,{type:recorder.mimeType});
        submitted=false;
        recordingURL=URL.createObjectURL(recordingBlob);
      }
      syncRecorder();
      notice(chunks.length?'녹음했어요. 재생 버튼을 눌러 들어 보세요.':'소리가 저장되지 않았어요. 다시 녹음해 주세요.');
    };
    recorder.onerror=()=>{
      if(generation!==audioGeneration) return;
      cleanupAudio();
      syncRecorder();
      notice('녹음이 멈췄어요. 마이크 연결을 확인하고 다시 눌러 주세요.');
    };
    recorder.start();
    microphone={recorder,stream};
    recordingTimer=setTimeout(stopRecording,180000);
    notice('녹음 중이에요. 다 읽으면 녹음 멈추기를 눌러요. 최대 3분까지 녹음해요.');
  } catch(error) {
    stream?.getTracks().forEach(track=>track.stop());
    if(generation!==audioGeneration) return;
    notice(error.name==='NotAllowedError'
      ? '마이크 사용이 허용되지 않았어요. 주소창의 사이트 설정에서 마이크를 허용한 뒤 다시 눌러요.'
      : '마이크를 사용할 수 없어요. 연결 상태를 확인하거나 다음 단계로 가요.');
  } finally {
    if(generation===audioGeneration) { recordingPending=false; syncRecorder(); }
  }
}

async function submitRecording() {
  if(!accountMode || !recordingBlob || submitting || submitted || microphone || recordingPending) return;
  const generation=audioGeneration;
  submitting=true;
  syncRecorder();
  try {
    await accountPost('/api/recording/'+lessonId,recordingBlob,recordingBlob.type);
    if(generation!==audioGeneration) return;
    submitted=true;
    notice('담임 선생님이 들을 수 있도록 제출했어요.');
  } catch(error) {
    if(generation===audioGeneration) notice(error.message || '녹음을 제출하지 못했어요.');
  } finally {
    if(generation===audioGeneration) { submitting=false; syncRecorder(); }
  }
}

app.addEventListener('submit',event=>{
  const form=event.target.closest('[data-question]');
  if(!form) return;
  event.preventDefault();
  const q=currentLesson().quizzes.flat().find(item=>item.id===form.dataset.question);
  const reviewing=form.dataset.review==='true';
  if(!reviewing && answerLocked(q,progress().answers[q.id])) return;
  const raw=new FormData(form).get('answer')?.trim();
  const status=form.querySelector('.feedback');
  if(!raw) { status.textContent=q.options?'답을 하나 골라 주세요.':'답으로 쓸 낱말을 써 주세요.'; return; }
  const value=q.options ? q.options[Number(raw)] : raw.normalize('NFC');
  const correct=value===q.answer;
  const saved=update(p=>{
    if(!reviewing) p.answers[q.id]={value,correct};
    if(!correct) p.mistakes[q.id]=true;
    else delete p.mistakes[q.id];
    if(!reviewing && currentLesson().quizzes[step-1].every(item=>p.answers[item.id])) completeStep(p);
  });
  if(reviewing && correct) reviewResolved.add(q.id);
  if(correct || (!reviewing && q.options)) Array.from(form.elements).forEach(field=>field.disabled=true);
  status.className='feedback '+(correct?'good feedback-pop':'retry');
  status.innerHTML=feedback(q,correct);
  if(!reviewing || correct) {
    const item=form.closest('[data-block-panel]');
    const control=item.closest('.item-deck').querySelector('[aria-controls="'+item.id+'"]');
    control.dataset.result=reviewing?'복습 완료':correct?'정답':'오답';
    control.querySelector('.block-status').textContent=control.dataset.result;
    refreshBlockLocks(control.closest('.item-deck'));
  }
  if(!reviewing) refreshLessonFlow(saved);
  if(correct && q.id.startsWith('v')) celebrateWord();
  if(!correct && !q.options) {
    const input=form.querySelector('input[type=text]');
    input.focus({preventScroll:true});
    input.select();
  } else if(!correct && reviewing) {
    form.querySelector('input:checked')?.focus();
  }
});

app.addEventListener('click',event=>{
  const hintButton=event.target.closest('[data-hint-toggle]');
  if(hintButton) {
    const hint=document.getElementById(hintButton.getAttribute('aria-controls'));
    hint.hidden=!hint.hidden;
    hintButton.setAttribute('aria-expanded',String(!hint.hidden));
    hintButton.textContent=hint.hidden?'힌트 보기':'힌트 닫기';
    return;
  }
  const block=event.target.closest('[data-open-block]');
  if(block && !block.disabled) { selectBlock(block); markWordOpened(block); return; }
  const move=event.target.closest('[data-block-move]');
  if(move) {
    const deck=move.closest('.item-deck');
    const index=Number(deck.querySelector('[aria-pressed="true"]').dataset.openBlock)+Number(move.dataset.blockMove);
    const control=deck.querySelector('[data-open-block="'+index+'"]');
    if(!control || control.disabled) return;
    const panel=selectBlock(control);
    markWordOpened(control);
    if(!deck.matches('.item-deck-word[data-sequential]')) {
      panel.focus({preventScroll:true});
      panel.scrollIntoView({block:'start'});
    }
    return;
  }
  const action=event.target.closest('[data-action]')?.dataset.action;
  if(!action) return;
  if(action==='submit-recording') { submitRecording(); return; }
  if(action==='record') { startRecording(); return; }
  if(action==='stop') { stopRecording(); return; }
  const lesson=currentLesson();
  if(action==='passage') { speak('passage',lesson.passage.join(' ')); return; }
  if(action.startsWith('word-')) {
    const index=Number(action.slice(5));
    const [word, ,example]=lesson.words[index];
    speak('word-'+index,word+'. '+example);
    return;
  }
  if(action.startsWith('step-')) {
    const next=Number(action.slice(5));
    if(next===step) return;
    cleanupAudio();
    step=next;
    render(true);
    return;
  }
  if(action==='lesson-summary' && progress().finished) {
    cleanupAudio();
    step=steps.length;
    render(true);
  }
});

app.addEventListener('change',event=>{
  const {screen}=event.target.dataset;
  if(screen) location.hash=lessonLink(screen,Number(event.target.value));
});

profileSelect.addEventListener('change',()=>{
  profile=profileSelect.value;
  write('profile',profile);
  if(location.hash!=='#home') location.hash='home';
  else navigate();
});
window.addEventListener('hashchange',()=>{ if(!accountMode || accountProgress) navigate(); });
window.addEventListener('pagehide',cleanupAudio);
window.addEventListener('pageshow',event=>{ if(event.persisted) accountMode ? location.reload() : render(); });

async function openStudentAccount(existing) {
  const response=existing ? null : await pagesSession.request('/api/me');
  const account=existing || (response.ok ? await response.json() : null);
  if(account?.role!=='student') { location.replace('/'); return; }
  accountProgress=account.progress;
  profileSelect.closest('label').hidden=true;
  const name=document.querySelector('#student-name');
  name.hidden=false;
  name.textContent=account.name;
  statusButton.setAttribute('aria-label',account.name+'의 학습현황');
  document.querySelector('#storage-description').textContent='진도와 직접 제출한 녹음은 비공개로 저장돼요.';
  const logout=document.querySelector('#student-logout');
  logout.hidden=false;
  logout.addEventListener('click',async()=>{
    logout.disabled=true;
    try {
      await saving;
      await accountPost('/api/logout','{}');
      pagesSession.forget();
      location.replace(logoutHome);
    } catch {
      notice('로그아웃하지 못했어요. 다시 눌러 주세요.');
      logout.disabled=false;
    }
  });
  navigate();
}

if(pagesSession.active && pagesSession.signedIn) {
  pagesSession.restore().then(account=>{
    if(account?.role==='student') { accountMode=true; return openStudentAccount(account); }
    teacherSignedIn=account?.role==='teacher';
    navigate();
    if(teacherSignedIn) mountTeacherPanel(account);
  }).catch(()=>{
    app.textContent='로그인 상태를 확인하지 못했어요. 잠시 뒤 새로고침해 주세요.';
  });
} else if(accountMode) {
  openStudentAccount().catch(()=>{ app.textContent='계정 정보를 불러오지 못했어요. 로그인 화면에서 다시 열어 주세요.'; });
} else navigate();
