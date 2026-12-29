def finish(page, service):
    def button(key):
        return page.locator('.op-room button[data-go="' + key + '"]').first

    def click(*keys):
        for key in keys:
            button(key).click()

    click("outpatient:ticket:" + service)
    source = {
        "visit": "notes",
        "take": "meal",
        "lab": "request",
        "fill": "script",
        "nose": "nose",
        "burn": "heat",
    }.get(service)
    if service == "review":
        source = "report" if button("outpatientview:paper:report").count() else "notes"
    click("outpatientview:paper:" + source, "outpatient:pin:" + source)
    code = page.locator(".op-print.op-number i").last.inner_text()
    page.locator('.op-room button[data-go^="outpatient:door:"][aria-label$="' + code + '"]').click()
    click("outpatientview:money:mobile", "outpatient:pay:mobile")
    if service in ("visit", "review"):
        page.locator('.op-room button[data-go^="outpatient:mark:"]').first.click()
    elif service == "fill":
        while not button("outpatient:give").count():
            box = page.locator('.op-room button[data-go^="outpatient:reverse:"]').first
            i = box.get_attribute("data-go").split(":")[-1]
            box.click()
            pack = button("outpatient:pack:" + i)
            label = pack.get_attribute("aria-label")
            if code in label and "封好" in label:
                pack.click()
    else:
        label = page.locator(".op-print.op-light").first.inner_text()
        for cell in page.locator(".op-print.op-cell").all():
            tag = cell.inner_text()
            if service == "nose":
                month, day = map(int, tag.split("."))
                tag = f"{month}月{day}日"
            if tag in label:
                r = cell.bounding_box()
                page.mouse.click(r["x"] + r["width"] / 2, r["y"] + r["height"] / 2)
                break
        if service == "nose":
            click("outpatient:memory:wind")
        if service == "burn" and button("outpatient:unwrap").count():
            click("outpatient:unwrap")
        if service in ("take", "lab"):
            size = int(label.split()[-2])
            rail = button("outpatientview:length")
            r = rail.bounding_box()
            page.mouse.click(r["x"] + r["width"] * (size + 0.5) / 6, r["y"] + r["height"] / 2)
    click("outpatient:give", "outpatient:collect")
