"""One short session of a phone that is physically where this server is.

Env: CITY, LAT, LON, LOCALE (e.g. de-CH), TZ (e.g. Europe/Zurich).
DATA (default /data) keeps the browser profile between runs; PROXY (e.g.
socks5://127.0.0.1:1080 from `ssh -D`) lets it run elsewhere but exit via a node.
TWOCAPTCHA_KEY (or captcha.key beside this file) hands Google's CAPTCHAs to
2captcha instead of stopping; CAPTCHA_MAX_SOLVES (default 5) caps how many one
session may burn; CAPTCHA_PROXY (socks5://user:pass@host:port exiting via the
same IP as the browser) makes workers solve IP-matched, which Google Search
and YouTube require. Only with no key and no person watching does the first
CAPTCHA stop the run (hammering a flagged IP would hurt the users on it).
"""
import json
import math
import os
import random
import re
import sys
import time
import urllib.parse
import urllib.request
from urllib.parse import quote_plus

from playwright.sync_api import sync_playwright

CITY = os.environ["CITY"]
LAT, LON = float(os.environ["LAT"]), float(os.environ["LON"])
LOCALE = os.environ.get("LOCALE", "en-US")
TZ = os.environ.get("TZ", "UTC")
DATA = os.environ.get("DATA", "/data")
PROXY = os.environ.get("PROXY")
HUMAN = os.environ.get("HUMAN")  # a person watches the screen and answers CAPTCHAs

QUERIES = ["weather", "pharmacy near me", "supermarket near me", "cafe near me",
           f"{CITY} public transport", f"{CITY} opening hours post office", "cinema near me"]

PLACES = ["cafe", "pharmacy", "supermarket", "bakery", "park", "restaurant"]

CAPTCHA_API = "https://2captcha.com"
CAPTCHA_MAX_SOLVES = int(os.environ.get("CAPTCHA_MAX_SOLVES", "5"))
SOLVED = 0           # CAPTCHAs solved by 2captcha this session
SEEN_CAPTCHA = False  # any CAPTCHA showed at all (restarts the search cooldown)


def _read_key_file():
    for p in ("/app/captcha.key", "/opt/geo-warm/captcha.key",
              os.path.join(os.path.dirname(os.path.abspath(__file__)), "captcha.key"),
              os.path.expanduser("~/.2captcha_key")):
        try:
            with open(p) as f:
                k = f.read().strip()
            if k:
                return k
        except OSError:
            pass
    return None


TWOCAPTCHA_KEY = os.environ.get("TWOCAPTCHA_KEY") or _read_key_file()
# socks5://user:pass@host:port reachable by 2captcha workers and exiting via the
# same IP the browser uses; Google Search/YouTube reject tokens solved from a
# different IP ("IP matching is required" per 2captcha's enterprise docs).
CAPTCHA_PROXY = os.environ.get("CAPTCHA_PROXY")


def pause(a=8, b=25):
    time.sleep(random.uniform(a, b))


def jitter(x):
    return x + random.uniform(-0.0004, 0.0004)


def blocked(page):
    return "/sorry/" in page.url


def click_first(page, selectors):
    for sel in selectors:
        try:
            page.locator(sel).first.click(timeout=3000)
            return True
        except Exception:
            pass
    return False


def captcha_api(path, params):
    """GET the 2captcha API; retries and falls back to the .net mirror."""
    for host in (CAPTCHA_API, "https://2captcha.net"):
        for i in range(3):
            try:
                url = host + path + "?" + urllib.parse.urlencode(params)
                with urllib.request.urlopen(url, timeout=30) as r:
                    return json.loads(r.read().decode())
            except Exception as e:
                print(f"captcha: {host} api error: {e}")
                time.sleep(3)
    raise RuntimeError("2captcha api unreachable")


def recaptcha_params(page):
    """(sitekey, enterprise, s-payload) of the reCAPTCHA on the page, or None."""
    sitekey, enterprise, s = None, False, None
    deadline = time.time() + 15
    while time.time() < deadline:  # the widget iframe renders a second or two late
        for fr in page.frames:
            u = fr.url
            if "recaptcha" not in u:
                continue
            if "enterprise" in u:
                enterprise = True
            m = re.search(r"[?&]k=([A-Za-z0-9_-]{20,})", u)
            if m and not sitekey:
                sitekey = m.group(1)
            m = re.search(r"[?&]s=([^&'\" ]{20,})", u)
            if m and not s:
                s = m.group(1)
        if sitekey and s:
            break
        time.sleep(1)
    try:
        html = page.content()
    except Exception:
        html = ""
    if not sitekey and html:
        m = re.search(r'data-sitekey="([A-Za-z0-9_-]{20,})"', html) or \
            re.search(r"sitekey\s*:\s*'([A-Za-z0-9_-]{20,})'", html)
        if m:
            sitekey = m.group(1)
    if html:
        if "grecaptcha.enterprise" in html or "recaptcha/enterprise" in html:
            enterprise = True
        if not s:  # the page usually carries it right on the widget div
            m = re.search(r'data-s="([^"]{20,})"', html)
            if m:
                s = m.group(1)
    return (sitekey, enterprise, s) if sitekey else None


def solve_recaptcha(page):
    """Pass the reCAPTCHA on the current /sorry/ page via 2captcha. True on success."""
    global SOLVED
    if SOLVED >= CAPTCHA_MAX_SOLVES:
        print("captcha: solve cap for this session reached")
        return False
    info = recaptcha_params(page)
    if not info:
        print("captcha: no reCAPTCHA sitekey on the page")
        return False
    sitekey, enterprise, s = info
    req = {"key": TWOCAPTCHA_KEY, "method": "userrecaptcha", "json": 1,
           "googlekey": sitekey, "pageurl": page.url}
    if enterprise:
        req["enterprise"] = 1
        if s:
            req["data-s"] = s
    if CAPTCHA_PROXY:
        m = re.match(r"(\w+)://(?:([^:@]+):([^:@]+)@)?([^:/]+):(\d+)", CAPTCHA_PROXY)
        if m:
            scheme, user, pw, host, port = m.groups()
            req["proxytype"] = {"socks5": "SOCKS5", "socks4": "SOCKS4",
                                "http": "HTTP", "https": "HTTP"}[scheme.lower()]
            req["proxy"] = f"{host}:{port}"
            if user:
                req["proxyuser"], req["proxypass"] = user, pw
    print(f"captcha: sitekey={sitekey[:12]}… enterprise={enterprise} s={bool(s)} proxy={bool(CAPTCHA_PROXY)}")
    try:
        res = captcha_api("/in.php", req)
        if res.get("status") != 1:
            print("captcha: 2captcha refused the task:", res.get("request"))
            return False
        task = res["request"]
        for _ in range(40):  # ~3 minutes
            time.sleep(4)
            res = captcha_api("/res.php", {"key": TWOCAPTCHA_KEY, "action": "get", "id": task, "json": 1})
            if res.get("status") == 1:
                break
            if res.get("request") != "CAPCHA_NOT_READY":
                print("captcha: 2captcha could not solve:", res.get("request"))
                return False
        else:
            print("captcha: 2captcha was too slow")
            return False
    except Exception as e:
        print("captcha: 2captcha unreachable:", e)
        return False
    token = res["request"]
    SOLVED += 1
    print(f"captcha: token #{SOLVED} ready, feeding it to the page")

    def plant_and_submit():
        # plant + submit synchronously: the widget watches the textarea and
        # wipes foreign tokens, so there must be no pause between the two.
        # the page's own data-callback (submitCallback here) just submits the form.
        page.evaluate("""(tok) => {
            const t = document.querySelector('#g-recaptcha-response');
            if (t) { t.innerHTML = tok; t.value = tok; }
            const w = document.querySelector('.g-recaptcha');
            const cb = w ? w.getAttribute('data-callback') : null;
            if (cb && typeof window[cb] === 'function') window[cb](tok);
            else if (typeof submitCallback === 'function') submitCallback(tok);
            else {
                const f = document.querySelector('form#captcha-form') || document.querySelector('form');
                if (f) f.submit();
            }
        }""", token)

    def report(action):
        try:
            captcha_api("/res.php", {"key": TWOCAPTCHA_KEY, "action": action, "id": task, "json": 1})
        except Exception:
            pass

    plant_and_submit()
    pause(5, 9)
    if not blocked(page):
        report("reportcorrect")
        return True
    # let the widget adopt the planted response and verify by itself
    try:
        page.frame_locator("iframe[src*='recaptcha']").locator("#recaptcha-anchor").click(timeout=8000)
    except Exception:
        click_first(page, ["input[type=submit]", "button[type=submit]",
                           "button:has-text('Verify')", "button:has-text('Continue')"])
    pause(6, 10)
    if not blocked(page):
        report("reportcorrect")
        return True
    plant_and_submit()
    pause(3, 6)
    try:
        page.wait_for_url(lambda u: "/sorry/" not in u, timeout=20_000)
    except Exception:
        pass
    ok = not blocked(page)
    report("reportcorrect" if ok else "reportbad")
    return ok


def visit(page, url):
    try:
        page.goto(url, wait_until="commit", timeout=120_000)
        # Google's pages client-redirect (consent wall, /sorry interstitial,
        # ?g_ep= injection) and Playwright loses the domcontentloaded event
        # across the chain: goto(..., "domcontentloaded") then times out after
        # 120s although the document finished a second earlier. Waiting on the
        # document itself is race-free; blocked() below still catches /sorry.
        page.wait_for_function("() => document.readyState !== 'loading'", timeout=30_000)
    except Exception as e:
        print(f"visit: goto did not settle ({type(e).__name__}), continuing on current page")
    if blocked(page):
        global SEEN_CAPTCHA
        SEEN_CAPTCHA = True
        passed = False
        if TWOCAPTCHA_KEY:
            print("captcha: Google is asking, solving via 2captcha")
            for attempt in (1, 2, 3):
                if solve_recaptcha(page):
                    passed = True
                    break
                if attempt == 1:
                    pause(10, 20)
                    try:
                        page.goto(url, wait_until="domcontentloaded", timeout=60_000)
                    except Exception:
                        pass
                    if not blocked(page):
                        passed = True
                        break
            if not passed:
                print("captcha: 2captcha could not pass it")
        if not passed:
            if not HUMAN:
                print("CAPTCHA, stopping")
                sys.exit(3)
            print("CAPTCHA: waiting for the person at the screen (30 min)")
            page.wait_for_url(lambda u: "/sorry/" not in u, timeout=1_800_000)
            print("CAPTCHA answered")
    # EU consent wall: take the privacy-preserving choice
    click_first(page, ["button#W0wltc", "button[aria-label*='Reject']", "button:has-text('Reject all')",
                       "button:has-text('Alle ablehnen')", "button:has-text('Tout refuser')",
                       "button:has-text('Rejeitar tudo')", "button:has-text('Alles afwijzen')",
                       "button:has-text('Odmítnout vše')"])
    pause()
    page.mouse.wheel(0, random.randint(300, 1200))
    pause(4, 10)
    print("ok", url[:90])


def show_my_location(page):
    # this button is what actually asks the browser for coordinates
    sels = ["button[aria-label*='location' i]", "button[aria-label*='Standort' i]",
            "button[aria-label*='position' i]", "button[aria-label*='localiza' i]",
            "button[aria-label*='locatie' i]", "button[aria-label*='poloha' i]",
            "button:has-text('O seu local')"]
    if click_first(page, sels):
        return True
    # a fresh profile gets Google's "open the Maps app?" sheet, which covers
    # the location button; dismiss it and retry
    click_first(page, ["button:has-text('Continuar a usar a Web')", "button:has-text('Continuar')",
                       "button:has-text('Continue on the web')", "button:has-text('Continue')",
                       "button:has-text('Weiter im Web')", "button:has-text('Continuer sur le Web')"])
    return click_first(page, sels)


_visit_log: list = []


def _log(entry: dict):
    import datetime
    entry["t"] = datetime.datetime.utcnow().strftime("%H:%M:%S")
    _visit_log.append(entry)


def _save_log():
    import datetime
    try:
        with open(f"{DATA}/visits.json", "w") as f:
            json.dump({
                "city": CITY, "date": datetime.datetime.utcnow().strftime("%Y-%m-%dT%H:%M:%SZ"),
                "steps": _visit_log,
            }, f)
    except Exception:
        pass


def walk(ctx, page):
    """A stroll on foot: 30-90 m per step, asking the map where we are."""
    lat, lon = jitter(LAT), jitter(LON)
    heading = random.uniform(0, 2 * math.pi)
    visit(page, f"https://www.google.com/maps/@{lat},{lon},17z")
    _log({"type": "maps_start", "lat": round(lat, 5), "lon": round(lon, 5)})
    for step in range(1, random.randint(8, 14)):
        heading += random.uniform(-0.6, 0.6)
        metres = random.uniform(30, 90)
        lat += metres * math.cos(heading) / 111_320
        lon += metres * math.sin(heading) / (111_320 * math.cos(math.radians(lat)))
        ctx.set_geolocation({"latitude": lat, "longitude": lon, "accuracy": random.randint(8, 30)})
        found = show_my_location(page)
        print(f"step {step}: {lat:.5f},{lon:.5f} location button {'clicked' if found else 'NOT FOUND'}")
        _log({"type": "walk", "lat": round(lat, 5), "lon": round(lon, 5), "loc": found})
        pause(20, 50)
        if step % 4 == 0:
            place = random.choice(PLACES)
            visit(page, f"https://www.google.com/maps/search/{quote_plus(place)}/@{lat},{lon},16z")
            _log({"type": "search_maps", "query": place, "lat": round(lat, 5), "lon": round(lon, 5)})
    page.screenshot(path=f"{DATA}/last.png")
    _save_log()


def search(page):
    """Ordinary searches; a CAPTCHA here (solved or not) rests search for a week."""
    flag = f"{DATA}/search_captcha"
    if not HUMAN and os.path.exists(flag) and time.time() - os.path.getmtime(flag) < 7 * 86400:
        print("search skipped: CAPTCHA seen less than a week ago")
        return
    for q in random.sample(QUERIES, 2):
        try:
            visit(page, f"https://www.google.com/search?q={quote_plus(q)}")
        except SystemExit:
            open(flag, "w").close()
            raise
        _log({"type": "search", "query": q})
        click_first(page, ["text=Use precise location", "text=Update location",
                           "text=Genauen Standort verwenden", "text=Utiliser ma position précise",
                           "text=Utilizar localização precisa", "text=Precieze locatie gebruiken",
                           "text=Použít přesnou polohu"])
        pause()
    if SEEN_CAPTCHA:
        open(flag, "w").close()


if __name__ == "__main__":
    if TWOCAPTCHA_KEY:
        try:
            print("2captcha balance:", captcha_api("/res.php", {
                "key": TWOCAPTCHA_KEY, "action": "getbalance", "json": 1}).get("request"))
        except Exception as e:
            print("2captcha balance check failed:", e)
    with sync_playwright() as p:
        phone = dict(p.devices["Pixel 7"])
        phone.pop("default_browser_type", None)
        ctx = p.chromium.launch_persistent_context(
            f"{DATA}/profile", headless=not HUMAN, proxy={"server": PROXY} if PROXY else None, locale=LOCALE, timezone_id=TZ,
            geolocation={"latitude": jitter(LAT), "longitude": jitter(LON), "accuracy": random.randint(10, 40)},
            permissions=["geolocation"], **phone)
        page = ctx.new_page()
        try:
            if HUMAN:
                search(page)  # this is where the CAPTCHA shows up, so do it first
            walk(ctx, page)
            visit(page, "https://m.youtube.com/")
            if not HUMAN:
                search(page)
        finally:
            ctx.close()
