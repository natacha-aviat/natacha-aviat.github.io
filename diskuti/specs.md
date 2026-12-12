# Specs — diskuti

Le service s’appelle diskuti. Statut : specs de la première version. Le repo public séparé s’ouvre au moment du prototype, pas avant.

## Intention

Une app web dont l’écran ressemble à une conversation avec une IA : menu des fils à gauche, grande fenêtre à droite, texte écrit en bas. La personne en face est toujours un humain, tiré au hasard. L’interface le dit en permanence.

Deux usages tiennent ensemble. On vient pour parler à quelqu’un plutôt qu’à un modèle. On vient aussi, surtout au début, pour montrer une idée, un texte, un blocage à un inconnu qui peut être un créatif. Le tirage reste aléatoire : l’autre n’est pas présenté comme un expert, et aucun salon ne trie les gens par métier.

Public de la première version : adultes francophones, avec une attention particulière pour les créatifs et pour les gens qui se méfient de l’IA.

## Nom

diskuti est le verbe espéranto pour discuter. Il se prononce dis-KOU-ti, l’accent sur le u. En français, la lecture tombe tout près de « discuter ».

Le mot s’écrit avec un k. À l’oral, il voisine Discuto (discuto.app, débats publics ; discuto.io, discussions d’équipe), l’app Discute, et Diskutier mit mir, un chat de dialogue politique en allemand. Aucun de ces services ne porte le nom diskuti.

Le 11 décembre 2026, diskuti.com, diskuti.fr, diskuti.org, diskuti.net, diskuti.io et diskuti.me ne sont pas enregistrés. Ce n’est pas une recherche de marque.

## Accès

La première version s’ouvre par un lien, sans être listée sur le site ni référencée. Ce lien est l’invitation. L’ouverture publique, trouvable depuis le site, vient ensuite.

Avant toute création de compte, la personne confirme avoir 18 ans. C’est une déclaration, pas une vérification d’identité.

## Compte

À la première entrée, l’app crée un identifiant aléatoire du type `w6mwmh5c` : huit caractères, minuscules et chiffres. La personne doit le noter. C’est la seule clé pour revenir, retrouver ses fils, et la seule prise pour un bannissement.

Il n’y a pas d’email, pas de mot de passe, pas de récupération. Un identifiant perdu est un compte perdu. L’écran qui l’affiche le dit avant de laisser continuer, et propose de le copier.

L’identifiant est un secret. L’autre personne ne le voit jamais. Côté serveur, on n’en garde qu’une empreinte. Le navigateur le conserve pour ne pas le redemander à chaque visite. Un champ « J’ai déjà un identifiant » sert sur un autre appareil.

Limite assumée : une personne bannie peut créer un nouvel identifiant. La v1 limite le rythme de création et les essais de connexion. En cas d’abus, le lien d’invitation peut être changé.

## Ce que chacun voit de l’autre

Un libellé : « un humain ». Pas de pseudo, pas de métier, pas d’avatar de robot, pas du mot assistant, pas du mot modèle.

Dans le menu, les fils se distinguent par le début du premier message, l’heure, et l’état de présence. Plusieurs humains restent ainsi discernables sans devenir des profils.

## Parcours

1. Lien d’invitation, confirmation des 18 ans.
2. Nouvel identifiant à noter, ou saisie d’un identifiant déjà noté.
3. Écran de conversation vide. Le texte d’accueil dit qu’un humain répondra, parfois tout de suite, parfois plus tard. Trois amorces peuvent remplir la zone d’écriture, par exemple une fin de texte qui bloque, une phrase à relire, une idée de projet. L’amorce est un raccourci, pas une catégorie de tirage.
4. L’envoi du premier message met ce texte dans la file.
5. S’il existe au moins un autre humain en ligne, l’un d’eux est tiré au hasard. Il voit l’extrait, avec deux actions : Répondre, Passer.
6. Passer renvoie le message dans la file, vers quelqu’un d’autre. La personne qui a écrit voit toujours « En attente d’un humain ». Elle n’apprend pas qu’on a passé.
7. Si personne n’est en ligne, ou si tout le monde a passé, le message attend. Au retour de quelqu’un, le tirage reprend.
8. La première réponse lie les deux identifiants. Le fil reste dans les deux menus. Les allers-retours durent autant que les deux le veulent.
9. Chacun peut ouvrir un nouveau fil pendant que d’autres attendent.

Tout le monde pose et tout le monde peut être tiré au sort. Une offre entrante n’interrompt pas le fil déjà ouvert : elle s’ajoute en haut du menu.

Une offre sans réponse pendant deux minutes, alors que la personne est en ligne, revient dans la file. Si la personne se déconnecte avant de répondre, l’offre y revient tout de suite.

Passer n’existe qu’avant la première réponse. Ensuite, on peut fermer, bloquer ou signaler.

## Présence

En ligne : l’onglet a donné signe de vie dans les dernières 45 secondes. Sinon, hors ligne.

États visibles :

- En attente d’un humain, tant que le premier message n’a pas reçu de réponse.
- En ligne, ou hors ligne, une fois le fil lié.
- En train d’écrire, seulement dans le fil ouvert, quand l’autre tape.

Il n’y a pas d’email ni de notification hors de l’app. Une réponse tardive apparaît au retour, avec l’identifiant noté. Un fil non lu est marqué dans le menu.

## Interface

Structure commune aux apps de conversation, identité propre. On ne reprend ni la palette ni la typographie de Claude ou de ChatGPT.

Ordinateur : menu à gauche, conversation à droite, zone d’écriture fixe en bas.
Téléphone : la conversation en plein écran, le menu dans un panneau.

Le mot « humain » reste dans l’en-tête du fil ouvert, avec l’état de présence. Le premier envoi d’un compte n’est pas instantané : un court délai et une limite de nouveaux fils réduisent les envois automatiques. Les signalements et le bannissement par identifiant complètent ce garde-fou. Il n’y a pas de file d’approbation manuelle de chaque personne, parce que l’entrée se fait par le lien et que tout le monde répond.

Texte seulement. Pas d’images, pas de pièces jointes, pas de voix.

## Visibilité des échanges

Un fil est privé entre les deux identifiants. L’un peut proposer de le rendre public. Il le devient si l’autre accepte. Les deux restent « un humain ». Pas d’identifiant sur la page publique.

Une page Lectures liste ces fils. En v1 elle est derrière le même lien d’invitation. Chacun des deux peut remettre le fil en privé. Fermer le compte retire aussi ses fils publics.

## Modération

Depuis un fil : bloquer, signaler, fermer.

Bloquer ferme la conversation des deux côtés et empêche un nouveau tirage entre ces deux identifiants. L’autre voit « Cette conversation est fermée. »

Signaler envoie le fil dans une vue réservée à l’admin. Depuis cette vue, on lit l’échange et on peut bannir l’identifiant. Un identifiant banni ne peut plus se connecter. Ses fils ouverts se ferment.

Règles affichées avant le premier envoi : 18 ans et plus, pas d’échange sexuel, pas de menace, pas de données privées d’un tiers, pas d’arnaque. Le texte exact tiendra dans l’écran d’entrée.

## Langue

Interface en français. Un seul pool de tirage. Pas de détection de langue en v1.

## Données

Les messages restent tant que le fil existe. Effacer le compte efface les messages, retire les publications et oublie l’empreinte de l’identifiant, sauf si cet identifiant a été banni : l’empreinte bannie est conservée pour que la connexion reste refusée.

Les messages ne servent pas à entraîner un modèle et ne sont pas vendus.

## Technique

Repo GitHub public au démarrage du prototype. D’ici là, ces specs restent dans `natacha-aviat.github.io/diskuti`.

Client web unique, utilisable au clavier sur ordinateur et sur téléphone. Données, file d’attente, présence et fils : Supabase, région Union européenne. Le temps réel passe par Supabase Realtime. L’admin est une page protégée par un secret d’environnement.

Le prototype est gratuit pour les gens qui ont le lien.

## Hors de la première version

Adresse publique sur le site, anglais, pseudos, thèmes de tirage, images, fichiers, email quand une réponse arrive, récupération d’identifiant perdu, vérification d’âge au-delà de la déclaration.

## Critères du prototype

Deux navigateurs, deux identifiants.

- A envoie un premier texte. B, en ligne, le reçoit et peut passer : le texte revient dans la file sans que A change d’état.
- B répond : le fil reste des deux côtés, et les messages suivants passent en direct.
- B ferme l’onglet : A voit hors ligne. B revient avec son identifiant et retrouve le fil.
- Personne en ligne : A voit « En attente d’un humain ».
- Bannir l’identifiant de B bloque sa reconnexion et ferme ses fils.
- Un fil ne devient public que si A et B l’acceptent. L’un des deux peut le retirer.

## Points tranchés dans ces specs

Le lien d’invitation et l’ouverture « sur invitation » sont une seule chose : URL non listée, puis mise en public plus tard.

Le garde-fou à l’entrée est la déclaration des 18 ans, le délai du premier envoi, la limite de rythme et le bannissement. Ce n’est pas une validation manuelle de chaque répondant.

Le côté créatif est dans le texte d’accueil et les amorces. Le tirage, lui, est aveugle.
