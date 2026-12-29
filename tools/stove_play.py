def object_at(page, name):
    return page.locator('.st-kitchen [data-spot="'+name+'"]')


def touch(page, *spots):
    for name in spots:
        object_at(page, name).click(timeout=4500)


def steam(page, count):
    touch(page, 'steam')
    for i in range(count):
        touch(page, 'parcel'+str(i), 'parcel'+str(i))
    touch(page, 'jug')
    for _ in range(max(0, (count+1)//2-2)):
        touch(page, 'jug')
    touch(page, 'pot', 'lid', 'flame')
    for side in range(2):
        for _ in range(6):
            if object_at(page, 'flame').inner_text() == '开气':
                break
            touch(page, 'timer')
        touch(page, 'lid')
        if not side:
            touch(page, 'pot', 'lid', 'flame')
    touch(page, 'box')
    assert '已回热' in object_at(page, 'boxed').inner_text()
