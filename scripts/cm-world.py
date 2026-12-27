"""Builds assets/images/cm-world.svg, the world map of Commentarii Mundi.

    python3 scripts/cm-world.py welt.json laender.json

Both files come from the OSINT app (apps/web/public/karten) and hold Natural
Earth countries (public domain): welt.json the outlines, laender.json the German
names. One path per country, `data-c` is its ISO code; the page colours them.
"""
import json
import sys

WIDTH, HEIGHT, WEST, TOP = 4000, 1720, -150, 80
SCALE = WIDTH / 330
TOLERANCE = 2.2


def simplify(points):
    if len(points) < 3:
        return points
    (x1, y1), (x2, y2) = points[0], points[-1]
    length = ((x2 - x1) ** 2 + (y2 - y1) ** 2) ** 0.5
    far, at = 0, 0
    for i, (x, y) in enumerate(points[1:-1], 1):
        if length < 1e-6:
            d = ((x - x1) ** 2 + (y - y1) ** 2) ** 0.5
        else:
            d = abs((y2 - y1) * x - (x2 - x1) * y + x2 * y1 - y2 * x1) / length
        if d > far:
            far, at = d, i
    if far < TOLERANCE:
        return [points[0], points[-1]]
    return simplify(points[: at + 1])[:-1] + simplify(points[at:])


def outline(ring):
    points = [((lon - WEST) * SCALE, (TOP - lat) * SCALE * 1.17) for lon, lat in ring]
    if len(points) < 4:
        return ""
    # Halved, because a closed ring has no first and last point to start from.
    half = len(points) // 2
    kept = simplify(points[: half + 1])[:-1] + simplify(points[half:])
    kept = [(round(x), round(y)) for x, y in kept[:-1]]
    xs, ys = [p[0] for p in kept], [p[1] for p in kept]
    if len(kept) < 3 or (max(xs) - min(xs)) * (max(ys) - min(ys)) < 60:
        return ""
    steps = "".join(
        f"{b[0] - a[0]:+d}{b[1] - a[1]:+d}" for a, b in zip(kept, kept[1:]) if a != b
    )
    return f"M{kept[0][0]} {kept[0][1]}l{steps}z"


world, names = (json.load(open(path)) for path in sys.argv[1:3])
name = {c["c"]: c["n"] for c in names}
paths = []
for country in world:
    d = "".join(outline(ring) for ring in country["r"])
    if d and country["c"] not in ("", "AQ"):
        code = country["c"]
        paths.append(f'<path data-c="{code}" data-n="{name.get(code, "")}" d="{d}"/>')
with open("assets/images/cm-world.svg", "w") as out:
    out.write(
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {WIDTH} {HEIGHT}">'
        '<g fill="#d9c799" stroke="#a88c57" stroke-width="2.6" stroke-linejoin="round">'
        + "".join(paths)
        + "</g></svg>\n"
    )
