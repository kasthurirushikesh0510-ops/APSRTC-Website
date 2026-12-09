#!/usr/bin/env python3
"""
APSRTC 2.0 - dataset import script.

Converts the community APSRTC GTFS dataset (reclaim.city, ODbL 1.0) into the
compact JSON files the backend loads at start-up.

Usage:
    python3 tools/build_network.py <path-to-apsrtc-main> server/data/network

Inputs used (from the supplied apsrtc-main.zip):
    data/web/services.json   services, stop lists, timetables, median delays
    data/web/stops.json      stop names and coordinates
    data/gtfs/routes.txt     corridors
    data/gtfs/trips.txt      trip -> route / shape
    data/apsrtc-gtfs.zip     shapes.txt (road geometry, simplified here)
    data/stats/*.csv         depot / type punctuality, fleet and coverage

Nothing is invented: every timetable value comes from the dataset. Fares and
seat availability are NOT in the dataset and are produced at runtime by
clearly-labelled demonstration rules in the backend.
"""
import csv, io, json, math, os, sys, zipfile, collections, re

SRC = sys.argv[1] if len(sys.argv) > 1 else "apsrtc-main"
OUT = sys.argv[2] if len(sys.argv) > 2 else "server/data/network"
os.makedirs(OUT, exist_ok=True)

report = {"source": "reclaim.city APSRTC GTFS (ODbL 1.0), derived from the public APSRTC Live Track app",
          "warnings": []}

web = json.load(open(os.path.join(SRC, "data/web/services.json")))
stops_raw = json.load(open(os.path.join(SRC, "data/web/stops.json")))
types = web["types"]
services = web["services"]
report["feed_version"] = web.get("v")

# ---------- stops ----------
stop_ids = sorted(stops_raw.keys())
stop_index = {sid: i for i, sid in enumerate(stop_ids)}
stops_out = []
bad_coords = 0
for sid in stop_ids:
    name, lat, lon = stops_raw[sid]
    if not (11 < lat < 20.5 and 75 < lon < 85.5):
        bad_coords += 1
    stops_out.append([sid, " ".join(name.split()), round(lat, 5), round(lon, 5)])
report["stops"] = len(stops_out)
report["stops_outside_ap_bbox"] = bad_coords

# ---------- trips.txt (route / shape per trip) ----------
trip_meta = {}
with open(os.path.join(SRC, "data/gtfs/trips.txt"), newline="") as f:
    for r in csv.DictReader(f):
        trip_meta[r["trip_id"]] = (r["route_id"], r["shape_id"])

routes = {}
with open(os.path.join(SRC, "data/gtfs/routes.txt"), newline="") as f:
    for r in csv.DictReader(f):
        routes[r["route_id"]] = [r["route_short_name"], r["route_long_name"], r["route_desc"]]
route_ids = sorted(routes)
route_index = {r: i for i, r in enumerate(route_ids)}

# ---------- services ----------
def to_min(t):
    h, m = t.split(":")
    return int(h) * 60 + int(m)

svc_out = []
used_shapes = set()
missing_stop = dup = no_meta = bad_time = interp = 0
seen = set()
for sid, v in services.items():
    if sid in seen:
        dup += 1
        continue
    seen.add(sid)
    num, tidx, depot, start, frm, to, slist, tlist, dlist = v[:9]
    if any(s not in stop_index for s in slist):
        missing_stop += 1
        continue
    if len(slist) < 2 or len(slist) != len(tlist):
        continue
    raw = [to_min(t) if t and ":" in t else None for t in tlist]
    if raw[0] is None or raw[-1] is None:
        bad_time += 1
        continue
    mins, prev, add = [], None, 0
    for m in raw:
        if m is None:
            mins.append(None)
            continue
        if prev is not None and m + add < prev - 30:   # crossed midnight
            add += 1440
        prev = m + add
        mins.append(prev)
    # interpolate stops without a published time (flagged in import report)
    for i, m in enumerate(mins):
        if m is None:
            interp += 1
            j = i + 1
            while mins[j] is None:
                j += 1
            mins[i] = round(mins[i - 1] + (mins[j] - mins[i - 1]) / (j - i + 1))
    meta = trip_meta.get(sid)
    if not meta:
        no_meta += 1
    rid, shp = meta if meta else ("", "")
    if shp:
        used_shapes.add(shp)
    if not depot:
        parts = sid.split("_")
        depot = parts[-1] if len(parts) >= 3 else ""
    svc_out.append([sid, num, tidx, depot, route_index.get(rid, -1), shp,
                    [stop_index[s] for s in slist], mins,
                    [d if d is not None else None for d in dlist]])
report.update(services=len(svc_out), services_skipped_missing_stop=missing_stop,
              services_duplicate=dup, services_without_trip_meta=no_meta, services_skipped_no_terminal_time=bad_time, stop_times_interpolated=interp)

# ---------- places (search names) ----------
name_count = collections.Counter()
for s in svc_out:
    for si in set(s[6]):
        name_count[stops_out[si][1]] += 1

ALIASES = {  # display name -> dataset stop names (exact) that the passenger means
    "Vijayawada": ["VIJAYAWADA", "PNBS"],
    "Hyderabad": ["HYDERABAD MGBS", "MGBS", "HYDERABAD OLD CBS HANGER-MGBS", "HYDERABAD"],
    "Bengaluru": ["BNG MAJESTIC", "BENGALURU"],
    "Chennai": ["CHENNAI MADHAVARAM BUS TERMINUS", "CHENNAI", "KOYAMBEDU MARKET-CHENNAI"],
    "Tirupati": ["TIRUPATHI"],
    "Rajamahendravaram": ["RAJAMAHENDRAVARAM", "HT BUS STAND RAJAHMUNDRY"],
    "Visakhapatnam": ["VISAKHAPATNAM"],
    "Srikakulam": ["SRIKAKULAM", "SRIKAKULAM1"],
    "Araku Valley": ["ARAKU", "ARAKUVALLEY"],
    "Lambasingi": ["LAMBASINGHI JUNCTION", "LAMBASINGI", "LAMBASINGHI"],
    "Kurnool": ["KURNOOL", "KURNOOL1"],
}
alias_names = {n for v in ALIASES.values() for n in v}
places = []
for disp, names in ALIASES.items():
    names = [n for n in names if n in name_count]
    if names:
        places.append([disp, names, sum(name_count[n] for n in names)])
for n, c in name_count.items():
    if n in alias_names or c < 3:
        continue
    places.append([n.title(), [n], c])
places.sort(key=lambda p: -p[2])
report["places"] = len(places)

# ---------- shapes (Douglas-Peucker + polyline encoding) ----------
def dp(pts, eps):
    if len(pts) < 3:
        return pts
    keep = [False] * len(pts)
    keep[0] = keep[-1] = True
    stack = [(0, len(pts) - 1)]
    while stack:
        a, b = stack.pop()
        ax, ay = pts[a]; bx, by = pts[b]
        dx, dy = bx - ax, by - ay
        L = dx * dx + dy * dy
        best, bi = 0, -1
        for i in range(a + 1, b):
            px, py = pts[i]
            if L == 0:
                d = (px - ax) ** 2 + (py - ay) ** 2
            else:
                t = max(0, min(1, ((px - ax) * dx + (py - ay) * dy) / L))
                d = (px - ax - t * dx) ** 2 + (py - ay - t * dy) ** 2
            if d > best:
                best, bi = d, i
        if best > eps * eps and bi > 0:
            keep[bi] = True
            stack.append((a, bi)); stack.append((bi, b))
    return [p for p, k in zip(pts, keep) if k]

def enc(pts):
    out, plat, plon = [], 0, 0
    for lat, lon in pts:
        ilat, ilon = round(lat * 1e5), round(lon * 1e5)
        for v in (ilat - plat, ilon - plon):
            v = ~(v << 1) if v < 0 else (v << 1)
            while v >= 0x20:
                out.append(chr((0x20 | (v & 0x1f)) + 63)); v >>= 5
            out.append(chr(v + 63))
        plat, plon = ilat, ilon
    return "".join(out)

shapes = collections.defaultdict(list)
with zipfile.ZipFile(os.path.join(SRC, "data/apsrtc-gtfs.zip")) as z:
    with z.open("shapes.txt") as fh:
        rd = csv.reader(io.TextIOWrapper(fh, "utf-8"))
        hdr = next(rd)
        ix = {h: i for i, h in enumerate(hdr)}
        for r in rd:
            sid = r[ix["shape_id"]]
            if sid in used_shapes:
                shapes[sid].append((int(r[ix["shape_pt_sequence"]]), float(r[ix["shape_pt_lat"]]), float(r[ix["shape_pt_lon"]])))
shp_out = {}
for sid, pts in shapes.items():
    pts.sort()
    shp_out[sid] = enc(dp([(a, b) for _, a, b in pts], 0.0006))
report["shapes"] = len(shp_out)

# ---------- stats ----------
def read_csv(p):
    with open(os.path.join(SRC, p), newline="") as f:
        return list(csv.DictReader(f))
stats = {
    "summary": json.load(open(os.path.join(SRC, "data/stats.json"))),
    "punctuality_by_type": read_csv("data/stats/punctuality_by_type.csv"),
    "punctuality_by_depot": read_csv("data/stats/punctuality_by_depot.csv"),
    "fleet_by_depot": read_csv("data/stats/fleet_by_depot.csv"),
    "coverage": read_csv("data/stats/coverage.csv"),
}

def dump(name, obj):
    p = os.path.join(OUT, name)
    with open(p, "w") as f:
        json.dump(obj, f, separators=(",", ":"))
    return os.path.getsize(p)

sizes = {
    "stops.json": dump("stops.json", stops_out),
    "services.json": dump("services.json", {"types": types, "services": svc_out}),
    "routes.json": dump("routes.json", [[r] + routes[r] for r in route_ids]),
    "places.json": dump("places.json", places),
    "shapes.json": dump("shapes.json", shp_out),
    "stats.json": dump("stats.json", stats),
}
report["files_bytes"] = sizes
json.dump(report, open(os.path.join(OUT, "import_report.json"), "w"), indent=1)
print(json.dumps(report, indent=1))
