function afficherHeure() {

    const heure = new Date().toLocaleTimeString("fr-FR", {
        timeZone: "Europe/Paris",
        hour: "2-digit",
        minute: "2-digit"
    });

    ecrire("heure", heure);
}

afficherHeure();

setInterval(afficherHeure, 1000);