"""Ficha da App Store (iOS) do Space Trader Classic pela API (idempotente).

Usa o cliente da API do amato-mac-kit (~/Developer/amato-mac-kit/loja/amatoloja/asc.py).
Uso: python3 -I packaging/loja_ios.py ficha|preco|screenshots|build|estado
submeter: envia a versão à revisão (só com o OK dele). cancelar: tira da fila. reenviar: depois de responder a uma recusa.
liberar: põe à venda a versão aprovada (liberação manual; recusa se não estiver PENDING_DEVELOPER_RELEASE).
"""
import glob
import hashlib
import json
import os
import sys
import urllib.request

sys.path.insert(0, os.path.expanduser("~/Developer/amato-mac-kit/loja"))
from amatoloja.asc import req  # noqa: E402

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
APP = "6844763861"
VERSAO = "1.0.0"
BUILD = "4"
PLAT = "IOS"

DESCRICAO = """Space Trader Classic brings Space Trader 1.2.2, the legendary trading and space adventure game created by Pieter Spronck for Palm OS, to the iPhone, with his permission.

Start with a tiny Gnat, a few credits and a galaxy of 120 star systems. Every system has its own technology level, government, resources and prices. Buy goods where they are cheap, sell them where they are in demand, and slowly build a fortune.

• Trade 10 commodities across a randomly generated galaxy
• Upgrade to 10 ship types with weapons, shields and gadgets
• Hire mercenaries and improve your pilot, fighter, trader and engineer skills
• Meet traders, pirates, police and legendary captains in space
• Follow quests: the Dragonfly, the Space Monster, the Scarab, the Alien Artifact and more
• Take loans, buy insurance, read the local newspaper
• Five difficulty levels and a high-score table
• No ads, no in-app purchases, no account, no tracking: the game runs entirely on your device

All ship and planet artwork is new. Space Trader is free software, released under the GNU General Public License v2. Original game © 2000–2005 Pieter Spronck. Source code of this version: github.com/alexandreamato/spacetrader"""

TEXTO = {
    "name": "Space Trader Classic",
    "subtitle": "Trade, fight and explore space",
    "promotionalText": "The classic Palm OS trading game, rebuilt for iPhone. Buy low, sell high, and survive pirates, police and space monsters.",
    "description": DESCRICAO,
    "keywords": "trading,trader,space,palm,classic,retro,strategy,merchant,pirates,rpg,galaxy,sci-fi,offline,elite",
}
TEXTO["keywords"] = TEXTO["keywords"].replace(",elite", "")  # marca de terceiros: fora
SUPPORT_URL = "https://bio.amato.io/spacetrader"
PRIVACY_URL = "https://bio.amato.io/spacetrader-privacidade"
COPYRIGHT = "2026 Alexandre Amato. Original game © 2000–2005 Pieter Spronck"
CATEGORIAS = ("GAMES", "GAMES_STRATEGY", "GAMES_SIMULATION")
# Informações pedidas pela Apple na recusa 2.1 Information Needed (09/12/2026); ver resposta-apple-2.1.md
REVIEW_NOTES = '1. Screen recording\nA screen recording (sent in the App Review reply of Dec 10, 2026) was made on an iPhone running the latest iOS. It starts on the Home Screen, launches the app and shows the typical flow: the title screen, buying cargo, the short-range chart, the settings, the ship screen, travelling to another system with a pirate and a police encounter on the way, selling cargo at the destination, and the About & How to Play screen. The app has no accounts, no login, no user-generated content and no paid content.\n\n2. Purpose and audience\nSpace Trader Classic is a single-player strategy game: a port of Space Trader 1.2.2, a well-known trading and space adventure game for Palm OS. The player trades goods between 120 star systems, upgrades a ship, fights or avoids pirates and police, and completes quests. It is aimed at players of classic trading and strategy games, including people who played the original on Palm devices. It is free, with no ads and no purchases.\n\n3. How to use it\nNo login or setup is needed. Tap "New Game", enter a commander name, choose a difficulty and distribute skill points, then tap "Start Game". Use the bottom tabs: System (the current planet, news, bank, shipyard), Trade (buy and sell cargo), Chart (select a destination system and tap Warp), Ship and Status. Encounters with other ships happen automatically during travel. "How to play" in the About screen explains the rules.\n\n4. External services\nNone. The game runs entirely on the device, makes no network connections and uses no third-party services, SDKs, analytics, authentication, payment or AI services. The game is saved locally on the device.\n\n5. Regional differences\nNone. The app works the same way in every region where it is offered. The interface is in English.\n\n6. Third-party material\nThe game is a port of Space Trader by Pieter Spronck, released under the GNU General Public License v2. Mr. Spronck gave written permission for this iPhone port, for the name "Space Trader Classic" and for an exception to the GPL allowing distribution through the App Store (e-mail of December 7, 2026; PDF sent in the App Review reply of Dec 10, 2026). The exception is printed at the top of the LICENSE file and in the app\'s About screen, and the full source code of this version is public at github.com/alexandreamato/spacetrader. All ship and planet artwork is original and was made for this version; no artwork from the Palm game is used.\n\n7. In-App Purchase\nNone. The app is free and has no in-app purchases or subscriptions.'
# Contato da revisão fica fora do git (repositório público): packaging/contato.json, com
# contactFirstName, contactLastName, contactPhone e contactEmail.
CONTATO = dict(json.load(open(os.path.join(RAIZ, "packaging", "contato.json"))), demoAccountRequired=False)
IDADE = {
    "advertising": False, "alcoholTobaccoOrDrugUseOrReferences": "NONE", "contests": "NONE",
    "gambling": False, "gamblingSimulated": "NONE", "gunsOrOtherWeapons": "NONE",
    "healthOrWellnessTopics": False, "lootBox": False,
    "medicalOrTreatmentInformation": "NONE", "messagingAndChat": False,
    "parentalControls": False, "profanityOrCrudeHumor": "NONE", "ageAssurance": False,
    "sexualContentGraphicAndNudity": "NONE", "sexualContentOrNudity": "NONE",
    "horrorOrFearThemes": "NONE", "matureOrSuggestiveThemes": "NONE",
    "unrestrictedWebAccess": False, "userGeneratedContent": False,
    # combate entre naves, descrito em texto
    "violenceCartoonOrFantasy": "INFREQUENT_OR_MILD",
    "violenceRealisticProlongedGraphicOrSadistic": "NONE",
    "violenceRealistic": "NONE", "datingAndRelationships": False, "sharedLocation": False,
    "socialMedia": False}


def ok(r, onde):
    if isinstance(r, dict) and "HTTP" in r:
        raise SystemExit(f"{onde}: HTTP {r['HTTP']}\n{r['body']}")
    return r


def versao():
    vs = ok(req(f"/v1/apps/{APP}/appStoreVersions?filter[platform]={PLAT}&limit=50"), "versões")["data"]
    v = next((x for x in vs if x["attributes"]["versionString"] == VERSAO), None)
    if not v:
        v = next(x for x in vs if x["attributes"]["appStoreState"] == "PREPARE_FOR_SUBMISSION")
    return v


def ficha():
    v = versao()
    vid = v["id"]
    # Liberação manual: o repositório tem de estar público antes da venda (GPL).
    ok(req(f"/v1/appStoreVersions/{vid}", "PATCH", {"data": {"type": "appStoreVersions", "id": vid, "attributes": {
        "versionString": VERSAO, "copyright": COPYRIGHT, "releaseType": "MANUAL"}}}), "versão")
    locs = {l["attributes"]["locale"]: l["id"] for l in ok(req(
        f"/v1/appStoreVersions/{vid}/appStoreVersionLocalizations"), "locs")["data"]}
    attrs = {k: TEXTO[k] for k in ("description", "keywords", "promotionalText")}
    attrs["supportUrl"] = SUPPORT_URL
    if "en-US" in locs:
        ok(req(f"/v1/appStoreVersionLocalizations/{locs['en-US']}", "PATCH", {"data": {
            "type": "appStoreVersionLocalizations", "id": locs["en-US"], "attributes": attrs}}), "texto")
    else:
        ok(req("/v1/appStoreVersionLocalizations", "POST", {"data": {
            "type": "appStoreVersionLocalizations", "attributes": {"locale": "en-US", **attrs},
            "relationships": {"appStoreVersion": {"data": {"type": "appStoreVersions", "id": vid}}}}}), "texto")
    print("texto da versão")

    info = next(i for i in ok(req(f"/v1/apps/{APP}/appInfos"), "appInfos")["data"]
                if i["attributes"]["appStoreState"] != "READY_FOR_SALE")
    iid = info["id"]
    il = {l["attributes"]["locale"]: l["id"] for l in ok(req(f"/v1/appInfos/{iid}/appInfoLocalizations"), "il")["data"]}
    ok(req(f"/v1/appInfoLocalizations/{il['en-US']}", "PATCH", {"data": {"type": "appInfoLocalizations", "id": il["en-US"],
       "attributes": {"name": TEXTO["name"], "subtitle": TEXTO["subtitle"], "privacyPolicyUrl": PRIVACY_URL}}}), "info")
    print("nome, subtítulo, privacidade")

    cat, sub1, cat2 = CATEGORIAS
    ok(req(f"/v1/appInfos/{iid}", "PATCH", {"data": {"type": "appInfos", "id": iid, "relationships": {
        "primaryCategory": {"data": {"type": "appCategories", "id": cat}},
        "primarySubcategoryOne": {"data": {"type": "appCategories", "id": sub1}},
        "primarySubcategoryTwo": {"data": {"type": "appCategories", "id": cat2}}}}}), "categorias")
    print("categorias")

    # Usa conteúdo de terceiros (o jogo do Spronck), com permissão dele.
    ok(req(f"/v1/apps/{APP}", "PATCH", {"data": {"type": "apps", "id": APP, "attributes": {
        "contentRightsDeclaration": "USES_THIRD_PARTY_CONTENT"}}}), "direitos")
    decl = ok(req(f"/v1/appInfos/{iid}/ageRatingDeclaration"), "idade")["data"]
    ok(req(f"/v1/ageRatingDeclarations/{decl['id']}", "PATCH", {"data": {
        "type": "ageRatingDeclarations", "id": decl["id"], "attributes": IDADE}}), "idade")
    print("idade, direitos")

    contato = {**CONTATO, "notes": REVIEW_NOTES}
    rd = req(f"/v1/appStoreVersions/{vid}/appStoreReviewDetail")
    if rd.get("data"):
        ok(req(f"/v1/appStoreReviewDetails/{rd['data']['id']}", "PATCH", {"data": {
            "type": "appStoreReviewDetails", "id": rd["data"]["id"], "attributes": contato}}), "revisão")
    else:
        ok(req("/v1/appStoreReviewDetails", "POST", {"data": {"type": "appStoreReviewDetails", "attributes": contato,
           "relationships": {"appStoreVersion": {"data": {"type": "appStoreVersions", "id": vid}}}}}), "revisão")
    print("notas ao revisor")


def preco():
    pontos = ok(req(f"/v1/apps/{APP}/appPricePoints?filter[territory]=USA&limit=10"), "preços")["data"]
    gratis = next(p for p in pontos if float(p["attributes"]["customerPrice"]) == 0)
    ok(req("/v1/appPriceSchedules", "POST", {
        "data": {"type": "appPriceSchedules", "relationships": {
            "app": {"data": {"type": "apps", "id": APP}},
            "baseTerritory": {"data": {"type": "territories", "id": "USA"}},
            "manualPrices": {"data": [{"type": "appPrices", "id": "${p}"}]}}},
        "included": [{"type": "appPrices", "id": "${p}", "attributes": {"startDate": None},
                      "relationships": {"appPricePoint": {"data": {"type": "appPricePoints", "id": gratis["id"]}}}}]}), "preço")
    print("preço: grátis")
    if req(f"/v1/apps/{APP}/appAvailabilityV2").get("data"):
        print("disponibilidade já definida")
        return
    ts = ok(req("/v1/territories?limit=200"), "territórios")["data"]
    ok(req("/v2/appAvailabilities", "POST", {
        "data": {"type": "appAvailabilities", "attributes": {"availableInNewTerritories": True},
                 "relationships": {"app": {"data": {"type": "apps", "id": APP}},
                                   "territoryAvailabilities": {"data": [
                                       {"type": "territoryAvailabilities", "id": "${%s}" % t["id"]} for t in ts]}}},
        "included": [{"type": "territoryAvailabilities", "id": "${%s}" % t["id"], "attributes": {"available": True},
                      "relationships": {"territory": {"data": {"type": "territories", "id": t["id"]}}}} for t in ts]}),
       "disponibilidade")
    print(f"disponível em {len(ts)} países")


def enviar(set_id, caminho):
    dados = open(caminho, "rb").read()
    r = ok(req("/v1/appScreenshots", "POST", {"data": {"type": "appScreenshots",
           "attributes": {"fileName": os.path.basename(caminho), "fileSize": len(dados)},
           "relationships": {"appScreenshotSet": {"data": {"type": "appScreenshotSets", "id": set_id}}}}}), caminho)["data"]
    for op in r["attributes"]["uploadOperations"]:
        u = urllib.request.Request(op["url"], data=dados[op["offset"]:op["offset"] + op["length"]], method=op["method"],
                                   headers={h["name"]: h["value"] for h in op["requestHeaders"]})
        urllib.request.urlopen(u).read()
    ok(req(f"/v1/appScreenshots/{r['id']}", "PATCH", {"data": {"type": "appScreenshots", "id": r["id"],
       "attributes": {"uploaded": True, "sourceFileChecksum": hashlib.md5(dados).hexdigest()}}}), caminho)


def screenshots():
    arquivos = sorted(glob.glob(os.path.join(RAIZ, "packaging/screenshots/iphone/*.png")))
    assert 1 <= len(arquivos) <= 10, arquivos
    vid = versao()["id"]
    loc = next(l["id"] for l in ok(req(f"/v1/appStoreVersions/{vid}/appStoreVersionLocalizations"), "locs")["data"]
               if l["attributes"]["locale"] == "en-US")
    sets = ok(req(f"/v1/appStoreVersionLocalizations/{loc}/appScreenshotSets"), "sets")["data"]
    alvo = next((s for s in sets if s["attributes"]["screenshotDisplayType"] == "APP_IPHONE_67"), None)
    if alvo:
        for s in ok(req(f"/v1/appScreenshotSets/{alvo['id']}/appScreenshots"), "shots")["data"]:
            ok(req(f"/v1/appScreenshots/{s['id']}", "DELETE"), "apagar")
    else:
        alvo = ok(req("/v1/appScreenshotSets", "POST", {"data": {"type": "appScreenshotSets",
                  "attributes": {"screenshotDisplayType": "APP_IPHONE_67"},
                  "relationships": {"appStoreVersionLocalization": {"data": {
                      "type": "appStoreVersionLocalizations", "id": loc}}}}}), "set")["data"]
    for a in arquivos:
        enviar(alvo["id"], a)
    print(f"{len(arquivos)} capturas (iPhone 6,9\")")


def build():
    bs = ok(req(f"/v1/builds?filter[app]={APP}&filter[version]={BUILD}&filter[preReleaseVersion.platform]={PLAT}"), "builds")["data"]
    if not bs:
        raise SystemExit(f"build {BUILD} ainda não apareceu (processando)")
    b = bs[0]
    print("build", BUILD, b["attributes"]["processingState"])
    if b["attributes"]["processingState"] != "VALID":
        raise SystemExit("aguardar o processamento")
    vid = versao()["id"]
    ok(req(f"/v1/appStoreVersions/{vid}/relationships/build", "PATCH",
           {"data": {"type": "builds", "id": b["id"]}}), "anexar build")
    print("build anexada à versão", VERSAO)


def submeter():
    v = versao()
    if v["attributes"]["appStoreState"] not in ("PREPARE_FOR_SUBMISSION", "DEVELOPER_REJECTED"):
        raise SystemExit("versão em " + v["attributes"]["appStoreState"])
    subs = ok(req(f"/v1/reviewSubmissions?filter[app]={APP}&filter[platform]={PLAT}&filter[state]=READY_FOR_REVIEW"), "subs")["data"]
    sub = subs[0] if subs else ok(req("/v1/reviewSubmissions", "POST", {"data": {"type": "reviewSubmissions",
        "attributes": {"platform": PLAT}, "relationships": {"app": {"data": {"type": "apps", "id": APP}}}}}), "submissão")["data"]
    itens = ok(req(f"/v1/reviewSubmissions/{sub['id']}/items"), "itens")["data"]
    if not itens:
        ok(req("/v1/reviewSubmissionItems", "POST", {"data": {"type": "reviewSubmissionItems", "relationships": {
            "reviewSubmission": {"data": {"type": "reviewSubmissions", "id": sub["id"]}},
            "appStoreVersion": {"data": {"type": "appStoreVersions", "id": v["id"]}}}}}), "item")
    r = ok(req(f"/v1/reviewSubmissions/{sub['id']}", "PATCH", {"data": {"type": "reviewSubmissions", "id": sub["id"],
        "attributes": {"submitted": True}}}), "enviar")["data"]
    print("submissão", sub["id"], r["attributes"]["state"])


def cancelar():
    """Tira a versão da fila de revisão (para trocar a build)."""
    for st in ("WAITING_FOR_REVIEW", "IN_REVIEW", "UNRESOLVED_ISSUES"):
        for sub in ok(req(f"/v1/reviewSubmissions?filter[app]={APP}&filter[platform]={PLAT}&filter[state]={st}"), "subs")["data"]:
            r = ok(req(f"/v1/reviewSubmissions/{sub['id']}", "PATCH", {"data": {"type": "reviewSubmissions",
                "id": sub["id"], "attributes": {"canceled": True}}}), "cancelar")["data"]
            print("submissão", sub["id"], r["attributes"]["state"])


def reenviar():
    """Reenvia após uma recusa respondida: marca o item como resolvido e reenvia o mesmo envio."""
    for sub in ok(req(f"/v1/reviewSubmissions?filter[app]={APP}&filter[platform]={PLAT}&filter[state]=UNRESOLVED_ISSUES"), "subs")["data"]:
        for it in ok(req(f"/v1/reviewSubmissions/{sub['id']}/items"), "itens")["data"]:
            ok(req(f"/v1/reviewSubmissionItems/{it['id']}", "PATCH", {"data": {"type": "reviewSubmissionItems",
                "id": it["id"], "attributes": {"resolved": True}}}), "resolver item")
        r = ok(req(f"/v1/reviewSubmissions/{sub['id']}", "PATCH", {"data": {"type": "reviewSubmissions",
            "id": sub["id"], "attributes": {"submitted": True}}}), "reenviar")["data"]
        print("submissão", sub["id"], r["attributes"]["state"])


def liberar():
    """Põe à venda a versão aprovada com liberação manual (só se estiver PENDING_DEVELOPER_RELEASE)."""
    v = versao()
    est = v["attributes"]["appStoreState"]
    if est != "PENDING_DEVELOPER_RELEASE":
        sys.exit(f"versão em {est}: só se libera em PENDING_DEVELOPER_RELEASE")
    ok(req("/v1/appStoreVersionReleaseRequests", "POST", {"data": {"type": "appStoreVersionReleaseRequests",
        "relationships": {"appStoreVersion": {"data": {"type": "appStoreVersions", "id": v["id"]}}}}}), "liberar")
    print("liberada:", v["attributes"]["versionString"], "→", versao()["attributes"]["appStoreState"])


def estado():
    v = versao()
    print("versão", v["attributes"]["versionString"], v["attributes"]["appStoreState"], v["attributes"].get("releaseType"))
    for b in ok(req(f"/v1/builds?filter[app]={APP}&limit=10"), "builds")["data"]:
        print("  build", b["attributes"]["version"], b["attributes"]["processingState"])


if __name__ == "__main__":
    {"ficha": ficha, "preco": preco, "screenshots": screenshots, "build": build, "submeter": submeter, "cancelar": cancelar, "reenviar": reenviar, "liberar": liberar, "estado": estado}[sys.argv[1]]()
