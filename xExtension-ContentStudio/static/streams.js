(() => {
'use strict';
let initialized = false;
const root = document.documentElement;
const rows = [];
  const saves = new Set();
  const positions = {};
  let core, cfg, t, playback, features, appearancePanel, resumePanel, topicSelect;
  let kind = '', scheduled = false;
  let mediaStatus = 'all', search = '', topic = '', modelNews = {}, recent = [], clockOffset = 0, latestObserved = 0;

  function el(tag, cls, text) {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function action(text, label, run) {
    const button = el('button', 'studio-action', text);
    button.type = 'button';
    button.title = label;
    button.setAttribute('aria-label', label);
    button.onclick = event => { event.preventDefault(); event.stopPropagation(); run(button); };
    return button;
  }

  function safeLink(value) {
    try {
      if (typeof value !== 'string' || !value.trim()) return null;
      const url = new URL(value, location.href);
      return ['https:', 'http:'].includes(url.protocol) && !url.username && !url.password ? url.href : null;
    } catch { return null; }
  }

  function external(text, label, value) {
    const url = safeLink(value);
    if (!url) return el('span', '', text);
    const link = el('a', 'studio-action', text);
    link.href = url;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.title = label;
    link.setAttribute('aria-label', label);
    return link;
  }

  async function request(route, payload, keepalive = false) {
    const csrf = window.context?.csrf;
    if (typeof csrf !== 'string' || !csrf) throw new Error('forbidden');
    const endpoint = new URL(location.href);
    endpoint.search = '';
    endpoint.hash = '';
    endpoint.searchParams.set('c', 'contentStudio');
    endpoint.searchParams.set('a', route);
    const params = new URLSearchParams({_csrf: csrf});
    if (route === 'reader') params.set('id', payload.id);
    else params.set('payload', JSON.stringify(payload));
    const response = await fetch(endpoint, {method: 'POST', body: params, credentials: 'same-origin', keepalive});
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || 'fetch_failed');
    return result;
  }

  function modal(label, build) {
    const dialog = el('dialog', 'studio-dialog');
    dialog.setAttribute('aria-label', label);
    dialog.append(action('×', t('close'), () => dialog.close()), el('h2', '', label));
    build(dialog);
    dialog.addEventListener('close', () => dialog.remove(), {once: true});
    document.body.append(dialog);
    dialog.showModal();
  }

  function position(row) {
    const saved = positions[row.id];
    return saved && saved.key === row.media?.key && !saved.finished ? saved : null;
  }

  function statusFor(row) {
    const saved = positions[row.id];
    if (saved?.key !== row.media?.key) return 'new';
    return saved?.finished ? 'finished' : saved?.seconds >= 2 ? 'in_progress' : 'new';
  }

  function elapsed(seconds) {
    const total = Math.max(0, Math.floor(seconds));
    const mins = Math.floor(total / 60);
    const sec = String(total % 60).padStart(2, '0');
    return mins + ':' + sec;
  }

  function record(row, mark) {
    if (!row.media || !Number.isFinite(mark.seconds) || !Number.isFinite(mark.duration)) return;
    const observed = latestObserved = Math.max(latestObserved + 1, Date.now() + clockOffset);
    const next = {...mark, key: row.media.key, kind: row.media.kind, observed};
    positions[row.id] = next;
    recent = recent.filter(item => item.id !== row.id);
    if (!mark.finished && mark.seconds >= 2) recent.unshift({...row, ...next});
    renderResume();
    if (row.card) refreshMedia(row);
    if (!cfg.syncPlayback) return;
    const queued = request('state', {operation: 'save', id: row.id, ...next}, true);
    saves.add(queued);
    queued.catch(() => {
      if (resumePanel) resumePanel.dataset.sync = 'error';
      resumePanel?.querySelector('.studio-sync')?.removeAttribute('hidden');
    }).finally(() => saves.delete(queued));
  }

  async function clearPlayback() {
    playback.close();
    await Promise.allSettled(saves);
    if (cfg.syncPlayback) await request('state', {operation: 'clear_playback'});
    for (const id in positions) delete positions[id];
    recent = [];
    rows.filter(row => row.media).forEach(refreshMedia);
    renderResume();
  }

  function renderResume() {
    if (!resumePanel) return;
    const list = resumePanel.querySelector('.studio-resume-list');
    list.replaceChildren();
    const visible = recent.filter(row => row.media?.kind === kind && /^\d{1,24}$/.test(row.id));
    for (const row of visible.slice(0, 8)) {
      const button = action(row.title + ' · ' + elapsed(row.seconds), t('resume') + ': ' + row.title, () => open(row));
      list.append(button);
    }
    resumePanel.querySelector('h2').hidden = visible.length === 0;
    list.hidden = visible.length === 0;
  }

  function mediaTools() {
    if (!appearancePanel || !['youtube', 'podcasts'].includes(kind)) return;
    if (resumePanel) return;
    const panel = el('section', 'studio-resume');
    resumePanel = panel;
    panel.append(el('h2', '', t('resume')), el('div', 'studio-resume-list'));
    const error = el('p', 'studio-sync', t('state_unavailable'));
    error.hidden = true;
    panel.append(error);
    const tools = el('div', 'studio-stream-tools');
    const filter = el('select');
    filter.setAttribute('aria-label', t('playback_filter'));
    for (const key of ['all', 'new', 'in_progress', 'finished']) {
      const option = el('option', '', t(key));
      option.value = key;
      filter.append(option);
    }
    filter.onchange = () => { mediaStatus = filter.value; rows.forEach(applyVisibility); };
    const find = el('input');
    find.type = 'search';
    find.placeholder = t('search_loaded');
    find.setAttribute('aria-label', t('search_loaded'));
    find.oninput = () => { search = core.normalized(find.value); rows.forEach(applyVisibility); };
    tools.append(find, filter, action(t('playback_history'), t('playback_history'), features.history));
    panel.append(tools);
    appearancePanel.after(panel);
    renderResume();
  }

  function newsTools() {
    if (!appearancePanel || kind !== 'news' || topicSelect) return;
    const panel = el('div', 'studio-stream-tools studio-news-tools');
    topicSelect = el('select');
    topicSelect.setAttribute('aria-label', t('topics'));
    topicSelect.onchange = () => { topic = topicSelect.value; group(); };
    panel.append(topicSelect);
    if (cfg.modelReview) panel.append(action(t('model_review'), t('model_review'), features.newsReview));
    const menu=document.querySelector('header .configure .dropdown-menu');
    if(menu){
      const item=el('li','item');
      const link=el('a','', 'Content Studio · '+t('tools'));
      link.href='#close';
      link.onclick=()=>{panel.hidden=!panel.hidden;};
      item.append(link);
      menu.querySelector('.dropdown-header-close')?.after(item);
      if(!item.isConnected)menu.prepend(item);
      panel.hidden=true;
    }
    appearancePanel.after(panel);
    refreshTopics();
  }

  function topicsFor(row) {
    return [...new Set([...row.tags, ...(modelNews[row.id]?.topics || [])])];
  }

  function refreshTopics() {
    if (!topicSelect) return;
    const topics = [...new Set(rows.flatMap(topicsFor))].sort((a, b) => a.localeCompare(b, cfg.language));
    const none = el('option', '', t('all_topics'));
    none.value = '';
    topicSelect.replaceChildren(none);
    for (const name of topics) {
      const option = el('option', '', name);
      option.value = name;
      topicSelect.append(option);
    }
    if (!topics.includes(topic)) topic = '';
    topicSelect.value = topic;
  }

  function applyVisibility(row) {
    const tags = topicsFor(row);
    const isPriority = core.matchesTerms(row.title, tags, cfg.interested);
    const blocked = core.blocked(row.title, tags, cfg.blocked, cfg.interested);
    const hidden = blocked || (!isPriority && modelNews[row.id]?.hide === true) ||
      (row.kind !== 'podcasts' && cfg.hidePodcasts && /\b(?:podcast|transcript|transkript)\b/i.test(row.title)) ||
      (row.kind === 'news' && topic !== '' && !tags.includes(topic)) ||
      (row.media && mediaStatus !== 'all' && statusFor(row) !== mediaStatus) ||
      (row.media && search !== '' && !core.normalized(row.title + ' ' + row.source).includes(search));
    row.card.classList.toggle('studio-filtered', Boolean(hidden));
  }

  function group() {
    const query = new URLSearchParams(location.search);
    const enable = kind === 'news' && cfg.deduplicate && !(query.get('get') || '').startsWith('f_') && !query.has('search');
    const primaries = [];
    for (const row of rows) {
      row.others = [];
      row.card.classList.remove('studio-duplicate');
      applyVisibility(row);
      if (!enable || row.card.classList.contains('studio-filtered')) continue;
      const assigned = modelNews[row.id];
      const prior = primaries.find(other => {
        const otherAssigned = modelNews[other.id];
        if (assigned && otherAssigned) return Boolean(assigned.group && assigned.group === otherAssigned.group);
        if (assigned?.group || otherAssigned?.group) return Boolean(row.url && row.url === other.url);
        return core.similar(other, row, cfg.threshold);
      });
      if (prior) {
        prior.others.push(row);
        row.card.classList.add('studio-duplicate');
      } else primaries.push(row);
    }
    for(const row of rows) {
      row.card.querySelector('.content-other-sources')?.remove();
      if(row.others.length){
        const button=action('+'+row.others.length,t('duplicates'),()=>modal(t('duplicates'),box=>{
          for(const other of row.others) box.append(external(other.title,t('original'),other.url));
        }));
        button.classList.add('content-other-sources');
        row.card.querySelector('.flux_header').append(button);
      }
      if(row.media) refreshMedia(row);
    }
  }
  async function loadState() {
    if (!(cfg.syncPlayback && ['youtube', 'podcasts'].includes(kind)) && !(cfg.modelReview && kind === 'news')) return;
    try {
      const data = await request('state', {operation: 'read'});
      if (Number.isFinite(data.now)) clockOffset = data.now - Date.now();
      for (const [id, mark] of Object.entries(data.media)) {
        if (!positions[id] || positions[id].observed < mark.observed) positions[id] = mark;
      }
      const current = new Set(recent.map(item => item.id));
      recent.push(...data.recent.filter(item => !current.has(item.id) && positions[item.id]?.observed === item.observed));
      modelNews = data.news || {};
      renderResume();
      refreshTopics();
      group();
    } catch {
      resumePanel?.querySelector('.studio-sync')?.removeAttribute('hidden');
    }
  }

function compactMetadata(){document.querySelectorAll('.flux_header.has-thumbnail').forEach(header=>{let date=header.querySelector('.titleAuthorSummaryDate>.date');if(date){const box=document.createElement('li');box.className='item content-meta-date';box.append(date);header.append(box);}const time=header.querySelector('.content-meta-date time');if(time&&!time.dataset.compactDate){time.dataset.compactDate='1';const value=time.getAttribute('datetime');if(value&&!value.startsWith('1970')){const d=new Date(value);if(!Number.isNaN(d.valueOf())){time.title=time.textContent;const options={day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'};if(d.getFullYear()!==new Date().getFullYear())options.year='numeric';time.textContent=new Intl.DateTimeFormat(cfg.language,options).format(d);}}}});}
function readDots(){
 // Haberler: okundu ✓ simge satırında; yer hep ayrılı, simgeler kaymaz.
 stream.querySelectorAll('.flux[data-stream="news"] ul.flux_header').forEach(header=>{
  if(header.querySelector(':scope>.rss-read-item'))return;
  // Dokununca okundu / okunmadı (haber açılmaz).
  const li=document.createElement('li');li.className='item rss-read-item';li.setAttribute('role','button');li.setAttribute('aria-label',header.querySelector('a.read')?.title || '✓');
  const dot=document.createElement('span');dot.className='rss-read-dot';dot.textContent='✓';li.append(dot);
  const stop=e=>{e.stopPropagation();e.stopImmediatePropagation();};
  ['mousedown','mouseup','touchstart','touchend','pointerdown','pointerup'].forEach(type=>li.addEventListener(type,stop,{passive:true}));
  li.addEventListener('click',e=>{e.preventDefault();stop(e);const card=li.closest('.flux');if(card&&typeof mark_read==='function')mark_read(card,false,false);});
  const date=header.querySelector(':scope>.content-meta-date');if(date)date.before(li);else header.append(li);
 });
}

let stream;
function open(row) {
  if(row.media) return playback.open(row);
  const old=row.card.querySelector('.studio-inline');
  if(old){old.remove();return;}
  const show=box=>{
    const body=el('div','studio-body');
    const original=row.card.querySelector('.flux_content .text');
    if(original){
      const copy=original.cloneNode(true);
      copy.querySelectorAll('[data-studio-entry],script,style,form,iframe,object,embed').forEach(n=>n.remove());
      copy.querySelectorAll('*').forEach(n=>n.removeAttribute('id'));
      body.append(copy);
    }
    const status=el('p');
    if(row.url) box.append(external(t('original'),t('original'),row.url));
    if(cfg.fullText)box.append(action(t('full_text'),t('full_text'),async button=>{
      button.disabled=true;
      status.textContent=t('loading');
      try {
        const result=await request('reader',{id:row.id});
        const template=el('template');
        template.innerHTML=result.html;
        template.content.querySelectorAll('script,object,embed,form,style').forEach(n=>n.remove());
        body.replaceChildren(template.content);
        status.textContent='';
      } catch(e){status.textContent=cfg.messages[e.message]||t('fetch_failed');}
      finally {button.disabled=false;}
    }));
    box.append(status,body);
  };
  if(kind==='news'){
    stream.querySelector('.studio-inline')?.remove();
    const box=el('section','studio-inline');
    box.onclick=e=>e.stopPropagation();
    box.append(action('×',t('close'),()=>box.remove()));
    show(box);
    row.card.append(box);
  }else modal(row.title,box=>{box.classList.add('studio-reader');show(box);});
}
function refreshMedia(row){
  row.card.querySelector('.studio-finish').textContent=statusFor(row)==='finished'?'↺':'✓';
  const mark=position(row);
  const play=row.card.querySelector('.studio-media-button');
  play.textContent=mark?'▶ '+elapsed(mark.seconds):'▶';
  const progress=row.card.querySelector('progress.studio-media-progress');
  progress.hidden=!mark?.duration;
  if(mark?.duration)progress.value=mark.seconds/mark.duration;
  applyVisibility(row);
}
function bind(card,meta){
  const head=card.querySelector('.flux_header');
  const title=head?.querySelector('a.title');
  if(!title)return;
  const row={card,kind,id:String(meta.id),title:title.textContent.trim(),url:safeLink(title.href),
    date:Date.parse(card.querySelector('time')?.dateTime)||0,
    tags:Array.isArray(meta.tags)?meta.tags:[],media:meta.media,
    cover:safeLink(meta.cover || head.querySelector('.thumbnail img')?.src)};
  rows.push(row);
  card.classList.add('studio-card');
  card.dataset.stream=kind;
  head.classList.add('has-thumbnail');
  if(!row.cover && row.media?.kind==='youtube')row.cover='https://i.ytimg.com/vi/'+row.media.key+'/hqdefault.jpg';
  if(row.cover&&!head.querySelector('.thumbnail img')){
    const item=el('li','item thumbnail'),img=el('img');
    img.src=row.cover;img.alt='';img.loading='lazy';img.referrerPolicy='no-referrer';
    item.append(img);head.prepend(item);
  }
  const run=e=>{if(e.metaKey||e.ctrlKey)return;e.preventDefault();e.stopImmediatePropagation();open(row);};
  title.addEventListener('click',run,true);
  head.querySelector('.thumbnail')?.addEventListener('click',run,true);
  if(row.media){
    const play=action('▶',t(kind==='youtube'?'watch':'listen'),()=>open(row));
    play.classList.add('studio-media-button');
    const progress=el('progress','studio-media-progress');
    progress.setAttribute('aria-label',t('progress'));
    progress.max=1;progress.hidden=true;
    head.append(play,progress);
    const done=action('✓',t('finished'),b=>{
      const finished=statusFor(row)!=='finished';
      record(row,{seconds:0,duration:0,finished});
      b.textContent=finished?'↺':'✓';
    });
    done.classList.add('studio-finish');
    head.append(done);
  }else if(cfg.fullText){
    const button=action(t('full_text'),t('full_text'),()=>{
      const existing=card.querySelector('.studio-inline');
      if(!existing)open(row);
      const parent=existing||card.querySelector('.studio-inline')||document.querySelector('dialog.studio-reader');
      [...parent?.querySelectorAll('button')||[]].find(b=>b.title===t('full_text'))?.click();
    });
    button.classList.add('content-fulltext-button');head.append(button);
  }
  const target=safeLink(cfg.linkding);
  if(target&&row.url){
    const url=new URL(target);url.searchParams.set('url',row.url);url.searchParams.set('title',row.title);
    head.append(external('🔖',t('bookmark'),url.href));
  }
}
function update(){
  scheduled=false;
  const count=rows.length;
  for(const card of stream.querySelectorAll('.flux:not(.studio-card)')){
    const data=card.querySelector('[data-studio-entry]')?.dataset.studioEntry;
    if(!data)continue;
    let meta;
    try{meta=JSON.parse(data);}catch{continue;}
    if(meta.kind===kind)bind(card,meta);
  }
  if(rows.length===count)return;
  compactMetadata();readDots();refreshTopics();group();
}
function init(){
  if(initialized||document.readyState==='loading')return;
  stream=document.getElementById('stream');
  cfg=window.context?.extensions?.contentStudio;
  core=window.studioHeadlines;
  if(!stream||!cfg?.page||!core||!window.mountAppearance||!window.createStudioFeatures||!window.createStudioPlayback)return;
  initialized=true;
  kind=cfg.page;
  root.dataset.studioKind=kind;
  document.body.classList.add('studio-'+kind);
  t=k=>cfg.messages[k]||k;
  playback=window.createStudioPlayback({el,action,t,safeLink,position,save:record});
  features=window.createStudioFeatures({el,action,t,modal,request,cfg,rows:()=>rows,clearPlayback,
    updateNews:news=>{modelNews=news;refreshTopics();group();}});
  appearancePanel=window.mountAppearance(cfg,t,kind,features);
  if(kind==='news'&&cfg.indicators.length)features.ticker(appearancePanel);
  newsTools();mediaTools();update();loadState();
  new MutationObserver(()=>{
    if(!scheduled){scheduled=true;requestAnimationFrame(update);}
  }).observe(stream,{childList:true,subtree:true});
}
window.addEventListener('content-studio:dependency-ready',init);
document.addEventListener('freshrss:globalContextLoaded',init);
document.addEventListener('DOMContentLoaded',init);
window.addEventListener('load',init);
init();
})();
