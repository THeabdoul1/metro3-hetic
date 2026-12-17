import os
import json
import requests
from datetime import datetime
from dotenv import load_dotenv


# ==========================================
# 1. CONFIGURATION
# ==========================================

load_dotenv()

cle = os.getenv("PRIM_API_KEY")

if not cle:
    raise ValueError("La clé PRIM_API_KEY est introuvable dans le fichier .env")

url = "https://prim.iledefrance-mobilites.fr/marketplace/stop-monitoring"

headers = {
    "Accept": "application/json",
    "apikey": cle
}


# ==========================================
# 2. CHARGER LES ARRÊTS DE LA LIGNE 3
# ==========================================

with open("arrets-lignes.json", "r", encoding="utf-8") as fichier:
    donnees_arrets = json.load(fichier)

arrets = []

for arret in donnees_arrets:

    if (
        arret.get("route_long_name") == "3"
        and arret.get("mode") == "Metro"
    ):
        numero = arret.get("stop_id", "").split(":")[-1]

        if numero and numero not in arrets:
            arrets.append(numero)

print("Nombre de points d'arrêt trouvés :", len(arrets))
print("Liste des identifiants :", arrets)


# ==========================================
# 3. RÉCUPÉRER UNE VALEUR DANS UNE LISTE
# ==========================================

def obtenir_valeur(liste):

    if isinstance(liste, list) and len(liste) > 0:
        return liste[0].get("value")

    return None


# ==========================================
# 4. EXTRAIRE LES PASSAGES DE L'API
# ==========================================

def extraire_passages(donnees):

    passages = []

    livraisons = (
        donnees
        .get("Siri", {})
        .get("ServiceDelivery", {})
        .get("StopMonitoringDelivery", [])
    )

    for livraison in livraisons:

        visites = livraison.get("MonitoredStopVisit", [])

        for visite in visites:

            trajet = visite.get("MonitoredVehicleJourney", {})
            appel = trajet.get("MonitoredCall", {})

            passage = {
                "station": obtenir_valeur(appel.get("StopPointName", [])),
                "ligne": "3",
                "destination": obtenir_valeur(trajet.get("DestinationName", [])),
                "direction": obtenir_valeur(trajet.get("DirectionName", [])),
                "heure_arrivee": appel.get("ExpectedArrivalTime"),
                "heure_depart": appel.get("ExpectedDepartureTime"),
                "statut": appel.get("DepartureStatus"),
                "en_station": appel.get("VehicleAtStop")
            }

            passages.append(passage)

    return passages


# ==========================================
# 5. TRIER LES PASSAGES PAR HEURE
# ==========================================

def trier_passages(passages):

    return sorted(
        passages,
        key=lambda passage: (
            passage["heure_arrivee"] is None,
            passage["heure_arrivee"] or ""
        )
    )


# ==========================================
# 6. AFFICHER LES RÉSULTATS
# ==========================================

for numero in arrets:

    print("\n" + "=" * 50)
    print("RECHERCHE POUR L'ARRÊT :", numero)
    print("=" * 50)

    reference = "STIF:StopPoint:Q:" + numero + ":"

    try:

        reponse = requests.get(
            url,
            headers=headers,
            params={"MonitoringRef": reference},
            timeout=20
        )

        print("Code HTTP :", reponse.status_code)

        reponse.raise_for_status()

        donnees = reponse.json()

        passages = extraire_passages(donnees)

        passages = trier_passages(passages)

        if passages:

            print("Nombre de passages :", len(passages))

            for passage in passages:

                if passage["heure_arrivee"]:
                    heure = datetime.fromisoformat(
                        passage["heure_arrivee"]
                    ).strftime("%H:%M")
                else:
                    heure = "Non disponible"

                passage["heure_arrivee"] = heure

                if passage["heure_depart"]:
                    passage["heure_depart"] = datetime.fromisoformat(
                        passage["heure_depart"]
                    ).strftime("%H:%M")

            print(json.dumps(
                passages,
                indent=4,
                ensure_ascii=False
            ))

        else:

            print("Aucun passage disponible pour cet arrêt.")

    except requests.exceptions.RequestException as erreur:

        print("Erreur lors de la requête :", erreur)

    except (ValueError, TypeError) as erreur:

        print("Erreur lors du traitement des données :", erreur)

    print("-" * 50)