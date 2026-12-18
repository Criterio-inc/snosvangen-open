// Kvalitetsnivåer. Datorn får full kvalitet. Mobilen (iPhone, iPad) får lägre
// upplösning som anpassar sig efter bildfrekvensen, mindre skuggkarta och
// glöd i lägre upplösning, men samma ljus, färgton, dis och korn, så att
// stilen A2 → A3 finns kvar. ?q=mobil eller ?q=hog i adressen tvingar fram en nivå.

export const QUALITY = {
  hog: { name: 'hog', antialias: true, pixelRatio: 2, minPixelRatio: 2, shadowMap: 2048, bloomDiv: 2, adaptive: false, snowStride: 1, lampPools: 99, shadowEvery: 1, truckFlash: true },
  // Mobilen: snöytan med en punkt varannan ruta, ljuspöl från de tio närmaste
  // lyktorna och skuggan omritad varannan bild. Mindre arbete för grafikkretsen,
  // så att telefonen inte blir varm och sänker farten.
  // Upplösning 1,25: mätning på iPhone 16 Pro med parkerad bil gav 38,5 fps
  // vid 1,6 och 60 vid 1,2 (skärmen visar 60 eller 40, inget mittemellan).
  // Blinkljusets sken på omgivningen är av; lampan på taket blinkar ändå.
  mobil: { name: 'mobil', antialias: false, pixelRatio: 1.25, minPixelRatio: 0.9, shadowMap: 1024, bloomDiv: 4, adaptive: true, snowStride: 2, lampPools: 10, shadowEvery: 2, truckFlash: false },
};

// Bara för App Store-bilder (?q=bild): full kvalitet i skärmens upplösning
QUALITY.bild = { ...QUALITY.hog, name: 'bild', pixelRatio: 3, minPixelRatio: 3 };

export function pickQuality() {
  const q = new URLSearchParams(location.search).get('q');
  if (QUALITY[q]) return QUALITY[q];
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const touchOnly = matchMedia('(pointer: coarse)').matches && !matchMedia('(any-pointer: fine)').matches;
  return ios || touchOnly ? QUALITY.mobil : QUALITY.hog;
}
