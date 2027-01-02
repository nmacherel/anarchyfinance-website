/* Anarchy Finance: Google and Meta tracking. The only place either is called.
   Load at the end of <body>, after the site's own scripts, on every page. */
(function(){
  'use strict';
  const CFG = {
    /* 'off' until compliance confirms. Then 'optout' (on until turned off). 'optin' = only after OK. */
    mode: 'off',
    ga4: 'G-9C0JPK2R6Q',   // Google Analytics web stream
    ads: '',     // AW-XXXXXXXXXX (optional)
    pixel: '1004086212558311'    // Meta dataset "Anarchy Finance Website"
  };
  Object.assign(CFG, window.AF_TRACKING_TEST || {});
  document.documentElement.dataset.tracking = CFG.mode;   // the notice shows Decline beside OK when this is 'optin'

  const CHOICE = 'af_tracking', SRC = 'af_src', LEAD = 'af_lead', KEEP = 90 * 864e5;
  const AD_KEYS = ['utm_source','utm_medium','utm_campaign','utm_term','utm_content','gclid','gbraid','wbraid','fbclid','src'];
  const NO_TAGS = /^\/(start\/(index\.html)?|calculators(\/.*)?)$/;   // /start/thanks/ is allowed
  const EVENTS = {
    lead:      ['generate_lead',     'track',       'Lead'],
    checklist: ['checklist_request'],
    booking:   ['booking_open'],
    phone:     ['phone_tap',         'track',       'Contact']
  };
  const get = (s, k) => { try { return window[s].getItem(k); } catch (e) { return null; } };
  const set = (s, k, v) => { try { v === null ? window[s].removeItem(k) : window[s].setItem(k, v); } catch (e) {} };

  let choice = get('localStorage', CHOICE);
  const allowed = () => CFG.mode === 'optout' ? choice !== 'off' : CFG.mode === 'optin' ? choice === 'on' : false;

  /* ---- where the visitor came from (read before the address is tidied) ---- */
  const q = new URLSearchParams(location.search), now = {};
  AD_KEYS.forEach(k => { if (q.get(k)) now[k] = q.get(k).slice(0, 200); });
  const outside = document.referrer && document.referrer.indexOf(location.origin) !== 0;
  const here = Object.assign({ landing_page: location.pathname, referrer: outside ? document.referrer.slice(0, 300) : '' }, now);
  function stored(){
    try { const s = JSON.parse(get('localStorage', SRC)); if (s && Date.now() - s.at < KEEP) return s.v; } catch (e) {}
    return null;
  }
  /* The ad source is our own record, not a tag: kept unless declined, even while the tags are off. */
  const keepSource = () => CFG.mode === 'optin' ? choice === 'on' : choice !== 'off';
  function remember(){
    if (!keepSource()) return;
    const s = stored();
    const hasAd = o => AD_KEYS.some(k => o[k]);
    const paid = ['gclid','gbraid','wbraid','fbclid'].some(k => now[k]);   // a newer ad click replaces an older source
    if (!s || paid || (!hasAd(s) && hasAd(now))) set('localStorage', SRC, JSON.stringify({ at: Date.now(), v: here }));
  }
  window.afAdSource = () => Object.assign({}, (keepSource() && stored()) || here);

  /* ---- tags ---- */
  let loaded = false, stopped = false;
  const script = src => { const s = document.createElement('script'); s.async = true; s.src = src; document.head.appendChild(s); };
  /* Calculator figures can sit in the address; nothing but ad labels may be sent. */
  function tidyAddress(){
    const keep = new URLSearchParams();
    new URLSearchParams(location.search).forEach((v, k) => { if (AD_KEYS.includes(k)) keep.append(k, v); });
    const hash = location.hash.split('?')[0];
    const url = location.pathname + (String(keep) ? '?' + keep : '') + hash;
    if (url !== location.pathname + location.search + location.hash) history.replaceState(history.state, '', url);
  }
  function load(){
    if (!allowed() || NO_TAGS.test(location.pathname)) return;
    stopped = false;
    if (loaded){ toggle(true); return; }
    if (!(CFG.ga4 || CFG.ads || CFG.pixel)) return;
    loaded = true;
    tidyAddress();
    if (CFG.ga4 || CFG.ads){
      window.dataLayer = window.dataLayer || [];
      window.gtag = function(){ window.dataLayer.push(arguments); };
      gtag('js', new Date());
      const opts = { allow_google_signals: false };
      if (CFG.ga4) gtag('config', CFG.ga4, opts);
      if (CFG.ads) gtag('config', CFG.ads, { allow_enhanced_conversions: false });
      script('https://www.googletagmanager.com/gtag/js?id=' + encodeURIComponent(CFG.ga4 || CFG.ads));
    }
    if (CFG.pixel){
      const f = window.fbq = function(){ f.callMethod ? f.callMethod.apply(f, arguments) : f.queue.push(arguments); };
      window._fbq = f; f.push = f; f.loaded = true; f.version = '2.0'; f.queue = [];
      f.disablePushState = true;
      f('set', 'autoConfig', false, CFG.pixel);   // no button-text or form-field collection
      f('init', CFG.pixel);
      f('track', 'PageView');
      script('https://connect.facebook.net/en_US/fbevents.js');
    }
  }
  function toggle(on){
    [CFG.ga4, CFG.ads].forEach(id => { if (id) window['ga-disable-' + id] = !on; });
    const v = on ? 'granted' : 'denied';
    if (window.gtag) gtag('consent', 'update', { ad_storage: v, analytics_storage: v, ad_user_data: v, ad_personalization: v });
    if (window.fbq) fbq('consent', on ? 'grant' : 'revoke');
  }
  function clearCookies(){
    const host = location.hostname.replace(/^www\./, '');
    document.cookie.split(';').map(c => c.split('=')[0].trim()).filter(n => /^(_ga|_gid|_gat|_gcl|_fbp|_fbc)/.test(n)).forEach(n => {
      ['', '; domain=' + host, '; domain=.' + host, '; domain=' + location.hostname].forEach(d => {
        document.cookie = n + '=; Max-Age=0; path=/' + d;
      });
    });
  }

  window.afTrack = function(name){
    const e = EVENTS[name];
    if (!e || !loaded || stopped || !allowed()) return;
    const form = name === 'lead' ? (/^\/start\//.test(location.pathname) ? 'start_online' : 'contact') : name === 'checklist' ? 'checklist' : '';
    if (window.gtag) gtag('event', e[0], form ? { form_name: form } : {});   // names only, never values
    if (window.fbq && e[1]) fbq(e[1], e[2]);   // Meta gets enquiries and phone taps only
  };

  /* The site's notice buttons: data-tn="on" | "off". */
  document.addEventListener('click', ev => {
    const b = ev.target.closest && ev.target.closest('[data-tn]');
    if (b){
      choice = b.getAttribute('data-tn');
      set('localStorage', CHOICE, choice);
      if (choice === 'off'){ stopped = true; if (loaded) toggle(false); clearCookies(); set('localStorage', SRC, null); }
      else { remember(); load(); }
    }
    if (ev.target.closest && ev.target.closest('a[href^="tel:"]')) window.afTrack('phone');
  }, true);

  if (choice === 'off'){ clearCookies(); set('localStorage', SRC, null); }
  remember();
  load();

  /* Start Online sets sessionStorage af_lead = '1' after a successful send, then goes to /start/thanks/. */
  if (/^\/start\/thanks(\/|$)/.test(location.pathname) && get('sessionStorage', LEAD) === '1'){
    set('sessionStorage', LEAD, null);
    window.afTrack('lead');
  }
})();
