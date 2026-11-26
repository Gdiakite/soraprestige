# Recevoir les demandes de devis dans Google Sheets

Une fois installé, chaque demande envoyée depuis le formulaire du site :

1. s'ajoute en haut de l'onglet **Demandes** d'un Google Sheet, qui sert de tableau de bord : nom, contact, type de demande, détails du voyage, rappel souhaité avec le numéro et le moment préféré ;
2. vous envoie un **e-mail d'alerte**. L'objet commence par **[À RAPPELER]** quand le client veut être rappelé. Si le client a laissé un e-mail, « Répondre » lui écrit directement.

Comptez environ 10 minutes. Tout se fait dans votre compte Google, et c'est gratuit.

## Installation

1. **Créer le tableau.** Sur [sheets.google.com](https://sheets.google.com), créez une feuille vierge et nommez-la par exemple « SoraPrestige : demandes ».
2. **Ouvrir l'éditeur de script.** Dans le menu **Extensions**, choisissez **Apps Script**.
3. **Coller le script.** Effacez le contenu de `Code.gs`, puis collez tout le fichier [`Code.gs`](Code.gs) de ce dossier. Pour recevoir les alertes sur une autre adresse, modifiez la ligne `var NOTIFY_EMAIL = 'contact@soraprestige.com';`. Pour plusieurs adresses, séparez-les par des virgules. Enregistrez (icône disquette).
4. **Préparer le tableau.** En haut, sélectionnez la fonction **setup**, puis cliquez sur **Exécuter**. Google demande une autorisation :
   - **Examiner les autorisations**, puis choisissez votre compte ;
   - si l'écran « Google n'a pas validé cette application » apparaît : **Paramètres avancés**, puis **Accéder à … (non sécurisé)**. C'est normal pour un script personnel : il n'est utilisé que par vous ;
   - **Autoriser**.

   L'onglet **Demandes** apparaît dans le tableau, avec ses colonnes, les couleurs de statut et les filtres.
5. **Tester l'e-mail.** Sélectionnez la fonction **testDemande**, puis cliquez sur **Exécuter**. Une ligne de test apparaît dans le tableau et vous recevez l'e-mail. Supprimez ensuite la ligne.
6. **Mettre en ligne.** Cliquez sur **Déployer**, puis **Nouveau déploiement**. Dans le type (roue dentée), choisissez **Application Web**, puis réglez :
   - Description : `Formulaire du site` ;
   - Exécuter en tant que : **Moi** ;
   - Qui peut accéder : **Tout le monde**.

   Cliquez sur **Déployer** et copiez l'**URL de l'application Web**. Elle se termine par `/exec`.
7. **Brancher le site.** Dans `index.html`, collez cette adresse dans la constante `ENDPOINT`, au début du script en bas de page :
   ```js
   var ENDPOINT = 'https://script.google.com/macros/s/…/exec';
   ```
   Publiez le site. Le formulaire affiche alors le bouton **Envoyer ma demande**.

## Utiliser le tableau de bord

- **Statut** : liste déroulante (À traiter, À rappeler, Rappelé, Devis envoyé, Confirmé, Sans suite). La ligne change de couleur selon le statut.
- **Notes internes** : colonne libre pour vos remarques. Le script n'y touche jamais.
- **Filtres** : utilisez les flèches de la ligne d'en-tête pour n'afficher, par exemple, que les demandes « À rappeler ».
- **Sur téléphone** : l'application Google Sheets permet de consulter et de mettre à jour le tableau.
- **Partager le tableau** avec un collègue : bouton **Partager** de Google Sheets. Les alertes e-mail partent seulement vers `NOTIFY_EMAIL`.

## Modifier le script plus tard

Après une modification, il faut publier une nouvelle version pour qu'elle s'applique, sans changer l'adresse : **Déployer**, puis **Gérer les déploiements**, crayon, Version : **Nouvelle version**, puis **Déployer**. Ne créez pas de *nouveau* déploiement : l'adresse changerait et le site ne serait plus branché.

## Bon à savoir

- Un compte Gmail gratuit permet d'envoyer 100 e-mails d'alerte par jour, largement assez ici.
- Un champ invisible écarte les robots. Le texte reçu est neutralisé pour ne jamais être exécuté comme une formule dans le tableau.
- Si Google ne répond pas, le site propose au client d'envoyer sa demande par WhatsApp ou par e-mail. Aucune demande n'est perdue sans que le client le sache.
- Si un client clique sur « Envoyer par WhatsApp » puis sur « Envoyer ma demande », la même référence (ex. `SP-261126-K7QM`) met à jour la ligne existante au lieu d'en créer une seconde.
