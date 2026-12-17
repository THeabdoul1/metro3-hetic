const STATION = "République";
const URL_SERVEUR = "";

function actualiserMinutes(passages) {

    document.querySelectorAll(".quai").forEach(quai => {

        const direction = quai.dataset.direction.toLowerCase();

        const resultats = passages
            .filter(passage => {
                const destination =
                    (passage.destination || "").toLowerCase();

                return destination.includes(direction);
            })
            .map(passage => Date.parse(
                passage.heure_arrivee || passage.heure_depart
            ))
            .filter(heure =>
                Number.isFinite(heure) && heure >= Date.now()
            )
            .sort((a, b) => a - b);

        function minutes(heure) {
            if (heure === undefined) return "--";

            return Math.max(
                0,
                Math.floor((heure - Date.now()) / 60000)
            );
        }

        quai.querySelector(".minutes-1").textContent =
            minutes(resultats[0]);

        quai.querySelector(".minutes-2").textContent =
            minutes(resultats[1]);
    });
}

async function chargerPassages() {

    try {
        const reponse = await fetch(
            `${API_URL}/api/passages?station=${encodeURIComponent(STATION)}`
        );

        if (!reponse.ok) {
            throw new Error("Erreur API : " + reponse.status);
        }

        const donnees = await reponse.json();

        actualiserMinutes(donnees.passages);

    } catch (erreur) {
        console.error(erreur);
        actualiserMinutes([]);
    }
}

chargerPassages();

setInterval(chargerPassages, 30000);