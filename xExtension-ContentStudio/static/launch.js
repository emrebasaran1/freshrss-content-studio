(() => {
  function links() {
    const cfg=window.context?.extensions?.contentStudio;
    const anchor=document.querySelector('#global .nav_menu');
    if (!anchor || !cfg || document.getElementById('studio-start')) return;
    const nav=document.createElement('nav');
    nav.id='studio-start';
    nav.setAttribute('aria-label',cfg.messages.streams);
    for (const [key,id] of Object.entries(cfg.categories)) {
      if (!(id>0)) continue;
      const link=document.createElement('a');
      link.textContent=cfg.messages[key];
      link.className='btn';
      link.href='?get=c_'+Number(id)+'&state=3&order=DESC&sort=date';
      nav.append(link);
    }
    if(nav.childElementCount) anchor.after(nav);
  }
  document.addEventListener('freshrss:globalContextLoaded',links);
  window.addEventListener('load',links);
  links();
})();
