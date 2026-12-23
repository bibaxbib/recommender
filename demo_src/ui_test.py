import os,json,sys,subprocess as sp,pathlib,tempfile,time,urllib.request,base64,websocket
from pathlib import Path
base=Path(__file__).resolve().parents[1]/'MerRec_Win11'
assert base.joinpath("MerRec.exe").is_file()
out=Path(os.environ['TEMP'])/'MerRecVisualCheck'
out.mkdir(exist_ok=True)
app=sp.Popen([base/"MerRec.exe","--serve"],cwd=base,stdout=sp.PIPE,stderr=sp.STDOUT,creationflags=sp.CREATE_NO_WINDOW)
chrome=None
try:
 url=app.stdout.readline().decode().strip()
 print('App',url,"screens",out,flush=True)
 browser=r'C:\Program Files\Google\Chrome\Application\chrome.exe'
 with tempfile.TemporaryDirectory(prefix='merrec-test-',ignore_cleanup_errors=True) as profileDir:
    chrome=sp.Popen([browser,'--headless=new','--disable-gpu','--no-first-run','--no-default-browser-check','--disable-background-networking','--disable-sync','--remote-debugging-port=0','--user-data-dir='+profileDir,'about:blank'],stdout=sp.DEVNULL,stderr=sp.DEVNULL,creationflags=sp.CREATE_NO_WINDOW)
    active=Path(profileDir)/'DevToolsActivePort'
    for j in range(90):
        if active.exists():break
        if chrome.poll() is not None: raise Exception('Chrome exited '+str(chrome.poll()))
        time.sleep(.1)
    port=active.read_text().splitlines()[0]
    opener=urllib.request.build_opener(urllib.request.ProxyHandler({}))
    time.sleep(.45)
    tab=next(x for x in json.load(opener.open('http://127.0.0.1:'+port+'/json')) if x['type']=='page')
    ws=websocket.create_connection(tab['webSocketDebuggerUrl'],suppress_origin=True,timeout=7)
    seq=0
    def req(method,**params):
        global seq
        seq+=1
        ws.send(json.dumps(dict(id=seq,method=method,params=params)))
        while True:
            r=json.loads(ws.recv())
            if r.get('method') in ('Runtime.exceptionThrown','Runtime.consoleAPICalled'):print('page log',str(r)[:400])
            if r.get('id')==seq:
                if 'error' in r:raise ValueError(r)
                return r['result']
    def ev(s):
        res=req("Runtime.evaluate",expression=s,awaitPromise=True,returnByValue=True)
        if 'exceptionDetails' in res:raise ValueError(res)
        return res['result'].get('value')
    def until(s):
        for _ in range(60):
            if ev(s):return
            time.sleep(.08)
        raise ValueError(s+' timeout '+ev('document.body.innerText.slice(0,400)'))
    def size(w,h):
        req("Emulation.setDeviceMetricsOverride",width=w,height=h,deviceScaleFactor=1,mobile=False)
    def click(cmd,i=0):
        ev("document.querySelectorAll('button[data-cmd=\""+cmd+"\"]')["+str(i)+"].click()")
        until('!busy')
    def screen(name):
        time.sleep(.3)
        png=req("Page.captureScreenshot",format='png')
        (out/(name+'.png')).write_bytes(base64.b64decode(png['data']))
        print(name,ev('[document.documentElement.scrollWidth,document.documentElement.scrollHeight,document.querySelector("#cards").getBoundingClientRect().bottom]'),flush=True)
    req('Runtime.enable')
    size(1366,768)
    req('Page.navigate',url=url)
    until('!!document.querySelector(".product")')
    screen('empty')
    click("profile",6)
    original=ev("current.items.map(p=>p.id)")
    steps=ev("historyList")
    click("balance")
    assert ev("document.querySelector('[role=switch]').ariaChecked==='true'")
    assert ev("current.original.map(p=>p.id)")==original
    assert ev("current.items.slice(0,3).map(p=>p.id)")==original[:3]
    assert ev("document.querySelectorAll('.removed').length===5&&document.querySelectorAll('.fresh').length===5")
    assert ev("historyList")==steps
    screen("balance")
    size(1280,720)
    screen("balance720")
    size(1024,768)
    screen("balance1024")
    size(390,844)
    screen("balance390")
    size(1366,768)
    click("pair")
    assert ev("document.querySelectorAll('.product').length===10&&balance")
    click("pair")
    assert ev("document.querySelectorAll('.by-interest .line').length===20")
    req("Page.reload")
    until('!!document.querySelector(".by-interest")')
    assert ev("historyList")==steps
    click("balance")
    assert ev("current.items.map(p=>p.id)")==original
    click("pin")
    click("balance")
    assert ev("baseline.items.map(p=>p.id)")==original
    assert ev("document.querySelectorAll('.fresh').length===5")
    click("pin")
    click("reset")
    assert ev("!balance&&!baseline&&historyList.length===0")
    click("profile",0)
    click("balance")
    screen("nochange")
    click("balance")
    screen('sport')
    click("explain")
    screen('weights')
    click("close")
    click("pin")
    click("profile",1)
    click("append")
    screen("compare")
    click("explain")
    screen("explain")
    click("close")
    click("pin")
    click("catalog")
    until('!!document.querySelector("#choices button")')
    screen('catalog')
    ev('document.getElementById("q").value="Canon";document.getElementById("q").dispatchEvent(new Event("input"))')
    until('document.querySelector("#choices b")?.textContent.toLowerCase().includes("canon")')
    click("choose")
    screen('detail')
    click('act',1)
    assert ev('historyList.length')==11
    click('edit',10)
    click('act',2)
    assert ev('historyList.at(-1).event')==2
    click('remove',7)
    click('undo')
    assert ev('historyList.length')==11
    click('clear')
    assert ev('historyList.length')==0
    click('profile',3)
    size(1280,720)
    screen('photo')
    click('pin')
    click('profile',2)
    click('replace')
    screen('pair720')
    click('pin')
    size(1024,768)
    screen('projector')
    size(390,844)
    screen('mobile')
    click('reset')
    assert ev('historyList.length')==0
    size(1536,864)
    click('profile',5)
    screen('fashion')
    click('product')
    click('act',5)
    assert ev('historyList.at(-1).event')==5
    click('pin')
    for _ in range(8):
        click("profile",0)
        click("append")
    assert ev('historyList.length')==46
    click('pin')
    for _ in range(4):
        click('product');click('act',3)
    assert ev("historyList.length===50&&document.getElementById('add').disabled")
    click('explain')
    assert ev('document.querySelectorAll(".weights > div").length')==50
    click('close')
    click('reset')
    print('Flow OK',flush=True)
    req('Browser.close')
    chrome.wait(timeout=5)
finally:
 if chrome and chrome.poll() is None:chrome.terminate()
 app.terminate()
 app.wait()
