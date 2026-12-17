import os
import json
import requests

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from dotenv import load_dotenv


# ==========================================
# 1. CONFIGURATION ET CLÉ API
# ==========================================

load_dotenv()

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

with open("arrets-lignes.json", "r", encoding="utf-8") as fichier:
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
# 3. ROUTE D'ACCUEIL
# ==========================================

@app.get("/")
def accueil():

    return {
        "message": "API Métro Ligne 3 opérationnelle"
    }


# ==========================================
# 4. RÉCUPÉRATION DES STATIONS
# ==========================================

@app.get("/api/stations")
def obtenir_stations():

    return {
        "stations": sorted(stations.keys())
    }


# ==========================================
# 5. RÉCUPÉRATION DES PASSAGES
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

                    def valeur(champ):

                        liste = appel.get(champ, [])

                        if isinstance(liste, list) and liste:
                            return liste[0].get("value")

                        return None

                    passages.append({

                        "station": station,
                        "ligne": "3",
                        "destination": valeur("DestinationName"),
                        "direction": valeur("DirectionName"),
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
# 6. RÉCUPÉRATION DES PERTURBATIONS TRAFIC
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

        for incident in donnees.get("disruptions", []):

            # On conserve uniquement les perturbations actives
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
                None
            )

            # Création d'un titre lisible si PRIM n'en fournit pas
            if not titre or titre == "Information trafic":

                if "ascenseur" in description.lower():
                    titre = "Panne d'ascenseur"

                else:
                    titre = "Information trafic"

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

            # Ajout de chaque perturbation sans supprimer les doublons
            perturbations.append({

                "id": incident.get("id"),
                "titre": titre,
                "description": description,
                "statut": incident.get("status"),
                "cause": incident.get("cause"),
                "categorie": incident.get("category"),
                "gravite": incident.get("severity", {}).get("name"),
                "effet": incident.get("severity", {}).get("effect"),
                "lieux_concernes": lieux,
                "debut": debut,
                "fin": fin

            })

        return {

            "ligne": "3",
            "nombre_perturbations": len(perturbations),
            "perturbations": perturbations

        }

    except requests.exceptions.RequestException as erreur:

        raise HTTPException(
            status_code=502,
            detail=f"Erreur API trafic : {erreur}"
        )
