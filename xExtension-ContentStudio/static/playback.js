/* SPDX-License-Identifier: GPL-3.0-or-later */
(() => {
  'use strict';

  let apiReady;

  function youtubeAPI() {
    if (window.YT?.Player) return Promise.resolve(window.YT);
    if (!apiReady) {
      apiReady = new Promise((resolve, reject) => {
        const previous = window.onYouTubeIframeAPIReady;
        const script = document.createElement('script');
        script.src = 'https://www.youtube.com/iframe_api';
        const timer = setTimeout(() => reject(new Error('YouTube API unavailable')), 8000);
        window.onYouTubeIframeAPIReady = () => {
          clearTimeout(timer);
          try { previous?.(); } finally { resolve(window.YT); }
        };
        script.onerror = () => {
          clearTimeout(timer);
          reject(new Error('YouTube API unavailable'));
        };
        document.head.append(script);
      });
    }
    return apiReady;
  }

  window.createStudioPlayback = ({el, action, t, safeLink, position, save}) => {
    let current = null;

    function close() {
      current?.finish();
    }

    function open(row) {
      close();
      if (!row.media) return;
      const focus = document.activeElement;
      const isVideo = row.media.kind === 'youtube';
      const start = position(row);
      const dialog = el('dialog', 'studio-player' + (isVideo ? '' : ' studio-podcast-player'));
      dialog.setAttribute('aria-label', row.title);
      dialog.append(action('×', t('close'), () => finish()), el('h2', '', row.title));
      const status = el('p', 'studio-status');
      status.setAttribute('aria-live', 'polite');
      let frame, audio, controller, timer;
      let stopped = false, played = false, ended = false, lastSample = start;
      let lastSaved = start;
      const session = {finish};
      current = session;

      function sample() {
        try {
          if (audio && Number.isFinite(audio.duration)) {
            lastSample = {seconds: audio.currentTime, duration: audio.duration, finished: ended};
          }
          if (controller?.getDuration?.() > 0) {
            lastSample = {seconds: controller.getCurrentTime(), duration: controller.getDuration(), finished: ended};
          }
        } catch {
          // The cross-origin player can vanish before a close event.
        }
        return lastSample;
      }

      function checkpoint(force = false) {
        if (!played) return;
        const next = sample();
        if (!next || (!next.finished && next.seconds < 2 && !lastSaved) ||
            (!force && lastSaved && Math.abs(lastSaved.seconds - next.seconds) < 5 && lastSaved.finished === next.finished)) return;
        lastSaved = next;
        save(row, next);
      }

      function onVisibility() {
        if (document.visibilityState === 'hidden') checkpoint(true);
      }

      function onPageHide() {
        // Ending the page is distinct from a backgrounded podcast tab.
        finish();
      }

      function finish() {
        if (stopped) return;
        stopped = true;
        checkpoint(true);
        clearInterval(timer);
        document.removeEventListener('visibilitychange', onVisibility);
        window.removeEventListener('pagehide', onPageHide);
        if (audio) {
          audio.pause();
          audio.removeAttribute('src');
          audio.load();
        }
        // Removing the iframe also stops audio when the API was blocked.
        try { controller?.destroy(); } catch {}
        frame?.remove();
        if (dialog.open) dialog.close();
        dialog.remove();
        if (current === session) current = null;
        document.body.classList.remove('studio-overlay-open');
        if (focus?.isConnected) focus.focus({preventScroll: true});
      }

      if (isVideo) {
        if (!/^[\w-]{11}$/.test(row.media.key)) {
          finish();
          return;
        }
        frame = el('iframe');
        frame.title = row.title;
        const src = new URL('https://www.youtube.com/embed/' + row.media.key);
        src.searchParams.set('playsinline', '1');
        src.searchParams.set('rel', '0');
        src.searchParams.set('origin', location.origin);
        src.searchParams.set('enablejsapi', '1');
        if (start?.seconds) src.searchParams.set('start', String(Math.floor(start.seconds)));
        frame.src = src.href;
        frame.allow = 'encrypted-media; picture-in-picture; fullscreen';
        frame.allowFullscreen = true;
        frame.referrerPolicy = 'strict-origin-when-cross-origin';
        dialog.append(frame);
        youtubeAPI().then(api => {
          if (stopped || !frame.isConnected) return;
          controller = new api.Player(frame, {
            events: {
              onStateChange(event) {
                if (stopped) return;
                if (event.data === api.PlayerState.PLAYING) {
                  played = true;
                  ended = false;
                } else if (event.data === api.PlayerState.PAUSED || event.data === api.PlayerState.ENDED) {
                  ended = event.data === api.PlayerState.ENDED;
                  checkpoint(true);
                }
              },
              onError() {
                if (!stopped) status.textContent = t('player_unavailable');
              },
            },
          });
        }).catch(() => {
          if (!stopped) status.textContent = t('progress_unavailable');
        });
      } else {
        const url = safeLink(row.media.url);
        if (!url) {
          finish();
          return;
        }
        audio = el('audio');
        audio.controls = true;
        audio.preload = 'metadata';
        audio.src = url;
        audio.addEventListener('loadedmetadata', () => {
          if (start?.seconds && start.seconds < audio.duration) audio.currentTime = start.seconds;
        }, {once: true});
        audio.addEventListener('play', () => { played = true; ended = false; });
        audio.addEventListener('pause', () => { if (!stopped) checkpoint(true); });
        audio.addEventListener('seeked', () => { if (!stopped) checkpoint(true); });
        audio.addEventListener('ended', () => { ended = true; checkpoint(true); });
        audio.addEventListener('error', () => { if (!stopped) status.textContent = t('player_unavailable'); });
        const cover = row.cover && safeLink(row.cover);
        if (cover) {
          const image = el('img', 'studio-podcast-cover');
          image.src = cover;
          image.alt = '';
          dialog.append(image);
        }
        dialog.append(audio);
        const skips = el('div', 'studio-skips');
        for (const shift of [-15, -5, 5, 15]) {
          const label = t(shift < 0 ? 'back_seconds' : 'forward_seconds').replace('{seconds}', String(Math.abs(shift)));
          skips.append(action((shift > 0 ? '+' : '−') + Math.abs(shift) + 's', label, () => {
            if (Number.isFinite(audio.duration)) audio.currentTime = Math.max(0, Math.min(audio.duration, audio.currentTime + shift));
          }));
        }
        dialog.append(skips);
      }

      if (row.url && safeLink(row.url)) {
        const link = el('a', 'studio-action', t('original'));
        link.href = safeLink(row.url);
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
        dialog.append(link);
      }
      dialog.append(status);
      dialog.addEventListener('cancel', event => { event.preventDefault(); finish(); });
      dialog.addEventListener('close', finish, {once: true});
      document.addEventListener('visibilitychange', onVisibility);
      window.addEventListener('pagehide', onPageHide);
      timer = setInterval(() => checkpoint(), 10000);
      document.body.append(dialog);
      dialog.showModal();
      document.body.classList.add('studio-overlay-open');
    }

    return {open, close};
  };
  window.dispatchEvent(new Event('content-studio:dependency-ready'));
})();
