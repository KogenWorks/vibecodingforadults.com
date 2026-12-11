/* Optional, same-browser X ad measurement. Loaded only when the build flag is on. */
(() => {
  const cookies = ['vibe_x_click', 'vibe_x_funnel'];
  const attrs = '; Path=/; Domain=.vibecodingforadults.com; Secure; SameSite=Lax';
  function saveChoice(clickId, maxAge) {
    for (const cookie of cookies) document.cookie = `${cookie}=${clickId}${attrs}; Max-Age=${maxAge}`;
  }
  document.querySelectorAll('[data-x-withdraw]').forEach((button) => {
    button.addEventListener('click', () => {
      saveChoice('', 0);
      const status = document.querySelector('[data-x-withdraw-status]');
      if (status) status.textContent = 'Your X ad measurement choice has been withdrawn.';
    });
  });
  if (location.hostname !== 'vibecodingforadults.com' || location.pathname !== '/') return;
  const values = new URLSearchParams(location.search).getAll('twclid');
  if (values.length !== 1 || !/^[A-Za-z0-9_-]{1,256}$/.test(values[0])) return;
  const notice = document.createElement('aside');
  notice.setAttribute('aria-label', 'Optional ad measurement');
  notice.style.cssText = 'position:fixed;z-index:1000;bottom:1rem;right:1rem;left:1rem;width:auto;max-width:26rem;margin-left:auto;box-sizing:border-box;padding:1rem;background:#fff9f2;color:#222;border:1px solid #222;box-shadow:0 4px 20px #0003';
  notice.innerHTML = '<p>May we share this visit and any checkout or purchase with X to measure our ads? This is optional and does not affect access. <a href="/privacy/">Privacy and withdrawal</a></p><button type="button" data-yes>Allow</button> <button type="button" data-no>Not now</button>';
  notice.querySelector('[data-yes]').addEventListener('click', () => {
    saveChoice(values[0], 604800);
    notice.remove();
    const twq = (...args) => { if (twq.exe) twq.exe(...args); else twq.queue.push(args); };
    twq.queue = [];
    twq.version = '1.1';
    window.twq = twq;
    twq('config', 'rjojn');

    const script = document.createElement('script');
    script.async = true;
    script.referrerPolicy = 'no-referrer';
    script.src = 'https://static.ads-twitter.com/uwt.js';
    document.head.append(script);
  }, { once: true });
  notice.querySelector('[data-no]').addEventListener('click', () => { saveChoice('', 0); notice.remove(); });
  document.body.append(notice);
})();
