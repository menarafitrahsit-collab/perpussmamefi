"""Membuat docs/index.html (untuk GitHub Pages) dari src/Index.html.
Jalankan setiap selesai mengubah src/Index.html:  python3 tools/build_pages.py"""
import os
root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
html = open(os.path.join(root, 'src', 'Index.html'), encoding='utf-8').read()
shim = open(os.path.join(root, 'tools', 'shim.js'), encoding='utf-8').read()
old = "const APP_MODE = '<?= mode ?>';"
assert old in html, 'penanda APP_MODE tidak ditemukan'
html = html.replace(old, "const APP_MODE = new URLSearchParams(location.search).get('mode') === 'siswa' ? 'siswa' : '';")
html = html.replace('<head>', '<head>\n<script src="config.js"></script>\n<script>' + shim + '</script>', 1)
open(os.path.join(root, 'docs', 'index.html'), 'w', encoding='utf-8').write(html)
print('docs/index.html dibuat')
