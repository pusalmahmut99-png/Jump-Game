import type { Language } from './types';

export interface Translations {
  gameTitle: string;
  gameSubtitle: string;
  loadingModels: string;
  playEndless: string;
  levelsButton: string;
  settingsButton: string;
  creditsButton: string;
  bestLabel: string;
  coinsLabel: string;
  scoreLabel: string;
  distanceLabel: string;
  levelLabel: string;
  endlessLabel: string;
  starShield: string;
  milestoneTag: string;
  controlsTitle: string;
  ctrlMove: string;
  ctrlMoveKeys: string;
  ctrlJump: string;
  ctrlJumpKeys: string;
  ctrlDash: string;
  ctrlDashKeys: string;
  ctrlSlam: string;
  ctrlSlamKeys: string;
  btnBack: string;
  btnForward: string;
  btnDash: string;
  btnJump: string;
  btnSlam: string;
  pausedTitle: string;
  resumeBtn: string;
  restartBtn: string;
  mainMenuBtn: string;
  gameOverTitle: string;
  runFinished: string;
  newRecord: string;
  playAgainBtn: string;
  levelCompleteTitle: string;
  levelClearedSub: string;
  nextLevelBtn: string;
  levelsTitle: string;
  levelsSubtitle: string;
  lockedText: string;
  playLevelBtn: string;
  settingsTitle: string;
  languageLabel: string;
  sfxLabel: string;
  musicLabel: string;
  shakeLabel: string;
  touchSizeLabel: string;
  touchNormal: string;
  touchLarge: string;
  onText: string;
  offText: string;
  resetProgressBtn: string;
  resetConfirmBtn: string;
  closeBtn: string;
  creditsTitle: string;
  creditsRoleDesign: string;
  creditsRoleModels: string;
  creditsRoleArt: string;
  creditsRoleMusic: string;
  creditsRoleTech: string;
  creditsDescDesign: string;
  creditsDescModels: string;
  creditsDescArt: string;
  creditsDescMusic: string;
  creditsDescTech: string;
  backBtn: string;
  muteAllAria: string;
  unmuteAllAria: string;
  muteMusicAria: string;
  unmuteMusicAria: string;
  pauseAria: string;
  resumeAria: string;
}

export const TRANSLATIONS: Record<Language, Translations> = {
  tr: {
    gameTitle: 'Zıpla Vadi',
    gameSubtitle: '2D GLB platform dünyasında D ve A ile ilerle, zıpla ve engelleri aş.',
    loadingModels: '2D GLB modeller ve sesler yükleniyor...',
    playEndless: 'Sonsuz Koşu',
    levelsButton: 'Bölümler',
    settingsButton: 'Ayarlar',
    creditsButton: 'Yapımcılar',
    bestLabel: 'Rekor',
    coinsLabel: 'Altın',
    scoreLabel: 'Skor',
    distanceLabel: 'Mesafe',
    levelLabel: 'Bölüm',
    endlessLabel: 'Sonsuz',
    starShield: 'Yıldız Kalkanı',
    milestoneTag: 'Bayrak Noktası',
    controlsTitle: 'Kontroller',
    ctrlMove: 'İleri / Geri Git',
    ctrlMoveKeys: 'D / A veya Oklar',
    ctrlJump: 'Zıpla & Çift Zıpla',
    ctrlJumpKeys: 'W / Boşluk',
    ctrlDash: 'Hava Atılımı',
    ctrlDashKeys: 'Shift / E',
    ctrlSlam: 'Hızlı İniş',
    ctrlSlamKeys: 'S / Aşağı Ok',
    btnBack: 'Geri',
    btnForward: 'İleri',
    btnDash: 'Atıl',
    btnJump: 'Zıpla',
    btnSlam: 'İniş',
    pausedTitle: 'Oyun Duraklatıldı',
    resumeBtn: 'Devam Et',
    restartBtn: 'Yeniden Başlat',
    mainMenuBtn: 'Ana Menü',
    gameOverTitle: 'Oyun Bitti',
    runFinished: 'Koşu Tamamlandı',
    newRecord: 'Yeni Rekor!',
    playAgainBtn: 'Tekrar Oyna',
    levelCompleteTitle: 'Bölüm Tamamlandı!',
    levelClearedSub: 'Bayrağa ulaştın',
    nextLevelBtn: 'Sonraki Bölüm',
    levelsTitle: 'Bölüm Seçimi',
    levelsSubtitle: 'Her bölümde bayrağa ulaş ve 3 yıldız topla.',
    lockedText: 'Kilitli',
    playLevelBtn: 'Oyna',
    settingsTitle: 'Ayarlar',
    languageLabel: 'Dil Seçimi',
    sfxLabel: 'Ses Efektleri',
    musicLabel: 'Arka Plan Müziği',
    shakeLabel: 'Ekran Titreşimi',
    touchSizeLabel: 'Mobil Buton Boyutu',
    touchNormal: 'Normal',
    touchLarge: 'Büyük',
    onText: 'Açık',
    offText: 'Kapalı',
    resetProgressBtn: 'İlerlemeyi ve Rekorları Sıfırla',
    resetConfirmBtn: 'Emin misin? Sıfırlamak için tekrar dokun',
    closeBtn: 'Kapat',
    creditsTitle: 'Yapımcılar',
    creditsRoleDesign: 'Oyun Tasarımı ve Geliştirme',
    creditsRoleModels: 'GLB Modeller ve Ses Efektleri',
    creditsRoleArt: 'Menü ve Bölüm Görselleri',
    creditsRoleMusic: 'Arka Plan Müziği',
    creditsRoleTech: 'Teknoloji Altyapısı',
    creditsDescDesign: 'Zıpla Vadi Ekibi',
    creditsDescModels: 'Kenney.nl (CC0 1.0 Public Domain)',
    creditsDescArt: 'Kenney Background Elements (CC0 1.0)',
    creditsDescMusic: 'FreePD · Bryan Teoh (CC0 1.0)',
    creditsDescTech: 'Three.js · React · Tailwind CSS',
    backBtn: 'Geri Dön',
    muteAllAria: 'Sesi Kapat',
    unmuteAllAria: 'Sesi Aç',
    muteMusicAria: 'Müziği Kapat',
    unmuteMusicAria: 'Müziği Aç',
    pauseAria: 'Duraklat',
    resumeAria: 'Devam Et',
  },
  en: {
    gameTitle: 'Hop Valley',
    gameSubtitle: 'Move forward with D, backward with A, double-jump and clear obstacles.',
    loadingModels: 'Loading 2D GLB models and audio...',
    playEndless: 'Endless Run',
    levelsButton: 'Levels',
    settingsButton: 'Settings',
    creditsButton: 'Credits',
    bestLabel: 'Best',
    coinsLabel: 'Coins',
    scoreLabel: 'Score',
    distanceLabel: 'Distance',
    levelLabel: 'Level',
    endlessLabel: 'Endless',
    starShield: 'Star Shield',
    milestoneTag: 'Checkpoint',
    controlsTitle: 'Controls',
    ctrlMove: 'Move Forward / Back',
    ctrlMoveKeys: 'D / A or Arrows',
    ctrlJump: 'Jump & Double Jump',
    ctrlJumpKeys: 'W / Space',
    ctrlDash: 'Air Dash',
    ctrlDashKeys: 'Shift / E',
    ctrlSlam: 'Fast Slam',
    ctrlSlamKeys: 'S / Down Arrow',
    btnBack: 'Back',
    btnForward: 'Go',
    btnDash: 'Dash',
    btnJump: 'Jump',
    btnSlam: 'Slam',
    pausedTitle: 'Game Paused',
    resumeBtn: 'Resume',
    restartBtn: 'Restart',
    mainMenuBtn: 'Main Menu',
    gameOverTitle: 'Game Over',
    runFinished: 'Run Completed',
    newRecord: 'New Record!',
    playAgainBtn: 'Play Again',
    levelCompleteTitle: 'Level Complete!',
    levelClearedSub: 'You reached the finish flag',
    nextLevelBtn: 'Next Level',
    levelsTitle: 'Select Level',
    levelsSubtitle: 'Reach the flag in each stage and collect up to 3 stars.',
    lockedText: 'Locked',
    playLevelBtn: 'Play',
    settingsTitle: 'Settings',
    languageLabel: 'Language',
    sfxLabel: 'Sound Effects',
    musicLabel: 'Background Music',
    shakeLabel: 'Screen Shake',
    touchSizeLabel: 'Mobile Button Size',
    touchNormal: 'Normal',
    touchLarge: 'Large',
    onText: 'On',
    offText: 'Off',
    resetProgressBtn: 'Reset Progress & High Scores',
    resetConfirmBtn: 'Are you sure? Tap again to reset',
    closeBtn: 'Close',
    creditsTitle: 'Credits',
    creditsRoleDesign: 'Game Design & Engineering',
    creditsRoleModels: 'GLB Models & Sound Effects',
    creditsRoleArt: 'Menu & Level Artwork',
    creditsRoleMusic: 'Background Music',
    creditsRoleTech: 'Technology Stack',
    creditsDescDesign: 'Hop Valley Studio',
    creditsDescModels: 'Kenney.nl (CC0 1.0 Public Domain)',
    creditsDescArt: 'Kenney Background Elements (CC0 1.0)',
    creditsDescMusic: 'FreePD · Bryan Teoh (CC0 1.0)',
    creditsDescTech: 'Three.js · React · Tailwind CSS',
    backBtn: 'Back',
    muteAllAria: 'Mute Audio',
    unmuteAllAria: 'Unmute Audio',
    muteMusicAria: 'Mute Music',
    unmuteMusicAria: 'Unmute Music',
    pauseAria: 'Pause',
    resumeAria: 'Resume',
  },
};
