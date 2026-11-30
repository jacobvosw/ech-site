(function () {
  // Address is assembled here so it is not sitting in the page markup for scrapers.
  var TO = ['jacob', 'equitycommercialholdings.com'].join('@');
  var ENDPOINT = 'https://formsubmit.co/ajax/' + TO;

  var mail = document.getElementById('mail');
  if (mail) { mail.textContent = TO; mail.href = 'mailto:' + TO; }
  var yr = document.getElementById('yr');
  if (yr) yr.textContent = new Date().getFullYear();

  var form = document.getElementById('lead');
  var status = document.getElementById('status');
  if (!form) return;

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var f = form.elements, ok = true;
    ['name', 'company', 'email'].forEach(function (n) {
      var el = f[n], good = el.value.trim() !== '' && (n !== 'email' || /^\S+@\S+\.\S+$/.test(el.value.trim()));
      el.classList.toggle('bad', !good);
      if (!good) ok = false;
    });
    if (!ok) { status.className = 'status err'; status.textContent = 'Please add your name, company and a valid email.'; return; }
    if (f._honey.value) return; // bot

    var segs = [];
    form.querySelectorAll('input[name=segments]:checked').forEach(function (c) { segs.push(c.value); });

    var btn = form.querySelector('button');
    btn.disabled = true; btn.textContent = 'Sending...';
    status.className = 'status'; status.textContent = '';

    fetch(ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
      body: JSON.stringify({
        _subject: 'ECH site inquiry: ' + f.company.value.trim(),
        _template: 'table',
        _captcha: 'false',
        _replyto: f.email.value.trim(),
        Name: f.name.value.trim(),
        Company: f.company.value.trim(),
        Email: f.email.value.trim(),
        Phone: f.phone.value.trim() || '-',
        Location: f.location.value.trim() || '-',
        'Annual revenue': f.revenue.value || '-',
        'Owner earnings / EBITDA': f.earnings.value.trim() || '-',
        Timing: f.timing.value || '-',
        Segments: segs.join(', ') || '-',
        Notes: f.notes.value.trim() || '-'
      })
    }).then(function (r) { return r.json(); }).then(function (d) {
      if (String(d.success) !== 'true') throw new Error(d.message || 'failed');
      form.reset();
      btn.textContent = 'Sent';
      status.className = 'status ok';
      status.textContent = 'Thank you. Jacob will reach out to you personally.';
    }).catch(function () {
      btn.disabled = false; btn.textContent = 'Send it to Jacob';
      status.className = 'status err';
      status.textContent = 'That did not go through. Please call or text 325-518-2704, or email ' + TO + '.';
    });
  });
})();
