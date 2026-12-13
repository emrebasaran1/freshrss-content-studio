window.mountAppearance = function(cfg,t,kind,features) {
 'use strict';
 const root=document.documentElement;
 const choices=[['minimal','Minimalist'],['brutal','Brutalism'],['luxury','Luxury'],['ozel',t('app_theme')],['rolex-blue','Blue Face'],['ios','iOS']];
 let appearance='minimal',mode='night';
 try{const saved=localStorage.getItem('rss-appearance');const savedMode=localStorage.getItem('rss-mode');if(saved==='nautilus'){appearance='luxury';localStorage.setItem('rss-appearance','luxury');}else if(saved==='luxury2'){appearance='ozel';}else if(choices.some(([id])=>id===saved))appearance=saved;mode=['day','night','dark'].includes(savedMode)?savedMode:'night';if(saved==='luxury-dark'){appearance='luxury';mode='dark';}}catch{}
 let shown=mode;
 function apply(){
  const lux=appearance==='luxury'||appearance==='luxury-silver'||appearance==='ozel';
  shown=lux?({day:'day',night:'day',dark:'night'})[mode]:mode;
  if(lux&&mode==='day')root.dataset.rssCream='1';else delete root.dataset.rssCream;
  delete root.dataset.rssL2;
  if(appearance==='ozel')root.dataset.rssOzel='1';else delete root.dataset.rssOzel;
  root.dataset.rssKip=mode;
  if(appearance==='ozel'&&mode!=='day')root.dataset.rssYt=mode;else delete root.dataset.rssYt;
  root.dataset.ylTheme=shown==='day'?'light':'dark';
  root.dataset.rssVariant=appearance;root.dataset.rssAppearance=(appearance==='luxury-silver'||appearance==='ozel')?'luxury':appearance==='ios'?'minimal':appearance;root.dataset.rssTone=shown;root.dataset.rssMode=shown==='day'?'day':'night';
  root.dataset.rssStyled='1';
  try{localStorage.setItem('rss-appearance',appearance);localStorage.setItem('rss-mode',mode);}catch{}
  document.querySelectorAll('[data-rss-choice]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.rssChoice===appearance)));
  document.querySelectorAll('[data-rss-mode-choice]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.rssModeChoice===mode)));
  syncBrowserChrome();
 }
 function syncBrowserChrome(){
  const cs=getComputedStyle(root);
  let color;
  if(appearance==='rolex-blue'){
   color=mode==='day'?'#d6eaff':'#06172b';
  }else if(appearance==='ios'){
   color=mode==='day'?'#f2f2f7':'#000000';
  }else{
   color=(cs.getPropertyValue('--rss-surface')||cs.getPropertyValue('--rss-bg')).trim();
  }
  if(!color||!document.head)return;
  document.querySelectorAll('meta[name="theme-color"]').forEach((m,i)=>{if(i)m.remove();});
  let meta=document.querySelector('meta[name="theme-color"]');
  if(!meta){meta=document.createElement('meta');meta.name='theme-color';document.head.append(meta);}
  meta.removeAttribute('media');meta.content=color;
  const status=document.querySelector('meta[name="apple-mobile-web-app-status-bar-style"]');
  if(status)status.content=shown==='day'?'default':'black';
  root.style.colorScheme=shown==='day'?'light':'dark';
  root.style.setProperty('background-color',color,'important');
 }
 apply();
 function mount(){
  if(document.querySelector('.rss-appearance'))return;
  const anchor=document.querySelector('header.header')||document.querySelector('#global .nav_menu')||document.querySelector('#indicators-page>nav')||document.body.firstElementChild;
  if(!anchor)return;
  const bar=document.createElement('section');bar.className='rss-appearance';bar.setAttribute('aria-label',t('appearance'));
  const streamsNav=document.createElement('nav');
  streamsNav.className='content-streams yl-hub-nav';
  streamsNav.setAttribute('aria-label',t('streams'));
  const icons = {news:'📰', youtube:'▶', newsletters:'📬',blogs:'✍️', podcasts:'🎧', indicators:'📊'};
  for(const [key,icon] of Object.entries(icons)){
   const market=key==='indicators';
   if(market ? !cfg.indicators.length : !(cfg.categories[key]>0)) continue;
   const link=document.createElement('a');
   link.textContent=icon+' '+t(key);
   link.setAttribute('aria-label',t(key));
   link.dataset.stream=key;
   if(market){
    link.href='#indicators';
    link.setAttribute('role','button');
    link.onclick=event=>{event.preventDefault();features.indicators();};
   }else{
    link.href='?get=c_'+Number(cfg.categories[key])+'&order=DESC&sort=date&state=3';
    if(key===kind){link.classList.add('active');link.setAttribute('aria-current','page');}
   }
   streamsNav.append(link);
  }
  bar.append(streamsNav);
  if(!document.getElementById('rss-sources-toggle')){
   const sourcesBtn=document.createElement('button');
   sourcesBtn.type='button';
   sourcesBtn.id='rss-sources-toggle';
   sourcesBtn.className='rss-sources-toggle';
   sourcesBtn.setAttribute('aria-label',t('sources'));
   sourcesBtn.setAttribute('aria-expanded','false');
   sourcesBtn.setAttribute('aria-controls','aside_feed');
   sourcesBtn.innerHTML='<span class="rss-sources-icon" aria-hidden="true">☰</span><span class="rss-sources-label"></span>';
   sourcesBtn.lastChild.textContent=t('sources');
   let backdrop=document.getElementById('rss-sources-backdrop');
   if(!backdrop){
    backdrop=document.createElement('div');
    backdrop.id='rss-sources-backdrop';
    backdrop.className='rss-sources-backdrop';
    backdrop.setAttribute('aria-hidden','true');
    document.body.append(backdrop);
   }
   function ensureDrawerHeader(aside){
    if(!aside)return;
    if(!aside.querySelector('.rss-sources-drawer-header')){
     const hdr=document.createElement('div');
     hdr.className='rss-sources-drawer-header';
     const titleSpan=document.createElement('span');
     titleSpan.className='rss-sources-drawer-title';
     titleSpan.textContent=t('sources');
     const closeBtn=document.createElement('button');
     closeBtn.type='button';
     closeBtn.className='rss-sources-drawer-close';
     closeBtn.setAttribute('aria-label',t('close'));
     closeBtn.textContent='✕';
     closeBtn.onclick=e=>{e.preventDefault();e.stopPropagation();setSourcesOpen(false);};
     hdr.append(titleSpan,closeBtn);
     aside.prepend(hdr);
    }
    const sidebar=aside.querySelector('#sidebar')||aside.querySelector('ul.tree');
    if(sidebar&&!sidebar.dataset.sourcesPrepared){
     sidebar.dataset.sourcesPrepared='1';
     const keys=[kind,...Object.keys(cfg.categories).filter(k=>k!==kind)];
     for(const key of keys.reverse()){
      const node=sidebar.querySelector('#c_'+Number(cfg.categories[key]));
      if(node){sidebar.prepend(node);if(kind===key)node.classList.add('active');}
     }
    }
   }
   function ensureAsideFeed(){return document.getElementById('aside_feed');}
   async function setSourcesOpen(open){
    const aside=await ensureAsideFeed();
    const isOpen=Boolean(open&&aside);
    root.classList.toggle('rss-sources-open',isOpen);
    if(aside){
     aside.classList.toggle('visible',isOpen);
     if(isOpen)aside.classList.remove('is-hidden');
    }
    sourcesBtn.setAttribute('aria-expanded',String(isOpen));
   }
   sourcesBtn.onclick=e=>{
    e.preventDefault();
    e.stopPropagation();
    const next=!root.classList.contains('rss-sources-open');
    setSourcesOpen(next);
   };
   backdrop.onclick=()=>setSourcesOpen(false);
   document.addEventListener('keydown',e=>{
    if(e.key==='Escape'&&root.classList.contains('rss-sources-open'))setSourcesOpen(false);
   });
   const existingAside=document.getElementById('aside_feed');
   if(existingAside)ensureDrawerHeader(existingAside);
   const headerTitle=document.querySelector('header.header > .item.title')||document.querySelector('header.header');
   if(headerTitle)headerTitle.prepend(sourcesBtn);
   else bar.prepend(sourcesBtn);
  }
  const caption=document.createElement('span');caption.className='rss-appearance-caption';caption.textContent=t('appearance');bar.append(caption);
  const modes=document.createElement('div');modes.className='rss-appearance-modes';modes.setAttribute('role','group');modes.setAttribute('aria-label',t('mode'));
  for(const [id,label] of [['day',t('day')],['night',t('night')],['dark',t('dark')]]){const b=document.createElement('button');b.type='button';b.dataset.rssModeChoice=id;b.textContent=label;b.onclick=()=>{mode=id;apply();};modes.append(b);}
  bar.append(modes);
  const options=document.createElement('div');options.className='rss-appearance-choices';options.setAttribute('role','group');options.setAttribute('aria-label',t('themes'));
  for(const [id,label] of choices){const b=document.createElement('button');b.type='button';b.dataset.rssChoice=id;b.textContent=label;b.onclick=()=>{appearance=id;apply();};options.append(b);}
  bar.append(options);
  const panel=document.createElement('div');panel.className='rss-appearance-panel';panel.hidden=true;panel.append(caption,options,modes);bar.append(panel);
  const tog=document.createElement('button');tog.type='button';tog.className='rss-appearance-toggle';tog.setAttribute('aria-label',t('appearance'));tog.setAttribute('aria-expanded','false');tog.textContent='\u25d0';
  tog.addEventListener('click',e=>{e.preventDefault();panel.hidden=!panel.hidden;tog.setAttribute('aria-expanded',String(!panel.hidden));});streamsNav.append(tog);
  streamsNav.querySelectorAll('a').forEach(a=>{if(a.querySelector('.yl-tab-label'))return;const t=a.textContent.trim();const i=t.indexOf(' ');if(i<1)return;a.textContent='';const ic=document.createElement('span');ic.className='yl-tab-icon';ic.textContent=t.slice(0,i);const lb=document.createElement('span');lb.className='yl-tab-label';lb.textContent=t.slice(i+1).trim();a.append(ic,lb);});
  anchor.insertAdjacentElement('afterend',bar);
  const hdr=document.querySelector('header.header');if(hdr){const cfg=hdr.querySelector(':scope>.item.configure');streamsNav.classList.add('yl-in-header');if(cfg)hdr.insertBefore(streamsNav,cfg);else hdr.append(streamsNav);}
  apply();
 }
 mount();
 return document.querySelector('.rss-appearance');
};
window.dispatchEvent(new Event('content-studio:dependency-ready'));
