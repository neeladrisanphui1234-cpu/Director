import type { ArchetypeKind, LightPreset } from './sceneArchetypes';
import { isChartSceneId } from './chartRenderer';
import { resolveCountryHardware } from './countryHardware';
import { isNewspaperSceneId } from './newspaperRenderer';
import { isExpansion100SceneId, isOrbit360ViewId, getExpansionMeta, getOrbit360Meta } from './scenes/expansionRegistry';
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
  // HOI4 × Vox Real-Country Maps (v31, 30 reusable styles)
  'VOX_CHOKEPOINT_PINCH', 'VOX_RANGE_RINGS_RADAR', 'VOX_SUBSEA_CABLE_MAP', 'VOX_SANCTIONS_BLOCKADE_ARC', 'VOX_SHIPPING_REROUTE_COMPARE', 'VOX_PIPELINE_ENERGY_CORRIDOR', 'VOX_ALLIANCE_COALITION_SWEEP', 'VOX_DUAL_AXIS_PINCER_MAP', 'VOX_SATELLITE_GROUND_TRACK', 'VOX_TIMEZONE_CRISIS_RIPPLE', 'HOI4_BLITZ_FRONT_PUSH', 'HOI4_ENCIRCLEMENT_POCKET', 'HOI4_AMPHIBIOUS_INVASION', 'HOI4_AIR_SUPERIORITY_ZONES', 'HOI4_SUPPLY_HUB_BOTTLENECK', 'HOI4_FORTIFIED_MAGINOT_LINE', 'HOI4_PARATROOPER_AIRDROP_NET', 'HOI4_NAVAL_CONVOY_RAIDING', 'HOI4_BORDER_ESCALATION_ZOOM', 'HOI4_NUCLEAR_TRIAD_DISPERSAL', 'HOI4_PROXY_THEATER_OVERLAY', 'HOI4_MOUNTAIN_PASS_SIEGE', 'HOI4_ARCTIC_POLAR_CORRIDOR', 'HOI4_ISLAND_HOPPING_CHAIN', 'HOI4_DEFENSE_IN_DEPTH_BELTS', 'HOI4_DIPLOMATIC_ANNEX_FLIP', 'HOI4_EMBARGO_RING_GLOBAL', 'HOI4_RECON_SAT_GRID_SWEEP', 'HOI4_COUNTER_OFFENSIVE_TURN', 'HOI4_CEASEFIRE_DMZ_FREEZE',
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

  // Full Expansion Library (150 + 200 PASS3 + 12 Three.js 360° Views — v32)
  'STRAIT_LOCKDOWN_ARC', 'SUBSEA_FIBER_MAP_CUT', 'PIPELINE_VALVE_SHUTOFF', 'BORDER_RIVER_CROSSING', 'SANCTIONS_RING_STAMP', 'CANAL_CONGESTION_QUEUE', 'EEZ_RADAR_EXCLUSION', 'ISLAND_AIRSTRIP_BUILD', 'REFINERY_FLARE_TELEMETRY', 'SOVEREIGN_DEBT_GAUGE', 'EUV_MIRROR_BOUNCE_PATH', 'CLEANROOM_WAFER_LIFT', 'HYPERSCALE_GRID_SURGE', 'COOLING_TOWER_THERMAL', 'ORBITAL_DEBRIS_SHELL', 'SAT_CONSTELLATION_MESH', 'GROUND_STATION_UPLINK', 'FIBER_LANDING_VAULT', 'GIGAFACTORY_CELL_FLOW', 'RARE_EARTH_SMELTER_FLOW', 'DIESEL_SUB_THERMOCLINE', 'SONAR_CONVERGENCE_ZONE', 'MISSILE_BOAT_WOLFPACK', 'HARBOR_DEPOT_THERMAL_MAP', 'SEA_MINEFIELD_DRIFT_LANE', 'ANTISHIP_SEEKER_LOCK', 'DRYDOCK_CARRIER_REFIT', 'HOVERCRAFT_BEACH_VECTOR', 'ACOUSTIC_BUOY_BARRIER', 'ARCTIC_ICEBREAKER_ROUTE', 'NIGHT_AIRLIFT_CORRIDOR', 'PARATROOPER_DROP_ZONE', 'SAT_REVISIT_CLOCK', 'SAM_AMBUSH_ENVELOPE', 'STEALTH_RCS_POLAR', 'FLARE_DECOY_SPREAD', 'BUNKER_BUSTER_DEPTH', 'AWACS_ORBIT_BUBBLE', 'DRONE_SWARM_RELAY_MESH', 'TANKER_BOOM_TRANSFER', 'SEISMIC_WAVEFORM_SPIKE', 'TEST_SHAFT_SEAL_RIG', 'EMBASSY_SWEEP_GRID', 'BACKCHANNEL_LINK_MAP', 'HOTLINE_SIGNAL_PULSE', 'WAR_ROOM_STATUS_FLIP', 'CIPHER_TRAFFIC_BURST', 'BLACK_TARMAC_ARRIVAL', 'RADAR_BLACKOUT_GAP', 'UN_COUNCIL_VOTE_TALLY', 'PORT_CRANE_QUEUE_MAP', 'RAIL_GAUGE_BREAKPOINT', 'CONTAINER_THROUGHPUT_BAR', 'WAR_INSURANCE_SPIKE', 'LNG_TANKER_REROUTE', 'STRATEGIC_RESERVE_GAUGE', 'CURRENCY_SLIDE_BOARD', 'CHIP_LEAD_TIME_COUNTER', 'COST_EXCHANGE_RATIO', 'WARTIME_FACTORY_SHIFT', 'AIRLIFT_BRIDGE_CLOCK', 'DESERT_PINCER_VECTORS', 'MOUNTAIN_PASS_CUTOFF', 'COASTAL_BUNKER_SECTOR', 'NAVAL_BLOCKADE_ARC', 'RADAR_CHAIN_OVERLAP', 'ARTILLERY_CREEP_GRID', 'BORDER_FENCE_STANDOFF', 'CEASEFIRE_BUFFER_ZONE', 'CARRIER_PIVOT_TURN', 'GPS_SPOOF_DRIFT_RING', 'SCADA_GRID_BLACKOUT', 'BGP_ROUTE_HIJACK', 'RADAR_JAMMING_LOBE', 'DDOS_PACKET_FLOOD', 'ZERO_DAY_EXPLOIT_CHAIN', 'DRONE_LINK_HIJACK', 'CELL_TOWER_STINGRAY', 'REPEATER_TAP_NODE', 'AIRGAP_BRIDGE_BREACH', 'LNG_TERMINAL_THROTTLE', 'ENRICHMENT_CASCADE_FLOW', 'SOLAR_DESERT_DC_LINE', 'HYDRO_DAM_DRAWDOWN', 'LITHIUM_BRINE_MAP', 'FERTILIZER_CHOKE_BAR', 'OIL_SHOCK_SPIKE_CURVE', 'COAL_STOCKPILE_DAYS', 'NEON_GAS_SUPPLY_ARC', 'DESALINATION_OUTAGE', 'HYPERSONIC_GLIDE_ARC', 'DIRECTED_ENERGY_BEAM', 'LOYAL_WINGMAN_SWARM', 'MICRO_REACTOR_POD', 'SEABED_GLIDER_PATROL', 'RAILGUN_CAPACITOR_DUMP', 'QKD_OPTICAL_LINK', 'AI_TARGET_FUSION_NODE', 'MICROWAVE_CUAS_DOME', 'SPACEPLANE_REENTRY_ARC', 'CUSTOMS_XRAY_SCAN', 'PALLET_CRATE_SWAP', 'STS_GHOST_TRANSFER', 'SHELL_BANK_HOP', 'BADGE_CLONE_ACCESS', 'CHIP_LASER_REMARK', 'CONTAINER_SEAL_TAMPER', 'DIPLOMATIC_POUCH_ROUTE', 'WAREHOUSE_BLINDSPOT_CAM', 'BORDER_TUNNEL_PROFILE', 'DSRV_RESCUE_DOCK', 'DECOMPRESSION_CHAMBER', 'ROV_CLAW_SALVAGE', 'CRUSH_DEPTH_GAUGE', 'EMERGENCY_BALLAST_BLOW', 'DISTRESS_PING_BEACON', 'SEABED_WRECK_SONAR', 'UMBILICAL_LINE_CUT', 'SUB_ESCAPE_TRUNK', 'SALVAGE_LIFT_BARGE', 'FUEL_PUMP_PRICE_FLIP', 'EMPTY_SHELF_INDEX', 'BLACKOUT_CITY_BLOCKS', 'HOSPITAL_GEN_TIMER', 'AIRPORT_CANCEL_BOARD', 'MARKET_HALT_BELL', 'FUEL_QUEUE_AERIAL', 'PORT_STRIKE_FREEZE', 'EMERGENCY_CELL_ALERT', 'FX_EXCHANGE_RUSH', 'SABOT_ARMOR_PENETRATION', 'ERA_BLAST_DEFLECT', 'GLIDE_BOMB_WING_POP', 'RADAR_HORIZON_DIP', 'PHASED_ARRAY_STEER', 'TORPEDO_CAVITATION_TRAIL', 'CHAFF_DECOY_BLOOM', 'SONIC_BOOM_CONE', 'CONCRETE_SHOCK_WAVE', 'THERMAL_SEEKER_LOCK', 'STAGE_SEP_PLUME', 'BOOSTER_BARGE_LANDING', 'ORBIT_PLANE_CHANGE', 'LASER_ISL_BEAM', 'SOLAR_FLARE_STORM', 'GPU_IMMERSION_TANK', 'RACK_THERMAL_HOTSPOT', 'CABLE_SHIP_WINCH', 'ATOMIC_CLOCK_DRIFT', 'LAGRANGE_RELAY_ORBIT', 'CIN_SILO_MONOLITH_OPEN', 'CIN_CARRIER_BOW_EMERGENCE', 'CIN_RADAR_DOME_STORM', 'CIN_SUB_CONNING_BREAK', 'CIN_MISSILE_FOREST_DAWN', 'CIN_REACTOR_COOLING_MIST', 'CIN_BUNKER_BLAST_DOOR_PART', 'CIN_SAT_SHADOW_ECLIPSE', 'CIN_CHIP_WAFER_MONOLITH', 'CIN_WAR_ROOM_TABLE_IGNITE', 'CIN_ULTIMATUM_CLOCK_WALL', 'CIN_TREATY_PEN_FREEZE', 'CIN_EMBASSY_CONVOY_NIGHT', 'CIN_HOTLINE_RED_PULSE', 'CIN_SUMMIT_FLAG_STANDOFF', 'CIN_EXPULSION_SEAL_SLAM', 'CIN_SANCTION_LEDGER_DROP', 'CIN_CEASEFIRE_PEN_DRAFT', 'CIN_EMERGENCY_UN_GAVEL', 'CIN_BACKCHANNEL_DEAD_DROP', 'CIN_PERISCOPE_RISE_BREAK', 'CIN_BALLAST_BLOW_STREAM', 'CIN_TORPEDO_TUBE_FLOOD', 'CIN_SONAR_WATERFALL_PING', 'CIN_CONTROL_ROOM_REDLIGHT', 'CIN_THERMOCLINE_DIVE_SLOPE', 'CIN_PROPULSOR_CAVITATION', 'CIN_ESCAPE_TRUNK_HATCH', 'CIN_ICE_KEEL_CLEARANCE', 'CIN_ULTRA_LOW_FREQ_ARRAY', 'CIN_HMCS_OFF_BORESIGHT', 'CIN_AFTERBURNER_DIAMONDS', 'CIN_BVR_MAR_ZONE_RING', 'CIN_FLARE_SPREAD_CURTAIN', 'CIN_SUPERSONIC_VAPOR_CONE', 'CIN_CANOPY_EJECTION_PULL', 'CIN_TANKER_DROGUE_LOCK', 'CIN_TERRAIN_FOLLOW_RADAR', 'CIN_AWACS_DATA_LINK_FAN', 'CIN_STEALTH_BAY_SNAP_OPEN', 'CIN_HOWITZER_RECOIL_SNAP', 'CIN_COUNTER_BATTERY_ARC', 'CIN_SHELL_CASING_PYRAMID', 'CIN_TRENCH_PERISCOPE_SLIT', 'CIN_PRECISION_GLIDE_FIN', 'CIN_BARRAGE_CREEP_GRID', 'CIN_BREECH_BLOCK_SLAM', 'CIN_SIEGE_CRATER_CONTOURS', 'CIN_DRONE_SPOTTER_CORRECTION', 'CIN_SHOOT_AND_SCOOT_VECTOR', 'CIN_EUV_TIN_DROP_PLASMA', 'CIN_BRAGG_MIRROR_BOUNCE', 'CIN_WAFER_FOUP_ROBOT_RAIL', 'CIN_LITHO_RETICLE_SCAN', 'CIN_DIE_DICING_BLADE_PASS', 'CIN_TSV_STACK_ELEVATION', 'CIN_ULTRA_PURE_WATER_LOOP', 'CIN_CLEANROOM_ISO1_AIRFLOW', 'CIN_PACKAGING_INTERPOSER', 'CIN_YIELD_MAP_DEFECT_SWEEP', 'CIN_LIQUID_COOLING_AISLE', 'CIN_GPU_RACK_THERMAL_WALL', 'CIN_NVLINK_OPTICAL_SPINE', 'CIN_TRANSFORMER_ATTENTION', 'CIN_SUBSTATION_STEPDOWN_BAY', 'CIN_CHECKPOINT_SYNC_PULSE', 'CIN_HBM_BANDWIDTH_THROTTLE', 'CIN_CLUSTER_OUTAGE_CASCADE', 'CIN_INFERENCE_LATENCY_RACE', 'CIN_DATACENTER_POWER_FENCE', 'CIN_SAR_CLOUD_PIERCE_BEAM', 'CIN_OPTICAL_ZOOM_REENTRY', 'CIN_LASER_CROSSLINK_MESH', 'CIN_LEO_SUN_SYNC_PASS', 'CIN_ASAT_INTERCEPT_NODE', 'CIN_DEBRIS_CLOUD_SHELL', 'CIN_RADAR_CALIBRATION_TARP', 'CIN_GROUND_DISH_AZIMUTH', 'CIN_GPS_ATOMIC_CLOCK_DRIFT', 'CIN_SIGNAL_GEOLOCATION_TDOA', 'CIN_TRANSFORMER_ARC_FLASH', 'CIN_HYDRO_SPILLWAY_SURGE', 'CIN_CENTRIFUGE_CASCADE_HALL', 'CIN_GRID_FREQ_DIP_ALARM', 'CIN_LNG_TERMINAL_FLARE', 'CIN_PIPELAY_BARGE_STERN', 'CIN_SOLAR_FARM_HAIL_SHADOW', 'CIN_BLACK_START_GENERATOR', 'CIN_BATTERY_MEGA_PACK_WALL', 'CIN_REFINERY_CRACKING_TOWER', 'CIN_BRIDGE_RADAR_WATCH', 'CIN_TUG_ESCORT_TOWLINE', 'CIN_MINESWEEPER_PARAVANE', 'CIN_ILLUMINATION_FLARE_SEA', 'CIN_AIS_TRANSPONDER_DROP', 'CIN_FAST_ATTACK_WAKE_FAN', 'CIN_STRAIT_CHOKE_CROSSING', 'CIN_CARGO_MANIFEST_AUDIT', 'CIN_ANCHORAGE_WAITING_RING', 'CIN_COASTAL_BATTERY_SHUTTER', 'CIN_NVG_RIDGE_CREST_LINE', 'CIN_THERMAL_SENTRY_SCAN', 'CIN_FAST_ROPE_DROP_SHAFT', 'CIN_IR_STROBE_BEACON_PULSE', 'CIN_URBAN_CORNER_PIE_ARC', 'CIN_BREACH_CHARGE_SHOCK', 'CIN_DRONE_WINDOW_RECON', 'CIN_OVERWATCH_RETICLE_WIND', 'CIN_SIGNAL_FLARE_EXTRACTION', 'CIN_RADIO_SQUELCH_SILENCE', 'CIN_SILO_LID_RETRACT_GRIND', 'CIN_LOX_BOILOFF_CURTAIN', 'CIN_UMBILICAL_SNAP_RELEASE', 'CIN_COLD_LAUNCH_POP_IGNITE', 'CIN_FLAME_TRENCH_EXHAUST', 'CIN_GYRO_GIMBAL_SPINUP', 'CIN_STAGE_SEP_RING_FLASH', 'CIN_MIRV_BUS_DISPENSE_ARC', 'CIN_REENTRY_PLASMA_SHEATH', 'CIN_LAUNCH_KEY_DUAL_TURN', 'CIN_SWIFT_NODE_DISCONNECT', 'CIN_GOLD_VAULT_PALLET_STACK', 'CIN_BOND_YIELD_CLIFF_DROP', 'CIN_DARK_POOL_LEDGER_FLOW', 'CIN_INSURANCE_P_AND_I_PULL', 'CIN_FX_RESERVE_FREEZE_LOCK', 'CIN_COMMODITY_SPREAD_SPLIT', 'CIN_CHIP_EXPORT_LIST_ADD', 'CIN_CONTAINER_REPRICE_SPIKE', 'CIN_SWAP_LINE_RESCUE_LINK', 'CIN_TELETYPE_CRISIS_PRINT', 'CIN_GLASS_PLOT_BOARD_MARK', 'CIN_BUNKER_ROTARY_PHONE', 'CIN_MAP_PIN_FRONT_ADVANCE', 'CIN_RECON_FILM_CANISTER', 'CIN_SONOBUOY_CHAIN_DEPLOY', 'CIN_RADAR_WALL_CHAIN_HOME', 'CIN_ARCHIVE_MICROFICHE_ZOOM', 'CIN_BERLIN_CHECKPOINT_LAMP', 'CIN_AIRLIFT_CORRIDOR_STREAM', 'CIN_RAIL_FLATCAR_ARMOR', 'CIN_BRIDGE_TONNAGE_LIMIT', 'CIN_FUEL_BLADDER_DEPOT_GRID', 'CIN_AMMO_PALLET_CONVEYOR', 'CIN_ICE_ROAD_SHEAR_CRACK', 'CIN_PORT_CRANE_GANTRY_LINE', 'CIN_AIRDROP_PALLET_CHUTES', 'CIN_REPAIR_DEPOT_WELD_ARC', 'CIN_SPARE_PARTS_LEAD_CLOCK', 'CIN_DUAL_GAUGE_BOGIE_SWAP', 'CIN_AIRLOCK_NEG_PRESSURE', 'CIN_HEPA_FILTER_FLOW_WALL', 'CIN_SEALED_CRYO_CANISTER', 'CIN_THERMAL_GATE_SCAN_ROW', 'CIN_DECON_MIST_CHAMBER', 'CIN_CENTRIFUGE_ROTOR_SPIN', 'CIN_BIOSAFETY_STATUS_FLIP', 'CIN_PCR_AMPLIFICATION_CURVE', 'CIN_LAB_SUPPLY_COLD_CHAIN', 'CIN_QUARANTINE_RING_MAP', 'CIN_CRYOSTAT_GOLD_TIER', 'CIN_FIBER_OPTIC_MICRO_TAP', 'CIN_FARADAY_SHIELD_CHAMBER', 'CIN_LATTICE_CRYPTO_GRID', 'CIN_KEY_ROTATION_COUNTDOWN', 'CIN_TEMPEST_RF_LEAK_TRACE', 'CIN_AIRGAP_USB_DROP_ALERT', 'CIN_QUBIT_COHERENCE_DECAY', 'CIN_HARDWARE_HSM_TAMPER', 'CIN_BOTNET_C2_NODE_SWARM', 'CIN_MOUNTAIN_HANGAR_CAVE', 'CIN_CARRIER_DECK_ELEVATOR', 'CIN_SUB_PEN_CONCRETE_ROOF', 'CIN_COMMAND_SPRING_FLOOR', 'CIN_DEEP_SHAFT_ELEVATOR', 'CIN_DAM_TURBINE_HALL_CUT', 'CIN_DRY_DOCK_CAISSON_DRAIN', 'CIN_HARDENED_FUEL_CAVERN', 'CIN_RAIL_TUNNEL_MISSILE_BAY', 'CIN_OVER_HORIZON_ARRAY_WALL', 'CIN_HIMALAYAN_WHITEOUT_PASS', 'CIN_MONSOON_MUD_CONVOY', 'CIN_DESERT_HABOOB_WALL', 'CIN_ARCTIC_SEA_ICE_SHEAR', 'CIN_HIGH_ALT_OXYGEN_DROP', 'CIN_VOLCANIC_ASH_NOFLY', 'CIN_STORM_SURGE_PORT_BREACH', 'CIN_PERMAFROST_RUNWAY_SAG', 'CIN_GLACIER_CREVASSE_LINE', 'CIN_FOG_BANK_OPTIC_BLIND', 'CIN_ZOOM_OUT_WORLD_SILENCE', 'CIN_CLASSIFIED_FOLDER_SLAM', 'CIN_UNANSWERED_RADAR_BLIP', 'CIN_SPLIT_OUTCOME_FORK', 'CIN_POWER_DOWN_BLACKOUT', 'CIN_LOOP_CLOCK_RESET', 'CIN_SINGLE_TRACE_REMAIN', 'CIN_HORIZON_SHADOW_ARRIVE', 'CIN_RETICLE_SHIFT_NEXT', 'CIN_SEISMIC_AFTERSHOCK_ECHO', 'ORBIT360_SUPERTANKER_WIREFRAME', 'ORBIT360_DESTROYER_VLS_DECK', 'ORBIT360_QUADCOPTER_SWARM', 'ORBIT360_DIRECTED_ENERGY_LASER', 'ORBIT360_EARTH_CHOKEPOINT_GLOBE', 'ORBIT360_STRAIT_CORRIDOR_FLYBY', 'ORBIT360_MISSILE_BOAT_PACK', 'ORBIT360_STEALTH_FIGHTER_RCS', 'ORBIT360_NUCLEAR_SUB_HULL', 'ORBIT360_MAIN_BATTLE_TANK', 'ORBIT360_RECON_SATELLITE_PASS', 'ORBIT360_UNDERGROUND_TEST_SHAFT',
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
  // HOI4 × Vox Real-Country Strategic Maps (v31)
  ['VOX_CHOKEPOINT_PINCH', 'WAR_ROOMS', 'aftermath_map', 'night', 6, 'Vox Chokepoint Pinch', 'STRAIT LOCK · WIDTH TELEMETRY', 'real strait zoom with HOI4 faction coastlines and lane pinch rings'],
  ['VOX_RANGE_RINGS_RADAR', 'WAR_ROOMS', 'aftermath_map', 'night', 6, 'Vox Range Rings', 'GEODESIC ARCS · 500-3000 KM', 'concentric geodesic missile reach rings from glowing capital node'],
  ['VOX_SUBSEA_CABLE_MAP', 'WAR_ROOMS', 'aftermath_map', 'night', 6, 'Vox Subsea Cable Cut', 'OCEAN FIBER · SEVERED LINK', 'undersea fiber-optic arteries with flashing cable break point'],
  ['VOX_SANCTIONS_BLOCKADE_ARC', 'WAR_ROOMS', 'aftermath_map', 'night', 6, 'Vox Maritime Blockade', 'NAVAL CORDON · AIS QUEUE', 'dashed blockade ring around real coastline with stalled ship counters'],
  ['VOX_SHIPPING_REROUTE_COMPARE', 'WAR_ROOMS', 'aftermath_map', 'night', 6, 'Vox Shipping Reroute', 'BLOCKED VS DETOUR · +6500 KM', 'blocked direct red lane contrasted with active amber detour'],
  ['VOX_PIPELINE_ENERGY_CORRIDOR', 'WAR_ROOMS', 'aftermath_map', 'night', 6, 'Vox Pipeline Corridor', 'ENERGY FLOW · VALVE CHOKE', 'multi-country land/sea energy corridor with animated flow pulses'],
  ['VOX_ALLIANCE_COALITION_SWEEP', 'WAR_ROOMS', 'aftermath_map', 'night', 6, 'Vox Coalition Sweep', 'BLOC EXPANSION · LIVE COUNT', 'real country polygons lighting sequentially inside coalition wave'],
  ['VOX_DUAL_AXIS_PINCER_MAP', 'WAR_ROOMS', 'aftermath_map', 'night', 6, 'Vox Dual Axis Pincer', 'TWO-FRONT PUSH · CONVERGE', 'simultaneous two-axis offensive arrows converging onto strategic city'],
  ['VOX_SATELLITE_GROUND_TRACK', 'WAR_ROOMS', 'aftermath_map', 'night', 6, 'Vox Orbital Pass Map', 'LEO SWATH · 90 MIN REVISIT', 'sinusoidal satellite ground track with live imaging cone'],
  ['VOX_TIMEZONE_CRISIS_RIPPLE', 'WAR_ROOMS', 'aftermath_map', 'night', 6, 'Vox Crisis Ripple', 'EPICENTER · REGIONAL SHOCK', 'expanding concentric shockwave rings across neighboring nations'],
  ['HOI4_BLITZ_FRONT_PUSH', 'WAR_ROOMS', 'aftermath_map', 'night', 6, 'HOI4 Frontline Push', 'BATTLE PLAN · ARMOR BREAK', 'shifting frontline border with thick feathered armored arrow and NATO counters'],
  ['HOI4_ENCIRCLEMENT_POCKET', 'WAR_ROOMS', 'aftermath_map', 'night', 6, 'HOI4 Pocket Encircle', 'PINCER TRAP · SUPPLY CUT', 'dual curved battle-plan arrows closing hatched encirclement pocket'],
  ['HOI4_AMPHIBIOUS_INVASION', 'WAR_ROOMS', 'aftermath_map', 'night', 6, 'HOI4 Beachhead Landing', 'SEA ASSAULT · PORT SEIZE', 'sea-lane assault arrows launching from naval fleet counter onto coast'],
  ['HOI4_AIR_SUPERIORITY_ZONES', 'WAR_ROOMS', 'aftermath_map', 'night', 6, 'HOI4 Air Zone Control', 'FIGHTER SCREEN · INTERCEPT', 'contested diagonal hatched air-zone polygon with patrolling wing counters'],
  ['HOI4_SUPPLY_HUB_BOTTLENECK', 'WAR_ROOMS', 'aftermath_map', 'night', 6, 'HOI4 Supply Network', 'RAIL HUB · ATTRITION ZONE', 'supply lines linking real logistics hubs with flashing red bottleneck'],
  ['HOI4_FORTIFIED_MAGINOT_LINE', 'WAR_ROOMS', 'aftermath_map', 'night', 6, 'HOI4 Bunker Line', 'FORTIFIED BORDER · STANDOFF', 'bastion fort pips lining real border polygon facing armored push'],
  ['HOI4_PARATROOPER_AIRDROP_NET', 'WAR_ROOMS', 'aftermath_map', 'night', 6, 'HOI4 Airborne Drop', 'VERTICAL ENVELOP · BRIDGEHEAD', 'curved airlift arcs dropping paratrooper NATO counters behind enemy front'],
  ['HOI4_NAVAL_CONVOY_RAIDING', 'WAR_ROOMS', 'aftermath_map', 'night', 6, 'HOI4 Convoy Raiding', 'SUB WOLFPACK · SEA LANE', 'submarine counters intercepting merchant shipping arcs in dark ocean'],
  ['HOI4_BORDER_ESCALATION_ZOOM', 'WAR_ROOMS', 'aftermath_map', 'night', 6, 'HOI4 Border Clash Zoom', 'DISPUTED LINE · HOT SECTOR', 'tight camera push into real disputed border with armor/infantry counters'],
  ['HOI4_NUCLEAR_TRIAD_DISPERSAL', 'WAR_ROOMS', 'aftermath_map', 'night', 6, 'HOI4 Triad Coverage', 'ICBM + SSBN · SECOND STRIKE', 'intercontinental launch arcs uniting silo, sub, and bomber counters'],
  ['HOI4_PROXY_THEATER_OVERLAY', 'WAR_ROOMS', 'aftermath_map', 'night', 6, 'HOI4 Proxy Theater', 'MULTI-FACTION · HOTSPOTS', 'three-way faction color fills across neighboring states with active flares'],
  ['HOI4_MOUNTAIN_PASS_SIEGE', 'WAR_ROOMS', 'aftermath_map', 'night', 6, 'HOI4 Mountain Pass', 'HIGH ALTITUDE · CHOKE HOLD', 'tight Himalayan/Alpine corridor with opposing infantry counters'],
  ['HOI4_ARCTIC_POLAR_CORRIDOR', 'WAR_ROOMS', 'aftermath_map', 'night', 6, 'HOI4 Polar Route', 'ICEBREAKER LANE · SHORTCUT', 'high-latitude maritime shortcut linking opposing northern coasts'],
  ['HOI4_ISLAND_HOPPING_CHAIN', 'WAR_ROOMS', 'aftermath_map', 'night', 6, 'HOI4 Island Hopping', 'PACIFIC CHAIN · AIRFIELD HOP', 'sequential numbered capture hops across real archipelago coastlines'],
  ['HOI4_DEFENSE_IN_DEPTH_BELTS', 'WAR_ROOMS', 'aftermath_map', 'night', 6, 'HOI4 Defense Belts', '3-LINE TRENCH · ATTRITION', 'stacked defensive arc belts absorbing incoming battle-plan thrust'],
  ['HOI4_DIPLOMATIC_ANNEX_FLIP', 'WAR_ROOMS', 'aftermath_map', 'night', 6, 'HOI4 Territory Flip', 'BORDER SHIFT · CONTROL', 'animated country polygon color transition with pulsing border glow'],
  ['HOI4_EMBARGO_RING_GLOBAL', 'WAR_ROOMS', 'aftermath_map', 'night', 6, 'HOI4 Global Embargo', 'TRADE WALL · ISOLATION', 'global real-world coalition tinting isolating one target nation polygon'],
  ['HOI4_RECON_SAT_GRID_SWEEP', 'WAR_ROOMS', 'aftermath_map', 'night', 6, 'HOI4 Recon Grid Sweep', 'SAR OVERPASS · TARGET LOCK', 'sweeping orbital radar swath illuminating military hubs inside target state'],
  ['HOI4_COUNTER_OFFENSIVE_TURN', 'WAR_ROOMS', 'aftermath_map', 'night', 6, 'HOI4 Counter Offensive', 'LINE BREAK · RECAPTURE', 'stalled red thrust reversing into bold cyan counter-attack arrow'],
  ['HOI4_CEASEFIRE_DMZ_FREEZE', 'WAR_ROOMS', 'aftermath_map', 'night', 6, 'HOI4 DMZ Freeze Line', 'TRUCE BUFFER · 4 KM ZONE', 'frozen opposing frontlines separated by hatched amber buffer corridor'],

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
  // Full Expansion Library (150 + 200 PASS3 + 12 Three.js 360° Views — v32)
  ['STRAIT_LOCKDOWN_ARC', 'WAR_ROOMS', 'war_room_palace', 'night', 5, 'Strait Lockdown Arc', 'GEOPOLITICS CHOKEPOINTS · PASS3', 'Narrow maritime choke point with amber exclusion arc & live vessel counter'],
  ['SUBSEA_FIBER_MAP_CUT', 'WAR_ROOMS', 'war_room_palace', 'night', 5, 'Subsea Fiber Map Cut', 'GEOPOLITICS CHOKEPOINTS · PASS3', 'Dual seabed cable trunk map with red fault pulse & reroute latency bar'],
  ['PIPELINE_VALVE_SHUTOFF', 'WAR_ROOMS', 'war_room_palace', 'night', 5, 'Pipeline Valve Shutoff', 'GEOPOLITICS CHOKEPOINTS · PASS3', 'Cross-border pipeline schematic with pressure gauge drop & shutoff stamp'],
  ['BORDER_RIVER_CROSSING', 'WAR_ROOMS', 'war_room_palace', 'night', 5, 'Border River Crossing', 'GEOPOLITICS CHOKEPOINTS · PASS3', 'Top-down river bend with dashed control line & bridge range brackets'],
  ['SANCTIONS_RING_STAMP', 'WAR_ROOMS', 'war_room_palace', 'night', 5, 'Sanctions Ring Stamp', 'GEOPOLITICS CHOKEPOINTS · PASS3', 'Target node surrounded by multi-flag embargo rings & animated stamp'],
  ['CANAL_CONGESTION_QUEUE', 'WAR_ROOMS', 'war_room_palace', 'night', 5, 'Canal Congestion Queue', 'GEOPOLITICS CHOKEPOINTS · PASS3', 'Canal throat map showing queued ship markers & daily trade-loss ticker'],
  ['EEZ_RADAR_EXCLUSION', 'WAR_ROOMS', 'war_room_palace', 'night', 5, 'Eez Radar Exclusion', 'GEOPOLITICS CHOKEPOINTS · PASS3', 'Concentric 200nm EEZ boundary sweep with live intercept vectors'],
  ['ISLAND_AIRSTRIP_BUILD', 'WAR_ROOMS', 'war_room_palace', 'night', 5, 'Island Airstrip Build', 'GEOPOLITICS CHOKEPOINTS · PASS3', 'Before/after runway extension vector over dark ocean plate'],
  ['REFINERY_FLARE_TELEMETRY', 'WAR_ROOMS', 'war_room_palace', 'night', 5, 'Refinery Flare Telemetry', 'GEOPOLITICS CHOKEPOINTS · PASS3', 'Dark tank farm silhouette with amber heat-index bars & barrel counter'],
  ['SOVEREIGN_DEBT_GAUGE', 'WAR_ROOMS', 'war_room_palace', 'night', 5, 'Sovereign Debt Gauge', 'GEOPOLITICS CHOKEPOINTS · PASS3', 'Debt-to-GDP stress dial crossing red threshold with FX delta bar'],
  ['EUV_MIRROR_BOUNCE_PATH', 'CYBER_ECONOMY', 'cyber_economy', 'night', 5, 'Euv Mirror Bounce Path', 'SEMICONDUCTORS AI SPACE · PASS3', 'Multi-mirror EUV optical zig-zag inside vacuum chamber with nm scale bar'],
  ['CLEANROOM_WAFER_LIFT', 'CYBER_ECONOMY', 'cyber_economy', 'night', 5, 'Cleanroom Wafer Lift', 'SEMICONDUCTORS AI SPACE · PASS3', '300mm wafer grid cross-section with lit yield heatmap & defect counter'],
  ['HYPERSCALE_GRID_SURGE', 'CYBER_ECONOMY', 'cyber_economy', 'night', 5, 'Hyperscale Grid Surge', 'SEMICONDUCTORS AI SPACE · PASS3', 'Gigawatt load curve spiking past substation capacity line'],
  ['COOLING_TOWER_THERMAL', 'CYBER_ECONOMY', 'cyber_economy', 'night', 5, 'Cooling Tower Thermal', 'SEMICONDUCTORS AI SPACE · PASS3', 'Dual heat-exchanger telemetry bars comparing water & power draw'],
  ['ORBITAL_DEBRIS_SHELL', 'CYBER_ECONOMY', 'cyber_economy', 'night', 5, 'Orbital Debris Shell', 'SEMICONDUCTORS AI SPACE · PASS3', 'LEO shell rings with cascading red fragment vectors & conjunction timer'],
  ['SAT_CONSTELLATION_MESH', 'CYBER_ECONOMY', 'cyber_economy', 'night', 5, 'Sat Constellation Mesh', 'SEMICONDUCTORS AI SPACE · PASS3', 'Low-orbit cross-link mesh snapping around Earth limb'],
  ['GROUND_STATION_UPLINK', 'CYBER_ECONOMY', 'cyber_economy', 'night', 5, 'Ground Station Uplink', 'SEMICONDUCTORS AI SPACE · PASS3', 'Dual parabolic dish azimuth arcs locking onto passing orbital track'],
  ['FIBER_LANDING_VAULT', 'CYBER_ECONOMY', 'cyber_economy', 'night', 5, 'Fiber Landing Vault', 'SEMICONDUCTORS AI SPACE · PASS3', 'Coastal landing station diagram splitting submarine trunk to inland grid'],
  ['GIGAFACTORY_CELL_FLOW', 'CYBER_ECONOMY', 'cyber_economy', 'night', 5, 'Gigafactory Cell Flow', 'SEMICONDUCTORS AI SPACE · PASS3', 'Automated battery module flow diagram with GWh output ticker'],
  ['RARE_EARTH_SMELTER_FLOW', 'CYBER_ECONOMY', 'cyber_economy', 'night', 5, 'Rare Earth Smelter Flow', 'SEMICONDUCTORS AI SPACE · PASS3', 'Mine-to-refinery supply arc highlighting single-country bottleneck %'],
  ['DIESEL_SUB_THERMOCLINE', 'NAVAL', 'fleet_naval', 'night', 5, 'Diesel Sub Thermocline', 'NAVAL SUBSEA · PASS3', 'Cross-section ocean depth layers showing sub slipping below sound layer'],
  ['SONAR_CONVERGENCE_ZONE', 'NAVAL', 'fleet_naval', 'night', 5, 'Sonar Convergence Zone', 'NAVAL SUBSEA · PASS3', 'Bending acoustic ray trace bouncing between surface and thermocline'],
  ['MISSILE_BOAT_WOLFPACK', 'NAVAL', 'fleet_naval', 'night', 5, 'Missile Boat Wolfpack', 'NAVAL SUBSEA · PASS3', 'Three fast attack craft converging on harbor bearing with vector cones'],
  ['HARBOR_DEPOT_THERMAL_MAP', 'NAVAL', 'fleet_naval', 'night', 5, 'Harbor Depot Thermal Map', 'NAVAL SUBSEA · PASS3', 'Night harbor blueprint with circular fuel-tank thermal bloom rings'],
  ['SEA_MINEFIELD_DRIFT_LANE', 'NAVAL', 'fleet_naval', 'night', 5, 'Sea Minefield Drift Lane', 'NAVAL SUBSEA · PASS3', 'Narrow swept shipping corridor flanked by pulsing tethered mine grid'],
  ['ANTISHIP_SEEKER_LOCK', 'NAVAL', 'fleet_naval', 'night', 5, 'Antiship Seeker Lock', 'NAVAL SUBSEA · PASS3', 'Low sea-skimming missile trajectory rising to pop-up terminal lock'],
  ['DRYDOCK_CARRIER_REFIT', 'NAVAL', 'fleet_naval', 'night', 5, 'Drydock Carrier Refit', 'NAVAL SUBSEA · PASS3', 'Overhead drydock timeline grid with reactor/deck maintenance bars'],
  ['HOVERCRAFT_BEACH_VECTOR', 'NAVAL', 'fleet_naval', 'night', 5, 'Hovercraft Beach Vector', 'NAVAL SUBSEA · PASS3', 'Amphibious surf-zone approach arrows with wave-height constraint bar'],
  ['ACOUSTIC_BUOY_BARRIER', 'NAVAL', 'fleet_naval', 'night', 5, 'Acoustic Buoy Barrier', 'NAVAL SUBSEA · PASS3', 'Linear SOSUS-style hydrophone array lighting up contact bearing'],
  ['ARCTIC_ICEBREAKER_ROUTE', 'NAVAL', 'fleet_naval', 'night', 5, 'Arctic Icebreaker Route', 'NAVAL SUBSEA · PASS3', 'Polar projection comparing Northern Sea Route vs Suez km counter'],
  ['NIGHT_AIRLIFT_CORRIDOR', 'AIR_ORBITAL', 'air_orbital', 'night', 5, 'Night Airlift Corridor', 'AIR MISSILE RECON · PASS3', 'Long-range dashed airlift arc with elapsed flight clock & km ticker'],
  ['PARATROOPER_DROP_ZONE', 'AIR_ORBITAL', 'air_orbital', 'night', 5, 'Paratrooper Drop Zone', 'AIR MISSILE RECON · PASS3', 'Top-down DZ ellipse with stick-spacing markers & wind-drift arrow'],
  ['SAT_REVISIT_CLOCK', 'AIR_ORBITAL', 'air_orbital', 'night', 5, 'Sat Revisit Clock', 'AIR MISSILE RECON · PASS3', 'Orbital blind-spot gap timer counting down minutes between passes'],
  ['SAM_AMBUSH_ENVELOPE', 'AIR_ORBITAL', 'air_orbital', 'night', 5, 'Sam Ambush Envelope', 'AIR MISSILE RECON · PASS3', 'Overlapping radar engagement domes with low-altitude shadow notch'],
  ['STEALTH_RCS_POLAR', 'AIR_ORBITAL', 'air_orbital', 'night', 5, 'Stealth Rcs Polar', 'AIR MISSILE RECON · PASS3', 'Polar radar cross-section plot comparing legacy jet vs stealth lobe'],
  ['FLARE_DECOY_SPREAD', 'AIR_ORBITAL', 'air_orbital', 'night', 5, 'Flare Decoy Spread', 'AIR MISSILE RECON · PASS3', 'Geometric IR decoy fan pulling seeker line off primary jet track'],
  ['BUNKER_BUSTER_DEPTH', 'AIR_ORBITAL', 'air_orbital', 'night', 5, 'Bunker Buster Depth', 'AIR MISSILE RECON · PASS3', 'Vertical concrete/earth stratum diagram with depth penetration ruler'],
  ['AWACS_ORBIT_BUBBLE', 'AIR_ORBITAL', 'air_orbital', 'night', 5, 'Awacs Orbit Bubble', 'AIR MISSILE RECON · PASS3', 'Racetrack holding pattern projecting rotating 400km sensor circle'],
  ['DRONE_SWARM_RELAY_MESH', 'AIR_ORBITAL', 'air_orbital', 'night', 5, 'Drone Swarm Relay Mesh', 'AIR MISSILE RECON · PASS3', 'Decentralized mesh links re-routing cleanly around knocked-out node'],
  ['TANKER_BOOM_TRANSFER', 'AIR_ORBITAL', 'air_orbital', 'night', 5, 'Tanker Boom Transfer', 'AIR MISSILE RECON · PASS3', 'Dual silhouette fuel-transfer line with pounds-per-minute gauge'],
  ['SEISMIC_WAVEFORM_SPIKE', 'WAR_ROOMS', 'war_room_palace', 'night', 5, 'Seismic Waveform Spike', 'COVERT INTEL NUCLEAR · PASS3', 'Multi-station seismograph trace snapping from quiet baseline to spike'],
  ['TEST_SHAFT_SEAL_RIG', 'WAR_ROOMS', 'war_room_palace', 'night', 5, 'Test Shaft Seal Rig', 'COVERT INTEL NUCLEAR · PASS3', 'Underground L-shaft schematic with depth meter & containment plugs'],
  ['EMBASSY_SWEEP_GRID', 'WAR_ROOMS', 'war_room_palace', 'night', 5, 'Embassy Sweep Grid', 'COVERT INTEL NUCLEAR · PASS3', 'Floorplan radio-frequency sweep grid lighting up anomalies'],
  ['BACKCHANNEL_LINK_MAP', 'WAR_ROOMS', 'war_room_palace', 'night', 5, 'Backchannel Link Map', 'COVERT INTEL NUCLEAR · PASS3', 'Two-capital encrypted relay hopping through neutral third-party node'],
  ['HOTLINE_SIGNAL_PULSE', 'WAR_ROOMS', 'war_room_palace', 'night', 5, 'Hotline Signal Pulse', 'COVERT INTEL NUCLEAR · PASS3', 'Direct point-to-point waveform pulse crossing red crisis threshold'],
  ['WAR_ROOM_STATUS_FLIP', 'WAR_ROOMS', 'war_room_palace', 'night', 5, 'War Room Status Flip', 'COVERT INTEL NUCLEAR · PASS3', 'Alert-level flipboard shifting tier with timestamp stamp'],
  ['CIPHER_TRAFFIC_BURST', 'WAR_ROOMS', 'war_room_palace', 'night', 5, 'Cipher Traffic Burst', 'COVERT INTEL NUCLEAR · PASS3', 'Encrypted burst histogram spiking ahead of surprise launch window'],
  ['BLACK_TARMAC_ARRIVAL', 'WAR_ROOMS', 'war_room_palace', 'night', 5, 'Black Tarmac Arrival', 'COVERT INTEL NUCLEAR · PASS3', 'Unmarked flight transponder drop-off switching to dashed ghost track'],
  ['RADAR_BLACKOUT_GAP', 'WAR_ROOMS', 'war_room_palace', 'night', 5, 'Radar Blackout Gap', 'COVERT INTEL NUCLEAR · PASS3', 'Rotating sweep beam with darkened terrain-masking wedge'],
  ['UN_COUNCIL_VOTE_TALLY', 'WAR_ROOMS', 'war_room_palace', 'night', 5, 'Un Council Vote Tally', 'COVERT INTEL NUCLEAR · PASS3', '15-seat semicircular council vote bar highlighting veto block'],
  ['PORT_CRANE_QUEUE_MAP', 'ARMOR_MOUNTAIN', 'armor_mountain', 'night', 5, 'Port Crane Queue Map', 'LOGISTICS ECONOMICS · PASS3', 'Anchor-zone ship cluster counter ticking dwell hours upward'],
  ['RAIL_GAUGE_BREAKPOINT', 'ARMOR_MOUNTAIN', 'armor_mountain', 'night', 5, 'Rail Gauge Breakpoint', 'LOGISTICS ECONOMICS · PASS3', 'Broad-to-standard gauge transfer diagram showing bogie swap delay'],
  ['CONTAINER_THROUGHPUT_BAR', 'ARMOR_MOUNTAIN', 'armor_mountain', 'night', 5, 'Container Throughput Bar', 'LOGISTICS ECONOMICS · PASS3', 'Weekly TEU throughput bars collapsing against baseline target line'],
  ['WAR_INSURANCE_SPIKE', 'ARMOR_MOUNTAIN', 'armor_mountain', 'night', 5, 'War Insurance Spike', 'LOGISTICS ECONOMICS · PASS3', 'Hull-insurance premium line shooting up from 0.05% to crisis peak'],
  ['LNG_TANKER_REROUTE', 'ARMOR_MOUNTAIN', 'armor_mountain', 'night', 5, 'Lng Tanker Reroute', 'LOGISTICS ECONOMICS · PASS3', 'Cape detour vs strait route showing extra days & fuel cost delta'],
  ['STRATEGIC_RESERVE_GAUGE', 'ARMOR_MOUNTAIN', 'armor_mountain', 'night', 5, 'Strategic Reserve Gauge', 'LOGISTICS ECONOMICS · PASS3', 'Days-of-supply cylinder draining against red critical reserve band'],
  ['CURRENCY_SLIDE_BOARD', 'ARMOR_MOUNTAIN', 'armor_mountain', 'night', 5, 'Currency Slide Board', 'LOGISTICS ECONOMICS · PASS3', 'Dark ticker board plotting sudden FX depreciation drop'],
  ['CHIP_LEAD_TIME_COUNTER', 'ARMOR_MOUNTAIN', 'armor_mountain', 'night', 5, 'Chip Lead Time Counter', 'LOGISTICS ECONOMICS · PASS3', 'Order-to-delivery weeks bar stretching from normal to shortage peak'],
  ['COST_EXCHANGE_RATIO', 'ARMOR_MOUNTAIN', 'armor_mountain', 'night', 5, 'Cost Exchange Ratio', 'LOGISTICS ECONOMICS · PASS3', 'Asymmetric side-by-side price comparison ($50K vs $3B style)'],
  ['WARTIME_FACTORY_SHIFT', 'ARMOR_MOUNTAIN', 'armor_mountain', 'night', 5, 'Wartime Factory Shift', 'LOGISTICS ECONOMICS · PASS3', 'Output ramp curve jumping from peacetime line to 3-shift surge'],
  ['AIRLIFT_BRIDGE_CLOCK', 'WAR_ROOMS', 'war_room_palace', 'night', 5, 'Airlift Bridge Clock', 'HISTORICAL FLASHPOINTS · PASS3', 'Shuttle airlift cadence arc tracking tons-per-hour into encircled city'],
  ['DESERT_PINCER_VECTORS', 'WAR_ROOMS', 'war_room_palace', 'night', 5, 'Desert Pincer Vectors', 'HISTORICAL FLASHPOINTS · PASS3', 'Dual flanking armored arrows closing around fixed ridge defense'],
  ['MOUNTAIN_PASS_CUTOFF', 'WAR_ROOMS', 'war_room_palace', 'night', 5, 'Mountain Pass Cutoff', 'HISTORICAL FLASHPOINTS · PASS3', 'High-altitude highway choke point shaded with snowline elevation band'],
  ['COASTAL_BUNKER_SECTOR', 'WAR_ROOMS', 'war_room_palace', 'night', 5, 'Coastal Bunker Sector', 'HISTORICAL FLASHPOINTS · PASS3', 'Cross-fire machine-gun arcs sweeping shallow tidal landing zone'],
  ['NAVAL_BLOCKADE_ARC', 'WAR_ROOMS', 'war_room_palace', 'night', 5, 'Naval Blockade Arc', 'HISTORICAL FLASHPOINTS · PASS3', 'Curved cordon line turning back incoming supply vessel markers'],
  ['RADAR_CHAIN_OVERLAP', 'WAR_ROOMS', 'war_room_palace', 'night', 5, 'Radar Chain Overlap', 'HISTORICAL FLASHPOINTS · PASS3', 'Coastal early-warning station domes forming continuous barrier wall'],
  ['ARTILLERY_CREEP_GRID', 'WAR_ROOMS', 'war_room_palace', 'night', 5, 'Artillery Creep Grid', 'HISTORICAL FLASHPOINTS · PASS3', 'Stepped timed barrage bands walking ahead of dashed infantry line'],
  ['BORDER_FENCE_STANDOFF', 'WAR_ROOMS', 'war_room_palace', 'night', 5, 'Border Fence Standoff', 'HISTORICAL FLASHPOINTS · PASS3', 'Top-down double-wire perimeter with sensor posts & watchtower cones'],
  ['CEASEFIRE_BUFFER_ZONE', 'WAR_ROOMS', 'war_room_palace', 'night', 5, 'Ceasefire Buffer Zone', 'HISTORICAL FLASHPOINTS · PASS3', 'Demilitarized stripe separating two opposing force icons with UN tag'],
  ['CARRIER_PIVOT_TURN', 'WAR_ROOMS', 'war_room_palace', 'night', 5, 'Carrier Pivot Turn', 'HISTORICAL FLASHPOINTS · PASS3', 'Task-force battle group arcing downwind for night launch vector'],
  ['GPS_SPOOF_DRIFT_RING', 'CYBER_ECONOMY', 'cyber_economy', 'night', 5, 'Gps Spoof Drift Ring', 'CYBER ELECTRONIC WARFARE · PASS3', 'Ship/aircraft real track splitting cleanly away from false GPS pin'],
  ['SCADA_GRID_BLACKOUT', 'CYBER_ECONOMY', 'cyber_economy', 'night', 5, 'Scada Grid Blackout', 'CYBER ELECTRONIC WARFARE · PASS3', 'Regional substation mesh tripping sequentially from green to red'],
  ['BGP_ROUTE_HIJACK', 'CYBER_ECONOMY', 'cyber_economy', 'night', 5, 'Bgp Route Hijack', 'CYBER ELECTRONIC WARFARE · PASS3', 'Global internet prefix detouring abnormally through rogue ASN node'],
  ['RADAR_JAMMING_LOBE', 'CYBER_ECONOMY', 'cyber_economy', 'night', 5, 'Radar Jamming Lobe', 'CYBER ELECTRONIC WARFARE · PASS3', 'Strobe noise wedge blinding half of a rotating 360-degree radar scope'],
  ['DDOS_PACKET_FLOOD', 'CYBER_ECONOMY', 'cyber_economy', 'night', 5, 'Ddos Packet Flood', 'CYBER ELECTRONIC WARFARE · PASS3', 'Bandwidth spike chart slamming past server capacity redline'],
  ['ZERO_DAY_EXPLOIT_CHAIN', 'CYBER_ECONOMY', 'cyber_economy', 'night', 5, 'Zero Day Exploit Chain', 'CYBER ELECTRONIC WARFARE · PASS3', 'Five-stage horizontal lock-bypass chain lighting up sequentially'],
  ['DRONE_LINK_HIJACK', 'CYBER_ECONOMY', 'cyber_economy', 'night', 5, 'Drone Link Hijack', 'CYBER ELECTRONIC WARFARE · PASS3', 'RF control beam snapping from operator controller to intercept dish'],
  ['CELL_TOWER_STINGRAY', 'CYBER_ECONOMY', 'cyber_economy', 'night', 5, 'Cell Tower Stingray', 'CYBER ELECTRONIC WARFARE · PASS3', 'Rogue tower radius pulling nearby handset dot tracks into intercept'],
  ['REPEATER_TAP_NODE', 'CYBER_ECONOMY', 'cyber_economy', 'night', 5, 'Repeater Tap Node', 'CYBER ELECTRONIC WARFARE · PASS3', 'Deep-sea optical amplifier split diagram showing passive mirror tap'],
  ['AIRGAP_BRIDGE_BREACH', 'CYBER_ECONOMY', 'cyber_economy', 'night', 5, 'Airgap Bridge Breach', 'CYBER ELECTRONIC WARFARE · PASS3', 'Isolated secure terminal diagram breached via dashed USB transfer arc'],
  ['LNG_TERMINAL_THROTTLE', 'CYBER_ECONOMY', 'cyber_economy', 'night', 5, 'Lng Terminal Throttle', 'ENERGY CLIMATE RESOURCES · PASS3', 'Export liquefaction train flow bar dropping during outage window'],
  ['ENRICHMENT_CASCADE_FLOW', 'CYBER_ECONOMY', 'cyber_economy', 'night', 5, 'Enrichment Cascade Flow', 'ENERGY CLIMATE RESOURCES · PASS3', 'Centrifuge cascade schematic stepping U-235 purity % meter upward'],
  ['SOLAR_DESERT_DC_LINE', 'CYBER_ECONOMY', 'cyber_economy', 'night', 5, 'Solar Desert Dc Line', 'ENERGY CLIMATE RESOURCES · PASS3', 'High-voltage DC trunk carrying desert array output to coastal hubs'],
  ['HYDRO_DAM_DRAWDOWN', 'CYBER_ECONOMY', 'cyber_economy', 'night', 5, 'Hydro Dam Drawdown', 'ENERGY CLIMATE RESOURCES · PASS3', 'Reservoir cross-section dropping toward minimum turbine intake mark'],
  ['LITHIUM_BRINE_MAP', 'CYBER_ECONOMY', 'cyber_economy', 'night', 5, 'Lithium Brine Map', 'ENERGY CLIMATE RESOURCES · PASS3', 'Evaporation pond cluster with extraction-to-cathode export arrow'],
  ['FERTILIZER_CHOKE_BAR', 'CYBER_ECONOMY', 'cyber_economy', 'night', 5, 'Fertilizer Choke Bar', 'ENERGY CLIMATE RESOURCES · PASS3', 'Global nitrogen/potash supply share bars highlighting export ban drop'],
  ['OIL_SHOCK_SPIKE_CURVE', 'CYBER_ECONOMY', 'cyber_economy', 'night', 5, 'Oil Shock Spike Curve', 'ENERGY CLIMATE RESOURCES · PASS3', 'Brent crude price line spiking above historical crisis bands'],
  ['COAL_STOCKPILE_DAYS', 'CYBER_ECONOMY', 'cyber_economy', 'night', 5, 'Coal Stockpile Days', 'ENERGY CLIMATE RESOURCES · PASS3', 'Power-plant coal reserve gauge counting days remaining to zero'],
  ['NEON_GAS_SUPPLY_ARC', 'CYBER_ECONOMY', 'cyber_economy', 'night', 5, 'Neon Gas Supply Arc', 'ENERGY CLIMATE RESOURCES · PASS3', 'Purified noble-gas supply link feeding semiconductor fab cluster'],
  ['DESALINATION_OUTAGE', 'CYBER_ECONOMY', 'cyber_economy', 'night', 5, 'Desalination Outage', 'ENERGY CLIMATE RESOURCES · PASS3', 'Coastal RO plant flow diagram flashing red potable-water shortfall'],
  ['HYPERSONIC_GLIDE_ARC', 'MODERN_ESCALATION', 'spec_ops_urban', 'night', 5, 'Hypersonic Glide Arc', 'FUTURE TECH AUTONOMY · PASS3', 'Shallow skip-glide Mach 5+ track ducking under ballistic radar horizon'],
  ['DIRECTED_ENERGY_BEAM', 'MODERN_ESCALATION', 'spec_ops_urban', 'night', 5, 'Directed Energy Beam', 'FUTURE TECH AUTONOMY · PASS3', 'Solid-state laser dwell-time bar melting incoming drone target icon'],
  ['LOYAL_WINGMAN_SWARM', 'MODERN_ESCALATION', 'spec_ops_urban', 'night', 5, 'Loyal Wingman Swarm', 'FUTURE TECH AUTONOMY · PASS3', 'Crewed lead jet fanning telemetry links to four autonomous wingmen'],
  ['MICRO_REACTOR_POD', 'MODERN_ESCALATION', 'spec_ops_urban', 'night', 5, 'Micro Reactor Pod', 'FUTURE TECH AUTONOMY · PASS3', 'Containerized SMR core diagram feeding remote forward-base grid'],
  ['SEABED_GLIDER_PATROL', 'MODERN_ESCALATION', 'spec_ops_urban', 'night', 5, 'Seabed Glider Patrol', 'FUTURE TECH AUTONOMY · PASS3', 'Autonomous UUV saw-tooth depth profile cruising silently for months'],
  ['RAILGUN_CAPACITOR_DUMP', 'MODERN_ESCALATION', 'spec_ops_urban', 'night', 5, 'Railgun Capacitor Dump', 'FUTURE TECH AUTONOMY · PASS3', 'Pulsed-power bank discharge meter launching Mach 6 slug arrow'],
  ['QKD_OPTICAL_LINK', 'MODERN_ESCALATION', 'spec_ops_urban', 'night', 5, 'Qkd Optical Link', 'FUTURE TECH AUTONOMY · PASS3', 'Quantum key photon stream snapping red instantly upon eavesdrop tap'],
  ['AI_TARGET_FUSION_NODE', 'MODERN_ESCALATION', 'spec_ops_urban', 'night', 5, 'Ai Target Fusion Node', 'FUTURE TECH AUTONOMY · PASS3', 'Sat + drone + ground sensor feeds merging into single lock crosshair'],
  ['MICROWAVE_CUAS_DOME', 'MODERN_ESCALATION', 'spec_ops_urban', 'night', 5, 'Microwave Cuas Dome', 'FUTURE TECH AUTONOMY · PASS3', 'Wide-angle HPM pulse cone dropping grouped swarm blips simultaneously'],
  ['SPACEPLANE_REENTRY_ARC', 'MODERN_ESCALATION', 'spec_ops_urban', 'night', 5, 'Spaceplane Reentry Arc', 'FUTURE TECH AUTONOMY · PASS3', 'Thermal plasma glide path skimming upper atmosphere toward runway'],
  ['CUSTOMS_XRAY_SCAN', 'NAVAL', 'fleet_naval', 'night', 5, 'Customs Xray Scan', 'SMUGGLING SHADOW FLEET · PASS3', 'Container X-ray sweep beam revealing hidden banned chip pallets'],
  ['PALLET_CRATE_SWAP', 'NAVAL', 'fleet_naval', 'night', 5, 'Pallet Crate Swap', 'SMUGGLING SHADOW FLEET · PASS3', 'Warehouse bay schematic tracing label-swapped export crates'],
  ['STS_GHOST_TRANSFER', 'NAVAL', 'fleet_naval', 'night', 5, 'Sts Ghost Transfer', 'SMUGGLING SHADOW FLEET · PASS3', 'Two dark-fleet tankers moored hull-to-hull with AIS OFF tag'],
  ['SHELL_BANK_HOP', 'NAVAL', 'fleet_naval', 'night', 5, 'Shell Bank Hop', 'SMUGGLING SHADOW FLEET · PASS3', 'Multi-hop offshore payment relay arcing across shell jurisdictions'],
  ['BADGE_CLONE_ACCESS', 'NAVAL', 'fleet_naval', 'night', 5, 'Badge Clone Access', 'SMUGGLING SHADOW FLEET · PASS3', 'RFID security door card clone pulsing past access checkpoint'],
  ['CHIP_LASER_REMARK', 'NAVAL', 'fleet_naval', 'night', 5, 'Chip Laser Remark', 'SMUGGLING SHADOW FLEET · PASS3', 'Laser etching beam overwriting chip die markings inside lab frame'],
  ['CONTAINER_SEAL_TAMPER', 'NAVAL', 'fleet_naval', 'night', 5, 'Container Seal Tamper', 'SMUGGLING SHADOW FLEET · PASS3', 'High-security bolt seal cutaway flashing tampered alert ring'],
  ['DIPLOMATIC_POUCH_ROUTE', 'NAVAL', 'fleet_naval', 'night', 5, 'Diplomatic Pouch Route', 'SMUGGLING SHADOW FLEET · PASS3', 'Sealed diplomatic courier flight path bypassing customs checkpoints'],
  ['WAREHOUSE_BLINDSPOT_CAM', 'NAVAL', 'fleet_naval', 'night', 5, 'Warehouse Blindspot Cam', 'SMUGGLING SHADOW FLEET · PASS3', 'Dual CCTV coverage cones leaving dark corridor blind spot'],
  ['BORDER_TUNNEL_PROFILE', 'NAVAL', 'fleet_naval', 'night', 5, 'Border Tunnel Profile', 'SMUGGLING SHADOW FLEET · PASS3', 'Earth cross-section cutaway tracing subterranean smuggling tunnel'],
  ['DSRV_RESCUE_DOCK', 'NAVAL', 'fleet_naval', 'night', 5, 'Dsrv Rescue Dock', 'SUB RESCUE DEEP OCEAN · PASS3', 'Deep-submergence rescue bell descending onto disabled sub hatch'],
  ['DECOMPRESSION_CHAMBER', 'NAVAL', 'fleet_naval', 'night', 5, 'Decompression Chamber', 'SUB RESCUE DEEP OCEAN · PASS3', 'Pressurized steel chamber pressure gauge stepping down safely'],
  ['ROV_CLAW_SALVAGE', 'NAVAL', 'fleet_naval', 'night', 5, 'Rov Claw Salvage', 'SUB RESCUE DEEP OCEAN · PASS3', 'Tethered deep-sea ROV illuminating seabed object with robotic claw'],
  ['CRUSH_DEPTH_GAUGE', 'NAVAL', 'fleet_naval', 'night', 5, 'Crush Depth Gauge', 'SUB RESCUE DEEP OCEAN · PASS3', 'Vertical depth meter plunging past hull redline warning mark'],
  ['EMERGENCY_BALLAST_BLOW', 'NAVAL', 'fleet_naval', 'night', 5, 'Emergency Ballast Blow', 'SUB RESCUE DEEP OCEAN · PASS3', 'Compressed-air bubble burst pushing submarine nose rapidly upward'],
  ['DISTRESS_PING_BEACON', 'NAVAL', 'fleet_naval', 'night', 5, 'Distress Ping Beacon', 'SUB RESCUE DEEP OCEAN · PASS3', 'Automated 37.5 kHz acoustic distress rings fading in deep water'],
  ['SEABED_WRECK_SONAR', 'NAVAL', 'fleet_naval', 'night', 5, 'Seabed Wreck Sonar', 'SUB RESCUE DEEP OCEAN · PASS3', 'Side-scan bathymetric grid highlighting sharp metallic hull return'],
  ['UMBILICAL_LINE_CUT', 'NAVAL', 'fleet_naval', 'night', 5, 'Umbilical Line Cut', 'SUB RESCUE DEEP OCEAN · PASS3', 'Tether cable parting cleanly with red signal-loss flash'],
  ['SUB_ESCAPE_TRUNK', 'NAVAL', 'fleet_naval', 'night', 5, 'Sub Escape Trunk', 'SUB RESCUE DEEP OCEAN · PASS3', 'Vertical flooding hatch schematic tracking pressure equalization'],
  ['SALVAGE_LIFT_BARGE', 'NAVAL', 'fleet_naval', 'night', 5, 'Salvage Lift Barge', 'SUB RESCUE DEEP OCEAN · PASS3', 'Twin surface crane cables hoisting heavy steel module from depth'],
  ['FUEL_PUMP_PRICE_FLIP', 'MODERN_ESCALATION', 'spec_ops_urban', 'night', 5, 'Fuel Pump Price Flip', 'CIVILIAN HOMEFRONT IMPACT · PASS3', 'Digital fuel station price board flipping rapidly upward'],
  ['EMPTY_SHELF_INDEX', 'MODERN_ESCALATION', 'spec_ops_urban', 'night', 5, 'Empty Shelf Index', 'CIVILIAN HOMEFRONT IMPACT · PASS3', 'Retail stock-level bars dropping toward critical shortage zone'],
  ['BLACKOUT_CITY_BLOCKS', 'MODERN_ESCALATION', 'spec_ops_urban', 'night', 5, 'Blackout City Blocks', 'CIVILIAN HOMEFRONT IMPACT · PASS3', 'Darkened city sector grid shutting down block by block'],
  ['HOSPITAL_GEN_TIMER', 'MODERN_ESCALATION', 'spec_ops_urban', 'night', 5, 'Hospital Gen Timer', 'CIVILIAN HOMEFRONT IMPACT · PASS3', 'Backup diesel generator fuel countdown ring holding critical load'],
  ['AIRPORT_CANCEL_BOARD', 'MODERN_ESCALATION', 'spec_ops_urban', 'night', 5, 'Airport Cancel Board', 'CIVILIAN HOMEFRONT IMPACT · PASS3', 'Departure split-flap board cascading red CANCELLED strips'],
  ['MARKET_HALT_BELL', 'MODERN_ESCALATION', 'spec_ops_urban', 'night', 5, 'Market Halt Bell', 'CIVILIAN HOMEFRONT IMPACT · PASS3', 'Index line plunging straight through circuit-breaker floor line'],
  ['FUEL_QUEUE_AERIAL', 'MODERN_ESCALATION', 'spec_ops_urban', 'night', 5, 'Fuel Queue Aerial', 'CIVILIAN HOMEFRONT IMPACT · PASS3', 'Top-down highway queue lengthening away from single depot node'],
  ['PORT_STRIKE_FREEZE', 'MODERN_ESCALATION', 'spec_ops_urban', 'night', 5, 'Port Strike Freeze', 'CIVILIAN HOMEFRONT IMPACT · PASS3', 'Frozen gantry crane silhouette with stacked container backlog bar'],
  ['EMERGENCY_CELL_ALERT', 'MODERN_ESCALATION', 'spec_ops_urban', 'night', 5, 'Emergency Cell Alert', 'CIVILIAN HOMEFRONT IMPACT · PASS3', 'High-contrast phone emergency broadcast banner inside safe zone'],
  ['FX_EXCHANGE_RUSH', 'MODERN_ESCALATION', 'spec_ops_urban', 'night', 5, 'Fx Exchange Rush', 'CIVILIAN HOMEFRONT IMPACT · PASS3', 'Currency counter spiking steeply against dollar baseline'],
  ['SABOT_ARMOR_PENETRATION', 'MISSILE_LAUNCH', 'war_room_palace', 'night', 5, 'Sabot Armor Penetration', 'BALLISTICS PHYSICS CUTAWAY · PASS3', 'Tungsten dart piercing angled composite armor plates in cross-section'],
  ['ERA_BLAST_DEFLECT', 'MISSILE_LAUNCH', 'war_room_palace', 'night', 5, 'Era Blast Deflect', 'BALLISTICS PHYSICS CUTAWAY · PASS3', 'Reactive brick outward cone shearing incoming shaped-charge jet'],
  ['GLIDE_BOMB_WING_POP', 'MISSILE_LAUNCH', 'war_room_palace', 'night', 5, 'Glide Bomb Wing Pop', 'BALLISTICS PHYSICS CUTAWAY · PASS3', 'Tail-kit fins unfolding mid-air stretching glide-range arc'],
  ['RADAR_HORIZON_DIP', 'MISSILE_LAUNCH', 'war_room_palace', 'night', 5, 'Radar Horizon Dip', 'BALLISTICS PHYSICS CUTAWAY · PASS3', 'Curved Earth horizon shielding low-altitude sea-skimming missile'],
  ['PHASED_ARRAY_STEER', 'MISSILE_LAUNCH', 'war_room_palace', 'night', 5, 'Phased Array Steer', 'BALLISTICS PHYSICS CUTAWAY · PASS3', 'Electronic beam lobe snapping instantaneously without dish rotation'],
  ['TORPEDO_CAVITATION_TRAIL', 'MISSILE_LAUNCH', 'war_room_palace', 'night', 5, 'Torpedo Cavitation Trail', 'BALLISTICS PHYSICS CUTAWAY · PASS3', 'Supercavitating bubble sheath enveloping high-speed torpedo dart'],
  ['CHAFF_DECOY_BLOOM', 'MISSILE_LAUNCH', 'war_room_palace', 'night', 5, 'Chaff Decoy Bloom', 'BALLISTICS PHYSICS CUTAWAY · PASS3', 'Expanding radar-reflective foil cloud breaking lock reticle'],
  ['SONIC_BOOM_CONE', 'MISSILE_LAUNCH', 'war_room_palace', 'night', 5, 'Sonic Boom Cone', 'BALLISTICS PHYSICS CUTAWAY · PASS3', 'Mach cone pressure shockwave trailing swept supersonic nose'],
  ['CONCRETE_SHOCK_WAVE', 'MISSILE_LAUNCH', 'war_room_palace', 'night', 5, 'Concrete Shock Wave', 'BALLISTICS PHYSICS CUTAWAY · PASS3', 'Concentric spalling rings radiating deep inside reinforced bunker'],
  ['THERMAL_SEEKER_LOCK', 'MISSILE_LAUNCH', 'war_room_palace', 'night', 5, 'Thermal Seeker Lock', 'BALLISTICS PHYSICS CUTAWAY · PASS3', 'IR reticle snapping cleanly onto hot twin exhaust plume'],
  ['STAGE_SEP_PLUME', 'ORBITAL_STRIKE', 'air_orbital', 'night', 5, 'Stage Sep Plume', 'SPACE CLOUD COMPUTE · PASS3', 'Booster separation ring flashing cold-gas RCS pulse at apogee'],
  ['BOOSTER_BARGE_LANDING', 'ORBITAL_STRIKE', 'air_orbital', 'night', 5, 'Booster Barge Landing', 'SPACE CLOUD COMPUTE · PASS3', 'Vertical retro-burn cone touching centered ocean barge bullseye'],
  ['ORBIT_PLANE_CHANGE', 'ORBITAL_STRIKE', 'air_orbital', 'night', 5, 'Orbit Plane Change', 'SPACE CLOUD COMPUTE · PASS3', 'Dual orbital inclination ellipses intersecting at delta-V burn node'],
  ['LASER_ISL_BEAM', 'ORBITAL_STRIKE', 'air_orbital', 'night', 5, 'Laser Isl Beam', 'SPACE CLOUD COMPUTE · PASS3', 'Optical inter-satellite laser link snapping between LEO craft'],
  ['SOLAR_FLARE_STORM', 'ORBITAL_STRIKE', 'air_orbital', 'night', 5, 'Solar Flare Storm', 'SPACE CLOUD COMPUTE · PASS3', 'Coronal mass ejection wave washing across magnetosphere arc'],
  ['GPU_IMMERSION_TANK', 'ORBITAL_STRIKE', 'air_orbital', 'night', 5, 'Gpu Immersion Tank', 'SPACE CLOUD COMPUTE · PASS3', 'Liquid-cooled dielectric tank cross-section with thermal delta bar'],
  ['RACK_THERMAL_HOTSPOT', 'ORBITAL_STRIKE', 'air_orbital', 'night', 5, 'Rack Thermal Hotspot', 'SPACE CLOUD COMPUTE · PASS3', 'High-density server rack heat-map spiking into amber throttle zone'],
  ['CABLE_SHIP_WINCH', 'ORBITAL_STRIKE', 'air_orbital', 'night', 5, 'Cable Ship Winch', 'SPACE CLOUD COMPUTE · PASS3', 'Surface repair vessel hauling deep-sea fiber splice loop aboard'],
  ['ATOMIC_CLOCK_DRIFT', 'ORBITAL_STRIKE', 'air_orbital', 'night', 5, 'Atomic Clock Drift', 'SPACE CLOUD COMPUTE · PASS3', 'Nanosecond timing drift line comparing GPS sync vs jammed clock'],
  ['LAGRANGE_RELAY_ORBIT', 'ORBITAL_STRIKE', 'air_orbital', 'night', 5, 'Lagrange Relay Orbit', 'SPACE CLOUD COMPUTE · PASS3', 'Earth-Moon gravity well halo orbit maintaining line-of-sight beam'],
  ['CIN_SILO_MONOLITH_OPEN', 'WAR_ROOMS', 'war_room_palace', 'night', 5, 'Silo Monolith Open', 'BRUTALIST MONOLITH HOOKS · PASS3', 'Brutalist concrete silo shaft under lone amber floodlight'],
  ['CIN_CARRIER_BOW_EMERGENCE', 'WAR_ROOMS', 'war_room_palace', 'night', 5, 'Carrier Bow Emergence', 'BRUTALIST MONOLITH HOOKS · PASS3', 'Towering dark carrier prow cutting through cyan sea mist'],
  ['CIN_RADAR_DOME_STORM', 'WAR_ROOMS', 'war_room_palace', 'night', 5, 'Radar Dome Storm', 'BRUTALIST MONOLITH HOOKS · PASS3', 'Geodesic radar dome silhouetted against sheet lightning'],
  ['CIN_SUB_CONNING_BREAK', 'WAR_ROOMS', 'war_room_palace', 'night', 5, 'Sub Conning Break', 'BRUTALIST MONOLITH HOOKS · PASS3', 'Black submarine sail breaking mirror-still midnight water'],
  ['CIN_MISSILE_FOREST_DAWN', 'WAR_ROOMS', 'war_room_palace', 'night', 5, 'Missile Forest Dawn', 'BRUTALIST MONOLITH HOOKS · PASS3', 'Row of vertical launcher tubes vanishing into fog'],
  ['CIN_REACTOR_COOLING_MIST', 'WAR_ROOMS', 'war_room_palace', 'night', 5, 'Reactor Cooling Mist', 'BRUTALIST MONOLITH HOOKS · PASS3', 'Hyperbolic cooling tower rim-lit by sodium vapor plume'],
  ['CIN_BUNKER_BLAST_DOOR_PART', 'WAR_ROOMS', 'war_room_palace', 'night', 5, 'Bunker Blast Door Part', 'BRUTALIST MONOLITH HOOKS · PASS3', 'Ten-ton steel blast door sliding open over amber floor slit'],
  ['CIN_SAT_SHADOW_ECLIPSE', 'WAR_ROOMS', 'war_room_palace', 'night', 5, 'Sat Shadow Eclipse', 'BRUTALIST MONOLITH HOOKS · PASS3', 'Recon satellite gliding across Earth terminator shadow line'],
  ['CIN_CHIP_WAFER_MONOLITH', 'WAR_ROOMS', 'war_room_palace', 'night', 5, 'Chip Wafer Monolith', 'BRUTALIST MONOLITH HOOKS · PASS3', 'Giant silicon wafer rotating like a monolithic mirror'],
  ['CIN_WAR_ROOM_TABLE_IGNITE', 'WAR_ROOMS', 'war_room_palace', 'night', 5, 'War Room Table Ignite', 'BRUTALIST MONOLITH HOOKS · PASS3', 'Dark war room table powering up sector by sector'],
  ['CIN_ULTIMATUM_CLOCK_WALL', 'WAR_ROOMS', 'war_room_palace', 'night', 5, 'Ultimatum Clock Wall', 'DARK DIPLOMACY CRISIS · PASS3', 'Countdown wall clock racing toward midnight treaty expiry'],
  ['CIN_TREATY_PEN_FREEZE', 'WAR_ROOMS', 'war_room_palace', 'night', 5, 'Treaty Pen Freeze', 'DARK DIPLOMACY CRISIS · PASS3', 'Fountain pen poised above redacted bilateral clause'],
  ['CIN_EMBASSY_CONVOY_NIGHT', 'WAR_ROOMS', 'war_room_palace', 'night', 5, 'Embassy Convoy Night', 'DARK DIPLOMACY CRISIS · PASS3', 'Armored black sedan motorcade gliding past perimeter bollards'],
  ['CIN_HOTLINE_RED_PULSE', 'WAR_ROOMS', 'war_room_palace', 'night', 5, 'Hotline Red Pulse', 'DARK DIPLOMACY CRISIS · PASS3', 'Encrypted voice link pulsing between two capital nodes'],
  ['CIN_SUMMIT_FLAG_STANDOFF', 'WAR_ROOMS', 'war_room_palace', 'night', 5, 'Summit Flag Standoff', 'DARK DIPLOMACY CRISIS · PASS3', 'Dual flag poles facing off across frozen stone courtyard'],
  ['CIN_EXPULSION_SEAL_SLAM', 'WAR_ROOMS', 'war_room_palace', 'night', 5, 'Expulsion Seal Slam', 'DARK DIPLOMACY CRISIS · PASS3', 'Diplomatic persona-non-grata dossier stamped in red'],
  ['CIN_SANCTION_LEDGER_DROP', 'WAR_ROOMS', 'war_room_palace', 'night', 5, 'Sanction Ledger Drop', 'DARK DIPLOMACY CRISIS · PASS3', 'Sovereign trade ledger collapsing line by line'],
  ['CIN_CEASEFIRE_PEN_DRAFT', 'WAR_ROOMS', 'war_room_palace', 'night', 5, 'Ceasefire Pen Draft', 'DARK DIPLOMACY CRISIS · PASS3', 'Revised truce line sketched in amber over gray map'],
  ['CIN_EMERGENCY_UN_GAVEL', 'WAR_ROOMS', 'war_room_palace', 'night', 5, 'Emergency Un Gavel', 'DARK DIPLOMACY CRISIS · PASS3', 'Curved council chamber glowing under single overhead beam'],
  ['CIN_BACKCHANNEL_DEAD_DROP', 'WAR_ROOMS', 'war_room_palace', 'night', 5, 'Backchannel Dead Drop', 'DARK DIPLOMACY CRISIS · PASS3', 'Thermal silhouette exchange under concrete overpass'],
  ['CIN_PERISCOPE_RISE_BREAK', 'NAVAL', 'fleet_naval', 'night', 5, 'Periscope Rise Break', 'SUBMARINE SILENT SERVICE · PASS3', 'Periscope mast optics locking onto horizon warship'],
  ['CIN_BALLAST_BLOW_STREAM', 'NAVAL', 'fleet_naval', 'night', 5, 'Ballast Blow Stream', 'SUBMARINE SILENT SERVICE · PASS3', 'High-pressure air purging main ballast tanks in cutaway'],
  ['CIN_TORPEDO_TUBE_FLOOD', 'NAVAL', 'fleet_naval', 'night', 5, 'Torpedo Tube Flood', 'SUBMARINE SILENT SERVICE · PASS3', 'Torpedo tube outer shutter opening into black abyss'],
  ['CIN_SONAR_WATERFALL_PING', 'NAVAL', 'fleet_naval', 'night', 5, 'Sonar Waterfall Ping', 'SUBMARINE SILENT SERVICE · PASS3', 'Passive sonar bearing trace lighting up amber transient'],
  ['CIN_CONTROL_ROOM_REDLIGHT', 'NAVAL', 'fleet_naval', 'night', 5, 'Control Room Redlight', 'SUBMARINE SILENT SERVICE · PASS3', 'Watch officer silhouette bathed in deep red rig lighting'],
  ['CIN_THERMOCLINE_DIVE_SLOPE', 'NAVAL', 'fleet_naval', 'night', 5, 'Thermocline Dive Slope', 'SUBMARINE SILENT SERVICE · PASS3', 'Acoustic rays bending off cold ocean layer boundary'],
  ['CIN_PROPULSOR_CAVITATION', 'NAVAL', 'fleet_naval', 'night', 5, 'Propulsor Cavitation', 'SUBMARINE SILENT SERVICE · PASS3', 'Shrouded pump-jet spinning silently below bubble threshold'],
  ['CIN_ESCAPE_TRUNK_HATCH', 'NAVAL', 'fleet_naval', 'night', 5, 'Escape Trunk Hatch', 'SUBMARINE SILENT SERVICE · PASS3', 'Submarine rescue mating skirt aligning to escape trunk'],
  ['CIN_ICE_KEEL_CLEARANCE', 'NAVAL', 'fleet_naval', 'night', 5, 'Ice Keel Clearance', 'SUBMARINE SILENT SERVICE · PASS3', 'Nuclear sub threading narrow gap under jagged Arctic ice'],
  ['CIN_ULTRA_LOW_FREQ_ARRAY', 'NAVAL', 'fleet_naval', 'night', 5, 'Ultra Low Freq Array', 'SUBMARINE SILENT SERVICE · PASS3', 'VLF shore antenna coupling signal beneath ocean surface'],
  ['CIN_HMCS_OFF_BORESIGHT', 'AIR_ORBITAL', 'air_orbital', 'night', 5, 'Hmcs Off Boresight', 'AIR COMBAT DOGFIGHT HUD · PASS3', 'Helmet reticle slewing 60 degrees off nose to track target'],
  ['CIN_AFTERBURNER_DIAMONDS', 'AIR_ORBITAL', 'air_orbital', 'night', 5, 'Afterburner Diamonds', 'AIR COMBAT DOGFIGHT HUD · PASS3', 'Mach shock diamonds pulsing inside dark exhaust cone'],
  ['CIN_BVR_MAR_ZONE_RING', 'AIR_ORBITAL', 'air_orbital', 'night', 5, 'Bvr Mar Zone Ring', 'AIR COMBAT DOGFIGHT HUD · PASS3', 'No-escape missile zone collapsing dynamically around bandit'],
  ['CIN_FLARE_SPREAD_CURTAIN', 'AIR_ORBITAL', 'air_orbital', 'night', 5, 'Flare Spread Curtain', 'AIR COMBAT DOGFIGHT HUD · PASS3', 'Twin decoy flare curtains fanning across night clouds'],
  ['CIN_SUPERSONIC_VAPOR_CONE', 'AIR_ORBITAL', 'air_orbital', 'night', 5, 'Supersonic Vapor Cone', 'AIR COMBAT DOGFIGHT HUD · PASS3', 'Condensation cone snapping over swept fighter wings'],
  ['CIN_CANOPY_EJECTION_PULL', 'AIR_ORBITAL', 'air_orbital', 'night', 5, 'Canopy Ejection Pull', 'AIR COMBAT DOGFIGHT HUD · PASS3', 'Zero-zero ejection seat rails clearing shattered canopy'],
  ['CIN_TANKER_DROGUE_LOCK', 'AIR_ORBITAL', 'air_orbital', 'night', 5, 'Tanker Drogue Lock', 'AIR COMBAT DOGFIGHT HUD · PASS3', 'Refueling probe threading wobbling basket in turbulence'],
  ['CIN_TERRAIN_FOLLOW_RADAR', 'AIR_ORBITAL', 'air_orbital', 'night', 5, 'Terrain Follow Radar', 'AIR COMBAT DOGFIGHT HUD · PASS3', 'Low-altitude jet hugging jagged canyon contour line'],
  ['CIN_AWACS_DATA_LINK_FAN', 'AIR_ORBITAL', 'air_orbital', 'night', 5, 'Awacs Data Link Fan', 'AIR COMBAT DOGFIGHT HUD · PASS3', 'Airborne radar dome fanning encrypted tracks to wingmen'],
  ['CIN_STEALTH_BAY_SNAP_OPEN', 'AIR_ORBITAL', 'air_orbital', 'night', 5, 'Stealth Bay Snap Open', 'AIR COMBAT DOGFIGHT HUD · PASS3', 'Internal weapons bay doors parting for half-second release'],
  ['CIN_HOWITZER_RECOIL_SNAP', 'ARMOR_MOUNTAIN', 'armor_mountain', 'night', 5, 'Howitzer Recoil Snap', 'ARTILLERY SIEGE CHRONICLES · PASS3', '155mm barrel kicking back with muzzle brake blast cone'],
  ['CIN_COUNTER_BATTERY_ARC', 'ARMOR_MOUNTAIN', 'armor_mountain', 'night', 5, 'Counter Battery Arc', 'ARTILLERY SIEGE CHRONICLES · PASS3', 'Radar back-tracing incoming shell parabola to firing battery'],
  ['CIN_SHELL_CASING_PYRAMID', 'ARMOR_MOUNTAIN', 'armor_mountain', 'night', 5, 'Shell Casing Pyramid', 'ARTILLERY SIEGE CHRONICLES · PASS3', 'Steaming brass charges piled outside dusk firing pit'],
  ['CIN_TRENCH_PERISCOPE_SLIT', 'ARMOR_MOUNTAIN', 'armor_mountain', 'night', 5, 'Trench Periscope Slit', 'ARTILLERY SIEGE CHRONICLES · PASS3', 'Narrow trench optic scanning scarred no-man\'s-land ridge'],
  ['CIN_PRECISION_GLIDE_FIN', 'ARMOR_MOUNTAIN', 'armor_mountain', 'night', 5, 'Precision Glide Fin', 'ARTILLERY SIEGE CHRONICLES · PASS3', 'Canard steering fins deploying on smart artillery shell'],
  ['CIN_BARRAGE_CREEP_GRID', 'ARMOR_MOUNTAIN', 'armor_mountain', 'night', 5, 'Barrage Creep Grid', 'ARTILLERY SIEGE CHRONICLES · PASS3', 'Stepped walking barrage advancing 100 meters per phase'],
  ['CIN_BREECH_BLOCK_SLAM', 'ARMOR_MOUNTAIN', 'armor_mountain', 'night', 5, 'Breech Block Slam', 'ARTILLERY SIEGE CHRONICLES · PASS3', 'Interrupted-screw breech slamming shut over propellant bag'],
  ['CIN_SIEGE_CRATER_CONTOURS', 'ARMOR_MOUNTAIN', 'armor_mountain', 'night', 5, 'Siege Crater Contours', 'ARTILLERY SIEGE CHRONICLES · PASS3', 'Concentric shell craters stretching toward broken horizon'],
  ['CIN_DRONE_SPOTTER_CORRECTION', 'ARMOR_MOUNTAIN', 'armor_mountain', 'night', 5, 'Drone Spotter Correction', 'ARTILLERY SIEGE CHRONICLES · PASS3', 'Overhead spotter reticle bracketing impact offset vector'],
  ['CIN_SHOOT_AND_SCOOT_VECTOR', 'ARMOR_MOUNTAIN', 'armor_mountain', 'night', 5, 'Shoot And Scoot Vector', 'ARTILLERY SIEGE CHRONICLES · PASS3', 'Self-propelled gun firing then displacing before return fire'],
  ['CIN_EUV_TIN_DROP_PLASMA', 'CYBER_ECONOMY', 'cyber_economy', 'night', 5, 'Euv Tin Drop Plasma', 'CHIP FAB CLEANROOM CINEMA · PASS3', 'Laser pulsing molten tin droplet into 13.5nm EUV plasma'],
  ['CIN_BRAGG_MIRROR_BOUNCE', 'CYBER_ECONOMY', 'cyber_economy', 'night', 5, 'Bragg Mirror Bounce', 'CHIP FAB CLEANROOM CINEMA · PASS3', 'Sub-atomic flat mirrors folding EUV beam inside vacuum'],
  ['CIN_WAFER_FOUP_ROBOT_RAIL', 'CYBER_ECONOMY', 'cyber_economy', 'night', 5, 'Wafer Foup Robot Rail', 'CHIP FAB CLEANROOM CINEMA · PASS3', 'Overhead cleanroom rail ferrying sealed silicon wafer pods'],
  ['CIN_LITHO_RETICLE_SCAN', 'CYBER_ECONOMY', 'cyber_economy', 'night', 5, 'Litho Reticle Scan', 'CHIP FAB CLEANROOM CINEMA · PASS3', 'Stepped nanometer mask exposing glowing die grid'],
  ['CIN_DIE_DICING_BLADE_PASS', 'CYBER_ECONOMY', 'cyber_economy', 'night', 5, 'Die Dicing Blade Pass', 'CHIP FAB CLEANROOM CINEMA · PASS3', 'Diamond saw kerf separating individual AI accelerators'],
  ['CIN_TSV_STACK_ELEVATION', 'CYBER_ECONOMY', 'cyber_economy', 'night', 5, 'Tsv Stack Elevation', 'CHIP FAB CLEANROOM CINEMA · PASS3', 'Through-silicon vias linking 12 stacked HBM memory dies'],
  ['CIN_ULTRA_PURE_WATER_LOOP', 'CYBER_ECONOMY', 'cyber_economy', 'night', 5, 'Ultra Pure Water Loop', 'CHIP FAB CLEANROOM CINEMA · PASS3', 'Closed-loop ultrapure water scrubbers cycling fab floor'],
  ['CIN_CLEANROOM_ISO1_AIRFLOW', 'CYBER_ECONOMY', 'cyber_economy', 'night', 5, 'Cleanroom Iso1 Airflow', 'CHIP FAB CLEANROOM CINEMA · PASS3', 'Laminar downward air curtain purging sub-micron dust'],
  ['CIN_PACKAGING_INTERPOSER', 'CYBER_ECONOMY', 'cyber_economy', 'night', 5, 'Packaging Interposer', 'CHIP FAB CLEANROOM CINEMA · PASS3', 'CoWoS silicon interposer bridging logic and memory tiles'],
  ['CIN_YIELD_MAP_DEFECT_SWEEP', 'CYBER_ECONOMY', 'cyber_economy', 'night', 5, 'Yield Map Defect Sweep', 'CHIP FAB CLEANROOM CINEMA · PASS3', 'Wafer inspection laser flagging red defect dies in sweep'],
  ['CIN_LIQUID_COOLING_AISLE', 'CYBER_ECONOMY', 'cyber_economy', 'night', 5, 'Liquid Cooling Aisle', 'AI TRAINING CLUSTER WAR · PASS3', 'Dark server aisle glowing with cold-plate coolant manifolds'],
  ['CIN_GPU_RACK_THERMAL_WALL', 'CYBER_ECONOMY', 'cyber_economy', 'night', 5, 'Gpu Rack Thermal Wall', 'AI TRAINING CLUSTER WAR · PASS3', 'Thermal gradient sweeping 100kW liquid-cooled compute rack'],
  ['CIN_NVLINK_OPTICAL_SPINE', 'CYBER_ECONOMY', 'cyber_economy', 'night', 5, 'Nvlink Optical Spine', 'AI TRAINING CLUSTER WAR · PASS3', 'All-to-all optical fabric linking thousands of GPU nodes'],
  ['CIN_TRANSFORMER_ATTENTION', 'CYBER_ECONOMY', 'cyber_economy', 'night', 5, 'Transformer Attention', 'AI TRAINING CLUSTER WAR · PASS3', 'Glowing token attention weights firing across matrix'],
  ['CIN_SUBSTATION_STEPDOWN_BAY', 'CYBER_ECONOMY', 'cyber_economy', 'night', 5, 'Substation Stepdown Bay', 'AI TRAINING CLUSTER WAR · PASS3', 'High-voltage transformers stepping 345kV into data hall'],
  ['CIN_CHECKPOINT_SYNC_PULSE', 'CYBER_ECONOMY', 'cyber_economy', 'night', 5, 'Checkpoint Sync Pulse', 'AI TRAINING CLUSTER WAR · PASS3', 'Distributed training run writing petabyte weight snapshot'],
  ['CIN_HBM_BANDWIDTH_THROTTLE', 'CYBER_ECONOMY', 'cyber_economy', 'night', 5, 'Hbm Bandwidth Throttle', 'AI TRAINING CLUSTER WAR · PASS3', 'Memory bus saturation ring flashing amber at bottleneck'],
  ['CIN_CLUSTER_OUTAGE_CASCADE', 'CYBER_ECONOMY', 'cyber_economy', 'night', 5, 'Cluster Outage Cascade', 'AI TRAINING CLUSTER WAR · PASS3', 'Single rack breaker trip rippling across cluster topology'],
  ['CIN_INFERENCE_LATENCY_RACE', 'CYBER_ECONOMY', 'cyber_economy', 'night', 5, 'Inference Latency Race', 'AI TRAINING CLUSTER WAR · PASS3', 'Token-per-second throughput race across dual chip stacks'],
  ['CIN_DATACENTER_POWER_FENCE', 'CYBER_ECONOMY', 'cyber_economy', 'night', 5, 'Datacenter Power Fence', 'AI TRAINING CLUSTER WAR · PASS3', 'Windowless megawatt fortress humming behind security perimeter'],
  ['CIN_SAR_CLOUD_PIERCE_BEAM', 'ORBITAL_STRIKE', 'air_orbital', 'night', 5, 'Sar Cloud Pierce Beam', 'SATELLITE RECON KILL CHAIN · PASS3', 'Synthetic aperture radar cutting cleanly through storm deck'],
  ['CIN_OPTICAL_ZOOM_REENTRY', 'ORBITAL_STRIKE', 'air_orbital', 'night', 5, 'Optical Zoom Reentry', 'SATELLITE RECON KILL CHAIN · PASS3', 'Orbital camera collapsing from continent to tarmac apron'],
  ['CIN_LASER_CROSSLINK_MESH', 'ORBITAL_STRIKE', 'air_orbital', 'night', 5, 'Laser Crosslink Mesh', 'SATELLITE RECON KILL CHAIN · PASS3', 'Optical inter-satellite beams relaying track across horizon'],
  ['CIN_LEO_SUN_SYNC_PASS', 'ORBITAL_STRIKE', 'air_orbital', 'night', 5, 'Leo Sun Sync Pass', 'SATELLITE RECON KILL CHAIN · PASS3', 'Polar revisit cone crossing disputed border every 90 min'],
  ['CIN_ASAT_INTERCEPT_NODE', 'ORBITAL_STRIKE', 'air_orbital', 'night', 5, 'Asat Intercept Node', 'SATELLITE RECON KILL CHAIN · PASS3', 'Kinetic kill vehicle colliding with defunct orbital bus'],
  ['CIN_DEBRIS_CLOUD_SHELL', 'ORBITAL_STRIKE', 'air_orbital', 'night', 5, 'Debris Cloud Shell', 'SATELLITE RECON KILL CHAIN · PASS3', 'Fragmentation ring spreading across tilted inclination band'],
  ['CIN_RADAR_CALIBRATION_TARP', 'ORBITAL_STRIKE', 'air_orbital', 'night', 5, 'Radar Calibration Tarp', 'SATELLITE RECON KILL CHAIN · PASS3', 'Corner reflector array shining bright under orbital sweep'],
  ['CIN_GROUND_DISH_AZIMUTH', 'ORBITAL_STRIKE', 'air_orbital', 'night', 5, 'Ground Dish Azimuth', 'SATELLITE RECON KILL CHAIN · PASS3', 'Parabolic downlink dish slewing across starry ridge'],
  ['CIN_GPS_ATOMIC_CLOCK_DRIFT', 'ORBITAL_STRIKE', 'air_orbital', 'night', 5, 'Gps Atomic Clock Drift', 'SATELLITE RECON KILL CHAIN · PASS3', 'Nanosecond timing skew expanding surface position error'],
  ['CIN_SIGNAL_GEOLOCATION_TDOA', 'ORBITAL_STRIKE', 'air_orbital', 'night', 5, 'Signal Geolocation Tdoa', 'SATELLITE RECON KILL CHAIN · PASS3', 'Three intersecting hyperbolas pinning emitter coordinates'],
  ['CIN_TRANSFORMER_ARC_FLASH', 'CYBER_ECONOMY', 'cyber_economy', 'night', 5, 'Transformer Arc Flash', 'ENERGY GRID COLLAPSE · PASS3', 'Substation bushing erupting in white-cyan electric arc'],
  ['CIN_HYDRO_SPILLWAY_SURGE', 'CYBER_ECONOMY', 'cyber_economy', 'night', 5, 'Hydro Spillway Surge', 'ENERGY GRID COLLAPSE · PASS3', 'Concrete dam floodgates opening dark whitewater curtain'],
  ['CIN_CENTRIFUGE_CASCADE_HALL', 'CYBER_ECONOMY', 'cyber_economy', 'night', 5, 'Centrifuge Cascade Hall', 'ENERGY GRID COLLAPSE · PASS3', 'Rows of spinning enrichment cylinders under flat slate roof'],
  ['CIN_GRID_FREQ_DIP_ALARM', 'CYBER_ECONOMY', 'cyber_economy', 'night', 5, 'Grid Freq Dip Alarm', 'ENERGY GRID COLLAPSE · PASS3', '50.00 Hz line frequency plunging toward load-shed cliff'],
  ['CIN_LNG_TERMINAL_FLARE', 'CYBER_ECONOMY', 'cyber_economy', 'night', 5, 'Lng Terminal Flare', 'ENERGY GRID COLLAPSE · PASS3', 'Cryogenic export jetty burning amber flare against night sea'],
  ['CIN_PIPELAY_BARGE_STERN', 'CYBER_ECONOMY', 'cyber_economy', 'night', 5, 'Pipelay Barge Stern', 'ENERGY GRID COLLAPSE · PASS3', 'Subsea gas pipeline sliding down stinger ramp to seabed'],
  ['CIN_SOLAR_FARM_HAIL_SHADOW', 'CYBER_ECONOMY', 'cyber_economy', 'night', 5, 'Solar Farm Hail Shadow', 'ENERGY GRID COLLAPSE · PASS3', 'Utility generation curve collapsing beneath storm front'],
  ['CIN_BLACK_START_GENERATOR', 'CYBER_ECONOMY', 'cyber_economy', 'night', 5, 'Black Start Generator', 'ENERGY GRID COLLAPSE · PASS3', 'Islanded diesel unit re-energizing dead regional grid'],
  ['CIN_BATTERY_MEGA_PACK_WALL', 'CYBER_ECONOMY', 'cyber_economy', 'night', 5, 'Battery Mega Pack Wall', 'ENERGY GRID COLLAPSE · PASS3', 'Grid-scale storage bank absorbing sudden spike surge'],
  ['CIN_REFINERY_CRACKING_TOWER', 'CYBER_ECONOMY', 'cyber_economy', 'night', 5, 'Refinery Cracking Tower', 'ENERGY GRID COLLAPSE · PASS3', 'Distillation column glowing white-hot in thermal inspection'],
  ['CIN_BRIDGE_RADAR_WATCH', 'NAVAL', 'fleet_naval', 'night', 5, 'Bridge Radar Watch', 'MARITIME STRAIT TENSION · PASS3', 'Dark warship bridge overlooking crowded strait AIS blips'],
  ['CIN_TUG_ESCORT_TOWLINE', 'NAVAL', 'fleet_naval', 'night', 5, 'Tug Escort Towline', 'MARITIME STRAIT TENSION · PASS3', 'Dual escort tugs shadowing loaded supertanker in narrow lane'],
  ['CIN_MINESWEEPER_PARAVANE', 'NAVAL', 'fleet_naval', 'night', 5, 'Minesweeper Paravane', 'MARITIME STRAIT TENSION · PASS3', 'Towed acoustic sweep gear neutralizing moored contact mine'],
  ['CIN_ILLUMINATION_FLARE_SEA', 'NAVAL', 'fleet_naval', 'night', 5, 'Illumination Flare Sea', 'MARITIME STRAIT TENSION · PASS3', 'Parachute flare drifting slowly over dark pitching swells'],
  ['CIN_AIS_TRANSPONDER_DROP', 'NAVAL', 'fleet_naval', 'night', 5, 'Ais Transponder Drop', 'MARITIME STRAIT TENSION · PASS3', 'Tanker track vanishing from live maritime traffic feed'],
  ['CIN_FAST_ATTACK_WAKE_FAN', 'NAVAL', 'fleet_naval', 'night', 5, 'Fast Attack Wake Fan', 'MARITIME STRAIT TENSION · PASS3', 'Intercepting patrol craft wakes converging on merchant bow'],
  ['CIN_STRAIT_CHOKE_CROSSING', 'NAVAL', 'fleet_naval', 'night', 5, 'Strait Choke Crossing', 'MARITIME STRAIT TENSION · PASS3', 'Dual shipping lanes pinching between coastal radar hills'],
  ['CIN_CARGO_MANIFEST_AUDIT', 'NAVAL', 'fleet_naval', 'night', 5, 'Cargo Manifest Audit', 'MARITIME STRAIT TENSION · PASS3', 'Bill of lading compared against flagged vessel IMO number'],
  ['CIN_ANCHORAGE_WAITING_RING', 'NAVAL', 'fleet_naval', 'night', 5, 'Anchorage Waiting Ring', 'MARITIME STRAIT TENSION · PASS3', 'Dozens of stalled tankers idling in tight anchorage arc'],
  ['CIN_COASTAL_BATTERY_SHUTTER', 'NAVAL', 'fleet_naval', 'night', 5, 'Coastal Battery Shutter', 'MARITIME STRAIT TENSION · PASS3', 'Concealed cliffside anti-ship launcher opening over sea'],
  ['CIN_NVG_RIDGE_CREST_LINE', 'INFANTRY_SPECOPS', 'spec_ops_urban', 'night', 5, 'Nvg Ridge Crest Line', 'INFANTRY NIGHT OPS FLIR · PASS3', 'Phosphor-green team silhouette cresting windswept ridge'],
  ['CIN_THERMAL_SENTRY_SCAN', 'INFANTRY_SPECOPS', 'spec_ops_urban', 'night', 5, 'Thermal Sentry Scan', 'INFANTRY NIGHT OPS FLIR · PASS3', 'Hot silhouette emerging behind cold concrete Jersey barrier'],
  ['CIN_FAST_ROPE_DROP_SHAFT', 'INFANTRY_SPECOPS', 'spec_ops_urban', 'night', 5, 'Fast Rope Drop Shaft', 'INFANTRY NIGHT OPS FLIR · PASS3', 'Black helicopter hovering over rooftop dust vortex'],
  ['CIN_IR_STROBE_BEACON_PULSE', 'INFANTRY_SPECOPS', 'spec_ops_urban', 'night', 5, 'Ir Strobe Beacon Pulse', 'INFANTRY NIGHT OPS FLIR · PASS3', 'Invisible helmet beacon pulsing clean friendly ID tick'],
  ['CIN_URBAN_CORNER_PIE_ARC', 'INFANTRY_SPECOPS', 'spec_ops_urban', 'night', 5, 'Urban Corner Pie Arc', 'INFANTRY NIGHT OPS FLIR · PASS3', 'Geometric clearing arc sweeping across dark room doorway'],
  ['CIN_BREACH_CHARGE_SHOCK', 'INFANTRY_SPECOPS', 'spec_ops_urban', 'night', 5, 'Breach Charge Shock', 'INFANTRY NIGHT OPS FLIR · PASS3', 'Interior door frame flexing under shaped linear breach'],
  ['CIN_DRONE_WINDOW_RECON', 'INFANTRY_SPECOPS', 'spec_ops_urban', 'night', 5, 'Drone Window Recon', 'INFANTRY NIGHT OPS FLIR · PASS3', 'Micro-quadcopter camera peeking through blown-out lintel'],
  ['CIN_OVERWATCH_RETICLE_WIND', 'INFANTRY_SPECOPS', 'spec_ops_urban', 'night', 5, 'Overwatch Reticle Wind', 'INFANTRY NIGHT OPS FLIR · PASS3', 'Ballistic wind-hold dots drifting onto ridge target'],
  ['CIN_SIGNAL_FLARE_EXTRACTION', 'INFANTRY_SPECOPS', 'spec_ops_urban', 'night', 5, 'Signal Flare Extraction', 'INFANTRY NIGHT OPS FLIR · PASS3', 'Amber smoke plume marking landing zone in canyon'],
  ['CIN_RADIO_SQUELCH_SILENCE', 'INFANTRY_SPECOPS', 'spec_ops_urban', 'night', 5, 'Radio Squelch Silence', 'INFANTRY NIGHT OPS FLIR · PASS3', 'Encrypted net dropping to dead silence before assault'],
  ['CIN_SILO_LID_RETRACT_GRIND', 'MISSILE_LAUNCH', 'war_room_palace', 'night', 5, 'Silo Lid Retract Grind', 'MISSILE SILO COUNTDOWN · PASS3', 'Reinforced concrete hatch rolling aside on heavy tracks'],
  ['CIN_LOX_BOILOFF_CURTAIN', 'MISSILE_LAUNCH', 'war_room_palace', 'night', 5, 'Lox Boiloff Curtain', 'MISSILE SILO COUNTDOWN · PASS3', 'Supercooled oxygen vapor cascading down launcher skin'],
  ['CIN_UMBILICAL_SNAP_RELEASE', 'MISSILE_LAUNCH', 'war_room_palace', 'night', 5, 'Umbilical Snap Release', 'MISSILE SILO COUNTDOWN · PASS3', 'Power and guidance cables whipping free at T-minus zero'],
  ['CIN_COLD_LAUNCH_POP_IGNITE', 'MISSILE_LAUNCH', 'war_room_palace', 'night', 5, 'Cold Launch Pop Ignite', 'MISSILE SILO COUNTDOWN · PASS3', 'Gas generator ejecting missile before mid-air main ignition'],
  ['CIN_FLAME_TRENCH_EXHAUST', 'MISSILE_LAUNCH', 'war_room_palace', 'night', 5, 'Flame Trench Exhaust', 'MISSILE SILO COUNTDOWN · PASS3', 'Deflected exhaust roaring sideways through concrete duct'],
  ['CIN_GYRO_GIMBAL_SPINUP', 'MISSILE_LAUNCH', 'war_room_palace', 'night', 5, 'Gyro Gimbal Spinup', 'MISSILE SILO COUNTDOWN · PASS3', 'Ring-laser gyroscope aligning inertial reference frame'],
  ['CIN_STAGE_SEP_RING_FLASH', 'MISSILE_LAUNCH', 'war_room_palace', 'night', 5, 'Stage Sep Ring Flash', 'MISSILE SILO COUNTDOWN · PASS3', 'First stage falling away as upper vacuum nozzle blooms'],
  ['CIN_MIRV_BUS_DISPENSE_ARC', 'MISSILE_LAUNCH', 'war_room_palace', 'night', 5, 'Mirv Bus Dispense Arc', 'MISSILE SILO COUNTDOWN · PASS3', 'Multiple warhead trajectories fanning across upper atmosphere'],
  ['CIN_REENTRY_PLASMA_SHEATH', 'MISSILE_LAUNCH', 'war_room_palace', 'night', 5, 'Reentry Plasma Sheath', 'MISSILE SILO COUNTDOWN · PASS3', 'Hypersonic nosecone blazing amber through thick mesosphere'],
  ['CIN_LAUNCH_KEY_DUAL_TURN', 'MISSILE_LAUNCH', 'war_room_palace', 'night', 5, 'Launch Key Dual Turn', 'MISSILE SILO COUNTDOWN · PASS3', 'Synchronized two-officer launch keys rotating in lockstep'],
  ['CIN_SWIFT_NODE_DISCONNECT', 'CYBER_ECONOMY', 'cyber_economy', 'night', 5, 'Swift Node Disconnect', 'FINANCIAL SANCTIONS WEAPON · PASS3', 'Central bank gateway severed from global settlement mesh'],
  ['CIN_GOLD_VAULT_PALLET_STACK', 'CYBER_ECONOMY', 'cyber_economy', 'night', 5, 'Gold Vault Pallet Stack', 'FINANCIAL SANCTIONS WEAPON · PASS3', 'Fortified bullion pallets stacked beneath tungsten beam'],
  ['CIN_BOND_YIELD_CLIFF_DROP', 'CYBER_ECONOMY', 'cyber_economy', 'night', 5, 'Bond Yield Cliff Drop', 'FINANCIAL SANCTIONS WEAPON · PASS3', 'Ten-year sovereign yield spiking sharply on crisis news'],
  ['CIN_DARK_POOL_LEDGER_FLOW', 'CYBER_ECONOMY', 'cyber_economy', 'night', 5, 'Dark Pool Ledger Flow', 'FINANCIAL SANCTIONS WEAPON · PASS3', 'Opaque shell-company transfers bouncing across jurisdictions'],
  ['CIN_INSURANCE_P_AND_I_PULL', 'CYBER_ECONOMY', 'cyber_economy', 'night', 5, 'Insurance P And I Pull', 'FINANCIAL SANCTIONS WEAPON · PASS3', 'Maritime liability certificate revoked across war-risk zone'],
  ['CIN_FX_RESERVE_FREEZE_LOCK', 'CYBER_ECONOMY', 'cyber_economy', 'night', 5, 'Fx Reserve Freeze Lock', 'FINANCIAL SANCTIONS WEAPON · PASS3', 'Central bank foreign-asset ledger locked under freeze order'],
  ['CIN_COMMODITY_SPREAD_SPLIT', 'CYBER_ECONOMY', 'cyber_economy', 'night', 5, 'Commodity Spread Split', 'FINANCIAL SANCTIONS WEAPON · PASS3', 'Discounted crude barrel widening spread against Brent curve'],
  ['CIN_CHIP_EXPORT_LIST_ADD', 'CYBER_ECONOMY', 'cyber_economy', 'night', 5, 'Chip Export List Add', 'FINANCIAL SANCTIONS WEAPON · PASS3', 'Entity list names highlighted in sweeping amber bar'],
  ['CIN_CONTAINER_REPRICE_SPIKE', 'CYBER_ECONOMY', 'cyber_economy', 'night', 5, 'Container Reprice Spike', 'FINANCIAL SANCTIONS WEAPON · PASS3', 'Forty-foot freight index jumping overnight on route closure'],
  ['CIN_SWAP_LINE_RESCUE_LINK', 'CYBER_ECONOMY', 'cyber_economy', 'night', 5, 'Swap Line Rescue Link', 'FINANCIAL SANCTIONS WEAPON · PASS3', 'Emergency central-bank liquidity bridge stabilizing partner'],
  ['CIN_TELETYPE_CRISIS_PRINT', 'WAR_ROOMS', 'war_room_palace', 'night', 5, 'Teletype Crisis Print', 'HISTORICAL FLASHPOINT CINEMA · PASS3', 'Urgent embassy cable clattering onto yellow ticker tape'],
  ['CIN_GLASS_PLOT_BOARD_MARK', 'WAR_ROOMS', 'war_room_palace', 'night', 5, 'Glass Plot Board Mark', 'HISTORICAL FLASHPOINT CINEMA · PASS3', 'Backlit command glass marked with grease-pencil arrows'],
  ['CIN_BUNKER_ROTARY_PHONE', 'WAR_ROOMS', 'war_room_palace', 'night', 5, 'Bunker Rotary Phone', 'HISTORICAL FLASHPOINT CINEMA · PASS3', 'Heavy black handset resting on bare concrete command desk'],
  ['CIN_MAP_PIN_FRONT_ADVANCE', 'WAR_ROOMS', 'war_room_palace', 'night', 5, 'Map Pin Front Advance', 'HISTORICAL FLASHPOINT CINEMA · PASS3', 'Steel marker pins marching across monochrome theater map'],
  ['CIN_RECON_FILM_CANISTER', 'WAR_ROOMS', 'war_room_palace', 'night', 5, 'Recon Film Canister', 'HISTORICAL FLASHPOINT CINEMA · PASS3', 'Aerial U-2 film spool unrolling over glowing lightbox'],
  ['CIN_SONOBUOY_CHAIN_DEPLOY', 'WAR_ROOMS', 'war_room_palace', 'night', 5, 'Sonobuoy Chain Deploy', 'HISTORICAL FLASHPOINT CINEMA · PASS3', 'Cold War patrol aircraft dropping listening line across gap'],
  ['CIN_RADAR_WALL_CHAIN_HOME', 'WAR_ROOMS', 'war_room_palace', 'night', 5, 'Radar Wall Chain Home', 'HISTORICAL FLASHPOINT CINEMA · PASS3', 'Coastal steel towers painting sweeping early-warning curtain'],
  ['CIN_ARCHIVE_MICROFICHE_ZOOM', 'WAR_ROOMS', 'war_room_palace', 'night', 5, 'Archive Microfiche Zoom', 'HISTORICAL FLASHPOINT CINEMA · PASS3', 'Microfiche frame snapping onto stamped declassified memo'],
  ['CIN_BERLIN_CHECKPOINT_LAMP', 'WAR_ROOMS', 'war_room_palace', 'night', 5, 'Berlin Checkpoint Lamp', 'HISTORICAL FLASHPOINT CINEMA · PASS3', 'Lone guardhouse beam cutting wet cobblestone border fog'],
  ['CIN_AIRLIFT_CORRIDOR_STREAM', 'WAR_ROOMS', 'war_room_palace', 'night', 5, 'Airlift Corridor Stream', 'HISTORICAL FLASHPOINT CINEMA · PASS3', 'Endless cargo silhouettes queued on three-minute spacing'],
  ['CIN_RAIL_FLATCAR_ARMOR', 'ARMOR_MOUNTAIN', 'armor_mountain', 'night', 5, 'Rail Flatcar Armor', 'LOGISTICS CONVOY REALITY · PASS3', 'Heavy tanks strapped onto night-bound flatbed rail convoy'],
  ['CIN_BRIDGE_TONNAGE_LIMIT', 'ARMOR_MOUNTAIN', 'armor_mountain', 'night', 5, 'Bridge Tonnage Limit', 'LOGISTICS CONVOY REALITY · PASS3', 'Truss span deflecting under rated main-battle-tank axle load'],
  ['CIN_FUEL_BLADDER_DEPOT_GRID', 'ARMOR_MOUNTAIN', 'armor_mountain', 'night', 5, 'Fuel Bladder Depot Grid', 'LOGISTICS CONVOY REALITY · PASS3', 'Forward collapsible fuel bladders linked via pump manifold'],
  ['CIN_AMMO_PALLET_CONVEYOR', 'ARMOR_MOUNTAIN', 'armor_mountain', 'night', 5, 'Ammo Pallet Conveyor', 'LOGISTICS CONVOY REALITY · PASS3', 'Automated warehouse sorting artillery crated lots by caliber'],
  ['CIN_ICE_ROAD_SHEAR_CRACK', 'ARMOR_MOUNTAIN', 'armor_mountain', 'night', 5, 'Ice Road Shear Crack', 'LOGISTICS CONVOY REALITY · PASS3', 'Pressure wave running under supply truck crossing frozen lake'],
  ['CIN_PORT_CRANE_GANTRY_LINE', 'ARMOR_MOUNTAIN', 'armor_mountain', 'night', 5, 'Port Crane Gantry Line', 'LOGISTICS CONVOY REALITY · PASS3', 'Row of towering quay cranes frozen mid-lift at dusk'],
  ['CIN_AIRDROP_PALLET_CHUTES', 'ARMOR_MOUNTAIN', 'armor_mountain', 'night', 5, 'Airdrop Pallet Chutes', 'LOGISTICS CONVOY REALITY · PASS3', 'Heavy cargo pallets drifting down triple-canopy risers'],
  ['CIN_REPAIR_DEPOT_WELD_ARC', 'ARMOR_MOUNTAIN', 'armor_mountain', 'night', 5, 'Repair Depot Weld Arc', 'LOGISTICS CONVOY REALITY · PASS3', 'Night maintenance bay lit by blinding armor welding sparks'],
  ['CIN_SPARE_PARTS_LEAD_CLOCK', 'ARMOR_MOUNTAIN', 'armor_mountain', 'night', 5, 'Spare Parts Lead Clock', 'LOGISTICS CONVOY REALITY · PASS3', 'Turbine blade turnaround stretched across months-long queue'],
  ['CIN_DUAL_GAUGE_BOGIE_SWAP', 'ARMOR_MOUNTAIN', 'armor_mountain', 'night', 5, 'Dual Gauge Bogie Swap', 'LOGISTICS CONVOY REALITY · PASS3', 'Freight railcars lifted to swap broad vs standard wheelsets'],
  ['CIN_AIRLOCK_NEG_PRESSURE', 'CYBER_ECONOMY', 'cyber_economy', 'night', 5, 'Airlock Neg Pressure', 'BIOTECH HAZMAT CONTAINMENT · PASS3', 'Differential pressure gauge holding negative pascal seal'],
  ['CIN_HEPA_FILTER_FLOW_WALL', 'CYBER_ECONOMY', 'cyber_economy', 'night', 5, 'Hepa Filter Flow Wall', 'BIOTECH HAZMAT CONTAINMENT · PASS3', 'Layered particulate scrubber matrix trapping airborne stream'],
  ['CIN_SEALED_CRYO_CANISTER', 'CYBER_ECONOMY', 'cyber_economy', 'night', 5, 'Sealed Cryo Canister', 'BIOTECH HAZMAT CONTAINMENT · PASS3', 'Double-walled liquid nitrogen vial locked inside steel drum'],
  ['CIN_THERMAL_GATE_SCAN_ROW', 'CYBER_ECONOMY', 'cyber_economy', 'night', 5, 'Thermal Gate Scan Row', 'BIOTECH HAZMAT CONTAINMENT · PASS3', 'Corridor thermal scanner flagging elevated heat signature'],
  ['CIN_DECON_MIST_CHAMBER', 'CYBER_ECONOMY', 'cyber_economy', 'night', 5, 'Decon Mist Chamber', 'BIOTECH HAZMAT CONTAINMENT · PASS3', 'Pressurized mist nozzles blanketing suit inside steel bay'],
  ['CIN_CENTRIFUGE_ROTOR_SPIN', 'CYBER_ECONOMY', 'cyber_economy', 'night', 5, 'Centrifuge Rotor Spin', 'BIOTECH HAZMAT CONTAINMENT · PASS3', 'Micro-sample rotor accelerating quietly inside armored lid'],
  ['CIN_BIOSAFETY_STATUS_FLIP', 'CYBER_ECONOMY', 'cyber_economy', 'night', 5, 'Biosafety Status Flip', 'BIOTECH HAZMAT CONTAINMENT · PASS3', 'Facility containment rating flipping cleanly to Level 4'],
  ['CIN_PCR_AMPLIFICATION_CURVE', 'CYBER_ECONOMY', 'cyber_economy', 'night', 5, 'Pcr Amplification Curve', 'BIOTECH HAZMAT CONTAINMENT · PASS3', 'Exponential thermal-cycle curve climbing past detect threshold'],
  ['CIN_LAB_SUPPLY_COLD_CHAIN', 'CYBER_ECONOMY', 'cyber_economy', 'night', 5, 'Lab Supply Cold Chain', 'BIOTECH HAZMAT CONTAINMENT · PASS3', 'Temperature-monitored courier route crossing continent'],
  ['CIN_QUARANTINE_RING_MAP', 'CYBER_ECONOMY', 'cyber_economy', 'night', 5, 'Quarantine Ring Map', 'BIOTECH HAZMAT CONTAINMENT · PASS3', 'Concentric response perimeters expanding around port hub'],
  ['CIN_CRYOSTAT_GOLD_TIER', 'CYBER_ECONOMY', 'cyber_economy', 'night', 5, 'Cryostat Gold Tier', 'QUANTUM CRYPTO ESPIONAGE · PASS3', 'Tiered gold dilution refrigerator descending to millikelvin'],
  ['CIN_FIBER_OPTIC_MICRO_TAP', 'CYBER_ECONOMY', 'cyber_economy', 'night', 5, 'Fiber Optic Micro Tap', 'QUANTUM CRYPTO ESPIONAGE · PASS3', 'Bent subsea fiber leaking faint optical tap fraction'],
  ['CIN_FARADAY_SHIELD_CHAMBER', 'CYBER_ECONOMY', 'cyber_economy', 'night', 5, 'Faraday Shield Chamber', 'QUANTUM CRYPTO ESPIONAGE · PASS3', 'Copper-lined RF-proof vault blocking external radio bleed'],
  ['CIN_LATTICE_CRYPTO_GRID', 'CYBER_ECONOMY', 'cyber_economy', 'night', 5, 'Lattice Crypto Grid', 'QUANTUM CRYPTO ESPIONAGE · PASS3', 'High-dimensional math lattice resisting brute-force sweep'],
  ['CIN_KEY_ROTATION_COUNTDOWN', 'CYBER_ECONOMY', 'cyber_economy', 'night', 5, 'Key Rotation Countdown', 'QUANTUM CRYPTO ESPIONAGE · PASS3', 'Session encryption keys rotating every sixty seconds'],
  ['CIN_TEMPEST_RF_LEAK_TRACE', 'CYBER_ECONOMY', 'cyber_economy', 'night', 5, 'Tempest Rf Leak Trace', 'QUANTUM CRYPTO ESPIONAGE · PASS3', 'Monitor display signal reconstructed from ambient RF glow'],
  ['CIN_AIRGAP_USB_DROP_ALERT', 'CYBER_ECONOMY', 'cyber_economy', 'night', 5, 'Airgap Usb Drop Alert', 'QUANTUM CRYPTO ESPIONAGE · PASS3', 'Unauthorized peripheral event flagged inside isolated lab'],
  ['CIN_QUBIT_COHERENCE_DECAY', 'CYBER_ECONOMY', 'cyber_economy', 'night', 5, 'Qubit Coherence Decay', 'QUANTUM CRYPTO ESPIONAGE · PASS3', 'Shielded vs noisy quantum state stability collapsing apart'],
  ['CIN_HARDWARE_HSM_TAMPER', 'CYBER_ECONOMY', 'cyber_economy', 'night', 5, 'Hardware Hsm Tamper', 'QUANTUM CRYPTO ESPIONAGE · PASS3', 'Zeroize mesh shredding stored key inside epoxy module'],
  ['CIN_BOTNET_C2_NODE_SWARM', 'CYBER_ECONOMY', 'cyber_economy', 'night', 5, 'Botnet C2 Node Swarm', 'QUANTUM CRYPTO ESPIONAGE · PASS3', 'Compromised router nodes synchronizing into DDoS burst'],
  ['CIN_MOUNTAIN_HANGAR_CAVE', 'INDUSTRY_SCRAMBLE', 'industry_civilian', 'night', 5, 'Mountain Hangar Cave', 'MEGASTRUCTURE DEFENSE CUTAWAY · PASS3', 'Jet squadron parked deep inside granite tunnel vault'],
  ['CIN_CARRIER_DECK_ELEVATOR', 'INDUSTRY_SCRAMBLE', 'industry_civilian', 'night', 5, 'Carrier Deck Elevator', 'MEGASTRUCTURE DEFENSE CUTAWAY · PASS3', 'Armored flight-deck lift hoisting fighter out of hangar bay'],
  ['CIN_SUB_PEN_CONCRETE_ROOF', 'INDUSTRY_SCRAMBLE', 'industry_civilian', 'night', 5, 'Sub Pen Concrete Roof', 'MEGASTRUCTURE DEFENSE CUTAWAY · PASS3', 'Four-meter reinforced roof sheltering submarine dry slip'],
  ['CIN_COMMAND_SPRING_FLOOR', 'INDUSTRY_SCRAMBLE', 'industry_civilian', 'night', 5, 'Command Spring Floor', 'MEGASTRUCTURE DEFENSE CUTAWAY · PASS3', 'Underground bunker floors suspended on giant shock springs'],
  ['CIN_DEEP_SHAFT_ELEVATOR', 'INDUSTRY_SCRAMBLE', 'industry_civilian', 'night', 5, 'Deep Shaft Elevator', 'MEGASTRUCTURE DEFENSE CUTAWAY · PASS3', 'Vertical service cage dropping 400 meters into bedrock'],
  ['CIN_DAM_TURBINE_HALL_CUT', 'INDUSTRY_SCRAMBLE', 'industry_civilian', 'night', 5, 'Dam Turbine Hall Cut', 'MEGASTRUCTURE DEFENSE CUTAWAY · PASS3', 'Spiral steel casing channeling river head into rotor shaft'],
  ['CIN_DRY_DOCK_CAISSON_DRAIN', 'INDUSTRY_SCRAMBLE', 'industry_civilian', 'night', 5, 'Dry Dock Caisson Drain', 'MEGASTRUCTURE DEFENSE CUTAWAY · PASS3', 'Concrete drydock draining around keel blocks of giant hull'],
  ['CIN_HARDENED_FUEL_CAVERN', 'INDUSTRY_SCRAMBLE', 'industry_civilian', 'night', 5, 'Hardened Fuel Cavern', 'MEGASTRUCTURE DEFENSE CUTAWAY · PASS3', 'Salt-dome reserve caverns linked via vertical surface riser'],
  ['CIN_RAIL_TUNNEL_MISSILE_BAY', 'INDUSTRY_SCRAMBLE', 'industry_civilian', 'night', 5, 'Rail Tunnel Missile Bay', 'MEGASTRUCTURE DEFENSE CUTAWAY · PASS3', 'Mobile launcher sliding inside camouflaged rail portal'],
  ['CIN_OVER_HORIZON_ARRAY_WALL', 'INDUSTRY_SCRAMBLE', 'industry_civilian', 'night', 5, 'Over Horizon Array Wall', 'MEGASTRUCTURE DEFENSE CUTAWAY · PASS3', 'Kilometer-wide phased array fence scanning beyond Earth curve'],
  ['CIN_HIMALAYAN_WHITEOUT_PASS', 'ARMOR_MOUNTAIN', 'armor_mountain', 'night', 5, 'Himalayan Whiteout Pass', 'WEATHER TERRAIN WARFARE · PASS3', 'Serrated 17,000-foot ridge vanishing into blowing spindrift'],
  ['CIN_MONSOON_MUD_CONVOY', 'ARMOR_MOUNTAIN', 'armor_mountain', 'night', 5, 'Monsoon Mud Convoy', 'WEATHER TERRAIN WARFARE · PASS3', 'Dry-season mobility collapsing across flooded clay corridor'],
  ['CIN_DESERT_HABOOB_WALL', 'ARMOR_MOUNTAIN', 'armor_mountain', 'night', 5, 'Desert Haboob Wall', 'WEATHER TERRAIN WARFARE · PASS3', 'Amber dust wall swallowing low-horizon forward base'],
  ['CIN_ARCTIC_SEA_ICE_SHEAR', 'ARMOR_MOUNTAIN', 'armor_mountain', 'night', 5, 'Arctic Sea Ice Shear', 'WEATHER TERRAIN WARFARE · PASS3', 'Pressure ridge buckling across polar navigation shortcut'],
  ['CIN_HIGH_ALT_OXYGEN_DROP', 'ARMOR_MOUNTAIN', 'armor_mountain', 'night', 5, 'High Alt Oxygen Drop', 'WEATHER TERRAIN WARFARE · PASS3', 'Helicopter lift ceiling shrinking above 15,000-foot density'],
  ['CIN_VOLCANIC_ASH_NOFLY', 'ARMOR_MOUNTAIN', 'armor_mountain', 'night', 5, 'Volcanic Ash Nofly', 'WEATHER TERRAIN WARFARE · PASS3', 'High-altitude ash plume severing trans-Pacific air corridors'],
  ['CIN_STORM_SURGE_PORT_BREACH', 'ARMOR_MOUNTAIN', 'armor_mountain', 'night', 5, 'Storm Surge Port Breach', 'WEATHER TERRAIN WARFARE · PASS3', 'Cyclone surge spilling across coastal shipyard seawall'],
  ['CIN_PERMAFROST_RUNWAY_SAG', 'ARMOR_MOUNTAIN', 'armor_mountain', 'night', 5, 'Permafrost Runway Sag', 'WEATHER TERRAIN WARFARE · PASS3', 'Thawing subsoil cracking concrete heavy-lift tarmac slab'],
  ['CIN_GLACIER_CREVASSE_LINE', 'ARMOR_MOUNTAIN', 'armor_mountain', 'night', 5, 'Glacier Crevasse Line', 'WEATHER TERRAIN WARFARE · PASS3', 'Thermal scan revealing hidden snow-bridge fracture lines'],
  ['CIN_FOG_BANK_OPTIC_BLIND', 'ARMOR_MOUNTAIN', 'armor_mountain', 'night', 5, 'Fog Bank Optic Blind', 'WEATHER TERRAIN WARFARE · PASS3', 'Optical camera whited out while SAR radar reads clear'],
  ['CIN_ZOOM_OUT_WORLD_SILENCE', 'WAR_ROOMS', 'war_room_palace', 'night', 5, 'Zoom Out World Silence', 'OUTRO CLIFFHANGER REVEALS · PASS3', 'Camera pulling straight from target room to silent dark Earth'],
  ['CIN_CLASSIFIED_FOLDER_SLAM', 'WAR_ROOMS', 'war_room_palace', 'night', 5, 'Classified Folder Slam', 'OUTRO CLIFFHANGER REVEALS · PASS3', 'Final case file snapping shut with open-question tab'],
  ['CIN_UNANSWERED_RADAR_BLIP', 'WAR_ROOMS', 'war_room_palace', 'night', 5, 'Unanswered Radar Blip', 'OUTRO CLIFFHANGER REVEALS · PASS3', 'Single unknown amber return blinking at outer sweep edge'],
  ['CIN_SPLIT_OUTCOME_FORK', 'WAR_ROOMS', 'war_room_palace', 'night', 5, 'Split Outcome Fork', 'OUTRO CLIFFHANGER REVEALS · PASS3', 'Dual diverging timelines flashing red escalation vs cyan truce'],
  ['CIN_POWER_DOWN_BLACKOUT', 'WAR_ROOMS', 'war_room_palace', 'night', 5, 'Power Down Blackout', 'OUTRO CLIFFHANGER REVEALS · PASS3', 'Command wall dying sector by sector into final silence'],
  ['CIN_LOOP_CLOCK_RESET', 'WAR_ROOMS', 'war_room_palace', 'night', 5, 'Loop Clock Reset', 'OUTRO CLIFFHANGER REVEALS · PASS3', 'Final second sweeping back into exact opening frame hook'],
  ['CIN_SINGLE_TRACE_REMAIN', 'WAR_ROOMS', 'war_room_palace', 'night', 5, 'Single Trace Remain', 'OUTRO CLIFFHANGER REVEALS · PASS3', 'Entire network fading until one blinking wire survives'],
  ['CIN_HORIZON_SHADOW_ARRIVE', 'WAR_ROOMS', 'war_room_palace', 'night', 5, 'Horizon Shadow Arrive', 'OUTRO CLIFFHANGER REVEALS · PASS3', 'Distant second silhouette emerging behind first crest'],
  ['CIN_RETICLE_SHIFT_NEXT', 'WAR_ROOMS', 'war_room_palace', 'night', 5, 'Reticle Shift Next', 'OUTRO CLIFFHANGER REVEALS · PASS3', 'HUD diamond releasing current target to snap onto next'],
  ['CIN_SEISMIC_AFTERSHOCK_ECHO', 'WAR_ROOMS', 'war_room_palace', 'night', 5, 'Seismic Aftershock Echo', 'OUTRO CLIFFHANGER REVEALS · PASS3', 'Flatline seismograph twitching once on final frame'],
  ['ORBIT360_SUPERTANKER_WIREFRAME', 'NAVAL', 'fleet_naval', 'night', 6, '360° Supertanker Wireframe', 'THREE.JS ORBIT · WIREFRAME TO SOLID', '360-degree orbital turntable view of wireframe-to-solid supertanker'],
  ['ORBIT360_DESTROYER_VLS_DECK', 'NAVAL', 'fleet_naval', 'night', 6, '360° Destroyer VLS Deck', 'THREE.JS ORBIT · VLS CELLS', '360-degree orbital turntable over guided-missile destroyer VLS deck'],
  ['ORBIT360_QUADCOPTER_SWARM', 'DRONE_STRIKE', 'air_orbital', 'night', 6, '360° Quadcopter Swarm', 'THREE.JS ORBIT · SWARM MESH', '360-degree orbital view of autonomous quadcopter swarm formation'],
  ['ORBIT360_DIRECTED_ENERGY_LASER', 'MODERN_ESCALATION', 'air_orbital', 'night', 6, '360° Laser Dome Turret', 'THREE.JS ORBIT · DEW SYSTEM', '360-degree orbital turntable of directed-energy laser air defense'],
  ['ORBIT360_EARTH_CHOKEPOINT_GLOBE', 'WAR_ROOMS', 'aftermath_map', 'night', 6, '360° Chokepoint Globe', 'THREE.JS ORBIT · GLOBAL ARC', '360-degree rotating Earth chokepoint globe with sea lanes'],
  ['ORBIT360_STRAIT_CORRIDOR_FLYBY', 'NAVAL', 'aftermath_map', 'night', 6, '360° Strait Corridor', 'THREE.JS ORBIT · FLYBY', '360-degree flyby over narrow maritime strait corridor'],
  ['ORBIT360_MISSILE_BOAT_PACK', 'NAVAL', 'fleet_naval', 'night', 6, '360° Missile Boat Pack', 'THREE.JS ORBIT · FAST ATTACK', '360-degree turntable around fast-attack missile boat pack'],
  ['ORBIT360_STEALTH_FIGHTER_RCS', 'AIR_ORBITAL', 'air_orbital', 'night', 6, '360° Stealth Fighter RCS', 'THREE.JS ORBIT · LOW OBSERVABLE', '360-degree turntable inspecting stealth fighter radar signature'],
  ['ORBIT360_NUCLEAR_SUB_HULL', 'NAVAL', 'fleet_naval', 'night', 6, '360° Nuclear Sub Hull', 'THREE.JS ORBIT · SILENT SERVICE', '360-degree orbital view of nuclear ballistic submarine hull'],
  ['ORBIT360_MAIN_BATTLE_TANK', 'ARMOR_MOUNTAIN', 'armor_mountain', 'night', 6, '360° Main Battle Tank', 'THREE.JS ORBIT · ARMOR RIG', '360-degree turntable around modern main battle tank silhouette'],
  ['ORBIT360_RECON_SATELLITE_PASS', 'ORBITAL_STRIKE', 'air_orbital', 'night', 6, '360° Recon Satellite', 'THREE.JS ORBIT · LEO BUS', '360-degree turntable of low-Earth-orbit reconnaissance satellite'],
  ['ORBIT360_UNDERGROUND_TEST_SHAFT', 'MISSILE_LAUNCH', 'war_room_palace', 'night', 6, '360° Underground Test Shaft', 'THREE.JS ORBIT · CUTAWAY', '360-degree cutaway turntable of subterranean missile/test shaft'],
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

  if (isExpansion100SceneId(normId)) {
    const meta = getExpansionMeta(normId);
    const extDef: SceneDef = {
      id: normId as SceneId,
      index: 950,
      group: 'WAR_ROOM',
      label: normId.replace(/_/g, ' '),
      archetype: 'war_room',
      light: 'night',
      durationSec: 3.5,
      subtitle: (meta?.pillar ?? 'EXPANSION').replace(/_/g, ' '),
      aiHint: meta?.visualNote ?? normId,
      isFallback: false,
    };
    BY_ID.set(normId as SceneId, extDef);
    return extDef;
  }

  if (isOrbit360ViewId(normId)) {
    const meta = getOrbit360Meta(normId);
    const orbDef: SceneDef = {
      id: normId as SceneId,
      index: 980,
      group: 'LIVE_SIM',
      label: normId.replace(/_/g, ' '),
      archetype: 'naval',
      light: 'night',
      durationSec: 3.8,
      subtitle: '360° ORBITAL TURNTABLE VIEW',
      aiHint: meta?.note ?? normId,
      isFallback: false,
    };
    BY_ID.set(normId as SceneId, orbDef);
    return orbDef;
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
  if (isForgeSceneId(v) || isExpansion100SceneId(v) || isOrbit360ViewId(v)) return true;
  const norm = v.trim().toUpperCase().replace(/[\s-]+/g, '_');
  const entry = BY_ID.get(v as SceneId) ?? BY_ID.get(norm as SceneId);
  return Boolean(entry && !entry.isFallback);
}

export function scenesInGroup(g: SceneGroup): SceneDef[] {
  return getAllCatalogScenes().filter((d) => d.group === g);
}
