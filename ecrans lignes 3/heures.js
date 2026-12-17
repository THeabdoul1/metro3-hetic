// heure.js : affiche l'heure réelle dans l'élément qui a l'id "heure"

// Fonction = un bloc de code qu'on peut lancer quand on veut.
function afficherHeure() {

  // new Date() donne la date et l'heure actuelles de l'ordinateur.
  const maintenant = new Date();

  // On récupère les heures et les minutes (des nombres, ex : 9 et 5).
  let heures = maintenant.getHours();
  let minutes = maintenant.getMinutes();

  // On ajoute un 0 devant si le nombre est inférieur à 10 (9 devient "09").
  // String(...) transforme le nombre en texte, padStart(2, "0") complète à 2 caractères.
  heures = String(heures).padStart(2, "0");
  minutes = String(minutes).padStart(2, "0");

  // On cherche dans la page l'élément qui a id="heure"...
  const zoneHeure = document.getElementById("heure");

  // ... et on remplace son texte par l'heure, au format 11:40.
  zoneHeure.textContent = heures + ":" + minutes;
}

// On affiche l'heure tout de suite au chargement de la page.
afficherHeure();

// Puis on relance la fonction toutes les 1000 millisecondes (= 1 seconde)
// pour que l'heure reste à jour.
setInterval(afficherHeure, 1000);