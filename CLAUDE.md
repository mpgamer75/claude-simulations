# Consignes pour Claude Code

Cinq pages WebGL2 sans bibliothèque ni compilation, qui partagent les modules de `commun/`. Interface et commentaires en français.

## Commandes
- `node serveur.js` : http://localhost:8080 (`npm run telephone` pour l'ouvrir au réseau local)
- `Lancer.bat` ou `node outils/lancer.js [dossier]` : fenêtre à part, sur la carte graphique dédiée
- `node outils/capture.js <dossier> "<temps…>" 1280x720 [essai]` : captures dans `captures/`, code de sortie 1 si erreur
- `node outils/champignon.js <essai> '{"cn":0.005}'` : règle le solveur sans navigateur
- `node outils/test-lancement.js` : ouvre et lance les cinq simulations comme ordinateur et comme iPhone ; à lancer avant chaque commit
- `node outils/test-son.js` : à lancer après toute modification de `advance`, `recul` ou `seekW` dans `point-zero/main.js`
- `node outils/test-kerr.js` : à lancer après toute modification de `trou-noir-kerr/physique.js`

Les essais ouvrent leur navigateur par `outils/navigateur.js` : carte dédiée par défaut, `GPU=integre` pour la puce intégrée (avec Edge), `GPU=0` pour le rendu logiciel.

## Structure
Chaque dossier : `index.html` (page, styles, textes), `shaders.js` (GLSL), `main.js` (état, caméra, interface, boucle), `son.js` ou `audio.js` (WebAudio).
- `commun/` : `gpu.js` (puce, paliers, compilation, qualité adaptative, pastille), `vol.js` (déplacement libre), `ciel.js` (étoiles et Voie lactée réelles), `son.js` (moteur sonore `Onde`), `sons/` (enregistrements du National Park Service, à créditer).
- `trou-noir-kerr/physique.js` : géodésiques et repères de l'observateur, aussi module Node. `lanterne-noire/lune.js` : la lune.
- `point-zero/solver.js` : `SITES` (paramètres des quatre essais), `physique(site)` (choc, boule de feu, flux), `solve(site)` (Navier-Stokes axisymétrique, 180 images). Sert de Web Worker, de script de page et de module Node.
- `point-zero/main.js` : `VIS` règle le décor de chaque essai (ciel, relief, nuages bas, teintes).
- `mer-des-harpes/` : `moteur.js` (moteur et dunes), `gl-monde.js` et `gl-rendu.js` (shaders), `monde.js` (maillages et lieux), `film.js` (plans), `balade.js` (voler, marcher, à bord d'un esquif, avec les voiles). `dunes.png` code l'altitude sur R et G ; 160 m = 65535, comme `DUNE_MAX`.

Crochets de test dans la console : `__sim` (Point zéro), `__bh` (Kerr), `__erg` (Harpes), `__tv` (Traversée), `__ln` (Lanterne). `window.__test = 1` avant le chargement arrête la boucle d'affichage.

## Profils de qualité
Chaque `main.js` choisit téléphone ou ordinateur (`TEL` ou `coarse`), forçable par `?qualite=telephone|ordinateur`, puis un palier `Gpu.palier` : 0 téléphone, 1 puce intégrée, 2 carte dédiée (`?qualite=ultra`). L'ordinateur doit toujours rester au-dessus du téléphone. Les chemins restent relatifs : le site doit marcher à la racine comme dans un sous-dossier (GitHub Pages).

## Pièges déjà rencontrés
- `texture()` avec mipmaps dans une boucle ou une branche est indéfini sur un vrai GPU (défauts sur Metal et Direct3D). Utiliser `textureLod` avec un niveau calculé.
- Direct3D déroule les boucles à borne constante et recopie les fonctions : la compilation devient très longue. Passer les bornes en uniformes et couper les gros shaders. La vraie compilation a lieu au premier dessin, d'où les images à blanc pendant la barre de chargement.
- GLSL réserve le préfixe `gl_`, même pour une variable. Les textures R32F et RGBA32F se lisent en `NEAREST`. Chaque sampler déclaré veut une texture du bon type, jamais celle de la cible en cours.
- Une relecture asynchrone du GPU n'aboutit jamais dans une seule tâche JavaScript : les scripts d'essai doivent rendre la main entre deux dessins.
- Marche dans le relief : filtrer l'altitude à l'échelle du pas et garder assez d'itérations, sinon des crêtes sont sautées.
- Point zéro : la détonation part une seule fois par tir (`S.boum`). Ne jamais la déclencher en comparant seulement front et caméra à chaque image.
- iPhone : mode économie = 30 images/s. La qualité adaptative ne doit pas le prendre pour un manque de puissance.
- Les textures V de Point zéro ont quatre canaux utiles : vitesse, condensation, activité.

## Limites à respecter
- Point zéro montre des effets connus et publics. Pas de conception d'arme, pas de ciblage, pas de carte de dégâts sur une ville.
- La mer des Harpes, La Traversée et La Lanterne noire sont des créations originales : ne pas y reprendre noms, logos ou dessins d'une œuvre protégée.
- Le modèle de nuage est réglé pour approcher les altitudes observées. Ne pas le présenter comme une prédiction.

## Pas encore vérifié
Contrôlé sur un portable RTX 4060 et Intel UHD : lancement des cinq pages, cadence, captures. Les sons ont été mesurés (niveaux, spectres), jamais écoutés. Restent à essayer : un vrai iPhone, la capture de la souris, une manette, et une écoute au casque pour régler l'équilibre, surtout dans La mer des Harpes dont le son est le plus récent.
