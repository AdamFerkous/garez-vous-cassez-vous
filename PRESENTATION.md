# ParkMelun — Stationnement intelligent pour les etudiants

## Le probleme

Chaque matin, des centaines d'etudiants arrivent en voiture pres du Lycee Saint-Aspais a Melun (77). Ils tournent 10, 15, parfois 20 minutes dans les rues adjacentes a la recherche d'une place de stationnement libre.

Ce temps perdu a des consequences concretes :
- **Retards en cours** — un etudiant qui tourne dans les rues rate le debut de son cours
- **Stress inutile** — commencer la journee en cherchant une place met dans de mauvaises conditions
- **Pollution locale** — des dizaines de voitures qui circulent a vide dans un perimetre restreint
- **Congestion** — les rues etroites autour des ecoles deviennent des goulots d'etranglement aux heures de pointe

Ce probleme n'est pas specifique a Melun. Il concerne toutes les villes moyennes ou le reseau de transport en commun ne couvre pas suffisamment les zones scolaires.

---

## Notre solution

**ParkMelun** est une application mobile qui affiche en temps simule la disponibilite du stationnement de rue autour du Lycee Saint-Aspais.

L'idee est simple : avant de partir, l'etudiant ouvre l'app, regarde la carte, et sait immediatement **quelles rues ont des places libres** et **lesquelles sont saturees**.

### Ce que l'app affiche

- Une **carte interactive** centree sur le quartier du lycee
- Des **lignes colorees** sur chaque rue :
  - **Vert** : places disponibles (moins de 50% d'occupation)
  - **Orange** : modere (50-80% d'occupation)
  - **Rouge** : sature (plus de 80%)
- Un **marqueur** pour localiser le lycee
- Des **popups** au clic sur chaque rue : nom, niveau de disponibilite, nombre de places libres estimees
- Un **slider horaire** pour simuler la disponibilite a n'importe quelle heure de la journee

---

## Comment ca marche : le modele de simulation

L'application ne dispose pas de capteurs reels dans les rues. La disponibilite est **simulee** a partir d'un modele statistique qui reproduit les comportements de stationnement observes en milieu urbain.

### Les 5 facteurs du modele

#### 1. Courbe d'occupation urbaine de base (24h)

Nous avons modelise une courbe typique d'occupation du stationnement de rue dans une ville moyenne francaise :

```
Heure  | Occupation | Explication
-------|------------|----------------------------------
 3h    |    38%     | Residents gares pour la nuit
 6h    |    48%     | Premiers departs domicile-travail
 8h    |    72%     | Pointe du matin
12h    |    65%     | Pause dejeuner, commerces
14h    |    55%     | Creux d'apres-midi
17h    |    72%     | Retour domicile, pointe du soir
22h    |    46%     | Soiree calme, residents rentres
```

Le point important : **les rues ne sont jamais vides**. Meme a 3h du matin, environ 40% des places sont occupees par les vehicules des residents du quartier. C'est un comportement realiste que beaucoup d'applications de stationnement ignorent.

#### 2. Impact de la proximite scolaire

C'est le coeur de notre projet. Pendant les heures scolaires (7h-18h), les rues proches du lycee subissent une pression supplementaire :

| Proximite      | Impact     | Exemple                        |
|----------------|------------|--------------------------------|
| **Adjacent**   | +25%       | Rue Louis Beaunier (devant le lycee) |
| **Near**       | +15%       | Rue de Sampigny               |
| **Moderate**   | +7%        | Av. du Treizieme Dragons       |
| **Far**        | +2%        | Rues peripheriques             |

Cet impact est **module dans le temps** selon un profil horaire scolaire :
- **8h** : impact maximal (100%) — arrivee des etudiants
- **12h** : impact modere (60%) — mouvements pause dejeuner
- **14h** : impact reduit (55%) — certains sont repartis
- **17h** : impact fort (85%) — sortie des cours, retour des etudiants a leurs voitures
- **19h** : impact nul — fin de journee scolaire

Cela signifie qu'a 8h du matin, la Rue Louis Beaunier (adjacente au lycee) cumule :
- 72% de base + 8% zone centre + 25% impact ecole = **~97% d'occupation** (rouge vif)

#### 3. Bonus par zone geographique

Le centre-ville est structurellement plus dense que les quartiers peripheriques :

| Zone    | Bonus permanent |
|---------|----------------|
| Centre  | +8%            |
| Nord    | +3%            |
| Sud     | +2%            |
| Est     | +1%            |
| Ouest   | +0%            |

#### 4. Facteur capacite

Les petites rues (5-10 places) saturent plus facilement qu'un grand boulevard (30 places). Un seul vehicule supplementaire represente 20% d'occupation sur une rue de 5 places, contre 3% sur une rue de 30 places.

- Rues de 10 places ou moins : +5%
- Rues de 25 places ou plus : -3%

#### 5. Variation deterministe

Pour eviter que toutes les rues d'une meme proximite affichent exactement le meme taux, nous ajoutons une variation de +-4% basee sur un hash du nom de la rue et de l'heure. Cette variation est **deterministe** : la meme rue a la meme heure donne toujours le meme resultat, ce qui est plus realiste qu'un alea aleatoire.

---

## Choix techniques

### Stack technologique

| Composant       | Technologie      | Justification                          |
|-----------------|------------------|----------------------------------------|
| Framework mobile| **Ionic 8**      | Une seule codebase pour iOS et Android |
| Framework web   | **Angular 20**   | Standalone components, typage fort     |
| Cartographie    | **MapLibre GL JS** | Open-source, rendu WebGL fluide, gratuit |
| Tuiles          | **CARTO Positron**| Fond de carte epure, gratuit, sans cle API |
| Natif           | **Capacitor 8**  | Acces aux APIs natives (GPS, etc.)     |

### Pourquoi MapLibre et pas Google Maps ?

- **Gratuit et open-source** — pas de cle API, pas de quota, pas de facturation
- **Rendu WebGL** — les lignes colorees sont fluides meme sur mobile
- **Tuiles vectorielles** — plus legeres que les tuiles raster, chargement rapide
- **Coherent avec l'esprit Open Data** du projet

### Architecture de l'application

```
src/app/
  models/parking.model.ts          -- Interfaces TypeScript (typage fort)
  data/
    melun-parking.data.ts           -- 11 segments de rue, coordonnees GPS reelles
    melun-schools.data.ts           -- Localisation du lycee
  services/
    parking-simulation.service.ts   -- Moteur de simulation (5 facteurs)
  tab1/ -> Carte interactive
  tab2/ -> Info (legende, slider horaire, liste des rues)
  tab3/ -> Parametres (heure manuelle, a propos)
```

---

## Donnees utilisees

### Coordonnees GPS reelles

Chaque segment de rue a ete trace manuellement avec ses coordonnees GPS reelles extraites d'OpenStreetMap. L'application affiche les **vraies rues** autour du Lycee Saint-Aspais, pas des donnees fictives.

Rues cartographiees :
- Rue Louis Beaunier (2 segments, devant le lycee)
- Rue Emile Leclerc (2 segments)
- Rue Edmond Michelet
- Rue de Sampigny
- Rue de la Chasse
- Avenue du General Patton
- Avenue du Treizieme Dragons (3 segments)

### Capacites estimees

Les capacites de stationnement (nombre de places par rue) ont ete estimees a partir de la longueur des segments et de la largeur des rues, en comptant environ 1 place pour 6 metres lineaires.

---

## Demonstration

### Scenario 1 : "Je suis etudiant, il est 8h, ou me garer ?"

1. Ouvrir l'app sur l'onglet **Carte**
2. Les rues devant le lycee (Rue Louis Beaunier, Rue Emile Leclerc) sont **rouges** — saturees
3. Les rues un peu plus loin (Av. du Treizieme Dragons sud) sont **orange** — quelques places
4. Cliquer sur une rue orange pour voir le nombre de places libres estimees

### Scenario 2 : "A quelle heure les places se liberent ?"

1. Aller sur l'onglet **Info**
2. Deplacer le slider horaire de 8h vers 14h
3. Observer les rues passer progressivement du rouge a l'orange
4. A 20h, la plupart des rues sont orange (residents gares, mais la pression scolaire a disparu)

### Scenario 3 : "Comparer matin vs soir"

1. Onglet **Parametres** -> desactiver "Utiliser l'heure actuelle"
2. Revenir sur la **Carte**
3. Sur l'onglet **Info**, basculer entre 8h et 17h
4. Observer que les deux heures sont chargees mais pas les memes rues

---

## Perspectives d'evolution

### Court terme (realisable)

- **Donnees Open Data reelles** : la ville de Melun ou le departement 77 pourrait fournir des donnees de comptage de vehicules via des capteurs (boucles inductives, cameras). L'application est architecturee pour remplacer la simulation par des donnees API sans modifier l'interface.
- **Geolocalisation** : utiliser le GPS du telephone pour centrer la carte sur la position de l'etudiant et lui indiquer la rue libre la plus proche.
- **Notifications push** : prevenir l'etudiant 15 minutes avant son cours si les rues adjacentes sont deja saturees, pour qu'il parte plus tot ou choisisse un autre itineraire.

### Moyen terme

- **Historique et predictions** : accumuler les donnees reelles sur plusieurs semaines pour entrainer un modele predictif (machine learning) qui prevoit l'occupation a J+1.
- **Covoiturage integre** : si l'app detecte que le stationnement sera sature, proposer des options de covoiturage avec d'autres etudiants du meme lycee.
- **Multi-etablissements** : etendre a d'autres lycees et colleges de Melun, puis a d'autres villes de Seine-et-Marne.

### Long terme

- **Partenariat collectivites** : proposer l'outil aux mairies pour piloter leur politique de stationnement (zones bleues, creation de parkings, etc.)
- **Integration transport** : combiner stationnement + horaires de bus/train pour proposer l'option multimodale la plus rapide.

---

## Lien avec l'Open Data

Ce projet s'inscrit dans la demarche **Open Data** :

1. **Fond de carte** : OpenStreetMap (licence ODbL, donnees libres et collaboratives)
2. **Tuiles** : CARTO Positron (gratuites et ouvertes)
3. **Bibliotheque carto** : MapLibre GL JS (licence BSD, fork open-source de Mapbox)
4. **Donnees de rues** : extraites d'OpenStreetMap
5. **Code source** : le projet pourrait etre publie en open-source pour que d'autres villes l'adaptent

L'objectif a terme est de **consommer des donnees Open Data reelles** (comptages de vehicules, places de stationnement reglementees) publiees par les collectivites locales sur des portails comme data.gouv.fr ou data.iledefrance.fr.

---

## Conclusion

ParkMelun montre qu'avec des technologies open-source gratuites et un modele de simulation reflechi, on peut construire un outil utile pour un probleme quotidien concret. L'application est prete a passer de la simulation a des donnees reelles des qu'elles seront disponibles — il suffit de brancher une API a la place du moteur de simulation.
