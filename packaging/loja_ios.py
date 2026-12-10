"""Ficha da App Store (iOS) do Space Trader Classic pela API (idempotente).

Usa o cliente da API do amato-mac-kit (~/Developer/amato-mac-kit/loja/amatoloja/asc.py).
Uso: python3 -I packaging/loja_ios.py ficha|preco|screenshots|build|estado
submeter: envia a versão à revisão (só com o OK dele). cancelar: tira da fila.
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
REVIEW_NOTES = ("No login needed. Tap \"New Game\", choose a name and difficulty, then use the bottom tabs: "
                "Trade to buy and sell cargo at the current system, Chart to pick a destination and Warp. "
                "Encounters with ships happen during travel.\n\n"
                "This is a port of Space Trader 1.2.2 (GPL v2) by Pieter Spronck, published with his permission "
                "(e-mail of Dec 7, 2026, available on request). All artwork is original.")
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


def estado():
    v = versao()
    print("versão", v["attributes"]["versionString"], v["attributes"]["appStoreState"], v["attributes"].get("releaseType"))
    for b in ok(req(f"/v1/builds?filter[app]={APP}&limit=10"), "builds")["data"]:
        print("  build", b["attributes"]["version"], b["attributes"]["processingState"])


if __name__ == "__main__":
    {"ficha": ficha, "preco": preco, "screenshots": screenshots, "build": build, "submeter": submeter, "cancelar": cancelar, "estado": estado}[sys.argv[1]]()
