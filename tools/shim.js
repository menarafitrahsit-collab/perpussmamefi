/* Jembatan: membuat google.script.run bekerja di GitHub Pages dengan memanggil Web App Apps Script lewat fetch. */
(function () {
  const API = String(window.PERPUS_API || '').trim();
  // Kotak kode akses di dalam halaman (prompt() bawaan sering diblokir di HP / browser dalam aplikasi).
  let pending = null;
  function ask(msg) {
    if (pending) return pending;
    pending = new Promise(function (resolve) {
      const ov = document.createElement('div');
      ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true'); ov.setAttribute('aria-label', 'Kode akses petugas');
      ov.style.cssText = 'position:fixed;inset:0;z-index:99999;display:flex;align-items:center;justify-content:center;padding:16px;background:rgba(10,30,35,.6);font-family:inherit';
      ov.innerHTML = '<form style="width:100%;max-width:360px;padding:22px;border-radius:16px;background:var(--card,#fff);color:var(--tx,#17323a);box-shadow:0 20px 50px rgba(0,0,0,.35)">'
        + '<h3 style="margin:0 0 6px;font-size:20px">Kode akses petugas</h3>'
        + '<p id="pinMsg" style="margin:0 0 12px;font-size:14px;opacity:.8"></p>'
        + '<input id="pinInp" type="password" autocomplete="current-password" style="width:100%;box-sizing:border-box;padding:12px;font-size:16px;border-radius:10px;border:1px solid #9bb;background:var(--bg,#f6fbfb);color:inherit">'
        + '<div style="display:flex;gap:10px;margin-top:14px"><button type="button" id="pinNo" style="flex:1;padding:12px;border:0;border-radius:10px;background:#dbe9ec;color:#17323a;font-size:15px">Batal</button>'
        + '<button type="submit" style="flex:1;padding:12px;border:0;border-radius:10px;background:#ffc233;color:#2b2100;font-weight:700;font-size:15px">Masuk</button></div></form>';
      document.body.appendChild(ov);
      ov.querySelector('#pinMsg').textContent = msg;
      const inp = ov.querySelector('#pinInp');
      function done(v) { ov.remove(); pending = null; resolve(v); }
      ov.querySelector('form').onsubmit = function (e) { e.preventDefault(); done(inp.value.trim()); };
      ov.querySelector('#pinNo').onclick = function () { done(''); };
      ov.addEventListener('keydown', function (e) { if (e.key === 'Escape') done(''); });
      setTimeout(function () { inp.focus(); }, 50);
    });
    return pending;
  }
  async function call(fn, args, tries) {
    if (fn === 'getAppUrl') return location.origin + location.pathname;
    if (!/^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(API)) throw new Error('Alamat API belum diisi. Buka docs/config.js dan isi PERPUS_API dengan URL Web App (berakhiran /exec).');
    let pin = ''; try { pin = localStorage.getItem('perpus_pin') || ''; } catch (e) {}
    const r = await fetch(API, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ fn: fn, args: args, pin: pin }) });
    const j = await r.json();
    if (j && j.auth) {
      if ((tries || 0) >= 2) throw new Error('Kode akses petugas salah.');
      try { localStorage.removeItem('perpus_pin'); } catch (e) {}
      const k = await ask(pin ? 'Kode salah. Masukkan kode akses petugas:' : 'Masukkan kode akses petugas:');
      if (!k) throw new Error('Kode akses petugas diperlukan untuk membuka fitur ini.');
      try { localStorage.setItem('perpus_pin', k); } catch (e) {}
      return call(fn, args, (tries || 0) + 1);
    }
    if (!j || j.ok === false) throw new Error((j && j.msg) || 'Permintaan ke server gagal.');
    return j.result;
  }
  function make(ok, fail) {
    return new Proxy({}, { get: function (_, name) {
      if (name === 'withSuccessHandler') return function (f) { return make(f, fail); };
      if (name === 'withFailureHandler') return function (f) { return make(ok, f); };
      return function () {
        const args = Array.prototype.slice.call(arguments);
        call(String(name), args, 0).then(function (r) { if (ok) ok(r); }, function (e) { if (fail) fail(e); else console.error(e); });
      };
    } });
  }
  window.google = { script: { run: make(null, null) } };
})();
