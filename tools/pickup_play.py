def finish_pickup(go, order):
    num = str(order["id"])
    go("pickup:open:" + num + "." + str(order["slot"]), "pickup:pull:" + num, "pickup:tear:" + num)
    lines = order["lines"]
    for index, line in enumerate(lines):
        if index and index == len(lines) - 1:
            go("pickup:lift:" + num)
        go("pickup:pack:" + num + "." + line["id"])
    go("pickup:sign:" + num)
