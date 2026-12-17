
// 1. Liste des stations

const ligne = 3;

const stations = [
    "Pont de Levallois - Bécon",
    "Anatole France",
    "Louise Michel",
    "Porte de Champerret",
    "Pereire",
    "Wagram",
    "Malesherbes",
    "Villiers",
    "Europe",
    "Saint-Lazare",
    "Havre-Caumartin",
    "Opéra",
    "Quatre-Septembre",
    "Bourse",
    "Sentier",
    "Réaumur-Sébastopol",
    "Arts et Métiers",
    "Temple",
    "République",
    "Parmentier",
    "Rue Saint-Maur",
    "Père Lachaise",
    "Gambetta",
    "Porte de Bagnolet",
    "Gallieni"
];


// 2. Les données

// Éniel : compléter ces variables avec les données
// récupérées dans le backend Python.

let informations = {};

let trafic = null;

let perturbation = null;


// Format attendu pour une station :
//
// "Opéra": {
//     correspondances: [7, 8],
//     sorties: ["Place de l'Opéra", "Rue de la Paix"],
//     passagesGallieni: [1, 5],
//     passagesLevallois: [3, 7]
// }
//
// Les temps de passage doivent être en minutes.


// 3. Sélection de la station

let choixStation = document.getElementById("choixStation");

for (let i = 0; i < stations.length; i++) {

    let option = document.createElement("option");

    option.textContent = stations[i];

    choixStation.appendChild(option);

}

choixStation.value = "Parmentier";


// 4. Gestion des informations manquantes

function afficherListe(liste) {

    if (liste === null || liste === undefined) {

        return "Information indisponible";

    } else if (liste.length === 0) {

        return "Aucune";

    } else {

        return liste.join(", ");

    }

}


// 5. Gestion des prochains passages

function afficherPassage(passages, position) {

    if (passages === null || passages === undefined) {

        return "—";

    }

    let minutes = passages[position];

    if (typeof minutes !== "number" || minutes < 0
        || !Number.isFinite(minutes)) {

        return "—";

    } else {

        return minutes + " min";

    }

}


// 6. Affichage de l'état du trafic

function afficherTrafic() {

    let texteTrafic = "Information indisponible";

    let etat = "inconnu";

    let icone = "icone icone--inconnu";


    if (trafic === "normal") {

        texteTrafic = "Trafic normal";

        etat = "normal";

        icone = "icone icone--ok";

    } else if (trafic === "perturbé") {

        texteTrafic = "Trafic perturbé";

        etat = "perturbe";

        icone = "icone icone--alerte";

    } else if (trafic === "interrompu") {

        texteTrafic = "Trafic interrompu";

        etat = "interrompu";

        icone = "icone icone--erreur";

    }


    let panneaux = document.querySelectorAll(".panneau");

    for (let i = 0; i < panneaux.length; i++) {

        panneaux[i].setAttribute("data-etat", etat);

        panneaux[i].querySelector(".texteTrafic")
            .textContent = texteTrafic;

        panneaux[i].querySelector(".icone")
            .className = icone;

        if (perturbation === null || perturbation === undefined) {

            panneaux[i].querySelector(".messageTrafic")
                .textContent = "";

        } else {

            panneaux[i].querySelector(".messageTrafic")
                .textContent = perturbation;

        }

    }

}


// 7. Affichage de la station

function afficherStation() {

    let station = choixStation.value;

    let noms = document.querySelectorAll(".stationActuelle");


    // Changer le nom de la station sur les quatre écrans

    for (let i = 0; i < noms.length; i++) {

        noms[i].textContent = station;

    }


    // 8. Plan de la ligne

    let plan = document.getElementById("plan");

    plan.textContent = "";

    for (let i = 0; i < stations.length; i++) {

        let element = document.createElement("li");

        element.textContent = stations[i];

        if (stations[i] === station) {

            element.className = "station-active";

        }

        plan.appendChild(element);

    }


    // 9. Informations de la station

    let info = informations[station];

    if (info === undefined || info === null) {

        info = {};

    }


    // Correspondances

    document.getElementById("correspondances")
        .textContent = afficherListe(info.correspondances);


    // Sorties

    document.getElementById("sorties")
        .textContent = afficherListe(info.sorties);


    // 10. Direction Gallieni

    document.getElementById("gallieni1")
        .textContent = afficherPassage(info.passagesGallieni, 0);

    document.getElementById("gallieni2")
        .textContent = afficherPassage(info.passagesGallieni, 1);


    // 11. Direction Pont de Levallois

    document.getElementById("levallois1")
        .textContent = afficherPassage(info.passagesLevallois, 0);

    document.getElementById("levallois2")
        .textContent = afficherPassage(info.passagesLevallois, 1);


    afficherTrafic();

}


// 12. Horloge

function afficherHeure() {

    let heure = new Date().toLocaleTimeString("fr-FR", {
        hour: "2-digit",
        minute: "2-digit",
        timeZone: "Europe/Paris"
    });

    let horloges = document.querySelectorAll(".horloge");

    for (let i = 0; i < horloges.length; i++) {

        horloges[i].textContent = heure;

        horloges[i].setAttribute("datetime", heure);

    }

}


// 13. Fonction de réception des données

// Éniel : appeler cette fonction lorsque les données
// du backend sont récupérées par le frontend.

function mettreAJourDonnees(donnees) {

    if (donnees === null || donnees === undefined) {

        return;

    }

    informations = donnees.informations || {};

    trafic = donnees.trafic;

    perturbation = donnees.perturbation;

    afficherStation();

}


// 14. Changement de station

choixStation.onchange = async function() {

    let station = choixStation.value;
    let adresse = "http://127.0.0.1:8000";

    afficherStation();

    let donnees = {
        informations: {},
        trafic: null,
        perturbation: null
    };

    // Prochains passages
    try {

        let reponse = await fetch(
            adresse + "/api/passages?station=" + encodeURIComponent(station)
        );

        if (reponse.ok) {

            let resultat = await reponse.json();
            let gallieni = [];
            let levallois = [];

            for (let passage of resultat.passages) {

                let heure = passage.heure_arrivee || passage.heure_depart;

                if (!heure || !passage.destination) {
                    continue;
                }

                let minutes = Math.floor((new Date(heure) - Date.now()) / 60000);

                if (minutes < 0) {
                    continue;
                }

                if (passage.destination.includes("Gallieni")) {
                    gallieni.push(minutes);
                } else if (passage.destination.includes("Levallois")) {
                    levallois.push(minutes);
                }

            }

            donnees.informations[station] = {
                passagesGallieni: gallieni,
                passagesLevallois: levallois
            };

        }

    } catch (erreur) {

        console.error("Erreur passages :", erreur);

    }

    // État du trafic
    try {

        let reponse = await fetch(adresse + "/api/trafic");

        if (reponse.ok) {

            let resultat = await reponse.json();
            let messages = [];

            donnees.trafic = "normal";

            for (let incident of resultat.perturbations) {

                if (incident.effet === "NO_SERVICE") {
                    donnees.trafic = "interrompu";
                } else if (["REDUCED_SERVICE", "SIGNIFICANT_DELAYS",
                        "DETOUR", "MODIFIED_SERVICE"].includes(incident.effet)) {
                    if (donnees.trafic !== "interrompu") {
                        donnees.trafic = "perturbé";
                    }
                } else {
                    continue;
                }

                // Enlève les balises HTML du message
                let page = new DOMParser()
                    .parseFromString(incident.description, "text/html");

                messages.push(page.body.textContent);

            }

            donnees.perturbation = messages.join(" | ");

        }

    } catch (erreur) {

        console.error("Erreur trafic :", erreur);

    }

    if (station === choixStation.value) {
        mettreAJourDonnees(donnees);
    }

};


// 15. Démarrage

choixStation.onchange();

afficherHeure();

setInterval(afficherHeure, 1000);

console.log("Le JavaScript fonctionne")