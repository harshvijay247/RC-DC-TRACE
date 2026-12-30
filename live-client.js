(() => {
  let seen = 0;
  const keys = new Set();
  const key = m => [m.group, m.date, m.time, m.text.replace(/^(\[[\w ]+\] )+/, '')].join('|');
  const tag = document.createElement('p');
  tag.className = 'meta';
  document.querySelector('nav b').after(tag);
  const login = document.createElement('div');
  login.style.cssText = 'position:fixed;inset:0;z-index:9;background:var(--bg);display:none;place-content:center;justify-items:center;gap:14px;text-align:center;padding:20px';
  login.innerHTML = '<h2>Log in with WhatsApp</h2><p>On your phone: WhatsApp, Linked devices, Link a device</p><img alt="WhatsApp login QR code" width="280" height="280"><button type="button">Skip and search saved data</button>';
  document.body.append(login);
  let skipped = false;
  login.querySelector('button').onclick = () => { skipped = true; login.style.display = 'none'; };
  const out = document.createElement('button');
  out.textContent = 'Log out';
  out.onclick = async () => { await fetch('/logout', { method: 'POST' }); location.reload(); };
  document.querySelector('nav').append(out);
  async function poll() {
    try {
      if (!document.querySelector('.go').disabled) {
        if (!keys.size) msgs.forEach(m => keys.add(key(m)));
        const r = await (await fetch('/live?after=' + seen)).json();
        tag.textContent = r.connected ? 'Live' : 'Not logged in';
        seen = r.total;
        login.style.display = r.qr && !r.connected && !skipped ? 'grid' : 'none';
        if (r.qr) login.querySelector('img').src = r.qr;
        out.hidden = !r.connected;
        let changed = false;
        for (const m of r.messages) {
          if (keys.has(key(m))) continue;
          keys.add(key(m));
          msgs.push(m);
          loaded[m.group] = (loaded[m.group] || 0) + 1;
          const q = norm(document.querySelector('#q').value);
          if (q.length >= 6 && norm(m.text + (m.q ? m.q.text : '')).includes(q)) changed = true;
        }
        if (changed) run(); else if (r.messages.length && !document.querySelector('#q').value) zones();
      }
    } catch { tag.textContent = 'Server stopped'; }
    setTimeout(poll, 3000);
  }
  poll();
})();
