#!/usr/bin/env python3
"""Bundle Grabby Go file transfer into existing PWA/standalone HTML; never publishes."""
from __future__ import annotations
import argparse
import base64
import hashlib
import json
import re
import shutil
from pathlib import Path

def build(pwa: Path, standalone: Path, assets: Path, out: Path):
    codec=(assets/"codec.js").read_text(encoding="utf-8")
    app=(assets/"file-app.js").read_text(encoding="utf-8")
    markup=(assets/"file-ui.html").read_text(encoding="utf-8")
    css=(assets/"file-ui.css").read_text(encoding="utf-8")
    if re.search(r"</?script\b|<!--",codec+app,re.I) or re.search(r"</?style\b|@import|url\(",css,re.I):
        raise ValueError("Unexpected boundary in inline assets.")
    if re.search(r"<script\b|<style\b|javascript:",markup,re.I):
        raise ValueError("Unexpected executable markup.")
    def fmt(s):
        def digest(text):
            return "'sha256-"+base64.b64encode(hashlib.sha256(text.encode("utf-8")).digest()).decode("ascii")+"'"
        scripts=" ".join(digest(v) for v in re.findall(r"<script>(.*?)</script>",s,re.S))
        style=digest(re.search(r"<style>(.*?)</style>",s,re.S)[1])
        s,n=re.subn(r"(script-src )[^;]+(; style-src )[^;]+(?=;)",lambda m:m[1]+scripts+m[2]+style,s,count=1)
        if n!=1:
            raise ValueError("Expected exactly one CSP in the baseline.")
        return s
    def page(text,pwa_mode):
        text=text.replace("<title>Grabby Go · Route evidence</title>","<title>Grabby Go · File transfer</title>",1)
        text=text.replace('<span data-t="fiction">FICTIONAL DEMO</span>','<span class="standalone-en">OPTICAL FILE TRANSFER</span><span class="standalone-pt">TRANSFERÊNCIA ÓPTICA</span>',1)
        box=""
        if pwa_mode:
            start=text.index('<p id="offline-status"')
            point=text.index('</section>\n<ol class="points"',start)
            box='<section id="offline-shell" class="card" aria-label="Offline setup / Configuração offline">\n'+text[start:point]+'</section>\n'
            text=text[:start]+text[point:]
        nav_end='<div id="file-view">'
        nojs='<noscript><p>Open in a browser that runs JavaScript. / Abra em um navegador que execute JavaScript.</p></noscript>\n'
        prepared=markup.replace(nav_end,box+nojs+nav_end,1)
        marker='<section class="hero" aria-labelledby="page-title">'
        footer='<details id="standalone-info" class="standalone-info">'
        if any(text.count(x)!=1 for x in [marker,footer,"</style>","</body>"]):
            raise ValueError("Unexpected HTML baseline.")
        text=text.replace(marker,prepared+'<div id="civic-view" hidden>\n'+marker,1)
        text=text.replace(footer,"</div>\n"+footer,1)
        text=text.replace("</style>","\n"+css+"\n</style>",1)
        text=text.replace("</body>","<script>\n"+codec+"\n</script>\n<script>\n"+app+"\n</script>\n</body>",1)
        ids=re.findall(r'\bid="([^"]+)"',text)
        if len(ids)!=len(set(ids)):
            raise ValueError("Duplicate IDs.")
        return fmt(text)
    dst=out/"docs"
    if pwa.resolve()==dst.resolve():
        raise ValueError("Use a separate output; do not overwrite the input PWA.")
    shutil.copytree(pwa,dst,dirs_exist_ok=True)
    p=dst/"index.html"
    s=page(p.read_text(encoding="utf-8"),True)
    swp=dst/"sw.js"
    sw=swp.read_text(encoding="utf-8")
    before=re.search(r'const REVISION="([0-9a-f]+)";',sw)[1]
    mfile=dst/"manifest.webmanifest"
    m=json.loads(mfile.read_text(encoding="utf-8"))
    m["description"]="Offline optical file transfer through animated QR codes; optional civic evidence demo."
    manifest=json.dumps(m,indent=2,ensure_ascii=False)+"\n"
    rev=hashlib.sha256((s+sw+manifest).encode("utf-8")).hexdigest()[:16]
    if s.count('const expected="'+before+'";')!=1:
        raise ValueError("PWA and service worker revisions disagree.")
    s=fmt(s.replace('const expected="'+before+'";','const expected="'+rev+'";',1))
    sw=sw.replace('const REVISION="'+before+'";','const REVISION="'+rev+'";',1)
    p.write_text(s,encoding="utf-8");swp.write_text(sw,encoding="utf-8");mfile.write_text(manifest,encoding="utf-8")
    asset=out/"standalone/Grabby-Go.html"
    asset.parent.mkdir(exist_ok=True,parents=True)
    result=page(standalone.read_text(encoding="utf-8"),False)
    if "offline-persist" in result or "serviceWorker.register" in result:
        raise ValueError("Unexpected PWA control in the standalone baseline.")
    asset.write_text(result,encoding="utf-8")
    print("PWA revision:",rev,"\nPWA:",p.resolve(),"\nStandalone:",asset.resolve(),"\nBytes:",asset.stat().st_size,"\nSHA256:",hashlib.sha256(asset.read_bytes()).hexdigest())

if __name__=="__main__":
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument("base_pwa",type=Path)
    p.add_argument("base_standalone",type=Path)
    p.add_argument("--assets",type=Path,default=Path(__file__).resolve().parent)
    p.add_argument("--output",type=Path,default=Path("grabby-file-transfer-build"))
    a=p.parse_args()
    build(a.base_pwa,a.base_standalone,a.assets,a.output)
