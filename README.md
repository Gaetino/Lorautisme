# Lor’Autisme

Site statique de démonstration en français. Le site public est entièrement dans `docs/`. Les PDF, affiches, images et le diaporama d’origine sont conservés à la racine pour le travail éditorial. Le site n’a besoin ni de compilation, ni de compte, ni de service payant pour fonctionner.

## Lancer sur cet ordinateur

Depuis le dossier du projet, lancez l’une des commandes suivantes avec Python 3.

```powershell
python tests/serve.py
python tests/serve.py --port 8775 --prefix LORAUTISME
```

Ouvrez respectivement [http://127.0.0.1:8000/](http://127.0.0.1:8000/) ou [http://127.0.0.1:8775/LORAUTISME/](http://127.0.0.1:8775/LORAUTISME/). L’adresse avec préfixe reproduit un site de projet GitHub Pages. Arrêtez le serveur avec Ctrl+C. Le double-clic sur un fichier HTML ne permet pas de charger les fichiers JSON ni d’activer le cache hors connexion.

## Modifier le site

| Donnée | Fichier |
| --- | --- |
| Logo, description, coordonnées, réseaux, adhésion et mentions | `docs/data/config.json` |
| Actualités | `docs/data/news.json` |
| Agenda | `docs/data/events.json` |
| Ressources | `docs/data/resources.json` |
| Couleurs, polices et espacements généraux | `docs/css/main.css`, variables sous `:root` |
| Palettes des cartes et des rubriques | Classes `.tone-…` dans `docs/css/components.css` |
| Mise en forme des outils et grands boutons | `docs/css/tools.css` |

Dans le pied de page, ouvrez **Administration locale**. Choisissez le type de contenu, complétez les champs, consultez l’aperçu et enregistrez la saisie dans la liste. Exportez le fichier JSON avant de fermer l’onglet. L’import remplace la liste de la session après confirmation. L’export valide les champs requis, les identifiants, les dates, la cohérence des bornes et les liens.

- **Nouvelle actualité**. Saisissez le titre, le résumé, la catégorie, l’article complet et la date de publication. L’identifiant proposé par le formulaire peut être ajusté lors de la création. Gardez-le stable après publication pour conserver le lien `article.html?id=identifiant`.
- **Nouvel événement**. Renseignez le début avec ou sans heure. Ajoutez une fin, un lieu, des informations pratiques et, si disponible, un lien externe. Le formulaire enregistre l’heure en France métropolitaine avec son décalage UTC. Dans le JSON, utilisez `2027-07-03` pour une journée entière, ou `2027-07-03T14:00+02:00` pour un horaire. Si un événement couvre plusieurs journées entières, la date de fin couvre également cette journée.
- **Nouvelle ressource**. Utilisez une adresse HTTPS ou le chemin d’un document dans le site. Activez « Téléchargement local » pour proposer l’enregistrement du fichier directement depuis le site.
- **Image**. Placez un fichier optimisé dans `docs/assets/images/`, puis renseignez un chemin relatif tel que `assets/images/ma-photo.webp` et un texte alternatif. Placez les documents téléchargeables dans `docs/assets/documents/`.
- **Démonstration**. Activez la case prévue à cet effet pour afficher la mention « Démonstration ». Les trois articles de départ sont des exemples éditoriaux, dont deux reprennent des annonces du dossier. Les dates d’article sont des dates d’exemple. L’atelier et le café échange sont fictifs.

### Ajouter un outil

1. Créez un dossier sous `docs/tools/`. Reprenez le gabarit HTML d’un outil existant avec les mêmes chemins relatifs, un `data-page` propre et un module qui exporte `render(main)`.
2. Ajoutez l’entrée au registre `docs/js/registry.js` et l’import dans `docs/js/main.js`. Utilisez `toolFrame` de `docs/js/toolkit.js` pour la navigation et le mode plein écran.
3. Si l’outil enregistre des réglages, déclarez une valeur initiale et son validateur avec `defineState`. Incluez le module dans la liste `stateModules` pour les opérations d’export, d’import et d’effacement. Prévoyez une migration ou une hausse de version du format si le nouveau schéma ne peut pas charger les anciens exports.
4. Ajoutez la page et ses modules à la liste de préchargement de `docs/sw.js`. Vérifiez le fonctionnement avec et sans connexion.

### Installer ou utiliser les outils hors connexion

Visitez le site en HTTPS ou sur l’adresse locale ci-dessus. Sur un navigateur compatible, utilisez l’option d’installation ou d’ajout à l’écran d’accueil. Sur iPhone et iPad, cette option est accessible depuis le menu Partager de Safari. Le raccourci ouvre l’espace outils. Attendez la fin du premier chargement en ligne avant d’essayer hors connexion.

Dans **Mes routines → Régler les minuteurs des routines**, indiquez des minutes et des secondes pour chaque action. Les champs vides ou à zéro laissent l’étape sans minuteur. Les durées de départ sont modifiables. Un bip doux signale la fin du décompte, et vous pouvez le désactiver ici ou couper tous les sons depuis l’espace outils.

Dans **Créer sa frise de pictogrammes**, recherchez des pictogrammes et composez une suite à réordonner ou à légender. **Mon planning visuel** permet de placer des activités dans quatre moments de la journée avec une heure facultative. **Scénarios sociaux** propose des exemples à lire, à imprimer ou à copier dans la frise pour les adapter. Pour ces trois outils, **Imprimer / Enregistrer en PDF** ouvre la boîte de dialogue du navigateur. Le bouton **Télécharger le PNG** crée directement une image. Les 38 pictogrammes sont disponibles hors connexion après le premier chargement.

Les préférences sont propres au navigateur et à l’appareil. Dans **Espace outils → Réglages et données locales**, vous pouvez couper tous les sons, exporter, importer ou effacer les réglages. Un export peut contenir les images ajoutées aux routines. Il n’y a ni compte, ni historique de sélection des émotions.

### Mettre à jour le cache

À chaque livraison de code, remplacez `v4` (ou la version en cours) dans `cacheName` de `docs/sw.js`. Ajoutez à la liste `paths` les fichiers indispensables hors connexion et retirez les chemins supprimés. Le navigateur installe la nouvelle version lorsque les fichiers sont disponibles. Il l’active après la fermeture des anciens onglets ou des fenêtres de l’application. Les fichiers JSON sont consultés sur le réseau en priorité et servis depuis le cache hors connexion.

## Déployer sur GitHub Pages

1. Créez ou ouvrez le dépôt autorisé sur GitHub. GitHub Pages est disponible sur les dépôts publics avec GitHub Free.
2. Lors du premier envoi, ajoutez `docs/` et, si vous le souhaitez, le README et les tests. Gardez les sources de travail à la racine hors du dépôt public tant que les droits et les informations personnelles n’ont pas été vérifiés. Une publication via GitHub Desktop ou via les commandes Git est possible.
3. Dans le dépôt, ouvrez **Settings → Pages → Deploy from a branch**. Sélectionnez la branche de publication, par exemple `main`, puis `/docs` et **Save**. GitHub affiche l’URL lorsque le déploiement aboutit. Les chemins du site fonctionnent aussi sous `https://utilisateur.github.io/LORAUTISME/`. [Documentation GitHub Pages](https://docs.github.com/fr/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site)
4. Pour publier un nouveau contenu, exportez le JSON depuis l’administration, remplacez le fichier du même nom sous `docs/data/`, puis envoyez le changement sur la branche de publication. Si vous ajoutez une image ou un document, envoyez aussi ce fichier. Consultez ensuite le site et vérifiez le contenu.

Le site est fourni en local. La direction de publication reste à compléter et les coordonnées ainsi que les droits de diffusion des visuels fournis sont à confirmer par l’association avant mise en ligne.

## Sources et crédits

- Logo et affiche de l’apéro échange fournis par Lor’Autisme. Le site reprend l’emblème comme marque de navigation et icône d’application. Le visuel Ciné Relax a servi à transcrire l’événement. L’affiche du film et le diaporama original restent dans le dossier source.
- Les fiches PDF utilisent du texte créé pour le projet. La fiche pour le collège adapte le support de sensibilisation fourni par Lor’Autisme. Diffusion de ces documents par l’association après validation.
- L’illustration `docs/assets/images/familles-au-jardin.webp` a été créée avec ImageGen intégré.

<details>
<summary>Prompt de l’illustration</summary>

> Landscape editorial hero illustration for French family-support association Lor’Autisme. Contemporary hand-painted gouache on softly textured paper, sophisticated magazine illustration, generous calm areas, sage green foliage, soft blue and warm butter yellow accents, muted warm ochre and cream. In a sunlit neighborhood garden at a wooden table, a small multigenerational group of adults and children are calmly spending time together; one child quietly draws and a nearby adult and another child look at the drawing with gentle interest, with natural distinct poses, diverse skin tones and understated European everyday clothing. Relaxed atmosphere without forced eye contact. Main group in central and lower part, lush but simple foliage and a soft sky in upper area, enough edge space to crop into an arched rounded frame. No lettering, no logos, no puzzle pieces, no badges, no text. Wide 4:3 visual.

</details>

- Les pictogrammes des trois supports visuels sont de Sergio Palao pour ARASAAC. Le titulaire est le Gobierno de Aragón. Les PNG locaux, les scénarios qui les intègrent et les supports exportés sont sous licence CC BY-NC-SA 4.0. Les exports imprimés ou en PNG incluent le crédit. Le catalogue est dans `docs/data/pictograms.json`. [Catalogue ARASAAC](https://arasaac.org/pictograms/search) · [Conditions d’utilisation](https://arasaac.org/terms-of-use) · [Licence CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/)
- Les pictogrammes Unicode des autres outils et les polices sont rendus avec les ressources système de l’appareil. Les pictogrammes ARASAAC sont servis par le site, depuis `docs/assets/pictograms/arasaac/`.
- La fiche de l’association a servi à vérifier la date de création et le siège. Les annonces de l’association ont servi à vérifier les liens d’adhésion et de bénévolat. [Annuaire des Entreprises](https://annuaire-entreprises.data.gouv.fr/entreprise/lor-autisme-104945407), [JeVeuxAider.gouv.fr](https://www.jeveuxaider.gouv.fr/organisations/38685-lorautisme), [HelloAsso](https://www.helloasso.com/associations/lor-autisme/adhesions/adhesion)

## Rejouer les tests

Avec Chrome déjà installé, exécutez les commandes ci-dessous après avoir démarré le serveur. Playwright sert uniquement aux tests.

```powershell
python -m pip install playwright
python tests/browser.py --channel chrome --captures captures
python tests/browser.py --channel chrome --url http://127.0.0.1:8775/LORAUTISME/ --functional-only
```

Le paramètre facultatif `--axe chemin/vers/axe.min.js` lance les vérifications automatisées axe pour les règles WCAG A et AA jusqu’à WCAG 2.2. Les captures couvrent l’accueil, l’agenda, l’espace outils, le timer, les réglages des routines et les supports de pictogrammes. Les tests de contenu utilisent le 29 novembre 2026 comme date de référence.
