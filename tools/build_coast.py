"""Draws the coast for the atlas map from Natural Earth (public domain, naturalearthdata.com).

Only land against sea is drawn: no border of any country appears on the map.

    python tools/build_coast.py path/to/ne_50m_land.geojson
"""

from __future__ import annotations

import json
import math
import sys
from pathlib import Path

WEST, EAST, SOUTH, NORTH = -18.5, 0.5, 20.0, 37.2
WIDTH = 1000.0
K = math.cos(math.radians((SOUTH + NORTH) / 2))  # equirectangular, true at the middle latitude
SCALE = WIDTH / ((EAST - WEST) * K)
HEIGHT = round((NORTH - SOUTH) * SCALE, 1)
TOLERANCE = 0.9  # px


def project(lon: float, lat: float) -> tuple[float, float]:
    return ((lon - WEST) * K * SCALE, (NORTH - lat) * SCALE)


def clip(ring: list[tuple[float, float]]) -> list[tuple[float, float]]:
    """Sutherland–Hodgman against the map frame."""
    edges = [(0, WEST, 1), (0, EAST, -1), (1, SOUTH, 1), (1, NORTH, -1)]
    for axis, bound, sign in edges:
        out: list[tuple[float, float]] = []
        for i, cur in enumerate(ring):
            prev = ring[i - 1]
            a, b = (prev[axis] - bound) * sign >= 0, (cur[axis] - bound) * sign >= 0
            if a != b:
                t = (bound - prev[axis]) / (cur[axis] - prev[axis])
                out.append((prev[0] + t * (cur[0] - prev[0]), prev[1] + t * (cur[1] - prev[1])))
            if b:
                out.append(cur)
        ring = out
        if not ring:
            break
    return ring


def simplify(points: list[tuple[float, float]], tolerance: float) -> list[tuple[float, float]]:
    if len(points) < 3:
        return points
    if math.dist(points[0], points[-1]) < 1e-6 and len(points) > 4:
        # a closed ring has no chord to measure from: split it at its farthest point
        far = max(range(len(points)), key=lambda i: math.dist(points[0], points[i]))
        return simplify(points[: far + 1], tolerance)[:-1] + simplify(points[far:], tolerance)
    keep = [False] * len(points)
    keep[0] = keep[-1] = True
    stack = [(0, len(points) - 1)]
    while stack:
        a, b = stack.pop()
        (ax, ay), (bx, by) = points[a], points[b]
        length = math.hypot(bx - ax, by - ay) or 1e-9
        far, where = 0.0, -1
        for i in range(a + 1, b):
            d = abs((bx - ax) * (ay - points[i][1]) - (ax - points[i][0]) * (by - ay)) / length
            if d > far:
                far, where = d, i
        if far > tolerance:
            keep[where] = True
            stack += [(a, where), (where, b)]
    return [p for p, k in zip(points, keep, strict=True) if k]


def main(source: str) -> None:
    data = json.loads(Path(source).read_text(encoding="utf-8"))
    paths: list[str] = []
    for feature in data["features"]:
        geometry = feature["geometry"]
        polygons = geometry["coordinates"] if geometry["type"] == "MultiPolygon" else [geometry["coordinates"]]
        for polygon in polygons:
            ring = clip([(float(x), float(y)) for x, y in polygon[0]])
            if len(ring) < 4:
                continue
            points = simplify([project(*p) for p in ring], TOLERANCE)
            if len(points) >= 3:
                paths.append("M" + "L".join(f"{x:.1f},{y:.1f}" for x, y in points) + "Z")
    out = {
        "source": "Natural Earth 1:50m land, public domain",
        "width": WIDTH,
        "height": HEIGHT,
        "west": WEST,
        "north": NORTH,
        "k": round(K, 6),
        "scale": round(SCALE, 4),
        "path": "".join(paths),
    }
    target = Path(__file__).resolve().parents[1] / "apps" / "web" / "src" / "content" / "coast.json"
    target.write_text(json.dumps(out), encoding="utf-8", newline="\n")
    print(f"{len(paths)} shapes, {len(out['path'])} characters, {WIDTH:.0f}×{HEIGHT:.0f}")


if __name__ == "__main__":
    main(sys.argv[1])
