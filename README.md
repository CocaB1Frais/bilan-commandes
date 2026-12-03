# 📦 Bilan Commandes — Amazon.fr

Extension Firefox / Chrome qui fait le bilan de **toutes** tes commandes Amazon.fr en un clic : nombre de commandes, total dépensé, annulations, remboursements (y compris ceux encore en attente), courbe des dépenses par an, et une **note client estimée sur 100** avec le détail de chaque critère.

Tout se passe dans ton navigateur : l'extension lit tes pages de commandes Amazon comme tu le ferais, et **n'envoie rien nulle part**. Les résultats restent dans le stockage local du navigateur.

> Projet personnel, **non affilié à Amazon ni à Cdiscount**. La note est une estimation : Amazon ne publie pas sa vraie note interne.

## Installer

👉 Télécharge le zip dans la page [**Releases**](../../releases/latest).

**Firefox**
1. Ouvre `about:debugging#/runtime/this-firefox`.
2. « Charger un module complémentaire temporaire… » → choisis le zip (sans le décompresser).
3. Firefox l'enlève à la fermeture : il faut refaire ces étapes à chaque fois (pas encore signée par Mozilla).

**Chrome / Edge / Brave**
1. Décompresse le zip dans un dossier que tu gardes.
2. Ouvre `chrome://extensions`, active le **Mode développeur**.
3. « Charger l'extension non empaquetée » → choisis le dossier.

### 📱 iPhone

Safari sur iPhone n'accepte pas l'import d'un fichier d'extension. Deux solutions **gratuites et permanentes**, sans Mac :

**Étape commune, obligatoire** : sur iPhone, Amazon envoie une version mobile de ses pages qui **ne contient pas les montants**. Il faut demander la version ordinateur pour amazon.fr (le réglage est mémorisé pour ce site) :
- **Safari** : sur amazon.fr, touche **« aA »** dans la barre d'adresse → **« Demander le site pour ordinateur »**.
- **Orion** : menu **⋯** → **« Demander le site pour ordinateur »**.

Le widget garde quand même son design iPhone (pastille en haut, feuille qui monte du bas, à glisser vers le bas pour fermer).

**A. Orion — comme sur PC (bouton automatique)**
1. Installe le navigateur gratuit **Orion** (App Store).
2. Télécharge le zip de la [dernière release](../../releases/latest) sur ton iPhone.
3. Dans Orion : menu **⋯** → **Extensions** → **+** → **depuis un fichier** → choisis le zip (si Orion le refuse, renomme-le en `.xpi`).
4. Autorise l'extension sur **amazon.fr**, puis recharge la page.

Le support des extensions dans Orion est encore en bêta : si quelque chose ne marche pas, utilise le favori ci-dessous.

**B. Favori Safari — sans rien installer**
1. Dans Safari, ajoute n'importe quelle page en favori (bouton Partager → **Ajouter un signet**), nomme-le « Bilan Commandes ».
2. Ouvre tes signets → **Modifier** → touche le favori → remplace l'adresse par le texte de [`favori-a-copier.txt`](favori-a-copier.txt) (tout copier, d'un bloc).
3. Sur amazon.fr (connecté, en version ordinateur), ouvre tes signets et touche **« Bilan Commandes »** : la pastille apparaît, touche-la pour lancer l'analyse.

Le favori charge le code depuis une **version figée** de ce dépôt (`@v1.4`) : personne ne peut modifier ce qui tourne dans ta session Amazon sans que tu changes de favori. Les résultats restent dans Safari, sur ton iPhone.

## Utiliser

1. Connecte-toi sur amazon.fr.
2. Clique le bouton **Analyser mes commandes** en bas à droite de n'importe quelle page Amazon.
3. Première analyse : environ 1 minute (laisse l'onglet ouvert). Ensuite, **Actualiser** prend 2 secondes : seules l'année en cours et la précédente sont relues. **Tout relire** refait tout.

Le bouton 👁 floute les montants (partage d'écran). La note s'affiche aussi sur l'icône de l'extension.

## Comment la note est calculée

Point de départ : **50**. Chaque critère ajoute ou retire des points. Le widget affiche le détail dans « Pourquoi X ? ».

| Critère | Effet | Calcul |
|---|---|---|
| Ancienneté | jusqu'à **+12** | +2 par année depuis la première commande |
| Volume | jusqu'à **+12** | +1 par tranche de 10 commandes |
| Dépenses | jusqu'à **+10** | +1 par tranche de 600 € (hors annulées) |
| Activité récente | **+3** ou **+6** | +3 dès 1 commande sur les 12 derniers mois, +6 dès 6 |
| Fiabilité | **+5** | Bonus si moins de 3 % d'annulations **et** moins de 5 % de retours |
| Taux d'annulation | jusqu'à **−20** | −2,5 par point de % au-delà de 3 % |
| Annulations récentes | jusqu'à **−10** | −2,5 par annulation au-delà de 2 sur les 12 derniers mois |
| Taux de retour | jusqu'à **−25** | −3 par point de % au-delà de 5 % (le critère le plus surveillé) |
| Montant remboursé | jusqu'à **−10** | −0,4 par point de % au-delà de 15 % des dépenses (un gros retour pèse plus qu'un petit) |

Résultat : **80+** excellent client · **65+** bon client · **45+** client moyen · **moins de 45** client à surveiller.

**Ce que l'extension ne peut pas voir** (et qui compte sûrement chez Amazon) : les remboursements sans renvoi d'article, les réclamations « colis non reçu », les litiges A-à-Z, les rétrofacturations bancaires, les comptes liés et les échecs de paiement.

## Bon à savoir

- Les commandes payées par **chèque-cadeau** apparaissent à 0,00 € chez Amazon : l'extension va chercher leur vrai prix sur la page récapitulative (bons de réduction déduits).
- Amazon **chiffre** le contenu de la liste des commandes et le déchiffre à l'affichage : l'extension charge donc chaque page dans un cadre invisible.
- Un **remboursement partiel** (un seul article d'une commande) peut ne pas être compté.
- **Cdiscount** : prise en charge expérimentale, jamais testée sur un vrai compte.
- Si Amazon modifie son site, l'extension peut cesser de fonctionner.

## Développement

- `lib.js` : lecture des commandes, montants, dates, statuts, calcul de la note.
- `content.js` : bouton, analyse des pages Amazon/Cdiscount.
- `widget.js` : rendu du widget et du menu.
- `background.js` : note sur l'icône.
- `favori.js` + `favori-a-copier.txt` : favori Safari (iPhone), charge l'extension depuis un tag figé.
- Tests : `node test.js`.
