"""Recette headless facultative (Python Playwright + Chromium), sans appareil.

Lancer après make build : python3 tools/recipes/workspace_ui.py --browser /.../chrome
--captures DOSSIER optionnel : deux captures synthétiques desktop/mobile.
"""
import argparse
import hashlib
import json
from pathlib import Path
import shutil
import socket
import subprocess
import sys
import tempfile
import time
from urllib.request import urlopen

from playwright.sync_api import sync_playwright, expect

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT))
sys.path.insert(0, str(ROOT / 'tools'))
from test_op1lab import synthetic_op1
from tools import op1lab, op1resources


def button(page, name):
    return page.get_by_role("button", name=name, exact=True)


def stage(page, prefix):
    return page.get_by_role("navigation", name="Parcours firmware").get_by_role("button", name=prefix, exact=False)


def check_no_overflow(page):
    width = page.evaluate("({scroll: document.documentElement.scrollWidth, viewport: window.innerWidth})")
    assert width['scroll'] <= width['viewport'] + 1, (width, page.evaluate(
        """Array.from(document.querySelectorAll('body *')).filter(e => getComputedStyle(e).display!=='none' && e.getBoundingClientRect().right > innerWidth + 2 && e.getBoundingClientRect().width > 0).slice(0,15).map(e => [e.tagName,e.className,e.getBoundingClientRect().right])"""
    ))


def web_recipe(browser, url, work, source_hash, captures):
    context = browser.new_context(viewport={'width': 1440, 'height': 900}, accept_downloads=True)
    context.route("**/*", lambda route: route.continue_() if route.request.url.startswith(url) else route.abort())
    page = context.new_page()
    page.set_default_timeout(5000)
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.goto(url)
    expect(stage(page, "01 · Source")).to_have_attribute("aria-current", "step")
    expect(page.get_by_text("Choisir un fichier firmware")).to_be_visible()
    expect(page.get_by_text("Aucune source sélectionnée")).to_be_visible()
    page.get_by_label("Choisir un firmware local").set_input_files(work / 'source.op1')
    expect(page.get_by_text("Copie identifiée en mémoire.")).to_be_visible()
    expect(page.get_by_text("CRC32 enveloppe : conforme")).to_be_visible()
    expect(page.get_by_text("SHA-256 : " + source_hash, exact=True)).to_be_visible()
    if captures:
        page.screenshot(path=captures/'01-source-desktop.png', full_page=True)
    stage(page, "03 · Contrôle").click()
    page.get_by_label("Importer le rapport inspect JSON").set_input_files(work/'same.json')
    expect(page.get_by_text("SHA-256 et taille correspondent", exact=False)).to_be_visible()
    page.get_by_label("Importer le rapport inspect JSON").set_input_files(work/'other.json')
    expect(page.get_by_text("Attention : le rapport ne correspond pas", exact=False)).to_be_visible()
    page.get_by_label("Importer le rapport inspect JSON").set_input_files(work/'same.json')
    expect(page.get_by_text("SHA-256 et taille correspondent", exact=False)).to_be_visible()
    stage(page,"02 · Modifications").click()
    page.get_by_label("Profil du firmware").select_option("hk-stable")
    expect(page.get_by_label("Canal des modifications")).to_have_value("stable")
    button(page,"Synthés").click()
    expect(page.locator("p:visible").filter(has_text="résultat(s) sur")).to_be_visible()
    checks=page.locator('input[type=checkbox]:visible')
    assert checks.count() > 0
    checks.first.check()
    expect(page.get_by_text("1 sélectionné(s)",exact=False)).to_be_visible()
    if button(page,"Page suivante").is_enabled():
        button(page,"Page suivante").click()
        expect(page.get_by_text("Page 2 /",exact=False)).to_be_visible()
        button(page,"Page précédente").click()
        expect(checks.first).to_be_checked()
    if captures:
        page.screenshot(path=captures/'02-modifications-desktop.png',full_page=True)
    button(page,"Voir le plan choisi").click()
    expect(page.get_by_text("Source : source.op1",exact=False)).to_be_visible()
    with page.expect_download() as download:
        button(page,"Exporter le plan JSON").click()
    plan=json.loads(Path(download.value.path()).read_text())
    assert plan['source']['sha256']==source_hash and plan['profile']=='hk-stable' and len(plan['entries'])==1
    assert plan['qualification']=='documentary-analysis-only'
    stage(page,"02 · Modifications").click()
    expect(checks.first).to_be_checked()
    button(page,"Graphismes / écran").click()
    canvas=page.locator('canvas:visible')
    expect(canvas).to_have_count(1)
    canvas.click(position={'x':40,'y':40})
    read_ink="""el => Array.from(el.getContext('2d').getImageData(0,0,320,160).data).filter((value,i)=>i%4===0&&value===255).length"""
    ink=canvas.evaluate(read_ink)
    assert ink>0, ink
    button(page,"Plugins / catalogue").click()
    button(page,"Graphismes / écran").click()
    assert canvas.evaluate(read_ink)==ink, "dessin perdu après navigation"
    button(page,"Ressources / presets").click()
    page.get_by_label("Importer rapport ressource").set_input_files(work/'svg.json')
    expect(page.get_by_text("Rapport déclaré : pass · svg",exact=True)).to_be_visible()
    stage(page,"Avancé").click()
    button(page,"Éditeur hex local").click()
    button(page,"Charger une fixture synthétique").click()
    page.get_by_label("Nouvel octet HEX").fill("AA")
    button(page,"Appliquer à la copie").click()
    expect(page.get_by_text("1 octet(s) modifié(s)",exact=True)).to_be_visible()
    with page.expect_download() as download:
        button(page,"Exporter copie .bin").click()
    out=Path(download.value.path()).read_bytes()
    assert len(out)==270 and out[0]==0xAA and out[1:]==bytes(i&255 for i in range(1,270))
    stage(page,"03 · Contrôle").click()
    expect(page.get_by_text("SHA-256 et taille correspondent",exact=False)).to_be_visible()
    stage(page,"02 · Modifications").click()
    button(page,"Ressources / presets").click()
    expect(page.get_by_text("Rapport déclaré : pass · svg",exact=True)).to_be_visible()
    stage(page,"Avancé").click()
    button(page,"Éditeur hex local").click()
    expect(page.get_by_text("1 octet(s) modifié(s)",exact=True)).to_be_visible()
    # Legacy demo routes are explicitly secondary, without executing simulated operations.
    page.get_by_text("Anciennes démonstrations (données simulées, non firmware)").click()
    button(page,"Modifications (démo)").click()
    expect(page.get_by_role('navigation',name="Démonstrations historiques")).to_be_visible()
    stage(page,"Avancé").click()
    button(page,"Éditeur hex local").click()
    expect(page.get_by_text("1 octet(s) modifié(s)",exact=True)).to_be_visible()
    # App switch preserves real state; no interaction with simulator.
    page.get_by_role("button",name="Simulateur (démo)",exact=True).click()
    page.get_by_role("button",name="Atelier firmware",exact=True).click()
    expect(page.get_by_text("1 octet(s) modifié(s)",exact=True)).to_be_visible()
    assert not errors, errors
    # Narrow mobile viewport, real source and catalogue without global clipping.
    page.set_viewport_size({"width":390,"height":844})
    stage(page,"01 · Source").click()
    check_no_overflow(page)
    if captures:
        page.screenshot(path=captures/'03-source-mobile.png',full_page=True)
    stage(page,"02 · Modifications").click()
    check_no_overflow(page)
    if captures:
        page.screenshot(path=captures/'04-modifications-mobile.png',full_page=True)
    print('PASS WEB',flush=True)
    context.close()


def desktop_recipe(browser,url,work,source_hash):
    context=browser.new_context(viewport={'width':1440,'height':900})
    report=json.loads((work/'same.json').read_text())
    fixture={'report':report,'bytes':report['size'],'sha':source_hash}
    context.add_init_script(script="""
      (() => {
        const fixture = """ + json.dumps(fixture) + """;
        const calls = window.__mockCalls = [];
        const now = '2026-12-30T00:00:00.000Z';
        let studies = ['etude-initiale'];
        let size = 8;
        let imports = 0;
        let built = false;
        const imported = {name:'import.op1',path:'firmware/import.op1',bytes:fixture.bytes,sha256:fixture.sha,modified:now,code:0,valid:true,format:'op1-container',member_count:fixture.report.member_count,crc32_valid:true};
        const first = {...imported,name:'source.op1',path:'firmware/source.op1'};
        const invalid = {...imported,name:'invalid.op1',path:'firmware/invalid.op1',valid:false,error:'Structure TAR invalide'};
        const root = 'synthetic-volume';
        const volume = {id:root,root,label:'Fixture IPC',layout:'firmware',canSendPlugins:true,writable:true,plugins:[],firmware:[],signature:{isOp1:true,layout:'firmware',contentDir:'synthetic',userDirs:[],reasons:[]}};
        const state = {...volume,space:null,totals:{files:0,folders:0,bytes:0},folders:[],newest:[],scannedAt:now,userDirs:[],reasons:[],pluginDir:'synthetic/plugins'};
        const mark = (name,result)=>async (...args)=>{calls.push([name,...args]);return result};
        window.op1Desktop = {
          version:1,
          info:mark('info',{platform:'test',versions:{electron:'mock',node:'mock',chrome:'mock'},workspace:'synthetic-workspace',python:'mock',op1lab:'mock',packaged:false}),
          listWorkspace:async()=>({root:'synthetic-workspace',firmware:[{name:'source.op1',bytes:fixture.bytes,modified:now}],plugins:[{name:'a.knl',bytes:128,modified:now,kind:'kennel'},{name:'b.knl',bytes:256,modified:now,kind:'kennel'}],study:[...studies],built:built?[{name:'essai.op1',path:'study/essai.op1',bytes:fixture.bytes,modified:now}]:[]}),
          firmwareCorpus:async()=>({items:imports>=2?[first,imported,invalid]:[first,invalid],total:imports>=2?3:2}),
          importFirmware:async()=>{calls.push(['import']); imports++; if(imports===1) return null; if(imports===3) throw Error('CRC32 invalide'); return {...imported,already:false};},
          repackArchive:async (...args)=>{calls.push(['repack',...args]);built=true;return {code:0,stdout:JSON.stringify({sha256:fixture.sha,size:fixture.bytes,crc32:fixture.report.stored_crc32}),stderr:''}},
          hundekraftBuilds:mark('builds',{total:0,builds:[]}),
          inspectArchive:mark('inspect',{code:0,stdout:JSON.stringify(fixture.report),stderr:''}),
          unpackArchive:async (...args)=>{calls.push(['unpack',...args]);studies.push(args[1]);return {code:0,stdout:'fixture only',stderr:''}},
          studyTree:async study=>{calls.push(['tree',study]);return {study,entries:[{path:'content/audio/test.aif',bytes:size,extension:'.aif'},{path:'content/display/test.svg',bytes:64,extension:'.svg'}],truncated:false,limit:10}},
          replaceStudyFile:async (...args)=>{calls.push(['replace',...args]);size=16;return {replaced:args[1],bytes:16}},
          scanDevices:mark('scan',{platform:'test',scanned:1,volumes:[volume],pluginLimit:100,pluginCountLimit:10}),
          deviceState:mark('state',state),
          planSend:async (...args)=>{calls.push(['plan',...args]);await new Promise(r=>setTimeout(r,200));return {root,pluginDir:state.pluginDir,summary:'fixture',plan:{add:[{name:'a.knl'}],replace:[],skip:[],refused:[]}}},
          sendPlugins:async (...args)=>{calls.push(['FORBIDDEN_SEND',...args]);throw Error('real send forbidden in recipe')},
          pushFirmware:async (...args)=>{calls.push(['FORBIDDEN_PUSH',...args]);throw Error('real push forbidden in recipe')}
        };
      })()
    """)
    context.route("**/*",lambda route:route.continue_() if route.request.url.startswith(url) else route.abort())
    page=context.new_page()
    page.set_default_timeout(5000)
    errors=[]
    page.on("pageerror",lambda e: errors.append(str(e)))
    page.goto(url)
    expect(stage(page,"01 · Source")).to_have_attribute('aria-current','step')
    select=page.get_by_label("Firmware source du bureau")
    expect(select.locator('option')).to_have_count(3)
    select.select_option('firmware/invalid.op1')
    expect(button(page,'Extraire une copie d’étude')).to_be_disabled()
    expect(page.get_by_text('Archive non qualifiée : extraction désactivée',exact=False)).to_be_visible()
    select.select_option('')
    assert not any(c[0]=='scan' for c in page.evaluate('window.__mockCalls')), 'scan appareil lancé sur Source'
    button(page,"Importer un .op1…").click()
    expect(page.get_by_text("Import annulé.",exact=True)).to_be_visible()
    button(page,"Importer un .op1…").click()
    expect(select).to_have_value('firmware/import.op1')
    button(page,"Importer un .op1…").click()
    expect(page.get_by_role('alert').filter(has_text="CRC32 invalide")).to_be_visible()
    expect(select).to_have_value('firmware/import.op1')
    select.select_option('firmware/source.op1')
    expect(page.get_by_text("SHA-256 : " + source_hash, exact=True)).to_be_visible()
    button(page,"Inspecter la copie").click()
    expect(page.get_by_text("Structure déclarée conforme",exact=False).first).to_be_visible()
    page.get_by_label("Nom de l’étude").fill("essai")
    button(page,"Extraire une copie d’étude").click()
    expect(stage(page,"02 · Modifications")).to_have_attribute('aria-current','step')
    expect(page.get_by_label("Étude locale")).to_have_value('essai-source')
    assert ['unpack','firmware/source.op1','essai-source',source_hash] in page.evaluate('window.__mockCalls')
    page.get_by_label("Type de ressource de l’étude").select_option('audio')
    expect(page.get_by_text("content/audio/test.aif",exact=True)).to_be_visible()
    expect(page.get_by_text("content/display/test.svg",exact=True)).not_to_be_visible()
    button(page,"remplacer").click()
    expect(page.get_by_text("16 o",exact=False).first).to_be_visible()
    stage(page,"03 · Contrôle").click()
    expect(page.get_by_label("Étude à reconstruire")).to_have_value('essai-source')
    page.get_by_label("Nom de l’archive reconstruite").fill("sans-extension")
    expect(button(page,"reconstruire")).to_be_disabled()
    page.get_by_label("Nom de l’archive reconstruite").fill("essai.op1")
    button(page,"reconstruire").click()
    expect(page.get_by_text("Archive relue : essai.op1",exact=False)).to_be_visible()
    stage(page,"Avancé").click()
    button(page,"Plugins locaux / envoi").click()
    expect(button(page,"préparer l’envoi")).to_be_disabled()
    checks=page.locator('input[type=checkbox]:visible')
    checks.first.check()
    expect(button(page,"préparer l’envoi")).to_be_enabled()
    button(page,"préparer l’envoi").click()
    expect(button(page,"envoyer")).to_be_disabled()
    expect(button(page,"envoyer")).to_be_enabled()
    page.get_by_text("autoriser le remplacement",exact=True).click()
    expect(button(page,"envoyer")).to_be_disabled()
    button(page,"préparer l’envoi").click()
    expect(button(page,"envoyer")).to_be_enabled()
    checks.nth(1).check()
    expect(button(page,"envoyer")).to_be_disabled()
    assert not any(c[0].startswith('FORBIDDEN') for c in page.evaluate('window.__mockCalls'))
    assert not errors,errors
    print('PASS IPC simulé',flush=True)
    context.close()


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--browser',required=True)
    parser.add_argument('--captures',type=Path)
    args=parser.parse_args()
    if args.captures: args.captures.mkdir(parents=True,exist_ok=True)
    with tempfile.TemporaryDirectory(prefix='op1-ui-recipe-') as name:
        work=Path(name)
        raw=synthetic_op1({'content/display/test.svg':b'<svg/>','content/audio/fixture.raw':b'\0'*16})
        other=synthetic_op1({'different.txt':b'example'})
        source_hash=hashlib.sha256(raw).hexdigest()
        (work/'source.op1').write_bytes(raw)
        (work/'same.json').write_text(json.dumps(op1lab.parse_op1(raw)))
        (work/'other.json').write_text(json.dumps(op1lab.parse_op1(other)))
        svg=work/'fixture.svg';svg.write_text('<svg xmlns="http://www.w3.org/2000/svg" width="320" height="160"/>')
        (work/'svg.json').write_text(json.dumps(op1resources.inspect(svg)))
        with socket.socket() as sock:
            sock.bind(('127.0.0.1',0))
            port=sock.getsockname()[1]
        url=f'http://127.0.0.1:{port}/'
        # Sous Windows, node_modules/.bin/vite est un script shell (WinError 193) : on passe par node.
        vite=[shutil.which('node') or 'node',str(ROOT/'node_modules'/'vite'/'bin'/'vite.js')]
        server=subprocess.Popen([*vite,'preview','--host','127.0.0.1','--port',str(port),'--strictPort'],cwd=ROOT,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
        try:
            for _ in range(50):
                try:
                    with urlopen(url,timeout=0.3): break
                except OSError: time.sleep(0.1)
            else: raise RuntimeError('Preview inaccessible')
            with sync_playwright() as p:
                for recipe in (web_recipe,desktop_recipe):
                    # Windows : --single-process/--no-zygote font tomber le navigateur au premier
                    # chargement (TargetClosedError) ; on ne les garde que sous Linux.
                    flags=['--no-sandbox','--disable-dev-shm-usage','--disable-gpu']
                    if sys.platform.startswith('linux'): flags += ['--single-process','--no-zygote']
                    browser=p.chromium.launch(executable_path=args.browser,args=flags)
                    try:
                        recipe(browser,url,work,source_hash,*([args.captures] if recipe==web_recipe else []))
                    finally: browser.close()
            assert hashlib.sha256((work/'source.op1').read_bytes()).hexdigest()==source_hash
            print('PASS : parcours web + IPC simulé, source intacte, aucun transfert appareil et aucun appel réseau externe abouti.')
        finally:
            server.terminate()
            server.wait()


if __name__=='__main__': main()
