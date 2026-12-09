#!/usr/bin/env python3
"""Generate Swiss Ephemeris reference values for the telugu-astrology astro fixes.

DEV-ONLY. Requires pyswisseph in a venv OUTSIDE the repo; not run in CI.
The AGPL Swiss Ephemeris is NOT a dependency of this repository: only the JSON
values it produced are checked in (tests/fixtures/swisseph-reference.json).

Full reference (run outside the repo):
    python3 -m venv /path/outside/repo/venv
    /path/outside/repo/venv/bin/pip install pyswisseph
    /path/outside/repo/venv/bin/python -I scripts/dev/gen_reference.py > swisseph-reference.json

Checked-in test fixture (copies the full file's values, thins the two sweeps,
and computes the kshayaMonths section with Swiss Ephemeris):
    /path/outside/repo/venv/bin/python -I scripts/dev/gen_reference.py \
        fixture swisseph-reference.json > tests/fixtures/swisseph-reference.json

Ephemeris: Swiss Ephemeris built-in Moshier analytical ephemeris (FLG_MOSEPH);
no .se1 files are used. Sidereal mode SIDM_LAHIRI. Time zones from Python
zoneinfo (system IANA tzdata). Every "expected" value here comes from
Swiss Ephemeris / tzdata plus the generic root-finding below; nothing is taken
from the repository code under test.
"""
import hashlib
import json
import math
import sys
from datetime import datetime, timedelta, timezone
from zoneinfo import ZoneInfo

import swisseph as swe

F = swe.FLG_MOSEPH
FS = F | swe.FLG_SIDEREAL
swe.set_sid_mode(swe.SIDM_LAHIRI)

NAK_SPAN = 360.0 / 27.0
PLACES = {
    "hyderabad": {"lat": 17.385, "lon": 78.4867, "tz": "Asia/Kolkata"},
    "newyork": {"lat": 40.7128, "lon": -74.0060, "tz": "America/New_York"},
    "london": {"lat": 51.5074, "lon": -0.1278, "tz": "Europe/London"},
    "tromso": {"lat": 69.6492, "lon": 18.9553, "tz": "Europe/Oslo"},
}
SIGNS = ["Mesha", "Vrishabha", "Mithuna", "Karka", "Simha", "Kanya", "Tula",
         "Vrischika", "Dhanu", "Makara", "Kumbha", "Meena"]
MASAS = ["Chaitra", "Vaishakha", "Jyeshtha", "Ashadha", "Shravana", "Bhadrapada",
         "Ashvayuja", "Kartika", "Margashira", "Pausha", "Magha", "Phalguna"]
SAMVATSARA_EN = [
    "Prabhava", "Vibhava", "Shukla", "Pramoduta", "Prajotpatti", "Angirasa",
    "Shrimukha", "Bhava", "Yuva", "Dhatu", "Ishvara", "Bahudhanya", "Pramathi",
    "Vikrama", "Vrisha", "Chitrabhanu", "Svabhanu", "Tarana", "Parthiva", "Vyaya",
    "Sarvajit", "Sarvadhari", "Virodhi", "Vikriti", "Khara", "Nandana", "Vijaya",
    "Jaya", "Manmatha", "Durmukhi", "Hevilambi", "Vilambi", "Vikari", "Sharvari",
    "Plava", "Shubhakrit", "Shobhakrit", "Krodhi", "Vishvavasu", "Parabhava",
    "Plavanga", "Kilaka", "Saumya", "Sadharana", "Virodhikrit", "Paridhavi",
    "Pramadicha", "Ananda", "Rakshasa", "Nala", "Pingala", "Kalayukti",
    "Siddharthi", "Raudri", "Durmati", "Dundubhi", "Rudhirodgari", "Raktakshi",
    "Krodhana", "Akshaya"]


# ---------------------------------------------------------------- time helpers
def jd_from_dt(dt):
    dt = dt.astimezone(timezone.utc)
    h = dt.hour + dt.minute / 60 + (dt.second + dt.microsecond / 1e6) / 3600
    return swe.julday(dt.year, dt.month, dt.day, h)


def dt_from_jd(jd):
    y, m, d, h = swe.revjul(jd)
    return datetime(y, m, d, tzinfo=timezone.utc) + timedelta(hours=h)


def iso(jd):
    return dt_from_jd(jd).strftime("%Y-%m-%dT%H:%M:%S.") + \
        f"{dt_from_jd(jd).microsecond // 1000:03d}Z"


def local_str(jd, tz):
    return dt_from_jd(jd).astimezone(ZoneInfo(tz)).strftime("%Y-%m-%d %H:%M:%S %Z(%z)")


# ---------------------------------------------------------------- positions
def sid(jd, body):
    return swe.calc_ut(jd, body, FS)[0][0]


def elong(jd):
    return (sid(jd, swe.MOON) - sid(jd, swe.SUN)) % 360.0


FUNCS = {
    "tithi": (lambda jd: elong(jd), 12.0, 30),
    "nakshatra": (lambda jd: sid(jd, swe.MOON), NAK_SPAN, 27),
    "yoga": (lambda jd: (sid(jd, swe.SUN) + sid(jd, swe.MOON)) % 360.0, NAK_SPAN, 27),
    "karana": (lambda jd: elong(jd), 6.0, 60),
}


def find_crossing(f, jd0, target_unwrapped, step=0.05):
    """First jd > jd0 where f, unwrapped continuously from f(jd0), reaches target.

    f must be monotonic increasing and advance < 360 deg per step."""
    a = jd0
    va = f(a)
    ga = va
    while True:
        b = a + step
        vb = f(b)
        gb = ga + (vb - va) % 360.0
        if gb >= target_unwrapped:
            break
        a, va, ga = b, vb, gb
    lo, hi = a, b
    for _ in range(60):
        m = (lo + hi) / 2
        gm = ga + (f(m) - va) % 360.0
        if gm >= target_unwrapped:
            hi = m
        else:
            lo = m
    return (lo + hi) / 2


def segments(name, jd_start, jd_end):
    f, span, n = FUNCS[name]
    v = f(jd_start)
    idx = int(math.floor(v / span)) % n
    out = []
    t = jd_start
    cur_v = v
    while True:
        boundary = (math.floor(cur_v / span) + 1) * span  # unwrapped from cur_v
        end = find_crossing(f, t, boundary)
        out.append({"index": idx, "endsAtUtc": iso(end), "endsAtJdUt": end})
        if end >= jd_end:
            break
        idx = (idx + 1) % n
        t = end + 1e-6
        cur_v = f(t)
    return out


# ---------------------------------------------------------------- rise / set
RISE_VARIANTS = {
    "upperLimbRefraction": 0,  # SE default: upper limb, refraction
    "discCentreRefraction": swe.BIT_DISC_CENTER,
    "hinduRising": swe.BIT_HINDU_RISING,  # centre, no refraction, geocentric lat
}
ATPRESS, ATTEMP = 1013.25, 15.0


def rise_set(jd_start, place, kind, variant):
    rsmi = (swe.CALC_RISE if kind == "rise" else swe.CALC_SET) | RISE_VARIANTS[variant]
    geopos = (place["lon"], place["lat"], 0.0)
    res, tret = swe.rise_trans(jd_start, swe.SUN, rsmi, geopos, ATPRESS, ATTEMP, F)
    if res != 0:
        return None
    return tret[0]


def local_midnight_jd(date_str, tz):
    y, m, d = map(int, date_str.split("-"))
    return jd_from_dt(datetime(y, m, d, 0, 0, tzinfo=ZoneInfo(tz)))


def sunrise_of(date_str, place, variant="upperLimbRefraction"):
    jd0 = local_midnight_jd(date_str, place["tz"])
    r = rise_set(jd0, place, "rise", variant)
    if r is None or r >= jd0 + 1:
        return None
    return r


# ---------------------------------------------------------------- lunar months
def new_moon_after(jd):
    """First new moon (elongation 0) strictly after jd."""
    e = elong(jd)
    target = elong(jd) + ((360.0 - e) % 360.0 or 360.0)
    return find_crossing(elong, jd, target, step=0.5)


def new_moon_before(jd):
    nm = new_moon_after(jd - 31.0)
    while True:
        nxt = new_moon_after(nm + 1e-3)
        if nxt > jd:
            return nm
        nm = nxt


def sun_sign(jd):
    return int(sid(jd, swe.SUN) // 30)


def month_info(nm):
    nxt = new_moon_after(nm + 1.0)
    s1, s2 = sun_sign(nm), sun_sign(nxt)
    return {
        "startNewMoonUtc": iso(nm), "nextNewMoonUtc": iso(nxt),
        "sunSidLonAtStart": sid(nm, swe.SUN), "sunSignAtStart": s1,
        "sunSignAtEnd": s2, "masaIndex": (s1 + 1) % 12,
        "masa": MASAS[(s1 + 1) % 12], "isAdhika": s1 == s2,
        "followedByKshaya": (s2 - s1) % 12 == 2,
        "_nm": nm, "_next": nxt,
    }


def civil_date_of(jd, tz):
    return dt_from_jd(jd).astimezone(ZoneInfo(tz)).date()


def month_first_civil_day(nm, place):
    """Civil day that begins the lunar month started by new moon nm (Ugadi rule)."""
    tz = place["tz"]
    d = civil_date_of(nm, tz)
    sr = sunrise_of(d.isoformat(), place)
    if sr is not None and sr < nm:
        d = d + timedelta(days=1)
        sr = sunrise_of(d.isoformat(), place)
    # sr = first sunrise >= nm, on civil day d
    pratipada_end = find_crossing(elong, nm + 1e-4, 12.0)
    if sr < pratipada_end:
        return d, sr, pratipada_end
    return d - timedelta(days=1), sr, pratipada_end


def masa_for_day(date_str, place):
    y, m, d = map(int, date_str.split("-"))
    day = datetime(y, m, d).date()
    next_sr = sunrise_of((day + timedelta(days=1)).isoformat(), place)
    nm1 = new_moon_before(next_sr)
    first, _, _ = month_first_civil_day(nm1, place)
    nm = nm1 if first <= day else new_moon_before(nm1 - 1.0)
    info = month_info(nm)
    first_day, _, _ = month_first_civil_day(nm, place)
    # samvatsara: year begins on first civil day of NIJA Chaitra
    def nija_chaitra_start(year):
        jd = jd_from_dt(datetime(year, 2, 20, tzinfo=timezone.utc))
        nm_c = new_moon_after(jd)
        while True:
            mi = month_info(nm_c)
            if mi["masaIndex"] == 0 and not mi["isAdhika"]:
                return nm_c, month_first_civil_day(nm_c, place)[0]
            nm_c = new_moon_after(nm_c + 1.0)
    nmc, ugadi = nija_chaitra_start(day.year)
    lunar_year = day.year if day >= ugadi else day.year - 1
    if lunar_year != day.year:
        _, ugadi = nija_chaitra_start(lunar_year)
    s_idx = (lunar_year - 1987) % 60
    return {
        "date": date_str, "place": [k for k, v in PLACES.items() if v is place][0],
        "masaIndex": info["masaIndex"], "masa": info["masa"], "isAdhika": info["isAdhika"],
        "monthFirstCivilDay": first_day.isoformat(),
        "monthStartNewMoonUtc": info["startNewMoonUtc"],
        "ugadiOfLunarYear": ugadi.isoformat(), "lunarYear": lunar_year,
        "samvatsaraIndex": s_idx, "samvatsara": SAMVATSARA_EN[s_idx],
    }


# ---------------------------------------------------------------- sections
def section_ayanamsa():
    rows = []
    for y in [1900, 1920, 1935, 1950, 1956, 1975, 1979, 2000, 2010, 2026, 2050, 2075, 2100]:
        jd = swe.julday(y, 6, 15, 0.0)
        rows.append({
            "utc": iso(jd), "jdUt": jd, "jdTt": jd + swe.deltat(jd),
            "meanDeg": swe.get_ayanamsa_ut(jd),
            "trueDeg": swe.get_ayanamsa_ex_ut(jd, F)[1],
            "nutLonArcsec": swe.calc_ut(jd, swe.ECL_NUT, F)[0][2] * 3600,
        })
    return rows


def section_ayanamsa_sweep():
    """Yearly (1 Jan 0h UT) mean/true Lahiri ayanamsa 1900-2100 for max-error checks."""
    rows = []
    for y in range(1900, 2101):
        jd = swe.julday(y, 1, 1, 0.0)
        rows.append([jd, swe.get_ayanamsa_ut(jd), swe.get_ayanamsa_ex_ut(jd, F)[1]])
    return {"columns": ["jdUt", "meanDeg", "trueDeg"], "rows": rows}


POS_DATES = [
    "1900-01-01T12:00:00Z", "1935-02-14T06:30:00Z", "1947-08-14T18:30:00Z",
    "1956-03-21T00:00:00Z", "1979-08-23T18:23:18Z", "1988-11-05T03:10:00Z",
    "2000-01-01T12:00:00Z", "2012-06-21T09:00:00Z", "2024-03-10T07:30:00Z",
    "2026-03-19T01:00:00Z", "2026-12-09T01:04:00Z", "2050-07-04T15:00:00Z",
    "2100-12-31T00:00:00Z",
]


def section_positions():
    rows = []
    for s in POS_DATES:
        dt = datetime.strptime(s, "%Y-%m-%dT%H:%M:%SZ").replace(tzinfo=timezone.utc)
        jd = jd_from_dt(dt)
        rows.append({
            "utc": s, "jdUt": jd, "deltaTsec": swe.deltat(jd) * 86400.0,
            "sunTropTrue": swe.calc_ut(jd, swe.SUN, F)[0][0],
            "moonTropTrue": swe.calc_ut(jd, swe.MOON, F)[0][0],
            "sunSid": sid(jd, swe.SUN), "moonSid": sid(jd, swe.MOON),
            "trueNodeTrop": swe.calc_ut(jd, swe.TRUE_NODE, F)[0][0],
            "meanNodeTrop": swe.calc_ut(jd, swe.MEAN_NODE, F)[0][0],
            "trueNodeSid": sid(jd, swe.TRUE_NODE), "meanNodeSid": sid(jd, swe.MEAN_NODE),
        })
    return rows


def section_node_sweep():
    """Max |true-mean| and samples for quantifying node errors (every 7.3 days, 2000-2030)."""
    rows = []
    jd = swe.julday(2000, 1, 1, 0.0)
    while jd < swe.julday(2030, 1, 1, 0.0):
        rows.append([round(jd, 4), swe.calc_ut(jd, swe.TRUE_NODE, F)[0][0],
                     swe.calc_ut(jd, swe.MEAN_NODE, F)[0][0]])
        jd += 7.3
    return rows


RISE_CASES = [
    ("hyderabad", "2026-12-09"), ("hyderabad", "2026-03-18"), ("hyderabad", "2026-03-19"),
    ("hyderabad", "2026-06-21"), ("newyork", "2024-03-10"), ("london", "2005-10-30"),
    ("tromso", "2026-03-01"), ("tromso", "2026-12-09"), ("tromso", "2026-06-21"),
]


def section_sunrise():
    rows = []
    for pk, d in RISE_CASES:
        p = PLACES[pk]
        jd0 = local_midnight_jd(d, p["tz"])
        row = {"place": pk, "date": d, "tz": p["tz"], "localMidnightUtc": iso(jd0)}
        for v in RISE_VARIANTS:
            for kind in ("rise", "set"):
                r = rise_set(jd0, p, kind, v)
                if r is not None and r >= jd0 + 1:
                    r = None
                row[f"{kind}_{v}"] = None if r is None else {"utc": iso(r), "local": local_str(r, p["tz"])}
        rows.append(row)
    return rows


PANCHANG_CASES = [
    ("hyderabad", "2026-12-09"), ("hyderabad", "2026-03-18"), ("hyderabad", "2026-03-19"),
    ("hyderabad", "2023-07-18"), ("newyork", "2024-03-10"), ("london", "2005-10-30"),
]


def section_panchang():
    rows = []
    for pk, d in PANCHANG_CASES:
        p = PLACES[pk]
        sr = sunrise_of(d, p)
        y, m, dd = map(int, d.split("-"))
        nxt = sunrise_of((datetime(y, m, dd) + timedelta(days=1)).date().isoformat(), p)
        row = {"place": pk, "date": d, "tz": p["tz"],
               "sunriseUtc": iso(sr), "sunriseLocal": local_str(sr, p["tz"]),
               "nextSunriseUtc": iso(nxt),
               "sunSidAtSunrise": sid(sr, swe.SUN), "moonSidAtSunrise": sid(sr, swe.MOON)}
        for name in FUNCS:
            segs = segments(name, sr, nxt)
            for s in segs:
                s["endsAtLocal"] = local_str(s.pop("endsAtJdUt"), p["tz"])
            row[name] = segs
        rows.append(row)
    return rows


def section_new_moons():
    rows = []
    nm = new_moon_after(swe.julday(2022, 12, 1, 0.0))
    end = swe.julday(2027, 5, 1, 0.0)
    while nm < end:
        mi = month_info(nm)
        first, sr, pend = month_first_civil_day(nm, PLACES["hyderabad"])
        mi.pop("_nm"), mi.pop("_next")
        mi["firstCivilDayHyderabad"] = first.isoformat()
        mi["pratipadaEndUtc"] = iso(pend)
        rows.append(mi)
        nm = new_moon_after(nm + 1.0)
    return rows


MASA_DATES = ["2023-03-21", "2023-03-22", "2023-07-17", "2023-07-18", "2023-08-16",
              "2023-08-17", "2024-04-08", "2024-04-09", "2025-03-29", "2025-03-30",
              "2026-03-18", "2026-03-19", "2026-05-16", "2026-05-17", "2026-06-15",
              "2026-06-16", "2026-12-09", "2027-01-01"]


def section_masa():
    return [masa_for_day(d, PLACES["hyderabad"]) for d in MASA_DATES]


def adhika_chaitra_years():
    out = []
    for y in range(1900, 2101):
        jd = jd_from_dt(datetime(y, 2, 20, tzinfo=timezone.utc))
        nm = new_moon_after(jd)
        for _ in range(3):
            mi = month_info(nm)
            if mi["masaIndex"] == 0 and mi["isAdhika"]:
                out.append(y)
            nm = new_moon_after(nm + 1.0)
    return out


DST_CASES = [
    ("America/New_York", "2024-03-10T02:30", "gap"),
    ("America/New_York", "2020-03-08T04:00", "normal"),
    ("America/New_York", "2020-11-01T03:00", "normal"),
    ("America/New_York", "2020-11-01T01:30", "overlap"),
    ("Europe/London", "2005-10-30T01:30", "overlap"),
    ("Europe/London", "2024-03-31T01:30", "gap"),
    ("Asia/Kolkata", "2026-12-09T00:00", "normal"),
    ("Asia/Kolkata", "1943-06-15T12:00", "historic (war time +06:30)"),
    ("America/New_York", "1965-07-01T12:00", "historic (pre-1970 US DST)"),
    ("Asia/Kathmandu", "2026-12-09T06:00", "fractional +05:45"),
    ("Australia/Adelaide", "2026-04-05T02:30", "overlap, fractional"),
    ("Australia/Adelaide", "2026-10-04T02:30", "gap, fractional"),
    # regression rows from src/scripts/validate-overseas-lagnam.ts (commit 396526f)
    ("Asia/Kolkata", "1990-06-15T10:30", "overseas-lagnam control"),
    ("America/New_York", "1990-06-15T10:30", "overseas-lagnam"),
    ("Europe/London", "1990-06-15T10:30", "overseas-lagnam"),
    ("Australia/Sydney", "1990-06-15T10:30", "overseas-lagnam"),
    ("Asia/Singapore", "1990-06-15T10:30", "overseas-lagnam"),
]


def section_dst():
    rows = []
    for tz, local, kind in DST_CASES:
        naive = datetime.strptime(local, "%Y-%m-%dT%H:%M")
        r = {"tz": tz, "local": local, "kind": kind}
        for fold in (0, 1):
            aware = naive.replace(tzinfo=ZoneInfo(tz), fold=fold)
            u = aware.astimezone(timezone.utc)
            r[f"fold{fold}Utc"] = u.strftime("%Y-%m-%dT%H:%M:%SZ")
            r[f"fold{fold}OffsetMinutes"] = int(aware.utcoffset().total_seconds() // 60)
        r["expectedUtc"] = r["fold0Utc"]  # policy: fold=0 (see meta.dstPolicy)
        rows.append(r)
    return rows


def section_kshaya(start_year=1960, end_year=1990):
    """Months that contain two sankrantis (kshaya), scanned new moon by new moon."""
    rows = []
    nm = new_moon_after(swe.julday(start_year, 1, 1, 0.0))
    end = swe.julday(end_year, 1, 1, 0.0)
    while nm < end:
        nxt = new_moon_after(nm + 1.0)
        s1, s2 = sun_sign(nm), sun_sign(nxt)
        if (s2 - s1) % 12 == 2:
            rows.append({"startNewMoonUtc": iso(nm), "sunSignAtStart": s1, "sunSignAtEnd": s2})
        nm = nxt
    return rows


FIXTURE_THIN_EVERY = 4


def thin(rows, every=FIXTURE_THIN_EVERY):
    """Every `every`-th row starting with the first; the last row is always kept."""
    out = rows[::every]
    if rows and out[-1] is not rows[-1]:
        out.append(rows[-1])
    return out


def build_fixture(full_path):
    """Trimmed test fixture: values copied from the full reference file, never recomputed."""
    raw = open(full_path, "rb").read()
    full = json.loads(raw)
    out = dict(full)
    meta = dict(full["meta"])
    meta["generator"] = "scripts/dev/gen_reference.py"
    meta["trimmedFrom"] = hashlib.sha256(raw).hexdigest()
    meta["trim"] = (f"all sections copied unchanged from the full reference except "
                    f"ayanamsaSweep1900to2100.rows and nodeSweep2000to2030.rows, thinned to every "
                    f"{FIXTURE_THIN_EVERY}th row starting with the first, last row always kept")
    meta["kshayaMonths"] = ("section_kshaya(): new moons 1960-01-01..1990-01-01 (UT); a month is kshaya when "
                            "the Lahiri sidereal Sun sign advances by 2 between its bounding new moons; "
                            f"computed with pyswisseph / Swiss Ephemeris {swe.version}")
    out["meta"] = meta
    for key in ("ayanamsaSweep1900to2100", "nodeSweep2000to2030"):
        sec = dict(full[key])
        sec["rows"] = thin(full[key]["rows"])
        out[key] = sec
    out["kshayaMonths"] = section_kshaya()
    return out


def main():
    out = {
        "meta": {
            "generator": "gen_reference.py (this directory)",
            "pyswisseph": "2.10.3.2", "swissEphemerisVersion": swe.version,
            "ephemeris": "Moshier built-in (FLG_MOSEPH); no ephemeris files",
            "siderealMode": "SIDM_LAHIRI (set_sid_mode default t0/ayan_t0)",
            "siderealFlags": "FLG_MOSEPH|FLG_SIDEREAL (true-of-date tropical minus mean ayanamsa minus nutation in longitude)",
            "ayanamsa": "meanDeg = get_ayanamsa_ut (no nutation); trueDeg = get_ayanamsa_ex_ut(FLG_MOSEPH) (with nutation)",
            "riseSet": f"rise_trans(SUN, CALC_RISE/CALC_SET | variant bits, atpress={ATPRESS}, attemp={ATTEMP}, alt=0 m); variants: upperLimbRefraction=0, discCentreRefraction=BIT_DISC_CENTER, hinduRising=BIT_HINDU_RISING. Search starts at local civil midnight; null = no event that civil day.",
            "panchang": "Elements at upperLimbRefraction sunrise; end instants by bisection (1e-12 d) on SE sidereal longitudes; tithi=elong/12, karana=elong/6 (0..59), nakshatra=moon/(360/27), yoga=(sun+moon)/(360/27); segments cover sunrise..next sunrise.",
            "masa": "Amanta: month starts at new moon; masaIndex=(Lahiri sidereal Sun sign at starting new moon + 1) mod 12, 0=Chaitra; adhika if Sun sign identical at both bounding new moons. First civil day of a month = civil day of first sunrise after the new moon if Shukla Pratipada still runs at that sunrise, else the previous civil day (kshaya pratipada / Ugadi rule). Samvatsara index=(lunar year - 1987) mod 60, lunar year begins on first civil day of nija Chaitra; Prabhava=1987.",
            "timezones": "Python zoneinfo, system tzdata 2026f",
            "dstPolicy": "expectedUtc = fold=0: gap -> pre-transition offset (02:30 EST = 07:30Z, i.e. wall clock shifted forward); overlap -> first (earlier, DST) occurrence",
            "timeScale": "All *Utc fields are UT (UTC); SE deltaT used internally",
        },
        "ayanamsa": section_ayanamsa(),
        "ayanamsaSweep1900to2100": section_ayanamsa_sweep(),
        "positions": section_positions(),
        "sunrise": section_sunrise(),
        "panchang": section_panchang(),
        "newMoons": section_new_moons(),
        "masaSamvatsara": section_masa(),
        "adhikaChaitraYears1900to2100": adhika_chaitra_years(),
        "dst": section_dst(),
        "nodeSweep2000to2030": {"columns": ["jdUt", "trueNodeTrop", "meanNodeTrop"],
                                "rows": section_node_sweep()},
    }
    json.dump(out, sys.stdout, indent=1, ensure_ascii=False)
    sys.stdout.write("\n")


if __name__ == "__main__":
    if len(sys.argv) == 3 and sys.argv[1] == "fixture":
        json.dump(build_fixture(sys.argv[2]), sys.stdout, indent=1, ensure_ascii=False)
        sys.stdout.write("\n")
    else:
        main()
