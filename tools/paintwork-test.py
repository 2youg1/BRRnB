import json
import runpy
import subprocess
from pathlib import Path

tools = Path(__file__).resolve().parent
station = runpy.run_path(str(tools / 'forecourt-test.py'))
web = station['suite']


def snapshots():
    return json.loads(subprocess.check_output(['node', str(tools / 'fleet-service.js')]))


def paintwork(browser, url, work):
    saves = snapshots()
    game = web['Game'](browser, url, 1440, 864)
    page, go = game.page, game.go
    page.set_default_timeout(14000)
    seen = {}

    def photo(part, selector):
        canvas = page.locator(selector).first
        page.mouse.move(18, 18)
        page.wait_for_timeout(380)
        game.layout()
        photo = canvas.evaluate("""(c, paint) => {
            const data = c.getContext('2d').getImageData(0,0,c.width,c.height).data
            const samples = ['cab','box','stripe'].map(k=>[k,parseInt(paint[k],16),0])
            let total=0
            for(let i=0;i<data.length;i+=4){
                if(!data[i+3])continue
                total=(Math.imul(31,total)+data[i]+256*data[i+1]+65536*data[i+2])>>>0
                for(const row of samples) {
                    const n=row[1]
                    if(Math.max(Math.abs(data[i]-(n>>16)),Math.abs(data[i+1]-((n>>8)&255)),Math.abs(data[i+2]-(n&255)))<=14)row[2]++
                }
            }
            return {total,pixels:Object.fromEntries(samples.map(([k,,count])=>[k,count]))}
        }""", paint)
        page.screenshot(path=web['root']/'local'/('paint-'+key+'-'+part+'.png'))
        if part != 'park':
            hashes = seen.setdefault(part, {})
            assert photo['total'] == hashes.setdefault(key, photo['total']), (part,key,photo)
            assert len(set(hashes.values())) == len(hashes), (part,hashes)
        keys = ['stripe'] if part=='cap' else ['stripe','box'] if part=='rear' else ['cab','box','stripe']
        assert all(photo['pixels'][k] >= 22 for k in keys), (part, key, photo)

    (web['root']/'local').mkdir(exist_ok=True)
    page.evaluate('window.sameTab = true')
    for key in ['home','m02','m17','m13','home']:
        state=saves[key]
        path=work/(key+'.json')
        path.write_text(json.dumps(state,ensure_ascii=False),encoding='utf-8')
        go('nav:settings')
        with page.expect_file_chooser() as chooser:
            go('import')
        chooser.value.set_files(path)
        go('yes')
        assert page.evaluate('window.sameTab')
        assert game.data()['l']==state['l']
        paint=page.evaluate("s=>Motorpool.paintwork(s)",state)
        go('nav:area:0','nav:energy','energy:fill:full')
        board=station['board'](game)
        photo('rear','canvas[data-paper="rear"]')
        go('forecourt:bay:'+str(board['right']))
        photo('align','canvas[data-paper="van"]')
        station['align'](game)
        photo('cap','canvas[data-paper="panel"]')
        go('forecourt:cancel')
        if game.button('close').count():
            go('close')
        assert game.data()['l']['cash']==state['l']['cash']
        go('nav:rest','nav:rest:480','sleep:park:480')
        page.locator('[data-space="open"]').click()
        photo('park','.camp canvas')
        go('camp:leave')
        if game.button('close').count():
            go('close')
        assert not game.errors,game.errors
    game.close()
    print('同一个标签页换车与恢复，四种涂装的驾驶室、货厢、腰线、补给口和泊车实测通过。',flush=True)


if __name__ == '__main__':
    web['check'](paintwork)
