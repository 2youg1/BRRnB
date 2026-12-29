def dock_board(page):
    return page.evaluate("""()=>{
        const s=JSON.parse(localStorage.getItem('shangnanze.2030.game.2'))
        if(!s.dockShift)return null
        const p=Dock.board(s)
        return {...p,stage:Dock.stage(p),teethMark:p.boxes.map((r,i)=>r?Dock.tension(p,i):null)}
    }""")


def finish_dock(page, keyboard=False):
    def hit(action):
        button = page.locator(f'button[data-go="{action}"]:visible:not(:disabled)').first
        if keyboard:
            button.focus()
            page.keyboard.press("Enter")
        else:
            button.click()

    for _ in range(24):
        p = dock_board(page)
        if not p:
            return
        phase, plan = p["stage"], p["plan"]
        load = plan["load"]
        if phase == "gate":
            hit("dock:open")
        elif phase == "mat" and p["damp"]:
            hit("dock:wipe:"+str(plan["stain"]))
        elif phase == "scrape":
            hit("dock:scrape:"+str(plan["stain"]))
        elif phase == "stack":
            i = p["tops"].index(False)
            lid = next(k for k, item in enumerate(load) if item["lid"] == i)
            hit(f"dockview:lid:{lid}")
            hit(f"dock:stack:{i}")
        elif phase == "push":
            count = sum(bool(item) for item in p["boxes"])
            rank = len(load) - 1 - count
            i = next(k for k, item in enumerate(load) if item["rank"] == rank)
            spot = plan["cages"][count]
            hit(f"dockview:select:{i}")
            if spot["w"] == 4:
                hit("dockview:rotate")
            page.locator(".dk-ghost").focus()
            page.keyboard.press("Home")
            for axis, arrow in (("x", "Right"), ("y", "Down")):
                for _ in range(spot[axis]):
                    page.keyboard.press("Arrow" + arrow)
            page.keyboard.press("Enter")
        elif phase == "tie":
            pending = next((i for i,k in enumerate(p["bands"]) if k >= 0 and p["teeth"][i] == -1), None)
            if p["ratchet"] and pending is not None:
                hit(f"dockview:select:{pending}")
                hit(f"dock:cinch:{pending}."+str(p["teethMark"][pending]))
                continue
            i = p["bands"].index(-1)
            hit(f"dockview:select:{i}")
            hit(f"dock:tie:{i}."+str(load[i]["ring"]))
        elif phase == "jam":
            hit("dock:nudge:"+str(p["jam"]))
        elif phase == "land":
            i = next(k for k, item in enumerate(load) if item["rank"] == p["landed"])
            hit(f"dockview:select:{i}")
            if p["bands"][i] >= 0:
                hit(f"dock:free:{i}")
            hit("dock:land")
        else:
            hit("dock:"+phase)
    raise AssertionError(("Unfinished dock", dock_board(page)))
