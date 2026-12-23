import type { ArchetypeKind, LightPreset } from './sceneArchetypes';
import { isChartSceneId } from './chartRenderer';
import { resolveCountryHardware } from './countryHardware';
import { isNewspaperSceneId } from './newspaperRenderer';
import {
  FORGE_MAPS,
  FORGE_UNITS,
  type ForgeMapId,
  type ForgeUnitPreset,
  type HistoricalEra,
  type MapSpec,
  type ScenarioId,
  type SceneEnvironmentKind,
  type SceneFxKind,
  type SceneSpec,
  type SceneSpecActor,
} from './types';

export type SceneGroup =
  | 'WAR_ROOM_POLITICS'
  | 'TANK_DUEL'
  | 'AERIAL_COMBAT'
  | 'NAVAL_SHOWDOWN'
  | 'TRENCH_ASSAULT'
  | 'SPEC_OPS_BREACH'
  | 'DRONE_STRIKE'
  | 'ORBITAL_STRIKE'
  | 'CYBER_WARFARE'
  | 'MISSILE_LAUNCH'
  | 'WAR_ROOM'

  | 'AIR_ORBITAL'
  | 'NAVAL'
  | 'ARMOR_MOUNTAIN'
  | 'INFANTRY_SPECOPS'
  | 'CYBER_ECONOMY'
  | 'MARCHES'
  | 'BORDER_MOBILIZATION'
  | 'WAR_ROOMS'
  | 'INDUSTRY_SCRAMBLE'
  | 'MEDIA_CYBER'
  | 'MEDICAL_CIVILIAN'
  | 'AFTERMATH_CEASEFIRE'
  | 'STRATEGIC_CIVIC'
  | 'MODERN_ESCALATION'
  | 'DIRECTOR_CUTSCENES'
  | 'SLICE_OF_LIFE'
  | 'LIVE_SIM';

export const SCENE_IDS = [
  // 01–08 Air & Orbital
  'AWACS_SWEEP', 'STEALTH_BAY_OPEN', 'CARRIER_CATAPULT', 'DOGFIGHT_FLARES',
  'HYPERSONIC_DROP', 'DRONE_HIVE_RELEASE', 'SEAD_RADAR_LOCK', 'ASAT_ORBIT_ALIGN',
  // 09–16 Naval
  'SUB_PERISCOPE_RISE', 'SONAR_PING_CONTACT', 'TORPEDO_FLOOD_FIRE', 'COASTAL_BATTERY_HATCH',
  'CIWS_SPIN_UP', 'MINEFIELD_DRIFT', 'TANKER_BLOCKADE_HALT', 'AMPHIBIOUS_APPROACH',
  // 17–24 Armor & Mountain
  'AUTOLOADER_CHAMBER', 'LASER_PAINT_TANK', 'MLRS_POD_ELEVATE', 'FROZEN_RIDGE_AMBUSH',
  'SAM_DISH_LOCK', 'BRIDGE_CHARGE_ARM', 'BUNKER_BUSTER_DROP', 'CONVOY_BLACKOUT_HALT',
  // 25–32 Infantry & Spec-Ops
  'HALO_NIGHT_DROP', 'SNIPER_WINDAGE_DIAL', 'BREACH_COUNTDOWN', 'TUNNEL_THERMAL_SWEEP',
  'EW_SIGNAL_BLACKOUT', 'MANPADS_SHOULDER_LOCK', 'BLACKHAWK_FAST_ROPE', 'COMMAND_BUNKER_SEAL',
  // 33–40 Cyber & Economy
  'SUBSEA_CABLE_SEVER', 'CLEANROOM_POWER_TRIP', 'LNG_VALVE_SHUTOFF', 'GRID_ARC_FLASH',
  'TICKER_FLASH_CRASH', 'GPS_SPOOF_DRIFT', 'AIR_RAID_SIREN_SPIN', 'SILO_HATCH_UNSEAL',
  // 41–52 Marches with Flags
  'INFANTRY_BATTALION_MARCH', 'TANK_COLUMN_ROLLOUT',
  'MECH_IFV_CONVOY', 'ARTILLERY_BATTERY_MARCH', 'MOUNTAIN_TROOP_COLUMN', 'PARATROOPER_PARADE_LOAD',
  'FLEET_SORTIE_LINE', 'SUB_SURFACE_TRANSIT', 'FIGHTER_WING_FLYPAST', 'HELO_ASSAULT_WAVE',
  'RAIL_ARMOR_DEPLOYMENT', 'LOGISTICS_FUEL_CONVOY',
  // 53–64 Border & Mobilization
  'BORDER_GATE_STANDOFF', 'FLAG_RAISE_OUTPOST', 'BORDER_PATROL_CLASH', 'RESERVIST_MOBILIZATION',
  'AIRSPACE_INTERCEPT_ESCORT', 'MARITIME_WATER_CANNON', 'MISSILE_PARADE_ERECT', 'BRIDGE_PONTOON_CROSSING',
  'RADAR_BORDER_WALL', 'DIPLOMATIC_EMBASSY_EVAC', 'NIGHT_CURFEW_BLACKOUT', 'DUAL_FLAG_SHOWDOWN',
  // 65–68 War Rooms & Palaces
  'WAR_ROOM_TABLE_SLAM', 'EMERGENCY_CABINET_HUDDLE', 'RED_PHONE_HOTLINE', 'GENERAL_MAP_PIN_STRIKE', 'MAP_PIN_STRIKE',
  // 69–71 Industry & Scramble
  'SHELL_FACTORY_LINE', 'JET_HANGAR_SCRAMBLE', 'PORT_BLOCKADE_YARD',
  // 72–74 Media & Cyber Panic
  'BREAKING_NEWS_BROADCAST', 'SPY_RECON_LOCK', 'CYBER_OPS_WALL',
  // 75–77 Medical & Civilian Cost
  'FIELD_HOSPITAL_TENT', 'REFUGEE_HIGHWAY_EXODUS', 'AIRPORT_EVAC_CROWD',
  // 78–80 Aftermath & Ceasefire
  'BURNING_WRECKAGE_DAWN', 'CEASEFIRE_TABLE_SIGNING', 'VICTORY_OR_STALEMATE_MAP',
  // 81–83 Strategic & Civic
  'SANCTIONS_EMBARGO_STAMP', 'NUCLEAR_FACILITY_CORE', 'CAPITAL_FLAG_RALLY',
  // 84–100 Modern & Escalation
  'FPV_DRONE_COCKPIT', 'USV_DRONE_BOAT_RUN', 'SAT_COMMS_DISH_JAM', 'EXOATMOSPHERE_INTERCEPT',
  'DEFCON_BOARD_FLIP', 'SUB_VLS_HATCH_OPEN', 'DOOMSDAY_PLANE_SCRAMBLE', 'UN_COUNCIL_VETO',
  'OIL_REFINERY_INFERNO', 'AIS_TRANSPONDER_DARK', 'SWIFT_BANK_CUTOFF', 'METRO_BUNKER_SHELTER',
  'UNDERGROUND_MISSILE_TUNNEL', 'URBAN_RUINS_OVERWATCH', 'TIMELINE_WAR_CALENDAR',
  'FOREIGN_ARMS_AIRLIFT', 'POW_BRIDGE_EXCHANGE',
  // 101–116 Live Battlefield (Sim)
  'SIM_PAN_CLASH', 'SIM_BIRDS_EYE', 'SIM_TANK_GIMBAL', 'SIM_SHELL_XRAY',
  'SIM_SOLDIER_RELOAD', 'SIM_DOGFIGHT_JET_GIMBAL', 'SIM_TROOPS_SAM_CHAOS',
  'SIM_CHOPPER_MAYDAY', 'SIM_SHIP_SINKING', 'SIM_MEDIC_EVAC',
  'SIM_TANK_CREW', 'SIM_SOLDIER_ADVANCE', 'SIM_SATELLITE_STRIKE',
  'SIM_NIGHT_VISION', 'SIM_DRONE_SWARM', 'SIM_NUKE_BUNKER', 'SIM_KARGIL_1999', 'SIM_LONGEWALA_1971',
  // 117–122 Borderlands 2.5D Directorial Cutscenes
  'CUTSCENE_FALLEN_BROTHER', 'CUTSCENE_HOME_FRONT_WAIT', 'CUTSCENE_LAST_TRANSMISSION',
  'CUTSCENE_EVAC_LAST_SEAT', 'CUTSCENE_WAR_ROOM_SATIRE', 'CUTSCENE_EMPTY_OUTPOST_DAWN',
  // 123–128 Everyday Slice-of-Life Scenes
  'LIFE_MORNING_COOKING', 'LIFE_LAUNDRY_WASH', 'LIFE_HOUSE_CLEANING',
  'LIFE_CHAI_MORNING_NEWS', 'LIFE_DELHI_STREET_COMMUTE', 'LIFE_APARTMENT_BLACKOUT',
  // 129–133 Call of War Broadsheet Newspaper Presets
  'NEWSPAPER_FLASH', 'NEWSPAPER_WAR', 'NEWSPAPER_PEACE', 'NEWSPAPER_CEASEFIRE', 'NEWSPAPER_TARIFFS',
  // 134–143 60fps Data Charts & Sustained Tactical Presets
  'STAT_BAR_DUEL', 'ESCALATION_METER', 'ARMORED_COLUMN_ADVANCE', 'NAVAL_CARRIER_STRIKE_GROUP', 'COVERT_OPS_WAR_ROOM',
  'TROOP_MARCH_MOBILIZATION', 'SUBMARINE_TORPEDO_AMBUSH', 'CYBER_GRID_BREACH',
  'HOWITZER_FIRING_BATTERY', 'MORTAR_BARRAGE_GRID',
  // 144–162 Sustained Tactical Expansion
  'TANK_DUEL_DESERT', 'BRIDGE_CROSSING_ASSAULT', 'TRENCH_MORTAR_BARRAGE', 'URBAN_BREACH_CONVOY', 'ANTI_TANK_AMBUSH',
  'AMPHIBIOUS_BEACH_ASSAULT', 'DESTROYER_CIWS_INTERCEPT', 'HARBOR_BLOCKADE_MINES',
  'HELICOPTER_GUNSHIP_STRIKE', 'BOMBER_CARPET_RUN', 'DRONE_SWARM_STRIKE', 'CRUISE_MISSILE_LOW_ALT',
  'SATELLITE_RECON_ORBIT', 'RADAR_JAMMING_BLACKOUT', 'SPECIAL_FORCES_HALO_DROP',
  'RAILWAY_SUPPLY_STRIKE', 'AIRPORT_EVACUATION_CHAOS', 'STOCK_MARKET_CRASH_BOARD', 'PEACE_SUMMIT_SIGNING',
  // 163–170 Cinema City-Capture, Fender Cam & Local Video Clip
  'CITY_NIGHT_CURFEW_SEARCHLIGHTS', 'FATHER_DAUGHTER_BUNKER_RADIO', 'MEDIC_RAIN_STRETCHER_CARRY',
  'MEMORIAL_BOOTS_HELMET_FIELD', 'SURRENDER_WHITE_FLAG_RUINS', 'CITY_CAPTURE_FLAG_RAISE',
  'TANK_FENDER_CAM', 'MISSILE_TRACER_CAM', 'JET_DOGFIGHT_3D', 'FPS_BREACH_3D', 'THREE_WAY_STANDOFF_SPLIT', 'AERIAL_SQUARE_SCALE', 'MOTORCADE_STREET_TRACK', 'GENERALS_BALCONY_SYMMETRY', 'PODIUM_SILHOUETTE_CLOSEUP', 'OTS_SQUARE_REVEAL', 'WW2_TANK_COLUMN_PUSH', 'WW2_DOGFIGHT_BOMBER_ESCORT', 'WW2_PACIFIC_FLEET_LINE', 'WW2_NORMANDY_MG_NEST', 'CYBER_MECH_CHECKPOINT', 'CYBER_RAILGUN_CONVOY', 'CYBER_DRONE_SWARM_RAID', 'SPECOPS_NVG_BREACH_LINE', 'ORB_KINETIC_STRIKE', 'ORB_SPY_SAT_INTERCEPT', 'SUBSEA_CABLE_CUT', 'EUV_CLEANROOM_VAULT', 'CW_B52_STRAT_ALERT', 'CW_T55_IRON_CURTAIN', 'CW_ICBM_SILO_LAUNCH', 'CW_BUNKER_COMMAND_ROOM', 'VIDEO_CLIP',
] as const;

export type SceneId = (typeof SCENE_IDS)[number];

export interface SceneDef {
  id: SceneId;
  /** 1-based scene number (01–100). */
  index: number;
  group: SceneGroup;
  label: string;
  archetype: ArchetypeKind;
  light: LightPreset;
  durationSec: number;
  subtitle: string;
  /** Short description fed to the Director AI so it can pick scenes by intent. */
  aiHint: string;
  /** Optional structured 2.5D composition spec for self-built / custom scenes. */
  sceneSpec?: SceneSpec;
  /** True when synthesized dynamically because sceneId was missing from SCENE_CATALOG. */
  isFallback?: boolean;
}

type Row = [SceneId, SceneGroup, ArchetypeKind, LightPreset, number, string, string, string];

const ROWS: Row[] = [
  ['AWACS_SWEEP', 'AIR_ORBITAL', 'air_orbital', 'night', 6, 'AWACS Sweep', 'RADAR DOME · AIRSPACE PICTURE', 'airborne early warning radar sweeps and paints hostile fighters'],
  ['STEALTH_BAY_OPEN', 'AIR_ORBITAL', 'air_orbital', 'dusk', 5, 'Stealth Bay Open', 'WEAPONS BAY · STANDOFF STRIKE', 'stealth bomber opens its internal bay and releases a missile'],
  ['CARRIER_CATAPULT', 'AIR_ORBITAL', 'air_orbital', 'dawn', 6, 'Carrier Catapult', 'FLIGHT DECK · LAUNCH', 'fighter launches off an aircraft carrier catapult'],
  ['DOGFIGHT_FLARES', 'AIR_ORBITAL', 'air_orbital', 'day', 6, 'Dogfight Flares', 'WVR ENGAGEMENT · COUNTERMEASURES', 'two fighters dogfight, flares and a missile in pursuit'],
  ['HYPERSONIC_DROP', 'AIR_ORBITAL', 'air_orbital', 'storm', 6, 'Hypersonic Drop', 'BOOST-GLIDE · TERMINAL DIVE', 'hypersonic glide vehicle released and diving on a target'],
  ['DRONE_HIVE_RELEASE', 'AIR_ORBITAL', 'air_orbital', 'dawn', 6, 'Drone Hive Release', 'SWARM · LOITERING MUNITIONS', 'transport releases a swarm of attack drones'],
  ['SEAD_RADAR_LOCK', 'AIR_ORBITAL', 'air_orbital', 'dusk', 6, 'SEAD Radar Lock', 'SUPPRESSION OF ENEMY AIR DEFENSE', 'jet fires anti-radiation missile at an enemy radar site'],
  ['ASAT_ORBIT_ALIGN', 'AIR_ORBITAL', 'air_orbital', 'night', 7, 'ASAT Orbit Align', 'LOW EARTH ORBIT · INTERCEPT', 'anti-satellite interceptor aligns with an enemy satellite in orbit'],

  ['SUB_PERISCOPE_RISE', 'NAVAL', 'naval_chokepoint', 'dusk', 6, 'Periscope Rise', 'SUBMARINE · TARGET ACQUISITION', 'submarine raises periscope and spots an enemy warship'],
  ['SONAR_PING_CONTACT', 'NAVAL', 'naval_chokepoint', 'deep', 6, 'Sonar Ping Contact', 'ACTIVE SONAR · UNDERSEA', 'submarine sonar pings and gains contact on an enemy sub'],
  ['TORPEDO_FLOOD_FIRE', 'NAVAL', 'naval_chokepoint', 'deep', 6, 'Torpedo Flood & Fire', 'TUBE ONE · FIRE', 'torpedo tube floods and fires a torpedo'],
  ['COASTAL_BATTERY_HATCH', 'NAVAL', 'naval_chokepoint', 'day', 6, 'Coastal Battery', 'ANTI-SHIP · HATCH OPEN', 'hidden coastal battery opens a hatch and raises its gun'],
  ['CIWS_SPIN_UP', 'NAVAL', 'naval_chokepoint', 'dawn', 6, 'CIWS Spin-Up', 'CLOSE-IN DEFENSE · INBOUND', 'close-in weapon system spins up against an incoming missile'],
  ['MINEFIELD_DRIFT', 'NAVAL', 'naval_chokepoint', 'storm', 6, 'Minefield Drift', 'STRAIT · MINE THREAT', 'naval mines drift across a strait as a ship approaches'],
  ['TANKER_BLOCKADE_HALT', 'NAVAL', 'naval_chokepoint', 'day', 6, 'Tanker Blockade', 'CHOKEPOINT · INTERDICTION', 'warship halts an oil tanker at a chokepoint'],
  ['AMPHIBIOUS_APPROACH', 'NAVAL', 'naval_chokepoint', 'dawn', 7, 'Amphibious Approach', 'LANDING CRAFT · BEACHHEAD', 'landing craft approaches a defended beach'],

  ['AUTOLOADER_CHAMBER', 'ARMOR_MOUNTAIN', 'armor_mountain', 'thermal', 6, 'Autoloader Chamber', 'TURRET CUTAWAY · RELOAD', 'inside the tank turret an autoloader rams a shell'],
  ['LASER_PAINT_TANK', 'ARMOR_MOUNTAIN', 'armor_mountain', 'thermal', 6, 'Laser Paint', 'DESIGNATION · TERMINAL GUIDANCE', 'drone laser-designates an enemy tank'],
  ['MLRS_POD_ELEVATE', 'ARMOR_MOUNTAIN', 'armor_mountain', 'day', 6, 'MLRS Pod Elevate', 'ROCKET ARTILLERY · FIRE MISSION', 'rocket launcher raises its pod for a fire mission'],
  ['FROZEN_RIDGE_AMBUSH', 'ARMOR_MOUNTAIN', 'armor_mountain', 'day', 7, 'Frozen Ridge Ambush', 'HIGH ALTITUDE · SNOW', 'infantry ambush an armored column from a snowy ridge'],
  ['SAM_DISH_LOCK', 'ARMOR_MOUNTAIN', 'armor_mountain', 'storm', 6, 'SAM Dish Lock', 'AIR DEFENSE · ENGAGE', 'surface-to-air launcher locks on to a fighter'],
  ['BRIDGE_CHARGE_ARM', 'ARMOR_MOUNTAIN', 'armor_mountain', 'dusk', 6, 'Bridge Charge Arm', 'DEMOLITION · DENY CROSSING', 'engineers arm demolition charges on a bridge'],
  ['BUNKER_BUSTER_DROP', 'ARMOR_MOUNTAIN', 'armor_mountain', 'dawn', 7, 'Bunker Buster Drop', 'DEEP STRIKE · PENETRATOR', 'penetrator bomb drops through rock onto a buried bunker'],
  ['CONVOY_BLACKOUT_HALT', 'ARMOR_MOUNTAIN', 'armor_mountain', 'night', 6, 'Convoy Blackout', 'NIGHT ROAD · LIGHTS OUT', 'convoy goes dark and halts on a night road'],

  ['HALO_NIGHT_DROP', 'INFANTRY_SPECOPS', 'spec_ops_urban', 'night', 7, 'HALO Night Drop', 'HIGH ALTITUDE · LOW OPENING', 'special forces freefall over a city at night'],
  ['SNIPER_WINDAGE_DIAL', 'INFANTRY_SPECOPS', 'spec_ops_urban', 'day', 6, 'Sniper Windage', 'LONG RANGE · WIND CALL', 'sniper dials windage reading a flag in the wind'],
  ['BREACH_COUNTDOWN', 'INFANTRY_SPECOPS', 'spec_ops_urban', 'storm', 6, 'Breach Countdown', 'STACK UP · CHARGE SET', 'assault team stacks on a door with a breaching charge'],
  ['TUNNEL_THERMAL_SWEEP', 'INFANTRY_SPECOPS', 'spec_ops_urban', 'thermal', 6, 'Tunnel Thermal Sweep', 'THERMAL · SUBTERRANEAN', 'thermal sweep of a tunnel reveals hostile heat signatures'],
  ['EW_SIGNAL_BLACKOUT', 'INFANTRY_SPECOPS', 'spec_ops_urban', 'dusk', 6, 'EW Signal Blackout', 'JAMMING · COMMS DENIED', 'electronic warfare jams a communication tower'],
  ['MANPADS_SHOULDER_LOCK', 'INFANTRY_SPECOPS', 'spec_ops_urban', 'dawn', 6, 'MANPADS Lock', 'SHOULDER-FIRED · SEEKER TONE', 'soldier locks a shoulder-fired missile on a jet'],
  ['BLACKHAWK_FAST_ROPE', 'INFANTRY_SPECOPS', 'spec_ops_urban', 'dusk', 6, 'Fast Rope', 'HELIBORNE · ROOFTOP INSERTION', 'helicopter fast-ropes troops onto a rooftop'],
  ['COMMAND_BUNKER_SEAL', 'INFANTRY_SPECOPS', 'war_room_palace', 'night', 6, 'Command Bunker Seal', 'WAR ROOM · BLAST DOOR', 'command bunker blast doors seal around the war room'],

  ['SUBSEA_CABLE_SEVER', 'CYBER_ECONOMY', 'cyber_economy', 'deep', 6, 'Subsea Cable Sever', 'DATA BACKBONE · CUT', 'undersea internet cable is cut by a hostile vessel'],
  ['CLEANROOM_POWER_TRIP', 'CYBER_ECONOMY', 'industry_civilian', 'day', 6, 'Cleanroom Power Trip', 'SEMICONDUCTOR FAB · OUTAGE', 'chip fab cleanroom loses power'],
  ['LNG_VALVE_SHUTOFF', 'CYBER_ECONOMY', 'industry_civilian', 'dawn', 6, 'LNG Valve Shutoff', 'ENERGY SUPPLY · PRESSURE DROP', 'liquefied natural gas valve is turned shut'],
  ['GRID_ARC_FLASH', 'CYBER_ECONOMY', 'industry_civilian', 'storm', 6, 'Grid Arc Flash', 'POWER GRID · CASCADE', 'power line arc flash triggers a blackout'],
  ['TICKER_FLASH_CRASH', 'CYBER_ECONOMY', 'cyber_economy', 'night', 6, 'Ticker Flash Crash', 'MARKETS · LIMIT DOWN', 'stock market ticker flash crash'],
  ['GPS_SPOOF_DRIFT', 'CYBER_ECONOMY', 'cyber_economy', 'deep', 6, 'GPS Spoof Drift', 'NAVIGATION · FALSE FIX', 'GPS spoofing drifts a ship off its true course'],
  ['AIR_RAID_SIREN_SPIN', 'CYBER_ECONOMY', 'cyber_economy', 'dusk', 6, 'Air Raid Siren', 'CIVIL DEFENSE · ALERT', 'air raid siren spins over a city'],
  ['SILO_HATCH_UNSEAL', 'CYBER_ECONOMY', 'border_flag', 'dawn', 7, 'Silo Hatch Unseal', 'STRATEGIC FORCES · BORDER', 'missile silo hatch slides open at the border'],

  // 41–52 Marches with Flags
  ['INFANTRY_BATTALION_MARCH', 'MARCHES', 'marching_columns', 'dawn', 8, 'Battalion March', 'COLUMNS · COLORS UP', 'infantry battalion marches with flag bearers'],
  ['TANK_COLUMN_ROLLOUT', 'MARCHES', 'marching_columns', 'dusk', 8, 'Tank Column Rollout', 'ARMOR · DUST · COLORS', 'tank column rolls out with turret flags'],
  ['MECH_IFV_CONVOY', 'MARCHES', 'marching_columns', 'day', 7, 'Mech IFV Convoy', 'ARMORED INFANTRY · ROAD ADVANCE', 'mechanized IFV column rolls forward raising dust'],
  ['ARTILLERY_BATTERY_MARCH', 'ARMOR_MOUNTAIN', 'armor_mountain', 'dawn', 7, 'Artillery Battery Fire', 'HOWITZERS · STAGGERED SALVO', 'self-propelled and truck-mounted artillery fire staggered salvos with recoil kick, muzzle flash, arcing shells, and horizon impact plumes'],
  ['MOUNTAIN_TROOP_COLUMN', 'MARCHES', 'armor_mountain', 'day', 7, 'Mountain Column', 'HIGH PASS · SNOW MARCH', 'mountain infantry climb a snow ridge carrying unit colors'],
  ['PARATROOPER_PARADE_LOAD', 'MARCHES', 'air_orbital', 'dawn', 7, 'Paratrooper Load', 'AIRLIFT · RAMP BOARDING', 'paratroopers file into a heavy military transport aircraft'],
  ['FLEET_SORTIE_LINE', 'MARCHES', 'naval_chokepoint', 'dawn', 7, 'Fleet Sortie Line', 'SURFACE ACTION GROUP · UNDERWAY', 'warship task force steams out in line-ahead formation'],
  ['SUB_SURFACE_TRANSIT', 'MARCHES', 'naval_chokepoint', 'day', 7, 'Sub Surface Transit', 'ATTACK SUB · ESCORT CORRIDOR', 'submarine runs surfaced through a contested strait'],
  ['FIGHTER_WING_FLYPAST', 'MARCHES', 'air_orbital', 'dusk', 6, 'Fighter Wing Flypast', 'FIVE-SHIP WEDGE · CONTRAILS', 'fighter squadron flies overhead in tight five-ship formation'],
  ['HELO_ASSAULT_WAVE', 'MARCHES', 'air_orbital', 'dusk', 7, 'Helo Assault Wave', 'AIR ASSAULT · LOW LEVEL', 'attack and transport helicopters sweep low over mountain ridges'],
  ['RAIL_ARMOR_DEPLOYMENT', 'MARCHES', 'marching_columns', 'storm', 7, 'Rail Armor Deploy', 'HEAVY FLATCAR · MAIN BATTLE TANKS', 'main battle tanks roll toward the front by heavy rail'],
  ['LOGISTICS_FUEL_CONVOY', 'MARCHES', 'marching_columns', 'dusk', 7, 'Logistics Fuel Convoy', 'SUPPLY LINE · TANKERS & TROOPS', 'armored fuel tankers and supply trucks push forward'],

  // 53–64 Border & Mobilization
  ['BORDER_GATE_STANDOFF', 'BORDER_MOBILIZATION', 'border_flag', 'day', 7, 'Border Gate Standoff', 'CHECKPOINT BARRIER · EYEBALL TO EYEBALL', 'rival patrols and tanks face off across a border checkpoint'],
  ['FLAG_RAISE_OUTPOST', 'BORDER_MOBILIZATION', 'border_flag', 'dawn', 7, 'Flag Raise Outpost', 'FRONTIER POST · COLORS HOISTED', 'troops hoist their national flag over a remote ridge outpost'],
  ['BORDER_PATROL_CLASH', 'BORDER_MOBILIZATION', 'border_flag', 'dusk', 6, 'Border Patrol Clash', 'SKIRMISH LINE · LIVE FIRE', 'rival border squads exchange fire across the demarcation line'],
  ['RESERVIST_MOBILIZATION', 'BORDER_MOBILIZATION', 'border_flag', 'day', 7, 'Reservist Mobilize', 'CALL-UP · STAGING CONVOY', 'civilian reservists report to troop trucks under national colors'],
  ['AIRSPACE_INTERCEPT_ESCORT', 'BORDER_MOBILIZATION', 'air_orbital', 'day', 6, 'Airspace Intercept', 'ADIZ SCRAMBLE · WINGTIP LOCK', 'interceptors shadow a straying aircraft inside contested airspace'],
  ['MARITIME_WATER_CANNON', 'BORDER_MOBILIZATION', 'naval_chokepoint', 'storm', 7, 'Maritime Water Cannon', 'GRAY ZONE · CHOKEPOINT SPRAY', 'patrol ship blasts high-pressure water cannons at an intruding vessel'],
  ['MISSILE_PARADE_ERECT', 'BORDER_MOBILIZATION', 'border_flag', 'dawn', 7, 'Missile Erector', 'TEL LAUNCHER · VERTICAL RAISE', 'mobile ballistic missile launchers elevate vertical across the avenue'],
  ['BRIDGE_PONTOON_CROSSING', 'BORDER_MOBILIZATION', 'armor_mountain', 'day', 7, 'Pontoon Crossing', 'ASSAULT RIVER · FLOATING SPAN', 'engineers span a river with pontoons as armor crosses'],
  ['RADAR_BORDER_WALL', 'BORDER_MOBILIZATION', 'border_flag', 'storm', 6, 'Radar Border Wall', 'EARLY WARNING · SENSOR BELT', 'opposing radar arrays scan continuously across the frontier'],
  ['DIPLOMATIC_EMBASSY_EVAC', 'BORDER_MOBILIZATION', 'spec_ops_urban', 'dusk', 7, 'Embassy Evac', 'DIPLOMATIC AIRLIFT · LAST CHOPPER', 'diplomats evacuate by helicopter from an embassy courtyard'],
  ['NIGHT_CURFEW_BLACKOUT', 'BORDER_MOBILIZATION', 'spec_ops_urban', 'night', 6, 'Night Curfew Blackout', 'SEARCHLIGHTS · STREET PATROL', 'armored patrols sweep darkened city streets during curfew'],
  ['DUAL_FLAG_SHOWDOWN', 'BORDER_MOBILIZATION', 'border_flag', 'dusk', 6, 'Dual Flag Showdown', 'NATIONAL WILL · STANDOFF', 'two giant national flags whip in the wind face to face'],

  // 65–68 War Rooms & Palaces
  ['WAR_ROOM_TABLE_SLAM', 'WAR_ROOMS', 'war_room_palace', 'night', 6, 'War Room Table Slam', 'HIGH COMMAND · CRISIS DEBATE', 'commanders pound a glowing situation table in heated debate'],
  ['EMERGENCY_CABINET_HUDDLE', 'WAR_ROOMS', 'war_room_palace', 'night', 6, 'Emergency Cabinet', '03:00 BRIEFING · ROUND TABLE', 'ministers and generals huddle around an emergency dossier'],
  ['RED_PHONE_HOTLINE', 'WAR_ROOMS', 'war_room_palace', 'night', 6, 'Red Phone Hotline', 'DIRECT LINE · ESCALATION CHECK', 'secure red hotline rings inside high command'],
  ['GENERAL_MAP_PIN_STRIKE', 'WAR_ROOMS', 'war_room_palace', 'night', 6, 'Map Pin Strike Order', 'TARGET MARKED · OPERATION GREENLIT', 'commander drives a target pin into an enemy grid sector'],
  ['MAP_PIN_STRIKE', 'WAR_ROOMS', 'aftermath_map', 'night', 6, 'Tactical Ballistic Map', 'VECTOR TRACK · RANGE TELEMETRY', 'dark tactical ballistic trajectory map showing missile range, arc, and radar pulses'],

  // 69–71 Industry & Scramble
  ['SHELL_FACTORY_LINE', 'INDUSTRY_SCRAMBLE', 'industry_civilian', 'dusk', 7, 'Shell Factory Line', 'WAR ECONOMY · 24/7 PRODUCTION', 'artillery shells roll continuously along an automated assembly belt'],
  ['JET_HANGAR_SCRAMBLE', 'INDUSTRY_SCRAMBLE', 'industry_civilian', 'dawn', 6, 'Jet Hangar Scramble', 'QRA ALERT · TAXI OUT', 'fighter rolls out of a hardened hangar under flashing alert lights'],
  ['PORT_BLOCKADE_YARD', 'INDUSTRY_SCRAMBLE', 'industry_civilian', 'day', 7, 'Port Blockade Yard', 'CONTAINER CRANES · MARITIME HALT', 'naval cordon seals off cargo cranes and shipping at a major port'],

  // 72–74 Media & Cyber Panic
  ['BREAKING_NEWS_BROADCAST', 'MEDIA_CYBER', 'cyber_economy', 'night', 6, 'Breaking News', 'LIVE STUDIO · FLASH ALERT', '24-hour news anchor breaks escalating border crisis bulletin'],
  ['SPY_RECON_LOCK', 'MEDIA_CYBER', 'cyber_economy', 'day', 6, 'Spy Recon Lock', 'ORBITAL IMINT · COMPOUND ZOOM', 'reconnaissance satellite tightens crosshairs on a forward depot'],
  ['CYBER_OPS_WALL', 'MEDIA_CYBER', 'cyber_economy', 'night', 6, 'Cyber Ops Wall', 'NETWORK INTRUSION · ALERT RED', 'cyber command monitors wave-after-wave telemetry breaches'],

  // 75–77 Medical & Civilian Cost
  ['FIELD_HOSPITAL_TENT', 'MEDICAL_CIVILIAN', 'industry_civilian', 'dawn', 7, 'Field Hospital Tent', 'TRIAGE · MEDEVAC', 'medics rush wounded soldiers into a forward triage tent'],
  ['REFUGEE_HIGHWAY_EXODUS', 'MEDICAL_CIVILIAN', 'industry_civilian', 'dusk', 8, 'Highway Exodus', 'CIVILIAN DISPLACEMENT · FRONTIER', 'civilians flee along a smoke-shadowed highway away from fighting'],
  ['AIRPORT_EVAC_CROWD', 'MEDICAL_CIVILIAN', 'industry_civilian', 'day', 7, 'Airport Evac Crowd', 'FLIGHTS CANCELLED · TERMINAL', 'crowds fill an airport terminal beneath cancelled departure boards'],

  // 78–80 Aftermath & Ceasefire
  ['BURNING_WRECKAGE_DAWN', 'AFTERMATH_CEASEFIRE', 'aftermath_map', 'dawn', 7, 'Burning Wreckage Dawn', 'HULKS · SMOKE · FIRST LIGHT', 'smoldering armored hulks mark the contested battlefield at dawn'],
  ['CEASEFIRE_TABLE_SIGNING', 'AFTERMATH_CEASEFIRE', 'aftermath_map', 'dawn', 7, 'Ceasefire Signing', 'ARMISTICE DRAFT · PEACE TABLE', 'opposing envoys sign a ceasefire agreement beneath both flags'],
  ['VICTORY_OR_STALEMATE_MAP', 'AFTERMATH_CEASEFIRE', 'aftermath_map', 'night', 7, 'Stalemate Map', 'FRONT LINE FROZEN · TERRITORY SPLIT', 'contested territorial map locks along a jagged stalemate line'],

  // 81–83 Strategic & Civic
  ['SANCTIONS_EMBARGO_STAMP', 'STRATEGIC_CIVIC', 'cyber_economy', 'day', 6, 'Sanctions Embargo', 'TRADE FREEZE · DECREE STAMPED', 'heavy embargo stamp slams across an international trade directive'],
  ['NUCLEAR_FACILITY_CORE', 'STRATEGIC_CIVIC', 'industry_civilian', 'night', 7, 'Nuclear Facility Core', 'COOLING TOWERS · REACTOR ACTIVE', 'control rods retract inside a heavily guarded nuclear plant'],
  ['CAPITAL_FLAG_RALLY', 'STRATEGIC_CIVIC', 'border_flag', 'dawn', 7, 'Capital Flag Rally', 'CIVIC SQUARE · COLORS HIGH', 'crowds gather before the capital portico beneath raised banners'],

  // 84–100 Modern & Escalation
  ['FPV_DRONE_COCKPIT', 'MODERN_ESCALATION', 'air_orbital', 'thermal', 5, 'FPV Drone Cockpit', 'TERMINAL DIVE · SIGNAL LOST', 'first-person FPV drone HUD diving onto an armored vehicle'],
  ['USV_DRONE_BOAT_RUN', 'MODERN_ESCALATION', 'naval_chokepoint', 'night', 6, 'USV Drone Boat Run', 'SEA SKIM · FRIGATE TARGET', 'unmanned explosive drone boat skimming dark waves toward a frigate'],
  ['SAT_COMMS_DISH_JAM', 'MODERN_ESCALATION', 'cyber_economy', 'dusk', 6, 'Sat Comms Dish Jam', 'UPLINK DENIED · EW NOISE', 'battlefield satellite dish losing signal bars under EW interference'],
  ['EXOATMOSPHERE_INTERCEPT', 'MODERN_ESCALATION', 'air_orbital', 'night', 6, 'Exoatmospheric Intercept', 'LEO KILL VEHICLE · IMPACT', 'kinetic interceptor colliding with a warhead in orbit'],
  ['DEFCON_BOARD_FLIP', 'MODERN_ESCALATION', 'war_room_palace', 'night', 6, 'DEFCON Board Flip', 'ALERT STATUS · DEFCON ONE', 'command board flipping from amber to crimson DEFCON 1'],
  ['SUB_VLS_HATCH_OPEN', 'MODERN_ESCALATION', 'naval_chokepoint', 'deep', 6, 'Sub VLS Hatch Open', 'MISSILE DECK · TUBES ARMED', 'ballistic missile submarine opening vertical launch tubes underwater'],
  ['DOOMSDAY_PLANE_SCRAMBLE', 'MODERN_ESCALATION', 'air_orbital', 'storm', 6, 'Doomsday Plane Scramble', 'AIRBORNE COMMAND · WHEELS UP', 'airborne command jet taking off under emergency runway lights'],
  ['UN_COUNCIL_VETO', 'MODERN_ESCALATION', 'war_room_palace', 'day', 6, 'UN Council Veto', 'SECURITY COUNCIL · BLOCKED', 'UN Security Council horseshoe table with one raised hand casting a red VETO stamp'],
  ['OIL_REFINERY_INFERNO', 'MODERN_ESCALATION', 'industry_civilian', 'night', 6, 'Oil Refinery Inferno', 'STORAGE TANKS · ENERGY STRIKE', 'oil storage tanks and pipeline towers burning into black smoke'],
  ['AIS_TRANSPONDER_DARK', 'MODERN_ESCALATION', 'naval_chokepoint', 'deep', 6, 'AIS Transponder Dark', 'DARK FLEET · SIGNAL VANISHED', 'tanker vanishing off maritime radar as its transponder switches off'],
  ['SWIFT_BANK_CUTOFF', 'MODERN_ESCALATION', 'cyber_economy', 'night', 6, 'SWIFT Bank Cutoff', 'CLEARING LOCKED · ACCESS REVOKED', 'global banking network nodes flashing ACCESS REVOKED'],
  ['METRO_BUNKER_SHELTER', 'MODERN_ESCALATION', 'industry_civilian', 'night', 7, 'Metro Bunker Shelter', 'SUBWAY VAULT · CIVILIAN SHELTER', 'civilians sheltering in an underground subway station as lights flicker'],
  ['UNDERGROUND_MISSILE_TUNNEL', 'MODERN_ESCALATION', 'armor_mountain', 'night', 6, 'Missile Tunnel Reveal', 'BLAST DOORS · TEL ROLLOUT', 'subterranean concrete tunnel revealing hidden mobile launchers'],
  ['URBAN_RUINS_OVERWATCH', 'MODERN_ESCALATION', 'spec_ops_urban', 'dusk', 6, 'Urban Ruins Overwatch', 'SNIPER NEST · CONTESTED BLOCK', 'bombed-out apartment window with sniper and spotter watching smoke below'],
  ['TIMELINE_WAR_CALENDAR', 'MODERN_ESCALATION', 'aftermath_map', 'day', 6, 'Timeline War Calendar', 'DAY 1 TO DAY 365 · ATTRITION', 'flipping calendar pages over shifting frontline colors'],
  ['FOREIGN_ARMS_AIRLIFT', 'MODERN_ESCALATION', 'marching_columns', 'night', 6, 'Foreign Arms Airlift', 'CARGO RAMP · MUNITIONS UNLOAD', 'heavy cargo ramp unloading marked weapon crates under floodlights'],
  ['POW_BRIDGE_EXCHANGE', 'MODERN_ESCALATION', 'aftermath_map', 'dawn', 7, 'POW Bridge Exchange', 'BORDER SPAN · PRISONER SWAP', 'two lines of prisoners walking past each other across a misty border bridge'],

  // 101–116 Live Battlefield (Sim)
  ['SIM_PAN_CLASH', 'LIVE_SIM', 'armor_mountain', 'dusk', 6, 'Sim: Pan Clash', 'LIVE FRONTLINE · FULL CHAOS', 'live battlefield frontline clash with soldiers, tanks, jets, and explosions'],
  ['SIM_BIRDS_EYE', 'LIVE_SIM', 'aftermath_map', 'day', 6, 'Sim: Birds Eye', 'LOCKED WIDE · TACTICAL OVERVIEW', 'wide tactical battlefield overview capturing armored push and air strikes'],
  ['SIM_TANK_GIMBAL', 'LIVE_SIM', 'armor_mountain', 'dusk', 6, 'Sim: Tank Gimbal', 'TURRET LOCK · MAIN GUN DUEL', 'tank turret gimbal tracking main cannon firing, armor hits, and explosions'],
  ['SIM_SHELL_XRAY', 'LIVE_SIM', 'armor_mountain', 'thermal', 6, 'Sim: Shell X-Ray', 'APFSDS FOLLOW · X-RAY IMPACT', 'slow-motion armor-piercing shell tracking with x-ray hull penetration'],
  ['SIM_SOLDIER_RELOAD', 'LIVE_SIM', 'spec_ops_urban', 'dusk', 5, 'Sim: Soldier Reload', 'CLOSE-UP · TACTICAL RELOAD', 'close-up infantry soldier sprinting through smoke and slamming a fresh magazine'],
  ['SIM_DOGFIGHT_JET_GIMBAL', 'LIVE_SIM', 'air_orbital', 'day', 6, 'Sim: Dogfight Jet', 'JET GIMBAL · FLARES & MISSILES', 'jet gimbal locked onto supersonic air-to-air dogfight with missiles and decoy flares'],
  ['SIM_TROOPS_SAM_CHAOS', 'LIVE_SIM', 'armor_mountain', 'dusk', 6, 'Sim: Troops & SAM', 'AIR DEFENSE · ARMORED PUSH', 'deployable infantry and tanks advancing under live SAM interceptor fire'],
  ['SIM_CHOPPER_MAYDAY', 'AIR_ORBITAL', 'air_orbital', 'dusk', 6, 'Chopper Mayday Crash', 'RPG HIT · MAYDAY CRASH', 'attack helicopter flying across a dusk valley struck by RPG rocket, blackout flicker, and spinning nose-down crash trailing smoke'],
  ['SIM_SHIP_SINKING', 'LIVE_SIM', 'naval_chokepoint', 'storm', 5, 'Sim: Ship Sinking', 'HULL BREACH · FLOODING', 'warship hull breach cutaway as seawater floods compartments under klaxons'],
  ['SIM_MEDIC_EVAC', 'LIVE_SIM', 'industry_civilian', 'dawn', 5, 'Sim: Medic Evac', 'TRAUMA TRIAGE · DUSTOFF', 'combat medic performing CPR under red smoke flares before dustoff evacuation'],
  ['SIM_TANK_CREW', 'LIVE_SIM', 'armor_mountain', 'night', 5, 'Sim: Tank Crew', '120MM BREECH · INTERIOR', 'interior tank crew cutaway slamming a 120mm shell and bracing for armor breach'],
  ['SIM_SOLDIER_ADVANCE', 'LIVE_SIM', 'spec_ops_urban', 'dusk', 5, 'Sim: Soldier Advance', 'SQUAD CUTAWAY · LIVE FIRE', 'close-up soldier advancing through tracers, reloading, and firing a burst'],
  ['SIM_SATELLITE_STRIKE', 'LIVE_SIM', 'air_orbital', 'night', 5, 'Sim: Satellite Strike', 'ORBITAL LOCK · KINETIC HIT', 'recon satellite locking crosshairs from orbit before a kinetic ground strike'],
  ['SIM_NIGHT_VISION', 'LIVE_SIM', 'spec_ops_urban', 'night', 6, 'Sim: Night Vision', 'NVG OPTICS · NIGHT ASSAULT', 'active nighttime infantry and armor clash viewed through green NVG night-vision'],
  ['SIM_DRONE_SWARM', 'LIVE_SIM', 'air_orbital', 'dusk', 6, 'Sim: Drone Swarm', 'SWARM DIVE · FLAK DEFENSE', 'kamikaze drone swarm diving through air-defense flak and SAM interceptors'],
  ['SIM_NUKE_BUNKER', 'LIVE_SIM', 'war_room_palace', 'night', 8, 'Sim: Nuke Bunker', 'STRATEGIC LAUNCH · SHOCKWAVE', '4-act nuclear launch bunker key-turn, missile ascent, reentry, and shockwave'],
  ['SIM_KARGIL_1999', 'LIVE_SIM', 'armor_mountain', 'dusk', 45.5, 'Kargil 1999: Continuous Level', 'ONE CONTINUOUS SIDE-SCROLLING LEVEL · 45.5S', 'continuous 9200px Zombotron-style Kargil 1999 cinematic mission from NH-1A convoy through Valley ambush, Gwalior Mirage scramble, high-altitude climb, Paveway II LGB strike on Pt 5060, and dawn victory'],
  ['SIM_LONGEWALA_1971', 'LIVE_SIM', 'armor_mountain', 'night', 42.0, 'Longewala 1971: Desert Hold', 'ONE CONTINUOUS DESERT NIGHT LEVEL · 42.0S', 'continuous 8800px Thar desert Longewala 1971 battle from 23 Punjab outpost hold through midnight T-59 armor clash, Jalipa Hunter scramble, dune strike run, depot detonation, and dawn Tricolor'],

  // 117–122 Borderlands 2.5D Directorial Cutscenes
  ['CUTSCENE_FALLEN_BROTHER', 'DIRECTOR_CUTSCENES', 'aftermath_map', 'storm', 6, 'Cutscene: Fallen Brother', '3-CUT · MEMORIAL RIDGE', 'three-cut memorial cutscene: wide ash ridge silhouette, helmet and dog-tags close-up, slow pan into smoke'],
  ['CUTSCENE_HOME_FRONT_WAIT', 'DIRECTOR_CUTSCENES', 'industry_civilian', 'night', 6, 'Cutscene: Home Front Wait', '3-CUT · DISTANT FLASH', 'three-cut home front cutscene: warm lamp and untouched cup, window silhouette, pull-back on horizon flash'],
  ['CUTSCENE_LAST_TRANSMISSION', 'DIRECTOR_CUTSCENES', 'air_orbital', 'night', 6, 'Cutscene: Last Transmission', '3-CUT · SIGNAL LOST', 'three-cut cockpit cutscene: cracked visor close-up, pulsing green radio waveform, fading radar blip to static'],
  ['CUTSCENE_EVAC_LAST_SEAT', 'DIRECTOR_CUTSCENES', 'spec_ops_urban', 'dusk', 6, 'Cutscene: Evac Last Seat', '3-CUT · LAST RAMP', 'three-cut dustoff evacuation: low-angle chopper ramp in dust, close-up hand grab, banking climb with flares'],
  ['CUTSCENE_WAR_ROOM_SATIRE', 'DIRECTOR_CUTSCENES', 'war_room_palace', 'night', 6, 'Cutscene: War Room Satire', '3-CUT · HOTLINE PANIC', 'dry-comic war room cutscene: overhead map table, whip-pan commanders tossing folders, freeze-frame comic callout'],
  ['CUTSCENE_EMPTY_OUTPOST_DAWN', 'DIRECTOR_CUTSCENES', 'border_flag', 'dawn', 6, 'Cutscene: Empty Outpost Dawn', '2-CUT · QUIET BORDER', 'quiet two-cut ending: tight sandbagged post in warm dawn light pulling back across an empty border ridge'],

  // 123–128 Everyday Slice-of-Life Scenes
  ['LIFE_MORNING_COOKING', 'SLICE_OF_LIFE', 'industry_civilian', 'dawn', 6, 'Morning Cooking', 'KITCHEN STOVE · RISING STEAM', 'warm morning kitchen stove and pan with rising curling steam and articulated cook stirring breakfast'],
  ['LIFE_LAUNDRY_WASH', 'SLICE_OF_LIFE', 'industry_civilian', 'day', 6, 'Laundry Wash', 'COURTYARD LINE · BREEZE & RIPPLES', 'sunny courtyard or balcony with swaying clotheslines, water bucket ripples, and articulated figure hanging laundry'],
  ['LIFE_HOUSE_CLEANING', 'SLICE_OF_LIFE', 'industry_civilian', 'day', 6, 'House Cleaning', 'LIVING ROOM · SWEEP & MOP', 'sunlit living room interior with articulated figure sweeping and mopping amid floating dust motes'],
  ['LIFE_CHAI_MORNING_NEWS', 'SLICE_OF_LIFE', 'industry_civilian', 'dawn', 6, 'Chai & Morning News', 'BALCONY TEA · STEAM & PAPER', 'morning balcony tea table with steaming chai pour, articulated reader, and fluttering morning newspaper'],
  ['LIFE_DELHI_STREET_COMMUTE', 'SLICE_OF_LIFE', 'industry_civilian', 'dawn', 6, 'Delhi Street Commute', 'MORNING INTERSECTION · RICKSHAWS', 'busy Delhi morning street intersection with bobbing auto-rickshaws, scooters, articulated commuters, and dust'],
  ['LIFE_APARTMENT_BLACKOUT', 'SLICE_OF_LIFE', 'industry_civilian', 'night', 6, 'Apartment Blackout', 'POWER CUT · TORCH & FAN', 'apartment interior as power snaps off, ceiling fan spins down, and emergency torchlight illuminates the room'],

  // 129–133 Call of War Broadsheet Newspaper Presets
  ['NEWSPAPER_FLASH', 'MEDIA_CYBER', 'cyber_economy', 'day', 5, 'Newspaper: Flash Alert', 'BROADSHEET · FLASH DISPATCH', 'animated broadsheet newspaper headline and columns stamped FLASH from script narration'],
  ['NEWSPAPER_WAR', 'MEDIA_CYBER', 'cyber_economy', 'dusk', 5, 'Newspaper: War Alert', 'BROADSHEET · WAR ALERT', 'animated war-alert broadsheet front page with mobilization headline and columns'],
  ['NEWSPAPER_PEACE', 'AFTERMATH_CEASEFIRE', 'aftermath_map', 'dawn', 5, 'Newspaper: Peace Accord', 'BROADSHEET · PEACE ACCORD', 'animated peace accord broadsheet front page reporting diplomatic settlement'],
  ['NEWSPAPER_CEASEFIRE', 'AFTERMATH_CEASEFIRE', 'aftermath_map', 'dawn', 5, 'Newspaper: Ceasefire', 'BROADSHEET · CEASEFIRE', 'animated ceasefire broadsheet bulletin reporting front-line truce'],
  ['NEWSPAPER_TARIFFS', 'CYBER_ECONOMY', 'cyber_economy', 'day', 5, 'Newspaper: Tariffs', 'BROADSHEET · TARIFFS SHOCK', 'animated trade and tariffs broadsheet extra reporting customs duties and market impact'],

  // 134–138 60fps Data Charts & New Sustained Tactical Presets
  ['STAT_BAR_DUEL', 'MEDIA_CYBER', 'cyber_economy', 'night', 5, 'Stat Bar Duel', '60FPS ANALYTICS · FORCE DUEL', 'animated 60fps horizontal comparison bars and ticking counters comparing forces or metrics'],
  ['ESCALATION_METER', 'MODERN_ESCALATION', 'cyber_economy', 'night', 5, 'Escalation Meter', '60FPS GAUGE · DEFCON ALERT', 'animated 60fps DEFCON escalation arc gauge, sweeping needle, and stage readout'],
  ['ARMORED_COLUMN_ADVANCE', 'MARCHES', 'marching_columns', 'dawn', 6, 'Armored Column Advance', '2.5D CONVOY · ARMOR VANGUARD', 'heavy armored tank and IFV vanguard advancing along forward desert-mountain road with dust trails'],
  ['NAVAL_CARRIER_STRIKE_GROUP', 'NAVAL', 'naval_chokepoint', 'day', 6, 'Naval Carrier Strike Group', 'BLUE WATER · CARRIER GROUP', 'country-accurate aircraft carrier strike group with escort destroyers and overhead combat air patrol'],
  ['COVERT_OPS_WAR_ROOM', 'WAR_ROOMS', 'war_room_palace', 'night', 6, 'Covert Ops War Room', 'BLACK SITE · SITUATION TABLE', 'high-contrast covert war room briefing with holographic theater map, radar wall, and command officers'],
  ['TROOP_MARCH_MOBILIZATION', 'MARCHES', 'marching_columns', 'dusk', 6, 'Troop March Mobilization', 'DUST STORM DUSK · INFANTRY & IFV', 'dust-storm dusk infantry column with modern carbines escorted by an 8x8 IFV along a forward highway'],
  ['SUBMARINE_TORPEDO_AMBUSH', 'NAVAL', 'naval_chokepoint', 'deep', 6, 'Submarine Torpedo Ambush', 'ABYSSAL HUNT · WIRE-GUIDED SALVO', 'deep-ocean attack submarine launching two wire-guided torpedoes toward a distant surface warship'],
  ['CYBER_GRID_BREACH', 'MEDIA_CYBER', 'cyber_economy', 'night', 6, 'Cyber Grid Breach', 'FIBER NETWORK · CASCADING INTRUSION', 'tactical city power and telecom grid under cascading red packet breach and firewall shatter bursts'],
  ['HOWITZER_FIRING_BATTERY', 'ARMOR_MOUNTAIN', 'armor_mountain', 'dusk', 6, 'Howitzer Firing Battery', 'SPG SALVO · RECOIL & ARCING SHELLS', 'self-propelled howitzers firing staggered artillery bursts with chassis recoil, muzzle smoke rings, glowing shells, and distant ridge explosions'],
  ['MORTAR_BARRAGE_GRID', 'ARMOR_MOUNTAIN', 'armor_mountain', 'dusk', 6, 'Mortar Barrage Grid', 'TACTICAL GRID · TERRAIN SHELLING', 'zoomed-out tactical grid barrage showing mortar positions firing arcing shells into boxed target sectors with terrain blasts and smoke plumes'],

  // 144–162 Sustained Tactical Expansion
  ['TANK_DUEL_DESERT', 'ARMOR_MOUNTAIN', 'armor_mountain', 'dusk', 6, 'Tank Duel Desert', 'ARMOR CLASH · DESERT DUNES', 'faction tanks trading main-gun rounds across desert dunes with muzzle flashes, shell tracers, and armor sparks'],
  ['BRIDGE_CROSSING_ASSAULT', 'ARMOR_MOUNTAIN', 'armor_mountain', 'day', 6, 'Bridge Crossing Assault', 'RIVER SPAN · ARMOR PUSH', 'IFVs and armor storming across a steel river bridge under artillery water geysers'],
  ['TRENCH_MORTAR_BARRAGE', 'ARMOR_MOUNTAIN', 'armor_mountain', 'dusk', 6, 'Trench Mortar Barrage', 'FORTIFIED PIT · HIGH-ARC SALVO', 'zoomed-out trench line with mortar teams firing high-arcing rounds and dirt impact plumes'],
  ['URBAN_BREACH_CONVOY', 'INFANTRY_SPECOPS', 'spec_ops_urban', 'dusk', 6, 'Urban Breach Convoy', 'CITY CANYON · SMOKE & BREACH', 'urban street IFVs and infantry breach squad advancing behind smoke grenades and muzzle flashes'],
  ['ANTI_TANK_AMBUSH', 'INFANTRY_SPECOPS', 'armor_mountain', 'dusk', 6, 'Anti-Tank Ambush', 'RIDGE OVERWATCH · ATGM STRIKE', 'ridge infantry team firing a guided anti-tank missile down into an enemy tank column'],
  ['AMPHIBIOUS_BEACH_ASSAULT', 'NAVAL', 'naval_chokepoint', 'dawn', 6, 'Amphibious Beach Assault', 'BEACHHEAD · LANDING CRAFT', 'landing craft hitting a defended beach through surf, hedgehogs, and bunker fire'],
  ['DESTROYER_CIWS_INTERCEPT', 'NAVAL', 'naval_chokepoint', 'dusk', 6, 'Destroyer CIWS Intercept', 'CLOSE-IN DEFENSE · SEA SKIM', 'destroyer rotary CIWS turret intercepting incoming anti-ship missiles over dark waves'],
  ['HARBOR_BLOCKADE_MINES', 'NAVAL', 'naval_chokepoint', 'storm', 6, 'Harbor Blockade Mines', 'STRAIT CORDON · CONTACT MINES', 'tethered naval contact mines drifting beneath patrolling blockade warships outside port'],
  ['HELICOPTER_GUNSHIP_STRIKE', 'AIR_ORBITAL', 'air_orbital', 'dusk', 6, 'Helicopter Gunship Strike', 'LOW LEVEL · ROCKET SALVO', 'attack gunships sweeping over mountain ridges firing rocket salvos onto an armored convoy'],
  ['BOMBER_CARPET_RUN', 'AIR_ORBITAL', 'air_orbital', 'storm', 6, 'Bomber Carpet Run', 'HEAVY WEDGE · CARPET STRIKE', 'three-ship heavy bomber formation releasing walking bomb strings across an enemy depot'],
  ['DRONE_SWARM_STRIKE', 'AIR_ORBITAL', 'air_orbital', 'dusk', 6, 'Drone Swarm Strike', 'LOITERING SWARM · TERMINAL DIVE', 'coordinated swarm of delta kamikaze drones diving steeply onto enemy armor below'],
  ['CRUISE_MISSILE_LOW_ALT', 'AIR_ORBITAL', 'air_orbital', 'dawn', 6, 'Cruise Missile Low Alt', 'TERRAIN HUGGING · MACH CRUISE', 'low-altitude cruise missile skimming rugged canyon ridges at supersonic speed'],
  ['SATELLITE_RECON_ORBIT', 'AIR_ORBITAL', 'air_orbital', 'night', 6, 'Satellite Recon Orbit', 'LOW EARTH ORBIT · SAR LOCK', 'reconnaissance satellite sweeping a cyan scan beam across Earth limb to lock a ground target'],
  ['RADAR_JAMMING_BLACKOUT', 'MEDIA_CYBER', 'cyber_economy', 'night', 6, 'Radar Jamming Blackout', 'EW SPECTRUM · SIGNAL SHATTER', 'command air-defense radar overwhelmed by jagged red electronic warfare jamming waves and blackout static'],
  ['SPECIAL_FORCES_HALO_DROP', 'INFANTRY_SPECOPS', 'spec_ops_urban', 'night', 6, 'Special Forces HALO Drop', 'HIGH ALTITUDE · STEALTH CHUTES', 'special operations team freefalling through night clouds before popping stealth parafoils'],
  ['RAILWAY_SUPPLY_STRIKE', 'INDUSTRY_SCRAMBLE', 'armor_mountain', 'dusk', 6, 'Railway Supply Strike', 'LOGISTICS RAIL · PRECISION HIT', 'strike jet hitting an armored military supply freight train on an elevated mountain rail line'],
  ['AIRPORT_EVACUATION_CHAOS', 'MEDICAL_CIVILIAN', 'industry_civilian', 'dusk', 6, 'Airport Evacuation Chaos', 'RUNWAY RAMP · EMERGENCY AIRLIFT', 'civilians rushing toward a lowered military transport ramp as terminal beacons flash'],
  ['STOCK_MARKET_CRASH_BOARD', 'CYBER_ECONOMY', 'cyber_economy', 'night', 6, 'Stock Market Crash Board', 'EXCHANGE FLOOR · LIMIT DOWN', 'financial exchange ticker board plunging down in crimson candlesticks and circuit-breaker alerts'],
  ['PEACE_SUMMIT_SIGNING', 'AFTERMATH_CEASEFIRE', 'aftermath_map', 'dawn', 6, 'Peace Summit Signing', 'SUMMIT ROTUNDA · TREATY SEAL', 'opposing leaders signing a treaty beneath national flags as a crimson wax seal stamps the accord'],

  // 163–168 Cinema City-Capture & Emotional Sustained Scenes
  ['CITY_NIGHT_CURFEW_SEARCHLIGHTS', 'BORDER_MOBILIZATION', 'spec_ops_urban', 'night', 6, 'City Night Curfew Searchlights', 'OCCUPIED AVENUE · PATROL SWEEP', 'rain-slicked occupied city avenue at night under sweeping patrol searchlights and checkpoint barrier'],
  ['FATHER_DAUGHTER_BUNKER_RADIO', 'MEDICAL_CIVILIAN', 'industry_civilian', 'night', 6, 'Father Daughter Bunker Radio', 'BASEMENT SHELTER · SHORTWAVE DIAL', 'parent and child silhouettes huddled beneath a warm tungsten bulb beside a glowing shortwave radio'],
  ['MEDIC_RAIN_STRETCHER_CARRY', 'MEDICAL_CIVILIAN', 'armor_mountain', 'dusk', 6, 'Medic Rain Stretcher Carry', 'CRIMSON FLARE · DUSK EVACUATION', 'two medics carrying a wounded soldier on a stretcher through rain under a falling red signal flare'],
  ['MEMORIAL_BOOTS_HELMET_FIELD', 'AFTERMATH_CEASEFIRE', 'aftermath_map', 'dawn', 6, 'Memorial Boots Helmet Field', 'DAWN MIST · SOLDIERS CROSS', 'golden dawn sunrise rays over rifle-and-helmet memorial markers in an empty scarred field'],
  ['SURRENDER_WHITE_FLAG_RUINS', 'AFTERMATH_CEASEFIRE', 'aftermath_map', 'storm', 6, 'Surrender White Flag Ruins', 'CITY FALL · WHITE TRUCE FLAG', 'exhausted defenders emerging through cold smoke carrying a white truce flag past halted tanks'],
  ['CITY_CAPTURE_FLAG_RAISE', 'BORDER_MOBILIZATION', 'spec_ops_urban', 'dusk', 6, 'City Capture Flag Raise', 'RUINS SECURED · VICTORY COLORS', 'ruined smoking city blocks with three soldiers hoisting Faction A flag on a rubble mound while armor holds the street'],
  ['TANK_FENDER_CAM', 'ARMOR_MOUNTAIN', 'armor_mountain', 'dusk', 6, 'Tank Fender Cam', 'FENDER MOUNT · MAIN GUN RECOIL', 'Battlefield 1 style camera bolted to tank side fender looking past main barrel and spinning tracks toward enemy armor hit'],
  ['MISSILE_TRACER_CAM', 'AIR_ORBITAL', 'air_orbital', 'night', 6, 'Missile Tracer Cam', 'SEEKER POV · SAM BREACH', 'supersonic missile chase cam weaving past SAM interceptor bursts straight into target impact'],
  ['JET_DOGFIGHT_3D', 'AIR_ORBITAL', 'air_orbital', 'dusk', 6, 'Jet Dogfight 3D', 'WINGTIP CHASE · FLARE BREAK', 'delta-canard fighters banking through clouds, popping glowing flares and firing air-to-air missiles'],
  ['FPS_BREACH_3D', 'INFANTRY_SPECOPS', 'spec_ops_urban', 'night', 5, 'FPS Breach 3D', 'HELMET CAM · ROOM BREACH', 'first-person shoulder/visor camera attached to 4-man tactical squad breaching urban sector'],
  ['THREE_WAY_STANDOFF_SPLIT', 'BORDER_MOBILIZATION', 'spec_ops_urban', 'night', 5, 'Three-Way Standoff Split', 'TOKYO · PYONGYANG · SEOUL', 'horizontal three-way split screen showing Tokyo (top), Pyongyang (middle), and Seoul (bottom) locked in simultaneous night alert'],
  ['AERIAL_SQUARE_SCALE', 'BORDER_MOBILIZATION', 'spec_ops_urban', 'dusk', 4, 'Aerial Square Scale', 'MONUMENTAL SCALE · TEL CONVOY', 'high diagonal aerial view over brutalist military parade square, vertical crimson banners, rolling TEL missile trucks, and packed formations'],
  ['MOTORCADE_STREET_TRACK', 'BORDER_MOBILIZATION', 'spec_ops_urban', 'dusk', 3, 'Motorcade Street Track', 'LOW TRACK · ESCORT COLUMN', 'low bumper-height tracking shot beside matte black armored sedan and flanking guards with foreground crowd motion blur'],
  ['GENERALS_BALCONY_SYMMETRY', 'WAR_ROOM_POLITICS', 'war_room_speech', 'dusk', 3, 'Generals Balcony Symmetry', 'COMMAND TIER · SILHOUETTES', 'dead-center three-tier symmetrical uniformed silhouettes behind carved stone balustrade under sweeping searchlights'],
  ['PODIUM_SILHOUETTE_CLOSEUP', 'WAR_ROOM_POLITICS', 'war_room_speech', 'night', 3, 'Podium Silhouette Closeup', 'SILENCE DROP · RIM LIGHT', 'tight low-angle backlit commander silhouette bust framed between three vintage microphones with fog and crimson backlight pulse'],
  ['WW2_TANK_COLUMN_PUSH', 'TANK_DUEL', 'ww2_europe', 'overcast', 4, 'WWII Tank Column Push', 'WWII ARMOR · TIGER & SHERMAN', 'heavy Tiger and Sherman tanks pushing through muddy European terrain with halftrack and rifleman flank'],
  ['WW2_DOGFIGHT_BOMBER_ESCORT', 'AERIAL_COMBAT', 'ww2_europe', 'overcast', 4, 'WWII Dogfight Bomber Escort', 'WWII AIR · SPITFIRE VS FLAK', 'Spitfire diving alongside twin-engine bombers through black flak bursts and tracer streaks'],
  ['WW2_PACIFIC_FLEET_LINE', 'NAVAL_SHOWDOWN', 'ww2_pacific', 'dawn', 4, 'WWII Pacific Fleet Line', 'WWII NAVAL · CARRIER & BATTLESHIP', 'wooden-deck aircraft carrier and dreadnought battleship steaming in line through dawn Pacific swell'],
  ['WW2_NORMANDY_MG_NEST', 'TRENCH_ASSAULT', 'ww2_europe', 'overcast', 4, 'WWII Normandy MG Nest', 'WWII INFANTRY · PARATROOPER & MG', 'crouching paratrooper SMG and tripod heavy machine gun firing tracer bursts behind sandbags'],
  ['CYBER_MECH_CHECKPOINT', 'SPEC_OPS_BREACH', 'cyber_city', 'night', 4, 'Cyber Mech Checkpoint', 'CYBERPUNK · MECH & NEON GATE', 'bipedal mech walker advancing past brutalist neon megatower, glowing drone gate arch, and plasma turret'],
  ['CYBER_RAILGUN_CONVOY', 'BORDER_MOBILIZATION', 'cyber_city', 'night', 4, 'Cyber Railgun Convoy', 'CYBERPUNK · RAILGUN APC & GUNSHIP', 'six-wheel railgun cyber-APC escorted by visor soldier beneath hovering neon gunship in rain'],
  ['CYBER_DRONE_SWARM_RAID', 'DRONE_STRIKE', 'cyber_city', 'night', 4, 'Cyber Drone Swarm Raid', 'CYBERPUNK · STEALTH DRONES & AA', 'autonomous stealth cyber-drones diving through cyan and magenta plasma turret anti-air fire'],
  ['ORB_KINETIC_STRIKE', 'ORBITAL_STRIKE', 'orbital', 'night', 4, 'Orbital Kinetic Strike', 'ORBITAL · RODS FROM GOD', 'tungsten kinetic rod platform firing glowing re-entry spear toward radome bunker target on Earth limb'],
  ['ORB_SPY_SAT_INTERCEPT', 'ORBITAL_STRIKE', 'orbital', 'night', 4, 'Orbital Spy Sat Intercept', 'ORBITAL · ASAT INTERCEPT', 'military reconnaissance spy satellite locked by hypersonic anti-satellite interceptor in high orbit'],
  ['SUBSEA_CABLE_CUT', 'NAVAL_SHOWDOWN', 'subsea', 'night', 4, 'Subsea Cable Cut', 'SUBSEA · ROV & FIBER LINE', 'deep-sea UUV drone and heavy cable-cutter ROV severing glowing transoceanic fiber-optic trunk'],
  ['EUV_CLEANROOM_VAULT', 'CYBER_WARFARE', 'cleanroom', 'night', 4, 'EUV Cleanroom Vault', 'TECH · EUV LITHOGRAPHY', 'monolithic EUV lithography cabinet and robotic wafer gantry under pulsing ultraviolet laser beam'],
  ['CW_B52_STRAT_ALERT', 'AERIAL_COMBAT', 'coldwar', 'dusk', 4, 'Cold War B-52 Alert', 'COLD WAR · B-52 VS MIG-21', 'eight-engine B-52 strategic bomber intercepted by swept-wing MiG-21 at high altitude'],
  ['CW_T55_IRON_CURTAIN', 'TANK_DUEL', 'coldwar', 'overcast', 4, 'Cold War T-55 Curtain', 'COLD WAR · T-55 & RADAR', 'T-55 tank column advancing past mobile radar array truck and gas-mask infantry flank'],
  ['CW_ICBM_SILO_LAUNCH', 'MISSILE_LAUNCH', 'coldwar', 'night', 4, 'Cold War ICBM Silo', 'COLD WAR · OPEN SILO HATCH', 'open underground concrete ICBM silo hatch steaming with LOX vapor under crimson alert strobe'],
  ['CW_BUNKER_COMMAND_ROOM', 'WAR_ROOM', 'coldwar', 'night', 4, 'Cold War Bunker Command', 'COLD WAR · BLAST DOOR & CONSOLE', 'circular nuclear blast door behind retro dual-screen green-phosphor radar command console'],
  ['SPECOPS_NVG_BREACH_LINE', 'SPEC_OPS_BREACH', 'spec_ops_urban', 'night', 4, 'SpecOps NVG Breach Line', 'SPECOPS RIG · 12-PART NVG PUPPET', 'articulated 12-part night-vision SpecOps operator advancing with IR laser under green NVG cone'],
  ['OTS_SQUARE_REVEAL', 'BORDER_MOBILIZATION', 'spec_ops_urban', 'dusk', 4, 'OTS Square Reveal', 'OVER-THE-SHOULDER PAYOFF', 'over-the-shoulder reveal behind silhouetted commander on stone balustrade overlooking entire packed square and TEL convoy'],
  ['VIDEO_CLIP', 'MEDIA_CYBER', 'cyber_economy', 'day', 5, 'Local Video Clip', 'EXTERNAL MP4 · TIMELINE SLICE', 'attached local MP4 or WebM video clip sliced cleanly across clipStartSec..clipEndSec with visual filter'],
];

export const SCENE_CATALOG: SceneDef[] = ROWS.map(
  ([id, group, archetype, light, durationSec, label, subtitle, aiHint], i) => ({
    id,
    index: i + 1,
    group,
    label,
    archetype,
    light,
    durationSec,
    subtitle,
    aiHint,
  }),
);

export const SCENE_GROUP_LABELS: Record<SceneGroup, string> = {
  AIR_ORBITAL: 'Air & Orbital (01–08)',
  NAVAL: 'Naval (09–16)',
  ARMOR_MOUNTAIN: 'Armor & Mountain (17–24)',
  INFANTRY_SPECOPS: 'Infantry & Spec-Ops (25–32)',
  CYBER_ECONOMY: 'Cyber & Economy (33–40)',
  MARCHES: 'Marches with Flags (41–52)',
  BORDER_MOBILIZATION: 'Border & Mobilization (53–64)',
  WAR_ROOMS: 'War Rooms & Palaces (65–68)',
  INDUSTRY_SCRAMBLE: 'Industry & Scramble (69–71)',
  MEDIA_CYBER: 'Media & Cyber Panic (72–74)',
  MEDICAL_CIVILIAN: 'Medical & Civilian Cost (75–77)',
  AFTERMATH_CEASEFIRE: 'Aftermath & Ceasefire (78–80)',
  STRATEGIC_CIVIC: 'Strategic & Civic (81–83)',
  MODERN_ESCALATION: 'Modern & Escalation (84–100)',
  DIRECTOR_CUTSCENES: 'Directorial Cutscenes (2.5D)',
  SLICE_OF_LIFE: 'Slice of Life (Daily Routine)',
  LIVE_SIM: 'Live Battlefield (Sim)',
  WAR_ROOM_POLITICS: 'War Room & Politics (MW4)',
  TANK_DUEL: 'Tank Duels & Armor Packs',
  AERIAL_COMBAT: 'Aerial Combat & Intercepts',
  NAVAL_SHOWDOWN: 'Naval Showdown',
  TRENCH_ASSAULT: 'Trench Assault',
  SPEC_OPS_BREACH: 'Spec-Ops Breach',
  DRONE_STRIKE: 'Drone Strike & Swarm',
  ORBITAL_STRIKE: 'Orbital Strike & Space',
  CYBER_WARFARE: 'Cyber & Cleanroom',
  MISSILE_LAUNCH: 'Missile Launch & Silos',
  WAR_ROOM: 'Bunker Command',
};

export const SCENE_GROUP_ORDER: SceneGroup[] = [
  'AIR_ORBITAL',
  'NAVAL',
  'ARMOR_MOUNTAIN',
  'INFANTRY_SPECOPS',
  'CYBER_ECONOMY',
  'MARCHES',
  'BORDER_MOBILIZATION',
  'WAR_ROOMS',
  'INDUSTRY_SCRAMBLE',
  'MEDIA_CYBER',
  'MEDICAL_CIVILIAN',
  'AFTERMATH_CEASEFIRE',
  'STRATEGIC_CIVIC',
  'MODERN_ESCALATION',
  'DIRECTOR_CUTSCENES',
  'SLICE_OF_LIFE',
  'LIVE_SIM',
  'WAR_ROOM_POLITICS',
  'TANK_DUEL',
  'AERIAL_COMBAT',
  'NAVAL_SHOWDOWN',
  'TRENCH_ASSAULT',
  'SPEC_OPS_BREACH',
  'DRONE_STRIKE',
  'ORBITAL_STRIKE',
  'CYBER_WARFARE',
  'MISSILE_LAUNCH',
  'WAR_ROOM',
];

const BY_ID = new Map<SceneId, SceneDef>(SCENE_CATALOG.map((d) => [d.id, d]));
const CUSTOM_SCENES: SceneDef[] = [];

if (typeof localStorage !== 'undefined') {
  try {
    const saved = localStorage.getItem('sustain_custom_scenes_v1');
    if (saved) {
      const parsed: SceneDef[] = JSON.parse(saved);
      for (const s of parsed) {
        if (!BY_ID.has(s.id)) {
          BY_ID.set(s.id, s);
          CUSTOM_SCENES.push(s);
        }
      }
    }
  } catch {
    // ignore
  }
}

export function getAllCatalogScenes(): SceneDef[] {
  return [...SCENE_CATALOG, ...CUSTOM_SCENES];
}

export interface ParsedForgeSceneId {
  rawId: string;
  mapId: ForgeMapId;
  scenarioId: ScenarioId;
  unitA: ForgeUnitPreset;
  unitB: ForgeUnitPreset;
}

const FORGE_MAP_SET = new Set<string>(FORGE_MAPS.map((m) => m.id));
const FORGE_UNIT_SET = new Set<string>(FORGE_UNITS.map((u) => u.id));

function resolveForgeMap(raw?: string): ForgeMapId {
  const norm = (raw ?? '').trim().toUpperCase().replace(/[\s-]+/g, '_');
  if (FORGE_MAP_SET.has(norm)) return norm as ForgeMapId;
  if (norm.includes('CITY')) return 'CITY_SKYLINE';
  if (norm.includes('DESERT')) return 'DESERT_CORRIDOR';
  if (norm.includes('COAST') || norm.includes('BEACH')) return 'COASTAL_BEACHHEAD';
  if (norm.includes('NAVAL') || norm.includes('STRAIT') || norm.includes('HORMUZ')) return 'NAVAL_STRAIT';
  if (norm.includes('ARCTIC') || norm.includes('POLAR') || norm.includes('ICE')) return 'ARCTIC_OUTPOST';
  return 'MOUNTAIN_RIDGE';
}

function resolveForgeUnit(raw?: string): ForgeUnitPreset {
  const norm = (raw ?? '').trim().toUpperCase().replace(/[\s-]+/g, '_');
  if (FORGE_UNIT_SET.has(norm)) return norm as ForgeUnitPreset;
  if (norm.includes('MLRS') || norm.includes('ROCKET')) return 'MLRS_BATTERY';
  if (norm.includes('SAM') || norm.includes('AIR_DEFENSE')) return 'SAM_BATTERY';
  if (norm.includes('INFANTRY') || norm.includes('TROOP') || norm.includes('SOLDIER')) return 'INFANTRY_MARCH';
  if (norm.includes('AMPHIB')) return 'AMPHIBIOUS_LANDING';
  if (norm.includes('JET') || norm.includes('FIGHTER') || norm.includes('STRIKE')) return 'JET_STRIKE_FLIGHT';
  if (norm.includes('HELO') || norm.includes('CHOPPER') || norm.includes('ROPE')) return 'HELO_FAST_ROPE';
  if (norm.includes('SUB') || norm.includes('TORPEDO')) return 'SUB_TORPEDO_SALVO';
  return 'TANK_COLUMN';
}

export function isForgeSceneId(id: string): boolean {
  return id.trim().toUpperCase().startsWith('FORGE:');
}

export function formatForgeSceneId(
  mapId: ForgeMapId,
  unitA: ForgeUnitPreset,
  unitB: ForgeUnitPreset,
): SceneId {
  return `FORGE:${mapId}:${unitA}_VS_${unitB}` as SceneId;
}

export function parseForgeSceneId(id: string): ParsedForgeSceneId | null {
  const trimmed = id.trim().toUpperCase();
  if (!trimmed.startsWith('FORGE:')) return null;
  const parts = trimmed.split(':');
  const mapPart = parts[1] ?? 'MOUNTAIN_RIDGE';
  const matchupPart = parts.slice(2).join(':') || 'TANK_COLUMN_VS_TANK_COLUMN';
  const vsSplit = matchupPart.split('_VS_');
  const mapId = resolveForgeMap(mapPart);
  const unitA = resolveForgeUnit(vsSplit[0]);
  const unitB = resolveForgeUnit(vsSplit[1] ?? vsSplit[0]);
  const scenarioId = FORGE_MAPS.find((m) => m.id === mapId)?.scenarioId ?? 'ladakh';
  return {
    rawId: formatForgeSceneId(mapId, unitA, unitB),
    mapId,
    scenarioId,
    unitA,
    unitB,
  };
}

const STOPWORDS = new Set([
  'the', 'and', 'for', 'with', 'from', 'into', 'over', 'onto', 'under', 'near',
  'across', 'that', 'this', 'they', 'their', 'while', 'above', 'below', 'scene',
  'custom', 'beat', 'strike', 'force', 'forces', 'unit', 'units', 'are', 'was',
]);

function tokenizeSceneText(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 3 && !STOPWORDS.has(w));
}

export function scoreSceneMatch(scene: SceneDef, queryId?: string, narration?: string): number {
  const normId = (queryId ?? '').trim().toUpperCase().replace(/[\s-]+/g, '_');
  if (normId && scene.id === normId) {
    if (!narration?.trim()) return 1.0;
    const narTokens = tokenizeSceneText(narration);
    if (narTokens.length === 0) return 1.0;
    const sceneTokens = new Set(
      tokenizeSceneText(`${scene.id} ${scene.label} ${scene.subtitle} ${scene.aiHint}`),
    );
    const hits = narTokens.filter((t) => sceneTokens.has(t)).length;
    // Exact ID stays >= 0.65 unless narration clearly contradicts with 0 hits and >3 tokens
    return hits > 0 ? Math.min(1, 0.72 + (hits / narTokens.length) * 0.28) : narTokens.length <= 3 ? 0.7 : 0.45;
  }

  const queryTokens = tokenizeSceneText(`${queryId ?? ''} ${narration ?? ''}`);
  if (queryTokens.length === 0) return 0;

  const sceneTokens = new Set(
    tokenizeSceneText(`${scene.id} ${scene.label} ${scene.subtitle} ${scene.aiHint}`),
  );
  let overlap = 0;
  for (const tok of queryTokens) {
    if (sceneTokens.has(tok)) {
      overlap += 1;
    } else {
      for (const st of sceneTokens) {
        if (st.includes(tok) || tok.includes(st)) {
          overlap += 0.65;
          break;
        }
      }
    }
  }
  const unionSize = Math.max(1, new Set([...queryTokens, ...sceneTokens]).size);
  const coverage = overlap / queryTokens.length;
  const jaccard = overlap / unionSize;
  return Math.min(0.95, coverage * 0.74 + jaccard * 0.55);
}

function inferEnvironmentFromKeywords(text: string, spec?: SceneSpec): SceneEnvironmentKind {
  if (spec?.environment) return spec.environment;
  const u = text.toUpperCase();
  if (u.includes('ORBIT') || u.includes('SATELLITE') || u.includes('SPACE') || u.includes('EXO')) return 'space';
  if (
    u.includes('SEA') ||
    u.includes('NAVAL') ||
    u.includes('CARRIER') ||
    u.includes('SUB') ||
    u.includes('SHIP') ||
    u.includes('TORPEDO') ||
    u.includes('HORMUZ') ||
    u.includes('STRAIT') ||
    u.includes('DESTROYER') ||
    u.includes('FRIGATE') ||
    u.includes('CORVETTE') ||
    u.includes('FLEET') ||
    u.includes('BOAT') ||
    u.includes('VESSEL') ||
    u.includes('MARITIME') ||
    u.includes('TANKER') ||
    u.includes('HARBOR') ||
    u.includes('VIKRANT') ||
    u.includes('TYPE 055')
  ) {
    return 'ocean';
  }
  if (u.includes('JET') || u.includes('AIR') || u.includes('DOGFIGHT') || u.includes('BOMBER') || u.includes('AWACS') || u.includes('FLIGHT')) return 'air';
  if (u.includes('WAR ROOM') || u.includes('BUNKER') || u.includes('CABINET') || u.includes('COMMAND') || u.includes('SILO')) return 'war_room';
  if (u.includes('KITCHEN') || u.includes('COOK') || u.includes('CHAI') || u.includes('HOME') || u.includes('APARTMENT') || u.includes('LAUNDRY') || u.includes('HOUSE')) return 'domestic';
  if (u.includes('DESERT') || u.includes('SAND') || u.includes('CONVOY')) return 'desert';
  if (u.includes('CITY') || u.includes('URBAN') || u.includes('STREET') || u.includes('DELHI') || u.includes('METRO')) return 'urban';
  return 'mountain';
}

function inferLightFromKeywords(text: string, env: SceneEnvironmentKind, spec?: SceneSpec): LightPreset {
  if (spec?.light) return spec.light;
  const u = text.toUpperCase();
  if (u.includes('NIGHT') || u.includes('BLACKOUT') || u.includes('HALO') || env === 'space' || env === 'war_room') return 'night';
  if (u.includes('THERMAL') || u.includes('FLIR') || u.includes('LASER')) return 'thermal';
  if (u.includes('STORM') || u.includes('BLIZZARD') || u.includes('AMBUSH')) return 'storm';
  if (u.includes('SUB') || u.includes('UNDERSEA') || u.includes('SONAR') || env === 'ocean') return 'deep';
  if (u.includes('DAWN') || u.includes('MORNING') || u.includes('CHAI')) return 'dawn';
  if (u.includes('DUSK') || u.includes('SUNSET') || u.includes('EVAC')) return 'dusk';
  return 'day';
}

function inferActorsFromKeywords(text: string, env: SceneEnvironmentKind, flags?: string[]): SceneSpecActor[] {
  const u = text.toUpperCase();
  const actors: SceneSpecActor[] = [];
  const fA = flags?.[0] ?? 'blue';
  const fB = flags?.[1] ?? 'red';

  if (u.includes('JET') || u.includes('RAFALE') || u.includes('TEJAS') || u.includes('F-35') || u.includes('F35') || u.includes('J-20') || u.includes('SU-35') || u.includes('SU-30') || u.includes('JF-17') || u.includes('FIGHTER') || u.includes('DOGFIGHT')) {
    actors.push({ kind: 'jet', faction: fA, xNorm: 0.3, yNorm: 0.36, scale: 1.08, action: 'aim' });
    actors.push({ kind: 'jet', faction: fB, xNorm: 0.74, yNorm: 0.43, scale: 0.94, flip: true, action: 'aim' });
  }
  if (u.includes('SAM') || u.includes('AKASH') || u.includes('PATRIOT') || u.includes('S-400') || u.includes('HQ-9') || u.includes('RADAR') || u.includes('AIR DEFENSE')) {
    actors.push({ kind: 'sam', faction: fB, xNorm: 0.64, yNorm: 0.62, scale: 1.05, flip: true, action: 'launch' });
    actors.push({ kind: 'radar', faction: fB, xNorm: 0.24, yNorm: 0.61, scale: 0.95, action: 'sweep' });
  }
  if (u.includes('TANK') || u.includes('ARMOR') || u.includes('ABRAMS') || u.includes('ARJUN') || u.includes('T-90') || u.includes('AL-KHALID')) {
    actors.push({ kind: 'tank', faction: fA, xNorm: 0.28, yNorm: 0.63, scale: 1.02, action: 'fire' });
    actors.push({ kind: 'tank', faction: fB, xNorm: 0.72, yNorm: 0.63, scale: 0.98, flip: true, action: 'fire' });
  }
  if (u.includes('MISSILE') || u.includes('BRAHMOS') || u.includes('BABUR') || u.includes('HYPERSONIC') || u.includes('DF-21') || u.includes('KALIBR')) {
    actors.push({ kind: 'missile', faction: fA, xNorm: 0.45, yNorm: 0.32, scale: 1.15, action: 'launch' });
  }
  if (u.includes('SHIP') || u.includes('CARRIER') || u.includes('VIKRANT') || u.includes('FORD') || u.includes('TYPE 055') || u.includes('FLEET') || u.includes('DESTROYER')) {
    actors.push({ kind: 'ship', faction: fA, xNorm: 0.36, yNorm: 0.56, scale: 0.95, action: 'idle' });
    actors.push({ kind: 'ship', faction: fB, xNorm: 0.72, yNorm: 0.54, scale: 0.72, flip: true, action: 'idle' });
  }
  if (u.includes('SUB') || u.includes('BOREI') || u.includes('TORPEDO')) {
    actors.push({ kind: 'sub', faction: fA, xNorm: 0.46, yNorm: 0.62, scale: 1.05, action: 'launch' });
  }
  if (u.includes('CHOPPER') || u.includes('HELO') || u.includes('HELICOPTER') || u.includes('EVAC')) {
    actors.push({ kind: 'chopper', faction: fA, xNorm: 0.48, yNorm: 0.44, scale: 1.05, action: 'idle' });
  }
  if (u.includes('SOLDIER') || u.includes('TROOP') || u.includes('PATROL') || u.includes('INFANTRY') || u.includes('MARCH')) {
    actors.push({ kind: 'soldier', faction: fA, xNorm: 0.32, yNorm: 0.64, scale: 1.1, action: 'march', carry: 'flag' });
    actors.push({ kind: 'soldier', faction: fA, xNorm: 0.43, yNorm: 0.65, scale: 1.05, action: 'march', carry: 'rifle' });
  }
  if (u.includes('CIVILIAN') || u.includes('COOK') || u.includes('CHAI') || u.includes('FAMILY') || u.includes('MINISTER') || u.includes('GENERAL') || u.includes('COMMANDER') || env === 'domestic' || env === 'war_room') {
    actors.push({ kind: 'person', faction: fA, xNorm: 0.38, yNorm: 0.64, scale: 1.35, action: env === 'domestic' ? 'stir' : 'idle' });
    actors.push({ kind: 'person', faction: fB, xNorm: 0.64, yNorm: 0.64, scale: 1.32, flip: true, action: 'idle' });
  }

  if (actors.length === 0) {
    if (env === 'ocean') {
      actors.push({ kind: 'ship', faction: fA, xNorm: 0.48, yNorm: 0.56, scale: 1.0, action: 'idle' });
    } else if (env === 'air') {
      actors.push({ kind: 'jet', faction: fA, xNorm: 0.46, yNorm: 0.42, scale: 1.12, action: 'aim' });
    } else {
      actors.push({ kind: 'tank', faction: fA, xNorm: 0.34, yNorm: 0.63, scale: 1.0, action: 'fire' });
      actors.push({ kind: 'soldier', faction: fA, xNorm: 0.56, yNorm: 0.65, scale: 1.08, action: 'march', carry: 'flag' });
    }
  }
  return actors;
}

function inferFxFromKeywords(text: string, env: SceneEnvironmentKind, spec?: SceneSpec): SceneFxKind[] {
  if (spec?.fx?.length) return spec.fx;
  const u = text.toUpperCase();
  const fx: SceneFxKind[] = [];
  if (u.includes('EXPLOSION') || u.includes('IMPACT') || u.includes('STRIKE') || u.includes('BLAST') || u.includes('FIRE')) {
    fx.push('explosion', 'smoke');
  }
  if (u.includes('RADAR') || u.includes('AWACS') || u.includes('SAM') || u.includes('SWEEP')) {
    fx.push('radar_sweep');
  }
  if (u.includes('STEAM') || u.includes('COOK') || u.includes('CHAI') || env === 'domestic') {
    fx.push('steam');
  }
  if (u.includes('FLARE') || u.includes('DOGFIGHT')) {
    fx.push('flares');
  }
  if (u.includes('TRACER') || u.includes('CLASH') || u.includes('SKIRMISH')) {
    fx.push('tracers');
  }
  if (u.includes('SEARCHLIGHT') || u.includes('BLACKOUT') || u.includes('CURFEW')) {
    fx.push('searchlight');
  }
  if (fx.length === 0 && env !== 'domestic' && env !== 'war_room') {
    fx.push('smoke');
  }
  return Array.from(new Set(fx));
}

function environmentToArchetype(env: SceneEnvironmentKind): ArchetypeKind {
  switch (env) {
    case 'air':
    case 'space':
      return 'air_orbital';
    case 'ocean':
      return 'naval_chokepoint';
    case 'urban':
      return 'spec_ops_urban';
    case 'bunker':
    case 'war_room':
      return 'war_room_palace';
    case 'domestic':
      return 'industry_civilian';
    default:
      return 'armor_mountain';
  }
}

export const SCENE_GENERATOR_CINEMA_GUIDE =
  'CINEMATOGRAPHY & COMPOSITION RULES (1080x1920 Borderlands ink-and-bevel): ' +
  '(1) Draw framing, camera angles, lighting, and tension pacing from iconic cinema & anime: ' +
  'Sicario dusk-horizon glow & stark silhouette rim behind armored columns; ' +
  'Crimson Tide deep red/cyan sonar wash in submarine and war-room scenes; ' +
  'Top Gun / 86 speed-line streaks, whip-pan impulses on launches/explosions, and 2-3 frame impact-frame flashes on hits/artillery; ' +
  'Patlabor 2 / Evangelion stark tactical geometry & blackout cascades for cyber, radar, and command-bunker scenes. ' +
  '(2) Keep all military hardware 100% authentic to each selected faction via countryHardware.ts. ' +
  '(3) Keep y=0.15 (upper Shorts title) and y=0.67 (lower VO captions) completely unobstructed; keep focal actors in yNorm 0.28..0.63.';

function inferCinematographyFromKeywords(
  text: string,
  env: SceneEnvironmentKind,
  fx: SceneFxKind[],
  spec?: SceneSpec,
): string {
  if (spec?.cinematography?.trim()) return spec.cinematography.trim();
  const u = text.toUpperCase();
  if (env === 'domestic' || u.includes('COOK') || u.includes('CHAI') || u.includes('HOME')) {
    return 'shinkai_slice';
  }
  if (
    env === 'war_room' ||
    env === 'bunker' ||
    u.includes('SUB') ||
    u.includes('SONAR') ||
    u.includes('TORPEDO') ||
    u.includes('DEFCON')
  ) {
    return 'crimson_tide';
  }
  if (
    u.includes('CYBER') ||
    u.includes('GRID') ||
    u.includes('BLACKOUT') ||
    u.includes('RADAR') ||
    u.includes('AWACS') ||
    u.includes('EW') ||
    fx.includes('radar_sweep')
  ) {
    return 'patlabor_eva';
  }
  if (
    env === 'air' ||
    env === 'space' ||
    u.includes('DOGFIGHT') ||
    u.includes('INTERCEPT') ||
    u.includes('JET') ||
    u.includes('HYPERSONIC')
  ) {
    return 'top_gun_86';
  }
  return 'sicario_dusk';
}

function clampActorSafeZone(actor: SceneSpecActor): SceneSpecActor {
  if (typeof actor.yNorm !== 'number') return actor;
  // Keep vertical position safely clear of y=0.15 (<=0.22) and y=0.67 (>=0.65) Shorts safe zones
  const safeY = Math.max(0.28, Math.min(0.63, actor.yNorm));
  return safeY === actor.yNorm ? actor : { ...actor, yNorm: safeY };
}

function slugCustomSceneId(rawId: string | undefined, narration: string | undefined, idxHint = 0): SceneId {
  const cleanRaw = (rawId ?? '').trim().toUpperCase().replace(/[^A-Z0-9_]+/g, '_').replace(/^_+|_+$/g, '');
  if (cleanRaw && cleanRaw !== 'CUSTOM' && !SCENE_CATALOG.some((s) => s.id === cleanRaw)) {
    return cleanRaw as SceneId;
  }
  const tokens = tokenizeSceneText(narration || rawId || 'CUSTOM_SCENE').slice(0, 3);
  const base = tokens.length ? tokens.join('_').toUpperCase() : `CUSTOM_BEAT_${idxHint + 1}`;
  return `CUSTOM_${base}` as SceneId;
}

function sanitizeEnvironmentForEra(env: SceneEnvironmentKind, era: HistoricalEra): SceneEnvironmentKind {
  if (era === 'MODERN') return env;
  if (env === 'space') return 'air';
  return env;
}

export function sanitizeSceneSpecForEra(
  spec: SceneSpec,
  era: HistoricalEra = 'MODERN',
): SceneSpec {
  if (era === 'MODERN') return spec;
  const env = spec.environment ? sanitizeEnvironmentForEra(spec.environment, era) : undefined;
  const light = spec.light === 'thermal' ? (era === 'WWI' ? 'dusk' : 'night') : spec.light;
  const actors = spec.actors?.map((actor): SceneSpecActor => {
    let kind = actor.kind;
    let action = actor.action;
    if (era === 'WWI') {
      if (kind === 'chopper' || kind === 'missile') kind = 'jet';
      if (kind === 'sam' || kind === 'radar') kind = 'tank';
      if (action === 'launch') action = 'fire';
    } else if (era === 'WWII') {
      if (kind === 'chopper') kind = 'jet';
      if (kind === 'sam' || kind === 'radar') kind = 'tank';
    }
    return clampActorSafeZone({ ...actor, kind, action });
  });
  const fx = spec.fx?.filter((f) => {
    if (era === 'WWI') return f !== 'radar_sweep' && f !== 'flares';
    if (era === 'WWII') return f !== 'flares';
    return true;
  });
  return {
    ...spec,
    ...(env ? { environment: env } : {}),
    ...(light ? { light } : {}),
    ...(actors ? { actors } : {}),
    ...(fx ? { fx } : {}),
  };
}

export function composeCustomSceneDef(input: {
  sceneId?: string;
  narration?: string;
  sceneSpec?: SceneSpec;
  flags?: string[];
  cameraMode?: string;
  beatIndex?: number;
  era?: HistoricalEra;
}): SceneDef {
  const era = input.era ?? 'MODERN';
  const combined = `${input.sceneId ?? ''} ${input.narration ?? ''} ${input.sceneSpec?.label ?? ''}`;
  const rawEnv = inferEnvironmentFromKeywords(combined, input.sceneSpec);
  const env = sanitizeEnvironmentForEra(rawEnv, era);
  const light = inferLightFromKeywords(combined, env, input.sceneSpec);
  const rawActors = input.sceneSpec?.actors?.length
    ? input.sceneSpec.actors
    : inferActorsFromKeywords(combined, env, input.flags);
  const actors = rawActors.map(clampActorSafeZone);
  const fx = inferFxFromKeywords(combined, env, input.sceneSpec);
  const cinematography = inferCinematographyFromKeywords(combined, env, fx, input.sceneSpec);

  const hwA = input.flags?.[0] ? resolveCountryHardware(input.flags[0]) : undefined;
  const hardwareNote = hwA && hwA.key !== 'GENERIC' && era === 'MODERN' ? ` · ${hwA.labels.fighter}` : '';
  const finalId = slugCustomSceneId(input.sceneId, input.narration, input.beatIndex ?? CUSTOM_SCENES.length);
  const label =
    input.sceneSpec?.label?.trim() ||
    finalId
      .replace(/^CUSTOM_/, '')
      .replace(/_/g, ' ')
      .toLowerCase()
      .replace(/\b\w/g, (ch) => ch.toUpperCase());

  const composedSpec = sanitizeSceneSpecForEra(
    {
      environment: env,
      light,
      actors,
      fx,
      camera: input.sceneSpec?.camera ?? input.cameraMode,
      cinematography,
      label,
      subtitle: input.sceneSpec?.subtitle,
    },
    era,
  );

  return {
    id: finalId,
    index: 900 + CUSTOM_SCENES.length + 1,
    group: env === 'domestic' ? 'SLICE_OF_LIFE' : 'MODERN_ESCALATION',
    label,
    archetype: environmentToArchetype(env),
    light: composedSpec.light ?? light,
    durationSec: 5.5,
    subtitle: (input.sceneSpec?.subtitle || `${env.toUpperCase()} · COMPOSED 2.5D SCENE${hardwareNote}`).slice(0, 64),
    aiHint: input.narration?.trim() || `Self-composed 2.5D scene: ${label}`,
    sceneSpec: composedSpec,
    isFallback: false,
  };
}

const DIRECT_TACTICAL_PRESET_IDS = new Set<string>([
  'ARMORED_COLUMN_ADVANCE',
  'NAVAL_CARRIER_STRIKE_GROUP',
  'COVERT_OPS_WAR_ROOM',
  'TROOP_MARCH_MOBILIZATION',
  'SUBMARINE_TORPEDO_AMBUSH',
  'CYBER_GRID_BREACH',
  'HOWITZER_FIRING_BATTERY',
  'MORTAR_BARRAGE_GRID',
  'TANK_DUEL_DESERT',
  'BRIDGE_CROSSING_ASSAULT',
  'TRENCH_MORTAR_BARRAGE',
  'URBAN_BREACH_CONVOY',
  'ANTI_TANK_AMBUSH',
  'AMPHIBIOUS_BEACH_ASSAULT',
  'DESTROYER_CIWS_INTERCEPT',
  'HARBOR_BLOCKADE_MINES',
  'HELICOPTER_GUNSHIP_STRIKE',
  'BOMBER_CARPET_RUN',
  'DRONE_SWARM_STRIKE',
  'CRUISE_MISSILE_LOW_ALT',
  'SATELLITE_RECON_ORBIT',
  'RADAR_JAMMING_BLACKOUT',
  'SPECIAL_FORCES_HALO_DROP',
  'RAILWAY_SUPPLY_STRIKE',
  'AIRPORT_EVACUATION_CHAOS',
  'STOCK_MARKET_CRASH_BOARD',
  'PEACE_SUMMIT_SIGNING',
  'CITY_NIGHT_CURFEW_SEARCHLIGHTS',
  'FATHER_DAUGHTER_BUNKER_RADIO',
  'MEDIC_RAIN_STRETCHER_CARRY',
  'MEMORIAL_BOOTS_HELMET_FIELD',
  'SURRENDER_WHITE_FLAG_RUINS',
  'CITY_CAPTURE_FLAG_RAISE',
  'TANK_FENDER_CAM',
  'MISSILE_TRACER_CAM',
  'GENERAL_MAP_PIN_STRIKE',
  'MAP_PIN_STRIKE',
  'JET_DOGFIGHT_3D',
  'FPS_BREACH_3D',
  'THREE_WAY_STANDOFF_SPLIT',
  'AERIAL_SQUARE_SCALE',
  'WW2_TANK_COLUMN_PUSH',
  'WW2_DOGFIGHT_BOMBER_ESCORT',
  'WW2_PACIFIC_FLEET_LINE',
  'WW2_NORMANDY_MG_NEST',
  'CYBER_MECH_CHECKPOINT',
  'CYBER_RAILGUN_CONVOY',
  'CYBER_DRONE_SWARM_RAID',
  'SPECOPS_NVG_BREACH_LINE',
  'ORB_KINETIC_STRIKE',
  'ORB_SPY_SAT_INTERCEPT',
  'SUBSEA_CABLE_CUT',
  'EUV_CLEANROOM_VAULT',
  'CW_B52_STRAT_ALERT',
  'CW_T55_IRON_CURTAIN',
  'CW_ICBM_SILO_LAUNCH',
  'CW_BUNKER_COMMAND_ROOM',
  'MOTORCADE_STREET_TRACK',
  'GENERALS_BALCONY_SYMMETRY',
  'PODIUM_SILHOUETTE_CLOSEUP',
  'OTS_SQUARE_REVEAL',
  'VIDEO_CLIP',
]);

function isDirectPresetSceneId(normId: string): boolean {
  return isNewspaperSceneId(normId) || isChartSceneId(normId) || DIRECT_TACTICAL_PRESET_IDS.has(normId);
}

const WWI_REMAP_MAP: Partial<Record<SceneId, { target: SceneId; reason: string }>> = {
  // Missiles, SAMs, Radar, Bunkers, Silos -> Trench artillery / AA / Border fire
  SAM_DISH_LOCK: { target: 'HOWITZER_FIRING_BATTERY', reason: 'SAM turret blocked in WWI -> trench artillery battery' },
  MANPADS_SHOULDER_LOCK: { target: 'BORDER_PATROL_CLASH', reason: 'MANPADS blocked in WWI -> infantry AA/rifle fire' },
  CIWS_SPIN_UP: { target: 'COASTAL_BATTERY_HATCH', reason: 'CIWS blocked in WWI -> coastal artillery battery' },
  SEAD_RADAR_LOCK: { target: 'HOWITZER_FIRING_BATTERY', reason: 'SEAD/radar blocked in WWI -> trench artillery battery' },
  MLRS_POD_ELEVATE: { target: 'HOWITZER_FIRING_BATTERY', reason: 'MLRS rocket pod blocked in WWI -> trench howitzer battery' },
  MISSILE_PARADE_ERECT: { target: 'ARTILLERY_BATTERY_MARCH', reason: 'Missile erector blocked in WWI -> artillery battery march' },
  SILO_HATCH_UNSEAL: { target: 'HOWITZER_FIRING_BATTERY', reason: 'Missile silo blocked in WWI -> trench siege artillery' },
  UNDERGROUND_MISSILE_TUNNEL: { target: 'MORTAR_BARRAGE_GRID', reason: 'Missile tunnel blocked in WWI -> trench mortar barrage' },
  RADAR_BORDER_WALL: { target: 'BORDER_GATE_STANDOFF', reason: 'Radar wall blocked in WWI -> frontier trench standoff' },
  SONAR_PING_CONTACT: { target: 'SUB_PERISCOPE_RISE', reason: 'Active sonar blocked in WWI -> U-boat periscope hunt' },
  HYPERSONIC_DROP: { target: 'MORTAR_BARRAGE_GRID', reason: 'Hypersonic glide blocked in WWI -> heavy mortar barrage' },
  EXOATMOSPHERE_INTERCEPT: { target: 'HOWITZER_FIRING_BATTERY', reason: 'Exo-intercept blocked in WWI -> trench artillery fire' },
  SUB_VLS_HATCH_OPEN: { target: 'TORPEDO_FLOOD_FIRE', reason: 'Sub VLS missile blocked in WWI -> U-boat torpedo attack' },
  BUNKER_BUSTER_DROP: { target: 'MORTAR_BARRAGE_GRID', reason: 'Bunker buster blocked in WWI -> heavy siege barrage' },
  LASER_PAINT_TANK: { target: 'FROZEN_RIDGE_AMBUSH', reason: 'Laser designation blocked in WWI -> ridge ambush' },
  TUNNEL_THERMAL_SWEEP: { target: 'BREACH_COUNTDOWN', reason: 'Thermal sweep blocked in WWI -> trench raid breach' },
  AUTOLOADER_CHAMBER: { target: 'TANK_COLUMN_ROLLOUT', reason: 'Autoloader blocked in WWI -> Mark V tank rollout' },
  MECH_IFV_CONVOY: { target: 'TANK_COLUMN_ROLLOUT', reason: 'Modern IFV blocked in WWI -> Mark V tank column' },
  // Jets, Stealth, Helicopters, Drones, Satellites, Carriers -> Biplanes & Dreadnoughts
  AWACS_SWEEP: { target: 'DOGFIGHT_FLARES', reason: 'AWACS radar jet blocked in WWI -> biplane air patrol' },
  STEALTH_BAY_OPEN: { target: 'DOGFIGHT_FLARES', reason: 'Stealth bomber blocked in WWI -> biplane dogfight' },
  CARRIER_CATAPULT: { target: 'FLEET_SORTIE_LINE', reason: 'Jet catapult carrier blocked in WWI -> dreadnought fleet' },
  DRONE_HIVE_RELEASE: { target: 'DOGFIGHT_FLARES', reason: 'Drone swarm blocked in WWI -> biplane dogfight' },
  ASAT_ORBIT_ALIGN: { target: 'DOGFIGHT_FLARES', reason: 'Orbital ASAT blocked in WWI -> biplane dogfight' },
  FPV_DRONE_COCKPIT: { target: 'DOGFIGHT_FLARES', reason: 'FPV drone blocked in WWI -> biplane dogfight' },
  USV_DRONE_BOAT_RUN: { target: 'TORPEDO_FLOOD_FIRE', reason: 'USV drone boat blocked in WWI -> torpedo strike' },
  AIS_TRANSPONDER_DARK: { target: 'TANKER_BLOCKADE_HALT', reason: 'AIS transponder blocked in WWI -> naval blockade' },
  FIGHTER_WING_FLYPAST: { target: 'DOGFIGHT_FLARES', reason: 'Modern jet wing blocked in WWI -> biplane squadron' },
  JET_HANGAR_SCRAMBLE: { target: 'DOGFIGHT_FLARES', reason: 'Jet scramble blocked in WWI -> biplane scramble' },
  AIRSPACE_INTERCEPT_ESCORT: { target: 'DOGFIGHT_FLARES', reason: 'Jet intercept blocked in WWI -> biplane dogfight' },
  DOOMSDAY_PLANE_SCRAMBLE: { target: 'DOGFIGHT_FLARES', reason: 'Doomsday jet blocked in WWI -> biplane patrol' },
  SPY_RECON_LOCK: { target: 'DOGFIGHT_FLARES', reason: 'Recon satellite blocked in WWI -> biplane aerial recon' },
  PARATROOPER_PARADE_LOAD: { target: 'INFANTRY_BATTALION_MARCH', reason: 'Heavy airlift blocked in WWI -> infantry battalion march' },
  HALO_NIGHT_DROP: { target: 'BORDER_PATROL_CLASH', reason: 'HALO drop blocked in WWI -> night trench raid' },
  BLACKHAWK_FAST_ROPE: { target: 'INFANTRY_BATTALION_MARCH', reason: 'Helicopter blocked in WWI -> infantry march' },
  HELO_ASSAULT_WAVE: { target: 'INFANTRY_BATTALION_MARCH', reason: 'Helicopter assault blocked in WWI -> infantry assault' },
  DIPLOMATIC_EMBASSY_EVAC: { target: 'REFUGEE_HIGHWAY_EXODUS', reason: 'Helo evac blocked in WWI -> civilian road exodus' },
  AIRPORT_EVAC_CROWD: { target: 'REFUGEE_HIGHWAY_EXODUS', reason: 'Jet airport blocked in WWI -> civilian evacuation' },
  FOREIGN_ARMS_AIRLIFT: { target: 'LOGISTICS_FUEL_CONVOY', reason: 'Cargo jet airlift blocked in WWI -> supply convoy' },
  CUTSCENE_LAST_TRANSMISSION: { target: 'RED_PHONE_HOTLINE', reason: 'Modern cockpit HUD blocked in WWI -> field telegraph' },
  CUTSCENE_EVAC_LAST_SEAT: { target: 'FIELD_HOSPITAL_TENT', reason: 'Helo evac cutscene blocked in WWI -> field hospital' },
  // Cyber, Modern Comms, Nuclear, TV News -> Field Telegraph / Period War Room / Newspaper
  CYBER_GRID_BREACH: { target: 'RED_PHONE_HOTLINE', reason: 'Cyber grid blocked in WWI -> field telegraph war room' },
  CYBER_OPS_WALL: { target: 'RED_PHONE_HOTLINE', reason: 'Cyber ops wall blocked in WWI -> field telegraph war room' },
  EW_SIGNAL_BLACKOUT: { target: 'RED_PHONE_HOTLINE', reason: 'EW jamming blocked in WWI -> field telegraph wire' },
  GPS_SPOOF_DRIFT: { target: 'RED_PHONE_HOTLINE', reason: 'GPS spoofing blocked in WWI -> field telegraph dispatch' },
  SUBSEA_CABLE_SEVER: { target: 'MINEFIELD_DRIFT', reason: 'Modern subsea data cable blocked in WWI -> naval mines' },
  SAT_COMMS_DISH_JAM: { target: 'RED_PHONE_HOTLINE', reason: 'Satcom dish blocked in WWI -> field telegraph war room' },
  CLEANROOM_POWER_TRIP: { target: 'SHELL_FACTORY_LINE', reason: 'Chip fab blocked in WWI -> shell munitions factory' },
  SWIFT_BANK_CUTOFF: { target: 'SANCTIONS_EMBARGO_STAMP', reason: 'SWIFT cutoff blocked in WWI -> trade embargo stamp' },
  TICKER_FLASH_CRASH: { target: 'NEWSPAPER_TARIFFS', reason: 'Electronic ticker blocked in WWI -> financial broadsheet' },
  GRID_ARC_FLASH: { target: 'AIR_RAID_SIREN_SPIN', reason: 'HV smart grid blocked in WWI -> civil defense alarm' },
  LNG_VALVE_SHUTOFF: { target: 'OIL_REFINERY_INFERNO', reason: 'LNG pipeline blocked in WWI -> fuel depot fire' },
  COVERT_OPS_WAR_ROOM: { target: 'RED_PHONE_HOTLINE', reason: 'Holographic war room blocked in WWI -> field telegraph room' },
  WAR_ROOM_TABLE_SLAM: { target: 'EMERGENCY_CABINET_HUDDLE', reason: 'Holographic table blocked in WWI -> emergency cabinet' },
  MAP_PIN_STRIKE: { target: 'GENERAL_MAP_PIN_STRIKE', reason: 'Digital ballistic map blocked in WWI -> strategic wall map' },
  DEFCON_BOARD_FLIP: { target: 'EMERGENCY_CABINET_HUDDLE', reason: 'DEFCON board blocked in WWI -> emergency cabinet' },
  ESCALATION_METER: { target: 'EMERGENCY_CABINET_HUDDLE', reason: 'Modern DEFCON meter blocked in WWI -> emergency cabinet' },
  UN_COUNCIL_VETO: { target: 'CEASEFIRE_TABLE_SIGNING', reason: 'UN Council did not exist in WWI -> armistice table' },
  BREAKING_NEWS_BROADCAST: { target: 'NEWSPAPER_FLASH', reason: 'TV newsroom blocked in WWI -> flash newspaper extra' },
  NUCLEAR_FACILITY_CORE: { target: 'SHELL_FACTORY_LINE', reason: 'Nuclear core blocked in WWI -> munitions factory line' },
  METRO_BUNKER_SHELTER: { target: 'COMMAND_BUNKER_SEAL', reason: 'Modern metro shelter blocked in WWI -> concrete dugout bunker' },
  LIFE_DELHI_STREET_COMMUTE: { target: 'LIFE_CHAI_MORNING_NEWS', reason: 'Modern auto-rickshaw blocked in WWI -> morning paper' },
  LIFE_APARTMENT_BLACKOUT: { target: 'NIGHT_CURFEW_BLACKOUT', reason: 'Modern ceiling fan blackout blocked in WWI -> night curfew' },
  // Live Sim (Modern BattleEngine assets) -> WWI Era-Aware 2D Archetypes
  SIM_PAN_CLASH: { target: 'BORDER_PATROL_CLASH', reason: 'Modern live sim blocked in WWI -> trench skirmish' },
  SIM_BIRDS_EYE: { target: 'MORTAR_BARRAGE_GRID', reason: 'Modern live sim blocked in WWI -> trench mortar grid' },
  SIM_TANK_GIMBAL: { target: 'TANK_COLUMN_ROLLOUT', reason: 'Modern tank sim blocked in WWI -> Mark V tank rollout' },
  SIM_SHELL_XRAY: { target: 'HOWITZER_FIRING_BATTERY', reason: 'Modern APFSDS x-ray blocked in WWI -> siege howitzer' },
  SIM_SOLDIER_RELOAD: { target: 'BORDER_PATROL_CLASH', reason: 'Modern carbine sim blocked in WWI -> bolt-action skirmish' },
  SIM_DOGFIGHT_JET_GIMBAL: { target: 'DOGFIGHT_FLARES', reason: 'Supersonic jet sim blocked in WWI -> biplane dogfight' },
  SIM_TROOPS_SAM_CHAOS: { target: 'HOWITZER_FIRING_BATTERY', reason: 'Modern SAM sim blocked in WWI -> trench artillery fire' },
  SIM_CHOPPER_MAYDAY: { target: 'DOGFIGHT_FLARES', reason: 'Helicopter sim blocked in WWI -> biplane dogfight' },
  SIM_SHIP_SINKING: { target: 'TORPEDO_FLOOD_FIRE', reason: 'Modern warship sim blocked in WWI -> torpedo attack' },
  SIM_MEDIC_EVAC: { target: 'FIELD_HOSPITAL_TENT', reason: 'Dustoff chopper evac blocked in WWI -> field hospital tent' },
  SIM_TANK_CREW: { target: 'TANK_COLUMN_ROLLOUT', reason: '120mm tank sim blocked in WWI -> Mark V tank rollout' },
  SIM_SOLDIER_ADVANCE: { target: 'TROOP_MARCH_MOBILIZATION', reason: 'Modern squad sim blocked in WWI -> trench infantry advance' },
  SIM_SATELLITE_STRIKE: { target: 'MORTAR_BARRAGE_GRID', reason: 'Orbital strike blocked in WWI -> trench mortar barrage' },
  SIM_NIGHT_VISION: { target: 'NIGHT_CURFEW_BLACKOUT', reason: 'NVG optics blocked in WWI -> night blackout patrol' },
  SIM_DRONE_SWARM: { target: 'DOGFIGHT_FLARES', reason: 'Drone swarm blocked in WWI -> biplane dogfight' },
  SIM_NUKE_BUNKER: { target: 'COMMAND_BUNKER_SEAL', reason: 'Nuclear launch bunker blocked in WWI -> command dugout' },
  // 20-Scene Sustained Expansion WWI Guardrails
  URBAN_BREACH_CONVOY: { target: 'BORDER_PATROL_CLASH', reason: 'Modern 8x8 IFV urban convoy blocked in WWI -> infantry skirmish' },
  DESTROYER_CIWS_INTERCEPT: { target: 'COASTAL_BATTERY_HATCH', reason: 'CIWS missile intercept blocked in WWI -> coastal artillery' },
  HELICOPTER_GUNSHIP_STRIKE: { target: 'DOGFIGHT_FLARES', reason: 'Helicopter gunship blocked in WWI -> biplane air attack' },
  BOMBER_CARPET_RUN: { target: 'DOGFIGHT_FLARES', reason: 'Heavy bomber wing blocked in WWI -> biplane aerial raid' },
  DRONE_SWARM_STRIKE: { target: 'DOGFIGHT_FLARES', reason: 'Kamikaze drone swarm blocked in WWI -> biplane dogfight' },
  CRUISE_MISSILE_LOW_ALT: { target: 'HOWITZER_FIRING_BATTERY', reason: 'Cruise missile blocked in WWI -> heavy siege howitzer' },
  SATELLITE_RECON_ORBIT: { target: 'DOGFIGHT_FLARES', reason: 'Recon satellite blocked in WWI -> aerial recon biplane' },
  RADAR_JAMMING_BLACKOUT: { target: 'RED_PHONE_HOTLINE', reason: 'Electronic radar jamming blocked in WWI -> field telegraph blackout' },
  SPECIAL_FORCES_HALO_DROP: { target: 'BORDER_PATROL_CLASH', reason: 'HALO parafoil drop blocked in WWI -> night trench raid' },
  AIRPORT_EVACUATION_CHAOS: { target: 'REFUGEE_HIGHWAY_EXODUS', reason: 'Widebody jet evacuation blocked in WWI -> civilian exodus' },
  STOCK_MARKET_CRASH_BOARD: { target: 'NEWSPAPER_TARIFFS', reason: 'Electronic trading board blocked in WWI -> financial broadsheet' },
};

const WWII_REMAP_MAP: Partial<Record<SceneId, { target: SceneId; reason: string }>> = {
  // Modern SAMs / Precision missiles -> Flak 88 AA Battery (SAM_DISH_LOCK renders Flak 88 in WWII) or V-2 / Howitzer
  MANPADS_SHOULDER_LOCK: { target: 'SAM_DISH_LOCK', reason: 'MANPADS blocked in WWII -> Flak 88 AA battery' },
  CIWS_SPIN_UP: { target: 'SAM_DISH_LOCK', reason: 'CIWS blocked in WWII -> Flak 88 AA battery' },
  SEAD_RADAR_LOCK: { target: 'SAM_DISH_LOCK', reason: 'SEAD missile blocked in WWII -> Flak 88 AA battery' },
  EXOATMOSPHERE_INTERCEPT: { target: 'SAM_DISH_LOCK', reason: 'Exo-intercept blocked in WWII -> Flak 88 AA battery' },
  UNDERGROUND_MISSILE_TUNNEL: { target: 'SILO_HATCH_UNSEAL', reason: 'Modern TEL tunnel blocked in WWII -> V-2 rocket pad' },
  MISSILE_PARADE_ERECT: { target: 'SILO_HATCH_UNSEAL', reason: 'Modern TEL missile blocked in WWII -> V-2 launch pad' },
  SUB_VLS_HATCH_OPEN: { target: 'TORPEDO_FLOOD_FIRE', reason: 'Submarine VLS ICBM blocked in WWII -> torpedo salvo' },
  HYPERSONIC_DROP: { target: 'BOMBER_CARPET_RUN', reason: 'Hypersonic glide blocked in WWII -> heavy bomber raid' },
  BUNKER_BUSTER_DROP: { target: 'BOMBER_CARPET_RUN', reason: 'Precision bunker-buster blocked in WWII -> heavy bomber raid' },
  LASER_PAINT_TANK: { target: 'TANK_DUEL_DESERT', reason: 'Laser designation blocked in WWII -> desert armor duel' },
  AUTOLOADER_CHAMBER: { target: 'TANK_COLUMN_ROLLOUT', reason: 'Autoloader blocked in WWII -> WWII tank column' },
  MECH_IFV_CONVOY: { target: 'TANK_COLUMN_ROLLOUT', reason: 'Modern 8x8 IFV blocked in WWII -> WWII armor column' },
  // Drones, Stealth Jets, Helicopters, Satellites -> Prop Fighters / Paratroopers / Battleships
  DRONE_HIVE_RELEASE: { target: 'DOGFIGHT_FLARES', reason: 'Drone hive blocked in WWII -> prop fighter dogfight' },
  FPV_DRONE_COCKPIT: { target: 'DOGFIGHT_FLARES', reason: 'FPV drone blocked in WWII -> prop fighter dogfight' },
  USV_DRONE_BOAT_RUN: { target: 'TORPEDO_FLOOD_FIRE', reason: 'USV drone boat blocked in WWII -> torpedo attack' },
  AIS_TRANSPONDER_DARK: { target: 'TANKER_BLOCKADE_HALT', reason: 'AIS transponder blocked in WWII -> maritime blockade' },
  STEALTH_BAY_OPEN: { target: 'BOMBER_CARPET_RUN', reason: 'Stealth bomber blocked in WWII -> heavy bomber raid' },
  AWACS_SWEEP: { target: 'FIGHTER_WING_FLYPAST', reason: 'AWACS jet blocked in WWII -> prop air patrol' },
  AIRSPACE_INTERCEPT_ESCORT: { target: 'DOGFIGHT_FLARES', reason: 'Jet intercept blocked in WWII -> prop fighter dogfight' },
  ASAT_ORBIT_ALIGN: { target: 'DOGFIGHT_FLARES', reason: 'Orbital ASAT blocked in WWII -> high-altitude prop dogfight' },
  CARRIER_CATAPULT: { target: 'NAVAL_CARRIER_STRIKE_GROUP', reason: 'Steam jet catapult blocked in WWII -> battleship task force' },
  BLACKHAWK_FAST_ROPE: { target: 'PARATROOPER_PARADE_LOAD', reason: 'Modern helicopter blocked in WWII -> paratrooper drop' },
  HELO_ASSAULT_WAVE: { target: 'PARATROOPER_PARADE_LOAD', reason: 'Helicopter wave blocked in WWII -> airborne paratroopers' },
  DIPLOMATIC_EMBASSY_EVAC: { target: 'REFUGEE_HIGHWAY_EXODUS', reason: 'Helo evacuation blocked in WWII -> highway exodus' },
  CUTSCENE_EVAC_LAST_SEAT: { target: 'FIELD_HOSPITAL_TENT', reason: 'Chopper dustoff blocked in WWII -> forward field hospital' },
  HALO_NIGHT_DROP: { target: 'PARATROOPER_PARADE_LOAD', reason: 'HALO night drop blocked in WWII -> paratrooper jump' },
  DOOMSDAY_PLANE_SCRAMBLE: { target: 'BOMBER_CARPET_RUN', reason: 'Doomsday jet blocked in WWII -> heavy bomber wing' },
  TUNNEL_THERMAL_SWEEP: { target: 'BREACH_COUNTDOWN', reason: 'FLIR thermal sweep blocked in WWII -> bunker breach' },
  // Cyber, Modern Intel, DEFCON, Modern TV -> Enigma / Codebreaker War Room / Rotary / Newspaper
  CYBER_GRID_BREACH: { target: 'EMERGENCY_CABINET_HUDDLE', reason: 'Cyber grid blocked in WWII -> Enigma codebreaker war room' },
  CYBER_OPS_WALL: { target: 'EMERGENCY_CABINET_HUDDLE', reason: 'Cyber ops wall blocked in WWII -> Enigma codebreaker war room' },
  EW_SIGNAL_BLACKOUT: { target: 'RED_PHONE_HOTLINE', reason: 'Digital EW blocked in WWII -> rotary command dispatch' },
  GPS_SPOOF_DRIFT: { target: 'GENERAL_MAP_PIN_STRIKE', reason: 'GPS spoofing blocked in WWII -> Enigma map room' },
  SAT_COMMS_DISH_JAM: { target: 'RED_PHONE_HOTLINE', reason: 'Satcom dish blocked in WWII -> command hotline' },
  SPY_RECON_LOCK: { target: 'GENERAL_MAP_PIN_STRIKE', reason: 'Recon satellite blocked in WWII -> codebreaker map strike' },
  SUBSEA_CABLE_SEVER: { target: 'MINEFIELD_DRIFT', reason: 'Fiber subsea cable blocked in WWII -> strait minefield' },
  CLEANROOM_POWER_TRIP: { target: 'SHELL_FACTORY_LINE', reason: 'Semiconductor fab blocked in WWII -> war factory line' },
  SWIFT_BANK_CUTOFF: { target: 'SANCTIONS_EMBARGO_STAMP', reason: 'SWIFT cutoff blocked in WWII -> embargo decree stamp' },
  COVERT_OPS_WAR_ROOM: { target: 'EMERGENCY_CABINET_HUDDLE', reason: 'Holographic war room blocked in WWII -> Enigma war room' },
  WAR_ROOM_TABLE_SLAM: { target: 'EMERGENCY_CABINET_HUDDLE', reason: 'Holographic table blocked in WWII -> war cabinet table' },
  DEFCON_BOARD_FLIP: { target: 'EMERGENCY_CABINET_HUDDLE', reason: 'Cold War DEFCON board blocked in WWII -> command huddle' },
  ESCALATION_METER: { target: 'EMERGENCY_CABINET_HUDDLE', reason: 'DEFCON gauge blocked in WWII -> emergency war cabinet' },
  BREAKING_NEWS_BROADCAST: { target: 'NEWSPAPER_FLASH', reason: '24-hr TV news blocked in WWII -> flash newspaper extra' },
  UN_COUNCIL_VETO: { target: 'CEASEFIRE_TABLE_SIGNING', reason: 'Post-war UN veto blocked in WWII -> armistice table' },
  // Live Sim (Modern BattleEngine assets) -> WWII Era-Aware 2D Archetypes
  SIM_PAN_CLASH: { target: 'ARMORED_COLUMN_ADVANCE', reason: 'Modern live sim blocked in WWII -> Sherman/Tiger armor clash' },
  SIM_BIRDS_EYE: { target: 'MORTAR_BARRAGE_GRID', reason: 'Modern live sim blocked in WWII -> tactical mortar grid' },
  SIM_TANK_GIMBAL: { target: 'ARMORED_COLUMN_ADVANCE', reason: 'Modern tank sim blocked in WWII -> WWII armor advance' },
  SIM_SHELL_XRAY: { target: 'HOWITZER_FIRING_BATTERY', reason: 'Modern APFSDS x-ray blocked in WWII -> heavy howitzer fire' },
  SIM_SOLDIER_RELOAD: { target: 'BORDER_PATROL_CLASH', reason: 'Modern carbine sim blocked in WWII -> WWII rifle clash' },
  SIM_DOGFIGHT_JET_GIMBAL: { target: 'DOGFIGHT_FLARES', reason: 'Supersonic jet sim blocked in WWII -> prop fighter dogfight' },
  SIM_TROOPS_SAM_CHAOS: { target: 'SAM_DISH_LOCK', reason: 'Modern SAM sim blocked in WWII -> Flak 88 AA battery' },
  SIM_CHOPPER_MAYDAY: { target: 'DOGFIGHT_FLARES', reason: 'Helicopter sim blocked in WWII -> prop fighter dogfight' },
  SIM_SHIP_SINKING: { target: 'TORPEDO_FLOOD_FIRE', reason: 'Modern warship sim blocked in WWII -> submarine torpedo strike' },
  SIM_MEDIC_EVAC: { target: 'FIELD_HOSPITAL_TENT', reason: 'Dustoff chopper evac blocked in WWII -> field hospital tent' },
  SIM_TANK_CREW: { target: 'TANK_COLUMN_ROLLOUT', reason: '120mm tank sim blocked in WWII -> WWII tank column' },
  SIM_SOLDIER_ADVANCE: { target: 'TROOP_MARCH_MOBILIZATION', reason: 'Modern squad sim blocked in WWII -> WWII infantry advance' },
  SIM_SATELLITE_STRIKE: { target: 'BOMBER_CARPET_RUN', reason: 'Orbital strike blocked in WWII -> heavy bomber raid' },
  SIM_NIGHT_VISION: { target: 'NIGHT_CURFEW_BLACKOUT', reason: 'NVG optics blocked in WWII -> blackout searchlight patrol' },
  SIM_DRONE_SWARM: { target: 'DOGFIGHT_FLARES', reason: 'FPV drone swarm blocked in WWII -> prop fighter dogfight' },
  SIM_NUKE_BUNKER: { target: 'SILO_HATCH_UNSEAL', reason: 'Modern ICBM bunker blocked in WWII -> V-2 rocket pad' },
  // 20-Scene Sustained Expansion WWII Guardrails
  URBAN_BREACH_CONVOY: { target: 'URBAN_RUINS_OVERWATCH', reason: 'Modern 8x8 IFV breach convoy blocked in WWII -> urban ruins advance' },
  DESTROYER_CIWS_INTERCEPT: { target: 'SAM_DISH_LOCK', reason: 'Phalanx CIWS blocked in WWII -> Flak 88 AA defense' },
  HELICOPTER_GUNSHIP_STRIKE: { target: 'FIGHTER_WING_FLYPAST', reason: 'Attack helicopter blocked in WWII -> prop close air support' },
  DRONE_SWARM_STRIKE: { target: 'DOGFIGHT_FLARES', reason: 'Kamikaze drone swarm blocked in WWII -> prop dive attack' },
  CRUISE_MISSILE_LOW_ALT: { target: 'SILO_HATCH_UNSEAL', reason: 'Modern cruise missile blocked in WWII -> V-2 rocket launch' },
  SATELLITE_RECON_ORBIT: { target: 'GENERAL_MAP_PIN_STRIKE', reason: 'Recon satellite blocked in WWII -> photo-recon map strike' },
  RADAR_JAMMING_BLACKOUT: { target: 'EMERGENCY_CABINET_HUDDLE', reason: 'Digital radar jamming blocked in WWII -> Enigma war room' },
  SPECIAL_FORCES_HALO_DROP: { target: 'PARATROOPER_PARADE_LOAD', reason: 'HALO parafoil drop blocked in WWII -> airborne paratroopers' },
  MAP_PIN_STRIKE: { target: 'GENERAL_MAP_PIN_STRIKE', reason: 'Digital ballistic map blocked in WWII -> Enigma map pin strike' },
};

export function isSceneAllowedInEra(sceneId: string, era: HistoricalEra = 'MODERN'): boolean {
  if (era === 'MODERN') return true;
  const normId = sceneId.trim().toUpperCase().replace(/[\s-]+/g, '_');
  if (isForgeSceneId(normId)) return false;
  if (era === 'WWI') return !WWI_REMAP_MAP[normId as SceneId];
  return !WWII_REMAP_MAP[normId as SceneId];
}

export function applyEraGuardrails(
  sceneId: SceneId | string,
  era: HistoricalEra = 'MODERN',
  textHint = '',
): { sceneId: SceneId; remappedFrom?: string; reason?: string } {
  const normId = (sceneId ?? '').trim().toUpperCase().replace(/[\s-]+/g, '_') as SceneId;
  if (era === 'MODERN' || normId === 'VIDEO_CLIP') {
    return { sceneId: normId };
  }

  // Forge uses modern BattleEngine assets; route to era-authentic 2D archetype equivalents
  const forgeParsed = parseForgeSceneId(normId);
  if (forgeParsed) {
    const unitHint = `${forgeParsed.unitA} ${forgeParsed.unitB}`;
    if (era === 'WWI') {
      if (/(SAM|MLRS)/i.test(unitHint)) {
        return {
          sceneId: 'HOWITZER_FIRING_BATTERY',
          remappedFrom: normId,
          reason: 'Modern Forge battery blocked in WWI -> trench artillery battery',
        };
      }
      if (/(JET|HELO)/i.test(unitHint)) {
        return {
          sceneId: 'DOGFIGHT_FLARES',
          remappedFrom: normId,
          reason: 'Modern Forge aircraft blocked in WWI -> biplane dogfight',
        };
      }
      if (/(SUB|AMPHIB)/i.test(unitHint)) {
        return {
          sceneId: 'TORPEDO_FLOOD_FIRE',
          remappedFrom: normId,
          reason: 'Forge naval unit mapped to WWI U-boat torpedo salvo',
        };
      }
      return {
        sceneId: 'TANK_COLUMN_ROLLOUT',
        remappedFrom: normId,
        reason: 'Modern Forge sim mapped to WWI Mark V tank rollout',
      };
    }
    // WWII Forge remap
    if (/(SAM)/i.test(unitHint)) {
      return {
        sceneId: 'SAM_DISH_LOCK',
        remappedFrom: normId,
        reason: 'Modern Forge SAM mapped to WWII Flak 88 AA battery',
      };
    }
    if (/(JET|HELO)/i.test(unitHint)) {
      return {
        sceneId: 'DOGFIGHT_FLARES',
        remappedFrom: normId,
        reason: 'Modern Forge aircraft mapped to WWII prop fighter dogfight',
      };
    }
    if (/(SUB)/i.test(unitHint)) {
      return {
        sceneId: 'TORPEDO_FLOOD_FIRE',
        remappedFrom: normId,
        reason: 'Forge sub mapped to WWII torpedo salvo',
      };
    }
    return {
      sceneId: 'ARMORED_COLUMN_ADVANCE',
      remappedFrom: normId,
      reason: 'Modern Forge sim mapped to WWII armored column',
    };
  }

  if (era === 'WWI') {
    const rule = WWI_REMAP_MAP[normId];
    if (rule) {
      let target = rule.target;
      if (
        (normId === 'SAM_DISH_LOCK' || normId === 'SILO_HATCH_UNSEAL' || normId === 'MLRS_POD_ELEVATE') &&
        /\b(mortar|barrage|shelling)\b/i.test(textHint)
      ) {
        target = 'MORTAR_BARRAGE_GRID';
      } else if (normId === 'SAM_DISH_LOCK' && /\b(machine\s+gun|infantry|trench)\b/i.test(textHint)) {
        target = 'BORDER_PATROL_CLASH';
      }
      return { sceneId: target, remappedFrom: normId, reason: rule.reason };
    }

    // Text-cue guardrail when narration itself carries anachronistic WWI terms
    if (
      /\b(cyber|hacker|hack|malware|firewall|packet|sigint|comms\s+grid|encrypted|satcom)\b/i.test(textHint) &&
      normId !== 'RED_PHONE_HOTLINE' &&
      normId !== 'EMERGENCY_CABINET_HUDDLE'
    ) {
      return {
        sceneId: 'RED_PHONE_HOTLINE',
        remappedFrom: normId,
        reason: 'Modern cyber/comms cue blocked in WWI -> field telegraph war room',
      };
    }
    if (
      /\b(fpv|drone|uav|stealth|f-?35|f-?22|rafale|j-?20|jet|spitfire|messerschmitt|bf-?109|p-?51|b-?17|monoplane)\b/i.test(
        textHint,
      ) &&
      normId !== 'DOGFIGHT_FLARES'
    ) {
      return {
        sceneId: 'DOGFIGHT_FLARES',
        remappedFrom: normId,
        reason: 'Jet/drone/WWII monoplane cue blocked in WWI -> biplane dogfight',
      };
    }
    if (
      /\b(icbm|nuclear\s+silo|silo\s+hatch|bunker\s+buster|surface[- ]to[- ]air|sam\s+battery|missile|v-?2)\b/i.test(
        textHint,
      ) &&
      normId !== 'HOWITZER_FIRING_BATTERY' &&
      normId !== 'MORTAR_BARRAGE_GRID'
    ) {
      return {
        sceneId: 'HOWITZER_FIRING_BATTERY',
        remappedFrom: normId,
        reason: 'Missile/SAM/silo cue blocked in WWI -> trench artillery battery',
      };
    }
    return { sceneId: normId };
  }

  // WWII Guardrails (1939-1945)
  const ww2Rule = WWII_REMAP_MAP[normId];
  if (ww2Rule) {
    let target = ww2Rule.target;
    if (normId === 'CYBER_GRID_BREACH' && /\b(map|pin|convoy|coord)\b/i.test(textHint)) {
      target = 'GENERAL_MAP_PIN_STRIKE';
    } else if (normId === 'BUNKER_BUSTER_DROP' && /\b(v-?2|rocket|pad|missile)\b/i.test(textHint)) {
      target = 'SILO_HATCH_UNSEAL';
    }
    return { sceneId: target, remappedFrom: normId, reason: ww2Rule.reason };
  }

  if (
    /\b(cyber|hacker|hack|malware|firewall|packet|swift|gps\s+spoof)\b/i.test(textHint) &&
    normId !== 'EMERGENCY_CABINET_HUDDLE' &&
    normId !== 'GENERAL_MAP_PIN_STRIKE' &&
    normId !== 'RED_PHONE_HOTLINE'
  ) {
    return {
      sceneId: 'EMERGENCY_CABINET_HUDDLE',
      remappedFrom: normId,
      reason: 'Modern cyber/intel cue blocked in WWII -> Enigma codebreaker war room',
    };
  }
  if (
    /\b(fpv|drone|uav|loitering\s+munition|stealth|f-?35|f-?22|j-?20|rafale)\b/i.test(textHint) &&
    normId !== 'DOGFIGHT_FLARES' &&
    normId !== 'FIGHTER_WING_FLYPAST'
  ) {
    return {
      sceneId: 'DOGFIGHT_FLARES',
      remappedFrom: normId,
      reason: 'Modern drone/stealth cue blocked in WWII -> prop fighter dogfight',
    };
  }
  if (
    /\b(icbm|nuclear\s+silo|silo\s+hatch|bunker\s+buster)\b/i.test(textHint) &&
    normId !== 'SILO_HATCH_UNSEAL' &&
    normId !== 'FIGHTER_WING_FLYPAST'
  ) {
    return {
      sceneId: 'SILO_HATCH_UNSEAL',
      remappedFrom: normId,
      reason: 'ICBM/bunker-buster cue blocked in WWII -> V-2 rocket pad / bomber raid',
    };
  }
  if (
    /\b(s-?400|patriot|akash|hq-?9|manpads|surface[- ]to[- ]air\s+missile)\b/i.test(textHint) &&
    normId !== 'SAM_DISH_LOCK'
  ) {
    return {
      sceneId: 'SAM_DISH_LOCK',
      remappedFrom: normId,
      reason: 'Modern SAM cue blocked in WWII -> Flak 88 AA battery',
    };
  }
  return { sceneId: normId };
}

/**
 * High-precision semantic mapper for narration / unmapped beat descriptions so tactical prompts
 * reliably land on the intended sustained scene rather than falling back to generic vehicles.
 */
export function inferSemanticCatalogSceneId(
  text: string,
  rawId?: string,
  era: HistoricalEra = 'MODERN',
): SceneId | null {
  const combined = `${rawId ?? ''} ${text ?? ''}`.trim();
  if (!combined) return null;

  let candidate: SceneId | null = null;
  if (/\b(city\s+capture|capture.*flag|hoist.*flag|plant.*flag|rubble\s+mound|flag\s+raise)\b/i.test(combined)) {
    candidate = 'CITY_CAPTURE_FLAG_RAISE';
  } else if (/\b(curfew\s+searchlight|occupied\s+city|rain[- ]slicked\s+avenue|patrol\s+searchlight)\b/i.test(combined)) {
    candidate = 'CITY_NIGHT_CURFEW_SEARCHLIGHTS';
  } else if (/\b(bunker\s+radio|shortwave\s+radio|father\s+and\s+daughter|basement\s+shelter)\b/i.test(combined)) {
    candidate = 'FATHER_DAUGHTER_BUNKER_RADIO';
  } else if (/\b(stretcher|medic\s+rain|medics\s+carry|signal\s+flare\s+rain)\b/i.test(combined)) {
    candidate = 'MEDIC_RAIN_STRETCHER_CARRY';
  } else if (/\b(boots\s+and\s+helmet|helmet\s+memorial|memorial\s+field|rifle[- ]and[- ]helmet)\b/i.test(combined)) {
    candidate = 'MEMORIAL_BOOTS_HELMET_FIELD';
  } else if (/\b(white\s+flag|surrender\s+ruins|truce\s+flag|city\s+falls?|lower\s+barrels)\b/i.test(combined)) {
    candidate = 'SURRENDER_WHITE_FLAG_RUINS';
  } else if (/\b(trench\s+mortar)\b/i.test(combined)) {
    candidate = 'TRENCH_MORTAR_BARRAGE';
  } else if (/\b(mortar|mortars|artillery\s+barrage|barrage|shelling)\b/i.test(combined)) {
    candidate = 'MORTAR_BARRAGE_GRID';
  } else if (/\b(missile\s+tracer|seeker\s+cam|sam\s+breach)\b/i.test(combined)) {
    candidate = 'MISSILE_TRACER_CAM';
  } else if (/\b(jet\s+dogfight|wingtip\s+chase|rafale\s+vs|j-10c)\b/i.test(combined)) {
    candidate = 'JET_DOGFIGHT_3D';
  } else if (/\b(fender\s+cam|tank\s+fender|barrel\s+cam|track\s+cam)\b/i.test(combined)) {
    candidate = 'TANK_FENDER_CAM';
  } else if (/\b(tank\s+duel|desert\s+tanks?|armor\s+duel)\b/i.test(combined)) {
    candidate = 'TANK_DUEL_DESERT';
  } else if (/\b(bridge\s+crossing|river\s+assault)\b/i.test(combined)) {
    candidate = 'BRIDGE_CROSSING_ASSAULT';
  } else if (/\b(urban\s+breach|city\s+breach|smoke\s+grenade)\b/i.test(combined)) {
    candidate = 'URBAN_BREACH_CONVOY';
  } else if (/\b(anti[- ]tank|atgm|rpg\s+ambush|tank\s+ambush)\b/i.test(combined)) {
    candidate = 'ANTI_TANK_AMBUSH';
  } else if (/\b(amphibious|beachhead|d[- ]day|landing\s+craft)\b/i.test(combined)) {
    candidate = 'AMPHIBIOUS_BEACH_ASSAULT';
  } else if (/\b(ciws|phalanx|sea[- ]skimming|destroyer\s+intercept)\b/i.test(combined)) {
    candidate = 'DESTROYER_CIWS_INTERCEPT';
  } else if (/\b(naval\s+mines|harbor\s+blockade|contact\s+mines)\b/i.test(combined)) {
    candidate = 'HARBOR_BLOCKADE_MINES';
  } else if (/\b(gunship|attack\s+helicopter|rocket\s+salvo)\b/i.test(combined)) {
    candidate = 'HELICOPTER_GUNSHIP_STRIKE';
  } else if (/\b(carpet\s+bomb|bomber\s+run|heavy\s+bombers)\b/i.test(combined)) {
    candidate = 'BOMBER_CARPET_RUN';
  } else if (/\b(drone\s+swarm|kamikaze\s+drones|loitering\s+swarm)\b/i.test(combined)) {
    candidate = 'DRONE_SWARM_STRIKE';
  } else if (/\b(cruise\s+missile|low[- ]altitude\s+missile)\b/i.test(combined)) {
    candidate = 'CRUISE_MISSILE_LOW_ALT';
  } else if (/\b(recon\s+satellite|spy\s+satellite|sar\s+beam)\b/i.test(combined)) {
    candidate = 'SATELLITE_RECON_ORBIT';
  } else if (/\b(radar\s+jam|electronic\s+warfare|ew\s+jam)\b/i.test(combined)) {
    candidate = 'RADAR_JAMMING_BLACKOUT';
  } else if (/\b(halo\s+drop|parachute\s+drop|parafoil)\b/i.test(combined)) {
    candidate = 'SPECIAL_FORCES_HALO_DROP';
  } else if (/\b(oil\s+refinery|burning\s+tanks)\b/i.test(combined)) {
    candidate = 'OIL_REFINERY_INFERNO';
  } else if (/\b(supply\s+train|railway\s+strike|freight\s+train)\b/i.test(combined)) {
    candidate = 'RAILWAY_SUPPLY_STRIKE';
  } else if (/\b(airport\s+evacuation|runway\s+evac)\b/i.test(combined)) {
    candidate = 'AIRPORT_EVACUATION_CHAOS';
  } else if (/\b(stock\s+market|market\s+crash|wall\s+street|candlestick)\b/i.test(combined)) {
    candidate = 'STOCK_MARKET_CRASH_BOARD';
  } else if (/\b(peace\s+summit|treaty\s+signing|wax\s+seal)\b/i.test(combined)) {
    candidate = 'PEACE_SUMMIT_SIGNING';
  } else if (/\b(artillery|howitzer|howitzers|shells|spg|field\s+gun)\b/i.test(combined) && !/\bfactory\b/i.test(combined)) {
    candidate = 'HOWITZER_FIRING_BATTERY';
  } else if (/\b(warhead|launch\s+rail|subterranean|missile\s+silo|silo\s+hatch|icbm)\b/i.test(combined)) {
    candidate = 'SILO_HATCH_UNSEAL';
  } else if (/\b(carrier|battle\s+group|carrier\s+strike|shipping\s+lanes|blockade)\b/i.test(combined)) {
    candidate = 'NAVAL_CARRIER_STRIKE_GROUP';
  } else if (/\b(sam|surface[- ]to[- ]air|s-400|patriot|akash|hq-9|air\s+defense)\b/i.test(combined)) {
    candidate = 'SAM_DISH_LOCK';
  } else if (/\b(encrypted|cyber|grid\s+breach|firewall|hack|packet)\b/i.test(combined)) {
    candidate = 'CYBER_GRID_BREACH';
  } else if (/\b(command\s+cell|covert|war\s+room|situation\s+table|black\s+site)\b/i.test(combined)) {
    candidate = 'COVERT_OPS_WAR_ROOM';
  } else if (/\b(intercept|signals|comms|sigint)\b/i.test(combined)) {
    if (/\b(jet|fighter|airspace|aircraft|wing|radar)\b/i.test(combined)) {
      candidate = /\b(radar|sam)\b/i.test(combined) ? 'SAM_DISH_LOCK' : 'AIRSPACE_INTERCEPT_ESCORT';
    } else {
      candidate = 'CYBER_GRID_BREACH';
    }
  }
  if (!candidate) return null;
  return era === 'MODERN' ? candidate : applyEraGuardrails(candidate, era, combined).sceneId;
}

/**
 * Self-building scene resolver:
 * - Exact Forge ID -> Forge vignette (remapped if era !== 'MODERN')
 * - Exact valid catalog sceneId -> guarded against Era Tech Guardrails for WWI/WWII, otherwise preserved verbatim
 * - Semantic keyword match -> best era-valid tactical catalog scene
 * - Score narration against `sceneCatalog.ts` (including saved custom scenes)
 * - Otherwise compose a rich 2.5D animated scene from `sceneSpec` / keywords + `countryHardware.ts`
 *   and persist it permanently via `saveCustomSceneToLibrary` (`sustain_custom_scenes_v1`).
 */
export function resolveOrComposeBeatScene(input: {
  sceneId?: string;
  narration?: string;
  sceneSpec?: SceneSpec;
  mapSpec?: MapSpec;
  flags?: string[];
  cameraMode?: string;
  beatIndex?: number;
  era?: HistoricalEra;
}): { def: SceneDef; score: number; composedNew: boolean; guardrailNote?: string } {
  const era = input.era ?? 'MODERN';
  const normId = (input.sceneId ?? '').trim().toUpperCase().replace(/[\s-]+/g, '_');

  if (input.mapSpec) {
    const mapDef = getSceneById('VICTORY_OR_STALEMATE_MAP');
    return { def: mapDef, score: 1, composedNew: false };
  }

  if (normId && isForgeSceneId(normId)) {
    if (era !== 'MODERN') {
      const guarded = applyEraGuardrails(normId, era, input.narration ?? '');
      const remappedDef = getSceneById(guarded.sceneId);
      return {
        def: remappedDef,
        score: 1,
        composedNew: false,
        guardrailNote: guarded.reason ? `Beat ${(input.beatIndex ?? 0) + 1}: ${guarded.reason}` : undefined,
      };
    }
    return { def: getSceneById(normId), score: 1, composedNew: false };
  }

  const hasExplicitSpec = Boolean(
    input.sceneSpec &&
      (input.sceneSpec.actors?.length || input.sceneSpec.environment || input.sceneSpec.fx?.length),
  );

  // Preserve valid catalog sceneId (applying Era Guardrails first when era !== 'MODERN')
  if (normId && BY_ID.has(normId as SceneId) && (!hasExplicitSpec || isDirectPresetSceneId(normId))) {
    const guarded = applyEraGuardrails(normId, era, input.narration ?? '');
    const exact = BY_ID.get(guarded.sceneId) ?? BY_ID.get(normId as SceneId)!;
    return {
      def: exact,
      score: 1,
      composedNew: false,
      guardrailNote:
        guarded.remappedFrom && guarded.reason
          ? `Beat ${(input.beatIndex ?? 0) + 1}: ${guarded.reason} (${guarded.remappedFrom} -> ${guarded.sceneId})`
          : undefined,
    };
  }

  // Semantic narration mapping when sceneId is omitted, CUSTOM, or unrecognized (and no custom sceneSpec)
  if (!hasExplicitSpec) {
    const semanticId = inferSemanticCatalogSceneId(input.narration ?? '', normId, era);
    if (semanticId && BY_ID.has(semanticId)) {
      return { def: BY_ID.get(semanticId)!, score: 0.92, composedNew: false };
    }

    let best: SceneDef | null = null;
    let bestScore = 0;
    for (const candidate of getAllCatalogScenes()) {
      if (era !== 'MODERN' && !isSceneAllowedInEra(candidate.id, era)) continue;
      const s = scoreSceneMatch(candidate, normId, input.narration);
      if (s > bestScore) {
        bestScore = s;
        best = candidate;
      }
    }
    if (best && bestScore >= 0.6) {
      const guarded = applyEraGuardrails(best.id, era, input.narration ?? '');
      const finalDef = BY_ID.get(guarded.sceneId) ?? best;
      return { def: finalDef, score: bestScore, composedNew: false };
    }
  }

  // New sceneId OR explicit sceneSpec -> compose era-safe 2.5D scene & persist permanently
  const composed = composeCustomSceneDef({
    sceneId: normId && !BY_ID.has(normId as SceneId) ? normId : undefined,
    narration: input.narration,
    sceneSpec: input.sceneSpec,
    flags: input.flags,
    cameraMode: input.cameraMode,
    beatIndex: input.beatIndex,
    era,
  });
  saveCustomSceneToLibrary(composed);
  return { def: composed, score: 0, composedNew: true };
}

export function getSceneById(id: string, narrationOrSpec?: string | SceneSpec): SceneDef {
  const normId = id.trim().toUpperCase().replace(/[\s-]+/g, '_');
  const existing = BY_ID.get(id as SceneId) ?? BY_ID.get(normId as SceneId);
  if (existing && (typeof narrationOrSpec !== 'object' || isDirectPresetSceneId(normId))) {
    // Always honor explicit valid sceneIds rather than overriding them via keyword mismatch
    return existing;
  }

  const forgeParsed = parseForgeSceneId(id);
  if (forgeParsed) {
    const mapMeta = FORGE_MAPS.find((m) => m.id === forgeParsed.mapId);
    const unitAMeta = FORGE_UNITS.find((u) => u.id === forgeParsed.unitA);
    const unitBMeta = FORGE_UNITS.find((u) => u.id === forgeParsed.unitB);
    const forgeDef: SceneDef = {
      id: id as SceneId,
      index: 900,
      group: 'LIVE_SIM',
      label: `Forge · ${unitAMeta?.shortLabel ?? forgeParsed.unitA} vs ${unitBMeta?.shortLabel ?? forgeParsed.unitB}`,
      archetype: 'armor_mountain',
      light: forgeParsed.mapId === 'CITY_SKYLINE' ? 'night' : 'dusk',
      durationSec: 6.5,
      subtitle: `${(mapMeta?.label ?? forgeParsed.mapId).toUpperCase()} · STAGED LIVE BATTLE VIGNETTE`,
      aiHint: `Forge vignette on ${forgeParsed.mapId}: ${forgeParsed.unitA} vs ${forgeParsed.unitB}`,
      isFallback: false,
    };
    BY_ID.set(id as SceneId, forgeDef);
    return forgeDef;
  }

  // Self-compose unknown ID / mismatched narration into a permanent 2.5D animated scene
  const composed = composeCustomSceneDef({
    sceneId: normId || id,
    narration: typeof narrationOrSpec === 'string' ? narrationOrSpec : undefined,
    sceneSpec: typeof narrationOrSpec === 'object' ? narrationOrSpec : undefined,
  });
  saveCustomSceneToLibrary(composed);
  return composed;
}

export function saveCustomSceneToLibrary(def: SceneDef): void {
  BY_ID.set(def.id, def);
  const existingIdx = CUSTOM_SCENES.findIndex((x) => x.id === def.id);
  if (existingIdx >= 0) {
    CUSTOM_SCENES[existingIdx] = def;
  } else {
    CUSTOM_SCENES.push(def);
  }
  if (typeof localStorage !== 'undefined') {
    try {
      const existing = localStorage.getItem('sustain_custom_scenes_v1');
      const list: SceneDef[] = existing ? JSON.parse(existing) : [];
      const filtered = list.filter((x) => x.id !== def.id);
      filtered.push(def);
      localStorage.setItem('sustain_custom_scenes_v1', JSON.stringify(filtered));
    } catch {
      // ignore
    }
  }
}

export function isSceneId(v: string): v is SceneId {
  if (isForgeSceneId(v)) return true;
  const norm = v.trim().toUpperCase().replace(/[\s-]+/g, '_');
  const entry = BY_ID.get(v as SceneId) ?? BY_ID.get(norm as SceneId);
  return Boolean(entry && !entry.isFallback);
}

export function scenesInGroup(g: SceneGroup): SceneDef[] {
  return getAllCatalogScenes().filter((d) => d.group === g);
}
