/**
 * worldMasterCountryAssets.ts
 * Global Country Asset & Landmark Registry for Compute & Iron (Director)
 * Covers 16 major geopolitical nations with historically accurate indigenous/allied hardware,
 * supply ecosystems, strategic cities, coordinates, and recognizable skyline silhouettes.
 *
 * Upload as: src/sim/worldMasterCountryAssets.ts (rename .txt -> .ts when uploading)
 */

export type SupplyEcosystem =
  | 'IN_INDIGENOUS'
  | 'PK_SINO_US_MIX'
  | 'US_NATO_ALLIED'
  | 'US_ALLIED_BMD'
  | 'JP_DOMESTIC'
  | 'KR_DOMESTIC'
  | 'CN_INDIGENOUS'
  | 'RU_INDIGENOUS'
  | 'UA_HYBRID_NATO'
  | 'EU_NATO'
  | 'IL_DOMESTIC_US'
  | 'IR_INDIGENOUS'
  | 'DPRK_INDIGENOUS'
  | 'TW_US_DOMESTIC';

export interface CityLandmarkSpec {
  id: string;
  city: string;
  region: string;
  lat: number;
  lon: number;
  strategicRole: string;
  signatureSilhouettes: string[];
  parallaxLayers: string[];
}

export interface HardwareAssetSpec {
  id: string;
  label: string;
  category: 'fighter' | 'bomber' | 'tank' | 'sam_battery' | 'missile_tel' | 'naval' | 'submarine' | 'infantry';
  supplyEcosystem: SupplyEcosystem;
  layers: string[];
  spriteUrl?: string;
}

export interface CountryAssetPack {
  code: string;
  name: string;
  primaryColor: string;
  accentColor: string;
  supplyEcosystems: SupplyEcosystem[];
  hardware: HardwareAssetSpec[];
  cities: CityLandmarkSpec[];
}

export const WORLD_MASTER_COUNTRY_ASSETS: Record<string, CountryAssetPack> = {
  IN: {
    code: 'IN',
    name: 'India',
    primaryColor: '#ff9933',
    accentColor: '#138808',
    supplyEcosystems: ['IN_INDIGENOUS', 'RU_INDIGENOUS', 'EU_NATO'],
    hardware: [
      { id: 'in_rafale', label: 'Rafale / Tejas Mk1A', category: 'fighter', supplyEcosystem: 'IN_INDIGENOUS', layers: ['fuselage', 'canards', 'delta_wing', 'afterburner'] },
      { id: 'in_t90_arjun', label: 'T-90 Bhishma / Arjun Mk1A', category: 'tank', supplyEcosystem: 'IN_INDIGENOUS', layers: ['hull_era', 'turret', 'barrel_125mm', 'tracks'] },
      { id: 'in_s400_akash', label: 'S-400 Sudarshan / Akash SAM', category: 'sam_battery', supplyEcosystem: 'IN_INDIGENOUS', layers: ['tel_chassis', 'canister_tubes', 'radar_dish', 'exhaust'] },
      { id: 'in_brahmos', label: 'BrahMos Supersonic Cruise Missile', category: 'missile_tel', supplyEcosystem: 'IN_INDIGENOUS', layers: ['chassis', 'tube', 'missile_body', 'ramjet_plume'] },
      { id: 'in_vikrant', label: 'INS Vikrant / Kolkata-class Destroyer', category: 'naval', supplyEcosystem: 'IN_INDIGENOUS', layers: ['hull', 'ski_jump', 'island', 'wake'] },
      { id: 'in_infantry', label: 'Indian Army Infantry', category: 'infantry', supplyEcosystem: 'IN_INDIGENOUS', layers: ['ballistic_helmet', 'camo_vest', 'sig716_insas'] },
    ],
    cities: [
      { id: 'in_delhi', city: 'New Delhi', region: 'NCR', lat: 28.6139, lon: 77.209, strategicRole: 'National Command & Air Defense Core', signatureSilhouettes: ['India Gate', 'Rashtrapati Bhavan', 'Qutub Minar'], parallaxLayers: ['smog_horizon', 'boulevard_canopy', 'monument_mid', 'barrier_fg'] },
      { id: 'in_mumbai', city: 'Mumbai', region: 'Maharashtra', lat: 19.076, lon: 72.8777, strategicRole: 'Western Naval Command & Financial Hub', signatureSilhouettes: ['Gateway of India', 'Bandra-Worli Sea Link', 'Marine Drive Towers'], parallaxLayers: ['arabian_sea', 'skyline_towers', 'dock_cranes', 'sea_wall'] },
      { id: 'in_kolkata', city: 'Kolkata', region: 'West Bengal', lat: 22.5726, lon: 88.3639, strategicRole: 'Eastern Corridor & Hooghly Port Hub', signatureSilhouettes: ['Howrah Bridge', 'Victoria Memorial', 'Vidyasagar Setu'], parallaxLayers: ['river_haze', 'bridge_truss', 'ghat_buildings', 'water_fg'] },
      { id: 'in_bengaluru', city: 'Bengaluru', region: 'Karnataka', lat: 12.9716, lon: 77.5946, strategicRole: 'Aerospace, HAL & Tech Command Hub', signatureSilhouettes: ['Vidhana Soudha', 'HAL Test Runways', 'Tech Park Skyline'], parallaxLayers: ['plateau_clouds', 'domed_landmark', 'runway_lights', 'treeline'] },
      { id: 'in_pathankot', city: 'Pathankot', region: 'Punjab', lat: 32.2643, lon: 75.6421, strategicRole: 'Northern Forward Airbase & Corridor', signatureSilhouettes: ['Shivalik Foothills', 'Hardened Air Shelters', 'Rail Bridge'], parallaxLayers: ['himalayan_ridge', 'airfield_berms', 'hangar_row', 'perimeter_wire'] },
      { id: 'in_ladakh', city: 'Leh / Ladakh (LAC)', region: 'Ladakh', lat: 34.1526, lon: 77.5771, strategicRole: 'High-Altitude Mountain Theater', signatureSilhouettes: ['Snow Ridges', 'Thiksey Monastery', 'Mountain Passes'], parallaxLayers: ['glacier_peaks', 'barren_slopes', 'bunker_posts', 'gravel_track'] },
    ],
  },

  PK: {
    code: 'PK',
    name: 'Pakistan',
    primaryColor: '#01411c',
    accentColor: '#f8fafc',
    supplyEcosystems: ['PK_SINO_US_MIX', 'CN_INDIGENOUS'],
    hardware: [
      { id: 'pk_jf17_j10c', label: 'JF-17 Block III / J-10C', category: 'fighter', supplyEcosystem: 'PK_SINO_US_MIX', layers: ['fuselage', 'canards', 'single_tail', 'afterburner'] },
      { id: 'pk_alkhalid_vt4', label: 'Al-Khalid / VT-4 MBT', category: 'tank', supplyEcosystem: 'PK_SINO_US_MIX', layers: ['hull_wedge', 'turret', 'barrel_125mm', 'tracks'] },
      { id: 'pk_hq9p', label: 'HQ-9P / LY-80 SAM', category: 'sam_battery', supplyEcosystem: 'CN_INDIGENOUS', layers: ['tel_truck', 'quad_canisters', 'radar_array'] },
      { id: 'pk_shaheen_babur', label: 'Shaheen-II / Babur Cruise', category: 'missile_tel', supplyEcosystem: 'PK_SINO_US_MIX', layers: ['chassis', 'erector', 'missile', 'exhaust'] },
      { id: 'pk_tughril', label: 'Type 054A/P Tughril Frigate', category: 'naval', supplyEcosystem: 'CN_INDIGENOUS', layers: ['stealth_hull', 'vls_deck', 'mast', 'wake'] },
    ],
    cities: [
      { id: 'pk_karachi', city: 'Karachi', region: 'Sindh', lat: 24.8607, lon: 67.0011, strategicRole: 'Naval Hub & Kemari Oil Port', signatureSilhouettes: ['Mazar-e-Quaid', 'Kemari Oil Tanks', 'Port Cranes'], parallaxLayers: ['arabian_sea', 'refinery_stacks', 'harbor_wall', 'cargo_fg'] },
      { id: 'pk_lahore', city: 'Lahore', region: 'Punjab', lat: 31.5204, lon: 74.3587, strategicRole: 'Eastern Border Defense Sector', signatureSilhouettes: ['Minar-e-Pakistan', 'Badshahi Mosque Domes', 'Ravi River Bridge'], parallaxLayers: ['plains_haze', 'minaret_skyline', 'canal_trees', 'road_fg'] },
      { id: 'pk_islamabad', city: 'Islamabad / Rawalpindi', region: 'ICT / Punjab', lat: 33.6844, lon: 73.0479, strategicRole: 'Capital & GHQ Command', signatureSilhouettes: ['Faisal Mosque', 'Margalla Hills', 'Monument Arches'], parallaxLayers: ['margalla_ridge', 'mosque_spires', 'boulevard', 'treeline'] },
    ],
  },

  KP: {
    code: 'KP',
    name: 'North Korea',
    primaryColor: '#c81e1e',
    accentColor: '#1d4ed8',
    supplyEcosystems: ['DPRK_INDIGENOUS'],
    hardware: [
      { id: 'kp_hwasong12', label: 'Hwasong-12 / KN-23 TEL', category: 'missile_tel', supplyEcosystem: 'DPRK_INDIGENOUS', layers: ['chassis_8x8', 'erector', 'missile_body', 'exhaust_plume'] },
      { id: 'kp_kn06', label: 'KN-06 (Pon\'gae-5) SAM', category: 'sam_battery', supplyEcosystem: 'DPRK_INDIGENOUS', layers: ['tel_truck', 'twin_canisters', 'radar_mast'] },
      { id: 'kp_mig29', label: 'MiG-29 / MiG-21 Interceptor', category: 'fighter', supplyEcosystem: 'DPRK_INDIGENOUS', layers: ['fuselage', 'twin_tail', 'afterburner'] },
      { id: 'kp_chonma2', label: 'Chonma-2 / Pokpung-ho MBT', category: 'tank', supplyEcosystem: 'DPRK_INDIGENOUS', layers: ['hull', 'turret', 'gun_barrel', 'tracks'] },
      { id: 'kp_amnok', label: 'Amnok-class Frigate', category: 'naval', supplyEcosystem: 'DPRK_INDIGENOUS', layers: ['hull', 'superstructure', 'deck_gun', 'wake'] },
    ],
    cities: [
      { id: 'kp_pyongyang', city: 'Pyongyang', region: 'South Pyongan', lat: 39.0392, lon: 125.7625, strategicRole: 'Capital & Sunan Launch Corridor', signatureSilhouettes: ['Ryugyong Hotel', 'Juche Tower', 'Sunan Launch Apron'], parallaxLayers: ['mountain_ridge', 'bunker_berms', 'gantry_towers', 'perimeter_fg'] },
    ],
  },

  JP: {
    code: 'JP',
    name: 'Japan',
    primaryColor: '#f8fafc',
    accentColor: '#dc2626',
    supplyEcosystems: ['JP_DOMESTIC', 'US_ALLIED_BMD'],
    hardware: [
      { id: 'jp_aegis', label: 'Maya-class Aegis Destroyer', category: 'naval', supplyEcosystem: 'US_ALLIED_BMD', layers: ['hull_grey', 'spy_radar', 'vls_deck', 'sm3_launch', 'wake'] },
      { id: 'jp_patriot', label: 'Patriot PAC-3 / Type 03 Chu-SAM', category: 'sam_battery', supplyEcosystem: 'US_ALLIED_BMD', layers: ['trailer', 'quad_box', 'radar_panel', 'missile'] },
      { id: 'jp_f15j', label: 'F-15J / F-35A', category: 'fighter', supplyEcosystem: 'JP_DOMESTIC', layers: ['fuselage', 'twin_tails', 'canopy', 'afterburner'] },
      { id: 'jp_type10', label: 'Type 10 MBT', category: 'tank', supplyEcosystem: 'JP_DOMESTIC', layers: ['angular_hull', 'turret', 'barrel_120mm', 'tracks'] },
    ],
    cities: [
      { id: 'jp_tokyo', city: 'Tokyo', region: 'Kanto Plain', lat: 35.6762, lon: 139.6503, strategicRole: 'Capital, Transit & Financial Core', signatureSilhouettes: ['Tokyo Tower', 'Tokyo Skytree', 'Rainbow Bridge', 'Shinkansen Viaduct'], parallaxLayers: ['mount_fuji_far', 'highrise_skyline', 'bay_waterfront', 'rail_fg'] },
      { id: 'jp_okinawa', city: 'Okinawa (Kadena)', region: 'Ryukyu Islands', lat: 26.3516, lon: 127.7692, strategicRole: 'Forward US-Japan Air Hub', signatureSilhouettes: ['Hardened Aircraft Shelters', 'Control Tower', 'Runway Lights'], parallaxLayers: ['coastal_clouds', 'shelter_row', 'tarmac_apron'] },
    ],
  },

  KR: {
    code: 'KR',
    name: 'South Korea',
    primaryColor: '#0047a0',
    accentColor: '#cd2e3a',
    supplyEcosystems: ['KR_DOMESTIC', 'US_ALLIED_BMD'],
    hardware: [
      { id: 'kr_kf21', label: 'KF-21 Boramae / F-35A', category: 'fighter', supplyEcosystem: 'KR_DOMESTIC', layers: ['fuselage', 'twin_tail', 'afterburner'] },
      { id: 'kr_k2', label: 'K2 Black Panther MBT', category: 'tank', supplyEcosystem: 'KR_DOMESTIC', layers: ['hull', 'turret', 'barrel_120mm', 'tracks'] },
      { id: 'kr_kmsam', label: 'KM-SAM / Patriot PAC-3', category: 'sam_battery', supplyEcosystem: 'KR_DOMESTIC', layers: ['tel', 'vertical_tubes', 'radar'] },
    ],
    cities: [
      { id: 'kr_seoul', city: 'Seoul', region: 'Gyeonggi', lat: 37.5665, lon: 126.978, strategicRole: 'Capital 35 mi from DMZ', signatureSilhouettes: ['Lotte World Tower', 'Namsan Tower', 'Han River Bridges'], parallaxLayers: ['mountain_ring', 'skyline', 'river_bridge', 'road_fg'] },
    ],
  },

  CN: {
    code: 'CN',
    name: 'China',
    primaryColor: '#de2910',
    accentColor: '#ffde00',
    supplyEcosystems: ['CN_INDIGENOUS'],
    hardware: [
      { id: 'cn_j20', label: 'J-20 Mighty Dragon', category: 'fighter', supplyEcosystem: 'CN_INDIGENOUS', layers: ['fuselage', 'canards', 'canted_tails', 'afterburner'] },
      { id: 'cn_ztz99a', label: 'ZTZ-99A / Type-15 Light Tank', category: 'tank', supplyEcosystem: 'CN_INDIGENOUS', layers: ['wedge_hull', 'turret', 'barrel_125mm', 'tracks'] },
      { id: 'cn_hq9b', label: 'HQ-9B SAM', category: 'sam_battery', supplyEcosystem: 'CN_INDIGENOUS', layers: ['tel', 'quad_canisters', 'radar'] },
      { id: 'cn_df21', label: 'DF-21D / DF-26 Anti-Ship TEL', category: 'missile_tel', supplyEcosystem: 'CN_INDIGENOUS', layers: ['chassis', 'erector', 'missile', 'exhaust'] },
      { id: 'cn_055', label: 'Type 055 Destroyer', category: 'naval', supplyEcosystem: 'CN_INDIGENOUS', layers: ['stealth_hull', 'integrated_mast', 'vls', 'wake'] },
    ],
    cities: [
      { id: 'cn_beijing', city: 'Beijing', region: 'Hebei', lat: 39.9042, lon: 116.4074, strategicRole: 'National Political & Military Command', signatureSilhouettes: ['CCTV Headquarters', 'Forbidden City Roofs', 'Beijing CITIC Tower'], parallaxLayers: ['western_hills', 'cbd_skyline', 'ring_road', 'fg_wall'] },
      { id: 'cn_shanghai', city: 'Shanghai', region: 'Yangtze Delta', lat: 31.2304, lon: 121.4737, strategicRole: 'Financial & Port Chokepoint', signatureSilhouettes: ['Oriental Pearl Tower', 'Shanghai Tower', 'SWFC Bottle Opener'], parallaxLayers: ['river_mist', 'pudong_skyline', 'huangpu_water', 'bund_fg'] },
    ],
  },

  TW: {
    code: 'TW',
    name: 'Taiwan',
    primaryColor: '#000095',
    accentColor: '#fe0000',
    supplyEcosystems: ['TW_US_DOMESTIC', 'US_ALLIED_BMD'],
    hardware: [
      { id: 'tw_f16v', label: 'F-16V Viper', category: 'fighter', supplyEcosystem: 'TW_US_DOMESTIC', layers: ['fuselage', 'single_tail', 'afterburner'] },
      { id: 'tw_tienkung', label: 'Tien Kung III / Patriot PAC-3', category: 'sam_battery', supplyEcosystem: 'TW_US_DOMESTIC', layers: ['launcher', 'canisters', 'radar'] },
      { id: 'tw_m1a2t', label: 'M1A2T / M60A3', category: 'tank', supplyEcosystem: 'TW_US_DOMESTIC', layers: ['hull', 'turret', 'barrel', 'tracks'] },
    ],
    cities: [
      { id: 'tw_taipei', city: 'Taipei', region: 'Northern Taiwan', lat: 25.033, lon: 121.5654, strategicRole: 'Capital & Command', signatureSilhouettes: ['Taipei 101', 'Grand Hotel', 'Yangmingshan Ridge'], parallaxLayers: ['mountain_basin', 'tower_skyline', 'expressway', 'fg_rooftop'] },
      { id: 'tw_hsinchu', city: 'Hsinchu', region: 'Northwest Coast', lat: 24.8138, lon: 120.9675, strategicRole: 'Global Semiconductor Fab Hub', signatureSilhouettes: ['Cleanroom Fabs', 'Power Substations', 'Coastal Wind Turbines'], parallaxLayers: ['strait_horizon', 'fab_complex', 'grid_pylons', 'coastal_road'] },
    ],
  },

  US: {
    code: 'US',
    name: 'United States',
    primaryColor: '#1d4ed8',
    accentColor: '#dc2626',
    supplyEcosystems: ['US_NATO_ALLIED', 'US_ALLIED_BMD'],
    hardware: [
      { id: 'us_f35_f22', label: 'F-35A/C / F-22 Raptor', category: 'fighter', supplyEcosystem: 'US_NATO_ALLIED', layers: ['stealth_body', 'canted_tails', 'canopy', 'afterburner'] },
      { id: 'us_b2', label: 'B-2 Spirit Stealth Bomber', category: 'bomber', supplyEcosystem: 'US_NATO_ALLIED', layers: ['flying_wing', 'bay_doors', 'shadow'] },
      { id: 'us_m1a2', label: 'M1A2 SEP v3 Abrams', category: 'tank', supplyEcosystem: 'US_NATO_ALLIED', layers: ['angular_hull', 'turret', 'barrel_120mm', 'tracks'] },
      { id: 'us_patriot', label: 'Patriot PAC-3 / THAAD', category: 'sam_battery', supplyEcosystem: 'US_ALLIED_BMD', layers: ['trailer', 'canister_box', 'radar', 'exhaust'] },
      { id: 'us_ford', label: 'Ford-class Carrier / Burke Destroyer', category: 'naval', supplyEcosystem: 'US_NATO_ALLIED', layers: ['hull', 'flight_deck', 'island', 'wake'] },
    ],
    cities: [
      { id: 'us_dc', city: 'Washington, D.C.', region: 'DMV', lat: 38.9072, lon: -77.0369, strategicRole: 'Political & Pentagon Command', signatureSilhouettes: ['US Capitol Dome', 'Washington Monument', 'Pentagon Ring'], parallaxLayers: ['sky_gradient', 'mall_silhouettes', 'potomac_water', 'treeline'] },
      { id: 'us_nyc', city: 'New York City', region: 'New York', lat: 40.7128, lon: -74.006, strategicRole: 'Global Financial Hub', signatureSilhouettes: ['Statue of Liberty', 'One World Trade Center', 'Empire State Building', 'Brooklyn Bridge'], parallaxLayers: ['harbor_haze', 'manhattan_skyline', 'bridge_cables', 'water_fg'] },
      { id: 'us_la', city: 'Los Angeles / Hollywood', region: 'California', lat: 34.0522, lon: -118.2437, strategicRole: 'Pacific Gateway & Media Hub', signatureSilhouettes: ['Hollywood Sign Hills', 'Downtown Glass Towers', 'Palm Silhouettes'], parallaxLayers: ['san_gabriel_hills', 'skyline', 'freeway_lights', 'palms_fg'] },
    ],
  },

  CA: {
    code: 'CA',
    name: 'Canada',
    primaryColor: '#ff0000',
    accentColor: '#f8fafc',
    supplyEcosystems: ['US_NATO_ALLIED'],
    hardware: [
      { id: 'ca_cf18', label: 'CF-18 Hornet / F-35A (ordered)', category: 'fighter', supplyEcosystem: 'US_NATO_ALLIED', layers: ['fuselage', 'twin_tails', 'afterburner'] },
      { id: 'ca_leo2', label: 'Leopard 2A4/A6M', category: 'tank', supplyEcosystem: 'US_NATO_ALLIED', layers: ['hull', 'wedge_turret', 'barrel_120mm', 'tracks'] },
    ],
    cities: [
      { id: 'ca_ottawa', city: 'Ottawa', region: 'Ontario', lat: 45.4215, lon: -75.6972, strategicRole: 'Federal Capital & NORAD Link', signatureSilhouettes: ['Peace Tower', 'Parliament Hill', 'Rideau Canal'], parallaxLayers: ['river_mist', 'gothic_spires', 'canal_banks', 'pine_fg'] },
      { id: 'ca_toronto', city: 'Toronto', region: 'Ontario', lat: 43.6532, lon: -79.3832, strategicRole: 'Economic & Financial Hub', signatureSilhouettes: ['CN Tower', 'Rogers Centre Dome', 'Lake Ontario Skyline'], parallaxLayers: ['lake_horizon', 'cn_tower_skyline', 'rail_corridor', 'waterfront_fg'] },
    ],
  },

  GB: {
    code: 'GB',
    name: 'United Kingdom',
    primaryColor: '#012169',
    accentColor: '#c8102e',
    supplyEcosystems: ['EU_NATO', 'US_NATO_ALLIED'],
    hardware: [
      { id: 'gb_typhoon', label: 'Eurofighter Typhoon / F-35B', category: 'fighter', supplyEcosystem: 'EU_NATO', layers: ['delta_wing', 'canards', 'afterburner'] },
      { id: 'gb_chally', label: 'Challenger 2 / 3 MBT', category: 'tank', supplyEcosystem: 'EU_NATO', layers: ['hull', 'turret', 'barrel_120mm', 'tracks'] },
      { id: 'gb_qe', label: 'HMS Queen Elizabeth / Type 45', category: 'naval', supplyEcosystem: 'EU_NATO', layers: ['hull', 'twin_islands', 'ski_jump', 'wake'] },
    ],
    cities: [
      { id: 'gb_london', city: 'London', region: 'Greater London', lat: 51.5072, lon: -0.1276, strategicRole: 'Financial Center & Whitehall', signatureSilhouettes: ['Big Ben / Parliament', 'The Shard', 'Tower Bridge', 'London Eye'], parallaxLayers: ['thames_fog', 'city_skyline', 'bridge_towers', 'river_fg'] },
      { id: 'gb_birmingham', city: 'Birmingham', region: 'West Midlands', lat: 52.4862, lon: -1.8904, strategicRole: 'Industrial & Rail Hub', signatureSilhouettes: ['BT Tower', 'Selfridges Bullring Curve', 'Canal Viaducts'], parallaxLayers: ['midlands_sky', 'industrial_skyline', 'canal_lock', 'brick_fg'] },
    ],
  },

  FR: {
    code: 'FR',
    name: 'France',
    primaryColor: '#0055a4',
    accentColor: '#ef4135',
    supplyEcosystems: ['EU_NATO'],
    hardware: [
      { id: 'fr_rafale', label: 'Dassault Rafale F4', category: 'fighter', supplyEcosystem: 'EU_NATO', layers: ['delta_wing', 'canards', 'single_tail', 'afterburner'] },
      { id: 'fr_leclerc', label: 'AMX-56 Leclerc MBT', category: 'tank', supplyEcosystem: 'EU_NATO', layers: ['hull', 'turret', 'barrel_120mm', 'tracks'] },
      { id: 'fr_samp_t', label: 'SAMP/T Mamba SAM', category: 'sam_battery', supplyEcosystem: 'EU_NATO', layers: ['truck', 'vertical_tubes', 'arabel_radar'] },
    ],
    cities: [
      { id: 'fr_paris', city: 'Paris', region: 'Île-de-France', lat: 48.8566, lon: 2.3522, strategicRole: 'Capital & Nuclear Command', signatureSilhouettes: ['Eiffel Tower', 'Arc de Triomphe', 'Notre-Dame Spires', 'La Défense'], parallaxLayers: ['seine_mist', 'haussmann_roofs', 'eiffel_hero', 'bridge_fg'] },
      { id: 'fr_marseille', city: 'Marseille', region: 'Provence-Alpes-Côte d\'Azur', lat: 43.2965, lon: 5.3698, strategicRole: 'Mediterranean Port & Energy Gateway', signatureSilhouettes: ['Notre-Dame de la Garde', 'Vieux-Port Cranes', 'Coastal Cliffs'], parallaxLayers: ['med_horizon', 'hilltop_basilica', 'harbor_masts', 'quay_fg'] },
    ],
  },

  DE: {
    code: 'DE',
    name: 'Germany',
    primaryColor: '#111827',
    accentColor: '#dd0000',
    supplyEcosystems: ['EU_NATO'],
    hardware: [
      { id: 'de_eurofighter', label: 'Eurofighter Typhoon', category: 'fighter', supplyEcosystem: 'EU_NATO', layers: ['delta_wing', 'canards', 'afterburner'] },
      { id: 'de_leo2a7', label: 'Leopard 2A7V MBT', category: 'tank', supplyEcosystem: 'EU_NATO', layers: ['wedge_hull', 'turret', 'barrel_120mm', 'tracks'] },
      { id: 'de_irist', label: 'IRIS-T SLM / Patriot', category: 'sam_battery', supplyEcosystem: 'EU_NATO', layers: ['truck', 'vertical_box', 'radar'] },
    ],
    cities: [
      { id: 'de_berlin', city: 'Berlin', region: 'Berlin', lat: 52.52, lon: 13.405, strategicRole: 'Capital & NATO Eastern Rail Hub', signatureSilhouettes: ['Brandenburg Gate', 'Fernsehturm TV Tower', 'Reichstag Dome'], parallaxLayers: ['dusk_sky', 'tv_tower', 'gate_columns', 'plaza_fg'] },
    ],
  },

  RU: {
    code: 'RU',
    name: 'Russia',
    primaryColor: '#0039a6',
    accentColor: '#d52b1e',
    supplyEcosystems: ['RU_INDIGENOUS'],
    hardware: [
      { id: 'ru_su35_57', label: 'Su-35S / Su-57', category: 'fighter', supplyEcosystem: 'RU_INDIGENOUS', layers: ['fuselage', 'twin_tails', 'afterburner'] },
      { id: 'ru_t90m', label: 'T-90M Proryv / T-14', category: 'tank', supplyEcosystem: 'RU_INDIGENOUS', layers: ['era_hull', 'turret', 'barrel_125mm', 'tracks'] },
      { id: 'ru_s400', label: 'S-400 Triumf SAM', category: 'sam_battery', supplyEcosystem: 'RU_INDIGENOUS', layers: ['tel_8x8', 'quad_tubes', 'radar_mast'] },
      { id: 'ru_iskander', label: 'Iskander-M / Kinzhal', category: 'missile_tel', supplyEcosystem: 'RU_INDIGENOUS', layers: ['chassis', 'missile', 'exhaust'] },
    ],
    cities: [
      { id: 'ru_moscow', city: 'Moscow', region: 'Central Federal District', lat: 55.7558, lon: 37.6173, strategicRole: 'Kremlin & Air Defense Ring', signatureSilhouettes: ['Kremlin Spires', 'St. Basil\'s Domes', 'Moscow City Towers'], parallaxLayers: ['snow_sky', 'business_towers', 'kremlin_wall', 'river_fg'] },
    ],
  },

  UA: {
    code: 'UA',
    name: 'Ukraine',
    primaryColor: '#005bbb',
    accentColor: '#ffd500',
    supplyEcosystems: ['UA_HYBRID_NATO', 'RU_INDIGENOUS'],
    hardware: [
      { id: 'ua_f16', label: 'F-16 / Su-27 / MiG-29', category: 'fighter', supplyEcosystem: 'UA_HYBRID_NATO', layers: ['fuselage', 'tail', 'afterburner'] },
      { id: 'ua_t64_leo', label: 'Leopard 2 / T-64BV', category: 'tank', supplyEcosystem: 'UA_HYBRID_NATO', layers: ['hull', 'turret', 'barrel', 'tracks'] },
      { id: 'ua_patriot', label: 'Patriot PAC-3 / NASAMS', category: 'sam_battery', supplyEcosystem: 'UA_HYBRID_NATO', layers: ['launcher', 'tubes', 'radar'] },
    ],
    cities: [
      { id: 'ua_kyiv', city: 'Kyiv', region: 'Kyiv Oblast', lat: 50.4501, lon: 30.5234, strategicRole: 'Capital & Dnipro Crossing', signatureSilhouettes: ['Motherland Monument', 'Dnipro Suspension Bridge', 'Kyiv Pechersk Domes'], parallaxLayers: ['overcast_sky', 'river_bluffs', 'bridge_arch', 'fg_street'] },
    ],
  },

  IL: {
    code: 'IL',
    name: 'Israel',
    primaryColor: '#0038b8',
    accentColor: '#f8fafc',
    supplyEcosystems: ['IL_DOMESTIC_US', 'US_ALLIED_BMD'],
    hardware: [
      { id: 'il_f35i', label: 'F-35I Adir / F-15I', category: 'fighter', supplyEcosystem: 'IL_DOMESTIC_US', layers: ['stealth_body', 'canted_tails', 'afterburner'] },
      { id: 'il_merkava', label: 'Merkava Mk4 Barak', category: 'tank', supplyEcosystem: 'IL_DOMESTIC_US', layers: ['front_engine_hull', 'wedge_turret', 'barrel_120mm', 'tracks'] },
      { id: 'il_arrow_iron', label: 'Arrow-3 / Iron Dome', category: 'sam_battery', supplyEcosystem: 'IL_DOMESTIC_US', layers: ['launcher', 'canister_grid', 'radar_elm'] },
    ],
    cities: [
      { id: 'il_telaviv', city: 'Tel Aviv', region: 'Central District', lat: 32.0853, lon: 34.7818, strategicRole: 'Defense HQ (Kirya) & Coastal Core', signatureSilhouettes: ['Azrieli Towers', 'Mediterranean Waterfront', 'Sarona Skyline'], parallaxLayers: ['sea_horizon', 'glass_towers', 'highway_corridor', 'palm_fg'] },
    ],
  },

  IR: {
    code: 'IR',
    name: 'Iran',
    primaryColor: '#239f40',
    accentColor: '#da0000',
    supplyEcosystems: ['IR_INDIGENOUS'],
    hardware: [
      { id: 'ir_fattah_shahed', label: 'Fattah Hypersonic / Shahed-136', category: 'missile_tel', supplyEcosystem: 'IR_INDIGENOUS', layers: ['tel_truck', 'delta_drone_or_missile', 'exhaust'] },
      { id: 'ir_bavar373', label: 'Bavar-373 / Khordad-15 SAM', category: 'sam_battery', supplyEcosystem: 'IR_INDIGENOUS', layers: ['truck', 'canister_box', 'radar'] },
      { id: 'ir_f14_mig29', label: 'F-14A / MiG-29', category: 'fighter', supplyEcosystem: 'IR_INDIGENOUS', layers: ['fuselage', 'twin_tails', 'afterburner'] },
      { id: 'ir_moudge', label: 'Moudge-class Frigate', category: 'naval', supplyEcosystem: 'IR_INDIGENOUS', layers: ['hull', 'superstructure', 'deck_gun', 'wake'] },
    ],
    cities: [
      { id: 'ir_tehran', city: 'Tehran', region: 'Tehran Province', lat: 35.6892, lon: 51.389, strategicRole: 'Capital & Command', signatureSilhouettes: ['Azadi Tower', 'Milad Tower', 'Alborz Mountain Backdrop'], parallaxLayers: ['alborz_peaks', 'milad_tower', 'azadi_arch', 'expressway_fg'] },
      { id: 'ir_bandarabbas', city: 'Bandar Abbas', region: 'Hormuzgan', lat: 27.1832, lon: 56.2666, strategicRole: 'Strait of Hormuz Naval Base', signatureSilhouettes: ['Port Gantry Cranes', 'Oil Terminal Pier', 'Coastal Ridges'], parallaxLayers: ['strait_water', 'crane_row', 'pier_tanks', 'shore_fg'] },
    ],
  },
};
