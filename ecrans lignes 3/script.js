// Il fait 3 choses :
//   A. afficher l'heure
//   B. récupérer les données de TON serveur (passages et trafic)
//   C. agrandir un écran quand on clique dessus
// Les écrans ne parlent jamais à PRIM : seulement à ton serveur (api.py).


// =====================================================
// 1. RÉGLAGES
// =====================================================

// L'adresse de ton serveur. En local, uvicorn tourne sur le port 8000.
// Quand tu mettras en ligne, tu changeras uniquement cette ligne.
const URL_SERVEUR = "http://localhost:8000";

// La station vient de l'adresse de la page : index.html?station=Temple
// URLSearchParams sait lire ce qui est écrit après le "?".
const parametres = new URLSearchParams(window.location.search);

// Si aucune station n'est donnée, on prend République pour pouvoir tester.
const station = parametres.get("station") || "République";

// On redemande les données au serveur toutes les 30 secondes (en millisecondes).
const DELAI_ACTUALISATION = 30000;


// =====================================================
// 2. ÉLÉMENTS DE LA PAGE
// =====================================================

// querySelectorAll(".ecran") renvoie la liste de tous les éléments qui ont la classe "ecran".
const ecrans = document.querySelectorAll(".ecran");   // les 4 écrans
const ecransQuai = document.querySelectorAll(".quai"); // les 2 écrans de quai
const fond = document.getElementById("fond");          // le fond sombre


// =====================================================
// 3. FONCTION UTILE
// =====================================================

// Écrit un texte dans TOUS les éléments qui ont cette classe.
// Exemple : ecrire("heure", "11:40") met 11:40 dans les 4 bandeaux.
function ecrire(classe, texte) {
  const elements = document.querySelectorAll("." + classe);

  for (const element of elements) {
    element.textContent = texte;
  }
}


// =====================================================
// A. L'HEURE
// =====================================================

function afficherHeure() {

  // new Date() donne la date et l'heure actuelles de l'ordinateur.
  const maintenant = new Date();

  // On récupère les heures et les minutes (des nombres, ex : 9 et 5).
  let heures = maintenant.getHours();
  let minutes = maintenant.getMinutes();

  // On ajoute un 0 devant si besoin (9 devient "09").
  // String(...) transforme le nombre en texte. padStart(2, "0") complète à 2 caractères.
  heures = String(heures).padStart(2, "0");
  minutes = String(minutes).padStart(2, "0");

  ecrire("heure", heures + ":" + minutes);
}


// =====================================================
// B. LES DONNÉES DU SERVEUR
// =====================================================

// ----- B1. Les minutes avant un passage -----

function minutesRestantes(passage) {

  // On prend l'heure d'arrivée, ou à défaut l'heure de départ.
  const heure = passage.heure_arrivee || passage.heure_depart;

  // Pas d'heure : pas de réponse possible.
  if (!heure) {
    return null;
  }

  // new Date(heure) transforme le texte en date.
  // La soustraction donne des millisecondes : on divise par 60000 pour avoir des minutes.
  // Math.floor arrondit vers le bas (1 min 50 s devient 1).
  const difference = new Date(heure) - new Date();
  return Math.floor(difference / 60000);
}

// ----- B2. Les passages (écrans de quai) -----

// async / await : "attends la réponse du serveur avant de continuer".
async function chargerPassages() {

  // try / catch : si quelque chose plante (serveur éteint...), on va dans catch
  // au lieu de casser toute la page.
  try {

    // encodeURIComponent protège les accents et les espaces dans l'adresse.
    const adresse = URL_SERVEUR + "/api/passages?station=" + encodeURIComponent(station);

    const reponse = await fetch(adresse);

    // reponse.ok vaut false si le serveur répond par une erreur (404, 502...).
    if (!reponse.ok) {
      throw new Error("Erreur du serveur : " + reponse.status);
    }

    // On transforme la réponse en objet JavaScript.
    const donnees = await reponse.json();

    // On fait la même chose pour chaque écran de quai (A puis B).
    for (const ecran of ecransQuai) {

      // dataset.direction lit l'attribut data-direction du HTML.
      const direction = ecran.dataset.direction.toLowerCase();

      const listeMinutes = [];

      for (const passage of donnees.passages) {

        // On compare en minuscules, avec "includes" :
        // "pont de levallois - bécon" contient "pont de levallois".
        const destination = (passage.destination || "").toLowerCase();

        if (destination.includes(direction)) {

          const minutes = minutesRestantes(passage);

          // On garde seulement les passages à venir (0 minute ou plus).
          if (minutes !== null && minutes >= 0) {
            listeMinutes.push(minutes);
          }
        }
      }

      // On cherche les deux cases DANS cet écran, puis on les remplit.
      const premier = ecran.querySelector(".minutes-1");
      const deuxieme = ecran.querySelector(".minutes-2");

      // Par défaut "--". Si on a un passage, on le met à la place.
      premier.textContent = "--";
      deuxieme.textContent = "--";

      if (listeMinutes.length > 0) {
        premier.textContent = listeMinutes[0];
      }

      if (listeMinutes.length > 1) {
        deuxieme.textContent = listeMinutes[1];
      }
    }

  } catch (erreur) {

    // Le serveur ne répond pas : on affiche "--" et on écrit l'erreur dans la console (touche F12).
    console.error("Passages indisponibles :", erreur);
    ecrire("minutes-1", "--");
    ecrire("minutes-2", "--");
  }
}

// ----- B3. Le trafic -----

// Met le point en orange (true) ou en vert (false), sur tous les écrans qui en ont un.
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

async function chargerTrafic() {

  try {

    const reponse = await fetch(URL_SERVEUR + "/api/trafic");

    if (!reponse.ok) {
      throw new Error("Erreur du serveur : " + reponse.status);
    }

    const donnees = await reponse.json();

    if (donnees.nombre_perturbations === 0) {

      // Aucune perturbation : trafic normal.
      ecrire("trafic-texte", "Trafic normal");
      ecrire("trafic-detail", "Aucune perturbation signalée");
      ecrire("perturbations", "Aucune perturbation signalée.");
      ecrire("message-voyageurs", "");
      changerCouleurPoint(false);

    } else {

      // Au moins une perturbation : on récupère le titre de chacune.
      const titres = [];

      for (const perturbation of donnees.perturbations) {
        titres.push(perturbation.titre);
      }

      ecrire("trafic-texte", "Information trafic");
      ecrire("trafic-detail", donnees.nombre_perturbations + " information(s) en cours");
      ecrire("perturbations", titres.join(" · "));
      // Sur les quais : le message de la première perturbation.
      ecrire("message-voyageurs", donnees.perturbations[0].description);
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


// =====================================================
// C. AGRANDIR UN ÉCRAN
// =====================================================

function ouvrir(ecran) {
  ecran.classList.add("agrandi");   // l'écran passe en grand (voir le CSS, partie 12)
  fond.classList.add("visible");    // le fond sombre apparaît
}

function fermer() {

  // On enlève "agrandi" de tous les écrans.
  for (const ecran of ecrans) {
    ecran.classList.remove("agrandi");
  }

  fond.classList.remove("visible"); // le fond sombre disparaît
}

// Pour chaque écran : un clic l'agrandit, un deuxième clic le referme.
for (const ecran of ecrans) {

  ecran.addEventListener("click", function () {

    if (ecran.classList.contains("agrandi")) {
      fermer();
    } else {
      ouvrir(ecran);
    }
  });
}

// On ferme aussi en cliquant sur le fond sombre...
fond.addEventListener("click", fermer);

// ...ou avec la touche Échap.
document.addEventListener("keydown", function (evenement) {
  if (evenement.key === "Escape") {
    fermer();
  }
});


// =====================================================
// D. TOUT LANCER
// =====================================================

// Le nom de la station vient de l'adresse de la page.
ecrire("nom-station", station);

function toutActualiser() {
  chargerPassages();
  chargerTrafic();
}

// Une première fois tout de suite...
afficherHeure();
toutActualiser();

// ...puis l'heure chaque seconde, et les données toutes les 30 secondes.
setInterval(afficherHeure, 1000);
setInterval(toutActualiser, DELAI_ACTUALISATION);