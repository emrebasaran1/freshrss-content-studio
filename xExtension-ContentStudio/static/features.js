/* SPDX-License-Identifier: GPL-3.0-or-later */
(() => {
  'use strict';

  function saveFile(name, data, type) {
    const url = URL.createObjectURL(new Blob([data], {type}));
    const link = document.createElement('a');
    link.href = url;
    link.download = name;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function chart(points, canvas) {
    const ctx = canvas.getContext('2d');
    if (!ctx || !points.length) return;
    const values = points.map(point => point.value);
    const times = points.map(point => Date.parse(point.date + 'T00:00:00Z'));
    const low = Math.min(...values);
    const high = Math.max(...values);
    const first = times[0];
    const last = times[times.length - 1];
    const padding = 14;
    const w = canvas.width - padding * 2;
    const h = canvas.height - padding * 2;
    const x = i => last === first ? canvas.width / 2 : padding + (times[i] - first) * w / (last - first);
    const y = i => high === low ? canvas.height / 2 : padding + (high - values[i]) * h / (high - low);
    const style = getComputedStyle(canvas);
    ctx.strokeStyle = style.color;
    ctx.lineWidth = 3;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    for (let i = 0; i < values.length; i++) {
      if (i === 0) ctx.moveTo(x(i), y(i));
      else ctx.lineTo(x(i), y(i));
    }
    if (values.length === 1) ctx.lineTo(x(0) + 1, y(0));
    ctx.stroke();
  }

  window.createStudioFeatures = ({el, action, t, modal, request, cfg, rows, updateNews, clearPlayback}) => {
    function quote(button, series, points) {
      const last = points.at(-1), prev = points.at(-2);
      button.replaceChildren(el('strong', '', series.label));
      if (!last) { button.append(el('span', '', t('load_indicator'))); return; }
      const number = new Intl.NumberFormat(cfg.language, {maximumFractionDigits: 4});
      button.append(el('span', '', number.format(last.value) + ' ' + series.unit));
      if (prev && prev.value !== 0) {
        const delta = (last.value - prev.value) / Math.abs(prev.value);
        const percent = new Intl.NumberFormat(cfg.language, {style:'percent', signDisplay:'exceptZero', minimumFractionDigits:2});
        button.append(el('b', delta > 0 ? 'up' : delta < 0 ? 'down' : '', percent.format(delta)));
      }
    }
    function ticker(bar) {
      const strip = el('div','studio-quotes');
      const track = strip, wrap = strip, seriesCount = cfg.indicators.length;
      const reduced = matchMedia('(prefers-reduced-motion: reduce)');
      const add = (series, index, copy) => {
        const button = action('', series.label, () => indicators(index));
        button.dataset.series = String(index);
        if(copy){button.tabIndex=-1;button.setAttribute('aria-hidden','true');}
        quote(button, series, series.recent || []);
        strip.append(button);
      };
      cfg.indicators.forEach((s,i)=>add(s,i,false));
      bar.after(strip);
      const resize = () => {
        const overflow = seriesCount * 154 > strip.clientWidth;
        if(overflow && strip.children.length===seriesCount) cfg.indicators.forEach((s,i)=>add(s,i,true));
        if(!overflow) while(strip.children.length>seriesCount) strip.lastChild.remove();
      };
      new ResizeObserver(resize).observe(strip);
      resize();
 let isPaused=false,isDragging=false,hasMoved=false;
 let startX=0,scrollLeftStart=0,resumeTimer=null;
 let lastTime=performance.now();
 let scrollAccumulator=0;
 const SPEED_PX_PER_SEC=28;

 function halfWidth(){
  return track.children[seriesCount]?.offsetLeft - track.firstElementChild.offsetLeft || 0;
 }

 function loopScroll(pos){
  const half=halfWidth();
  if(half>0){
   while(pos>=half) pos-=half;
   while(pos<0) pos+=half;
  }
  return pos;
 }

 function autoScrollStep(now){
  const dt=(now-lastTime)/1000;
  lastTime=now;
  if(!track.isConnected)return;
  if(!reduced.matches && !track.matches(':focus-within') && !isPaused&&!isDragging&&dt>0&&dt<0.25){
   const half=halfWidth();
   if(half>0){
    scrollAccumulator=loopScroll(scrollAccumulator+(SPEED_PX_PER_SEC*dt));
    track.scrollLeft=scrollAccumulator;
   }
  }
  requestAnimationFrame(autoScrollStep);
 }
 requestAnimationFrame(autoScrollStep);

 wrap.addEventListener('mouseenter',()=>{ isPaused=true; });
 wrap.addEventListener('mouseleave',()=>{
  if(!isDragging){
   isPaused=false;
   lastTime=performance.now();
  }
 });

 track.addEventListener('touchstart',()=>{
  isPaused=true;
  isDragging=true;
  clearTimeout(resumeTimer);
 },{passive:true});

 track.addEventListener('touchend',()=>{
  isDragging=false;
  scrollAccumulator=track.scrollLeft;
  clearTimeout(resumeTimer);
  resumeTimer=setTimeout(()=>{
   isPaused=false;
   lastTime=performance.now();
  },1200);
 },{passive:true});

 track.addEventListener('touchcancel',()=>{
  isDragging=false;
  isPaused=false;
 },{passive:true});

 track.addEventListener('mousedown',e=>{
  if(e.button!==0)return;
  isDragging=true;
  isPaused=true;
  hasMoved=false;
  startX=e.pageX;
  scrollLeftStart=track.scrollLeft;
  scrollAccumulator=track.scrollLeft;
  track.classList.add('is-dragging');
  clearTimeout(resumeTimer);
 });

 window.addEventListener('mousemove',e=>{
  if(!isDragging)return;
  const dx=e.pageX-startX;
  if(Math.abs(dx)>3) hasMoved=true;
  const half=halfWidth();
  let target=scrollLeftStart-dx;
  if(half>0){
   while(target<0){ target+=half; scrollLeftStart+=half; }
   while(target>=half){ target-=half; scrollLeftStart-=half; }
  }
  track.scrollLeft=target;
  scrollAccumulator=target;
 });

 window.addEventListener('mouseup',()=>{
  if(isDragging){
   isDragging=false;
   track.classList.remove('is-dragging');
   setTimeout(()=>{ hasMoved=false; },60);
   clearTimeout(resumeTimer);
   resumeTimer=setTimeout(()=>{
    isPaused=false;
    lastTime=performance.now();
   },1200);
  }
 });

 track.addEventListener('click',e=>{
  if(hasMoved){
   e.preventDefault();
   e.stopPropagation();
  }
 },true);

 track.addEventListener('wheel',e=>{
  isPaused=true;
  clearTimeout(resumeTimer);
  const delta=Math.abs(e.deltaX)>Math.abs(e.deltaY)?e.deltaX:e.deltaY;
  scrollAccumulator=loopScroll(track.scrollLeft+delta);
  track.scrollLeft=scrollAccumulator;
  resumeTimer=setTimeout(()=>{
   isPaused=false;
   lastTime=performance.now();
  },1200);
 },{passive:true});
    }
    function indicators(initial) {
      modal(t('indicators'), box => {
        const select = el('select', 'studio-series');
        select.setAttribute('aria-label', t('indicators'));
        for (const series of cfg.indicators) select.append(el('option', '', series.label));
        box.classList.add('studio-market');
        if (Number.isInteger(initial)) select.selectedIndex = initial;
        const status = el('p', 'studio-status');
        status.setAttribute('aria-live', 'polite');
        const result = el('div', 'studio-indicator');
        let requestNumber = 0;
        async function load() {
          const index = select.selectedIndex;
          const current = ++requestNumber;
          result.replaceChildren();
          status.textContent = t('loading_indicator');
          try {
            const {points} = await request('indicator', {index});
            if (current !== requestNumber || !box.isConnected) return;
            const series = cfg.indicators[index];
            document.querySelectorAll('.studio-quotes [data-series]').forEach(button => {
              if (Number(button.dataset.series) === index) quote(button, series, points);
            });
            const last = points[points.length - 1];
            const number = new Intl.NumberFormat(cfg.language, {maximumFractionDigits: 8});
            const format = value => number.format(value) + (series.unit ? ' ' + series.unit : '');
            const canvas = el('canvas', 'studio-chart');
            canvas.width = 640;
            canvas.height = 200;
            canvas.setAttribute('aria-label', series.label);
            result.append(el('strong', 'studio-indicator-value', format(last.value)), el('time', '', last.date), canvas);
            const detail = el('details');
            detail.append(el('summary', '', t('data_table')));
            const table = el('table');
            const head = el('thead');
            const headings = el('tr');
            headings.append(el('th', '', t('indicator_date')), el('th', '', t('indicator_value')));
            head.append(headings);
            const body = el('tbody');
            for (const point of points) {
              const row = el('tr');
              row.append(el('td', '', point.date), el('td', '', format(point.value)));
              body.append(row);
            }
            table.append(head, body);
            detail.append(table);
            result.append(detail);
            chart(points, canvas);
            status.textContent = '';
          } catch {
            if (current === requestNumber) status.textContent = t('indicator_failed');
          }
        }
        box.append(select, action(t('load_indicator'), t('load_indicator'), load), status, result);
        if (Number.isInteger(initial)) load();
      });
    }

    function newsReview() {
      modal(t('model_review'), box => {
        box.append(el('p', '', t('review_help')));
        const limit = 60;
        const news = () => rows().filter(row => row.kind === 'news' && /^\d{1,24}$/.test(row.id) && row.title).slice(0, limit);
        const status = el('p', 'studio-status');
        status.setAttribute('aria-live', 'polite');
        box.append(action(t('export_news'), t('export_news'), () => {
          const items = news().map(row => ({id: row.id, title: row.title.slice(0, 400)}));
          if (!items.length) {
            status.textContent = t('no_news_export');
            return;
          }
          saveFile('content-studio-news.json', JSON.stringify({version: 1, items}, null, 2), 'application/json');
          status.textContent = t('review_exported');
        }));
        const input = el('input');
        input.type = 'file';
        input.accept = '.json,application/json';
        const label = el('label', 'studio-import', t('import_review'));
        label.append(input);
        input.addEventListener('change', async () => {
          const file = input.files?.[0];
          input.value = '';
          if (!file) return;
          try {
            if (file.size > 64000) throw new Error('too large');
            const result = await request('state', {...JSON.parse(await file.text()), operation: 'import'});
            updateNews(result.news);
            status.textContent = t('review_imported');
          } catch {
            status.textContent = t('invalid_data');
          }
        });
        box.append(label, action(t('clear_review'), t('clear_review'), async () => {
          try {
            await request('state', {operation: 'clear_news'});
            updateNews({});
            status.textContent = t('review_cleared');
          } catch {
            status.textContent = t('state_unavailable');
          }
        }), status);
      });
    }

    function history() {
      modal(t('playback_history'), box => {
        box.append(el('p', '', t('playback_help')));
        const status = el('p', 'studio-status');
        status.setAttribute('aria-live', 'polite');
        box.append(action(t('clear_history'), t('clear_history'), async () => {
          try {
            await clearPlayback();
            status.textContent = t('history_cleared');
          } catch {
            status.textContent = t('state_unavailable');
          }
        }), status);
      });
    }

    return {ticker, indicators, newsReview, history};
  };
  window.dispatchEvent(new Event('content-studio:dependency-ready'));
})();
