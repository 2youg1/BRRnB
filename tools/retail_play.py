def retail_go(page, *actions):
    for action in actions:
        page.locator('button[data-go="retail' + action + '"]:visible:not([disabled])').first.click(timeout=7000)


def pick_product(page, product, sale=False):
    target = page.locator('[data-go="retailview:look:'+product+'"]')
    if not target.count() and page.locator('.rt-floor').count():
        page.locator('.rt-find input').fill(product)
        retail_go(page, 'view:search')
        page.locator('.rt-island.rt-lit').first.click()
        page.locator('.rt-shelves').wait_for()
    for _ in range(24):
        if target.count():
            break
        page.locator('.rt-arrow').last.click()
    target.click(timeout=3000)
    retail_go(page, (':red:' if sale else ':pick:')+product)


def finish_retail(page, leave=''):
    retail_go(page, ':queue')
    lane = min(page.locator('.rt-line').all(), key=lambda button: int(button.locator('small').inner_text().split()[1]))
    lane.click()
    page.locator('.rt-belt').wait_for(timeout=5000)
    for _ in range(24):
        if not page.locator('.rt-load').count():
            break
        page.locator('.rt-load').first.click()
        if page.locator('.rt-held em').count():
            retail_go(page, ':turn')
        retail_go(page, ':scan', ':bag:0')
    page.locator('.rt-pay').click(timeout=5000)
    page.locator('.rt-slip').wait_for(timeout=5000)
    retail_go(page, ':leave'+leave)


def shop_one(page, product, leave=''):
    retail_go(page, ':take:hand')
    pick_product(page, product)
    finish_retail(page, leave)
