# Claude Simulations

Cinq simulations 3D en temps réel, écrites en WebGL2 et JavaScript purs : ni bibliothèque, ni étape de compilation. Le son mêle de vrais enregistrements du domaine public et de la synthèse physique.

| Dossier | Simulation |
|---|---|
| `point-zero/` | Quatre essais nucléaires historiques (Trinity, Licorne, Castle Bravo, Tsar Bomba) |
| `trou-noir-kerr/` | Trou noir en rotation, géodésiques et disque d'accrétion |
| `mer-des-harpes/` | Désert original : film, vol, marche, caravane à voiles, créatures |
| `la-traversee/` | Un vaisseau franchit un trou de ver |
| `lanterne-noire/` | Un micro trou noir s'évapore sur une lune |

On se déplace librement dans les cinq, avec « Vol libre » ou « Explorer librement » : ZQSD pour avancer, souris pour regarder, Espace et C pour monter et descendre, Maj pour accélérer, molette pour la vitesse. Sur téléphone, pouce gauche pour avancer, pouce droit pour regarder.

## Lancer

Il faut seulement [Node.js](https://nodejs.org). Aucune installation de paquets.

**Sous Windows**

Double-clic sur `Lancer.bat`. Les simulations s'ouvrent dans une fenêtre à part de Chrome, Edge ou Brave, sur la carte graphique dédiée.

**Sur tout ordinateur**

```
npm start
```

Ouvrir http://localhost:8080 et choisir une simulation. Chaque dossier est complet et indépendant : `http://localhost:8080/point-zero/`, etc.

**Sur téléphone, même Wi-Fi que l'ordinateur**

```
npm run telephone
```

Ouvrir sur le téléphone l'adresse affichée. Si rien ne s'ouvre, autoriser Node.js dans le pare-feu, sur les réseaux privés.

**Sans ordinateur**

Sur GitHub : Settings > Pages > Deploy from a branch > `main` / `(root)`. Les simulations s'ouvrent alors à l'adresse https://mpgamer75.github.io/claude-simulations/, visible par tout le monde.

Un double-clic sur `index.html` ne suffit pas : les calculs en arrière-plan et les images demandent un serveur.

## Carte graphique

Sur un portable à deux puces, le navigateur dessine sur la puce intégrée et ignore la demande de la page : la carte dédiée reste à 0 %. Deux solutions :

- lancer les simulations avec `Lancer.bat` ;
- dans Windows, Paramètres > Système > Affichage > Graphiques : choisir le navigateur, puis « Performances élevées ». Fermer ensuite complètement le navigateur et le rouvrir.

La pastille en haut à droite de chaque simulation donne le nom de la puce utilisée et la cadence.

## Qualité

Chaque page choisit un palier (téléphone, puce intégrée ou carte dédiée), puis la définition s'adapte à la vitesse de l'appareil. Images par seconde mesurées sur un portable :

| | RTX 4060 | Intel UHD, définition réduite |
|---|---|---|
| Point zéro | 93 à 135 | 79 à 85 |
| Trou noir de Kerr | 144 | 67 |
| La mer des Harpes | 91 à 123 | 52 à 75 |
| La Traversée | 97 à 144 | 53 à 82 |
| La Lanterne noire | 95 à 143 | 43 à 50 |

Pour forcer un palier, ajouter `?qualite=telephone`, `?qualite=ordinateur` ou `?qualite=ultra` à l'adresse d'une simulation. Le premier chargement peut prendre une quinzaine de secondes, le temps que la carte prépare ses programmes ; les suivants sont rapides.

## Outils

```
npm install                                             # une fois ; les essais utilisent Chrome ou Edge
npm run capture -- point-zero "35 130" 1280x720 bravo   # images dans captures/
npm run champignon -- tsar                              # altitude du nuage, sans navigateur
npm run test:lancement                                  # les cinq, comme ordinateur puis comme iPhone
npm run test:son                                        # une seule détonation par tir, malgré les zooms
npm run test:kerr                                       # physique du trou noir : ombre, orbites, horizon
```

Les essais tournent sur la carte dédiée. `GPU=integre` devant une commande prend la puce intégrée, `GPU=0` le rendu logiciel. `outils/dunes/` contient les générateurs des images de dunes.

Les limites de chaque modèle sont écrites dans le panneau d'information de chaque simulation.

## Sources

- Enregistrements (`commun/sons/`) : National Park Service, États-Unis, domaine public. [Galerie sonore](https://www.nps.gov/subjects/sound/gallery.htm), [Yellowstone](https://www.nps.gov/yell/learn/photosmultimedia/soundlibrary.htm), [Rocky Mountain](https://www.nps.gov/romo/learn/photosmultimedia/soundlibrary.htm).
- Voie lactée : NASA's Scientific Visualization Studio, Ernie Wright, [Deep Star Maps 2020](https://svs.gsfc.nasa.gov/4851) (Hipparcos-2, Tycho-2, Gaia DR2). Étoiles brillantes : Yale Bright Star Catalogue.
