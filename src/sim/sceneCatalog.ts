import type { ArchetypeKind, LightPreset } from './sceneArchetypes';
import { isChartSceneId } from './chartRenderer';
import { resolveCountryHardware } from './countryHardware';
import { isNewspaperSceneId } from './newspaperRenderer';
import {
  FORGE_MAPS,
  FORGE_UNITS,
  type ForgeMapId,
  type ForgeUnitPreset,
  type MapSpec,
  type ScenarioId,
  type SceneEnvironmentKind,
  type SceneFxKind,
  type SceneSpec,
  type SceneSpecActor,
} from './types';

export type SceneGroup =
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
  'WAR_ROOM_TABLE_SLAM', 'EMERGENCY_CABINET_HUDDLE', 'RED_PHONE_HOTLINE', 'GENERAL_MAP_PIN_STRIKE',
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
  'SIM_NIGHT_VISION', 'SIM_DRONE_SWARM', 'SIM_NUKE_BUNKER',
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
  ['FIGHTER_WING_FLYPAST', 'MARCHES', 'air_orbital', 'day', 6, 'Fighter Wing Flypast', 'FIVE-SHIP WEDGE · CONTRAILS', 'fighter squadron flies overhead in tight five-ship formation'],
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
  ['SIM_CHOPPER_MAYDAY', 'LIVE_SIM', 'air_orbital', 'night', 5, 'Sim: Chopper Mayday', 'COCKPIT CUTAWAY · MAYDAY', 'helicopter cockpit emergency cutaway with alarms, sparks, and crash descent'],
  ['SIM_SHIP_SINKING', 'LIVE_SIM', 'naval_chokepoint', 'storm', 5, 'Sim: Ship Sinking', 'HULL BREACH · FLOODING', 'warship hull breach cutaway as seawater floods compartments under klaxons'],
  ['SIM_MEDIC_EVAC', 'LIVE_SIM', 'industry_civilian', 'dawn', 5, 'Sim: Medic Evac', 'TRAUMA TRIAGE · DUSTOFF', 'combat medic performing CPR under red smoke flares before dustoff evacuation'],
  ['SIM_TANK_CREW', 'LIVE_SIM', 'armor_mountain', 'night', 5, 'Sim: Tank Crew', '120MM BREECH · INTERIOR', 'interior tank crew cutaway slamming a 120mm shell and bracing for armor breach'],
  ['SIM_SOLDIER_ADVANCE', 'LIVE_SIM', 'spec_ops_urban', 'dusk', 5, 'Sim: Soldier Advance', 'SQUAD CUTAWAY · LIVE FIRE', 'close-up soldier advancing through tracers, reloading, and firing a burst'],
  ['SIM_SATELLITE_STRIKE', 'LIVE_SIM', 'air_orbital', 'night', 5, 'Sim: Satellite Strike', 'ORBITAL LOCK · KINETIC HIT', 'recon satellite locking crosshairs from orbit before a kinetic ground strike'],
  ['SIM_NIGHT_VISION', 'LIVE_SIM', 'spec_ops_urban', 'night', 6, 'Sim: Night Vision', 'NVG OPTICS · NIGHT ASSAULT', 'active nighttime infantry and armor clash viewed through green NVG night-vision'],
  ['SIM_DRONE_SWARM', 'LIVE_SIM', 'air_orbital', 'dusk', 6, 'Sim: Drone Swarm', 'SWARM DIVE · FLAK DEFENSE', 'kamikaze drone swarm diving through air-defense flak and SAM interceptors'],
  ['SIM_NUKE_BUNKER', 'LIVE_SIM', 'war_room_palace', 'night', 8, 'Sim: Nuke Bunker', 'STRATEGIC LAUNCH · SHOCKWAVE', '4-act nuclear launch bunker key-turn, missile ascent, reentry, and shockwave'],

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
  if (u.includes('SEA') || u.includes('NAVAL') || u.includes('CARRIER') || u.includes('SUB') || u.includes('SHIP') || u.includes('TORPEDO') || u.includes('HORMUZ') || u.includes('STRAIT')) return 'ocean';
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

export function composeCustomSceneDef(input: {
  sceneId?: string;
  narration?: string;
  sceneSpec?: SceneSpec;
  flags?: string[];
  cameraMode?: string;
  beatIndex?: number;
}): SceneDef {
  const combined = `${input.sceneId ?? ''} ${input.narration ?? ''} ${input.sceneSpec?.label ?? ''}`;
  const env = inferEnvironmentFromKeywords(combined, input.sceneSpec);
  const light = inferLightFromKeywords(combined, env, input.sceneSpec);
  const rawActors = input.sceneSpec?.actors?.length
    ? input.sceneSpec.actors
    : inferActorsFromKeywords(combined, env, input.flags);
  const actors = rawActors.map(clampActorSafeZone);
  const fx = inferFxFromKeywords(combined, env, input.sceneSpec);
  const cinematography = inferCinematographyFromKeywords(combined, env, fx, input.sceneSpec);

  const hwA = input.flags?.[0] ? resolveCountryHardware(input.flags[0]) : undefined;
  const hardwareNote = hwA && hwA.key !== 'GENERIC' ? ` · ${hwA.labels.fighter}` : '';
  const finalId = slugCustomSceneId(input.sceneId, input.narration, input.beatIndex ?? CUSTOM_SCENES.length);
  const label =
    input.sceneSpec?.label?.trim() ||
    finalId
      .replace(/^CUSTOM_/, '')
      .replace(/_/g, ' ')
      .toLowerCase()
      .replace(/\b\w/g, (ch) => ch.toUpperCase());

  const composedSpec: SceneSpec = {
    environment: env,
    light,
    actors,
    fx,
    camera: input.sceneSpec?.camera ?? input.cameraMode,
    cinematography,
    label,
    subtitle: input.sceneSpec?.subtitle,
  };

  return {
    id: finalId,
    index: 900 + CUSTOM_SCENES.length + 1,
    group: env === 'domestic' ? 'SLICE_OF_LIFE' : 'MODERN_ESCALATION',
    label,
    archetype: environmentToArchetype(env),
    light,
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
]);

function isDirectPresetSceneId(normId: string): boolean {
  return isNewspaperSceneId(normId) || isChartSceneId(normId) || DIRECT_TACTICAL_PRESET_IDS.has(normId);
}

/**
 * High-precision semantic mapper for narration / unmapped beat descriptions so tactical prompts
 * reliably land on the intended sustained scene rather than falling back to generic vehicles.
 */
export function inferSemanticCatalogSceneId(text: string, rawId?: string): SceneId | null {
  const combined = `${rawId ?? ''} ${text ?? ''}`.trim();
  if (!combined) return null;

  if (/\b(mortar|mortars|artillery\s+barrage|barrage|shelling)\b/i.test(combined)) {
    return 'MORTAR_BARRAGE_GRID';
  }
  if (/\b(artillery|howitzer|howitzers|shells|spg|field\s+gun)\b/i.test(combined) && !/\bfactory\b/i.test(combined)) {
    return 'HOWITZER_FIRING_BATTERY';
  }
  if (/\b(warhead|launch\s+rail|subterranean|missile\s+silo|silo\s+hatch|icbm)\b/i.test(combined)) {
    return 'SILO_HATCH_UNSEAL';
  }
  if (/\b(carrier|battle\s+group|carrier\s+strike|shipping\s+lanes|blockade)\b/i.test(combined)) {
    return 'NAVAL_CARRIER_STRIKE_GROUP';
  }
  if (/\b(sam|surface[- ]to[- ]air|s-400|patriot|akash|hq-9|air\s+defense)\b/i.test(combined)) {
    return 'SAM_DISH_LOCK';
  }
  if (/\b(encrypted|cyber|grid\s+breach|firewall|hack|packet)\b/i.test(combined)) {
    return 'CYBER_GRID_BREACH';
  }
  if (/\b(command\s+cell|covert|war\s+room|situation\s+table|black\s+site)\b/i.test(combined)) {
    return 'COVERT_OPS_WAR_ROOM';
  }
  if (/\b(intercept|signals|comms|sigint)\b/i.test(combined)) {
    if (/\b(jet|fighter|airspace|aircraft|wing|radar)\b/i.test(combined)) {
      return /\b(radar|sam)\b/i.test(combined) ? 'SAM_DISH_LOCK' : 'AIRSPACE_INTERCEPT_ESCORT';
    }
    return 'CYBER_GRID_BREACH';
  }
  return null;
}

/**
 * Self-building scene resolver:
 * - Exact Forge ID -> Forge vignette
 * - Exact valid catalog sceneId (without custom sceneSpec override) -> preserve verbatim, never silently override!
 * - Semantic keyword match -> best tactical catalog scene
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
}): { def: SceneDef; score: number; composedNew: boolean } {
  const normId = (input.sceneId ?? '').trim().toUpperCase().replace(/[\s-]+/g, '_');

  if (input.mapSpec) {
    const mapDef = getSceneById('VICTORY_OR_STALEMATE_MAP');
    return { def: mapDef, score: 1, composedNew: false };
  }

  if (normId && isForgeSceneId(normId)) {
    return { def: getSceneById(normId), score: 1, composedNew: false };
  }

  const hasExplicitSpec = Boolean(
    input.sceneSpec &&
      (input.sceneSpec.actors?.length || input.sceneSpec.environment || input.sceneSpec.fx?.length),
  );

  // Never silently override a valid existing sceneId from the catalog when no custom sceneSpec is given
  if (normId && BY_ID.has(normId as SceneId) && !hasExplicitSpec) {
    const exact = BY_ID.get(normId as SceneId)!;
    return { def: exact, score: 1, composedNew: false };
  }

  // Semantic narration mapping when sceneId is omitted, CUSTOM, or unrecognized (and no custom sceneSpec)
  if (!hasExplicitSpec) {
    const semanticId = inferSemanticCatalogSceneId(input.narration ?? '', normId);
    if (semanticId && BY_ID.has(semanticId)) {
      return { def: BY_ID.get(semanticId)!, score: 0.92, composedNew: false };
    }

    let best: SceneDef | null = null;
    let bestScore = 0;
    for (const candidate of getAllCatalogScenes()) {
      const s = scoreSceneMatch(candidate, normId, input.narration);
      if (s > bestScore) {
        bestScore = s;
        best = candidate;
      }
    }
    if (best && bestScore >= 0.6) {
      return { def: best, score: bestScore, composedNew: false };
    }
  }

  // New sceneId OR explicit sceneSpec -> compose 2.5D scene & persist permanently
  const composed = composeCustomSceneDef({
    sceneId: normId && !BY_ID.has(normId as SceneId) ? normId : undefined,
    narration: input.narration,
    sceneSpec: input.sceneSpec,
    flags: input.flags,
    cameraMode: input.cameraMode,
    beatIndex: input.beatIndex,
  });
  saveCustomSceneToLibrary(composed);
  return { def: composed, score: 0, composedNew: true };
}

export function getSceneById(id: string, narrationOrSpec?: string | SceneSpec): SceneDef {
  const normId = id.trim().toUpperCase().replace(/[\s-]+/g, '_');
  const existing = BY_ID.get(id as SceneId) ?? BY_ID.get(normId as SceneId);
  if (existing && typeof narrationOrSpec !== 'object') {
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
