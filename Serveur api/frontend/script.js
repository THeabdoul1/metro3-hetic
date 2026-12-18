// ============================================
// 1. CONFIGURATION
// ============================================

// Adresse de ton serveur FastAPI
const URL_SERVEUR = "http://localhost:8000";

// Station affichée par défaut
const parametres = new URLSearchParams(window.location.search);
let station = parametres.get("station") || "République";

// Délai d'actualisation : 30 secondes
const DELAI_ACTUALISATION = 30000;


// ============================================
// 2. RÉCUPÉRATION DES ÉLÉMENTS HTML
// ============================================

const ecrans = document.querySelectorAll(".ecran");
const ecransQuai = document.querySelectorAll(".quai");
const fond = document.getElementById("fond");

const stationSelect = document.getElementById("station-select");


// ============================================
// 3. FONCTION POUR MODIFIER LE TEXTE
// ============================================

function ecrire(classe, texte) {
  const elements = document.querySelectorAll("." + classe);

  for (const element of elements) {
    element.textContent = texte;
  }
}


// ============================================
// 4. CHARGEMENT DE LA LISTE DES STATIONS
// ============================================

async function chargerStations() {

  try {

    const reponse = await fetch(URL_SERVEUR + "/api/stations");

    if (!reponse.ok) {
      throw new Error("Erreur du serveur : " + reponse.status);
    }

    const donnees = await reponse.json();

    // Vider le menu avant d'ajouter les stations
    stationSelect.innerHTML = "";

    // Ajouter toutes les stations dans le menu
    for (const nom of donnees.stations) {

      const option = document.createElement("option");

      option.value = nom;
      option.textContent = nom;

      stationSelect.appendChild(option);
    }

    // Vérifier si la station demandée existe
    if (donnees.stations.includes(station)) {

      stationSelect.value = station;

    } else if (donnees.stations.includes("République")) {

      station = "République";
      stationSelect.value = station;

    } else if (donnees.stations.length > 0) {

      station = donnees.stations[0];
      stationSelect.value = station;

    } else {

      throw new Error("Aucune station disponible");
    }

    mettreAJourNomStation();

  } catch (erreur) {

    console.error("Erreur lors du chargement des stations :", erreur);

    stationSelect.innerHTML = "<option value=''>Stations indisponibles</option>";
  }
}


// ============================================
// 5. MISE À JOUR DU NOM DE LA STATION
// ============================================

function mettreAJourNomStation() {

  // Mettre à jour le nom dans les écrans
  ecrire("nom-station", station);

  // Mettre à jour le titre principal
  const titre = document.querySelector(".nom-station-principal");

  if (titre) {
    titre.textContent = "Station " + station;
  }
}


// ============================================
// 6. AFFICHAGE DE L'HEURE
// ============================================

function afficherHeure() {

  const maintenant = new Date();

  let heures = maintenant.getHours();
  let minutes = maintenant.getMinutes();

  heures = String(heures).padStart(2, "0");
  minutes = String(minutes).padStart(2, "0");

  ecrire("heure", heures + ":" + minutes);
}


// ============================================
// 7. CALCUL DES MINUTES RESTANTES
// ============================================

function minutesRestantes(passage) {

  const heure = passage.heure_arrivee || passage.heure_depart;

  if (!heure) {
    return null;
  }

  const difference = new Date(heure) - new Date();

  return Math.floor(difference / 60000);
}


// ============================================
// 8. RÉCUPÉRATION DES PASSAGES MÉTRO
// ============================================

async function chargerPassages() {

  try {

    const adresse =
      URL_SERVEUR +
      "/api/passages?station=" +
      encodeURIComponent(station);

    const reponse = await fetch(adresse);

    if (!reponse.ok) {
      throw new Error("Erreur du serveur : " + reponse.status);
    }

    const donnees = await reponse.json();

    // Parcourir les deux quais
    for (const ecran of ecransQuai) {

      const direction = ecran.dataset.direction.toLowerCase();

      const listeMinutes = [];

      // Parcourir les passages récupérés depuis l'API
      for (const passage of donnees.passages) {

        const destination = (passage.destination || "").toLowerCase();

        // Vérifier si le métro correspond à la direction du quai
        if (destination.includes(direction)) {

          const minutes = minutesRestantes(passage);

          if (minutes !== null && minutes >= 0) {
            listeMinutes.push(minutes);
          }
        }
      }

      // Récupérer les deux emplacements des minutes
      const premier = ecran.querySelector(".minutes-1");
      const deuxieme = ecran.querySelector(".minutes-2");

      // Réinitialiser les affichages
      premier.textContent = "--";
      deuxieme.textContent = "--";

      // Afficher les deux prochains passages
      if (listeMinutes.length > 0) {
        premier.textContent = listeMinutes[0];
      }

      if (listeMinutes.length > 1) {
        deuxieme.textContent = listeMinutes[1];
      }
    }

  } catch (erreur) {

    console.error("Passages indisponibles :", erreur);

    ecrire("minutes-1", "--");
    ecrire("minutes-2", "--");
  }
}


// ============================================
// 9. CHANGEMENT DE COULEUR DES POINTS TRAFIC
// ============================================

function changerCouleurPoint(orange) {

  const points = document.querySelectorAll(".trafic-point");

  for (const point of points) {

    if (orange) {
      point.classList.add("point-orange");
    } else {
      point.classList.remove("point-orange");
    }
  }
}


// ============================================
// 10. RÉCUPÉRATION DES INFORMATIONS TRAFIC
// ============================================

async function chargerTrafic() {

  try {

    const reponse = await fetch(URL_SERVEUR + "/api/trafic");

    if (!reponse.ok) {
      throw new Error("Erreur du serveur : " + reponse.status);
    }

    const donnees = await reponse.json();

    // Aucune perturbation
    if (donnees.nombre_perturbations === 0) {

      ecrire("trafic-texte", "Trafic normal");

      ecrire("trafic-detail", "Aucune perturbation signalée");

      ecrire("perturbations", "Aucune perturbation signalée.");

      ecrire("message-voyageurs", "");

      changerCouleurPoint(false);

    } else {

      const titres = [];

      for (const perturbation of donnees.perturbations) {
        titres.push(perturbation.titre);
      }

      ecrire("trafic-texte", "Information trafic");

      ecrire(
        "trafic-detail",
        donnees.nombre_perturbations + " information(s) en cours"
      );

      ecrire("perturbations", titres.join(" · "));

      ecrire(
        "message-voyageurs",
        donnees.perturbations[0].description
      );

      changerCouleurPoint(true);
    }

  } catch (erreur) {

    console.error("Trafic indisponible :", erreur);

    ecrire("trafic-texte", "Information indisponible");

    ecrire("trafic-detail", "");

    ecrire("perturbations", "Information indisponible");

    ecrire("message-voyageurs", "");

    changerCouleurPoint(true);
  }
}


// ============================================
// 11. CHANGEMENT DE STATION
// ============================================

stationSelect.addEventListener("change", function () {

  // Récupérer la nouvelle station sélectionnée
  station = stationSelect.value;

  // Actualiser le nom affiché
  mettreAJourNomStation();

  // Actualiser les informations des écrans
  toutActualiser();

});


// ============================================
// 12. AGRANDISSEMENT DES ÉCRANS
// ============================================

function ouvrir(ecran) {

  ecran.classList.add("agrandi");

  fond.classList.add("visible");
}


function fermer() {

  for (const ecran of ecrans) {

    ecran.classList.remove("agrandi");
  }

  fond.classList.remove("visible");
}


// Permettre d'agrandir un écran en cliquant dessus
for (const ecran of ecrans) {

  ecran.addEventListener("click", function () {

    if (ecran.classList.contains("agrandi")) {

      fermer();

    } else {

      ouvrir(ecran);
    }
  });
}


// Fermer en cliquant sur le fond sombre
fond.addEventListener("click", fermer);


// Fermer avec la touche Échap
document.addEventListener("keydown", function (evenement) {

  if (evenement.key === "Escape") {

    fermer();
  }
});


// ============================================
// 13. ACTUALISATION GÉNÉRALE
// ============================================

function toutActualiser() {

  chargerPassages();

  chargerTrafic();
}


// ============================================
// 14. INITIALISATION DU PROJET
// ============================================

async function initialiser() {

  // Récupérer les stations disponibles
  await chargerStations();

  // Mettre à jour le nom de la station
  mettreAJourNomStation();

  // Afficher l'heure
  afficherHeure();

  // Charger les passages et le trafic
  toutActualiser();

  // Actualiser l'heure chaque seconde
  setInterval(afficherHeure, 1000);

  // Actualiser les données toutes les 30 secondes
  setInterval(toutActualiser, DELAI_ACTUALISATION);
}


// Lancer le projet
initialiser();