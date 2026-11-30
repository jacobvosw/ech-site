(function () {
  // Notification destination for the forms; not displayed anywhere on the page.
  var TO = ['jacob', 'equitycommercialholdings.com'].join('@');
  var ENDPOINT = 'https://formsubmit.co/ajax/' + TO;

  var LABELS = {
    name: 'Name', company: 'Company', email: 'Email', phone: 'Phone', location: 'Location',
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

  document.querySelectorAll('form.leadform').forEach(function (form) {
    var status = form.querySelector('.status');
    var btn = form.querySelector('button');
    var btnText = btn.textContent;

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

      if (!ok) { status.className = 'status err'; status.textContent = 'Please fill in the highlighted fields.'; return; }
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

      btn.disabled = true; btn.textContent = 'Sending...';
      status.className = 'status'; status.textContent = '';

      fetch(ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
        body: JSON.stringify(data)
      }).then(function (r) { return r.json(); }).then(function (d) {
        if (String(d.success) !== 'true') {
          // First-ever submission: the form service emails the owner an activation link and reports "needs Activation".
          if (/activat/i.test(d.message || '')) {
            btn.textContent = btnText; btn.disabled = false;
            status.className = 'status err';
            status.textContent = 'Site owner: check your inbox (and spam) for the "Activate Form" email from FormSubmit, click it, then submit again.';
            return;
          }
          throw new Error(d.message || 'failed');
        }
        form.reset();
        btn.textContent = 'Sent';
        status.className = 'status ok';
        status.textContent = form.getAttribute('data-thanks') || 'Thank you. Jacob will reach out to you personally.';
      }).catch(function (err) {
        if (window.console) console.warn('Form error:', err && err.message);
        btn.disabled = false; btn.textContent = btnText;
        status.className = 'status err';
        status.textContent = 'That did not go through. Please try again in a moment.';
      });
    });
  });
})();
