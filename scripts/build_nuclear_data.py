"""Gera src/game/data/elements.json a partir do pacote `mendeleev`.

Uso:
    python -m venv venv && ./venv/bin/pip install mendeleev
    ./venv/bin/python scripts/build_nuclear_data.py
"""
import json
import math
import os

from mendeleev.fetch import fetch_table

U_TO_MEV = 931.49410242
M_N = 1.00866491595
M_H1 = 1.00782503207
M_HE4 = 4.00260325413

UNITS = {
    "ysec": 1e-24, "zsec": 1e-21, "asec": 1e-18, "fsec": 1e-15, "psec": 1e-12,
    "nsec": 1e-9, "usec": 1e-6, "msec": 1e-3, "sec": 1.0, "minute": 60.0,
    "hour": 3600.0, "day": 86400.0, "year": 31557600.0, "kyear": 31557600.0e3,
    "Myear": 31557600.0e6, "Gyear": 31557600.0e9, "Tyear": 31557600.0e12,
    "Pyear": 31557600.0e15, "Eyear": 31557600.0e18, "Zyear": 31557600.0e21,
    "Yyear": 31557600.0e24,
}


def nan(x):
    return x is None or (isinstance(x, float) and math.isnan(x))


def num(x, nd=None):
    if nan(x):
        return None
    return round(float(x), nd) if nd is not None else float(x)


el = fetch_table("elements")
iso = fetch_table("isotopes")
dm = fetch_table("isotopedecaymodes")
ie = fetch_table("ionizationenergies")
pt = fetch_table("phasetransitions")

modes_by_iso = {}
for _, r in dm.iterrows():
    inten = None if nan(r["intensity"]) else float(r["intensity"])
    modes_by_iso.setdefault(int(r["isotope_id"]), []).append((str(r["mode"]), inten, str(r["relation"] or "").strip()))

# massa atômica por (Z, A) para calcular energias de separação
mass = {}
rows = []
for _, r in iso.iterrows():
    z, a = int(r["atomic_number"]), int(r["mass_number"])
    hl = None
    stable = False
    if not nan(r["half_life"]) and r["half_life_unit"] in UNITS:
        hl = float(r["half_life"]) * UNITS[r["half_life_unit"]]
    elif not nan(r["abundance"]):
        stable = True
    else:
        continue  # não ligado ou sem dados: não existe no jogo
    mass[(z, a)] = float(r["mass"])
    rows.append((z, a, r, hl, stable))

isotopes = {}
for z, a, r, hl, stable in rows:
    m = mass[(z, a)]
    seps = []
    if (z, a - 1) in mass:
        seps.append((mass[(z, a - 1)] + M_N - m) * U_TO_MEV)
    if (z - 1, a - 1) in mass and z > 1:
        seps.append((mass[(z - 1, a - 1)] + M_H1 - m) * U_TO_MEV)
    if (z - 2, a - 4) in mass and z > 2:
        seps.append((mass[(z - 2, a - 4)] + M_HE4 - m) * U_TO_MEV)
    pos = [s for s in seps if s > 0]
    thr = round(min(pos), 3) if pos else 0.05
    modes = modes_by_iso.get(int(r["id"]), [])
    # ordena: intensidade conhecida desc
    modes.sort(key=lambda t: -(t[1] if t[1] is not None else 50))
    mstr = ",".join(f"{mo}:{'' if it is None else round(it, 4)}" for mo, it, _ in modes if mo)
    isotopes.setdefault(z, []).append([
        a,
        round(m, 7),
        -1 if stable else float(f"{hl:.4g}"),
        num(r["abundance"], 4) or 0,
        mstr,
        thr,
    ])

ies = {}
for _, r in ie.iterrows():
    if nan(r["ionization_energy"]):
        continue
    ies.setdefault(int(r["atomic_number"]), {})[int(r["ion_charge"])] = round(float(r["ionization_energy"]), 3)

phase = {}
for _, r in pt.iterrows():
    z = int(r["atomic_number"])
    if z in phase:
        continue
    phase[z] = (num(r.get("melting_point"), 2), num(r.get("boiling_point"), 2))

elements = []
for _, r in el.sort_values("atomic_number").iterrows():
    z = int(r["atomic_number"])
    ion = ies.get(z, {})
    mp, bp = phase.get(z, (None, None))
    elements.append({
        "z": z,
        "s": r["symbol"],
        "en_name": r["name"],
        "cfg": r["electronic_configuration"],
        "blk": r["block"],
        "g": None if nan(r["group_id"]) else int(r["group_id"]),
        "p": int(r["period"]),
        "ser": int(r["series_id"]),
        "w": num(r["atomic_weight"], 4),
        "d": num(r["density"], 4),
        "en": num(r["en_pauling"], 2),
        "ar": num(r["atomic_radius"], 1),
        "ea": num(r["electron_affinity"], 3),
        "mp": mp,
        "bp": bp,
        "dy": None if nan(r["discovery_year"]) else int(r["discovery_year"]),
        "dl": None if nan(r["discovery_location"]) else str(r["discovery_location"]),
        "by": None if nan(r["discoverers"]) else str(r["discoverers"]),
        "col": None if nan(r["cpk_color"]) else str(r["cpk_color"]),
        "ie": [ion.get(q) for q in range(z)],
        "rad": int(r["is_radioactive"] or 0),
    })

out = {
    "source": "mendeleev (Python) — dados de NUBASE/AME, NIST",
    "elements": elements,
    "isotopes": {str(z): sorted(v) for z, v in sorted(isotopes.items())},
}
path = os.path.join(os.path.dirname(__file__), "..", "src", "game", "data", "elements.json")
with open(path, "w") as f:
    json.dump(out, f, ensure_ascii=False, separators=(",", ":"))
print("elementos:", len(elements), "isótopos:", sum(len(v) for v in isotopes.values()), "bytes:", os.path.getsize(path))
