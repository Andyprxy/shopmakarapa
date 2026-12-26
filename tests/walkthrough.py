"""Run from the project root. Uses its own transient Node test server and Chromium profiles."""
import sys, tempfile, os, shutil, subprocess, urllib.request, time
import http.server, threading, functools
from pathlib import Path
from playwright.sync_api import sync_playwright, expect
project=Path(__file__).resolve().parents[1]
def test(browser,base,width):
    context=browser.new_context(viewport={'width':width,'height':850})
    errors=[]
    def page():
        tab=context.new_page()
        tab.set_default_timeout(18000)
        tab.on('pageerror',lambda e:errors.append(str(e)))
        return tab
    def visit(p,route):
        p.goto(base+route+('index.html' if base.startswith('file:') else ''))
    def width_ok(p):
        assert p.evaluate("document.documentElement.scrollWidth <= window.innerWidth+1"),p.url
    def login(p,code):
        p.select_option('#test',code)
        p.click('button[type=submit]')
    p=page()
    visit(p,'');p.fill('#code','WRONG');p.click('button[type=submit]')
    expect(p.locator('[role=alert]')).not_to_be_empty()
    login(p,'VIP-A7K4')
    p.wait_for_selector('.product')
    width_ok(p)
    expect(p.locator('.product')).to_have_count(56)
    if width==390:assert p.locator('.grid').evaluate("e=>getComputedStyle(e).gridTemplateColumns.split(' ').length")==3
    expect(p.locator('.credit progress')).to_have_attribute('value','21500')
    expect(p.locator('.credit strong')).to_contain_text('R21,500')
    for i,n in enumerate([56,9,5,5,9,7,3,13,5]):
        p.locator('[data-filter]').nth(i).click()
        expect(p.locator('.product')).to_have_count(n)
    p.click('[data-filter="All drinks"]')
    p.fill('#search','Moet')
    expect(p.locator('.product')).to_have_count(3)
    p.click('#clear')
    expect(p.locator('[data-add="paradis"]')).to_be_disabled()
    p.click('[data-add="brut"]')
    p.select_option('#serving','Shot')
    expect(p.locator('.product')).to_have_count(8)
    p.click('[data-add="djr-shot"]')
    if width<=1020:
        p.click('[data-basket]');p.wait_for_selector('.basketline')
    p.click('[data-next]')
    p.wait_for_selector('#adult')
    expect(p.locator('.summary')).to_contain_text('R19,320')
    p.click('[data-next]')
    expect(p.locator('[role=alert]')).to_contain_text('age')
    p.check('#adult');p.click('[data-next]')
    p.wait_for_selector('.pass')
    ref=p.locator('.ticket h2').inner_text()
    expect(p.locator('.credit progress')).to_have_attribute('value','19320')
    pin=p.locator('.pass strong').inner_text()
    p.click('#email')
    expect(p.locator('#mail')).to_contain_text(pin)
    p.click('.dismiss')
    p.reload()
    expect(p.locator('.pass strong')).to_have_text(pin)
    width_ok(p)
    # The file fallback has a distinct browser origin in some browsers.
    if base.startswith('file:'):
        assert not errors,errors
        context.close()
        return
    a=page();visit(a,'admin/');login(a,'DESK-2026')
    a.wait_for_selector('.metrics');width_ok(a)
    expect(a.locator('#chart polyline')).to_have_count(1)
    expect(a.locator('.ring')).to_have_count(3)
    expect(a.locator('.alerts')).to_contain_text('VIP 001')
    a.click('[data-order="'+ref+'"]')
    a.click('#advance')
    a.wait_for_selector('[name=packed]')
    a.click('#advance');expect(a.locator('dialog [role=alert]')).to_contain_text('Check every')
    for item in a.locator('[name=packed]').all():item.check()
    a.click('#advance');a.wait_for_selector('dialog',state='detached')
    a.click('[data-order="'+ref+'"]')
    a.fill('#pin','000000');a.click('#advance')
    expect(a.locator('dialog [role=alert]')).to_contain_text('match')
    a.fill('#pin',pin);a.check('#adult');a.click('#advance')
    a.wait_for_selector('dialog',state='detached')
    p.reload()
    expect(p.locator('.status')).to_have_text('Collected')
    expect(p.locator('.pass')).to_have_count(0)
    visit(a,'admin/products/');a.fill('#search','reposado')
    expect(a.locator('progress')).to_have_count(4)
    width_ok(a)
    with a.expect_download() as download:a.click('#export')
    assert 'Don Julio Reposado' in download.value.path().read_text()
    visit(a,'admin/tables/')
    expect(a.locator('[data-table]')).to_have_count(10)
    width_ok(a)
    a.click('[data-table="001"]');a.click('#place')
    a.click('[data-add="coke"]')
    if width<=1020:a.click('[data-basket]')
    a.click('[data-next]');a.wait_for_selector('.collect')
    a.click('[data-next]');a.wait_for_selector('#cancel')
    a.click('#cancel');a.fill('#reason','Test return');a.click('#restore')
    a.wait_for_selector('dialog',state='detached')
    visit(p,'account/')
    expect(p.locator('.summary')).to_contain_text('R19,320')
    p.click('[data-exit]');p.wait_for_selector('#test')
    login(p,'VIP-B7Y9');p.wait_for_selector('.product')
    expect(p.locator('[data-add="coke"]')).to_be_disabled()
    expect(p.locator('.warning')).to_contain_text('no drinks credit')
    assert not errors,errors
    context.close()
with tempfile.TemporaryDirectory() as tmp,sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=shutil.which('chromium') or None)
    for width in [390,1440]:
        port=str(4500+width)
        work=Path(tmp)/port
        work.mkdir()
        process=subprocess.Popen(['node',str(project/'server/server.js'),'--test-mode'],cwd=work,env={**os.environ,'HOST':'127.0.0.1','PORT':port})
        base='http://127.0.0.1:'+port+'/'
        try:
            for _ in range(60):
                try:
                    urllib.request.urlopen(base+'health',timeout=1);break
                except OSError:time.sleep(0.1)
            test(b,base,width)
            print(width,'px guest and management passed',flush=True)
        finally:
            process.terminate();process.wait()
    if '--file' in sys.argv:
        test(b,project.as_uri()+'/',390)
        print('File preview passed')
    else:
        # Exercise the optional static demo using the Pages asset layout.
        static=Path(tmp)/'public'
        static.mkdir()
        for directory in ('account','admin','assets','basket','history','menu','product','receipt','review','verify','vip'):
            shutil.copytree(project/directory,static/directory)
        shutil.copy(project/'index.html',static)
        class Static(http.server.SimpleHTTPRequestHandler):
            def log_message(self,*args):pass
        with http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Static,directory=static)) as srv:
            threading.Thread(target=srv.serve_forever,daemon=True).start()
            test(b,'http://127.0.0.1:'+str(srv.server_port)+'/',390)
            print('Static preview passed')
            srv.shutdown()
    b.close()
