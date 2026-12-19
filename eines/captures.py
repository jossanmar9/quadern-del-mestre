#!/usr/bin/env python3
"""Fa les captures dels manuals (docs/imatges/ca i docs/imatges/es) amb la partida d'exemple.

Cal Playwright amb Chromium i Pillow (pip install playwright pillow). Les dades d'exemple van a una
carpeta temporal. Les tirades ixen d'una llavor fixa, i així les captures canvien poc d'una vegada a l'altra.

Ús:  python3 build.py && python3 eines/captures.py
"""
import os
import shutil
import socket
import subprocess
import sys
import tempfile
import time
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent
GRAN = {"width": 1360, "height": 850}
MOBIL = {"width": 390, "height": 844}
COLS, ROWS = 26, 18      # la mida del mapa de la cripta
TEXTOS = {
    "val": {"partida": "La cripta del rei oblidat", "primera": "Primera partida", "mestre": "Mestre", "jugador": "Jugador1"},
    "es": {"partida": "La cripta del rey olvidado", "primera": "Primera partida", "mestre": "Máster", "jugador": "Jugador1"},
}
ATZAR = """(() => {let s = %d; Math.random = () => {s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s);
  t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296}})()"""


def port_lliure():
    with socket.socket() as so:
        so.bind(("127.0.0.1", 0))
        return so.getsockname()[1]


def servidor(dades, port, nom):
    p = subprocess.Popen([sys.executable, str(ROOT / "quadern.py"), "--sense-finestra", "--sense-navegador", "--sense-qr",
                          "--port", str(port), "--dades", str(dades), "--contrasenya", "drac", "--partida", nom],
                         stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    time.sleep(1.5)
    return p


def pagina(navegador, lang, mida, url, llavor, tema="light"):
    ctx = navegador.new_context(viewport=mida, device_scale_factor=2, locale="es-ES" if lang == "es" else "ca-ES")
    ctx.add_init_script(ATZAR % llavor)
    ctx.add_init_script(f"try{{localStorage.setItem('qm-lang','{lang}');localStorage.setItem('qm-theme','{tema}')}}catch(e){{}}")
    pg = ctx.new_page()
    pg.goto(url)
    pg.wait_for_selector("#join")
    pg.evaluate("document.fonts.ready")
    return pg


def entra(pg, nom, master=False):
    pg.fill("#j-name", nom)
    if master:
        pg.check("#j-dm")
        pg.fill("#j-pw", "drac")
    pg.click("#join button[type=submit]")
    pg.wait_for_selector("#tabs .tab")
    pg.wait_for_timeout(700)


def va(pg, tab):
    pg.click(f"#tabs [data-tab={tab}]")
    pg.wait_for_timeout(600)


def casella(pg, x, y):
    """El punt de la pantalla del centre de la casella (x, y), amb el mapa ajustat a la finestra."""
    pg.click("[data-zoom='0']")
    pg.wait_for_timeout(250)
    c = pg.locator("#map-cv").bounding_box()
    s = min((c["width"] - 30) / COLS, (c["height"] - 30) / ROWS)
    ox, oy = c["x"] + (c["width"] - COLS * s) / 2, c["y"] + (c["height"] - ROWS * s) / 2
    return ox + (x + .5) * s, oy + (y + .5) * s


def arrossega(pg, a, b, solta=True):
    (x1, y1), (x2, y2) = casella(pg, *a), casella(pg, *b)
    pg.mouse.move(x1, y1)
    pg.mouse.down()
    pg.mouse.move((x1 + x2) / 2, (y1 + y2) / 2, steps=4)
    pg.mouse.move(x2, y2, steps=4)
    if solta:
        pg.mouse.up()
        pg.wait_for_timeout(300)


def invitacio(ruta):
    """El QR d'una adreça de documentació (RFC 5737), no la de l'ordinador que fa les captures."""
    import json
    sys.path.insert(0, str(ROOT / "src"))
    import qr
    u = "http://192.0.2.2:8790"
    ruta.fulfill(content_type="application/json", body=json.dumps({"list": [{"url": u, "svg": qr.qr_svg(u)}]}))


def captures(lang, carpeta, navegador):
    carpeta.mkdir(parents=True, exist_ok=True)
    T = TEXTOS[lang]
    base = Path(tempfile.mkdtemp())
    port = port_lliure()
    srv = servidor(base, port, T["primera"])
    url = f"http://127.0.0.1:{port}/"

    def foto(el, nom):
        el.page.evaluate("document.querySelector('#toast').hidden = true")
        el.screenshot(path=str(carpeta / f"{nom}.png"))

    def pantalla(pg, nom):
        pg.mouse.move(0, 0)
        pg.evaluate("document.querySelector('#toast').hidden = true; scrollTo(0, 0)")
        pg.wait_for_timeout(350)
        pg.screenshot(path=str(carpeta / f"{nom}.png"))

    try:
        ma = pagina(navegador, lang, GRAN, url, 11)
        ma.fill("#j-name", T["mestre"])
        ma.check("#j-dm")
        ma.fill("#j-pw", "drac")
        foto(ma.locator("#join"), "01-entrada")
        entra(ma, T["mestre"], master=True)

        # La partida d'exemple
        va(ma, "partides")
        ma.click("[data-example=cripta]")
        ma.wait_for_timeout(1500)
        ma.wait_for_selector("#map-cv, #tabs [data-tab=mapa]")
        ma.wait_for_timeout(1500)
        va(ma, "mapa")

        # El QR: s'hi posa una adreça de documentació, no la de veritat
        ma.route("**/api/invite*", invitacio)
        ma.click("#invite")
        ma.wait_for_selector("#qr-url")
        ma.wait_for_timeout(500)
        foto(ma.locator(".modal"), "02-qr")
        ma.click("#qr-close")

        # Boira: es revela el passadís i part de la sala 2, i es posa una àrea d'efecte
        ma.click("[data-tool=fog]")
        ma.wait_for_timeout(300)
        foto(ma.locator("#map-side"), "08-panell-boira")
        arrossega(ma, (9, 13), (12, 13))
        arrossega(ma, (13, 10), (17, 13))
        ma.click("[data-tool=paint]")
        ma.wait_for_timeout(300)
        foto(ma.locator("#map-side"), "07-panell-eines")
        ma.click("[data-mpanel=mapa]")
        ma.wait_for_timeout(300)
        foto(ma.locator("#map-side"), "09-panell-mapa")
        ma.click("[data-mpanel=eines]")
        ma.click("[data-tool=aoe]")
        ma.wait_for_timeout(300)
        x, y = casella(ma, 17, 13)
        ma.mouse.click(x, y)
        ma.wait_for_timeout(400)
        ma.click("[data-tool=ruler]")
        arrossega(ma, (4, 15), (12, 13), solta=False)
        foto(ma.locator("#map-stage"), "06-regle-area")
        ma.mouse.up()
        ma.click("[data-tool=move]")

        # El combat: el grup i tres monstres, amb la iniciativa tirada
        va(ma, "combat")
        ma.click("#cmb-party")
        for monstre, n in (("Zombi", 2), ("Esqueleto" if lang == "es" else "Esquelet", 1)):
            ma.click("#cmb-monster")
            ma.wait_for_selector("#pk-q")
            ma.wait_for_function("document.querySelectorAll('#pk-list [data-pk]').length > 0", timeout=20000)
            ma.fill("#pk-q", monstre)
            ma.wait_for_timeout(500)
            ma.fill("#pk-n", str(n))
            if ma.locator("#pk-map").count():
                ma.uncheck("#pk-map")
            ma.locator("#pk-list [data-pk]").filter(has=ma.get_by_text(monstre, exact=True)).first.click()
            ma.wait_for_timeout(700)
            if ma.locator("#pk-x").count():
                ma.click("#pk-x")
        ma.click("#cmb-start")
        ma.wait_for_timeout(1400)
        files = ma.locator("tr[data-row]")
        files.filter(has=ma.locator("[data-stats]")).first.locator("input[type=number]").last.fill("4")
        files.filter(has=ma.locator("[data-stats]")).first.locator("[data-dmg='-1']").click()
        ma.wait_for_timeout(600)
        pantalla(ma, "14-combat-master")

        # Un jugador porta l'Aina
        ju = pagina(navegador, lang, GRAN, url, 5)
        entra(ju, T["jugador"])
        va(ma, "personatges")
        ma.locator("[data-char]").first.click()
        ma.wait_for_timeout(400)
        ma.select_option("#c-owner", label=T["jugador"])
        ma.wait_for_timeout(900)
        va(ju, "personatges")
        ju.locator("[data-char]").first.click()
        ju.wait_for_timeout(500)
        ju.locator("[data-roll]").filter(has_text="Atle").first.click()
        ju.wait_for_timeout(1300)
        pantalla(ju, "10-fitxa")
        va(ju, "combat")
        pantalla(ju, "15-combat-jugador")
        va(ju, "mapa")
        pantalla(ju, "05-mapa-jugador")
        va(ju, "diari")
        ju.locator("[data-j]").first.click()
        ju.wait_for_timeout(400)
        pantalla(ju, "18-diari")

        va(ma, "mapa")
        pantalla(ma, "04-mapa-master")

        # Les pestanyes de la fitxa
        va(ma, "personatges")
        ma.set_viewport_size({"width": GRAN["width"], "height": 1500})
        ma.click("[data-sub=combat]")
        ma.wait_for_timeout(400)
        foto(ma.locator(".subpane"), "11-atacs")
        ma.click("[data-sub=inventari]")
        ma.wait_for_timeout(400)
        foto(ma.locator(".subpane"), "12-inventari")
        ma.locator("[data-char]").nth(1).click()
        ma.wait_for_timeout(400)
        ma.click("[data-sub=conjurs]")
        ma.wait_for_timeout(900)
        foto(ma.locator(".sheet").first, "13-conjurs")
        ma.set_viewport_size(GRAN)

        # Compendi i preparador d'encontres
        va(ma, "compendi")
        ma.wait_for_selector("#cp-q")
        ma.fill("#cp-q", "esqueleto" if lang == "es" else "esquelet")
        ma.wait_for_timeout(700)
        ma.locator("#cp-list [data-cpe]").nth(1).click()
        ma.wait_for_timeout(400)
        ma.fill("#sb-n", "3")
        ma.click("[data-sb=enc]")
        ma.wait_for_timeout(500)
        pantalla(ma, "16-compendi")

        # Màster: generadors
        va(ma, "master")
        for k in ("npc", "tavern", "enc"):
            ma.click(f"[data-gen={k}]")
            ma.wait_for_timeout(500)
        ma.click("[data-troll]")
        ma.wait_for_timeout(1200)
        pantalla(ma, "19-master")

        # Un document que arriba al jugador
        va(ma, "diari")
        ma.locator("[data-dsub]").nth(1).click()
        ma.wait_for_timeout(400)
        ma.locator("[data-hshow]").first.click()
        ju.wait_for_selector(".modal #ho-x", timeout=15000)
        ju.wait_for_timeout(500)
        foto(ju.locator(".modal"), "17-document")
        ju.click("#ho-x")

        va(ma, "partides")
        pantalla(ma, "03-partides")

        # El mòbil i el mode fosc
        ju.context.close()
        mob = pagina(navegador, lang, MOBIL, url, 8)
        entra(mob, "Jugador2")
        va(mob, "mapa")
        pantalla(mob, "20-mobil")
        mob.context.close()
        ma.evaluate("localStorage.setItem('qm-theme','dark')")
        fosc = ma.context.new_page()
        fosc.add_init_script("localStorage.setItem('qm-theme','dark');localStorage.setItem('qm-tab','mapa')")
        fosc.goto(url)
        fosc.wait_for_selector("#map-cv")
        fosc.wait_for_timeout(1200)
        fosc.click("[data-die='1d20']")
        fosc.wait_for_timeout(1300)
        pantalla(fosc, "21-fosc")
        ma.context.close()
    finally:
        srv.terminate()
        srv.wait(10)
        shutil.rmtree(base, ignore_errors=True)


def jpeg(carpeta):
    """Passa les captures a JPEG, a 1500 px d'amplària com a màxim."""
    from PIL import Image
    for png in sorted(carpeta.glob("*.png")):
        im = Image.open(png).convert("RGB")
        if im.width > 1500 or im.height > 1700:
            k = min(1500 / im.width, 1700 / im.height)
            im = im.resize((round(im.width * k), round(im.height * k)), Image.LANCZOS)
        im.save(png.with_suffix(".jpg"), quality=84, optimize=True, progressive=True)
        png.unlink()


def main():
    with sync_playwright() as p:
        # En entorns on Playwright no porta Chromium propi, reutilitza el navegador del sistema.
        chromium = os.environ.get("CHROMIUM") or shutil.which("chromium") or shutil.which("chromium-browser")
        navegador = p.chromium.launch(executable_path=chromium) if chromium else p.chromium.launch()
        for lang, nom in (("val", "ca"), ("es", "es")):
            carpeta = ROOT / "docs" / "imatges" / nom
            captures(lang, carpeta, navegador)
            jpeg(carpeta)
            print(f"Fet: docs/imatges/{nom}")
        navegador.close()


if __name__ == "__main__":
    main()
