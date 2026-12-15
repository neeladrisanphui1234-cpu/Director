import type { ArchetypeKind, LightPreset } from './sceneArchetypes';
import { FORGE_MAPS, FORGE_UNITS, type ForgeMapId, type ForgeUnitPreset, type ScenarioId } from './types';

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
  ['ARTILLERY_BATTERY_MARCH', 'MARCHES', 'marching_columns', 'dawn', 7, 'Artillery Battery', 'HOWITZER TRUCKS · ROAD MARCH', 'towed and truck-mounted artillery battery advances along the highway'],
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

if (typeof localStorage !== 'undefined') {
  try {
    const saved = localStorage.getItem('sustain_custom_scenes_v1');
    if (saved) {
      const parsed: SceneDef[] = JSON.parse(saved);
      for (const s of parsed) {
        if (!BY_ID.has(s.id)) {
          BY_ID.set(s.id, s);
        }
      }
    }
  } catch {
    // ignore
  }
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

export function getSceneById(id: string): SceneDef {
  const existing = BY_ID.get(id as SceneId);
  if (existing) return existing;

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

  const fallback: SceneDef = {
    id: id as SceneId,
    index: 999,
    group: 'LIVE_SIM',
    label: id.replace(/_/g, ' ').toUpperCase(),
    archetype: 'armor_mountain',
    light: 'night',
    durationSec: 5.5,
    subtitle: 'CUSTOM TACTICAL SCENE · SUSTAINED LIBRARY',
    aiHint: `Custom sustained scene: ${id}`,
    isFallback: true,
  };
  BY_ID.set(id as SceneId, fallback);
  return fallback;
}

export function saveCustomSceneToLibrary(def: SceneDef): void {
  BY_ID.set(def.id, def);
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
  const entry = BY_ID.get(v as SceneId);
  return Boolean(entry && !entry.isFallback);
}

export function scenesInGroup(g: SceneGroup): SceneDef[] {
  return SCENE_CATALOG.filter((d) => d.group === g);
}
