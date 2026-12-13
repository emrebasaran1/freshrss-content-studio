(() => {
  const normalized = s => String(s).toLowerCase().normalize('NFKD').replace(/\p{M}/gu,'')
    .replace(/ı/g,'i').replace(/[^\p{L}\p{N}]+/gu,' ').trim();
  const words = title => new Set(normalized(title).split(' ').filter(w=>w.length>2));
  function similar(a,b,threshold=.62) {
    if(a.url && a.url===b.url) return true;
    if(Math.abs(a.date-b.date)>129600000) return false;
    if(a.title===b.title) return true;
    const numbers = title => title.match(/\d+(?:[.,]\d+)?/g) || [];
    if(numbers(a.title).join()!==numbers(b.title).join()) return false;
    const left=words(a.title), right=words(b.title);
    const count=[...left].filter(w=>right.has(w)).length;
    return count>=3 && count*2 >= threshold*(left.size+right.size);
  }
  function matchesTerms(title,tags,list) {
    const body=' '+normalized([title,...tags].join(' '))+' ';
    return list.some(w=>normalized(w) && body.includes(' '+normalized(w)+' '));
  }
  function videoId(value) {
    try {
      const u=new URL(value);
      if(!['http:','https:'].includes(u.protocol) || u.username || u.password) return null;
      const id=u.hostname==='youtu.be'?u.pathname.slice(1):
        /^(?:www\.|m\.)?youtube(?:-nocookie)?\.com$/.test(u.hostname) &&
        (u.searchParams.get('v') || u.pathname.match(/^\/(?:embed|shorts|live)\/([^/]+)/)?.[1]);
      return /^[\w-]{11}$/.test(id)?id:null;
    } catch {return null;}
  }
  const blocked=(title,tags,deny,allow)=>matchesTerms(title,tags,deny)&&!matchesTerms(title,tags,allow);
  const api={normalized,similar,matchesTerms,blocked,videoId};
  if(typeof module!=='undefined') module.exports=api;
  if(typeof window!=='undefined'){
    window.studioHeadlines=api;
    window.dispatchEvent(new Event('content-studio:dependency-ready'));
  }
})();
