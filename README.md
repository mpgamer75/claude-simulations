# Claude Simulations

Cinq simulations 3D en temps réel, écrites en WebGL2 et JavaScript purs : ni bibliothèque, ni étape de compilation. Le son est synthétisé dans le navigateur.

| Dossier | Simulation |
|---|---|
| `point-zero/` | Quatre essais nucléaires historiques (Trinity, Licorne, Castle Bravo, Tsar Bomba) |
| `trou-noir-kerr/` | Trou noir en rotation, géodésiques et disque d'accrétion |
| `mer-des-harpes/` | Désert original : film et vol libre |
| `la-traversee/` | Un vaisseau franchit un trou de ver |
| `lanterne-noire/` | Un micro trou noir s'évapore sur une lune |

## Lancer

Il faut seulement [Node.js](https://nodejs.org). Aucune installation de paquets.

**Sur ordinateur**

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

## Qualité

Le profil est choisi seul, puis la définition s'adapte à la vitesse de l'appareil.

| | Téléphone | Ordinateur |
|---|---|---|
| Point zéro | 84 pas, bruit 96³ | 124 pas, bruit 128³, nuage plus défini |
| Trou noir de Kerr | 170 pas | 245 pas, plus fins |
| La mer des Harpes | 110 pas, ombres 1024, dunes 1024² | 230 pas, ombres 3072, dunes 2048² |
| La Traversée | 130 pas | 200 pas, 250 en Ultra |
| La Lanterne noire | 130 pas | 200 pas, 280 en Ultra |

Pour forcer un profil, ajouter `?qualite=ordinateur` ou `?qualite=telephone` à l'adresse d'une simulation.

## Outils

```
npm install
npx playwright install chromium
npm run capture -- point-zero "35 130" 1280x720 bravo   # images dans captures/
npm run champignon -- tsar                              # altitude du nuage, sans navigateur
npm run test:lancement                                  # les cinq, comme ordinateur puis comme iPhone
npm run test:son                                        # une seule détonation par tir, malgré les zooms
```

`GPU=1` devant une commande utilise la carte graphique. `outils/dunes/` contient les générateurs des images de dunes.

Les limites de chaque modèle sont écrites dans le panneau d'information de chaque simulation.
