# Jours Propres

Tracker visuel d'arrêt du cannabis, des clopes et des feuilles. Compteur d'argent, sans discours.

Site statique : `index.html`, `styles.css`, `logic.js`, `app.js`, `manifest.json`, `sw.js`, icônes et police. Pas de build, pas de serveur, pas de compte. Les données restent dans `localStorage` (clé `jours-propres`).

Ouvrir `index.html`, ou publier la racine du dépôt telle quelle. Le manifeste et l'icône permettent de l'ajouter à l'écran d'accueil iPhone. Le service worker met les fichiers en cache pour l'usage hors ligne.

Texte de l'interface en français. Les calculs sont dans `logic.js`.

```bash
node --test test/logic.test.js
```

## Défauts

Si rien n'est modifié dans Réglages :

| Réglage | Valeur |
| --- | --- |
| Total du jour | 22,30 € |
| Cannabis | 1 g / jour × 8 € / g = 8,00 € |
| Joint | 0,115 g |
| Clopes | 20 cigarettes × 13 € / 20 = 13,00 € |
| Feuilles | 1,30 € / jour |
| Carnet | OCB Slim, 1,25 € les 32 feuilles |

8,00 + 13,00 + 1,30 = 22,30. Le budget feuilles est le complément pour tomber juste : un carnet coûte 1,25 €, le total demandé est un peu au-dessus.

Modifier le total du jour rescale les grammes, les cigarettes et le budget feuilles pour que la somme retombe sur ce total. Modifier un prix ou une quantité recalcule le total.

## Ce qu'un jour compte

Trois cases. Allumée = ce poste est lâché = sa part est épargnée. Éteinte = consommé = sa part est cramée.

Montants du jour, avant le mode joints :

- Cannabis = grammes / jour × prix du gramme
- Clopes = cigarettes / jour × prix du paquet / cigarettes par paquet
- Feuilles = budget feuilles / jour

Le mode par joints ne change un montant que si la case correspondante est éteinte et que le nombre de joints est supérieur à 0.

- Cannabis cramé = joints × grammes par joint × prix du gramme
- Feuilles cramées = joints × prix du carnet / feuilles par carnet
- Mode activé mais nombre à 0 : on garde la part normale. Pas de journée à 0 €.
- Case allumée : les joints ne comptent pas, la part normale est épargnée.
- Les clopes ne passent pas par les joints. Le tabac roulé avec le cannabis n'est pas ajouté à la ligne clopes.

Le montant du jour = cannabis + clopes + feuilles, après cet ajustement. C'est la hauteur de la barre.

Le verdict du soir verrouille la journée et enregistre l'heure. Avant ça, aujourd'hui est un aperçu : cocher fait déjà monter le gros chiffre, décocher le fait redescendre. Le verdict fige les montants. On peut le rouvrir le jour même. Un jour passé ne se réédite pas.

| Situation | Statut | Calendrier | Argent |
| --- | --- | --- | --- |
| Trois cases allumées, verdict posé | Propre | Vert | Tout le montant du jour est épargné. Défauts, sans joints qui remplaceraient une case éteinte : +22,30 €. |
| Au moins une case éteinte, verdict posé | Raté | Rouge | Cases allumées épargnées, cases éteintes cramées. Barre rouge, hauteur = montant du jour. |
| Pas de verdict, jour passé ou futur | Sans verdict | Gris | Rien n'est ajouté. Un jour passé sans verdict casse la série. |
| Aujourd'hui, verdict pas posé | Aperçu | Gris, contour blanc | Les cases allumées montent dans le gros chiffre. Les cases éteintes sont en jeu sur la courbe rouge. |

Le gros chiffre part de 0 au clic sur Commencer. Il additionne l'épargné des jours verrouillés et l'aperçu d'aujourd'hui.

Un jour où l'on ne coche rien, puis que l'on verrouille, envoie tout le total sur la courbe rouge. Un jour passé sans ouverture reste gris : aucun verdict n'est inventé. La phrase d'introduction sur les jours sans coche parle des cases laissées éteintes, pas d'un jour jamais ouvert.

## Courbes

Les deux lignes partent du même point, le clic sur Commencer, à 0.

- Verte : épargné cumulé, vers le haut.
- Rouge : cramé cumulé, vers le bas.
- Écart au centre : épargné − cramé, aperçu du jour inclus.

Le dernier segment est en pointillés tant que le verdict du jour n'est pas posé. En dessous, une barre par jour. Vert si propre, rouge si raté, gris sans verdict. L'aperçu est plus clair.

## Série

Jours propres d'affilée. Si aujourd'hui n'est pas verrouillé, le compte part d'hier : aujourd'hui ne casse pas la série. Un jour raté, ou un jour déjà passé sans verdict, l'arrête.

Réinitialiser la série demande confirmation. L'historique reste. La série ne reprend qu'aux jours propres strictement postérieurs à la date de remise à zéro.

## Humeur

Curseur de 1 à 5. À 3 ou en dessous, une consigne à l'impératif s'affiche. La phrase dépend de la date, de l'humeur et du déclencheur, et ne change pas tant que ces trois-là restent les mêmes.

Déclencheurs : stress, ennui, soirée, manque, autre.

## Données

Tout tient dans `localStorage`, clé `jours-propres` : `startedAt`, réglages, jours, `streakEpoch`. Exporter télécharge ce JSON. Rien ne quitte l'appareil.

L'accueil ne revient pas une fois Commencer pressé.

## Fichiers

- `index.html` — page unique
- `styles.css` — thème sombre
- `logic.js` — calculs
- `app.js` — interface
- `manifest.json`, `sw.js`, `icons/` — écran d'accueil et hors ligne
- `fonts/` — Inter 200 et 300, licence SIL OFL (`fonts/OFL.txt`)
