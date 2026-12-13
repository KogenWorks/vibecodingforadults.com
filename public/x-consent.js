/* Optional, same-browser X ad measurement and retargeting. Loaded only when the build flag is on. */
(() => {
  const eventId = document.currentScript?.dataset.buyEvent;
  const buyEvent = /^tw-rjojn-[a-z0-9]+$/.test(eventId || '') ? eventId : undefined;
  const cookies = ['vibe_x_click', 'vibe_x_funnel', 'vibe_x_buy', 'vibe_x_retarget', 'vibe_x_engagement'];
  const attrs = '; Path=/; Domain=.vibecodingforadults.com; Secure; SameSite=Lax';
  function saveChoice(visit, maxAge) {
    for (const cookie of cookies) {
      const value = cookie === 'vibe_x_buy' && !buyEvent ? '' : visit;
      document.cookie = `${cookie}=${value}${attrs}; Max-Age=${value ? maxAge : 0}`;
    }
  }
  document.querySelectorAll('[data-x-withdraw]').forEach((button) => {
    button.addEventListener('click', () => {
      saveChoice('', 0);
      const status = document.querySelector('[data-x-withdraw-status]');
      if (status) status.textContent = 'This site will stop sharing your activity with X in this browser.';
    });
  });
  if (location.hostname !== 'vibecodingforadults.com' || location.pathname !== '/') return;
  const url = new URL(location.href);
  const params = url.searchParams;
  if (params.has('x_retarget')) {
    params.delete('x_retarget');
    history.replaceState(history.state, '', url);
  }
  const values = params.getAll('twclid');
  const clickId = values.length === 1 && /^[A-Za-z0-9_-]{1,256}$/.test(values[0]) ? values[0] : undefined;
  const taggedXAd = params.getAll('utm_source').length === 1 && params.get('utm_source') === 'x' &&
    params.getAll('utm_medium').length === 1 && params.get('utm_medium') === 'paid_social';
  const visit = clickId ?? (values.length === 0 && taggedXAd ? 'paid.x' : undefined);
  if (!visit) return;
  function allowed() {
    const active = document.cookie.split('; ');
    return cookies.every(cookie => (cookie === 'vibe_x_buy' && !buyEvent) || active.includes(`${cookie}=${visit}`));
  }
  function startMeasurement() {
    url.search = new URLSearchParams([['x_retarget', '1'], ...params]);
    history.replaceState(history.state, '', url);
    const twq = (...args) => { if (twq.exe) twq.exe(...args); else twq.queue.push(args); };
    twq.queue = [];
    twq.version = '1.1';
    window.twq = twq;
    twq('config', 'rjojn');

    const engagement = new Map([
      ['Trailer Started', 'tw-rjojn-rn9lo'],
      ['Trailer Completed', 'tw-rjojn-rn9li'],
      ['Exercise Started', 'tw-rjojn-rn9lp'],
      ['Exercise Completed', 'tw-rjojn-rn9ln'],
    ]);
    document.addEventListener('course-engagement', event => {
      const tag = engagement.get(event.detail);
      if (tag && allowed()) twq('event', tag, clickId ? { twclid: clickId } : {});
    });

    if (buyEvent) {
      document.addEventListener('submit', (event) => {
        if (!event.target.matches('[data-course-access]')) return;
        if (allowed()) twq('event', buyEvent, clickId ? { twclid: clickId } : {});
      });
    }

    const script = document.createElement('script');
    script.async = true;
    script.referrerPolicy = 'no-referrer';
    script.src = 'https://static.ads-twitter.com/uwt.js';
    document.head.append(script);
  }
  if (allowed()) {
    startMeasurement();
    return;
  }
  saveChoice('', 0);

  const notice = document.createElement('aside');
  notice.setAttribute('aria-label', 'Optional ad measurement');
  notice.className = 'measurement-notice';
  notice.innerHTML = `<p>Can I share your visit, trailer and exercise activity, and purchase activity with X to measure my ads and show you course ads again? <a href="/privacy/">Privacy choices</a></p><div><button type="button" class="button button-secondary" data-yes>Allow</button><button type="button" class="button button-secondary" data-no>Not now</button></div>`;
  notice.querySelector('[data-yes]').addEventListener('click', () => {
    saveChoice(visit, 604800);
    notice.remove();
    startMeasurement();
  }, { once: true });
  notice.querySelector('[data-no]').addEventListener('click', () => { saveChoice('', 0); notice.remove(); });
  document.querySelector('[data-x-measurement-slot]').append(notice);
})();
