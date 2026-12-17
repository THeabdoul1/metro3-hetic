import os
import json
import requests

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from dotenv import load_dotenv

from pathlib import Path
from fastapi.staticfiles import StaticFiles
from fastapi.responses import RedirectResponse

# ==========================================
# 1. CONFIGURATION ET CLÉ API
# ==========================================

load_dotenv(Path(__file__).parent / ".env")

cle = os.getenv("PRIM_API_KEY")

if not cle:
    raise ValueError("Clé PRIM_API_KEY introuvable dans le fichier .env")


app = FastAPI(title="API Métro Ligne 3")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)


URL_PRIM = "https://prim.iledefrance-mobilites.fr/marketplace/stop-monitoring"

HEADERS = {
    "Accept": "application/json",
    "apikey": cle
}


# ==========================================
# 2. CHARGEMENT DES STATIONS DE LA LIGNE 3
# ==========================================

with open(Path(__file__).parent / "arrets-lignes.json", "r", encoding="utf-8") as fichier:
    donnees_arrets = json.load(fichier)


stations = {}

for arret in donnees_arrets:

    if arret.get("route_long_name") == "3" and arret.get("mode") == "Metro":

        nom = arret.get("stop_name")
        numero = arret.get("stop_id", "").split(":")[-1]

        if nom and numero:

            stations.setdefault(nom, [])

            if numero not in stations[nom]:
                stations[nom].append(numero)


# ==========================================
# 3. FONCTION DE RÉCUPÉRATION DES VALEURS
# ==========================================

def valeur(source, champ):

    donnee = source.get(champ)

    if isinstance(donnee, list) and donnee:
        donnee = donnee[0]

    if isinstance(donnee, dict):
        return donnee.get("value")

    return donnee


# ==========================================
# 4. ROUTE D'ACCUEIL
# ==========================================

@app.get("/")
def accueil():
    return RedirectResponse("/site/ecrans.html")


# ==========================================
# 5. RÉCUPÉRATION DES STATIONS
# ==========================================

@app.get("/api/stations")
def obtenir_stations():

    return {
        "stations": sorted(stations.keys())
    }


# ==========================================
# 6. RÉCUPÉRATION DES PASSAGES
# ==========================================

@app.get("/api/passages")
def obtenir_passages(station: str):

    if station not in stations:
        raise HTTPException(
            status_code=404,
            detail="Station introuvable"
        )

    passages = []

    for numero in stations[station]:

        reference = f"STIF:StopPoint:Q:{numero}:"

        try:

            reponse = requests.get(
                URL_PRIM,
                headers=HEADERS,
                params={"MonitoringRef": reference},
                timeout=20
            )

            reponse.raise_for_status()

            donnees = reponse.json()

            livraisons = (
                donnees.get("Siri", {})
                .get("ServiceDelivery", {})
                .get("StopMonitoringDelivery", [])
            )

            for livraison in livraisons:

                visites = livraison.get("MonitoredStopVisit", [])

                for visite in visites:

                    trajet = visite.get("MonitoredVehicleJourney", {})
                    appel = trajet.get("MonitoredCall", {})

                    passages.append({

                        "station": station,
                        "ligne": "3",

                        "destination": valeur(trajet, "DestinationName"),
                        "direction": valeur(trajet, "DirectionName"),

                        "heure_arrivee": appel.get("ExpectedArrivalTime"),
                        "heure_depart": appel.get("ExpectedDepartureTime"),

                        "statut": appel.get("DepartureStatus"),
                        "en_station": appel.get("VehicleAtStop")

                    })

        except requests.exceptions.RequestException as erreur:

            raise HTTPException(
                status_code=502,
                detail=f"Erreur lors de la communication avec PRIM : {erreur}"
            )

    passages.sort(
        key=lambda p: p["heure_arrivee"] or p["heure_depart"] or ""
    )

    return {

        "station": station,
        "nombre_passages": len(passages),
        "passages": passages

    }



# ==========================================
# 7. RÉCUPÉRATION DES PERTURBATIONS CIRCULATION
# ==========================================

@app.get("/api/trafic")
def obtenir_trafic():

    url_trafic = (
        "https://prim.iledefrance-mobilites.fr/marketplace/"
        "v2/navitia/line_reports/lines/"
        "line%3AIDFM%3AC01373/line_reports"
    )

    try:

        reponse = requests.get(
            url_trafic,
            headers=HEADERS,
            params={"count": 100},
            timeout=20
        )

        reponse.raise_for_status()

        donnees = reponse.json()

        perturbations = []
        doublons = set()

        # Mots-clés des incidents concernant la circulation
        mots_cles = [
            "ralenti",
            "ralentie",
            "signalisation",
            "interruption",
            "interrompu",
            "interrompue",
            "travaux",
            "trafic perturbé",
            "circulation perturbée",
            "circulation ralentie",
            "métro ralenti"
        ]

        for incident in donnees.get("disruptions", []):

            # Uniquement les perturbations actives
            if incident.get("status") != "active":
                continue

            messages = incident.get("messages", [])

            # Récupération de la description
            description = next(
                (
                    message.get("text")
                    for message in messages
                    if message.get("channel", {}).get("name") == "moteur"
                    and message.get("text")
                ),
                "Information trafic"
            )

            # Récupération du titre
            titre = next(
                (
                    message.get("text")
                    for message in messages
                    if message.get("channel", {}).get("name") in ["title", "titre"]
                    and message.get("text")
                ),
                "Perturbation de circulation"
            )

            # Nettoyage du texte HTML
            from html import unescape
            import re

            texte = unescape(
                re.sub(r"<[^>]*>", " ", titre + " " + description)
            ).lower()

            # Exclusion des incidents d'accessibilité
            exclusions = [
                "ascenseur",
                "escalator",
                "escalier mécanique"
            ]

            if any(mot in texte for mot in exclusions):
                continue

            # Conservation uniquement des incidents de circulation
            if not any(mot in texte for mot in mots_cles):
                continue

            # Suppression des doublons
            cle_doublon = (
                titre.strip().lower(),
                description.strip().lower()
            )

            if cle_doublon in doublons:
                continue

            doublons.add(cle_doublon)

            # Récupération des lieux concernés
            lieux = []

            for objet in incident.get("impacted_objects", []):

                point = objet.get("pt_object", {})
                nom = point.get("name")

                if nom and nom not in lieux:
                    lieux.append(nom)

            # Récupération des périodes
            periodes = incident.get("application_periods", [])

            debut = periodes[0].get("begin") if periodes else None
            fin = periodes[0].get("end") if periodes else None

            perturbations.append({

                "id": incident.get("id"),
                "titre": titre,
                "description": description,
                "statut": incident.get("status"),
                "cause": incident.get("cause"),
                "categorie": "Circulation",
                "gravite": incident.get("severity", {}).get("name"),
                "effet": incident.get("severity", {}).get("effect"),
                "lieux_concernes": lieux,
                "debut": debut,
                "fin": fin

            })

        return {

            "ligne": "3",
            "categorie": "Circulation",
            "nombre_perturbations": len(perturbations),
            "perturbations": perturbations

        }

    except requests.exceptions.RequestException as erreur:

        raise HTTPException(
            status_code=502,
            detail=f"Erreur API trafic : {erreur}"
        )


app.mount(
    "/site",
    StaticFiles(
        directory=Path(__file__).parent / "frontend"
    ),
    name="site"
)