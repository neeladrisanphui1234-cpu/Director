# Arcade & Tactical SFX Library Setup

To populate the local sound pack folders under `/public/assets/sfx/`, download crisp CC0 / royalty-free WAV or MP3 files from reputable sources and organize them into the corresponding subdirectories.

## Reputable Sources & Free Game Audio Repositories
1. **Kenney.nl (Game Assets - Audio):** `kenney.nl/assets/category:audio` (CC0 1.0 Universal - completely free for commercial use).
2. **Freesound.org:** Search terms below (Creative Commons 0 / Attribution).
3. **OpenGameArt.org:** Category: Sound Effects > Weapons / Sci-Fi / UI.
4. **Pixabay Audio:** Free sound effects search.

---

## Folder Structure & Recommended Search Terms

### 1. `minimilita_arcadeguns/`
* **Style:** 2D arcade gunshots, crisp 8-bit/16-bit inspired snappy pistol snaps, SMG bursts, reload clips.
* **Search Terms:** `2d arcade gun sound`, `pixel gun shot`, `smg burst cc0`, `pistol snap wav`.

### 2. `igi_tactical/`
* **Style:** Project I.G.I. tactical stealth ballistics, suppressed weapons, bolt-action clacks, grenade pin pulls.
* **Search Terms:** `suppressed sniper shot`, `tactical reload sound`, `grenade pin pull`, `stealth gun foley`.

### 3. `maxpayne_impacts/`
* **Style:** Heavy bullet punch, slow-mo bone-cracking body hits, concrete/metal bullet impacts.
* **Search Terms:** `bullet impact flesh`, `slow motion punch sound`, `concrete bullet hit`, `heavy bullet thump`.

### 4. `halo_scifi_hud/`
* **Style:** Halo sci-fi energy shields, targeting reticle lock-on beeps, radar sweeps, HUD confirmation chirps.
* **Search Terms:** `scifi hud beep`, `target lockon sound`, `energy shield recharge`, `radar sweep sound`.

### 5. `explosions_thumps/`
* **Style:** Punchy grenade explosions, rocket launches, deep theatrical sub-bass thumps.
* **Search Terms:** `grenade explosion wav`, `rocket launcher whoosh`, `cinematic sub bass drop`, `arcade explosion`.

### 6. `radar_ui/`
* **Style:** Clean tactical ticks, sonar blips, terminal keystrokes.
* **Search Terms:** `radar beep sound`, `sonar ping tactical`, `computer terminal keystroke`.

---

## Fallback Behavior
If any audio file is missing from `assets/sfx/`, the engine automatically falls back to synthesized arcade/tactical Web Audio transients (crisp noise bursts and radar pings) or clean silence—ensuring zero harsh buzzing, no background wind whooshes, and pristine audio mixing around -14 LUFS.
