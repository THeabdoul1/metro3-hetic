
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

// il faut que tu affiche la station ici éniel, pour le api
// et tu doit compléter les variables ici pour ton api.

let informations = {};

// Format attendu pour les informations :
// "Opéra": {
//     correspondances: [7, 8],
//     sorties: ["Place de l'Opéra", "Rue de la Paix"]
// }

let trafic = null;

// Valeurs attendues :
// "normal", "perturbé", "interrompu"

let perturbation = null;

// Mes un message de pertulbation ici pour ta boucle ici éniel.


// 3. Sélection de la station

let choixStation = document.getElementById("choixStation");

for (let i = 0; i < stations.length; i++) {

    let option = document.createElement("option");

    option.textContent = stations[i];

    choixStation.appendChild(option);

}

choixStation.value = "Opéra";


// 4. il faut que tu affiche le reste des donné qui doive entre affiche  éniel, pour le api


function afficherListe(liste) {

    if (liste === null || liste === undefined) {

        return "Information indisponible";

    } else if (liste.length === 0) {

        return "Aucune";

    } else {

        return liste.join(", ");

    }

}


// 5. // il faut que tu affiche la station ici aussi éniel, pour le api


function afficherStation() {

    let station = choixStation.value;

    document.getElementById("stationActuelle")
        .textContent = station;


    // 6. État du trafic

    let texteTrafic = document.getElementById("trafic");

    if (trafic === "normal") {

        texteTrafic.textContent = "Trafic normal";
        texteTrafic.className = "normal";

    } else if (trafic === "perturbé") {

        texteTrafic.textContent = "Trafic perturbé";
        texteTrafic.className = "perturbe";

    } else if (trafic === "interrompu") {

        texteTrafic.textContent = "Trafic interrompu";
        texteTrafic.className = "interrompu";

    } else {

        texteTrafic.textContent = "Information indisponible";
        texteTrafic.className = "indisponible";

    }


    // 7. Message de perturbation

    let message = document.getElementById("perturbation");

    if (perturbation === null || perturbation === undefined) {

        message.textContent = "";

    } else {

        message.textContent = perturbation;

    }


    // 8. Plan de la ligne - Écran 3

    let plan = document.getElementById("plan");

    if (plan !== null) {

        plan.textContent = "";

        for (let i = 0; i < stations.length; i++) {

            let element = document.createElement("li");

            element.textContent = stations[i];

            if (stations[i] === station) {

                element.className = "station-active";

            }

            plan.appendChild(element);

        }

    }


    // 9. Correspondances et sorties - Écran 4

    let correspondances = document.getElementById("correspondances");

    let sorties = document.getElementById("sorties");

    if (correspondances !== null && sorties !== null) {

        let info = informations[station];

        if (info === undefined) {

            correspondances.textContent = "Information indisponible";

            sorties.textContent = "Information indisponible";

        } else {

            correspondances.textContent =
                afficherListe(info.correspondances);

            sorties.textContent =
                afficherListe(info.sorties);

        }

    }

}


// 10. Changement de station

choixStation.onchange = afficherStation;


// 11. Affichage au démarrage

afficherStation();


// il faut que tu affiche la station ici éniel, pour le api
