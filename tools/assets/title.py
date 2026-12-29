from pathlib import Path
import re,base64
from playwright.sync_api import sync_playwright
paths=re.findall(r' d="([^"]+)"',Path("web/assets/textures/title/babylon5.svg").read_text(encoding="utf-8-sig"))
assert len(paths)==4
with sync_playwright() as pw:
 b=pw.chromium.launch(channel='msedge', headless=True,args=['--enable-unsafe-swiftshader'])
 p=b.new_page()
 p.add_script_tag(content=Path('tools/assets/opening-art.js').read_text(encoding='utf-8-sig'))
 p.evaluate('paths=>{window.art=openingArt(paths)}',paths)
 for name in ('gold','letters','sky'):
  data=base64.b64decode(p.evaluate('name=>art[name]()',name))
  Path('web/assets/textures/title/title-'+name+'.webp').write_bytes(data)
  print(name,len(data))
 b.close()
