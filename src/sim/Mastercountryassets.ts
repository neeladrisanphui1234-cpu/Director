/**
 * masterCountryAssets.ts
 * Reusable TypeScript country asset registry + 15-beat Pyongyang -> Tokyo preset
 * Place in: src/sim/masterCountryAssets.ts
 */

import type { OutcomeVariant } from './types';

export type SupplyEcosystem =
  | 'DPRK_INDIGENOUS'
  | 'US_ALLIED_BMD'
  | 'JP_DOMESTIC';

export interface CityLandmarkSpec {
  id: string;
  city: string;
  region: string;
  lat: number;
  lon: number;
  signatureSilhouettes: string[];
  parallaxLayers: string[];
}

export interface HardwareAssetSpec {
  id: string;
  label: string;
  category: 'missile_tel' | 'naval_bmd' | 'sam_battery' | 'fighter' | 'armor' | 'infantry';
  supplyEcosystem: SupplyEcosystem;
  layers: string[];
  spriteUrl?: string;
}

export interface MasterCountryAssetPack {
  code: 'KP' | 'JP';
  name: string;
  primaryColor: string;
  accentColor: string;
  supplyEcosystems: SupplyEcosystem[];
  hardware: HardwareAssetSpec[];
  cities: CityLandmarkSpec[];
}

export interface PresetBeat {
  sceneId: string;
  durationSec: number;
  renderMode: '2D' | '3D';
  outcomeVariant: OutcomeVariant;
  voText: string;
}

export interface BroadcastOverlaySpec {
  id: string;
  mapBounds: {
    minLat: number;
    maxLat: number;
    minLon: number;
    maxLon: number;
  };
  trajectoryKm: number;
  origin: { label: string; lat: number; lon: number };
  destination: { label: string; lat: number; lon: number };
  alertBanner: string;
  tickerLabel: string;
}

export const KP_JP_MASTER_ASSET_REGISTRY: Record<'KP' | 'JP', MasterCountryAssetPack> = {
  KP: {
    code: 'KP',
    name: 'North Korea',
    primaryColor: '#c81e1e',
    accentColor: '#1d4ed8',
    supplyEcosystems: ['DPRK_INDIGENOUS'],
    hardware: [
      {
        id: 'kp_hwasong_12_tel',
        label: 'Hwasong-12 8x8 TEL',
        category: 'missile_tel',
        supplyEcosystem: 'DPRK_INDIGENOUS',
        layers: ['chassis_hull', 'wheels_8x8', 'erector_arm', 'missile_body', 'exhaust_plume'],
      },
      {
        id: 'kp_kpa_infantry',
        label: 'KPA Motorized Infantry',
        category: 'infantry',
        supplyEcosystem: 'DPRK_INDIGENOUS',
        layers: ['helmet_steel', 'tunic_olive', 'load_vest', 'rifle_type88'],
      },
    ],
    cities: [
      {
        id: 'kp_pyongyang_launch',
        city: 'Pyongyang',
        region: 'Sunan / South Pyongan',
        lat: 39.0392,
        lon: 125.7625,
        signatureSilhouettes: ['Ryugyong Hotel', 'Juche Tower', 'Sunan Concrete Launch Apron'],
        parallaxLayers: ['mountain_ridge', 'bunker_berms', 'gantry_towers', 'foreground_fencing'],
      },
    ],
  },
  JP: {
    code: 'JP',
    name: 'Japan',
    primaryColor: '#f8fafc',
    accentColor: '#dc2626',
    supplyEcosystems: ['JP_DOMESTIC', 'US_ALLIED_BMD'],
    hardware: [
      {
        id: 'jp_aegis_maya',
        label: 'JMSDF Maya-class Aegis Destroyer',
        category: 'naval_bmd',
        supplyEcosystem: 'US_ALLIED_BMD',
        layers: ['hull_grey', 'superstructure_spy', 'vls_hatch', 'sm3_interceptor', 'wake_foam', 'ciws_mount'],
      },
      {
        id: 'jp_patriot_pac3',
        label: 'JASDF Patriot PAC-3 Battery',
        category: 'sam_battery',
        supplyEcosystem: 'US_ALLIED_BMD',
        layers: ['trailer_base', 'launcher_canisters', 'radar_an_mpq', 'pac3_missile', 'launch_smoke'],
      },
      {
        id: 'jp_f15j',
        label: 'JASDF F-15J Eagle',
        category: 'fighter',
        supplyEcosystem: 'JP_DOMESTIC',
        layers: ['fuselage', 'twin_tails', 'canopy', 'afterburner'],
      },
      {
        id: 'jp_jgsdf_infantry',
        label: 'JGSDF Infantry',
        category: 'infantry',
        supplyEcosystem: 'JP_DOMESTIC',
        layers: ['type88_helmet', 'type2_camo_vest', 'howa_type20'],
      },
    ],
    cities: [
      {
        id: 'jp_tokyo_kanto',
        city: 'Tokyo',
        region: 'Kanto Plain / Tokyo Bay',
        lat: 35.6762,
        lon: 139.6503,
        signatureSilhouettes: ['Tokyo Tower', 'Tokyo Skytree', 'Rainbow Bridge', 'Shinkansen Viaduct'],
        parallaxLayers: ['mount_fuji_far', 'highrise_skyline', 'bay_waterfront', 'rail_foreground'],
      },
      {
        id: 'jp_okinawa_kadena',
        city: 'Okinawa (Kadena)',
        region: 'Ryukyu Islands',
        lat: 26.3516,
        lon: 127.7692,
        signatureSilhouettes: ['Hardened Aircraft Shelters', 'Control Tower', 'Runway Approach Lights'],
        parallaxLayers: ['coastal_clouds', 'shelter_row', 'tarmac_apron'],
      },
    ],
  },
};

export const PYONGYANG_TOKYO_BROADCAST_OVERLAY: BroadcastOverlaySpec = {
  id: 'pyongyang_tokyo_jalert',
  mapBounds: {
    minLat: 32,
    maxLat: 43,
    minLon: 122,
    maxLon: 144,
  },
  trajectoryKm: 1285,
  origin: { label: 'Pyongyang (Sunan)', lat: 39.0392, lon: 125.7625 },
  destination: { label: 'Tokyo', lat: 35.6762, lon: 139.6503 },
  alertBanner: 'J-ALERT · BALLISTIC MISSILE LAUNCH DETECTED · TAKE SHELTER',
  tickerLabel: 'NIKKEI 225 · USD/JPY · PACIFIC SHIPPING · SEMI SUPPLY CHAIN',
};

export const PYONGYANG_TOKYO_REEL_PRESET = {
  factionA: 'JP',
  factionB: 'KP',
  stylePreset: 'BORDERLANDS_INK',
  era: 'MODERN',
  aspectRatio: '9:16',
  renderMode: '2D',
  silent: true,
  beats: [
    {
      sceneId: 'AIR_RAID_SIREN_SPIN',
      durationSec: 2.8,
      renderMode: '2D',
      outcomeVariant: 'lock',
      voText: 'At 6:12 AM, every phone in Tokyo screams at once.',
    },
    {
      sceneId: 'SILO_HATCH_UNSEAL',
      durationSec: 3.2,
      renderMode: '2D',
      outcomeVariant: 'pass_by',
      voText: 'A North Korean Hwasong-12 just launched near Pyongyang at 18,000 kilometers per hour.',
    },
    {
      sceneId: 'MAP_PIN_STRIKE',
      durationSec: 3.2,
      renderMode: '2D',
      outcomeVariant: 'auto',
      voText: 'Just 1,300 kilometers to Tokyo—under ten minutes of flight time.',
    },
    {
      sceneId: 'AWACS_SWEEP',
      durationSec: 3.0,
      renderMode: '2D',
      outcomeVariant: 'lock',
      voText: 'Within 90 seconds, US satellites and Japanese radar lock the track.',
    },
    {
      sceneId: 'RED_PHONE_HOTLINE',
      durationSec: 2.8,
      renderMode: '2D',
      outcomeVariant: 'auto',
      voText: "Tokyo's emergency war room goes live.",
    },
    {
      sceneId: 'DESTROYER_CIWS_INTERCEPT',
      durationSec: 3.4,
      renderMode: '2D',
      outcomeVariant: 'intercepted',
      voText: 'In the Sea of Japan, Aegis destroyers fire SM-3 interceptors into space.',
    },
    {
      sceneId: 'HYPERSONIC_DROP',
      durationSec: 3.2,
      renderMode: '2D',
      outcomeVariant: 'pass_by',
      voText: 'They have one shot to kill the warhead mid-flight.',
    },
    {
      sceneId: 'SAM_DISH_LOCK',
      durationSec: 3.4,
      renderMode: '2D',
      outcomeVariant: 'lock',
      voText: 'If it slips through, Patriot PAC-3 batteries around Tokyo get 30 seconds.',
    },
    {
      sceneId: 'LIFE_APARTMENT_BLACKOUT',
      durationSec: 3.0,
      renderMode: '2D',
      outcomeVariant: 'auto',
      voText: 'Shinkansen bullet trains slam to a halt.',
    },
    {
      sceneId: 'CITY_NIGHT_CURFEW_SEARCHLIGHTS',
      durationSec: 3.0,
      renderMode: '2D',
      outcomeVariant: 'auto',
      voText: 'Haneda and Narita airports ground every flight across the Kanto plain.',
    },
    {
      sceneId: 'TICKER_FLASH_CRASH',
      durationSec: 3.2,
      renderMode: '2D',
      outcomeVariant: 'auto',
      voText: 'The Nikkei plunges as Pacific shipping stalls.',
    },
    {
      sceneId: 'NEWSPAPER_FLASH',
      durationSec: 3.4,
      renderMode: '2D',
      outcomeVariant: 'auto',
      voText: 'Chip supply chains across Taiwan and South Korea freeze overnight.',
    },
    {
      sceneId: 'CARRIER_CATAPULT',
      durationSec: 3.2,
      renderMode: '2D',
      outcomeVariant: 'auto',
      voText: 'US F-35s surge off Okinawa and Yokosuka.',
    },
    {
      sceneId: 'FIGHTER_WING_FLYPAST',
      durationSec: 3.2,
      renderMode: '2D',
      outcomeVariant: 'pass_by',
      voText: 'Japanese F-15s scramble north—putting the peninsula on hair-trigger alert.',
    },
    {
      sceneId: 'DUAL_FLAG_SHOWDOWN',
      durationSec: 4.0,
      renderMode: '2D',
      outcomeVariant: 'auto',
      voText: 'Even if the missile misses, ten minutes over Tokyo shakes trillions. Who blinks first?',
    },
  ] satisfies PresetBeat[],
};