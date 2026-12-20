/* Jembatan: membuat google.script.run bekerja di GitHub Pages dengan memanggil Web App Apps Script lewat fetch. */
(function () {
  const API = String(window.PERPUS_API || '').trim();
  function ask(msg) { try { return prompt(msg) || ''; } catch (e) { return ''; } }
  async function call(fn, args, tries) {
    if (fn === 'getAppUrl') return location.origin + location.pathname;
    if (!/^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(API)) throw new Error('Alamat API belum diisi. Buka docs/config.js dan isi PERPUS_API dengan URL Web App (berakhiran /exec).');
    let pin = ''; try { pin = localStorage.getItem('perpus_pin') || ''; } catch (e) {}
    const r = await fetch(API, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ fn: fn, args: args, pin: pin }) });
    const j = await r.json();
    if (j && j.auth) {
      if ((tries || 0) >= 2) throw new Error('Kode akses petugas salah.');
      try { localStorage.removeItem('perpus_pin'); } catch (e) {}
      const k = ask(pin ? 'Kode salah. Masukkan kode akses petugas:' : 'Masukkan kode akses petugas:');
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
