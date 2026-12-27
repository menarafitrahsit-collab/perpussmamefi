/* Jembatan: membuat google.script.run bekerja di GitHub Pages dengan memanggil Web App Apps Script lewat fetch.
 * Petugas masuk dengan username + password (kotak masuk tampil di dalam halaman); token sesi disimpan di browser.
 * Bila window.PERPUS_SISWA_ONLY = true (repositori siswa), fitur petugas ditolak tanpa kotak masuk. */
(function () {
  const API = String(window.PERPUS_API || '').trim();
  const KT = 'perpus_ptoken', KU = 'perpus_puser';
  function lsGet(k) { try { return localStorage.getItem(k) || ''; } catch (e) { return ''; } }
  function lsSet(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  function lsDel(k) { try { localStorage.removeItem(k); } catch (e) {} }
  function cekAPI() {
    if (!/^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(API)) throw new Error('Alamat API belum diisi. Buka docs/config.js dan isi PERPUS_API dengan URL Web App (berakhiran /exec).');
  }
  async function raw(fn, args, token) {
    cekAPI();
    const r = await fetch(API, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ fn: fn, args: args, token: token || '' }) });
    return r.json();
  }
  window.perpusKeluarPetugas = function () { lsDel(KT); lsDel(KU); location.reload(); };

  // Kotak masuk petugas di dalam halaman (prompt() sering diblokir di HP / browser dalam aplikasi)
  let pending = null;
  function loginDialog() {
    if (pending) return pending;
    pending = new Promise(function (resolve, reject) {
      const ov = document.createElement('div');
      ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true'); ov.setAttribute('aria-label', 'Masuk petugas');
      ov.style.cssText = 'position:fixed;inset:0;z-index:99999;display:flex;align-items:center;justify-content:center;padding:16px;background:rgba(10,30,35,.6);font-family:inherit';
      const inp = 'width:100%;box-sizing:border-box;padding:12px;font-size:16px;border-radius:10px;border:1px solid #9bb;background:var(--bg,#f6fbfb);color:inherit;margin:4px 0 10px';
      ov.innerHTML = '<form style="width:100%;max-width:380px;padding:22px;border-radius:16px;background:var(--card,#fff);color:var(--tx,#17323a);box-shadow:0 20px 50px rgba(0,0,0,.35)">'
        + '<h3 style="margin:0 0 6px;font-size:20px">Masuk petugas</h3>'
        + '<p id="lgInfo" style="margin:0 0 12px;font-size:13px;opacity:.8"></p>'
        + '<label for="lgU" style="font-size:13px">Nama pengguna</label><input id="lgU" autocomplete="username" autocapitalize="none" style="' + inp + '">'
        + '<label for="lgP" style="font-size:13px">Password</label><input id="lgP" type="password" autocomplete="current-password" style="' + inp + '">'
        + '<label style="display:flex;gap:8px;align-items:center;justify-content:flex-start;font-size:14px;margin:2px 0 6px;cursor:pointer"><input type="checkbox" id="lgS" style="width:18px;height:18px;flex:none;margin:0;padding:0"><span>Tampilkan password</span></label>'
        + '<p id="lgErr" role="alert" style="margin:0;min-height:18px;font-size:13px;color:#d6453a"></p>'
        + '<div style="display:flex;gap:10px;margin-top:10px"><button type="button" id="lgNo" style="flex:1;padding:12px;border:0;border-radius:10px;background:#dbe9ec;color:#17323a;font-size:15px">Batal</button>'
        + '<button type="submit" id="lgOk" style="flex:1;padding:12px;border:0;border-radius:10px;background:#ffc233;color:#2b2100;font-weight:700;font-size:15px">Masuk</button></div></form>';
      document.body.appendChild(ov);
      const U = ov.querySelector('#lgU'), P = ov.querySelector('#lgP'), E = ov.querySelector('#lgErr'), B = ov.querySelector('#lgOk');
      ov.querySelector('#lgInfo').textContent = 'Masuk dengan akun petugas Anda.';
      raw('akunStatus', [], '').then(function (j) {
        if (j && j.result && j.result.adaPetugas === false)
          ov.querySelector('#lgInfo').textContent = 'Belum ada akun petugas. Masuk awal dengan nama pengguna "admin" dan password = kode API_PIN, lalu buat akun di menu Akun & password.';
      }).catch(function () {});
      function tutup() { ov.remove(); pending = null; }
      ov.querySelector('#lgS').onchange = function (e) { P.type = e.target.checked ? 'text' : 'password'; };
      ov.querySelector('#lgNo').onclick = function () { tutup(); reject(new Error('Masuk petugas dibatalkan.')); };
      ov.addEventListener('keydown', function (e) { if (e.key === 'Escape') ov.querySelector('#lgNo').onclick(); });
      ov.querySelector('form').onsubmit = async function (e) {
        e.preventDefault(); E.textContent = '';
        if (!U.value.trim() || !P.value) { E.textContent = 'Isi nama pengguna dan password.'; return; }
        B.disabled = true; B.textContent = 'Memeriksa...';
        try {
          const j = await raw('loginPetugas', [U.value.trim(), P.value], '');
          const r = j && j.result;
          if (j && j.ok !== false && r && r.ok) {
            lsSet(KT, r.token); lsSet(KU, r.username || U.value.trim());
            window.dispatchEvent(new CustomEvent('perpus-login', { detail: { username: r.username || U.value.trim(), awal: !!r.awal } }));
            tutup(); resolve(true); return;
          }
          E.textContent = (r && r.msg) || (j && j.msg) || 'Gagal masuk.';
        } catch (err) { E.textContent = err.message || 'Tidak bisa terhubung ke server.'; }
        B.disabled = false; B.textContent = 'Masuk'; P.select();
      };
      setTimeout(function () { U.focus(); }, 50);
    });
    return pending;
  }

  async function call(fn, args, tries) {
    if (fn === 'getAppUrl') return location.origin + location.pathname;
    const j = await raw(fn, args, lsGet(KT));
    if (j && j.auth) {
      if (window.PERPUS_SISWA_ONLY) throw new Error('Fitur ini khusus petugas.');
      if ((tries || 0) >= 2) throw new Error('Gagal masuk sebagai petugas.');
      lsDel(KT);
      await loginDialog();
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
