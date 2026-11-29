"""Exercise the public site and the tools in Chromium using Playwright."""

import argparse
import json
import re
from datetime import datetime, timezone
from pathlib import Path
from tempfile import TemporaryDirectory

from playwright.sync_api import expect, sync_playwright

DEMO_DATE = datetime(2026, 11, 29, 10, tzinfo=timezone.utc)
ROOT = Path(__file__).resolve().parents[1]
ROUTES = [
    "", "association.html", "actualites.html", "article.html?id=cine-relax-decembre",
    "agenda.html", "ressources.html", "pictogrammes.html", "presse.html", "contact.html", "outils.html", "admin.html",
    "confidentialite.html", "mentions.html", "tools/timer/index.html", "tools/routines/index.html",
    "tools/now-next/index.html", "tools/emotions/index.html", "tools/routines/reglages.html",
    "tools/frise/index.html", "tools/planning/index.html", "tools/scenarios/index.html",
]
CAPTURES = {
    "": "accueil", "agenda.html": "agenda", "outils.html": "outils",
    "tools/timer/index.html": "timer",
    "tools/routines/reglages.html": "minuteurs-routines", "tools/frise/index.html": "frise",
    "tools/planning/index.html": "planning", "tools/scenarios/index.html": "scenarios",
}


def page_at(page, base, route):
    response = page.goto(base + route)
    assert response.ok, (route, response.status)
    expect(page.locator("h1")).to_have_count(1)
    assert "indisponible" not in page.locator("h1").inner_text()


def mobility(browser, base, captures, axe, errors):
    checked_links = set()
    for device, viewport in [
        ("ordinateur", {"width": 1440, "height": 1000}),
        ("tablette", {"width": 768, "height": 1024}),
        ("mobile", {"width": 390, "height": 844}),
    ]:
        context = browser.new_context(viewport=viewport, locale="fr-FR", reduced_motion="reduce",
                                      timezone_id="Europe/Paris")
        page = context.new_page()
        page.on("pageerror", lambda error: errors.append(str(error)))
        page.on("console", lambda message: errors.append(message.text) if message.type == "error" else None)
        page.clock.set_fixed_time(DEMO_DATE)
        for route in ROUTES:
            page_at(page, base, route)
            if not route:
                panels = page.locator(".home-panel")
                expect(panels).to_have_count(6)
                expect(page.locator(".home-panel[open]")).to_have_count(0)
                expect(page.locator("body")).not_to_contain_text("Metz et sa métropole")
                missions = panels.filter(has_text="Ce que nous faisons")
                mission = missions.get_by_role("heading", name="Créer du lien")
                expect(mission).to_be_hidden()
                summary = missions.locator("summary")
                summary.focus()
                page.keyboard.press("Enter")
                expect(mission).to_be_visible()
                page.keyboard.press("Space")
                expect(mission).to_be_hidden()
                agenda = panels.filter(has_text="Prochains rendez-vous").locator("summary")
                agenda.click()
                expect(page.locator("#contenu a", has_text="Apéro échange")).to_be_visible()
                agenda.click()
                expect(page.locator(".home-panel[open]")).to_have_count(0)
                page.evaluate("window.scrollTo(0, 0)")
            assert page.evaluate("document.documentElement.scrollWidth <= innerWidth + 1"), (device, route, "overflow")
            if route in {"tools/frise/index.html", "tools/planning/index.html"}:
                expect(page.locator(".visual-choice").first).to_be_visible()
                assert page.locator(".visual-choice").evaluate_all("""(buttons) => buttons.every(button =>
                    button.querySelector('span').getBoundingClientRect().bottom <= button.getBoundingClientRect().bottom
                )"""), (device, route, "pictogram label overflow")
            assert page.evaluate("""() => {
                const ids = [...document.querySelectorAll('[id]')].map(node => node.id);
                return ids.length === new Set(ids).size && document.documentElement.lang === 'fr';
            }"""), (device, route, "document structure")
            targets = page.locator("a[href]").evaluate_all("(links) => links.map(link => link.href)")
            for target in targets:
                if not target.startswith(base) or target in checked_links:
                    continue
                checked_links.add(target)
                response = context.request.get(target)
                assert response.ok, (target, response.status)
            if captures is not None and route in CAPTURES:
                page.screenshot(path=captures / f"{CAPTURES[route]}-{device}.jpg", full_page=True, quality=86)
            if axe and device == "ordinateur":
                page.add_script_tag(path=str(axe))
                violations = page.evaluate("""async () => (await axe.run({
                    runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] }
                })).violations.map(({id, nodes}) => ({id, nodes: nodes.map(node => node.target)}))""")
                assert not violations, (route, violations)
        page_at(page, base, "")
        page.keyboard.press("Tab")
        expect(page.get_by_role("link", name="Aller au contenu")).to_be_focused()
        page.keyboard.press("Enter")
        expect(page.locator("main")).to_be_focused()
        if device != "ordinateur":
            page.get_by_role("button", name="Menu", exact=True).click()
            expect(page.get_by_role("navigation", name="Navigation principale")).to_be_visible()
            page.keyboard.press("Escape")
            expect(page.get_by_role("button", name="Menu", exact=True)).to_be_focused()
        context.close()
    print(f"{len(ROUTES)} pages × 3 formats, {len(checked_links)} liens internes, navigation au clavier.", flush=True)
    if axe:
        print(f"Aucune violation détectée par axe sur les {len(ROUTES)} pages.", flush=True)


def download_file(page, control, expected_name):
    with page.expect_download() as download:
        control.click()
    result = download.value
    assert result.suggested_filename == expected_name, result.suggested_filename
    return result.path().read_bytes()


def editorial(page, base):
    page_at(page, base, "actualites.html")
    assert page.locator("article time").evaluate_all("(times) => times.map(item => item.dateTime)") == [
        "2026-11-27", "2026-11-24", "2026-11-20"]
    page.get_by_label("Catégorie").select_option("Outils")
    expect(page.locator("article")).to_have_count(1)
    page.get_by_role("link", name="Quatre outils visuels à essayer en famille").click()
    expect(page.locator("h1")).to_contain_text("Quatre outils")
    page.get_by_role("button", name="Copier le lien").click()
    expect(page.get_by_role("status")).to_contain_text("lien", ignore_case=True)

    page_at(page, base, "agenda.html")
    page.get_by_label("Catégorie").select_option("Rencontres")
    expect(page.locator("article")).to_have_count(1)
    ics = download_file(page, page.get_by_role("button", name="Télécharger le fichier ICS — Apéro échange"),
                        "apero-echange-saulny.ics").decode()
    assert "DTSTART:20261211T170000Z" in ics and "DTEND:20261211T190000Z" in ics
    assert "BEGIN:VCALENDAR\r\n" in ics
    page.get_by_role("button", name="Calendrier", exact=True).click()
    page.get_by_role("button", name="11 décembre 2026 · 1 événement").click()
    expect(page.get_by_role("heading", name="Apéro échange")).to_be_visible()
    page.get_by_role("button", name="Mois précédent").click()
    expect(page.get_by_role("heading", name="novembre 2026")).to_be_visible()
    page.get_by_label("Période").select_option("past")
    page.get_by_role("button", name="Liste", exact=True).click()
    expect(page.get_by_role("heading", name="Café échange")).to_be_visible()

    page_at(page, base, "ressources.html")
    page.get_by_role("searchbox").fill("pREParER")
    page.get_by_label("Catégorie").select_option("Guides pratiques")
    expect(page.get_by_role("heading", name="Préparer une routine visuelle")).to_be_visible()
    pdf = download_file(page, page.get_by_role("link", name="Télécharger Préparer une routine visuelle"), "preparer-une-routine.pdf")
    assert pdf.startswith(b"%PDF")


def timer(page, base):
    page_at(page, base, "tools/timer/index.html")
    expect(page.locator(".timer-number")).to_have_text("05:00")
    page.get_by_role("button", name="30 s", exact=True).click()
    expect(page.locator(".timer-number")).to_have_text("00:30")
    page.get_by_label("Durée personnalisée (secondes)").fill("3")
    page.get_by_role("button", name="Appliquer").click()
    page.get_by_role("button", name="Démarrer", exact=True).click()
    page.clock.run_for(1000)
    page.get_by_role("button", name="Pause", exact=True).click()
    remaining = page.locator(".timer-number").inner_text()
    page.clock.run_for(2000)
    expect(page.locator(".timer-number")).to_have_text(remaining)
    page.get_by_role("button", name="Reprendre", exact=True).click()
    page.clock.fast_forward(5000)
    expect(page.get_by_role("status").filter(has_text="Temps écoulé.")).to_be_visible()
    page.get_by_role("button", name="Réinitialiser", exact=True).click()
    expect(page.locator(".timer-number")).to_have_text("00:03")

    page.get_by_text("Réglages du timer pour les parents", exact=True).click()
    page.get_by_label("Masquer les commandes pendant le décompte").check()
    page.get_by_label("Message de fin").fill("Je peux passer à la suite.")
    page.get_by_role("button", name="Enregistrer", exact=True).click()
    page.get_by_role("button", name="Démarrer", exact=True).click()
    expect(page.get_by_role("button", name="Afficher les commandes")).to_be_visible()
    page.get_by_role("button", name="Afficher les commandes").click()
    expect(page.get_by_role("button", name="Pause", exact=True)).to_be_focused()
    page.get_by_role("button", name="Réinitialiser", exact=True).click()

    page.get_by_role("button", name="Plein écran", exact=True).click()
    expect(page.locator("#site-header")).to_be_hidden()
    page.get_by_role("button", name="Quitter le plein écran").click()
    expect(page.locator("#site-header")).to_be_visible()
    page.reload()
    expect(page.locator(".timer-number")).to_have_text("00:03")
    page.get_by_text("Réglages du timer pour les parents", exact=True).click()
    page.get_by_text("Nouvelle activité", exact=True).click()
    new_activity = page.locator("details[open]").last
    new_activity.get_by_label("Activité", exact=True).fill("Préparer la table")
    new_activity.get_by_label("Durée (secondes)", exact=True).fill("25")
    new_activity.get_by_role("button", name="Ajouter l’activité").click()
    saved_activity = page.locator("details[open]").last
    saved_activity.get_by_role("button", name="Monter Préparer la table").click()
    saved_activity.get_by_label("Activité", exact=True).fill("Mettre la table")
    saved_activity.get_by_role("button", name="Enregistrer l’activité").click()
    page.get_by_role("button", name="Mettre la table", exact=True).click()
    expect(page.locator(".timer-number")).to_have_text("00:25")
    saved_activity.get_by_role("button", name="Supprimer Mettre la table").click()
    page.get_by_role("dialog").get_by_role("button", name="Supprimer").click()
    expect(page.get_by_role("button", name="Mettre la table", exact=True)).to_have_count(0)


def routines(page, base):
    page_at(page, base, "tools/routines/index.html")
    page.get_by_role("button", name="Routine du matin", exact=True).click()
    expect(page.locator(".current-card")).to_contain_text("Me lever")
    expect(page.locator(".timer-number")).to_have_count(0)
    page.get_by_role("button", name="Étape terminée").click()
    expect(page.locator(".timer-number")).to_have_text("15:00")
    page.get_by_role("button", name="Étape terminée").click()
    page.get_by_role("button", name="Étape terminée").click()
    expect(page.locator(".timer-number")).to_have_text("10:00")
    page.get_by_text("Réglages des routines pour les parents").click()
    page.get_by_text("Nouvelle routine", exact=True).click()
    page.get_by_label("Nom de la nouvelle routine").fill("Mon goûter")
    page.get_by_role("button", name="Créer la routine").click()
    routine = page.locator("details[open]").filter(has=page.locator("summary", has_text="Mon goûter")).last
    routine.get_by_text("Nouvelle étape", exact=True).click()
    new_step = routine.locator("details[open]").last
    new_step.get_by_label("Texte de l’étape").fill("Prendre une pomme")
    new_step.get_by_label("Image personnelle", exact=False).set_input_files(ROOT / "docs/assets/icons/icon-192.png")
    new_step.get_by_role("button", name="Ajouter l’étape").click()
    edited_step = routine.locator("details[open]").last
    save_step = edited_step.get_by_role("button", name="Enregistrer l’étape")
    expect(save_step).to_be_visible()
    edited_step.get_by_label("Texte de l’étape").fill("Préparer une pomme")
    save_step.click()
    expect(routine.locator("summary", has_text="Préparer une pomme")).to_be_visible()
    routine.get_by_role("link", name="Régler les minuteurs de cette routine").click()
    expect(page.locator("h1")).to_have_text("Minuteurs des routines")
    page.get_by_role("group", name="Préparer une pomme").get_by_label("Secondes").fill("2")
    expect(page.get_by_label("Jouer un bip doux en fin de minuteur")).to_be_checked()
    page.get_by_role("button", name="Enregistrer les durées").click()
    page.get_by_role("link", name="Revenir aux routines").click()
    page.get_by_role("button", name="Mon goûter", exact=True).click()
    expect(page.locator(".current-card").get_by_text("Préparer une pomme", exact=True)).to_be_visible()
    expect(page.locator(".current-card img")).to_have_count(1)
    page.get_by_role("button", name="Démarrer", exact=True).click()
    page.wait_for_function("window.routineSoundReady")
    page.clock.fast_forward(2500)
    expect(page.get_by_text("Temps écoulé.")).to_be_visible()
    assert page.evaluate("window.beeps") == 1
    page.get_by_role("button", name="Étape terminée").click()
    expect(page.get_by_text("Routine terminée", exact=True)).to_be_visible()
    page.get_by_role("link", name="Régler les minuteurs des routines").click()
    page.get_by_label("Jouer un bip doux en fin de minuteur").uncheck()
    page.get_by_role("button", name="Enregistrer les durées").click()
    page.get_by_role("link", name="Revenir aux routines").click()
    page.get_by_role("button", name="Mon goûter", exact=True).click()
    page.get_by_role("button", name="Démarrer", exact=True).click()
    page.clock.fast_forward(2500)
    expect(page.get_by_text("Temps écoulé.")).to_be_visible()
    assert page.evaluate("window.beeps") == 0


def cards_and_preferences(page, base):
    page_at(page, base, "tools/now-next/index.html")
    page.get_by_role("button", name="Passer à la suivante").click()
    expect(page.locator(".current-card")).to_contain_text("Faire une pause")
    expect(page.locator(".next-card")).to_contain_text("Aucune activité prévue")
    page.reload()
    expect(page.locator(".current-card")).to_contain_text("Faire une pause")
    page.get_by_text("Réglages des cartes pour les parents").click()
    page.get_by_label("Texte de l’activité suivante").fill("Boire un verre d’eau")
    page.get_by_label("Durée facultative (secondes)").fill("2")
    page.get_by_role("button", name="Enregistrer", exact=True).click()
    expect(page.locator(".next-card")).to_contain_text("Boire un verre d’eau")
    expect(page.locator(".current-card .timer-number")).to_have_text("00:02")

    page_at(page, base, "tools/emotions/index.html")
    before = page.evaluate("JSON.stringify(localStorage)")
    page.get_by_role("button", name="J’ai besoin d’aide.", exact=True).click()
    expect(page.get_by_role("dialog")).to_contain_text("J’ai besoin d’aide.")
    page.get_by_role("button", name="Revenir aux cartes").click()
    assert before == page.evaluate("JSON.stringify(localStorage)")
    page.get_by_text("Réglages des cartes pour les parents").click()
    page.get_by_text("Nouvelle carte", exact=True).click()
    page.locator("details[open]").last.get_by_label("Texte de la carte").fill("J’ai besoin d’eau.")
    page.get_by_role("button", name="Ajouter la carte").click()
    page.reload()
    expect(page.get_by_role("button", name="J’ai besoin d’eau.", exact=True)).to_be_visible()

    page_at(page, base, "outils.html#reglages")
    page.get_by_label("Couper tous les sons").check()
    exported = download_file(page, page.get_by_role("button", name="Exporter les réglages"), "lorautisme-reglages.json")
    payload = json.loads(exported)
    assert payload["version"] == 2
    settings = payload["settings"]
    assert settings["visuals"]["day"]["cards"][0]["time"] == "16:30"
    assert settings["settings"]["mute"] is True
    assert settings["routines"]["routines"][-1]["label"] == "Mon goûter"
    page.get_by_role("button", name="Effacer les réglages").click()
    page.get_by_role("dialog").get_by_role("button", name="Effacer les réglages").click()
    expect(page.get_by_text("Réglages locaux effacés.")).to_be_visible()
    expect(page.get_by_label("Couper tous les sons")).not_to_be_checked()
    page.get_by_label("Fichier de réglages JSON").set_input_files({
        "name": "reglages.json", "mimeType": "application/json", "buffer": exported})
    page.get_by_role("button", name="Importer les réglages").click()
    page.get_by_role("dialog").get_by_role("button", name="Importer").click()
    expect(page.get_by_label("Couper tous les sons")).to_be_checked()

    payload["version"] = 1
    settings.pop("visuals")
    settings["routines"].pop("timersVersion")
    settings["routines"].pop("timerSound")
    settings["routines"]["routines"][0]["steps"][1]["duration"] = None
    legacy = json.dumps(payload).encode()
    page.get_by_label("Fichier de réglages JSON").set_input_files({
        "name": "anciens-reglages.json", "mimeType": "application/json", "buffer": legacy})
    page.get_by_role("button", name="Importer les réglages").click()
    page.get_by_role("dialog").get_by_role("button", name="Importer").click()
    expect(page.get_by_text("Réglages importés.")).to_be_visible()
    migrated = json.loads(download_file(page, page.get_by_role("button", name="Exporter les réglages"), "lorautisme-reglages.json"))
    assert migrated["settings"]["routines"]["routines"][0]["steps"][1]["duration"] == 900
    assert migrated["settings"]["routines"]["routines"][-1]["steps"][0]["duration"] == 2


def visual_tools(page, base):
    page_at(page, base, "tools/frise/index.html")
    page.get_by_label("Titre de la frise").fill("Routine avant l’école")
    page.get_by_role("searchbox").fill("petit-dejeuner")
    page.get_by_role("button", name="Ajouter « Petit-déjeuner »", exact=True).click()
    page.get_by_role("searchbox").fill("habiller")
    page.get_by_role("button", name="Ajouter « S’habiller »", exact=True).click()
    page.get_by_role("button", name="Avancer « S’habiller »", exact=True).click()
    expect(page.locator(".visual-card-body p")).to_have_text(["S’habiller", "Petit-déjeuner"])
    page.get_by_role("button", name="Modifier « S’habiller »", exact=True).click()
    dialog = page.get_by_role("dialog")
    dialog.get_by_label("Texte de la carte").fill("Mettre mes vêtements")
    dialog.get_by_role("button", name="Enregistrer", exact=True).click()
    page.reload()
    expect(page.locator(".visual-card-body p")).to_have_text(["Mettre mes vêtements", "Petit-déjeuner"])
    preview = page.get_by_role("region", name="Support visuel")
    expect(preview.get_by_role("link", name="CC BY-NC-SA 4.0")).to_be_visible()
    png = download_file(page, page.get_by_role("button", name="Télécharger le PNG"), "routine-avant-l-ecole.png")
    assert png.startswith(bytes.fromhex("89504e470d0a1a0a"))
    page.evaluate("window.print = () => { window.printRequested = true; }")
    page.get_by_role("button", name="Imprimer / Enregistrer en PDF", exact=True).click()
    page.wait_for_function("window.printRequested")
    page.emulate_media(media="print")
    expect(page.locator("#site-header")).to_be_hidden()
    expect(preview.get_by_role("heading", name="Routine avant l’école")).to_be_visible()
    expect(preview.get_by_role("link", name="CC BY-NC-SA 4.0")).to_be_visible()
    assert page.pdf(prefer_css_page_size=True).startswith(b"%PDF")
    page.emulate_media(media="screen")

    page_at(page, base, "tools/planning/index.html")
    page.get_by_label("Moment de la journée").select_option("afternoon")
    page.get_by_role("searchbox").fill("goûter")
    page.get_by_role("button", name="Ajouter « Prendre le goûter »", exact=True).click()
    page.get_by_role("button", name="Modifier « Prendre le goûter »", exact=True).click()
    dialog = page.get_by_role("dialog")
    dialog.get_by_label("Heure facultative").fill("16:30")
    dialog.get_by_role("button", name="Enregistrer", exact=True).click()
    page.reload()
    section = page.get_by_role("region", name="Après-midi")
    expect(section).to_contain_text("16 h 30")
    expect(section).to_contain_text("Prendre le goûter")

    page_at(page, base, "tools/scenarios/index.html")
    expect(page.get_by_role("heading", name="Aller chez le médecin")).to_be_visible()
    page.get_by_role("button", name="Sortie scolaire", exact=True).click()
    expect(page.get_by_role("heading", name="Sortie scolaire")).to_be_visible()
    expect(page.locator(".visual-card")).to_have_count(7)
    page.get_by_role("button", name="Adapter dans ma frise").click()
    page.get_by_role("dialog").get_by_role("button", name="Remplacer ma frise").click()
    expect(page.get_by_role("heading", name="Sortie scolaire")).to_be_visible()
    expect(page.locator(".visual-card")).to_have_count(7)
    page.get_by_role("button", name="Retirer « Je prépare mon sac pour la sortie. »").click()
    expect(page.locator(".visual-card")).to_have_count(6)


def julie_and_press(page, base):
    page_at(page, base, "")
    expect(page.locator("h1")).to_have_text("Parce que personne ne devrait être seul face à l'autisme")
    expect(page.locator(".hero-image img")).to_have_js_property("complete", True)
    assert page.locator(".hero-image img").evaluate("(img) => img.naturalWidth") == 1247
    page_at(page, base, "contact.html")
    expect(page.get_by_role("link", name="Envoyer un e-mail")).to_have_attribute("href", "mailto:lorautisme@gmail.com")
    expect(page.locator("main").get_by_role("link", name="Instagram")).to_have_attribute("href", "https://www.instagram.com/lorautisme/")
    expect(page.locator("main").get_by_role("link", name="Facebook")).to_be_visible()

    page_at(page, base, "presse.html")
    expect(page.locator("main article")).to_have_count(3)
    expect(page.get_by_text("Les outils de Julie dans un reportage")).to_be_visible()
    expect(page.get_by_role("link", name="Lire l’Agenda Seniors")).to_have_attribute("href", re.compile(r"^https://metz\.fr/"))

    page_at(page, base, "pictogrammes.html")
    expect(page.get_by_role("heading", name="Pictogrammes à télécharger")).to_be_visible()
    expect(page.locator("main article")).to_have_count(24)
    page.get_by_role("searchbox").fill("casque anti-bruit")
    expect(page.locator("main article")).to_have_count(1)
    picture = page.locator(".pictogram-tile img")
    expect(picture).to_have_attribute("src", re.compile(r"^data:image/png;base64,"))
    assert picture.evaluate("async im => { await im.decode(); return im.naturalWidth; }") > 0
    color = download_file(page, page.get_by_role("button", name="Télécharger « Casque anti-bruit » · Couleur"), "casque-anti-bruit.png")
    mono = download_file(page, page.get_by_role("button", name="Télécharger « Casque anti-bruit » · Noir et blanc"), "casque-anti-bruit-nb.png")
    assert color.startswith(bytes.fromhex("89504e470d0a1a0a")) and mono.startswith(bytes.fromhex("89504e470d0a1a0a"))
    assert color != mono

    page_at(page, base, "tools/scenarios/index.html")
    page.get_by_role("button", name="Je visite une caserne de pompiers", exact=True).click()
    expect(page.locator(".visual-card")).to_have_count(11)
    expect(page.locator(".visual-document").get_by_role("link", name="Album de Julie")).to_be_visible()

    page_at(page, base, "tools/emotions/index.html")
    joy = page.get_by_role("button", name="Je suis content.", exact=True)
    expect(joy.locator("img")).to_have_attribute("src", re.compile(r"^data:image/png;base64,"))
    joy.click()
    expect(page.get_by_role("dialog").locator("img")).to_have_attribute("src", re.compile(r"^data:image/png;base64,"))
    page.get_by_role("button", name="Revenir aux cartes").click()


def admin(page, base):
    page_at(page, base, "admin.html")
    page.get_by_label("Titre *", exact=True).fill("Atelier d’essai")
    page.get_by_label("Catégorie *", exact=True).fill("Ateliers")
    expect(page.get_by_label("Identifiant du lien *")).to_have_value("atelier-d-essai")
    page.get_by_label("Date de publication *", exact=True).fill("2026-11-28")
    page.get_by_label("Résumé *", exact=True).fill("Une actualité de test.")
    hostile = "<img src=x onerror=alert(1)>"
    page.get_by_label("Article complet *", exact=True).fill(hostile)
    page.get_by_role("button", name="Prévisualiser la saisie").click()
    expect(page.get_by_text(hostile, exact=True)).to_be_visible()
    assert page.locator('img[src="x"]').count() == 0
    page.get_by_role("button", name="Enregistrer dans la liste").click()
    expect(page.get_by_role("heading", name="Atelier d’essai", exact=True)).to_be_visible()
    content = download_file(page, page.get_by_role("button", name="Exporter le fichier JSON"), "news.json")
    assert json.loads(content)[-1]["id"] == "atelier-d-essai"
    page.get_by_role("button", name="Supprimer Atelier d’essai").click()
    page.get_by_role("dialog").get_by_role("button", name="Supprimer").click()
    expect(page.get_by_role("heading", name="Atelier d’essai", exact=True)).to_have_count(0)
    malicious = json.loads(content)
    malicious[-1]["url"] = "javascript:alert(1)"
    bad = json.dumps(malicious).encode()
    upload = page.get_by_label("Importer un fichier JSON existant")
    upload.set_input_files({"name": "news.json", "mimeType": "application/json", "buffer": bad})
    page.get_by_role("button", name="Importer le fichier").click()
    expect(page.get_by_role("status")).to_contain_text("Lien complémentaire invalide")
    upload.set_input_files({"name": "news.json", "mimeType": "application/json", "buffer": content})
    page.get_by_role("button", name="Importer le fichier").click()
    page.get_by_role("dialog").get_by_role("button", name="Importer").click()
    expect(page.get_by_role("heading", name="Atelier d’essai", exact=True)).to_be_visible()
    download_file(page, page.get_by_role("button", name="Exporter le fichier JSON"), "news.json")

    page.get_by_label("Type de contenu").select_option("events")
    page.get_by_label("Titre *", exact=True).fill("Essai été")
    page.get_by_label("Catégorie *", exact=True).fill("Ateliers")
    page.get_by_label("Description *", exact=True).fill("Un événement de test.")
    page.get_by_label("Date début", exact=True).fill("2027-07-03")
    page.get_by_label("Heure début", exact=False).fill("14:00")
    page.get_by_role("button", name="Enregistrer dans la liste").click()
    events = download_file(page, page.get_by_role("button", name="Exporter le fichier JSON"), "events.json")
    assert json.loads(events)[-1]["start"] == "2027-07-03T14:00+02:00"

    page.get_by_label("Type de contenu").select_option("resources")
    page.get_by_role("button", name="Modifier Ma fiche routine à imprimer").click()
    page.get_by_label("Titre *", exact=True).fill("Fiche routine adaptée")
    page.get_by_role("button", name="Enregistrer dans la liste").click()
    resources = download_file(page, page.get_by_role("button", name="Exporter le fichier JSON"), "resources.json")
    assert next(item for item in json.loads(resources) if item["id"] == "fiche-routine")["title"] == "Fiche routine adaptée"


def offline(context, page, base):
    page_at(page, base, "")
    page.wait_for_function("navigator.serviceWorker.controller !== null")
    session = context.new_cdp_session(page)
    assert not session.send("Page.getInstallabilityErrors")["installabilityErrors"]
    manifest = context.request.get(base + "manifest.webmanifest").json()
    assert manifest["scope"] == "./" and manifest["start_url"] == "./outils.html"
    assert {icon["sizes"] for icon in manifest["icons"]} == {"192x192", "512x512"}
    context.set_offline(True)
    try:
        for route in ["outils.html", *(route for route in ROUTES if route.startswith("tools/"))]:
            page_at(page, base, route)
        page_at(page, base, "tools/frise/index.html")
        page.get_by_role("searchbox").fill("petit-dejeuner")
        page.get_by_role("button", name="Ajouter « Petit-déjeuner »", exact=True).click()
        image = page.locator(".visual-document img")
        expect(image).to_have_js_property("complete", True)
        assert image.evaluate("(image) => image.naturalWidth") > 0
        download_file(page, page.get_by_role("button", name="Télécharger le PNG"), "ma-frise.png")
        page_at(page, base, "pictogrammes.html")
        page.get_by_role("searchbox").fill("Casque anti-bruit")
        download_file(page, page.get_by_role("button", name="Télécharger « Casque anti-bruit » · Noir et blanc"), "casque-anti-bruit-nb.png")
        page_at(page, base, "tools/emotions/index.html")
        page.get_by_role("button", name="Je suis content.", exact=True).click()
        expect(page.get_by_role("dialog").locator("img")).to_have_attribute("src", re.compile(r"^data:image/png;base64,"))
        page_at(page, base, "outils.html#reglages")
        download_file(page, page.get_by_role("button", name="Exporter les réglages"), "lorautisme-reglages.json")
        page_at(page, base, "article.html?id=cine-relax-decembre")
    finally:
        context.set_offline(False)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--url", default="http://127.0.0.1:8000/")
    parser.add_argument("--channel", help="e.g. chrome or msedge for an installed browser")
    parser.add_argument("--axe", type=Path, help="Optional local path to axe.min.js")
    parser.add_argument("--captures", type=Path)
    parser.add_argument("--functional-only", action="store_true")
    args = parser.parse_args()
    base = args.url.rstrip("/") + "/"
    if args.captures:
        args.captures.mkdir(parents=True, exist_ok=True)
    errors = []
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(channel=args.channel)
        if not args.functional_only:
            mobility(browser, base, args.captures, args.axe, errors)
        context = browser.new_context(locale="fr-FR", timezone_id="Europe/Paris", accept_downloads=True)
        context.add_init_script("""
            window.beeps = 0;
            const start = OscillatorNode.prototype.start;
            OscillatorNode.prototype.start = function (...args) {
              window.beeps++;
              return start.apply(this, args);
            };
            const resume = AudioContext.prototype.resume;
            AudioContext.prototype.resume = function () {
              return resume.call(this).then(() => { window.routineSoundReady = true; });
            };
        """)
        page = context.new_page()
        page.on("pageerror", lambda error: errors.append(str(error)))
        page.on("console", lambda message: errors.append(message.text) if message.type == "error" else None)
        page.clock.install(time=DEMO_DATE)
        for test in [editorial, timer, routines, visual_tools, cards_and_preferences, julie_and_press, admin]:
            test(page, base)
            print(test.__name__ + " OK", flush=True)
        context.close()
        browser.close()
        with TemporaryDirectory(prefix="lorautisme-chromium-") as profile:
            cold_context = playwright.chromium.launch_persistent_context(
                profile, channel=args.channel, locale="fr-FR", timezone_id="Europe/Paris")
            cold_page = cold_context.pages[0]
            cold_page.on("pageerror", lambda error: errors.append(str(error)))
            offline(cold_context, cold_page, base)
            print("Hors connexion après une seule visite et manifeste installable OK", flush=True)
            cold_context.close()
        assert not errors, errors
    print("Aucune erreur JavaScript détectée.", flush=True)


if __name__ == "__main__":
    main()
