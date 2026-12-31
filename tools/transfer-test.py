import runpy
from pathlib import Path

web = runpy.run_path(str(Path(__file__).with_name("web-test.py")))


def test_transfer(browser, url, _work):
    game = web["Game"](browser, url, 360, 740)
    page = game.page
    page.evaluate("""() => {
        const text = File.prototype.text
        File.prototype.text = async function() {
            if (this.name === 'unreadable.json') throw Error('local file not readable')
            const contents = await text.call(this)
            if (this.name === 'late.json') await new Promise(done => window.finishRead = done)
            return contents
        }
    }""")
    game.go("nav:settings")

    def load(name, seed=2030):
        state = page.evaluate("seed => Slot.exportText(W.step(W.create(seed), 'leave').s)", seed)
        with page.expect_file_chooser() as chooser:
            game.go("import")
        chooser.value.set_files({"name": name + ".json", "mimeType": "application/json", "buffer": state.encode()})
        if name == "late":
            page.wait_for_function("() => typeof window.finishRead === 'function'")

    def release():
        page.evaluate("""async () => {
            window.finishRead()
            delete window.finishRead
            await new Promise(requestAnimationFrame)
        }""")
        assert not page.locator(".save-ticket").count()
        assert game.data() is None

    load("late")
    game.go("close", "nav:settings")
    release()
    load("late")
    load("new", 2015)
    assert "BRR-0-2015" in page.locator(".save-ticket").inner_text()
    game.go("no")
    release()
    load("unreadable")
    page.locator("#notice.visible").filter(has_text="读不到这份存档").wait_for()
    assert game.data() is None
    load("ok")
    game.go("yes")
    assert game.data()["seed"] == 2030
    game.close()
    print("Backup cancellation, superseded reads, I/O failure and retry passed", flush=True)


if __name__ == "__main__":
    web["check"](test_transfer)
