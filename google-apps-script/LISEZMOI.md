# Espace privé et alertes e-mail

Une fois installé, chaque demande envoyée depuis le formulaire du site :

1. apparaît dans votre **espace privé** **https://soraprestige.com/espace.html**, protégé par un mot de passe. Vous y trouvez les chiffres du jour, les filtres, la recherche, les boutons Appeler, WhatsApp et E-mail, le statut de chaque demande et vos notes ;
2. vous envoie un **e-mail d'alerte**. L'objet commence par **[À RAPPELER]** quand le client veut être rappelé. Si le client a laissé un e-mail, « Répondre » lui écrit directement.

Les demandes sont stockées dans un Google Sheet de votre compte, qui sert de base de données. Vous n'avez pas besoin de l'ouvrir : tout se fait dans l'espace privé.

Comptez environ 10 minutes. Tout se fait dans votre compte Google, et c'est gratuit.

## Installation

1. **Créer le tableau.** Sur [sheets.google.com](https://sheets.google.com), créez une feuille vierge et nommez-la par exemple « SoraPrestige : demandes ».
2. **Ouvrir l'éditeur de script.** Dans le menu **Extensions**, choisissez **Apps Script**.
3. **Coller le script.** Effacez le contenu de `Code.gs`, puis collez tout le fichier [`Code.gs`](Code.gs) de ce dossier. Pour recevoir les alertes sur une autre adresse, modifiez la ligne `var NOTIFY_EMAIL = 'contact@soraprestige.com';`. Pour plusieurs adresses, séparez-les par des virgules. Enregistrez (icône disquette).
4. **Préparer le tableau.** En haut, sélectionnez la fonction **setup**, puis cliquez sur **Exécuter**. Google demande une autorisation :
   - **Examiner les autorisations**, puis choisissez votre compte ;
   - si l'écran « Google n'a pas validé cette application » apparaît : **Paramètres avancés**, puis **Accéder à … (non sécurisé)**. C'est normal pour un script personnel : il n'est utilisé que par vous ;
   - **Autoriser**.

   L'onglet **Demandes** apparaît dans le tableau. Le **mot de passe de votre espace privé** s'affiche dans le « Journal d'exécution » en bas de l'écran ; il vous est aussi envoyé par e-mail. Gardez-le.
5. **Tester l'e-mail.** Sélectionnez la fonction **testDemande**, puis cliquez sur **Exécuter**. Une ligne de test apparaît dans le tableau et vous recevez l'e-mail. Supprimez ensuite la ligne.
6. **Mettre en ligne.** Cliquez sur **Déployer**, puis **Nouveau déploiement**. Dans le type (roue dentée), choisissez **Application Web**, puis réglez :
   - Description : `Formulaire du site` ;
   - Exécuter en tant que : **Moi** ;
   - Qui peut accéder : **Tout le monde**.

   Cliquez sur **Déployer** et copiez l'**URL de l'application Web**. Elle se termine par `/exec`.
7. **Brancher le site.** Collez cette adresse dans la constante `ENDPOINT` de **deux fichiers** : `index.html` (le formulaire) et `espace.html` (l'espace privé).
   ```js
   var ENDPOINT = 'https://script.google.com/macros/s/…/exec';
   ```
   Publiez le site. Le formulaire affiche alors le bouton **Envoyer ma demande**, et l'espace privé accepte votre mot de passe.

## Utiliser l'espace privé

- **Chiffres en haut** : nombre de demandes à traiter, à rappeler, en cours et confirmées. Cliquez sur un chiffre pour n'afficher que ces demandes.
- **Statut** : À traiter, À rappeler, Rappelé, Devis envoyé, Confirmé ou Sans suite. Il est enregistré dès que vous le changez. Une demande avec rappel arrive automatiquement en « À rappeler ».
- **Notes internes** : enregistrées quand vous cliquez en dehors du champ. Le client ne les voit jamais.
- **Appeler / WhatsApp / E-mail** : ouvrent directement l'appel ou le message, avec la référence de la demande.
- La page se met à jour toute seule chaque minute. Une session dure 6 heures, puis le mot de passe est redemandé.
- **Sur téléphone** : ouvrez soraprestige.com/espace.html et ajoutez la page à l'écran d'accueil.
- **Changer le mot de passe** : bouton « Mot de passe » dans l'espace.
- **Mot de passe oublié** : dans l'éditeur Apps Script, exécutez la fonction **nouveauMotDePasse**. Un nouveau mot de passe s'affiche et vous est envoyé par e-mail ; l'ancien ne fonctionne plus.
- Après 8 essais de mot de passe incorrects, la connexion est bloquée 15 minutes.

## Modifier le script plus tard

Après une modification, il faut publier une nouvelle version pour qu'elle s'applique, sans changer l'adresse : **Déployer**, puis **Gérer les déploiements**, crayon, Version : **Nouvelle version**, puis **Déployer**. Ne créez pas de *nouveau* déploiement : l'adresse changerait et le site ne serait plus branché.

## Bon à savoir

- Un compte Gmail gratuit permet d'envoyer 100 e-mails d'alerte par jour, largement assez ici.
- Un champ invisible écarte les robots. Le texte reçu est neutralisé pour ne jamais être exécuté comme une formule dans le tableau.
- Si Google ne répond pas, le site propose au client d'envoyer sa demande par WhatsApp ou par e-mail. Aucune demande n'est perdue sans que le client le sache.
- Si un client clique sur « Envoyer par WhatsApp » puis sur « Envoyer ma demande », la même référence (ex. `SP-261126-K7QM`) met à jour la ligne existante au lieu d'en créer une seconde.
