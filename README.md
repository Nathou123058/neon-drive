# NEON DRIVE

Fond d'écran animé **cyberpunk / synthwave** pour Windows (via [Lively Wallpaper](https://github.com/rocksdanister/lively)) + **Neon Arsenal**, une caisse holographique qui range les icônes du bureau.

![Neon Drive sur deux écrans](docs/preview.jpg)

## Fond d'écran animé

Pensé pour **deux écrans** (une seule scène de 3840×1080 étalée sur les deux), il s'adapte aussi à un seul écran.

- Soleil rétro, montagnes en fil de fer, grille néon qui défile, étoiles filantes qui passent d'un écran à l'autre
- Ville vivante : des gens allument/éteignent la lumière et passent derrière les fenêtres, télés qui scintillent, enseignes néon qui grésillent, voitures volantes, projecteurs, drone, globe holographique
- **Combats de sabres** sur les toits (parades, coups de pied, saltos, étincelles)
- **Interactif** : attrape un combattant à la souris, il passe au premier plan, retombe sur la grille… puis repart d'un salto sur son toit
- Horloge HUD avec effet glitch et égaliseur qui réagit au son du PC
- Léger : 30 images/s par défaut (60 pendant qu'on joue avec), mis en pause automatiquement quand un jeu est en plein écran

![La ville](docs/city.jpg)

<img src="docs/grab.jpg" width="320" alt="Un combattant attrapé au premier plan">

Réglages dans Lively › Neon Drive › *Personnaliser* : vitesse, couleur, texte sous l'horloge, ville à gauche ou à droite, combats, voitures, images/s…

## Le jeu (v2.0)

Clique sur **▶ JOUER** sous l'horloge : un jeu en monde ouvert démarre dans le fond d'écran, inspiré du genre sans rien copier.
- Une île de 1,6 km avec une ville vivante : circulation, passants, bagarres, accidents, braquages, gangs.
- Véhicules à conduire ou à voler : voitures, motos, bateaux, hélicoptères, char et avion de chasse de la base militaire.
- Armes et équipement, police de 1 à 6 étoiles, prison avec évasions.
- Maisons à acheter ou à cambrioler, histoire en 8 chapitres, quêtes, économie, téléphone, sauvegarde automatique.
- Échap ouvre le menu (volume, commandes, réinitialiser) et X quitte le jeu.

**Mises à jour automatiques :** quand une nouvelle version sort, une fenêtre propose de l'installer. Elle remplace l'ancienne toute seule.

## Neon Arsenal (la caisse)

<img src="docs/arsenal.jpg" width="200" align="right" alt="La caisse Arsenal">

- Les icônes du bureau sont rangées : on profite du fond d'écran
- **Double-clic** sur la caisse : le couvercle s'ouvre et toutes les icônes en sortent en volant jusqu'à leur place exacte
- Ce sont ensuite les vraies icônes, utilisables normalement
- Elles se rangent toutes seules au bout de **5 minutes**
- **Glisser une appli ou un fichier sur la caisse** l'ajoute au bureau
- Clic-glisser pour déplacer la caisse · clic droit pour le menu (ranger / quitter)

## Installation

1. Télécharge `NeonDrive.zip` dans les [Releases](../../releases)
2. Lance `NeonDrive-Setup.exe` et choisis ce que tu veux installer
   (installe Lively Wallpaper automatiquement si besoin, règle le mode « étendu » s'il y a plusieurs écrans)
3. Pour tout enlever : relance l'installateur › *Tout désinstaller*

> L'exe n'est pas signé : Windows SmartScreen peut afficher « Windows a protégé votre ordinateur » › *Informations complémentaires* › *Exécuter quand même*.

Installation manuelle du fond seul : copie le dossier `wallpaper/` dans Lively (glisser-déposer dans la bibliothèque).

## Compiler

Windows 10/11 avec .NET Framework 4.8 (inclus dans Windows). Le script utilise le compilateur de Visual Studio s'il est présent, sinon celui de .NET Framework.

```powershell
.\build.ps1
```

Produit `dist\NeonArsenal.exe`, `dist\NeonDrive-Setup.exe` et `dist\NeonDrive.zip`.

## Structure

| Dossier | Contenu |
|---|---|
| `wallpaper/` | Le fond d'écran web pour Lively (HTML/Canvas, aucune dépendance) |
| `arsenal/` | La caisse Neon Arsenal (C# / WPF) |
| `setup/` | L'installateur (C# / WPF) |

## Licence

MIT
