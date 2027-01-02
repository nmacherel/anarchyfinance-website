/* Comparison rate shown beside an entered rate: $150,000 over 25 years, with typical fees */
function afComparison(rate){
  if (!(rate > 0)) return '-';
  const L = 150000, n = 300, pay = L * (rate / 1200) / (1 - Math.pow(1 + rate / 1200, -n));
  let lo = rate, hi = rate + 5;
  for (let k = 0; k < 50; k++){
    const mid = (lo + hi) / 2, q = 1 + mid / 1200; let v = 600 - L;
    for (let m = 1; m <= n; m++) v += (pay + (m % 12 ? 0 : 395) + (m === n ? 350 : 0)) / Math.pow(q, m);
    if (v > 0) lo = mid; else hi = mid;
  }
  return ((lo + hi) / 2).toFixed(2) + '% p.a.*';
}
/* =========================================================
   LIVE GOOGLE REVIEWS
   To pull reviews straight from Google, add a Google Maps
   Platform API key (Places API (New) enabled, restricted to
   your domain) and your Google Business Place ID below.
   Leave blank to show the reviews written into the page.
   ========================================================= */
/* Form endpoint (Google Apps Script web app URL). The same endpoint the Start Online funnel uses. Leave empty to fall back to email. */
const SUBMIT_URL = "https://script.google.com/macros/s/AKfycbxYUJxUU2IroiDU3WwfuHBcM60ZWsu2G5DZWwiz0YCv919ew8IdZ667rzcurDMeDnM/exec";
/* Where the First Home Buyer Checklist PDF lives on the website (kept beside this file) */
const CHECKLIST_PDF_URL = "/AF-First-Home-Buyer-Checklist.pdf";
/* Google Calendar appointment schedule: paste the booking page link here to show the calendar on the Contact page */
const AF_BOOKING_URL = "https://calendar.google.com/calendar/appointments/schedules/AcZssZ0iEeK3uSxi-pBjAVp11gHqNxfotZL1PZAWSIKYifAUVeGDu-dqRNE3rXvSDxJ9nrGUSgTIqWXG";
if (AF_BOOKING_URL && document.getElementById("booking")){ document.getElementById('booking').classList.add('on'); document.getElementById('bookFrame').src = AF_BOOKING_URL + (AF_BOOKING_URL.includes('?') ? '&' : '?') + 'gv=true'; }
const AF_GOOGLE = { apiKey: "AIzaSyCgkv_wXdktXiqSVQIw8cvnZOiHNQ5AffA", placeId: "ChIJd7ivNRAOEaURQuunfFGiPxY" };

(function(){
  /* On the split site each page only holds its own sections, so a missing element returns a detached stand-in instead of null. */
  const $ = s => document.querySelector(s) || document.createElement('div'), $$ = s => [...document.querySelectorAll(s)];

  /* ---------- Router ---------- */
  const pages = $$('.page');
  let pendingTab = null;
  function route(){
    const raw = (location.hash || '').slice(1).split('?')[0];
    const single = pages.length === 1;
    const tabs = $$('.ct-pan').map(p => p.dataset.ct);
    let tab = tabs.includes(raw) ? raw : null;
    let page = single ? pages[0] : pages.find(p => p.dataset.page === (tab ? 'calculators' : (raw || 'home')));
    let el = null;
    if (raw && !tab && (!page || single)) { el = document.getElementById(raw); if (el && el.classList.contains('page')) el = null; }
    if (!page) page = (el && el.closest('.page')) || pages[0];
    if (page.dataset.page === 'calculators' && !tab) tab = 'calculator';
    if (page.dataset.page === 'something-else' && raw && !el && window.CSS && document.querySelector('#seTabs .tab[data-t="' + CSS.escape(raw) + '"]')) pendingTab = raw;
    pages.forEach(p => p.classList.toggle('active', p === page));
    document.title = page.dataset.title;
    if (tab){ page.querySelectorAll('.ct-pan').forEach(p => { p.hidden = p.dataset.ct !== tab; if (!p.hidden) document.title = p.dataset.title; }); page.querySelectorAll('.ct-tabs a').forEach(a => a.setAttribute('aria-selected', a.dataset.ct === tab)); }
    $$('[data-nav]').forEach(a => { const on = a.dataset.nav === page.dataset.page; a.classList.toggle('active', on); on ? a.setAttribute('aria-current','page') : a.removeAttribute('aria-current'); });
    if (typeof more !== 'undefined') more.classList.remove('open');
    if (el) requestAnimationFrame(() => el.scrollIntoView()); else window.scrollTo(0,0);
    closeMenu();
    observeReveals(page);
    if (page.dataset.page === 'something-else' && pendingTab){ selectTab(pendingTab); pendingTab = null; }
    updateSteps();
  }
  window.addEventListener('hashchange', route);

  /* ---------- Mobile menu ---------- */
  const burger = $('#burger'), mnav = $('#mnav');
  function closeMenu(){ mnav.classList.remove('open'); burger.setAttribute('aria-expanded','false'); document.body.style.overflow=''; }
  burger.addEventListener('click', () => { const o = mnav.classList.toggle('open'); burger.setAttribute('aria-expanded', o); document.body.style.overflow = o ? 'hidden' : ''; });

  /* ---------- Header + back to top ---------- */
  const hdr = $('#hdr'), totop = $('#totop');
  let lastY = scrollY;
  const foldMenus = () => {
    if (hdr.classList.contains('fold')) return;
    hdr.classList.add('fold');
    const f = document.activeElement; if (f && f.closest('#navl')) f.blur();   // a picked link keeps focus, which would hold the menu open
    more.classList.remove('open'); moreBtn.setAttribute('aria-expanded','false');
  };
  const unfold = () => hdr.classList.remove('fold');
  hdr.addEventListener('mouseleave', unfold);
  hdr.addEventListener('mouseover', e => { const t = e.target.closest('.dd,.more'); if (t && !t.contains(e.relatedTarget)) unfold(); });
  hdr.addEventListener('focusin', unfold);
  hdr.addEventListener('click', e => { if (e.target.closest('.ddm a,.drop a')) foldMenus(); });
  addEventListener('scroll', () => {
    const y = scrollY;
    hdr.classList.toggle('scrolled', y > 20);
    if (Math.abs(y - lastY) > 6){
      const down = y > lastY && y > 120;
      if (down) foldMenus();
      hdr.classList.toggle('hide', down && !mnav.classList.contains('open'));
      lastY = y;
    }
    totop.classList.toggle('show', y > 700); updateSteps();
  }, {passive:true});
  totop.addEventListener('click', () => scrollTo({top:0, behavior:'smooth'}));

  /* ---------- Priority nav: links that don't fit go into "More" ---------- */
  const navl = $('#navl'), more = $('#more'), drop = $('#drop'), moreBtn = more.querySelector('button');
  const links = [...navl.querySelectorAll(':scope > a, :scope > .dd')];
  const phoneLink = document.querySelector('.hphone');
  // the menu fits only if its last item stops at least 50px short of the phone number
  const GAP = 50, textEnd = el => { const k = el.matches('a') ? el : el.querySelector('a,button'); return k.getBoundingClientRect().right - parseFloat(getComputedStyle(k).paddingRight); };
  const fits = () => { const v = [...navl.children].filter(e => e.offsetWidth), l = v[v.length - 1];
    return !l || phoneLink.getBoundingClientRect().left + parseFloat(getComputedStyle(phoneLink).paddingLeft) - textEnd(l) >= GAP; };
  function fitNav(){
    links.forEach(a => { a.classList.remove('hide'); }); drop.innerHTML=''; more.classList.remove('show');
    if (getComputedStyle(navl).display === 'none') return;
    if (fits()) return;
    more.classList.add('show');
    // Contact is the last to go, so it stays in view on laptops
    const last = links.filter(a => a.dataset.nav === 'contact'), out = [];
    const first = ['articles','about','something-else','calculators','refinance','next-home','first-home'], order = a => first.indexOf(a.dataset.nav || a.firstElementChild.dataset.nav);
    [...links.filter(a => !last.includes(a)).sort((a, b) => order(a) - order(b)), ...last].some(a => {
      if (fits()) return true;
      a.classList.add('hide'); out.push(a);
    });
    links.filter(a => out.includes(a)).forEach(a => drop.append(a.cloneNode(true)));
  }
  moreBtn.addEventListener('click', e => { e.stopPropagation(); const o = more.classList.toggle('open'); moreBtn.setAttribute('aria-expanded', o); });
  more.addEventListener('mouseleave', () => { more.classList.remove('open'); moreBtn.setAttribute('aria-expanded','false'); });
  document.addEventListener('click', () => { more.classList.remove('open'); moreBtn.setAttribute('aria-expanded','false'); });
  addEventListener('resize', fitNav); document.fonts && document.fonts.ready.then(fitNav); fitNav();
  // check again if the space for the menu changes without a window resize
  if ('ResizeObserver' in window){ const ro = new ResizeObserver(fitNav); ['.logo', '.navl', '.navr'].forEach(s => ro.observe(hdr.querySelector(s))); }

  /* ---------- Skip link: move focus without changing the address ---------- */
  /* ---------- Calculators: the shorter column follows down so both columns finish level ---------- */
  if ('ResizeObserver' in window){
    const cols = $$('.ct-pan .bc > *, .ct-pan .rp:not(.rp-chartw) > *');
    const setTop = el => { if (el.offsetHeight) el.style.setProperty('--st', Math.min(110, innerHeight - el.offsetHeight - 24) + 'px'); };
    const ro = new ResizeObserver(es => es.forEach(e => setTop(e.target)));
    cols.forEach(c => ro.observe(c));
    addEventListener('resize', () => cols.forEach(setTop));
  }

  document.querySelector('.skip').addEventListener('click', e => { e.preventDefault(); document.getElementById('main').focus(); });

  /* ---------- Carousels ---------- */
  function carousel(track, prev, next, dotsEl){
    const cards = () => [...track.children];
    const stepW = () => { const c = cards()[0]; return c ? c.getBoundingClientRect().width + parseFloat(getComputedStyle(track).columnGap || 20) : 300; };
    const inner = () => { const cs = getComputedStyle(track); return track.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight); };
    const perView = () => Math.max(1, Math.floor(inner() / stepW() + 0.1));
    const maxL = () => track.scrollWidth - track.clientWidth;
    const pages = () => Math.max(1, Math.ceil(cards().length / perView()));
    const pos = i => {
      if (i <= 0) return 0;
      const cs = getComputedStyle(track), gap = parseFloat(cs.columnGap || 20), per = perView();
      let x = i * per * stepW();
      if (track.dataset.peek && per > 1) x += parseFloat(cs.paddingLeft) - (track.clientWidth - per * stepW() + gap) / 2;   // centre the set, part-cards showing both sides
      return Math.max(0, Math.min(maxL(), x));
    };
    const curPage = () => { let best = 0, d = 1e9; for (let i = 0; i < pages(); i++){ const dd = Math.abs(pos(i) - track.scrollLeft); if (dd < d){ d = dd; best = i; } } return best; };
    prev.addEventListener('click', () => track.scrollTo({left: pos(curPage() - 1)}));
    next.addEventListener('click', () => track.scrollTo({left: pos(Math.min(pages() - 1, curPage() + 1))}));
    function sync(){
      prev.disabled = track.scrollLeft <= 2; next.disabled = track.scrollLeft >= maxL() - 2;
      if (dotsEl){
        const n = pages();
        if (dotsEl.children.length !== n){ dotsEl.innerHTML=''; for(let i=0;i<n;i++){ const b=document.createElement('button'); b.type='button'; b.setAttribute('aria-label','Go to slide '+(i+1)+' of '+n); b.addEventListener('click',()=>track.scrollTo({left:pos(i)})); dotsEl.appendChild(b);} }
        const cur = curPage();
        [...dotsEl.children].forEach((d,i)=>{ d.classList.toggle('on', i===cur); if (i===cur) d.setAttribute('aria-current','true'); else d.removeAttribute('aria-current'); });
      }
    }
    track.addEventListener('scroll', () => requestAnimationFrame(sync), {passive:true});
    addEventListener('resize', sync); setTimeout(sync, 50);
    return sync;
  }
  const syncReviews = carousel($('#reviews'), $('#revPrev'), $('#revNext'));
  carousel($('#offers'), $('#offPrev'), $('#offNext'), $('#offDots'));

  /* ---------- Reviews: read more ---------- */
  function bindReview(r){
    const b = r.querySelector('.more');
    b.addEventListener('click', () => { const o = r.classList.toggle('open'); b.textContent = o ? 'Show less' : 'Read more'; b.setAttribute('aria-expanded', o); });
  }
  $$('.rev').forEach(bindReview);

  /* ---------- Live Google reviews (Places API New) ---------- */
  function esc(s){ return String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }
  function keyLine(text){
    const sents = text.replace(/\s+/g,' ').trim().match(/[^.!?]+[.!?]+/g) || [text];
    let best = sents[0];
    for (const s of sents){ if (s.length >= 40 && s.length <= 150){ best = s; break; } }
    best = best.trim(); if (best.length > 160) best = best.slice(0,157).replace(/\s+\S*$/,'') + '…';
    return (sents[0].trim() === best ? '“' : '“…') + best + '”';
  }
  window.afInitReviews = async function(){
    try{
      const { Place } = await google.maps.importLibrary('places');
      const place = new Place({ id: AF_GOOGLE.placeId });
      await place.fetchFields({ fields: ['rating','userRatingCount','reviews','googleMapsURI'] });
      if (place.rating) $('#gRating').textContent = place.rating.toFixed(1);
      const revs = (place.reviews || []).filter(r => (r.rating||0) >= 4 && (r.text||'').trim());
      if (!revs.length) return;
      $('#reviews').innerHTML = revs.map(r => {
        const name = esc((r.authorAttribution && r.authorAttribution.displayName || 'Google user').split(' ')[0]);
        const text = r.text || '';
        const paras = esc(text).split(/\n+/).map(p => '<p>'+p+'</p>').join('');
        return '<article class="rev"><p class="key">'+esc(keyLine(text))+'</p><div class="full">'+paras+'</div><button class="more" aria-expanded="false">Read more</button><div class="who"><strong>'+name+'</strong></div></article>';
      }).join('');
      $$('#reviews .rev').forEach(bindReview);
      // Google's terms require this attribution whenever live reviews are shown
      $('#gSrc').innerHTML = '<span>Google Maps' + (place.userRatingCount ? ' · ' + place.userRatingCount + ' reviews' : '') + '</span>' + (place.googleMapsURI ? '<a class="btn sm" href="'+esc(place.googleMapsURI)+'" target="_blank" rel="noopener">See all reviews</a>' : '');
      syncReviews();
    }catch(e){ console.warn('Google reviews unavailable, showing saved reviews.', e); }
  };
  if (AF_GOOGLE.apiKey && AF_GOOGLE.placeId && document.getElementById('reviews')){   // only the home page shows them, and each load counts towards Google's limit
    const s = document.createElement('script');
    s.src = 'https://maps.googleapis.com/maps/api/js?key=' + encodeURIComponent(AF_GOOGLE.apiKey) + '&v=weekly&loading=async&callback=afInitReviews';
    s.async = true; document.head.appendChild(s);
  }

  /* ---------- Floating First Home Buyer guide: the cover and glossary page drift apart as you scroll ---------- */
  const guides = $$('.guide');
  if (guides.length && !matchMedia('(prefers-reduced-motion: reduce)').matches){
    const moveGuide = () => guides.forEach(g => {
      const r = g.getBoundingClientRect(); if (!r.height) return;
      const p = Math.max(-1, Math.min(1, (r.top + r.height/2 - innerHeight/2) / (innerHeight/2)));
      g.style.setProperty('--p', p.toFixed(3));
    });
    addEventListener('scroll', () => requestAnimationFrame(moveGuide), {passive:true}); moveGuide();
  }

  /* ---------- Questions: opening one closes the last ---------- */
  $$('.faq').forEach(f => f.addEventListener('toggle', e => {
    if (e.target.open) f.querySelectorAll('details[open]').forEach(d => { if (d !== e.target) d.open = false; });
  }, true));

  /* ---------- Situation pickers ---------- */
  $$('[data-picker]').forEach(g => g.querySelectorAll('.pick').forEach(b => b.addEventListener('click', () => {
    g.querySelectorAll('.pick').forEach(x => x.setAttribute('aria-selected', x === b));
    g.parentElement.querySelectorAll('.pan').forEach(p => p.classList.toggle('on', p.dataset.k === b.dataset.k));
  })));

  /* ---------- Page tools (equity, refinance saving, rental yield) ---------- */
  const fmtv = (el) => { const v = +el.value, f = el.dataset.fmt;
    return f === 'aud' ? '$' + Math.round(v).toLocaleString('en-AU') : f === 'pct' ? v.toFixed(2).replace(/0$/,'') + '%' : f === 'rate' ? v.toFixed(2) + '%' : v + ' years'; };
  const money = n => '$' + Math.round(n).toLocaleString('en-AU');
  const pmt = (P, ratePct, yrs) => { const i = ratePct/100/12, n = yrs*12; return i ? P*i/(1-Math.pow(1+i,-n)) : P/n; };
  const tools = {
    eqTool: v => { const sell = v.eqV - v.eqL - v.eqV*v.eqS/100, keep = v.eqV*0.8 - v.eqL;
      $('#eqSell').textContent = money(Math.max(0, sell)); $('#eqKeep').textContent = money(Math.max(0, keep)); },
    rfTool: v => { $('#rfRC').textContent = afComparison(+v.rfR); const now = pmt(v.rfB, v.rfR, v.rfY), lower = pmt(v.rfB, Math.max(0, v.rfR - v.rfD), v.rfY);
      $('#rfM').textContent = money(now - lower); $('#rfT').textContent = money((now - lower)*12); },
    ryTool: v => { $('#ryY').textContent = (v.ryR*52/v.ryP*100).toFixed(1) + '%'; $('#ryA').textContent = money(v.ryR*52); }
  };
  Object.keys(tools).forEach(id => { const box = $('#'+id); if (!box) return;
    const run = () => { const v = {}; box.querySelectorAll('input[type=range]').forEach(i => { v[i.id] = +i.value; $('#'+i.id+'O').textContent = fmtv(i); }); tools[id](v); };
    box.querySelectorAll('input[type=range]').forEach(i => i.addEventListener('input', run)); run(); });

  /* ---------- Checklist sign-up: saves the lead, emails the PDF (via the shared endpoint), shows the download ---------- */
  const formShown = Date.now();
  $$('.cl-form').forEach(f => f.addEventListener('submit', async e => {
    e.preventDefault();
    const fn = f.elements.first_name, em = f.elements.email, note = f.querySelector('.clnote');
    const bad = [fn, em].filter(i => !i.value.trim() || (i.type === 'email' && !/^\S+@\S+\.\S+$/.test(i.value)));
    [fn, em].forEach(i => i.style.borderColor = bad.includes(i) ? '#8a3b2b' : '');
    if (bad.length){ note.textContent = 'Please add your first name and a valid email.'; bad[0].focus(); return; }
    const btn = f.querySelector('button'); btn.disabled = true;
    const done = (msg) => { note.innerHTML = ''; note.append(msg + ' '); const a = document.createElement('a'); a.href = CHECKLIST_PDF_URL; a.target = '_blank'; a.rel = 'noopener'; a.className = 'btn sm dl'; a.textContent = 'Download it now'; note.append(a); btn.disabled = false; };
    if (!SUBMIT_URL){ done('Here’s your checklist.'); return; }
    note.textContent = 'Sending…';
    try{
      const res = await fetch(SUBMIT_URL, {method:'POST', headers:{'Content-Type':'text/plain;charset=utf-8'}, body: JSON.stringify({
        source:'checklist', first_name:fn.value.trim(), email:em.value.trim(), marketing_consent:f.elements.marketing_consent.checked,
        page:location.origin + location.pathname, website:f.elements.website.value, elapsed_ms:Date.now() - formShown, ...afSource() })});
      const out = await res.json();
      if (out.ok){ if (window.afTrack) afTrack('checklist'); done('Thanks, ' + fn.value.trim() + '. We’re emailing the checklist to ' + em.value.trim() + '. If it doesn’t turn up, you can get it here.'); f.querySelector('.clrow').hidden = true; f.querySelector('.clc').hidden = true; return; }
      note.textContent = out.error === 'invalid_email' ? 'That email address doesn’t look right. Please check it.' : 'Something went wrong. Please try again.';
    }catch(err){ note.textContent = 'We couldn’t send it just now. Please try again in a moment.'; }
    btn.disabled = false;
  }));

  /* ---------- Mini borrowing range ---------- */
  const k = n => n >= 1e6 ? '$' + (n/1e6).toFixed(2).replace(/\.?0+$/,'') + 'm' : '$' + Math.round(n/5000)*5 + 'k';
  const aud = n => '$' + Math.round(n).toLocaleString('en-AU');
  function mini(){
    const inc = +$('#mInc').value, sav = +$('#mSav').value;
    $('#mIncO').textContent = aud(inc); $('#mSavO').textContent = aud(sav);
    const lo = inc * 3.7, hi = inc * 5;                // indicative income multiples, under the 6x DTI cap
    const usable = sav * 0.92;                         // keep ~8% of savings aside for upfront costs
    $('#mBorrow').textContent = k(lo) + ' – ' + k(hi);
    $('#mPrice').textContent = k(lo + usable) + ' – ' + k(hi + usable);
  }
  ['#mInc','#mSav'].forEach(s => $(s).addEventListener('input', mini)); mini();

  /* ---------- Step timelines ---------- */
  $$('.steps').forEach(list => list.querySelectorAll('.step').forEach(s => s.addEventListener('click', e => {
    if (e.target.closest('a')) return;
    const willOpen = !s.classList.contains('open');
    list.querySelectorAll('.step').forEach(x => x.classList.remove('open'));
    if (willOpen) s.classList.add('open');
    updateSteps();
  })));
  function updateSteps(){
    $$('.page.active .steps').forEach(list => {
      const items = [...list.querySelectorAll('.step')], prog = list.querySelector('.prog');
      const mid = innerHeight * 0.62; let last = 0;
      items.forEach((s,i) => { if (s.getBoundingClientRect().top < mid || s.classList.contains('open')) last = Math.max(last, i); });
      items.forEach((s,i) => s.classList.toggle('on', i <= last));
      prog.style.height = (items[last].getBoundingClientRect().top - list.getBoundingClientRect().top + 12) + 'px';
    });
  }

  /* ---------- Something else tabs ---------- */
  function selectTab(t){
    $$('#seTabs .tab').forEach(b => b.setAttribute('aria-selected', b.dataset.t === t));
    $$('.panel').forEach(p => p.classList.toggle('on', p.dataset.p === t));
  }
  $$('#seTabs .tab').forEach(b => b.addEventListener('click', () => selectTab(b.dataset.t)));
  document.addEventListener('click', e => { const a = e.target.closest && e.target.closest('a[data-tab]'); if (!a) return; pendingTab = a.dataset.tab;
    const pg = $('.page.active'); if (pg && pg.dataset.page === 'something-else' && (pages.length === 1 || location.hash === '#something-else')){ selectTab(pendingTab); pendingTab = null; } });

  /* ---------- Contact form: posts to the shared Apps Script endpoint, falls back to email ---------- */
  const cfShown = Date.now();
  $('#cf').addEventListener('submit', async e => {
    e.preventDefault();
    const req = ['#fn','#em'].map(s => $(s));
    const bad = req.filter(i => !i.value.trim() || (i.type==='email' && !/^\S+@\S+\.\S+$/.test(i.value)));
    req.forEach(i => i.style.borderColor = bad.includes(i) ? '#8a3b2b' : '');
    if (bad.length){ $('#cfNote').textContent = 'Please add your first name and a valid email.'; bad[0].focus(); return; }
    const topic = e.target.querySelector('input[name=topic]:checked').value;
    const payload = { source:'contact', topic, first_name:$('#fn').value.trim(), surname:$('#ln').value.trim(), email:$('#em').value.trim(),
      phone:$('#ph').value.trim(), best_time:$('#when').value, message:$('#msg').value.trim(), page:location.origin + location.pathname,
      website:$('#cfHp').value, elapsed_ms:Date.now() - cfShown, ...afSource() };
    const btn = e.target.querySelector('button[type=submit]');
    if (SUBMIT_URL){
      btn.disabled = true; $('#cfNote').textContent = 'Sending…';
      try{
        const res = await fetch(SUBMIT_URL, {method:'POST', headers:{'Content-Type':'text/plain;charset=utf-8'}, body:JSON.stringify(payload)});
        const out = await res.json();
        if (out.ok){ if (window.afTrack) afTrack('lead'); e.target.reset(); $('#cfNote').textContent = 'Thanks, ' + payload.first_name + '. We’ll be in touch shortly.'; btn.disabled = false; return; }
        $('#cfNote').textContent = out.error === 'invalid_email' ? 'That email address doesn’t look right. Please check it.' : 'Something went wrong. Please try again, or email nic@anarchyfinance.com.au.';
      }catch(err){ $('#cfNote').textContent = 'Something went wrong. Please try again, or email nic@anarchyfinance.com.au.'; }
      btn.disabled = false; return;
    }
    const body = `Name: ${payload.first_name} ${payload.surname}\nEmail: ${payload.email}\nPhone: ${payload.phone}\nTopic: ${topic}\nBest time: ${payload.best_time}\n\n${payload.message}`;
    location.href = 'mailto:nic@anarchyfinance.com.au?subject=' + encodeURIComponent('Website enquiry: ' + topic) + '&body=' + encodeURIComponent(body);
    $('#cfNote').textContent = 'Your email app should open with your message ready to send.';
  });

  /* ---------- Reveal on scroll ---------- */
  const io = 'IntersectionObserver' in window ? new IntersectionObserver(es => es.forEach(en => { if (en.isIntersecting){ en.target.classList.add('in'); io.unobserve(en.target); } }), {threshold:.1}) : null;
  function observeReveals(page){ page.querySelectorAll('.rv:not(.in)').forEach(el => io ? io.observe(el) : el.classList.add('in')); }

  route();
})();
;
/* =================== Repayment calculator =================== */
(function(){
  const root = document.getElementById('rp'); if (!root) return;
  const $ = id => document.getElementById(id);
  /* ---- engine: period-by-period amortisation with offset, extras, lump sum, IO ---- */
  function annuity(P, r, n){ if (n <= 0) return P; return r === 0 ? P / n : P * r / (1 - Math.pow(1 + r, -n)); }
  function simulate(p){
    const f = p.f, r = p.rate / 100 / f, N = Math.round(p.years * f), ioN = Math.min(Math.round((p.io || 0) * f), N - f);
    const piPay = annuity(p.P, r, N - Math.max(ioN, 0));
    const lumpAt = p.lump > 0 ? Math.max(1, Math.round((p.lumpYr - 1) * f) + 1) : -1;
    const offAdd = (p.offAdd || 0) * 12 / f;
    let bal = p.P, off = p.offset || 0, k = 0, totInt = 0, totPaid = 0, cover = 0, ioPay = 0;
    const bals = [bal], offs = [off], years = [];
    let yr = {paid:0, int:0};
    const cap = N * 3;
    while (bal > 0.005 && k < cap){
      k++;
      if (k === lumpAt){ const l = Math.min(bal, p.lump); bal -= l; totPaid += l; yr.paid += l; }
      const int = Math.max(0, bal - off) * r;
      const sched = k <= ioN ? int : piPay;
      if (k === 1) ioPay = int;
      let pay = Math.max(sched, 0) + (p.extra || 0);
      if (pay > bal + int) pay = bal + int;
      bal = bal + int - pay; if (bal < 0.005) bal = 0;
      totInt += int; totPaid += pay; yr.paid += pay; yr.int += int;
      off += offAdd;
      if (!cover && bal > 0 && off >= bal && (p.offset > 0 || offAdd > 0)) cover = k;
      bals.push(bal); offs.push(off);
      if (k % f === 0 || bal === 0){ years.push({y: Math.ceil(k / f), paid: yr.paid, int: yr.int, bal, off: Math.min(off, Infinity)}); yr = {paid:0, int:0}; }
    }
    const fees = (p.fee || 0) * k / f;
    return {k, totInt, totPaid, fees, piPay, ioPay, ioN, bals, offs, years, cover, done: bal === 0};
  }
  /* smallest extra per period that clears the loan within `target` periods */
  function extraFor(p, target){
    if (simulate({...p, extra:0}).k <= target) return 0;
    let lo = 0, hi = p.P;
    for (let i = 0; i < 40; i++){ const m = (lo + hi) / 2; if (simulate({...p, extra:m}).k <= target) hi = m; else lo = m; }
    return Math.ceil(hi);
  }

  /* ---- formatting ---- */
  const aud = n => (n < 0 ? '-$' : '$') + Math.round(Math.abs(n)).toLocaleString('en-AU');
  const short = n => n >= 1e6 ? '$' + (n / 1e6).toFixed(n % 1e6 ? 1 : 0) + 'M' : n >= 1e3 ? '$' + Math.round(n / 1e3) + 'k' : '$' + Math.round(n);
  const UNIT = {12:'month', 26:'fortnight', 52:'week'};
  const start = new Date(); start.setDate(1);
  const dateAt = (k, f) => { const d = new Date(start); d.setMonth(d.getMonth() + Math.round(k * 12 / f)); return d.toLocaleDateString('en-AU', {month:'short', year:'numeric'}); };
  function dur(k, f){
    const m = Math.round(k * 12 / f), y = Math.floor(m / 12), r = m % 12;
    return [y ? y + (y === 1 ? ' yr' : ' yrs') : '', r ? r + (r === 1 ? ' mth' : ' mths') : ''].filter(Boolean).join(' ') || '0 mths';
  }
  const esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

  /* ---- inputs ---- */
  const num = el => { const v = parseFloat(String(el.value).replace(/[^0-9.]/g, '')); return isFinite(v) ? v : 0; };
  const fmtMoney = el => { el.value = Math.round(num(el)).toLocaleString('en-AU'); };
  const radio = n => document.querySelector('input[name=' + n + ']:checked').value;
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  let freq = 12;

  function read(){
    const years = clamp(Math.round(num($('rpTerm'))) || 30, 1, 40);
    const io = radio('rpType') === 'io' ? clamp(Math.round(num($('rpIo'))), 1, Math.min(10, years - 1)) : 0;
    return {
      P: clamp(num($('rpAmt')), 1000, 2e7), rate: clamp(num($('rpRate')), 0, 30), years, f: freq, io,
      extra: num($('rpExtra')), offset: num($('rpOff')), offAdd: num($('rpOffAdd')),
      lump: num($('rpLump')), lumpYr: clamp(Math.round(num($('rpLumpYr'))) || 1, 1, years), fee: num($('rpFee'))
    };
  }

  /* text box <-> slider */
  root.querySelectorAll('input[type=range][data-for]').forEach(s => {
    const box = $(s.dataset.for);
    s.value = num(box);
    s.addEventListener('input', () => { box.value = box.hasAttribute('data-money') ? Math.round(+s.value).toLocaleString('en-AU') : s.value; render(); });
    box.addEventListener('input', () => { s.value = num(box); });
  });
  root.querySelectorAll('.rp-in input:not([type=range]):not([type=radio])').forEach(el => {
    el.addEventListener('input', render);
    if (el.hasAttribute('data-money')) el.addEventListener('blur', () => fmtMoney(el));
  });
  function setVal(id, v){ const el = $(id); el.value = el.hasAttribute('data-money') ? Math.round(v).toLocaleString('en-AU') : v; const s = root.querySelector('[data-for=' + id + ']'); if (s) s.value = v; }

  document.querySelectorAll('input[name=rpFreq]').forEach(r => r.addEventListener('change', () => {
    const nf = +radio('rpFreq');
    // keep the same yearly extra when the frequency changes
    const ex = num($('rpExtra')); if (ex) setVal('rpExtra', Math.round(ex * freq / nf));
    freq = nf; render();
  }));
  document.querySelectorAll('input[name=rpType]').forEach(r => r.addEventListener('change', () => { $('rpIoF').hidden = radio('rpType') !== 'io'; render(); }));
  $('rpGoal').addEventListener('input', render);

  /* ---- render ---- */
  let last = null;
  function render(){
    const p = read(), f = p.f, u = UNIT[f];
    const plan = simulate(p);
    const base = simulate({...p, extra:0, offset:0, offAdd:0, lump:0});
    last = {p, plan, base};
    $('rpComp').textContent = afComparison(p.rate);

    // headline repayment
    const minNow = plan.ioN > 0 ? plan.ioPay : plan.piPay;
    $('rpPay').textContent = aud(minNow + p.extra);
    $('rpPayU').textContent = '/ ' + u;
    $('rpExtraU').textContent = 'per ' + u;
    const sub = [];
    if (p.extra > 0) sub.push(aud(minNow) + ' minimum + ' + aud(p.extra) + ' extra');
    if (plan.ioN > 0) sub.push('Interest only for ' + p.io + (p.io === 1 ? ' yr' : ' yrs') + ', then ' + aud(plan.piPay + p.extra));
    $('rpPayS').textContent = sub.join(' · ') || 'Principal & interest over ' + p.years + ' years';

    // tiles
    $('rpFree').textContent = dateAt(plan.k, f);
    $('rpFreeS').textContent = 'in ' + dur(plan.k, f);
    const savedK = base.k - plan.k, savedI = base.totInt - plan.totInt;
    $('rpSaved').textContent = savedK > 0 ? dur(savedK, f) : '-';
    $('rpSavedS').textContent = savedK > 0 ? 'instead of ' + dateAt(base.k, f) : 'add extra or an offset';
    $('rpSavedT').classList.toggle('win', savedK > 0);
    $('rpIntSaved').textContent = savedI > 1 ? aud(savedI) : '-';
    $('rpIntSavedS').textContent = savedI > 1 ? Math.round(savedI / base.totInt * 100) + '% less interest' : '';
    $('rpIntSavedT').classList.toggle('win', savedI > 1);
    $('rpInt').textContent = aud(plan.totInt + plan.fees);
    $('rpIntS').textContent = plan.fees > 0 ? 'incl. ' + aud(plan.fees) + ' in fees' : 'total repaid ' + aud(p.P + plan.totInt);

    // tip: offset catches up, or the half-monthly trick
    const tip = $('rpTip'); let t = '';
    if (plan.cover && plan.k - plan.cover >= 2 * f){
      t = '<span>Your offset matches the loan by <b>' + dateAt(plan.cover, f) + '</b>, so you could clear it then.</span>';
    } else if (!plan.ioN && p.rate > 0){
      const monthly = annuity(p.P, p.rate / 1200, p.years * 12);
      if (f === 12){
        const q = {...p, f:26, extra: p.extra * 12 / 26 + (monthly / 2 - annuity(p.P, p.rate / 2600, p.years * 26))};
        const s = simulate(q), gain = plan.totInt - s.totInt;
        if (gain > 100) t = '<span>Pay half this each fortnight (<b>' + aud(monthly / 2 + p.extra * 12 / 26) + '</b>) and save <b>' + aud(gain) + '</b> and <b>' + dur(plan.k - s.k * 12 / 26, 12) + '</b>.</span><button type="button" class="btn" data-act="fortnight">Switch</button>';
      } else {
        const tgt = f === 26 ? monthly / 2 : monthly / 4, diff = tgt - plan.piPay;
        if (diff > 1){
          const s = simulate({...p, extra: p.extra + diff}), gain = plan.totInt - s.totInt;
          if (gain > 100) t = '<span>Pay ' + (f === 26 ? 'half' : 'a quarter of') + ' the monthly amount (<b>' + aud(tgt + p.extra) + '</b>) to save <b>' + aud(gain) + '</b> and <b>' + dur(plan.k - s.k, f) + '</b>.</span><button type="button" class="btn" data-act="add" data-v="' + Math.ceil(diff) + '">Apply</button>';
        }
      }
    }
    tip.innerHTML = t; tip.hidden = !t;

    // goal
    const g = Math.round(num($('rpGoal')));
    let go = '';
    if (g >= 1 && g < 60){
      const need = extraFor(p, g * f);
      if (need <= p.extra) go = '<span>You’re on track.</span>';
      else if (need >= p.P) go = '';
      else go = '<span>Pay <b>' + aud(need) + '</b> extra / ' + u + '</span>' + ('<button type="button" class="btn" data-act="set" data-v="' + need + '">Apply</button>');
    }
    $('rpGoalO').innerHTML = go;

    // rate rises (minimum repayment)
    const piN = Math.round(p.years * f) - plan.ioN;
    $('rpRise').innerHTML = [1, 2, 3].map(d => '<span>+' + d + '%: <b>+' + aud(annuity(p.P, (p.rate + d) / 100 / f, piN) - plan.piPay) + '</b></span>').join('') ; $('rpRiseU').textContent = 'per ' + u;

    drawChart(); drawTable(); bar();
  }

  root.addEventListener('click', e => {
    const b = e.target.closest('[data-act]'); if (!b) return;
    const a = b.dataset.act;
    if (a === 'set') setVal('rpExtra', +b.dataset.v);
    if (a === 'add') setVal('rpExtra', Math.round(num($('rpExtra')) + +b.dataset.v));
    if (a === 'fortnight'){
      const p = read(), monthly = annuity(p.P, p.rate / 1200, p.years * 12);
      const diff = monthly / 2 - annuity(p.P, p.rate / 2600, p.years * 26);
      setVal('rpExtra', Math.round(p.extra * 12 / 26 + diff));
      freq = 26; document.querySelector('input[name=rpFreq][value="26"]').checked = true;
    }
    render();
  });

  /* ---- chart ---- */
  const svg = $('rpSvg'), tt = $('rpTt'), NS = 'http://www.w3.org/2000/svg';
  let geo = null;
  function drawChart(){
    if (!last) return;
    const W = svg.clientWidth, H = svg.clientHeight; if (!W) return;
    const {p, plan, base} = last, f = p.f;
    const m = {l:58, r:18, t:14, b:30}, iw = W - m.l - m.r, ih = H - m.t - m.b;
    const xMax = Math.max(base.k, plan.k) / f, ys = niceStep(p.P / 4), yt = Math.ceil(p.P / ys), yMax = yt * ys;
    const X = y => m.l + y / xMax * iw, Y = v => m.t + ih - Math.min(v, yMax) / yMax * ih;
    const showOff = p.offset > 0 || p.offAdd > 0;
    const path = (arr, n) => { const st = Math.max(1, Math.floor(n / 360)); let d = ''; for (let i = 0; i <= n; i += st) d += (d ? 'L' : 'M') + X(i / f).toFixed(1) + ' ' + Y(arr[i]).toFixed(1); if (n % st) d += 'L' + X(n / f).toFixed(1) + ' ' + Y(arr[n]).toFixed(1); return d; };
    let h = '';
    for (let i = 0; i <= yt; i++){ const v = yMax * i / yt, y = Y(v).toFixed(1); h += '<line x1="' + m.l + '" x2="' + (W - m.r) + '" y1="' + y + '" y2="' + y + '" stroke="rgba(35,47,36,' + (i ? .1 : .35) + ')"/><text x="' + (m.l - 8) + '" y="' + (+y + 4) + '" text-anchor="end">' + short(v) + '</text>'; }
    const xs = xMax > 30 ? 10 : 5;
    for (let y = 0; y <= xMax + 1e-9; y += xs) h += '<text x="' + X(y).toFixed(1) + '" y="' + (H - 8) + '" text-anchor="middle">' + (y ? 'Yr ' + y : 'Now') + '</text>';
    const pd = path(plan.bals, plan.k);
    h += '<path d="' + pd + 'L' + X(plan.k / f).toFixed(1) + ' ' + Y(0) + 'L' + X(0) + ' ' + Y(0) + 'Z" fill="rgba(174,201,90,.28)"/>';
    h += '<path d="' + path(base.bals, base.k) + '" fill="none" stroke="#7d8578" stroke-width="2" stroke-dasharray="6 5"/>';
    if (showOff) h += '<path d="' + path(plan.offs, plan.k) + '" fill="none" stroke="#8FAA3C" stroke-width="2"/>';
    h += '<path d="' + pd + '" fill="none" stroke="#232F24" stroke-width="2.5" stroke-linejoin="round"/>';
    // end markers + direct labels
    const ex = X(plan.k / f), bx = X(base.k / f), y0 = Y(0);
    const narrow = W < 520;
    if (base.k - plan.k > f / 2 && !narrow){
      h += '<circle cx="' + bx + '" cy="' + y0 + '" r="4.5" fill="#7d8578" stroke="#F1EFE7" stroke-width="2"/>';
      h += '<text x="' + (W - m.r) + '" y="' + (y0 - 26) + '" text-anchor="end">' + esc(dateAt(base.k, f)) + '</text>';
    }
    h += '<circle cx="' + ex + '" cy="' + y0 + '" r="6" fill="#232F24" stroke="#F1EFE7" stroke-width="2"/>';
    const late = ex > W - 140; h += '<text x="' + (late ? ex - 4 : ex + 10) + '" y="' + (late ? y0 - 14 : y0 - 10) + '" text-anchor="' + (late ? 'end' : 'start') + '" style="fill:#232F24;font-weight:700">' + (base.k - plan.k > f / 2 && !narrow ? 'Debt-free ' : '') + esc(dateAt(plan.k, f)) + '</text>';
    h += '<g id="rpHov" style="display:none"><line id="rpHl" y1="' + m.t + '" y2="' + y0 + '" stroke="rgba(35,47,36,.4)"/><circle id="rpHb" r="4" fill="#7d8578" stroke="#fff" stroke-width="2"/><circle id="rpHp" r="5" fill="#232F24" stroke="#fff" stroke-width="2"/></g>';
    h += '<rect x="' + m.l + '" y="0" width="' + iw + '" height="' + H + '" fill="transparent" id="rpHit"/>';
    svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
    svg.innerHTML = h;
    $('rpLegO').hidden = !showOff;
    geo = {X, Y, xMax, f, m, iw, W, plan, base, showOff};
  }
  function niceStep(v){ const e = Math.pow(10, Math.floor(Math.log10(v))), n = v / e; return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10) * e; }
  function hover(ev){
    if (!geo) return;
    const r = svg.getBoundingClientRect(), x = ev.clientX - r.left;
    const yr = clamp((x - geo.m.l) / geo.iw * geo.xMax, 0, geo.xMax);
    const k = Math.round(yr * geo.f), {plan, base, f} = geo;
    const pb = plan.bals[Math.min(k, plan.k)], bb = base.bals[Math.min(k, base.k)];
    const hx = geo.X(k / f);
    const g = $('rpHov'); if (!g) return; g.style.display = '';
    $('rpHl').setAttribute('x1', hx); $('rpHl').setAttribute('x2', hx);
    $('rpHp').setAttribute('cx', hx); $('rpHp').setAttribute('cy', geo.Y(pb));
    $('rpHb').setAttribute('cx', hx); $('rpHb').setAttribute('cy', geo.Y(bb));
    tt.innerHTML = '<b>' + esc(dateAt(k, f)) + '</b><br>Your plan: ' + aud(pb) + '<br>Standard: ' + aud(bb) + (geo.showOff && k <= plan.k ? '<br>Offset: ' + aud(plan.offs[k]) : '');
    tt.style.opacity = 1;
    const tw = tt.offsetWidth;
    tt.style.left = (hx + 14 + tw > r.width ? hx - tw - 14 : hx + 14) + 'px';
    tt.style.top = '8px';
  }
  svg.addEventListener('pointermove', hover);
  svg.addEventListener('pointerdown', hover);
  svg.addEventListener('pointerleave', () => { tt.style.opacity = 0; const g = $('rpHov'); if (g) g.style.display = 'none'; });
  if ('ResizeObserver' in window) new ResizeObserver(() => drawChart()).observe(svg);

  /* ---- table ---- */
  function drawTable(){
    const {plan} = last;
    $('rpTb').innerHTML = plan.years.map(y => '<tr><td>' + y.y + '</td><td>' + aud(y.paid) + '</td><td>' + aud(y.int) + '</td><td>' + aud(y.off) + '</td><td>' + aud(y.bal) + '</td></tr>').join('');
  }

  /* ---- opens with figures passed in the address ---- */
  const KEYS = {a:'rpAmt', r:'rpRate', t:'rpTerm', io:'rpIo', x:'rpExtra', o:'rpOff', oa:'rpOffAdd', l:'rpLump', ly:'rpLumpYr', fe:'rpFee'};
  function load(){
    const h = location.hash, i = h.indexOf('?');
    if (!h.startsWith('#repayments') || i < 0) return;
    const q = new URLSearchParams(h.slice(i + 1));
    Object.entries(KEYS).forEach(([k, id]) => { if (q.has(k)) setVal(id, +q.get(k) || 0); });
    if (q.has('f') && UNIT[q.get('f')]){ freq = +q.get('f'); document.querySelector('input[name=rpFreq][value="' + freq + '"]').checked = true; }
    const io = q.get('type') === 'io'; document.querySelector('input[name=rpType][value="' + (io ? 'io' : 'pi') + '"]').checked = true; $('rpIoF').hidden = !io;
    if (num($('rpOffAdd')) || num($('rpLump')) || num($('rpFee'))) $('rpMore').open = true;
  }
  window.addEventListener('hashchange', () => { load(); render(); });

  /* ---- mobile: keep the answer in view ---- */
  const bar = (() => {
    const el = document.createElement('a');
    el.className = 'rp-bar'; el.href = '#'; el.setAttribute('aria-hidden', 'true'); el.tabIndex = -1;
    document.body.appendChild(el);
    el.addEventListener('click', e => { e.preventDefault(); $('rpHero').scrollIntoView({behavior:'smooth', block:'center'}); });
    let below = false;
    if ('IntersectionObserver' in window) new IntersectionObserver(es => es.forEach(en => { below = !en.isIntersecting && en.boundingClientRect.top > 0; upd(); })).observe($('rpHero'));
    function upd(){
      const on = below && root.offsetParent !== null && innerWidth <= 900;
      el.classList.toggle('show', on);
      if (last) el.innerHTML = '<b>' + $('rpPay').textContent + '</b> ' + esc($('rpPayU').textContent) + '<span>Debt-free ' + esc($('rpFree').textContent) + '</span>';
    }
    window.addEventListener('hashchange', upd);
    return upd;
  })();

  load(); render();
})();
;
/* =================== Borrowing calculator =================== */
/* Anarchy Finance: borrowing power calculator.
   Estimates follow standard Australian serviceability practice: an assessment buffer over the product
   rate with a floor, after-tax income, a living cost benchmark, commitments on existing debts, then the
   largest loan the monthly surplus supports. Results are deliberately trimmed by 1%.
   Everything rate- or policy-sensitive is in CFG. */
(function(){
  'use strict';

  /* ================= SETTINGS ================= */
  const CFG = {
    updated: 'December 2026',
    defaultRate: 6.64,
    buffer: 3.0,
    haircut: 0.99,                      // show 1% under the modelled figure
    // income tax 2026-27 (resident): [upper, rate]
    tax: [[18200, 0], [45000, 0.15], [135000, 0.30], [190000, 0.37], [Infinity, 0.45]],
    medicare: { rate: 0.02, lower: 28011, upper: 35013 },
    help: { t1: 69528, t2: 129717, t3: 186050, r1: 0.15, r2: 0.17, base2: 9028, top: 0.10 },
    ccMonthly: 0.038,
    otherMtgYears: 30,
    dtiWatch: 6, dtiCap: 8,
    // Living cost benchmark, monthly, smoothed: [household income, amount], straight lines between points,
    // plus an amount per dependant, rounded to the nearest $50.
    living: {
      single: [[0,2050],[70000,2050],[95000,2150],[120000,2450],[150000,2850],[175000,3200],[205000,3450],[245000,3700],[305000,4250],[375000,5000],[450000,5100]],
      couple: [[0,3000],[70000,3050],[95000,3350],[120000,3700],[150000,4100],[175000,4450],[205000,4700],[245000,4950],[305000,5500],[375000,6250],[450000,6300]],
      depSingle: [550, 450, 450, 450, 450],
      depCouple: [400, 350, 300, 300, 300],
      depFrom: 40000, depFull: 80000,   // dependant amounts phase in across this income range
      round: 50
    },
    // How stricter, typical and more flexible lenders treat the same numbers
    profiles: {
      strict:   { varShade: 0.80, rentShade: 0.80, floor: 5.75, nsr: 1.05 },
      typical:  { varShade: 0.80, rentShade: 0.80, floor: 5.50, nsr: 1.00 },
      flexible: { varShade: 1.00, rentShade: 0.90, floor: 5.30, nsr: 1.00 }
    },
    // Comparison rate assumptions (shown on the standard $150,000 over 25 years basis)
    fees: { setup: 600, annual: 395, discharge: 350, basisLoan: 150000, basisYears: 25 },
    // Buying costs (NSW)
    buy: {
      otherCosts: 3000,                 // conveyancing, inspections, registration
      fhgCap: 1500000,                  // 5% Deposit Scheme price cap, NSW
      maxLvr: 0.95, maxLvrInvest: 0.90,
      lmiDutyRate: 0.09,                // NSW duty on the LMI premium
      lmi: { loanBands: [300000, 500000, 600000, 750000, 1000000, Infinity], lvrBands: [0.85, 0.90, 0.95],
             rates: [[0.48,1.05,2.20],[0.60,1.35,2.80],[0.75,1.65,3.00],[0.85,1.80,3.20],[0.95,2.10,3.40],[1.10,2.40,3.70]] }
    },
    // NSW transfer duty 2026-27: [upper, rate, base at previous upper]
    nswDuty: [[18000,0.0125,0],[38000,0.015,225],[103000,0.0175,525],[387000,0.035,1662.5],[1290000,0.045,11602],[3870000,0.055,52237],[Infinity,0.07,194137]],
    nswFhb: { exempt: 800000, concession: 1000000 }
  };

  /* ================= MODEL ================= */
  function incomeTax(t){
    let tax = 0, prev = 0;
    for (const [cap, r] of CFG.tax){ if (t > prev) tax += (Math.min(t, cap) - prev) * r; prev = cap; }
    return tax;
  }
  function medicare(t){
    const m = CFG.medicare;
    if (t <= m.lower) return 0;
    if (t < m.upper) return (t - m.lower) * 0.10;
    return t * m.rate;
  }
  function helpRepay(t){
    const h = CFG.help;
    if (t <= h.t1) return 0;
    if (t <= h.t2) return (t - h.t1) * h.r1;
    if (t <= h.t3) return h.base2 + (t - h.t2) * h.r2;
    return t * h.top;
  }
  function interp(pts, x){
    if (x <= pts[0][0]) return pts[0][1];
    for (let k = 1; k < pts.length; k++){
      const [x1, y1] = pts[k], [x0, y0] = pts[k - 1];
      if (x <= x1) return y0 + (y1 - y0) * (x - x0) / (x1 - x0);
    }
    return pts[pts.length - 1][1];
  }
  function benchmark(couple, deps, income){
    const L = CFG.living;
    let v = interp(couple ? L.couple : L.single, Math.max(0, income));
    const add = couple ? L.depCouple : L.depSingle;
    const ramp = Math.min(1, Math.max(0, (income - L.depFrom) / (L.depFull - L.depFrom)));
    for (let k = 0; k < Math.min(deps, add.length); k++) v += add[k] * ramp;
    return Math.round(v / L.round) * L.round;
  }
  function pmt(ratePct, months, pv){ const r = ratePct / 1200; return r ? pv * r / (1 - Math.pow(1 + r, -months)) : pv / months; }
  function pvOf(ratePct, months, pay){ const r = ratePct / 1200; return r ? pay * (1 - Math.pow(1 + r, -months)) / r : pay * months; }

  /* Comparison rate: the rate at which the fee-inclusive cash flows balance */
  function comparisonRate(ratePct, loan, years){
    const f = CFG.fees, n = years * 12, pay = pmt(ratePct, n, loan);
    const npv = r => { let v = -(loan - f.setup); const q = 1 + r / 1200;
      for (let m = 1; m <= n; m++){ let c = pay; if (m % 12 === 0) c += f.annual; if (m === n) c += f.discharge; v += c / Math.pow(q, m); } return v; };
    let lo = ratePct, hi = ratePct + 5;
    for (let k = 0; k < 60; k++){ const mid = (lo + hi) / 2; if (npv(mid) > 0) lo = mid; else hi = mid; }
    return (lo + hi) / 2;
  }

  /* i = { couple, deps, invest, fhb, a:[{base,varInc,help}], rentExisting, otherNonTax, newRentWeekly,
           living, cc, otherRepay, otherMtg, rate, term, savings } */
  function assess(i, prof){
    const p = CFG.profiles[prof || 'typical'];
    const ar = Math.max(i.rate + CFG.buffer, p.floor);
    const months = i.term * 12;
    const people = i.couple ? i.a.slice(0, 2) : i.a.slice(0, 1);
    const rentGross = i.rentExisting + (i.invest ? i.newRentWeekly * 52 : 0);
    const rentEach = rentGross * p.rentShade / people.length;

    let net = 0, gross = 0, help = 0, tax = 0, counted = 0;
    people.forEach(x => {
      const taxable = x.base + x.varInc * p.varShade + rentEach;
      const t = incomeTax(taxable) + medicare(taxable);
      const h = x.help ? helpRepay(x.base + x.varInc) : 0;
      tax += t; help += h; net += taxable - t; counted += taxable;
      gross += x.base + x.varInc;
    });
    net += i.otherNonTax; counted += i.otherNonTax;
    const bench = benchmark(i.couple, i.deps, counted);
    const living = Math.max(i.living || 0, bench);
    const cc = i.cc * CFG.ccMonthly;
    const otherMtg = i.otherMtg > 0 ? pmt(ar, CFG.otherMtgYears * 12, i.otherMtg) : 0;
    const commit = cc + i.otherRepay + otherMtg + help / 12;
    const netM = net / 12;
    const room = (netM - living) / p.nsr - commit;
    let loan = room > 0 ? pvOf(ar, months, room) : 0;
    const totalGross = gross + rentGross + i.otherNonTax;
    const dtiCapLoan = Math.max(0, totalGross * CFG.dtiCap - i.otherMtg - i.cc);
    const dtiLimited = loan > dtiCapLoan;
    loan = Math.max(0, Math.floor(Math.min(loan, dtiCapLoan) * CFG.haircut / 1000) * 1000);
    return { loan, ar, netM, living, bench, declared: i.living || 0, cc, otherRepay: i.otherRepay, otherMtg, help: help / 12,
             commit, newRepayAssess: loan ? pmt(ar, months, loan) : 0, newRepayActual: loan ? pmt(i.rate, months, loan) : 0,
             gross: totalGross, counted, dti: totalGross ? (loan + i.otherMtg + i.cc) / totalGross : 0, dtiLimited, tax: tax / 12 };
  }

  /* ---- buying costs, NSW ---- */
  function nswDuty(v, fhb){
    let d = 0, prev = 0;
    for (const [cap, r, base] of CFG.nswDuty){ if (v <= cap){ d = base + (v - prev) * r; break; } prev = cap; }
    d = v > 0 ? Math.max(20, d) : 0;
    if (fhb){
      const f = CFG.nswFhb;
      if (v <= f.exempt) return 0;
      if (v < f.concession) return nswDuty(f.concession, false) * (v - f.exempt) / (f.concession - f.exempt);
    }
    return d;
  }
  function lmiCost(loan, lvr){
    if (lvr <= 0.8) return 0;
    const L = CFG.buy.lmi;
    let li = L.loanBands.findIndex(b => loan <= b); if (li < 0) li = L.loanBands.length - 1;
    let vi = L.lvrBands.findIndex(b => lvr <= b); if (vi < 0) vi = L.lvrBands.length - 1;
    return loan * L.rates[li][vi] / 100 * (1 + CFG.buy.lmiDutyRate);
  }
  function costsAt(i, price){
    const b = CFG.buy, fhb = i.fhb && !i.invest;
    const duty = nswDuty(price, fhb);
    const base = Math.max(0, price + duty + b.otherCosts - i.savings);
    const lvr = price ? base / price : 0;
    const scheme = fhb && price <= b.fhgCap;
    const lmi = scheme ? 0 : lmiCost(base, lvr);
    return { price, duty, other: b.otherCosts, base, lvr, scheme, lmi, loan: base + lmi, deposit: i.savings - duty - b.otherCosts };
  }
  function budget(i, cap){
    if (!(i.savings > 0) || !(cap > 0)) return null;
    const maxLvr = i.invest ? CFG.buy.maxLvrInvest : CFG.buy.maxLvr;
    const ok = P => { const c = costsAt(i, P); return c.lvr <= maxLvr + 1e-9 && c.loan <= cap; };
    let lo = 0, hi = i.savings + cap * 1.2;
    if (!ok(1000)) return null;
    for (let k = 0; k < 50; k++){ const mid = (lo + hi) / 2; if (ok(mid)) lo = mid; else hi = mid; }
    const price = Math.floor(lo / 5000) * 5000;
    const c = costsAt(i, price);
    c.limitedBy = c.lvr > maxLvr - 0.01 ? 'deposit' : 'income';
    return c;
  }

  const MODEL = { CFG, assess, budget, costsAt, nswDuty, lmiCost, comparisonRate, benchmark, incomeTax, medicare, helpRepay, pmt, pvOf };
  if (typeof module !== 'undefined' && module.exports) module.exports = MODEL;
  if (typeof document === 'undefined') return;

  /* ================= UI ================= */
  const root = document.getElementById('bc');
  if (!root) return;
  const $ = id => document.getElementById(id);
  const num = el => { const v = parseFloat(String(el.value).replace(/[^0-9.]/g, '')); return isFinite(v) ? v : 0; };
  const fmt = n => Math.round(n).toLocaleString('en-AU');
  const money = n => '$' + fmt(Math.max(0, n));
  const kmoney = n => n >= 1e6 ? '$' + (n / 1e6).toFixed(2).replace(/\.?0+$/, '') + 'm' : '$' + Math.round(n / 1000) + 'k';
  const radio = n => (root.querySelector('input[name="' + n + '"]:checked') || {}).value;
  const esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const submitUrl = () => (typeof SUBMIT_URL !== 'undefined' && SUBMIT_URL) || window.SUBMIT_URL || '';

  function fmtMoney(el){ const v = num(el); el.value = v ? fmt(v) : (el.dataset.blank === '1' ? '' : '0'); }

  root.querySelectorAll('input[type=range][data-for]').forEach(s => {
    const box = $(s.dataset.for);
    const sync = () => { s.value = Math.min(+s.max, num(box)); };
    sync();
    s.addEventListener('input', () => { box.value = box.hasAttribute('data-money') ? fmt(+s.value) : s.value; render(); });
    box.addEventListener('input', sync);
  });
  root.querySelectorAll('input[data-money]').forEach(el => el.addEventListener('blur', () => fmtMoney(el)));
  $('bcForm').querySelectorAll('input').forEach(el => el.addEventListener('input', render));
  $('bcForm').querySelectorAll('input[type=radio],input[type=checkbox]').forEach(el => el.addEventListener('change', render));
  $('bcForm').addEventListener('submit', e => e.preventDefault());

  function read(){
    const couple = radio('bcWho') === '2';
    const invest = radio('bcGoal') === 'inv';
    return {
      couple, invest, fhb: $('bcFhb').checked && !invest, deps: +radio('bcDeps') || 0,
      a: [
        { base: num($('bcInc1')), varInc: num($('bcVar1')), help: $('bcHelp1').checked },
        { base: num($('bcInc2')), varInc: num($('bcVar2')), help: $('bcHelp2').checked }
      ],
      rentExisting: num($('bcRentEx')), otherNonTax: num($('bcOther')), newRentWeekly: num($('bcRentNew')),
      living: num($('bcLiving')), cc: num($('bcCc')), otherRepay: num($('bcLoans')), otherMtg: num($('bcMtg')),
      rate: num($('bcRate')) || CFG.defaultRate, term: Math.min(40, Math.max(5, num($('bcTerm')) || 30)), savings: num($('bcSave'))
    };
  }

  function levers(i, base){
    const out = [];
    const tryIt = (label, mut) => { const j = JSON.parse(JSON.stringify(i)); mut(j); const d = assess(j).loan - base; if (d >= 5000) out.push([d, label]); };
    if (i.cc > 0) tryIt('Close or cut your ' + money(i.cc) + ' of credit card limits', j => j.cc = 0);
    if (i.otherRepay > 0) tryIt('Clear the car or personal loan', j => j.otherRepay = 0);
    if (i.living > 0) tryIt('Trim living costs to the benchmark (' + money(assess(i).bench) + ' a month)', j => j.living = 0);
    if (i.a.some(x => x.help)) tryIt('Pay off HECS/HELP before you apply', j => j.a.forEach(x => x.help = false));
    if (i.term < 30) tryIt('Stretch the term to 30 years', j => j.term = 30);
    if (i.a.some(x => x.varInc > 0)) { const d = assess(i, 'flexible').loan - base; if (d >= 5000) out.push([d, 'Find a lender that counts more of your bonus or overtime']); }
    return out.sort((a, b) => b[0] - a[0]).slice(0, 3);
  }

  function calc(){
    const i = read();
    const t = assess(i, 'typical'), s1 = assess(i, 'strict'), f1 = assess(i, 'flexible');
    const lo = Math.min(s1.loan, f1.loan, t.loan), hi = Math.max(f1.loan, t.loan);
    const b = budget(i, t.loan);
    const comp = comparisonRate(i.rate, CFG.fees.basisLoan, CFG.fees.basisYears);
    const compMine = t.loan ? comparisonRate(i.rate, t.loan, i.term) : comp;
    const notes = [];
    if (t.gross > 0 && t.dti >= CFG.dtiWatch) notes.push(['Debt-to-income ' + t.dti.toFixed(1) + '×.', 'Above 6× lenders get choosier and some will say no. ' + (t.dtiLimited ? 'We’ve capped this estimate at 8×.' : 'Picking the right lender matters here.')]);
    if (t.declared > 0 && t.declared < t.bench) notes.push(['Your spending is under the benchmark.', 'Lenders use the higher figure, so we’ve used ' + money(t.bench) + ' a month.']);
    if (i.cc > 0) notes.push(['Card limits count, not balances.', money(i.cc) + ' of limits costs you about ' + money(i.cc * CFG.ccMonthly) + ' a month in the test, even if you pay them off in full.']);
    if (t.help > 0) notes.push(['HECS/HELP', 'repayments of about ' + money(t.help) + ' a month count against you.']);
    if (i.fhb && b && !b.scheme) notes.push(['Above the 5% Deposit Scheme cap.', 'Over ' + kmoney(CFG.buy.fhgCap) + ' lenders mortgage insurance applies once you borrow more than 80%.']);
    const lev = levers(i, t.loan);
    return { i, t, lo, hi, b, comp, compMine, notes, lev };
  }

  let last = null;
  function render(){
    const r = calc(), { i, t, b } = r;
    last = r;
    root.classList.toggle('bc-two', i.couple);
    root.classList.toggle('bc-inv', i.invest);
    $('bcIncL').textContent = i.couple ? 'Your salary' : 'Salary';
    const hasIncome = t.gross > 0;

    $('bcBig').textContent = hasIncome ? money(t.loan) : '$0';
    $('bcRange').innerHTML = !hasIncome ? 'Add your income to see an estimate.'
      : t.loan === 0 ? 'Your current costs and debts use up the income lenders count. Let’s talk it through.'
      : (r.lo === r.hi ? 'Most lenders land close to this figure.'
         : 'Across our panel this usually sits between <b>' + kmoney(r.lo) + '</b> and <b>' + kmoney(r.hi) + '</b>.');

    $('bcRepay').textContent = money(t.newRepayActual);
    $('bcRepayS').textContent = 'a month at ' + i.rate.toFixed(2) + '% over ' + i.term + ' years';
    $('bcComp').textContent = r.comp.toFixed(2) + '%';
    $('bcCompS').textContent = 'comparison rate*'; $('bcRateC').textContent = r.comp.toFixed(2) + '% p.a.*';
    if (b){
      $('bcPrice').textContent = kmoney(b.price);
      $('bcPriceS').textContent = b.limitedBy === 'deposit' ? 'your deposit is the limit here, not your income'
        : (i.fhb && b.duty === 0 ? 'no stamp duty as a NSW first home buyer'
        : 'including ' + money(b.duty) + ' stamp duty' + (i.fhb ? ' (first home concession)' : ''));
    } else { $('bcPrice').textContent = '-'; $('bcPriceS').textContent = 'add your savings to see a price range'; }
    $('bcLiv').textContent = money(t.living);
    $('bcLivS').textContent = t.declared > t.bench ? 'a month, your figure (above the benchmark)' : 'a month, the benchmark lenders use';

    const left = Math.max(0, t.netM - t.living - t.commit - t.newRepayAssess);
    const parts = [['Living costs', t.living, 'a'], ['Debts and cards', t.commit, 'b'], ['New loan (tested)', t.newRepayAssess, 'c'], ['Left over', left, 'd']];
    const tot = Math.max(1, t.netM);
    $('bcBar').innerHTML = parts.map(p => p[1] > 0 ? '<i class="bc-' + p[2] + '" style="width:' + (p[1] / tot * 100).toFixed(2) + '%"></i>' : '').join('');
    $('bcLeg').innerHTML = parts.map(p => '<span><i class="bc-' + p[2] + '"></i>' + p[0] + ' <b>' + money(p[1]) + '</b></span>').join('');
    $('bcNet').textContent = money(t.netM);
    $('bcAr').textContent = t.ar.toFixed(2) + '%';

    const items = r.notes.map(n => '<li><b>' + esc(n[0]) + '</b> ' + esc(n[1]) + '</li>')
      .concat(r.lev.map(([d, label]) => '<li><b>+' + kmoney(d) + '</b> ' + esc(label) + '.</li>'));
    $('bcNotes').innerHTML = items.join('');
    $('bcNotesW').hidden = !items.length || !hasIncome;
    $('bcPdfW').hidden = !hasIncome || t.loan === 0;
    bar();
  }

  /* ---- share links (#calculator?...) still load, for links already sent ---- */
  const KEYS = { i1:'bcInc1', v1:'bcVar1', i2:'bcInc2', v2:'bcVar2', re:'bcRentEx', ot:'bcOther', rn:'bcRentNew', lv:'bcLiving', cc:'bcCc', lo:'bcLoans', mg:'bcMtg', r:'bcRate', t:'bcTerm', s:'bcSave' };
  const RADIOS = { w:'bcWho', d:'bcDeps', g:'bcGoal' };
  function load(){
    const h = location.hash, k = h.indexOf('?');
    if (!h.startsWith('#calculator') || k < 0) return;
    const q = new URLSearchParams(h.slice(k + 1));
    Object.entries(KEYS).forEach(([key, id]) => { if (q.has(key)){ const el = $(id), v = +q.get(key) || 0; el.value = el.hasAttribute('data-money') ? fmt(v) : v; const s = root.querySelector('input[type=range][data-for="' + id + '"]'); if (s) s.value = v; } });
    Object.entries(RADIOS).forEach(([key, n]) => { const el = root.querySelector('input[name="' + n + '"][value="' + (q.get(key) || '').replace(/[^a-z0-9]/gi, '') + '"]'); if (el) el.checked = true; });
    $('bcHelp1').checked = q.has('h1'); $('bcHelp2').checked = q.has('h2'); $('bcFhb').checked = q.get('f') !== '0';
    if (num($('bcRentEx')) || num($('bcOther')) || num($('bcMtg'))) $('bcMore').open = true;
  }
  window.addEventListener('hashchange', () => { load(); render(); });

  /* ================= PDF ================= */
  let jsPdfP = null;
  function loadJsPdf(){
    if (window.jspdf) return Promise.resolve(window.jspdf.jsPDF);
    if (!jsPdfP) jsPdfP = new Promise((res, rej) => {
      const s = document.createElement('script');
      s.src = '/assets/vendor/jspdf-4.2.1.umd.min.js';
      s.onload = () => window.jspdf ? res(window.jspdf.jsPDF) : rej(new Error('jsPDF missing'));
      s.onerror = () => { jsPdfP = null; s.remove(); rej(new Error('jsPDF failed to load')); };
      document.head.appendChild(s);
    });
    return jsPdfP;
  }

  function buildPdf(JsPDF, r, name){
    const { i, t, b } = r;
    const doc = new JsPDF({ unit: 'mm', format: 'a4', compress: true });
    const W = 210, M = 16, CW = W - M * 2;
    const OLIVE = [35, 47, 36], BONE = [219, 213, 199], ALAB = [241, 239, 231], INK = [20, 26, 21], MUTED = [77, 86, 78], LIME = [195, 232, 74], STRIPE = [232, 228, 216];
    let y = 0;
    const today = new Date().toLocaleDateString('en-AU', { day: 'numeric', month: 'long', year: 'numeric' });
    const pageBg = () => { doc.setFillColor(...ALAB); doc.rect(0, 0, W, 297, 'F'); };
    const footer = () => {
      doc.setFontSize(7.5); doc.setTextColor(...MUTED); doc.setFont('helvetica', 'normal');
      doc.text('Anarchy Finance  ·  Gosford, Central Coast NSW  ·  anarchyfinance.com.au', M, 289);
      doc.text('Page ' + doc.getNumberOfPages(), W - M, 289, { align: 'right' });
    };
    const need = h => { if (y + h > 278){ footer(); doc.addPage(); pageBg(); y = 20; } };
    const h2 = s => { need(18); y += 4; doc.setFont('helvetica', 'bold'); doc.setFontSize(13); doc.setTextColor(...OLIVE); doc.text(s, M, y); y += 2.5; doc.setDrawColor(...OLIVE); doc.setLineWidth(0.4); doc.line(M, y, M + CW, y); y += 6; };
    const para = (s, size) => { const sz = size || 9.5, lh = sz * 0.48; doc.setFont('helvetica', 'normal'); doc.setFontSize(sz); doc.setTextColor(...INK);
      const lines = doc.splitTextToSize(s, CW); need(lines.length * lh + 1); doc.text(lines, M, y); y += lines.length * lh + 1.8; };
    const rows = list => { list.forEach(([k, v], n) => { need(6.5); if (n % 2 === 0){ doc.setFillColor(...STRIPE); doc.rect(M, y - 4.3, CW, 6.3, 'F'); }
      doc.setFont('helvetica', 'normal'); doc.setFontSize(9.5); doc.setTextColor(...INK); doc.text(k, M + 2, y);
      doc.setFont('helvetica', 'bold'); doc.text(String(v), M + CW - 2, y, { align: 'right' }); y += 6.3; }); y += 2; };

    pageBg();
    doc.setFillColor(...OLIVE); doc.rect(0, 0, W, 64, 'F');
    doc.setTextColor(...BONE); doc.setFont('helvetica', 'bold'); doc.setFontSize(15); doc.text('ANARCHY FINANCE', M, 17);
    doc.setFont('helvetica', 'normal'); doc.setFontSize(8.5); doc.text('Borrowing power snapshot  ·  ' + today + (name ? '  ·  Prepared for ' + name : ''), M, 23);
    doc.setFontSize(10); doc.text('You could borrow around', M, 37);
    doc.setTextColor(...LIME); doc.setFont('helvetica', 'bold'); doc.setFontSize(30); doc.text(money(t.loan), M, 50);
    doc.setTextColor(...BONE); doc.setFont('helvetica', 'normal'); doc.setFontSize(9.5);
    doc.text(r.lo === r.hi ? 'Most lenders land close to this figure.' : 'Across our panel this usually sits between ' + money(r.lo) + ' and ' + money(r.hi) + '.', M, 58);
    y = 76;

    h2('The headline numbers');
    rows([['Estimated borrowing power', money(t.loan)], ['Repayments at ' + i.rate.toFixed(2) + '% over ' + i.term + ' years', money(t.newRepayActual) + ' / month'],
      ['Fortnightly or weekly', money(t.newRepayActual * 12 / 26) + ' / ' + money(t.newRepayActual * 12 / 52)],
      ['Rate lenders test you at', t.ar.toFixed(2) + '%'], ['Comparison rate* ($150,000 over 25 years)', r.comp.toFixed(2) + '%'],
      ['Comparison rate on your loan size and term', r.compMine.toFixed(2) + '%'], ['Debt-to-income ratio', t.dti.toFixed(1) + '×']]);

    if (b){
      h2('Your property budget (NSW)');
      rows([['Purchase price', money(b.price)], ['Stamp duty' + (i.fhb ? ' (first home buyer)' : ''), money(b.duty)], ['Legal, inspections and registration (estimate)', money(b.other)],
        ['Your savings', money(i.savings)], ['Loan', money(b.base)], ['Lenders mortgage insurance (added to the loan)', b.scheme ? '$0 (5% Deposit Scheme)' : money(b.lmi)],
        ['Total loan', money(b.loan)], ['Loan to value ratio', (b.base / b.price * 100).toFixed(1) + '%']]);
      if (b.limitedBy === 'deposit') para('Your deposit, not your income, limits the price here. More savings, family help or a guarantor could lift it.');
      if (i.fhb) para('As a NSW first home buyer you pay no transfer duty up to $800,000 and reduced duty up to $1,000,000. The 5% Deposit Scheme can let you buy with a 5% deposit and no mortgage insurance, up to $1.5 million in NSW. Eligibility rules apply.');
    }

    h2('How a lender sees your month');
    para('Lenders test the new loan at a higher rate than you’ll pay, to check you could cope if rates rise. This is your month at that test rate of ' + t.ar.toFixed(2) + '%.');
    rows([['Take-home pay (after tax)', money(t.netM)], ['Living costs (' + (t.declared > t.bench ? 'your figure' : 'benchmark') + ')', '-' + money(t.living)],
      ['Existing debts, cards and HECS/HELP', '-' + money(t.commit)], ['New loan at the test rate', '-' + money(t.newRepayAssess)],
      ['Left over', money(Math.max(0, t.netM - t.living - t.commit - t.newRepayAssess))]]);

    h2('If rates rise');
    rows([0, 0.5, 1, 2].map(d => [(d ? 'Up ' + d.toFixed(1) + '% (to ' + (i.rate + d).toFixed(2) + '%)' : 'Today (' + i.rate.toFixed(2) + '%)'), money(pmt(i.rate + d, i.term * 12, t.loan)) + ' / month']));

    h2('What you told us');
    const ppl = i.couple ? 2 : 1;
    const you = [['Applying', i.couple ? 'Two of you' : 'Just you'], ['Dependants', String(i.deps)], ['Buying to', i.invest ? 'Invest' : 'Live in'], ['NSW first home buyer', i.fhb ? 'Yes' : 'No']];
    i.a.slice(0, ppl).forEach((x, n) => { const who = ppl > 1 ? (n ? 'Partner' : 'You') : 'You';
      you.push([who + ': salary', money(x.base)]); if (x.varInc) you.push([who + ': bonus, overtime or commission', money(x.varInc)]); if (x.help) you.push([who + ': HECS/HELP', 'Yes']); });
    if (i.invest) you.push(['Expected rent on the new property', money(i.newRentWeekly) + ' / week']);
    if (i.rentExisting) you.push(['Rent from property you own', money(i.rentExisting) + ' / year']);
    if (i.otherNonTax) you.push(['Tax-free income', money(i.otherNonTax) + ' / year']);
    if (i.otherMtg) you.push(['Home loans you’ll keep', money(i.otherMtg)]);
    you.push(['Living costs', i.living ? money(i.living) + ' / month' : 'Benchmark used']);
    if (i.cc) you.push(['Credit card limits', money(i.cc)]);
    if (i.otherRepay) you.push(['Car and personal loans', money(i.otherRepay) + ' / month']);
    you.push(['Savings', money(i.savings)]);
    rows(you);

    if (r.notes.length || r.lev.length){
      h2('Worth knowing');
      r.notes.forEach(n => para('•  ' + n[0] + ' ' + n[1]));
      r.lev.forEach(([d, label]) => para('•  ' + label + ': about ' + money(d) + ' more borrowing power.'));
    }

    h2('Your next steps');
    para('1.  Have a commitment-free chat with us. We’ll check your numbers against the lenders on our panel, not just one bank’s rules.');
    para('2.  Gather your documents: two recent payslips (or two years of tax returns if you’re self-employed), three months of bank and savings statements, statements for any cards or loans, and photo ID.');
    para('3.  Get pre-approval, so you know your real budget before you make an offer.');
    para('Book a time at anarchyfinance.com.au or just reply to this email. No obligation and no hard sell.');

    h2('Important information');
    para('This is an estimate only, not a quote, pre-approval or credit advice. It assumes principal and interest repayments, tests the loan at your rate plus 3% (or a minimum floor rate), counts about 80% of bonus, overtime and rental income, uses the higher of your living costs and a household spending benchmark, treats credit cards as 3.8% of the limit each month, and uses 2026–27 income tax and HECS/HELP rates. Estimates are rounded down and set slightly below the modelled maximum. Stamp duty uses NSW 2026–27 rates, and the First Home Buyers Assistance Scheme where selected. Mortgage insurance is an indicative estimate. Your actual borrowing power depends on your full financial situation and each lender’s credit policy when you apply.', 8);
    para('*Comparison rate is calculated on a secured loan of $150,000 over 25 years and assumes a $' + CFG.fees.setup + ' establishment fee, a $' + CFG.fees.annual + ' annual fee and a $' + CFG.fees.discharge + ' discharge fee. WARNING: This comparison rate is true only for the examples given and may not include all fees and charges. Different terms, fees or other loan amounts might result in a different comparison rate.', 8);
    para('Nicolas Macherel is a Credit Representative (CRN 566410) of Connective Credit Services Pty Ltd, Australian Credit Licence 389328. Anarchy Finance Pty Ltd, ABN 74 684 223 309. Figures current ' + CFG.updated + '.', 8);
    footer();
    return doc;
  }

  const pdfFor = name => loadJsPdf().then(J => buildPdf(J, last || calc(), name));
  const pdfMsg = (s, bad) => { const m = $('bcPdfMsg'); m.textContent = s; m.classList.toggle('bad', !!bad); };

  $('bcPdfDl').addEventListener('click', () => {
    pdfMsg('Building your PDF...');
    pdfFor($('bcPdfName').value.trim()).then(doc => { doc.save('anarchy-finance-borrowing-power.pdf'); pdfMsg('Downloaded.'); })
      .catch(() => pdfMsg('Sorry, the PDF couldn’t be built just now. Please try again, or get in touch and we’ll send it to you.', true));
  });
  $('bcPdfForm').addEventListener('submit', e => {
    e.preventDefault();
    const f = e.currentTarget, name = $('bcPdfName').value.trim(), email = $('bcPdfEmail').value.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)){ pdfMsg('Please check your email address.', true); $('bcPdfEmail').focus(); return; }
    const url = submitUrl();
    if (!url){ $('bcPdfDl').click(); return; }
    const btn = f.querySelector('button[type=submit]'); btn.disabled = true; pdfMsg('Sending...');
    const r = last || calc();
    const n2 = v => Math.round(v * 100) / 100;
    fetch(url, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({
        source: 'calculator', first_name: name, email, marketing_consent: $('bcPdfConsent').checked, website: f.elements.website.value,
        borrowing: r.t.loan, range_low: r.lo, range_high: r.hi, price: r.b ? r.b.price : 0, rate: r.i.rate, term: r.i.term,
        applicants: r.i.couple ? 2 : 1, dependants: r.i.deps, first_home_buyer: r.i.fhb, purpose: r.i.invest ? 'Invest' : 'Live in', savings: r.i.savings,
        repayment: Math.round(r.t.newRepayActual), test_repayment: Math.round(r.t.newRepayAssess), assess_rate: n2(r.t.ar), comparison_rate: n2(r.comp),
        stamp_duty: r.b ? Math.round(r.b.duty) : 0, lmi: r.b ? Math.round(r.b.lmi) : 0, total_loan: r.b ? Math.round(r.b.loan) : 0, lvr: r.b ? n2(r.b.base / r.b.price * 100) : 0,
        net_monthly: Math.round(r.t.netM), living_monthly: Math.round(r.t.living), commitments_monthly: Math.round(r.t.commit),
        repay_up_0_5: Math.round(pmt(r.i.rate + 0.5, r.i.term * 12, r.t.loan)), repay_up_1: Math.round(pmt(r.i.rate + 1, r.i.term * 12, r.t.loan)), repay_up_2: Math.round(pmt(r.i.rate + 2, r.i.term * 12, r.t.loan)),
        page: location.origin + location.pathname, ...afSource() }) })
      .then(res => res.json()).then(j => {
        if (!j.ok) throw new Error(j.error || 'failed');
        pdfMsg('Sent. Check your inbox (and junk folder) in a minute or two.'); f.reset();
      }).catch(() => pdfMsg('Sorry, that didn’t send. You can download the PDF instead.', true))
      .finally(() => { btn.disabled = false; });
  });

  /* ---- mobile: keep the answer in view ---- */
  const bar = (() => {
    const el = document.createElement('a');
    el.className = 'bc-bar'; el.href = '#'; el.setAttribute('aria-hidden', 'true'); el.tabIndex = -1;
    document.body.appendChild(el);
    el.addEventListener('click', e => { e.preventDefault(); $('bcHero').scrollIntoView({ behavior: 'smooth', block: 'center' }); });
    let below = false;
    if ('IntersectionObserver' in window) new IntersectionObserver(es => es.forEach(en => { below = !en.isIntersecting && en.boundingClientRect.top > 0; upd(); })).observe($('bcHero'));
    function upd(){
      const on = below && root.offsetParent !== null && innerWidth <= 900;
      el.classList.toggle('show', on);
      if (last) el.innerHTML = '<span class="l">You could borrow</span><b>' + esc($('bcBig').textContent) + '</b><span>Repay ' + esc($('bcRepay').textContent) + '/mo</span>';
    }
    window.addEventListener('hashchange', upd);
    window.addEventListener('resize', upd);
    return upd;
  })();

  $('bcRate').value = CFG.defaultRate.toFixed(2);
  load(); render();
})();
;
/* =================== Switching calculator =================== */
/* =================== Switching calculator =================== */
/* Anarchy Finance: is it worth switching?
   Break-even = cost to switch / monthly saving, both loans over the years left. Same method and
   figures as the refinance guide's worksheet: $500,000, 25 years, 0.25 points lower, $1,500 = about 19 months. */
(function(){
  'use strict';

  const CFG = {
    newTerm: 30,
    gaps: [0.10, 0.25, 0.50, 1.00],
    // Indicative mortgage insurance, same table as the borrowing calculator. Keep the two in step.
    lmiDutyRate: 0.09,
    lmi: { loanBands: [300000, 500000, 600000, 750000, 1000000, Infinity], lvrBands: [0.85, 0.90, 0.95],
           rates: [[0.48,1.05,2.20],[0.60,1.35,2.80],[0.75,1.65,3.00],[0.85,1.80,3.20],[0.95,2.10,3.40],[1.10,2.40,3.70]] }
  };

  /* ================= MODEL ================= */
  function pmt(ratePct, months, pv){ const r = ratePct / 1200; return r ? pv * r / (1 - Math.pow(1 + r, -months)) : pv / months; }
  function lmiCost(loan, lvr){
    if (lvr <= 0.8) return 0;
    const L = CFG.lmi;
    const li = L.loanBands.findIndex(b => loan <= b);
    let vi = L.lvrBands.findIndex(b => lvr <= b); if (vi < 0) vi = L.lvrBands.length - 1;
    return loan * L.rates[li][vi] / 100 * (1 + CFG.lmiDutyRate);
  }
  /* i = { bal, years, value, oldRate, newRate, restart, stay, fees, cashback, lmi (null = estimate) } */
  function assess(i){
    const n = i.years * 12, nNew = i.restart ? CFG.newTerm * 12 : n;
    const lvr = i.value > 0 ? i.bal / i.value : 0;
    const lmi = i.lmi === null ? lmiCost(i.bal, lvr) : i.lmi;
    const cost = i.fees + lmi - i.cashback;
    const oldPay = pmt(i.oldRate, n, i.bal);
    const saving = oldPay - pmt(i.newRate, n, i.bal);          // like for like: same years left
    const newPay = pmt(i.newRate, nNew, i.bal);                // what they'd actually pay
    const stay = Math.min(i.stay, i.years);
    let months = Infinity;                                     // never
    if (cost <= 0 && saving >= 0) months = 0;
    else if (saving > 0) months = cost / saving;
    if (months > n) months = Infinity;
    return { n, lvr, lmi, cost, oldPay, newPay, saving, months, stay,
             ahead: saving * stay * 12 - cost, lifeSaving: oldPay * n - newPay * nNew };
  }
  /* smallest rate drop that pays back the cost within `months` */
  function dropFor(i, cost, months){
    const n = i.years * 12, base = pmt(i.oldRate, n, i.bal);
    if (base - pmt(0, n, i.bal) < cost / months) return null;
    let lo = 0, hi = i.oldRate;
    for (let k = 0; k < 50; k++){ const m = (lo + hi) / 2; if (base - pmt(i.oldRate - m, n, i.bal) >= cost / months) hi = m; else lo = m; }
    return hi;
  }

  if (typeof module !== 'undefined' && module.exports) module.exports = { assess, dropFor, lmiCost, pmt };
  if (typeof document === 'undefined') return;

  /* ================= UI ================= */
  const root = document.getElementById('sw');
  if (!root) return;
  const $ = id => document.getElementById(id);
  const num = el => { const v = parseFloat(String(el.value).replace(/[^0-9.]/g, '')); return isFinite(v) ? v : 0; };
  const fmt = n => Math.round(n).toLocaleString('en-AU');
  const money = n => '$' + fmt(Math.abs(n));
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const radio = n => root.querySelector('input[name="' + n + '"]:checked').value;
  const plural = (n, w) => n + ' ' + w + (n === 1 ? '' : 's');
  function span(m){
    if (m === Infinity) return 'Never';
    const r = Math.round(m);
    if (r < 1) return m > 0 ? 'Under a month' : 'Straight away';
    if (r <= 60) return plural(r, 'month');
    return plural(Math.round(r / 12 * 10) / 10, 'year');
  }
  function dateIn(m){ const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() + Math.round(m)); return d.toLocaleDateString('en-AU', { month: 'short', year: 'numeric' }); }

  root.querySelectorAll('input[type=range][data-for]').forEach(s => {
    const box = $(s.dataset.for);
    const sync = () => { s.value = num(box); };
    sync();
    s.addEventListener('input', () => { box.value = box.hasAttribute('data-money') ? fmt(+s.value) : s.value; render(); });
    box.addEventListener('input', sync);
  });
  root.querySelectorAll('input[data-money]').forEach(el => el.addEventListener('blur', () => { el.value = el.dataset.blank && el.value.trim() === '' ? '' : fmt(num(el)); }));
  $('swForm').querySelectorAll('input').forEach(el => { el.addEventListener('input', render); el.addEventListener('change', render); });
  $('swForm').addEventListener('submit', e => e.preventDefault());

  function read(){
    const fixed = radio('swFix') === 'fix';
    return {
      bal: clamp(num($('swBal')), 0, 2e7), years: clamp(Math.round(num($('swYears'))) || 25, 1, 30), value: num($('swVal')),
      oldRate: clamp(num($('swOld')), 0, 30), newRate: clamp(num($('swNew')), 0, 30),
      restart: radio('swTerm') === 'new', stay: clamp(Math.round(num($('swStay'))) || 1, 1, 30), fixed,
      noFees: ['swApp', 'swValn', 'swSet'].every(id => !num($(id))),   // still at the $0 starting point
      fees: ['swDis', 'swReg', 'swApp', 'swValn', 'swSet'].reduce((t, id) => t + num($(id)), 0) + (fixed ? num($('swBreak')) : 0),
      breakCost: num($('swBreak')), cashback: num($('swCash')), lmi: $('swLmi').value.trim() === '' ? null : num($('swLmi'))
    };
  }

  let last = null;
  function render(){
    const i = read(), r = assess(i);
    last = { i, r };
    $('swOldC').textContent = afComparison(i.oldRate); $('swNewC').textContent = afComparison(i.newRate);
    const drop = Math.round((i.oldRate - i.newRate) * 100) / 100;
    const never = r.months === Infinity, stayM = r.stay * 12, yrs = plural(r.stay, 'year');
    $('swBreakF').hidden = !i.fixed;
    $('swKeepL').textContent = 'The same ' + plural(i.years, 'year');

    /* headline */
    $('swLbl').textContent = i.bal <= 0 ? 'Your break-even' : never ? 'On these numbers' : r.months === 0 ? 'You’d be ahead' : 'You’d break even in about';
    $('swBig').textContent = i.bal <= 0 ? '-' : never ? 'Stay put' : span(r.months);
    let sub;
    if (i.bal <= 0) sub = 'Add what you owe to see your break-even.';
    else if (r.saving <= 0) sub = drop === 0 ? 'The rate is the same, so there’s no saving to cover the costs.' : 'The new rate is higher, so switching would cost you more.';
    else if (never) sub = 'The saving wouldn’t cover the cost of switching before the loan is paid off.';
    else if (r.months === 0) sub = 'The cashback covers the cost of switching. Look hard at the rate you’ll keep afterwards.';
    else if (r.ahead >= 0) sub = 'That’s around <b>' + dateIn(r.months) + '</b>. Keep the loan ' + yrs + ' and you’d be about <b>' + money(r.ahead) + '</b> ahead.';
    else sub = 'You plan to keep the loan ' + yrs + ', so you’d leave about <b>' + money(r.ahead) + '</b> behind. Staying put looks better.';
    if (i.bal > 0 && r.saving > 0 && !never && i.noFees) sub += ' Add your new lender’s fees for the full picture.';
    $('swSub').innerHTML = sub;

    /* tiles */
    const none = i.bal <= 0, dp = Math.round(r.oldPay) - Math.round(r.newPay);   // difference of the rounded figures shown
    $('swPay').textContent = none ? '-' : dp === 0 ? 'No change' : money(dp) + (dp > 0 ? ' less' : ' more');
    $('swPayS').textContent = none ? '' : 'a month, from ' + money(r.oldPay) + ' to ' + money(r.newPay);
    $('swCost').textContent = (r.cost < 0 ? '-' : '') + money(r.cost);
    $('swCostS').textContent = r.lmi > 0 ? 'including ' + money(r.lmi) + ' mortgage insurance' : i.cashback > 0 ? 'after the cashback' : i.noFees ? 'before any new lender fees' : 'up front';
    $('swAsk').hidden = !i.noFees;
    $('swAheadL').textContent = 'After ' + yrs;
    $('swAhead').textContent = none ? '-' : money(r.ahead) + (r.ahead >= 0 ? ' ahead' : ' behind');
    $('swAheadS').textContent = i.restart ? 'if you still paid it off over ' + plural(i.years, 'year') : 'repayments saved, less the costs';
    const life = r.lifeSaving - r.cost;
    $('swLife').textContent = none ? '-' : money(life) + (life >= 0 ? ' saved' : ' more');
    $('swLifeS').textContent = none ? '' : money(r.lifeSaving) + (r.lifeSaving >= 0 ? ' less' : ' more') + ' in repayments, ' + (r.cost < 0 ? 'plus the cashback left over' : r.lifeSaving >= 0 ? 'minus the costs' : 'plus the costs');

    /* mortgage insurance hint */
    const lvr = Math.round(r.lvr * 100);
    $('swLmiS').textContent = !(i.value > 0) ? 'Add your home’s value so we can estimate this.'
      : r.lvr <= 0.8 ? 'You owe about ' + lvr + '% of the home’s value, so it usually won’t apply.'
      : 'You owe about ' + lvr + '% of the home’s value. ' + (i.lmi === null ? 'We’ve allowed about ' + money(r.lmi) + '.' : 'Above 80% it usually applies.');

    /* rate drops */
    const n = r.n, gaps = CFG.gaps.filter(g => g < i.oldRate);
    $('swGaps').innerHTML = gaps.map(g => {
      const s = pmt(i.oldRate, n, i.bal) - pmt(i.oldRate - g, n, i.bal);
      const m = r.cost <= 0 ? 0 : s > 0 && r.cost / s <= n ? r.cost / s : Infinity;
      return '<tr' + (Math.abs(g - drop) < 0.001 ? ' class="on"' : '') + '><td>' + g.toFixed(2) + ' points</td><td>' + money(s) + '</td><td>' + span(m) + '</td></tr>';
    }).join('');
    const need = r.cost > 0 && i.bal > 0 ? dropFor(i, r.cost, stayM) : null;
    $('swNeed').innerHTML = need === null ? '' : 'To come out ahead within ' + yrs + ', the new rate needs to be at least <b>' + (Math.ceil(need * 100 - 1e-6) / 100).toFixed(2) + ' points</b> lower.';

    /* notes */
    const notes = [];
    if (i.fixed && !i.breakCost) notes.push(['You’re on a fixed rate.', 'This doesn’t include a break cost yet. Get the figure from your lender before you decide.']);
    if (r.lvr > 0.95) notes.push(['You owe more than 95% of the home’s value.', 'Few lenders will refinance at that level, so switching may not be possible yet.']);
    else if (r.lvr > 0.8) notes.push(['You’d probably pay mortgage insurance.', 'It can apply again when you switch, even if you paid it last time.']);
    if (i.restart && i.years < CFG.newTerm) notes.push(['You’d restart the clock.', r.lifeSaving < 0
      ? 'The lower repayment comes from paying for longer. Over the full loan you’d pay about ' + money(r.lifeSaving) + ' more in repayments.'
      : 'Some of the lower repayment comes from paying for longer. Keeping your current end date saves more overall.']);
    if (i.cashback > 0) notes.push(['Cashback is paid once.', 'The rate is what you live with afterwards, so check it still stacks up without the cash.']);
    $('swNotes').innerHTML = notes.map(x => '<li><b>' + x[0] + '</b> ' + x[1] + '</li>').join('');
    $('swNotesW').hidden = !notes.length;

    draw(); bar();
  }

  /* ---- chart: savings so far less the cost ---- */
  const svg = $('swSvg'), tt = $('swTt');
  let geo = null;
  function nice(v){ const e = Math.pow(10, Math.floor(Math.log10(v))), k = v / e; return (k <= 1 ? 1 : k <= 2 ? 2 : k <= 2.5 ? 2.5 : k <= 5 ? 5 : 10) * e; }
  const short = v => (v < 0 ? '-$' : '$') + (Math.abs(v) >= 1000 ? (Math.abs(v) / 1000).toLocaleString('en-AU', { maximumFractionDigits: 1 }) + 'k' : Math.round(Math.abs(v)));
  function draw(){
    if (!last) return;
    const { i, r } = last, show = i.bal > 0 && r.saving > 0;
    $('swChartW').hidden = !show; geo = null; tt.style.opacity = 0;
    if (!show) return;
    const W = svg.clientWidth, H = svg.clientHeight; if (!W) return;
    let end = r.stay * 12;
    if (r.months !== Infinity) end = Math.max(end, Math.ceil(r.months * 1.3 / 12) * 12);
    end = Math.min(end, r.n);
    const at = m => r.saving * m - r.cost;
    const lo = Math.min(0, at(0)), hi = Math.max(0, at(end)), step = nice((hi - lo) / 4 || 1);
    const y0 = Math.floor(lo / step) * step, y1 = Math.max(Math.ceil(hi / step) * step, y0 + step);
    const m = { l: 52, r: 14, t: 24, b: 28 }, iw = W - m.l - m.r, ih = H - m.t - m.b;
    const X = k => m.l + k / end * iw, Y = v => m.t + (y1 - v) / (y1 - y0) * ih;
    let h = '';
    for (let v = y0; v <= y1 + step / 2; v += step){
      const zero = Math.abs(v) < step / 1000, y = Y(v).toFixed(1);
      h += '<line x1="' + m.l + '" x2="' + (W - m.r) + '" y1="' + y + '" y2="' + y + '" stroke="rgba(35,47,36,' + (zero ? .5 : .1) + ')"/><text x="' + (m.l - 8) + '" y="' + (+y + 4) + '" text-anchor="end">' + (zero ? '$0' : short(v)) + '</text>';
    }
    const ye = end / 12, ys = Math.max(1, Math.ceil(ye / (W < 420 ? 5 : 8)));
    for (let y = 0; y <= ye; y += ys) h += '<text x="' + X(y * 12).toFixed(1) + '" y="' + (H - 8) + '" text-anchor="middle">' + (y ? 'Yr ' + y : 'Now') + '</text>';
    h += '<line x1="' + X(0) + '" y1="' + Y(at(0)).toFixed(1) + '" x2="' + X(end) + '" y2="' + Y(at(end)).toFixed(1) + '" stroke="#232F24" stroke-width="2.5" stroke-linecap="round"/>';
    if (r.months > 0 && r.months <= end){
      const bx = X(r.months), right = bx < W * 0.55;
      h += '<circle cx="' + bx.toFixed(1) + '" cy="' + Y(0).toFixed(1) + '" r="6" fill="#232F24" stroke="#F1EFE7" stroke-width="2"/>';
      h += '<text class="k" x="' + (bx + (right ? 8 : -10)).toFixed(1) + '" y="' + (Y(0) + (right ? 18 : -12)).toFixed(1) + '" text-anchor="' + (right ? 'start' : 'end') + '">Break-even, ' + dateIn(r.months) + '</text>';
    }
    h += '<line id="swHl" y1="' + m.t + '" y2="' + (H - m.b) + '" stroke="rgba(35,47,36,.4)" style="display:none"/><circle id="swHp" r="5" fill="#232F24" stroke="#fff" stroke-width="2" style="display:none"/>';
    svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
    svg.innerHTML = h;
    geo = { X, Y, at, end, m, iw };
  }
  function hover(e){
    if (!geo) return;
    const b = svg.getBoundingClientRect(), k = Math.round(clamp((e.clientX - b.left - geo.m.l) / geo.iw, 0, 1) * geo.end), v = geo.at(k), x = geo.X(k);
    const l = $('swHl'), p = $('swHp');
    l.setAttribute('x1', x); l.setAttribute('x2', x); p.setAttribute('cx', x); p.setAttribute('cy', geo.Y(v)); l.style.display = p.style.display = '';
    tt.innerHTML = '<b>' + (k ? 'Month ' + k : 'Now') + '</b><br>' + money(v) + (v >= 0 ? ' ahead' : ' behind');
    tt.style.opacity = 1;
    tt.style.left = (x + 14 + tt.offsetWidth > b.width ? x - tt.offsetWidth - 14 : x + 14) + 'px';
  }
  svg.addEventListener('pointermove', hover);
  svg.addEventListener('pointerdown', hover);
  svg.addEventListener('pointerleave', () => { tt.style.opacity = 0; ['swHl', 'swHp'].forEach(id => { const el = $(id); if (el) el.style.display = 'none'; }); });
  if ('ResizeObserver' in window) new ResizeObserver(() => draw()).observe(svg);

  /* ---- mobile: keep the answer in view ---- */
  const bar = (() => {
    const el = document.createElement('a');
    el.className = 'bc-bar'; el.href = '#'; el.setAttribute('aria-hidden', 'true'); el.tabIndex = -1;
    document.body.appendChild(el);
    el.addEventListener('click', e => { e.preventDefault(); $('swHero').scrollIntoView({ behavior: 'smooth', block: 'center' }); });
    let below = false;
    if ('IntersectionObserver' in window) new IntersectionObserver(es => es.forEach(en => { below = !en.isIntersecting && en.boundingClientRect.top > 0; upd(); })).observe($('swHero'));
    function upd(){
      el.classList.toggle('show', below && root.offsetParent !== null && innerWidth <= 900);
      if (last) el.innerHTML = '<span class="l">Break-even</span><b>' + $('swBig').textContent + '</b><span>' + (last.r.saving > 0 ? money(last.r.saving) + '/mo' : '') + '</span>';
    }
    window.addEventListener('hashchange', upd);
    window.addEventListener('resize', upd);
    return upd;
  })();

  render();
})();
;
/* =================== Stamp duty calculator =================== */
/* =================== Stamp duty calculator =================== */
/* Anarchy Finance: stamp duty by state and territory. Every rate and threshold is in S.
   Checked against each revenue office on 22 December 2026. Sources are in the README.
   NSW thresholds are indexed every 1 July. Keep NSW in step with nswDuty and nswFhb in the borrowing calculator. */
(function(){
  'use strict';

  /* scale rows: [over, base, dollars per $100 above `over`]; flat rows: [over, null, dollars per $100 of the whole value] */
  const S = {
    NSW: { name: 'New South Wales', min: 20, src: ['Revenue NSW', 'https://www.revenue.nsw.gov.au/taxes-duties-levies-royalties/transfer-duty/understanding-transfer-duty/calculate-transfer-duty'],
      scale: [[0,0,1.25],[18000,225,1.5],[38000,525,1.75],[103000,1662,3.5],[387000,11602,4.5],[1290000,52237,5.5],[3870000,194137,7]],
      fhb: { homeNil: 800000, homeCap: 1000000, landNil: 350000, landCap: 450000,
        // duty on vacant land between the thresholds, from the NSW Government's 2026-27 examples; straight lines between
        landPts: [[350000,0],[370000,2761.4],[390000,5552.8],[410000,8514.2],[430000,11475.6],[450000,14437]] } },
    VIC: { name: 'Victoria', exact: true, src: ['State Revenue Office Victoria', 'https://www.sro.vic.gov.au/rates-taxes-duties-and-levies/general-land-transfer-duty-property-current-rates'],
      scale: [[0,0,1.4],[25000,350,2.4],[130000,2870,6],[960000,null,5.5],[2000000,110000,6.5]],
      home: [[0,0,1.4],[25000,350,2.4],[130000,2870,5],[440000,18370,6]], homeCap: 550000,
      fhb: { nil: 600000, cap: 750000 } },
    QLD: { name: 'Queensland', src: ['Queensland Revenue Office', 'https://qro.qld.gov.au/duties/transfer-duty/calculate/concession-rates/'],
      scale: [[0,0,0],[5000,0,1.5],[75000,1050,3.5],[540000,17325,4.5],[1000000,38025,5.75]],
      home: [[0,0,1],[350000,3500,3.5],[540000,10150,4.5],[1000000,30850,5.75]],
      fhb: { cap: 800000, from: 700000, band: 10000, off: 17350, step: 1735 } },
    WA: { name: 'Western Australia', src: ['RevenueWA', 'https://www.wa.gov.au/organisation/department-of-treasury-and-finance/transfer-duty-assessment'],
      scale: [[0,0,1.9],[120000,2280,2.85],[150000,3135,3.8],[360000,11115,4.75],[725000,28453,5.15]],
      home: [[0,0,1.5],[120000,1800,4.04]], homeCap: 200000,
      fhb: { home: [600000, 800000, 16.15], land: [450000, 550000, 20.14] } },
    SA: { name: 'South Australia', src: ['RevenueSA', 'https://revenuesa.sa.gov.au/stampduty/rate-of-stamp-duty'],
      scale: [[0,0,1],[12000,120,2],[30000,480,3],[50000,1080,3.5],[100000,2830,4],[200000,6830,4.25],[250000,8955,4.75],[300000,11330,5],[500000,21330,5.5]] },
    TAS: { name: 'Tasmania', min: 50, src: ['State Revenue Office Tasmania', 'https://www.sro.tas.gov.au/property-transfer-duties/rates-of-duty'],
      scale: [[0,50,0],[3000,50,1.75],[25000,435,2.25],[75000,1560,3.5],[200000,5935,4],[375000,12935,4.25],[725000,27810,4.5]] },
    ACT: { name: 'the ACT', src: ['ACT Revenue Office', 'https://www.revenue.act.gov.au/duties/conveyance-duty/non-commercial-transfer-duty'],
      scale: [[0,0,1.2],[200000,2400,2.2],[300000,4600,3.4],[500000,11400,4.32],[750000,22200,5.9],[1000000,36950,6.4],[1455000,null,4.54]],
      home: [[0,0,0.28],[260000,728,2.2],[300000,1608,3.4],[500000,8408,4.32],[750000,19208,5.9],[1000000,33958,6.4],[1455000,null,4.54]] },
    NT: { name: 'the Northern Territory', exact: true, src: ['Northern Territory Government', 'https://nt.gov.au/property/buying-and-selling-a-home/settle-the-sale/stamp-duty-buying-or-selling-a-home/conveyance-calculator'],
      formulaTo: 525000, scale: [[525000,null,4.95],[3000000,null,5.75],[5000000,null,5.95]] }
  };

  /* ================= MODEL ================= */
  const aud = n => '$' + Math.round(n).toLocaleString('en-AU');
  const rate = r => '$' + r.toFixed(2);
  function onScale(rows, v, st){
    if (st.formulaTo && v <= st.formulaTo){ const k = v / 1000; return { duty: 0.06571441 * k * k + 15 * k, how: 'Set by a formula for prices up to ' + aud(st.formulaTo) }; }
    let row = rows[0];
    for (const x of rows) if (v > x[0]) row = x;
    const [over, base, per] = row, units = x => st.exact ? x / 100 : Math.ceil(x / 100 - 1e-9);   // most states charge per $100 "or part"
    if (base === null) return { duty: units(v) * per, how: rate(per) + ' for every $100 of the price' };
    const duty = Math.max(st.min || 0, base + units(v - over) * per);
    return { duty, how: (base ? aud(base) + ' plus ' : '') + rate(per) + ' for every $100' + (over ? ' over ' + aud(over) : '') };
  }
  function interp(pts, x){
    for (let k = 1; k < pts.length; k++){ const [x0, y0] = pts[k - 1], [x1, y1] = pts[k]; if (x <= x1) return y0 + (y1 - y0) * (x - x0) / (x1 - x0); }
    return pts[pts.length - 1][1];
  }

  /* i = { state, price, type: est|new|land, live, fhb } -> { standard, duty, how, steps: [[label, amount off]] } */
  function assess(i){
    const st = S[i.state], v = i.price, land = i.type === 'land', fhb = i.fhb && i.live;
    if (!(v > 0)) return { standard: 0, duty: 0, how: '', steps: [] };
    const std = onScale(st.scale, v, st), steps = [];
    let duty = std.duty;
    const drop = (label, to) => { if (to < duty - 0.005){ steps.push([label, duty - to]); duty = to; } };

    /* owner-occupier rates */
    if (i.live && st.home && v <= (st.homeCap || Infinity) && !(land && i.state !== 'ACT')) drop('Owner-occupier rate', onScale(st.home, v, st).duty);

    /* first home buyers */
    if (fhb){
      const f = st.fhb, label = 'First home buyer concession';
      if (i.state === 'NSW'){
        const nil = land ? f.landNil : f.homeNil, cap = land ? f.landCap : f.homeCap;
        if (v <= nil) drop(label, 0);
        else if (v < cap) drop(label, land ? interp(f.landPts, v) : onScale(st.scale, cap, st).duty * (v - nil) / (cap - nil));
      }
      if (i.state === 'VIC'){
        if (v <= f.nil) drop(label, 0);
        else if (v <= f.cap) drop(label, std.duty * (v - f.nil) / (f.cap - f.nil));
      }
      if (i.state === 'QLD'){
        if (i.type !== 'est') drop(label, 0);
        else if (v < f.cap) drop(label, Math.max(0, duty - (f.off - f.step * Math.max(0, Math.floor((v - f.from) / f.band)))));
      }
      if (i.state === 'WA'){
        const [nil, cap, per] = land ? f.land : f.home;
        if (v <= nil) drop(label, 0);
        else if (v <= cap) drop(label, Math.ceil((v - nil) / 100 - 1e-9) * per);
      }
      if (i.state === 'SA' && i.type !== 'est') drop(label, 0);
      if (i.state === 'ACT') drop('Home Buyer Concession Scheme', 0);
    }
    return { standard: std.duty, duty, how: std.how, steps };
  }

  /* what to know in each state */
  function notesFor(i, r){
    const n = [], land = i.type === 'land', f = i.live && i.fhb;
    const yes = i.live && !i.fhb ? assess({ ...i, fhb: true }) : null;
    if (yes && yes.duty < r.duty - 0.5) n.push([i.state === 'ACT' ? 'Haven’t owned a home in the last 5 years?' : 'First home buyer?', 'You’d pay ' + (yes.duty < 0.5 ? 'no stamp duty' : 'about ' + aud(yes.duty)) + ' on this one if you qualify.']);
    if (i.state === 'NSW'){
      if (f) n.push(land ? ['The NSW first home limits for land:', 'nothing to pay up to $350,000, then a reduced rate until $450,000.'] : ['The NSW first home limits:', 'nothing to pay up to $800,000, then a reduced rate until $1 million.'], ['You need to live there.', 'Move in within 12 months and stay for at least 12 months in a row.']);
      if (i.price > 3870000) n.push(['Premium duty applies.', 'Homes over $3.87 million pay $7 for every $100 above that.']);
      if (!f) n.push(['The brackets move every 1 July.', 'These are the 2026–27 NSW rates.']);
    }
    if (i.state === 'VIC'){
      if (f) n.push(['The Victorian first home limits:', 'nothing to pay up to $600,000, then a reduced rate up to $750,000.']);
      else if (i.live && !land) n.push(['Owner-occupiers pay a lower rate', 'on homes up to $550,000.']);
      if (land && i.live) n.push(['On land, duty is on the land only,', 'not on your building contract.']);
      if (i.type === 'new') n.push(['Buying off the plan?', 'A strata apartment or townhouse contract signed before 21 April 2027 can be charged less, whoever is buying. That isn’t included here.']);
    }
    if (i.state === 'QLD'){
      if (f) n.push(i.type === 'est' ? ['The Queensland first home limits:', 'nothing to pay up to $700,000, then a smaller saving until $800,000.'] : ['No price cap.', 'First home buyers pay no duty on a new home, or on land they’ll build their first home on.']);
      if (i.live) n.push(['Concessions are for citizens and permanent residents.', 'That rule applies to contracts signed from 1 August 2026.']);
      if (i.live && land && !i.fhb) n.push(['The lower home rate isn’t applied here,', 'because you’re buying land without a home on it.']);
    }
    if (i.state === 'WA'){
      if (f) n.push(land ? ['The WA first home limits for land:', 'nothing to pay up to $450,000, then a reduced rate up to $550,000.'] : ['The WA first home limits:', 'nothing to pay up to $600,000, then a reduced rate up to $800,000.']);
      if (i.type === 'new') n.push(['Buying off the plan?', 'WA has a separate concession that isn’t included here.']);
    }
    if (i.state === 'SA'){
      if (f) n.push(i.type === 'est' ? ['South Australia’s first home relief is for new builds.', 'Established homes pay the standard rate.'] : ['No price cap.', 'First home buyers pay no duty on a new home, or on land to build one.']);
      if (i.live && i.type !== 'est') n.push(['Aged 60 or over and downsizing?', 'There’s separate relief for some new homes and land that isn’t included here.']);
    }
    if (i.state === 'TAS' && i.live) n.push(['The first home buyer exemption has ended.', 'It covered established homes that settled by 30 June 2026.']);
    if (i.state === 'ACT'){
      if (i.live) n.push(['You need to live there.', 'Move in within 12 months and stay at least a year to get this rate.']);
      if (f) n.push(['It isn’t only for first homes.', 'From 1 July 2026 the ACT scheme has no income test or price cap. No buyer can have owned property in the last 5 years.']);
    }
    if (i.state === 'NT'){
      if (i.live) n.push(['No first home buyer concession.', 'The Northern Territory doesn’t have a general one.']);
      if (i.live && i.type !== 'est') n.push(['House and land packages can be exempt.', 'Some new detached homes bought from a builder pay no duty if the contract is signed by 30 June 2027. That isn’t included here.']);
    }
    if (!n.length) n.push(i.live ? ['No concession at this price.', 'You’d pay the standard rate on this one.'] : ['Investors pay the standard rate.', 'The owner-occupier and first home concessions don’t apply.']);
    return n;
  }

  if (typeof module !== 'undefined' && module.exports) module.exports = { S, assess, notesFor };
  if (typeof document === 'undefined') return;

  /* ================= UI ================= */
  const root = document.getElementById('sd');
  if (!root) return;
  const $ = id => document.getElementById(id);
  const num = el => { const v = parseFloat(String(el.value).replace(/[^0-9.]/g, '')); return isFinite(v) ? v : 0; };
  const radio = n => root.querySelector('input[name="' + n + '"]:checked').value;
  const fmt = n => Math.round(n).toLocaleString('en-AU');

  const box = $('sdPrice'), slider = root.querySelector('[data-for=sdPrice]');
  slider.value = num(box);
  slider.addEventListener('input', () => { box.value = fmt(+slider.value); render(); });
  box.addEventListener('input', () => { slider.value = num(box); });
  box.addEventListener('blur', () => { box.value = fmt(num(box)); });
  $('sdForm').querySelectorAll('input:not([type=range])').forEach(el => { el.addEventListener('input', render); el.addEventListener('change', render); });
  $('sdForm').addEventListener('submit', e => e.preventDefault());

  let last = null;
  function render(){
    const i = { state: radio('sdState'), price: Math.min(num(box), 1e8), type: radio('sdType'), live: radio('sdGoal') === 'live', fhb: radio('sdFhb') === '1' };
    const st = S[i.state], r = assess(i), saved = r.standard - r.duty;
    last = r;
    $('sdFhbF').hidden = !i.live;
    $('sdFhbS').textContent = i.state === 'ACT' ? 'In the ACT, choose Yes if no buyer has owned property in the last 5 years.' : '';
    $('sdPriceL').textContent = i.type === 'land' ? 'Land price' : 'Purchase price';
    $('sdLbl').textContent = 'Stamp duty in ' + st.name;
    $('sdBig').textContent = aud(r.duty);
    $('sdSub').innerHTML = !(i.price > 0) ? 'Add a price to see the duty.'
      : r.duty < 0.5 ? 'Nothing to pay, a saving of <b>' + aud(saved) + '</b>.'
      : 'That’s <b>' + (r.duty / i.price * 100).toFixed(1) + '%</b> of the price' + (saved > 0.5 ? ', after saving <b>' + aud(saved) + '</b>.' : '.');
    $('sdTot').textContent = aud(i.price + r.duty);
    $('sdSave').textContent = saved > 0.5 ? aud(saved) : 'None';
    $('sdSaveS').textContent = saved > 0.5 ? 'off the standard rate' : 'you’d pay the standard rate';
    $('sdRows').innerHTML = '<div><span>Standard duty<small>' + r.how + '</small></span><b>' + aud(r.standard) + '</b></div>'
      + r.steps.map(x => '<div><span>' + x[0] + '</span><b>-' + aud(x[1]) + '</b></div>').join('')
      + '<div class="t"><span>You’d pay</span><b>' + aud(r.duty) + '</b></div>';
    $('sdNotes').innerHTML = notesFor(i, r).map(x => '<li><b>' + x[0] + '</b> ' + x[1] + '</li>').join('');
    $('sdSrc').textContent = 'Check the rules with ' + st.src[0]; $('sdSrc').href = st.src[1];
    bar();
  }

  /* ---- mobile: keep the answer in view ---- */
  const bar = (() => {
    const el = document.createElement('a');
    el.className = 'bc-bar'; el.href = '#'; el.setAttribute('aria-hidden', 'true'); el.tabIndex = -1;
    document.body.appendChild(el);
    el.addEventListener('click', e => { e.preventDefault(); $('sdHero').scrollIntoView({ behavior: 'smooth', block: 'center' }); });
    let below = false;
    if ('IntersectionObserver' in window) new IntersectionObserver(es => es.forEach(en => { below = !en.isIntersecting && en.boundingClientRect.top > 0; upd(); })).observe($('sdHero'));
    function upd(){
      el.classList.toggle('show', below && root.offsetParent !== null && innerWidth <= 900);
      if (last) el.innerHTML = '<span class="l">Stamp duty</span><b>' + $('sdBig').textContent + '</b><span>' + radio('sdState') + '</span>';
    }
    window.addEventListener('hashchange', upd);
    window.addEventListener('resize', upd);
    return upd;
  })();

  render();
})();
;
/* Where the visitor came from, sent with every form. tracking.js supplies afAdSource() (it remembers the first ad or link);
   without it, only what is in this page's address is used. Nothing is sent if tracking is turned off. */
window.afSource = () => {
  try { if (localStorage.getItem('af_tracking') === 'off') return {}; } catch (e) {}
  if (window.afAdSource) return window.afAdSource() || {};
  const q = new URLSearchParams(location.search), o = {};
  ['utm_source','utm_medium','utm_campaign','utm_term','utm_content','gclid','gbraid','wbraid','fbclid','src'].forEach(k => { if (q.get(k)) o[k] = q.get(k).slice(0, 200); });
  o.referrer = document.referrer.slice(0, 300);
  return o;
};
/* Tells tracking.js, once, when a link opens the booking calendar. */
(() => {
  let sent = false;
  const opened = () => { if (!sent && window.afTrack){ sent = true; afTrack('booking'); } };
  document.addEventListener('click', e => { if (e.target.closest && e.target.closest('a[href*="calendar.app.google"]')) opened(); });
})();
/* Tracking notice: remembers the visitor's choice ("on" or "off") as af_tracking.
   tracking.js reads the choice and is the only place Google or Meta are called. */
(() => {
  const box = document.getElementById('tn'), K = 'af_tracking';
  let from = null;
  const get = () => { try { return localStorage.getItem(K); } catch (e) { return null; } };
  const view = v => box.querySelectorAll('[data-v]').forEach(e => { e.hidden = e.dataset.v !== v; });
  const settings = () => { const c = get(), on = c ? c === 'on' : document.documentElement.dataset.tracking !== 'optin';
    document.getElementById('tnNow').textContent = on ? 'on' : 'off';
    document.getElementById('tnOn').textContent = on ? 'Keep on' : 'Turn on'; document.getElementById('tnOff').textContent = on ? 'Turn off' : 'Keep off'; view('set'); };
  const show = on => { box.hidden = !on; const strip = on && getComputedStyle(box).position === 'static';
    document.body.style.paddingBottom = on && !strip ? box.offsetHeight + 24 + 'px' : '';
    document.documentElement.style.setProperty('--tn', strip ? box.offsetHeight + 'px' : '0px'); };
  addEventListener('resize', () => { if (!box.hidden) show(true); });
  if (!get()) show(true);
  box.querySelectorAll('[data-tn]').forEach(b => b.addEventListener('click', () => {
    try { localStorage.setItem(K, b.dataset.tn); } catch (e) {}
    show(false); view('main'); if (from) from.focus({preventScroll: true}); from = null;
  }));
  document.querySelectorAll('[data-tn-open]').forEach(b => b.addEventListener('click', () => { from = box.contains(b) ? null : b; settings(); show(true); box.querySelector('[data-v=set] button').focus({preventScroll: true}); if (getComputedStyle(box).position === 'static') scrollTo({top: 0}); }));
})();
