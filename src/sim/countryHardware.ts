import type { FactionTheme } from './types';

export type CountryHardwareKey =
  | 'INDIA'
  | 'PAKISTAN'
  | 'USA'
  | 'CHINA'
  | 'RUSSIA'
  | 'UKRAINE'
  | 'TAIWAN'
  | 'NATO'
  | 'ISRAEL'
  | 'IRAN'
  | 'GENERIC';

export type FighterSilhouette =
  | 'delta_canard'
  | 'twin_flanker'
  | 'stealth_chine'
  | 'canard_stealth'
  | 'light_multirole';

export type BomberSilhouette = 'b2_flying_wing' | 'tu160_variable' | 'stealth_delta';

export type TankSilhouette =
  | 'arjun_t90'
  | 'alkhalid_wedge'
  | 'abrams_angular'
  | 'ztz_wedge'
  | 't90m_relikt';

export type SamSilhouette =
  | 'akash_tri_rail'
  | 'hq9_quad_canister'
  | 'patriot_box_array'
  | 's400_quad_tel';

export type MissileSilhouette =
  | 'brahmos_ramjet'
  | 'babur_cruise'
  | 'jassm_stealth'
  | 'df21_biconic'
  | 'kalibr_slender';

export type ShipSilhouette =
  | 'vikrant_ski_carrier'
  | 'ford_flat_carrier'
  | 'type055_stealth_ddg'
  | 'patrol_frigate';

export type SubSilhouette = 'borei_humpback' | 'attack_teardrop';

export type RoundelKind =
  | 'in_tricolor'
  | 'pk_crescent'
  | 'us_stars_bars'
  | 'cn_red_star'
  | 'ru_tricolor_star'
  | 'ua_trident'
  | 'tw_sun'
  | 'nato_compass'
  | 'il_hexagram'
  | 'ir_emblem'
  | 'generic_chevron';

export interface CountryHardwareProfile {
  key: CountryHardwareKey;
  fighter: FighterSilhouette;
  fighterSecondary?: FighterSilhouette;
  bomber: BomberSilhouette;
  tank: TankSilhouette;
  sam: SamSilhouette;
  missile: MissileSilhouette;
  ship: ShipSilhouette;
  sub: SubSilhouette;
  roundel: RoundelKind;
  markingColors: [string, string, string?];
  labels: {
    fighter: string;
    sam: string;
    tank: string;
    missile: string;
    ship: string;
  };
}

export const COUNTRY_HARDWARE_PROFILES: Record<CountryHardwareKey, CountryHardwareProfile> = {
  INDIA: {
    key: 'INDIA',
    fighter: 'delta_canard', // Tejas / Rafale delta-canard
    fighterSecondary: 'twin_flanker', // Su-30MKI
    bomber: 'stealth_delta',
    tank: 'arjun_t90', // Arjun / T-90 Bhishma
    sam: 'akash_tri_rail', // Akash SAM triple-rail launcher
    missile: 'brahmos_ramjet', // BrahMos supersonic ramjet intake
    ship: 'vikrant_ski_carrier', // INS Vikrant STOBAR ski-jump carrier
    sub: 'attack_teardrop',
    roundel: 'in_tricolor',
    markingColors: ['#ff9933', '#ffffff', '#138808'],
    labels: {
      fighter: 'Tejas / Rafale',
      sam: 'Akash SAM',
      tank: 'Arjun / T-90',
      missile: 'BrahMos',
      ship: 'INS Vikrant',
    },
  },
  PAKISTAN: {
    key: 'PAKISTAN',
    fighter: 'light_multirole', // JF-17 / J-10C / F-16
    fighterSecondary: 'delta_canard',
    bomber: 'stealth_delta',
    tank: 'alkhalid_wedge', // Al-Khalid
    sam: 'hq9_quad_canister', // HQ-9 SAM
    missile: 'babur_cruise', // Babur cruise missile
    ship: 'patrol_frigate',
    sub: 'attack_teardrop',
    roundel: 'pk_crescent',
    markingColors: ['#01411c', '#ffffff'],
    labels: {
      fighter: 'JF-17 / J-10C / F-16',
      sam: 'HQ-9 SAM',
      tank: 'Al-Khalid',
      missile: 'Babur',
      ship: 'Tughril Frigate',
    },
  },
  USA: {
    key: 'USA',
    fighter: 'stealth_chine', // F-35 / F-22 stealth chine
    bomber: 'b2_flying_wing', // B-2 Spirit flying wing
    tank: 'abrams_angular', // M1A2 Abrams
    sam: 'patriot_box_array', // Patriot PAC-3 box array
    missile: 'jassm_stealth', // JASSM / Tomahawk
    ship: 'ford_flat_carrier', // Ford-class flat EMALS carrier
    sub: 'attack_teardrop',
    roundel: 'us_stars_bars',
    markingColors: ['#1d4ed8', '#ffffff', '#b22234'],
    labels: {
      fighter: 'F-35 / F-22',
      sam: 'Patriot PAC-3',
      tank: 'M1A2 Abrams',
      missile: 'JASSM / Tomahawk',
      ship: 'USS Ford CVN',
    },
  },
  CHINA: {
    key: 'CHINA',
    fighter: 'canard_stealth', // J-20 canard-stealth
    bomber: 'stealth_delta',
    tank: 'ztz_wedge', // ZTZ-99A
    sam: 'hq9_quad_canister', // HQ-9
    missile: 'df21_biconic', // DF-21 / DF-26
    ship: 'type055_stealth_ddg', // Type 055 Renhai destroyer
    sub: 'borei_humpback',
    roundel: 'cn_red_star',
    markingColors: ['#de2910', '#ffde00'],
    labels: {
      fighter: 'J-20',
      sam: 'HQ-9B',
      tank: 'ZTZ-99A',
      missile: 'DF-21 / DF-26',
      ship: 'Type 055',
    },
  },
  RUSSIA: {
    key: 'RUSSIA',
    fighter: 'twin_flanker', // Su-35 / Su-57 twin tail
    bomber: 'tu160_variable', // Tu-160
    tank: 't90m_relikt', // T-90M
    sam: 's400_quad_tel', // S-400 Triumf
    missile: 'kalibr_slender', // Kalibr / Kinzhal
    ship: 'vikrant_ski_carrier', // Admiral Gorshkov / Kuznetsov
    sub: 'borei_humpback', // Borei SSBN
    roundel: 'ru_tricolor_star',
    markingColors: ['#ffffff', '#0039a6', '#d52b1e'],
    labels: {
      fighter: 'Su-35 / Su-57',
      sam: 'S-400 Triumf',
      tank: 'T-90M',
      missile: 'Kalibr / Kinzhal',
      ship: 'Borei SSBN / Frigate',
    },
  },
  UKRAINE: {
    key: 'UKRAINE',
    fighter: 'twin_flanker', // Su-27 / MiG-29 / F-16
    fighterSecondary: 'light_multirole',
    bomber: 'stealth_delta',
    tank: 't90m_relikt',
    sam: 'patriot_box_array',
    missile: 'jassm_stealth',
    ship: 'patrol_frigate',
    sub: 'attack_teardrop',
    roundel: 'ua_trident',
    markingColors: ['#0057b7', '#ffd700'],
    labels: {
      fighter: 'Su-27 / F-16',
      sam: 'Patriot / IRIS-T',
      tank: 'T-84 / Leopard',
      missile: 'Neptune / Storm Shadow',
      ship: 'USV / Corvette',
    },
  },
  TAIWAN: {
    key: 'TAIWAN',
    fighter: 'light_multirole', // F-16V / IDF
    bomber: 'stealth_delta',
    tank: 'abrams_angular',
    sam: 'patriot_box_array',
    missile: 'babur_cruise',
    ship: 'type055_stealth_ddg',
    sub: 'attack_teardrop',
    roundel: 'tw_sun',
    markingColors: ['#000095', '#ffffff', '#fe0000'],
    labels: {
      fighter: 'F-16V / IDF',
      sam: 'Patriot / Sky Bow',
      tank: 'M1A2T Abrams',
      missile: 'Hsiung Feng',
      ship: 'Kee Lung DDG',
    },
  },
  NATO: {
    key: 'NATO',
    fighter: 'delta_canard', // Typhoon / Rafale / F-35
    fighterSecondary: 'stealth_chine',
    bomber: 'b2_flying_wing',
    tank: 'abrams_angular', // Leopard 2 / Abrams
    sam: 'patriot_box_array',
    missile: 'jassm_stealth',
    ship: 'vikrant_ski_carrier',
    sub: 'attack_teardrop',
    roundel: 'nato_compass',
    markingColors: ['#003399', '#ffffff'],
    labels: {
      fighter: 'Typhoon / F-35',
      sam: 'Patriot / SAMP-T',
      tank: 'Leopard 2 / Abrams',
      missile: 'Storm Shadow',
      ship: 'NATO Carrier Group',
    },
  },
  ISRAEL: {
    key: 'ISRAEL',
    fighter: 'stealth_chine', // F-35I Adir
    bomber: 'stealth_delta',
    tank: 'abrams_angular', // Merkava IV angular turret
    sam: 'patriot_box_array', // Arrow / Iron Dome
    missile: 'jassm_stealth',
    ship: 'patrol_frigate',
    sub: 'attack_teardrop',
    roundel: 'il_hexagram',
    markingColors: ['#0038b8', '#ffffff'],
    labels: {
      fighter: 'F-35I Adir',
      sam: 'Arrow / Iron Dome',
      tank: 'Merkava Mk IV',
      missile: 'Rampage',
      ship: 'Saar 6 Corvette',
    },
  },
  IRAN: {
    key: 'IRAN',
    fighter: 'light_multirole',
    bomber: 'stealth_delta',
    tank: 't90m_relikt',
    sam: 's400_quad_tel',
    missile: 'df21_biconic', // Fattah / Kheibar
    ship: 'patrol_frigate',
    sub: 'attack_teardrop',
    roundel: 'ir_emblem',
    markingColors: ['#239f40', '#ffffff', '#da0000'],
    labels: {
      fighter: 'F-14 / Su-35',
      sam: 'Bavar-373',
      tank: 'Karrar',
      missile: 'Fattah / Shahed',
      ship: 'Moudge Frigate',
    },
  },
  GENERIC: {
    key: 'GENERIC',
    fighter: 'light_multirole',
    bomber: 'stealth_delta',
    tank: 'abrams_angular',
    sam: 'patriot_box_array',
    missile: 'kalibr_slender',
    ship: 'patrol_frigate',
    sub: 'attack_teardrop',
    roundel: 'generic_chevron',
    markingColors: ['#38bdf8', '#f8fafc'],
    labels: {
      fighter: 'Multirole Fighter',
      sam: 'SAM Battery',
      tank: 'Main Battle Tank',
      missile: 'Cruise Missile',
      ship: 'Escort Destroyer',
    },
  },
};

const HARDWARE_ALIAS_MAP: Record<string, CountryHardwareKey> = {
  IN: 'INDIA',
  IND: 'INDIA',
  INDIA: 'INDIA',
  'COUNTRY:IN': 'INDIA',
  PK: 'PAKISTAN',
  PAK: 'PAKISTAN',
  PAKISTAN: 'PAKISTAN',
  'COUNTRY:PK': 'PAKISTAN',
  US: 'USA',
  USA: 'USA',
  UNITED_STATES: 'USA',
  'UNITED STATES': 'USA',
  AMERICA: 'USA',
  'COUNTRY:US': 'USA',
  CN: 'CHINA',
  CHN: 'CHINA',
  CHINA: 'CHINA',
  PRC: 'CHINA',
  'COUNTRY:CN': 'CHINA',
  RU: 'RUSSIA',
  RUS: 'RUSSIA',
  RUSSIA: 'RUSSIA',
  'COUNTRY:RU': 'RUSSIA',
  UA: 'UKRAINE',
  UKR: 'UKRAINE',
  UKRAINE: 'UKRAINE',
  'COUNTRY:UA': 'UKRAINE',
  TW: 'TAIWAN',
  TWN: 'TAIWAN',
  TAIWAN: 'TAIWAN',
  'COUNTRY:TW': 'TAIWAN',
  NATO: 'NATO',
  EU: 'NATO',
  EUROPE: 'NATO',
  GB: 'NATO',
  GBR: 'NATO',
  UK: 'NATO',
  UNITED_KINGDOM: 'NATO',
  FR: 'NATO',
  FRA: 'NATO',
  FRANCE: 'NATO',
  DE: 'NATO',
  DEU: 'NATO',
  GERMANY: 'NATO',
  PL: 'NATO',
  POLAND: 'NATO',
  NO: 'NATO',
  NORWAY: 'NATO',
  IL: 'ISRAEL',
  ISR: 'ISRAEL',
  ISRAEL: 'ISRAEL',
  'COUNTRY:IL': 'ISRAEL',
  IR: 'IRAN',
  IRN: 'IRAN',
  IRAN: 'IRAN',
  'COUNTRY:IR': 'IRAN',
};

export function resolveCountryHardwareKey(input?: FactionTheme | string): CountryHardwareKey {
  if (!input) return 'GENERIC';
  const candidates: string[] = [];
  if (typeof input === 'string') {
    candidates.push(input);
  } else {
    if (input.id) candidates.push(input.id);
    if (input.name) candidates.push(input.name);
  }
  for (const raw of candidates) {
    const upper = raw.trim().toUpperCase();
    const norm = upper.replace(/[\s-]+/g, '_');
    if (HARDWARE_ALIAS_MAP[upper]) return HARDWARE_ALIAS_MAP[upper];
    if (HARDWARE_ALIAS_MAP[norm]) return HARDWARE_ALIAS_MAP[norm];
    if (upper.startsWith('COUNTRY:')) {
      const code = upper.slice(8);
      if (HARDWARE_ALIAS_MAP[code]) return HARDWARE_ALIAS_MAP[code];
    }
  }
  return 'GENERIC';
}

export function resolveCountryHardware(input?: FactionTheme | string): CountryHardwareProfile {
  return COUNTRY_HARDWARE_PROFILES[resolveCountryHardwareKey(input)];
}

/**
 * Draws an authentic national roundel / tactical insignia at `(x, y)` with outer radius `r`.
 */
export function drawCountryRoundel(
  ctx: CanvasRenderingContext2D,
  hw: CountryHardwareProfile,
  x: number,
  y: number,
  r = 6,
): void {
  ctx.save();
  ctx.translate(x, y);

  switch (hw.roundel) {
    case 'in_tricolor': {
      // IAF Saffron-White-Green concentric roundel
      ctx.fillStyle = '#138808';
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.68, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ff9933';
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.36, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#090d16';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.stroke();
      break;
    }
    case 'pk_crescent': {
      // PAF green/white roundel
      ctx.fillStyle = '#01411c';
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.62, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#01411c';
      ctx.beginPath();
      ctx.arc(r * 0.14, 0, r * 0.45, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'us_stars_bars': {
      // USAF low-vis star & bars
      ctx.fillStyle = '#1d4ed8';
      ctx.fillRect(-r * 1.45, -r * 0.34, r * 2.9, r * 0.68);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(-r * 1.4, -r * 0.15, r * 2.8, r * 0.3);
      ctx.fillStyle = '#b22234';
      ctx.fillRect(-r * 1.35, -r * 0.06, r * 2.7, r * 0.12);
      ctx.fillStyle = '#1e3a8a';
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.68, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#f8fafc';
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.34, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'cn_red_star': {
      ctx.fillStyle = '#ffde00';
      ctx.fillRect(-r * 1.3, -r * 0.24, r * 2.6, r * 0.48);
      ctx.fillStyle = '#de2910';
      ctx.fillRect(-r * 1.25, -r * 0.16, r * 2.5, r * 0.32);
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.66, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'ru_tricolor_star': {
      ctx.fillStyle = '#d52b1e';
      ctx.beginPath();
      for (let i = 0; i < 10; i++) {
        const ang = (i * Math.PI) / 5 - Math.PI / 2;
        const rad = i % 2 === 0 ? r : r * 0.44;
        if (i === 0) ctx.moveTo(Math.cos(ang) * rad, Math.sin(ang) * rad);
        else ctx.lineTo(Math.cos(ang) * rad, Math.sin(ang) * rad);
      }
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.1;
      ctx.stroke();
      break;
    }
    case 'ua_trident': {
      ctx.fillStyle = '#0057b7';
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffd700';
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.56, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'tw_sun': {
      ctx.fillStyle = '#000095';
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.52, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'nato_compass': {
      ctx.fillStyle = '#003399';
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(-r * 0.72, 0);
      ctx.lineTo(r * 0.72, 0);
      ctx.moveTo(0, -r * 0.72);
      ctx.lineTo(0, r * 0.72);
      ctx.stroke();
      break;
    }
    default: {
      ctx.fillStyle = hw.markingColors[0];
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.85, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = hw.markingColors[1];
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.42, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
  }

  ctx.restore();
}
