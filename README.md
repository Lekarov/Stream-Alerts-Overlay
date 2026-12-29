<div align="center">

# 🩸 Blood Alerts — Diablo Edition

**Widget d'alertes pour stream (Twitch / OBS / StreamElements), habillé aux couleurs de Diablo.**

[![License](https://img.shields.io/badge/license-libre%20d%27utilisation-green.svg)](#-accès--licence)
[![Langue](https://img.shields.io/badge/langue-fran%C3%A7ais-blue)](#)
[![Status](https://img.shields.io/badge/status-active-brightgreen)](#)
[![Plateforme](https://img.shields.io/badge/plateforme-StreamElements-6441A4?logo=streamelements&logoColor=white)](https://streamelements.com/)
[![Résolution](https://img.shields.io/badge/résolution-1080p%20%7C%201440p-blueviolet)](#)

</div>

---

## 🔥 Présentation

**Blood Alerts — Diablo Edition** transforme les événements de ton stream (follow, sub,
gift, bits, donation, raid, hype train) en alertes plein écran sombres et animées :
vignette rouge sang, particules réactives, illustrations par type d'événement et
bandeau de titre gravé.

👉 Overlay caméra assorti disponible ici :
[Maintainer-Overlay-Cam-V1](https://github.com/Lekarov)
👉 Chat overlay assorti disponible ici :
[Maintainer-Overlay-Chat-V1](https://github.com/Lekarov)

---

## 🖼️ Aperçus

<p align="center"><b>Nouveau follower</b></p>
<p align="center">
  
</p>

<p align="center"><b>Abonnement Tier 2</b></p>
<p align="center">
  
</p>

<p align="center"><b>Bits — palier explosif (arc-en-ciel)</b></p>
<p align="center">
  
</p>

<p align="center"><b>Raid</b></p>
<p align="center">
  
</p>

<p align="center"><b>Donation — palier élevé</b></p>
<p align="center">
  
</p>

---

## 🆓 Accès & licence

- ✅ **100% gratuit**
- ✅ **Libre d'utilisation**
- ✅ **Aucune attribution obligatoire**
- ✅ **Modifiable librement**

👉 Tu peux l'utiliser, le modifier et l'adapter sans restriction.

## 🌍 Langue

- 🇫🇷 Disponible uniquement en **français** (interface / configuration)

## ⚙️ Fonctionnement

Le projet repose sur 4 fichiers :

- `ALERTS_HTML.html` → Structure de l'overlay
- `ALERTS_CSS.css` → Design, vignette, animations
- `ALERTS_JS.js` → Logique dynamique, file d'attente, sons
- `ALERTS_FIELDS.json` → Configuration complète (StreamElements Fields)

## 🧠 Événements gérés

| Événement | Détail affiché |
|---|---|
| 🆕 **Follow** | Nom du nouveau suiveur |
| ⭐ **Sub / Resub** | Palier (Tier 1/2/3, Prime), mois de fidélité |
| 🎁 **Gift / Gift bomb** | Nombre d'abonnements offerts |
| 💎 **Bits** | Montant, 3 paliers d'intensité (dont un rendu arc-en-ciel) |
| 💰 **Donation** | Montant, 3 paliers d'intensité |
| ⚔️ **Raid / Host** | Nombre de viewers/guerriers |
| 🚂 **Hype Train** | Démarrage + montées de niveau |

Chaque type d'alerte a sa propre illustration, son propre son et sa propre couleur
d'accent, avec une file d'attente pour ne jamais superposer deux alertes.

## 🎛️ Personnalisation

Tout se configure dans `ALERTS_FIELDS.json`, entre autres :

- **Résolution** : 1920×1080 ou 2560×1440
- **Vignette** : intensité réglable (0 = invisible)
- **Texte** : taille du pseudo, contour réglable
- **Animations** : 4 entrées d'illustration, 3 sorties, vitesse/quantité de particules
- **Seuils** : paliers Bits et Donation configurables indépendamment
- **Volume** : réglage individuel par catégorie d'alerte, avec boutons de test
- **Activation** : chaque type d'alerte peut être désactivé indépendamment

## 🚀 Installation (StreamElements + OBS)

1. **StreamElements** → connecte-toi, va dans **Overlays**
2. **New Overlay** → choisis ta résolution
3. **Add Widget** → **Custom Widget**
4. Importe les 4 fichiers dans les onglets **HTML**, **CSS**, **JS**, **Fields**
5. **Done** puis sauvegarde l'overlay
6. Dans **OBS**, ajoute une **source navigateur** et colle l'URL de l'overlay

## 💡 Points forts

- Alertes plein écran ultra dynamiques, thème Diablo cohérent
- 7 types d'événements gérés, chacun avec sa propre identité visuelle
- File d'attente sécurisée (jamais deux alertes superposées)
- Sons générés et testables directement depuis les réglages
- Ultra personnalisable sans toucher au code

## 📄 Licence

Distribué librement, sans attribution obligatoire — voir [Accès & licence](#-accès--licence).

---

<div align="center">

Fait avec ❤️ pour la communauté stream.

</div>
