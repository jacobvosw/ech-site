(function () {
  // Notification destination for the forms; not displayed anywhere on the page.
  var TO = ['jacob', 'equitycommercialholdings.com'].join('@');
  var ENDPOINT = 'https://formsubmit.co/ajax/' + TO;

  var LABELS = {
    name: 'Name', company: 'Company', email: 'Email', phone: 'Phone', location: 'Location', industry: 'Industry',
    revenue: 'Annual revenue', earnings: 'Owner earnings / EBITDA', timing: 'Timing',
    segments: 'Segments', notes: 'Notes', accredited: 'Accredited investor',
    check: 'Typical investment size', investor_type: 'Investor type'
  };

  var yr = document.getElementById('yr');
  if (yr) yr.textContent = new Date().getFullYear();

  // Remember where the visitor came from (ad tags and referrer) for the whole visit.
  var src = {};
  try {
    src = JSON.parse(sessionStorage.getItem('ech_src') || '{}');
    var q = new URLSearchParams(location.search), found = false;
    ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term'].forEach(function (k) {
      if (q.get(k)) { src[k] = q.get(k).slice(0, 120); found = true; }
    });
    if (!src.referrer && document.referrer && document.referrer.indexOf(location.hostname) === -1) {
      src.referrer = document.referrer.slice(0, 200); found = true;
    }
    if (!src.landing) { src.landing = location.pathname; found = true; }
    if (found) sessionStorage.setItem('ech_src', JSON.stringify(src));
  } catch (e) { src = {}; }


  var QKEY = 'ech_pending';
  function pending() { try { return JSON.parse(localStorage.getItem(QKEY) || '[]'); } catch (e) { return []; } }
  function save(list) { try { localStorage.setItem(QKEY, JSON.stringify(list.slice(-5))); } catch (e) {} }
  function deliver(body, attempt) {
    var list = pending();
    if (list.indexOf(body) === -1) { list.push(body); save(list); }
    fetch(ENDPOINT, {
      method: 'POST', keepalive: true,
      headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
      body: body
    }).then(function (r) { return r.json(); }).then(function (d) {
      if (String(d.success) !== 'true') throw new Error(d.message || 'failed');
      save(pending().filter(function (b) { return b !== body; }));
    }).catch(function (err) {
      if (window.console) console.warn('Form delivery failed:', err && err.message);
      if (attempt < 2) setTimeout(function () { deliver(body, attempt + 1); }, 4000 * (attempt + 1));
    });
  }
  // Retry anything left over from an earlier visit.
  pending().forEach(function (b) { deliver(b, 1); });

  // Anonymous funnel steps for the ad platform: event names only, never what was typed.
  function step(name) {
    try { if (window.oaiq) window.oaiq('measure', 'custom', { type: 'custom' }, { custom_event_name: name }); } catch (e) {}
  }
  document.querySelectorAll('a[href="#talk"]').forEach(function (el) {
    el.addEventListener('click', function () { if (!el._t) { el._t = 1; step('cta_clicked'); } });
  });

  document.querySelectorAll('form.leadform').forEach(function (form) {
    var status = form.querySelector('.status');
    var btn = form.querySelector('button');
    var btnText = btn.textContent;

    var seen = {};
    function once(name) { if (!seen[name]) { seen[name] = 1; step(name); } }
    if ('IntersectionObserver' in window) {
      var io = new IntersectionObserver(function (es) {
        es.forEach(function (en) { if (en.isIntersecting) { once('form_viewed'); io.disconnect(); } });
      }, { threshold: 0.3 });
      io.observe(form);
    }
    form.addEventListener('input', function (e) {
      if (e.target && e.target.name === '_honey') return;
      once('form_started');
      if (e.target && e.target.type === 'email' && /^\S+@\S+\.\S+$/.test(e.target.value.trim())) once('form_email_entered');
    });

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var ok = true, data = {}, groups = {};

      Array.prototype.forEach.call(form.elements, function (el) {
        if (!el.name || el.name.charAt(0) === '_') return;
        var label = LABELS[el.name] || el.name;
        if (el.type === 'checkbox') {
          groups[label] = groups[label] || [];
          if (el.checked) groups[label].push(el.value);
          return;
        }
        var v = el.value.trim();
        var good = !el.required || (v !== '' && (el.type !== 'email' || /^\S+@\S+\.\S+$/.test(v)));
        el.classList.toggle('bad', !good);
        if (!good) ok = false;
        data[label] = v || '-';
      });
      Object.keys(groups).forEach(function (k) { data[k] = groups[k].join(', ') || '-'; });

      if (!ok) { once('form_submit_error'); status.className = 'status err'; status.textContent = 'Please fill in the highlighted fields.'; return; }
      if (form.elements._honey && form.elements._honey.value) return; // bot

      var kind = form.getAttribute('data-kind') || 'ECH site inquiry';
      var who = data.Company && data.Company !== '-' ? data.Company : data.Name;
      data._subject = kind + ': ' + who;
      data._template = 'table';
      data._captcha = 'false';
      data._replyto = data.Email;
      data.Page = location.pathname;
      data.Source = [src.utm_source, src.utm_medium, src.utm_campaign, src.utm_content].filter(Boolean).join(' / ') || (src.referrer || 'direct');
      data['First page'] = src.landing || location.pathname;

      // The form service can take 10+ seconds to answer, so confirm to the visitor right away
      // and deliver in the background. Anything undelivered is kept and retried on the next page view.
      var body = JSON.stringify(data);
      form.reset();
      btn.disabled = true; btn.textContent = 'Sent';
      status.className = 'status ok';
      status.textContent = form.getAttribute('data-thanks') || 'Thank you. Jacob will reach out to you personally.';
      deliver(body, 0);
      // Report the lead to the ad platform (ChatGPT ads conversion tracking).
      try {
        if (window.oaiq) {
          var eid = 'lead-' + Date.now() + '-' + Math.random().toString(36).slice(2, 10);
          window.oaiq('measure', 'lead_created', { type: 'customer_action' }, { event_id: eid });
        }
      } catch (e2) {}
    });
  });
})();
