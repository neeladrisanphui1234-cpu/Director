// Compute & Iron — 200 Cinematic Scenes Upgraded to Native AI Studio PASS3 Helpers (v27)
// Zero blue gridlines. Zero sterile wireframe boxes.
// Reuses real engine backdrop, clouds, sea, mountains, skyline, ship, sub, jet, heli,
// tank, ifv, truck, soldier, missile, satellite, contactShadow, glowAt, muzzleFlash,
// sparks, dust, drawImpactBloom, drawInterceptShatter25D, drawMastFlag, posterDoc,
// drawLayeredHorizon, drawAmbientMotes, and drawTacticalBallisticMap2D.

export type CinematicSceneDrawer = (s: any) => void;

export interface CinematicSceneMeta {
  id: string;
  pillar: string;
  archetype: string;
  defaultSfx: string;
  captionPos: "top" | "bottom";
  polishStatus: string;
  visualNote: string;
}

export const EXPANSION_200_SCENE_IDS: readonly string[] = [
  "CIN_SILO_MONOLITH_OPEN",
  "CIN_CARRIER_BOW_EMERGENCE",
  "CIN_RADAR_DOME_STORM",
  "CIN_SUB_CONNING_BREAK",
  "CIN_MISSILE_FOREST_DAWN",
  "CIN_REACTOR_COOLING_MIST",
  "CIN_BUNKER_BLAST_DOOR_PART",
  "CIN_SAT_SHADOW_ECLIPSE",
  "CIN_CHIP_WAFER_MONOLITH",
  "CIN_WAR_ROOM_TABLE_IGNITE",
  "CIN_ULTIMATUM_CLOCK_WALL",
  "CIN_TREATY_PEN_FREEZE",
  "CIN_EMBASSY_CONVOY_NIGHT",
  "CIN_HOTLINE_RED_PULSE",
  "CIN_SUMMIT_FLAG_STANDOFF",
  "CIN_EXPULSION_SEAL_SLAM",
  "CIN_SANCTION_LEDGER_DROP",
  "CIN_CEASEFIRE_PEN_DRAFT",
  "CIN_EMERGENCY_UN_GAVEL",
  "CIN_BACKCHANNEL_DEAD_DROP",
  "CIN_PERISCOPE_RISE_BREAK",
  "CIN_BALLAST_BLOW_STREAM",
  "CIN_TORPEDO_TUBE_FLOOD",
  "CIN_SONAR_WATERFALL_PING",
  "CIN_CONTROL_ROOM_REDLIGHT",
  "CIN_THERMOCLINE_DIVE_SLOPE",
  "CIN_PROPULSOR_CAVITATION",
  "CIN_ESCAPE_TRUNK_HATCH",
  "CIN_ICE_KEEL_CLEARANCE",
  "CIN_ULTRA_LOW_FREQ_ARRAY",
  "CIN_HMCS_OFF_BORESIGHT",
  "CIN_AFTERBURNER_DIAMONDS",
  "CIN_BVR_MAR_ZONE_RING",
  "CIN_FLARE_SPREAD_CURTAIN",
  "CIN_SUPERSONIC_VAPOR_CONE",
  "CIN_CANOPY_EJECTION_PULL",
  "CIN_TANKER_DROGUE_LOCK",
  "CIN_TERRAIN_FOLLOW_RADAR",
  "CIN_AWACS_DATA_LINK_FAN",
  "CIN_STEALTH_BAY_SNAP_OPEN",
  "CIN_HOWITZER_RECOIL_SNAP",
  "CIN_COUNTER_BATTERY_ARC",
  "CIN_SHELL_CASING_PYRAMID",
  "CIN_TRENCH_PERISCOPE_SLIT",
  "CIN_PRECISION_GLIDE_FIN",
  "CIN_BARRAGE_CREEP_GRID",
  "CIN_BREECH_BLOCK_SLAM",
  "CIN_SIEGE_CRATER_CONTOURS",
  "CIN_DRONE_SPOTTER_CORRECTION",
  "CIN_SHOOT_AND_SCOOT_VECTOR",
  "CIN_EUV_TIN_DROP_PLASMA",
  "CIN_BRAGG_MIRROR_BOUNCE",
  "CIN_WAFER_FOUP_ROBOT_RAIL",
  "CIN_LITHO_RETICLE_SCAN",
  "CIN_DIE_DICING_BLADE_PASS",
  "CIN_TSV_STACK_ELEVATION",
  "CIN_ULTRA_PURE_WATER_LOOP",
  "CIN_CLEANROOM_ISO1_AIRFLOW",
  "CIN_PACKAGING_INTERPOSER",
  "CIN_YIELD_MAP_DEFECT_SWEEP",
  "CIN_LIQUID_COOLING_AISLE",
  "CIN_GPU_RACK_THERMAL_WALL",
  "CIN_NVLINK_OPTICAL_SPINE",
  "CIN_TRANSFORMER_ATTENTION",
  "CIN_SUBSTATION_STEPDOWN_BAY",
  "CIN_CHECKPOINT_SYNC_PULSE",
  "CIN_HBM_BANDWIDTH_THROTTLE",
  "CIN_CLUSTER_OUTAGE_CASCADE",
  "CIN_INFERENCE_LATENCY_RACE",
  "CIN_DATACENTER_POWER_FENCE",
  "CIN_SAR_CLOUD_PIERCE_BEAM",
  "CIN_OPTICAL_ZOOM_REENTRY",
  "CIN_LASER_CROSSLINK_MESH",
  "CIN_LEO_SUN_SYNC_PASS",
  "CIN_ASAT_INTERCEPT_NODE",
  "CIN_DEBRIS_CLOUD_SHELL",
  "CIN_RADAR_CALIBRATION_TARP",
  "CIN_GROUND_DISH_AZIMUTH",
  "CIN_GPS_ATOMIC_CLOCK_DRIFT",
  "CIN_SIGNAL_GEOLOCATION_TDOA",
  "CIN_TRANSFORMER_ARC_FLASH",
  "CIN_HYDRO_SPILLWAY_SURGE",
  "CIN_CENTRIFUGE_CASCADE_HALL",
  "CIN_GRID_FREQ_DIP_ALARM",
  "CIN_LNG_TERMINAL_FLARE",
  "CIN_PIPELAY_BARGE_STERN",
  "CIN_SOLAR_FARM_HAIL_SHADOW",
  "CIN_BLACK_START_GENERATOR",
  "CIN_BATTERY_MEGA_PACK_WALL",
  "CIN_REFINERY_CRACKING_TOWER",
  "CIN_BRIDGE_RADAR_WATCH",
  "CIN_TUG_ESCORT_TOWLINE",
  "CIN_MINESWEEPER_PARAVANE",
  "CIN_ILLUMINATION_FLARE_SEA",
  "CIN_AIS_TRANSPONDER_DROP",
  "CIN_FAST_ATTACK_WAKE_FAN",
  "CIN_STRAIT_CHOKE_CROSSING",
  "CIN_CARGO_MANIFEST_AUDIT",
  "CIN_ANCHORAGE_WAITING_RING",
  "CIN_COASTAL_BATTERY_SHUTTER",
  "CIN_NVG_RIDGE_CREST_LINE",
  "CIN_THERMAL_SENTRY_SCAN",
  "CIN_FAST_ROPE_DROP_SHAFT",
  "CIN_IR_STROBE_BEACON_PULSE",
  "CIN_URBAN_CORNER_PIE_ARC",
  "CIN_BREACH_CHARGE_SHOCK",
  "CIN_DRONE_WINDOW_RECON",
  "CIN_OVERWATCH_RETICLE_WIND",
  "CIN_SIGNAL_FLARE_EXTRACTION",
  "CIN_RADIO_SQUELCH_SILENCE",
  "CIN_SILO_LID_RETRACT_GRIND",
  "CIN_LOX_BOILOFF_CURTAIN",
  "CIN_UMBILICAL_SNAP_RELEASE",
  "CIN_COLD_LAUNCH_POP_IGNITE",
  "CIN_FLAME_TRENCH_EXHAUST",
  "CIN_GYRO_GIMBAL_SPINUP",
  "CIN_STAGE_SEP_RING_FLASH",
  "CIN_MIRV_BUS_DISPENSE_ARC",
  "CIN_REENTRY_PLASMA_SHEATH",
  "CIN_LAUNCH_KEY_DUAL_TURN",
  "CIN_SWIFT_NODE_DISCONNECT",
  "CIN_GOLD_VAULT_PALLET_STACK",
  "CIN_BOND_YIELD_CLIFF_DROP",
  "CIN_DARK_POOL_LEDGER_FLOW",
  "CIN_INSURANCE_P_AND_I_PULL",
  "CIN_FX_RESERVE_FREEZE_LOCK",
  "CIN_COMMODITY_SPREAD_SPLIT",
  "CIN_CHIP_EXPORT_LIST_ADD",
  "CIN_CONTAINER_REPRICE_SPIKE",
  "CIN_SWAP_LINE_RESCUE_LINK",
  "CIN_TELETYPE_CRISIS_PRINT",
  "CIN_GLASS_PLOT_BOARD_MARK",
  "CIN_BUNKER_ROTARY_PHONE",
  "CIN_MAP_PIN_FRONT_ADVANCE",
  "CIN_RECON_FILM_CANISTER",
  "CIN_SONOBUOY_CHAIN_DEPLOY",
  "CIN_RADAR_WALL_CHAIN_HOME",
  "CIN_ARCHIVE_MICROFICHE_ZOOM",
  "CIN_BERLIN_CHECKPOINT_LAMP",
  "CIN_AIRLIFT_CORRIDOR_STREAM",
  "CIN_RAIL_FLATCAR_ARMOR",
  "CIN_BRIDGE_TONNAGE_LIMIT",
  "CIN_FUEL_BLADDER_DEPOT_GRID",
  "CIN_AMMO_PALLET_CONVEYOR",
  "CIN_ICE_ROAD_SHEAR_CRACK",
  "CIN_PORT_CRANE_GANTRY_LINE",
  "CIN_AIRDROP_PALLET_CHUTES",
  "CIN_REPAIR_DEPOT_WELD_ARC",
  "CIN_SPARE_PARTS_LEAD_CLOCK",
  "CIN_DUAL_GAUGE_BOGIE_SWAP",
  "CIN_AIRLOCK_NEG_PRESSURE",
  "CIN_HEPA_FILTER_FLOW_WALL",
  "CIN_SEALED_CRYO_CANISTER",
  "CIN_THERMAL_GATE_SCAN_ROW",
  "CIN_DECON_MIST_CHAMBER",
  "CIN_CENTRIFUGE_ROTOR_SPIN",
  "CIN_BIOSAFETY_STATUS_FLIP",
  "CIN_PCR_AMPLIFICATION_CURVE",
  "CIN_LAB_SUPPLY_COLD_CHAIN",
  "CIN_QUARANTINE_RING_MAP",
  "CIN_CRYOSTAT_GOLD_TIER",
  "CIN_FIBER_OPTIC_MICRO_TAP",
  "CIN_FARADAY_SHIELD_CHAMBER",
  "CIN_LATTICE_CRYPTO_GRID",
  "CIN_KEY_ROTATION_COUNTDOWN",
  "CIN_TEMPEST_RF_LEAK_TRACE",
  "CIN_AIRGAP_USB_DROP_ALERT",
  "CIN_QUBIT_COHERENCE_DECAY",
  "CIN_HARDWARE_HSM_TAMPER",
  "CIN_BOTNET_C2_NODE_SWARM",
  "CIN_MOUNTAIN_HANGAR_CAVE",
  "CIN_CARRIER_DECK_ELEVATOR",
  "CIN_SUB_PEN_CONCRETE_ROOF",
  "CIN_COMMAND_SPRING_FLOOR",
  "CIN_DEEP_SHAFT_ELEVATOR",
  "CIN_DAM_TURBINE_HALL_CUT",
  "CIN_DRY_DOCK_CAISSON_DRAIN",
  "CIN_HARDENED_FUEL_CAVERN",
  "CIN_RAIL_TUNNEL_MISSILE_BAY",
  "CIN_OVER_HORIZON_ARRAY_WALL",
  "CIN_HIMALAYAN_WHITEOUT_PASS",
  "CIN_MONSOON_MUD_CONVOY",
  "CIN_DESERT_HABOOB_WALL",
  "CIN_ARCTIC_SEA_ICE_SHEAR",
  "CIN_HIGH_ALT_OXYGEN_DROP",
  "CIN_VOLCANIC_ASH_NOFLY",
  "CIN_STORM_SURGE_PORT_BREACH",
  "CIN_PERMAFROST_RUNWAY_SAG",
  "CIN_GLACIER_CREVASSE_LINE",
  "CIN_FOG_BANK_OPTIC_BLIND",
  "CIN_ZOOM_OUT_WORLD_SILENCE",
  "CIN_CLASSIFIED_FOLDER_SLAM",
  "CIN_UNANSWERED_RADAR_BLIP",
  "CIN_SPLIT_OUTCOME_FORK",
  "CIN_POWER_DOWN_BLACKOUT",
  "CIN_LOOP_CLOCK_RESET",
  "CIN_SINGLE_TRACE_REMAIN",
  "CIN_HORIZON_SHADOW_ARRIVE",
  "CIN_RETICLE_SHIFT_NEXT",
  "CIN_SEISMIC_AFTERSHOCK_ECHO",
];

export const EXPANSION_200_MANIFEST: readonly CinematicSceneMeta[] = [
  { id: "CIN_SILO_MONOLITH_OPEN", pillar: "BRUTALIST_MONOLITH_HOOKS", archetype: "silhouette_brutalist", defaultSfx: "bass_hit", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V27", visualNote: "Brutalist concrete silo shaft under lone amber floodlight" },
  { id: "CIN_CARRIER_BOW_EMERGENCE", pillar: "BRUTALIST_MONOLITH_HOOKS", archetype: "parallax_horizon", defaultSfx: "fog_horn", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V27", visualNote: "Towering dark carrier prow cutting through cyan sea mist" },
  { id: "CIN_RADAR_DOME_STORM", pillar: "BRUTALIST_MONOLITH_HOOKS", archetype: "silhouette_brutalist", defaultSfx: "radar_ping", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V27", visualNote: "Geodesic radar dome silhouetted against sheet lightning" },
  { id: "CIN_SUB_CONNING_BREAK", pillar: "BRUTALIST_MONOLITH_HOOKS", archetype: "parallax_horizon", defaultSfx: "sonar_ping", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V27", visualNote: "Black submarine sail breaking mirror-still midnight water" },
  { id: "CIN_MISSILE_FOREST_DAWN", pillar: "BRUTALIST_MONOLITH_HOOKS", archetype: "silhouette_brutalist", defaultSfx: "bass_hit", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V27", visualNote: "Row of vertical launcher tubes vanishing into fog" },
  { id: "CIN_REACTOR_COOLING_MIST", pillar: "BRUTALIST_MONOLITH_HOOKS", archetype: "silhouette_brutalist", defaultSfx: "hum_low", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V27", visualNote: "Hyperbolic cooling tower rim-lit by sodium vapor plume" },
  { id: "CIN_BUNKER_BLAST_DOOR_PART", pillar: "BRUTALIST_MONOLITH_HOOKS", archetype: "cutaway_blueprint", defaultSfx: "metal_slam", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V27", visualNote: "Ten-ton steel blast door sliding open over amber floor slit" },
  { id: "CIN_SAT_SHADOW_ECLIPSE", pillar: "BRUTALIST_MONOLITH_HOOKS", archetype: "orbital_arc_globe", defaultSfx: "orbital_hum", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V27", visualNote: "Recon satellite gliding across Earth terminator shadow line" },
  { id: "CIN_CHIP_WAFER_MONOLITH", pillar: "BRUTALIST_MONOLITH_HOOKS", archetype: "silhouette_brutalist", defaultSfx: "servo_whir", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V27", visualNote: "Giant silicon wafer rotating like a monolithic mirror" },
  { id: "CIN_WAR_ROOM_TABLE_IGNITE", pillar: "BRUTALIST_MONOLITH_HOOKS", archetype: "conduit_flow_network", defaultSfx: "switch_click", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V27", visualNote: "Dark war room table powering up sector by sector" },
  { id: "CIN_ULTIMATUM_CLOCK_WALL", pillar: "DARK_DIPLOMACY_CRISIS", archetype: "kinetic_timeline_strip", defaultSfx: "tick_clock", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V27", visualNote: "Countdown wall clock racing toward midnight treaty expiry" },
  { id: "CIN_TREATY_PEN_FREEZE", pillar: "DARK_DIPLOMACY_CRISIS", archetype: "dossier_evidence", defaultSfx: "paper_slide", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V27", visualNote: "Fountain pen poised above redacted bilateral clause" },
  { id: "CIN_EMBASSY_CONVOY_NIGHT", pillar: "DARK_DIPLOMACY_CRISIS", archetype: "parallax_horizon", defaultSfx: "car_pass", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V27", visualNote: "Armored black sedan motorcade gliding past perimeter bollards" },
  { id: "CIN_HOTLINE_RED_PULSE", pillar: "DARK_DIPLOMACY_CRISIS", archetype: "conduit_flow_network", defaultSfx: "phone_pulse", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V27", visualNote: "Encrypted voice link pulsing between two capital nodes" },
  { id: "CIN_SUMMIT_FLAG_STANDOFF", pillar: "DARK_DIPLOMACY_CRISIS", archetype: "split_screen_duel", defaultSfx: "tension_drone", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V27", visualNote: "Dual flag poles facing off across frozen stone courtyard" },
  { id: "CIN_EXPULSION_SEAL_SLAM", pillar: "DARK_DIPLOMACY_CRISIS", archetype: "dossier_evidence", defaultSfx: "stamp_slam", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V27", visualNote: "Diplomatic persona-non-grata dossier stamped in red" },
  { id: "CIN_SANCTION_LEDGER_DROP", pillar: "DARK_DIPLOMACY_CRISIS", archetype: "kinetic_timeline_strip", defaultSfx: "ticker_click", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V27", visualNote: "Sovereign trade ledger collapsing line by line" },
  { id: "CIN_CEASEFIRE_PEN_DRAFT", pillar: "DARK_DIPLOMACY_CRISIS", archetype: "dossier_evidence", defaultSfx: "paper_slide", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V27", visualNote: "Revised truce line sketched in amber over gray map" },
  { id: "CIN_EMERGENCY_UN_GAVEL", pillar: "DARK_DIPLOMACY_CRISIS", archetype: "silhouette_brutalist", defaultSfx: "gavel_hit", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V27", visualNote: "Curved council chamber glowing under single overhead beam" },
  { id: "CIN_BACKCHANNEL_DEAD_DROP", pillar: "DARK_DIPLOMACY_CRISIS", archetype: "thermal_flir_cam", defaultSfx: "shutter_snap", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V27", visualNote: "Thermal silhouette exchange under concrete overpass" },
  { id: "CIN_PERISCOPE_RISE_BREAK", pillar: "SUBMARINE_SILENT_SERVICE", archetype: "cockpit_hud_horizon", defaultSfx: "hydraulic_hiss", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V27", visualNote: "Periscope mast optics locking onto horizon warship" },
  { id: "CIN_BALLAST_BLOW_STREAM", pillar: "SUBMARINE_SILENT_SERVICE", archetype: "cutaway_blueprint", defaultSfx: "bubble_rush", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V27", visualNote: "High-pressure air purging main ballast tanks in cutaway" },
  { id: "CIN_TORPEDO_TUBE_FLOOD", pillar: "SUBMARINE_SILENT_SERVICE", archetype: "cutaway_blueprint", defaultSfx: "valve_turn", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V27", visualNote: "Torpedo tube outer shutter opening into black abyss" },
  { id: "CIN_SONAR_WATERFALL_PING", pillar: "SUBMARINE_SILENT_SERVICE", archetype: "radar_scope_lock", defaultSfx: "sonar_ping", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V27", visualNote: "Passive sonar bearing trace lighting up amber transient" },
  { id: "CIN_CONTROL_ROOM_REDLIGHT", pillar: "SUBMARINE_SILENT_SERVICE", archetype: "silhouette_brutalist", defaultSfx: "sonar_ping", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V27", visualNote: "Watch officer silhouette bathed in deep red rig lighting" },
  { id: "CIN_THERMOCLINE_DIVE_SLOPE", pillar: "SUBMARINE_SILENT_SERVICE", archetype: "split_screen_duel", defaultSfx: "sub_creak", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V27", visualNote: "Acoustic rays bending off cold ocean layer boundary" },
  { id: "CIN_PROPULSOR_CAVITATION", pillar: "SUBMARINE_SILENT_SERVICE", archetype: "cutaway_blueprint", defaultSfx: "water_churn", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V27", visualNote: "Shrouded pump-jet spinning silently below bubble threshold" },
  { id: "CIN_ESCAPE_TRUNK_HATCH", pillar: "SUBMARINE_SILENT_SERVICE", archetype: "cutaway_blueprint", defaultSfx: "metal_lock", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V27", visualNote: "Submarine rescue mating skirt aligning to escape trunk" },
  { id: "CIN_ICE_KEEL_CLEARANCE", pillar: "SUBMARINE_SILENT_SERVICE", archetype: "parallax_horizon", defaultSfx: "ice_groan", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V27", visualNote: "Nuclear sub threading narrow gap under jagged Arctic ice" },
  { id: "CIN_ULTRA_LOW_FREQ_ARRAY", pillar: "SUBMARINE_SILENT_SERVICE", archetype: "conduit_flow_network", defaultSfx: "hum_low", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V27", visualNote: "VLF shore antenna coupling signal beneath ocean surface" },
  { id: "CIN_HMCS_OFF_BORESIGHT", pillar: "AIR_COMBAT_DOGFIGHT_HUD", archetype: "cockpit_hud_horizon", defaultSfx: "lock_tone", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V27", visualNote: "Helmet reticle slewing 60 degrees off nose to track target" },
  { id: "CIN_AFTERBURNER_DIAMONDS", pillar: "AIR_COMBAT_DOGFIGHT_HUD", archetype: "shockwave_impact_cone", defaultSfx: "jet_roar", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V27", visualNote: "Mach shock diamonds pulsing inside dark exhaust cone" },
  { id: "CIN_BVR_MAR_ZONE_RING", pillar: "AIR_COMBAT_DOGFIGHT_HUD", archetype: "radar_scope_lock", defaultSfx: "radar_lock", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V27", visualNote: "No-escape missile zone collapsing dynamically around bandit" },
  { id: "CIN_FLARE_SPREAD_CURTAIN", pillar: "AIR_COMBAT_DOGFIGHT_HUD", archetype: "parallax_horizon", defaultSfx: "flare_pop", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V27", visualNote: "Twin decoy flare curtains fanning across night clouds" },
  { id: "CIN_SUPERSONIC_VAPOR_CONE", pillar: "AIR_COMBAT_DOGFIGHT_HUD", archetype: "shockwave_impact_cone", defaultSfx: "sonic_boom", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V27", visualNote: "Condensation cone snapping over swept fighter wings" },
  { id: "CIN_CANOPY_EJECTION_PULL", pillar: "AIR_COMBAT_DOGFIGHT_HUD", archetype: "cutaway_blueprint", defaultSfx: "rocket_whoosh", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V27", visualNote: "Zero-zero ejection seat rails clearing shattered canopy" },
  { id: "CIN_TANKER_DROGUE_LOCK", pillar: "AIR_COMBAT_DOGFIGHT_HUD", archetype: "cockpit_hud_horizon", defaultSfx: "metal_clunk", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V27", visualNote: "Refueling probe threading wobbling basket in turbulence" },
  { id: "CIN_TERRAIN_FOLLOW_RADAR", pillar: "AIR_COMBAT_DOGFIGHT_HUD", archetype: "parallax_horizon", defaultSfx: "alarm_beep", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V27", visualNote: "Low-altitude jet hugging jagged canyon contour line" },
  { id: "CIN_AWACS_DATA_LINK_FAN", pillar: "AIR_COMBAT_DOGFIGHT_HUD", archetype: "conduit_flow_network", defaultSfx: "data_ping", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V27", visualNote: "Airborne radar dome fanning encrypted tracks to wingmen" },
  { id: "CIN_STEALTH_BAY_SNAP_OPEN", pillar: "AIR_COMBAT_DOGFIGHT_HUD", archetype: "cutaway_blueprint", defaultSfx: "servo_whir", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V27", visualNote: "Internal weapons bay doors parting for half-second release" },
  { id: "CIN_HOWITZER_RECOIL_SNAP", pillar: "ARTILLERY_SIEGE_CHRONICLES", archetype: "shockwave_impact_cone", defaultSfx: "cannon_boom", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V27", visualNote: "155mm barrel kicking back with muzzle brake blast cone" },
  { id: "CIN_COUNTER_BATTERY_ARC", pillar: "ARTILLERY_SIEGE_CHRONICLES", archetype: "radar_scope_lock", defaultSfx: "radar_ping", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V27", visualNote: "Radar back-tracing incoming shell parabola to firing battery" },
  { id: "CIN_SHELL_CASING_PYRAMID", pillar: "ARTILLERY_SIEGE_CHRONICLES", archetype: "silhouette_brutalist", defaultSfx: "brass_clink", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V27", visualNote: "Steaming brass charges piled outside dusk firing pit" },
  { id: "CIN_TRENCH_PERISCOPE_SLIT", pillar: "ARTILLERY_SIEGE_CHRONICLES", archetype: "cockpit_hud_horizon", defaultSfx: "wind_howl", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V27", visualNote: "Narrow trench optic scanning scarred no-man's-land ridge" },
  { id: "CIN_PRECISION_GLIDE_FIN", pillar: "ARTILLERY_SIEGE_CHRONICLES", archetype: "cutaway_blueprint", defaultSfx: "servo_whir", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V27", visualNote: "Canard steering fins deploying on smart artillery shell" },
  { id: "CIN_BARRAGE_CREEP_GRID", pillar: "ARTILLERY_SIEGE_CHRONICLES", archetype: "kinetic_timeline_strip", defaultSfx: "boom_distant", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V27", visualNote: "Stepped walking barrage advancing 100 meters per phase" },
  { id: "CIN_BREECH_BLOCK_SLAM", pillar: "ARTILLERY_SIEGE_CHRONICLES", archetype: "cutaway_blueprint", defaultSfx: "metal_slam", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V27", visualNote: "Interrupted-screw breech slamming shut over propellant bag" },
  { id: "CIN_SIEGE_CRATER_CONTOURS", pillar: "ARTILLERY_SIEGE_CHRONICLES", archetype: "parallax_horizon", defaultSfx: "wind_low", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V27", visualNote: "Concentric shell craters stretching toward broken horizon" },
  { id: "CIN_DRONE_SPOTTER_CORRECTION", pillar: "ARTILLERY_SIEGE_CHRONICLES", archetype: "thermal_flir_cam", defaultSfx: "radio_chirp", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V27", visualNote: "Overhead spotter reticle bracketing impact offset vector" },
  { id: "CIN_SHOOT_AND_SCOOT_VECTOR", pillar: "ARTILLERY_SIEGE_CHRONICLES", archetype: "split_screen_duel", defaultSfx: "engine_rev", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V27", visualNote: "Self-propelled gun firing then displacing before return fire" },
  { id: "CIN_EUV_TIN_DROP_PLASMA", pillar: "CHIP_FAB_CLEANROOM_CINEMA", archetype: "shockwave_impact_cone", defaultSfx: "laser_zap", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V27", visualNote: "Laser pulsing molten tin droplet into 13.5nm EUV plasma" },
  { id: "CIN_BRAGG_MIRROR_BOUNCE", pillar: "CHIP_FAB_CLEANROOM_CINEMA", archetype: "cutaway_blueprint", defaultSfx: "hum_high", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V27", visualNote: "Sub-atomic flat mirrors folding EUV beam inside vacuum" },
  { id: "CIN_WAFER_FOUP_ROBOT_RAIL", pillar: "CHIP_FAB_CLEANROOM_CINEMA", archetype: "conduit_flow_network", defaultSfx: "servo_whir", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V27", visualNote: "Overhead cleanroom rail ferrying sealed silicon wafer pods" },
  { id: "CIN_LITHO_RETICLE_SCAN", pillar: "CHIP_FAB_CLEANROOM_CINEMA", archetype: "cockpit_hud_horizon", defaultSfx: "laser_scan", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V27", visualNote: "Stepped nanometer mask exposing glowing die grid" },
  { id: "CIN_DIE_DICING_BLADE_PASS", pillar: "CHIP_FAB_CLEANROOM_CINEMA", archetype: "cutaway_blueprint", defaultSfx: "saw_whir", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V27", visualNote: "Diamond saw kerf separating individual AI accelerators" },
  { id: "CIN_TSV_STACK_ELEVATION", pillar: "CHIP_FAB_CLEANROOM_CINEMA", archetype: "cutaway_blueprint", defaultSfx: "data_ping", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V27", visualNote: "Through-silicon vias linking 12 stacked HBM memory dies" },
  { id: "CIN_ULTRA_PURE_WATER_LOOP", pillar: "CHIP_FAB_CLEANROOM_CINEMA", archetype: "conduit_flow_network", defaultSfx: "water_rush", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V27", visualNote: "Closed-loop ultrapure water scrubbers cycling fab floor" },
  { id: "CIN_CLEANROOM_ISO1_AIRFLOW", pillar: "CHIP_FAB_CLEANROOM_CINEMA", archetype: "parallax_horizon", defaultSfx: "air_hiss", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V27", visualNote: "Laminar downward air curtain purging sub-micron dust" },
  { id: "CIN_PACKAGING_INTERPOSER", pillar: "CHIP_FAB_CLEANROOM_CINEMA", archetype: "split_screen_duel", defaultSfx: "click_soft", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V27", visualNote: "CoWoS silicon interposer bridging logic and memory tiles" },
  { id: "CIN_YIELD_MAP_DEFECT_SWEEP", pillar: "CHIP_FAB_CLEANROOM_CINEMA", archetype: "radar_scope_lock", defaultSfx: "beep_soft", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V27", visualNote: "Wafer inspection laser flagging red defect dies in sweep" },
  { id: "CIN_LIQUID_COOLING_AISLE", pillar: "AI_TRAINING_CLUSTER_WAR", archetype: "parallax_horizon", defaultSfx: "pump_hum", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V27", visualNote: "Dark server aisle glowing with cold-plate coolant manifolds" },
  { id: "CIN_GPU_RACK_THERMAL_WALL", pillar: "AI_TRAINING_CLUSTER_WAR", archetype: "thermal_flir_cam", defaultSfx: "fan_roar", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V27", visualNote: "Thermal gradient sweeping 100kW liquid-cooled compute rack" },
  { id: "CIN_NVLINK_OPTICAL_SPINE", pillar: "AI_TRAINING_CLUSTER_WAR", archetype: "conduit_flow_network", defaultSfx: "data_ping", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V27", visualNote: "All-to-all optical fabric linking thousands of GPU nodes" },
  { id: "CIN_TRANSFORMER_ATTENTION", pillar: "AI_TRAINING_CLUSTER_WAR", archetype: "split_screen_duel", defaultSfx: "pulse_fast", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V27", visualNote: "Glowing token attention weights firing across matrix" },
  { id: "CIN_SUBSTATION_STEPDOWN_BAY", pillar: "AI_TRAINING_CLUSTER_WAR", archetype: "cutaway_blueprint", defaultSfx: "hum_high", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V27", visualNote: "High-voltage transformers stepping 345kV into data hall" },
  { id: "CIN_CHECKPOINT_SYNC_PULSE", pillar: "AI_TRAINING_CLUSTER_WAR", archetype: "kinetic_timeline_strip", defaultSfx: "tick_fast", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V27", visualNote: "Distributed training run writing petabyte weight snapshot" },
  { id: "CIN_HBM_BANDWIDTH_THROTTLE", pillar: "AI_TRAINING_CLUSTER_WAR", archetype: "conduit_flow_network", defaultSfx: "alarm_soft", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V27", visualNote: "Memory bus saturation ring flashing amber at bottleneck" },
  { id: "CIN_CLUSTER_OUTAGE_CASCADE", pillar: "AI_TRAINING_CLUSTER_WAR", archetype: "shockwave_impact_cone", defaultSfx: "breaker_trip", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V27", visualNote: "Single rack breaker trip rippling across cluster topology" },
  { id: "CIN_INFERENCE_LATENCY_RACE", pillar: "AI_TRAINING_CLUSTER_WAR", archetype: "split_screen_duel", defaultSfx: "ticker_click", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V27", visualNote: "Token-per-second throughput race across dual chip stacks" },
  { id: "CIN_DATACENTER_POWER_FENCE", pillar: "AI_TRAINING_CLUSTER_WAR", archetype: "silhouette_brutalist", defaultSfx: "wind_low", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V27", visualNote: "Windowless megawatt fortress humming behind security perimeter" },
  { id: "CIN_SAR_CLOUD_PIERCE_BEAM", pillar: "SATELLITE_RECON_KILL_CHAIN", archetype: "orbital_arc_globe", defaultSfx: "radar_ping", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V27", visualNote: "Synthetic aperture radar cutting cleanly through storm deck" },
  { id: "CIN_OPTICAL_ZOOM_REENTRY", pillar: "SATELLITE_RECON_KILL_CHAIN", archetype: "cockpit_hud_horizon", defaultSfx: "zoom_whoosh", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V27", visualNote: "Orbital camera collapsing from continent to tarmac apron" },
  { id: "CIN_LASER_CROSSLINK_MESH", pillar: "SATELLITE_RECON_KILL_CHAIN", archetype: "orbital_arc_globe", defaultSfx: "laser_ping", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V27", visualNote: "Optical inter-satellite beams relaying track across horizon" },
  { id: "CIN_LEO_SUN_SYNC_PASS", pillar: "SATELLITE_RECON_KILL_CHAIN", archetype: "orbital_arc_globe", defaultSfx: "orbital_hum", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V27", visualNote: "Polar revisit cone crossing disputed border every 90 min" },
  { id: "CIN_ASAT_INTERCEPT_NODE", pillar: "SATELLITE_RECON_KILL_CHAIN", archetype: "shockwave_impact_cone", defaultSfx: "impact_crisp", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V27", visualNote: "Kinetic kill vehicle colliding with defunct orbital bus" },
  { id: "CIN_DEBRIS_CLOUD_SHELL", pillar: "SATELLITE_RECON_KILL_CHAIN", archetype: "orbital_arc_globe", defaultSfx: "static_burst", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V27", visualNote: "Fragmentation ring spreading across tilted inclination band" },
  { id: "CIN_RADAR_CALIBRATION_TARP", pillar: "SATELLITE_RECON_KILL_CHAIN", archetype: "thermal_flir_cam", defaultSfx: "beep_soft", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V27", visualNote: "Corner reflector array shining bright under orbital sweep" },
  { id: "CIN_GROUND_DISH_AZIMUTH", pillar: "SATELLITE_RECON_KILL_CHAIN", archetype: "silhouette_brutalist", defaultSfx: "servo_whir", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V27", visualNote: "Parabolic downlink dish slewing across starry ridge" },
  { id: "CIN_GPS_ATOMIC_CLOCK_DRIFT", pillar: "SATELLITE_RECON_KILL_CHAIN", archetype: "kinetic_timeline_strip", defaultSfx: "tick_clock", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V27", visualNote: "Nanosecond timing skew expanding surface position error" },
  { id: "CIN_SIGNAL_GEOLOCATION_TDOA", pillar: "SATELLITE_RECON_KILL_CHAIN", archetype: "radar_scope_lock", defaultSfx: "sonar_ping", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V27", visualNote: "Three intersecting hyperbolas pinning emitter coordinates" },
  { id: "CIN_TRANSFORMER_ARC_FLASH", pillar: "ENERGY_GRID_COLLAPSE", archetype: "shockwave_impact_cone", defaultSfx: "arc_crack", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V27", visualNote: "Substation bushing erupting in white-cyan electric arc" },
  { id: "CIN_HYDRO_SPILLWAY_SURGE", pillar: "ENERGY_GRID_COLLAPSE", archetype: "parallax_horizon", defaultSfx: "water_roar", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V27", visualNote: "Concrete dam floodgates opening dark whitewater curtain" },
  { id: "CIN_CENTRIFUGE_CASCADE_HALL", pillar: "ENERGY_GRID_COLLAPSE", archetype: "parallax_horizon", defaultSfx: "whine_high", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V27", visualNote: "Rows of spinning enrichment cylinders under flat slate roof" },
  { id: "CIN_GRID_FREQ_DIP_ALARM", pillar: "ENERGY_GRID_COLLAPSE", archetype: "kinetic_timeline_strip", defaultSfx: "alarm_beep", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V27", visualNote: "50.00 Hz line frequency plunging toward load-shed cliff" },
  { id: "CIN_LNG_TERMINAL_FLARE", pillar: "ENERGY_GRID_COLLAPSE", archetype: "silhouette_brutalist", defaultSfx: "fire_roar", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V27", visualNote: "Cryogenic export jetty burning amber flare against night sea" },
  { id: "CIN_PIPELAY_BARGE_STERN", pillar: "ENERGY_GRID_COLLAPSE", archetype: "cutaway_blueprint", defaultSfx: "metal_clunk", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V27", visualNote: "Subsea gas pipeline sliding down stinger ramp to seabed" },
  { id: "CIN_SOLAR_FARM_HAIL_SHADOW", pillar: "ENERGY_GRID_COLLAPSE", archetype: "split_screen_duel", defaultSfx: "wind_low", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V27", visualNote: "Utility generation curve collapsing beneath storm front" },
  { id: "CIN_BLACK_START_GENERATOR", pillar: "ENERGY_GRID_COLLAPSE", archetype: "conduit_flow_network", defaultSfx: "engine_start", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V27", visualNote: "Islanded diesel unit re-energizing dead regional grid" },
  { id: "CIN_BATTERY_MEGA_PACK_WALL", pillar: "ENERGY_GRID_COLLAPSE", archetype: "silhouette_brutalist", defaultSfx: "hum_low", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V27", visualNote: "Grid-scale storage bank absorbing sudden spike surge" },
  { id: "CIN_REFINERY_CRACKING_TOWER", pillar: "ENERGY_GRID_COLLAPSE", archetype: "thermal_flir_cam", defaultSfx: "fire_hiss", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V27", visualNote: "Distillation column glowing white-hot in thermal inspection" },
  { id: "CIN_BRIDGE_RADAR_WATCH", pillar: "MARITIME_STRAIT_TENSION", archetype: "radar_scope_lock", defaultSfx: "radar_ping", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V27", visualNote: "Dark warship bridge overlooking crowded strait AIS blips" },
  { id: "CIN_TUG_ESCORT_TOWLINE", pillar: "MARITIME_STRAIT_TENSION", archetype: "parallax_horizon", defaultSfx: "fog_horn", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V27", visualNote: "Dual escort tugs shadowing loaded supertanker in narrow lane" },
  { id: "CIN_MINESWEEPER_PARAVANE", pillar: "MARITIME_STRAIT_TENSION", archetype: "cutaway_blueprint", defaultSfx: "cable_hum", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V27", visualNote: "Towed acoustic sweep gear neutralizing moored contact mine" },
  { id: "CIN_ILLUMINATION_FLARE_SEA", pillar: "MARITIME_STRAIT_TENSION", archetype: "parallax_horizon", defaultSfx: "flare_pop", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V27", visualNote: "Parachute flare drifting slowly over dark pitching swells" },
  { id: "CIN_AIS_TRANSPONDER_DROP", pillar: "MARITIME_STRAIT_TENSION", archetype: "kinetic_timeline_strip", defaultSfx: "static_blip", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V27", visualNote: "Tanker track vanishing from live maritime traffic feed" },
  { id: "CIN_FAST_ATTACK_WAKE_FAN", pillar: "MARITIME_STRAIT_TENSION", archetype: "split_screen_duel", defaultSfx: "boat_roar", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V27", visualNote: "Intercepting patrol craft wakes converging on merchant bow" },
  { id: "CIN_STRAIT_CHOKE_CROSSING", pillar: "MARITIME_STRAIT_TENSION", archetype: "conduit_flow_network", defaultSfx: "horn_distant", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V27", visualNote: "Dual shipping lanes pinching between coastal radar hills" },
  { id: "CIN_CARGO_MANIFEST_AUDIT", pillar: "MARITIME_STRAIT_TENSION", archetype: "dossier_evidence", defaultSfx: "paper_slide", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V27", visualNote: "Bill of lading compared against flagged vessel IMO number" },
  { id: "CIN_ANCHORAGE_WAITING_RING", pillar: "MARITIME_STRAIT_TENSION", archetype: "radar_scope_lock", defaultSfx: "sonar_ping", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V27", visualNote: "Dozens of stalled tankers idling in tight anchorage arc" },
  { id: "CIN_COASTAL_BATTERY_SHUTTER", pillar: "MARITIME_STRAIT_TENSION", archetype: "silhouette_brutalist", defaultSfx: "metal_slam", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V27", visualNote: "Concealed cliffside anti-ship launcher opening over sea" },
  { id: "CIN_NVG_RIDGE_CREST_LINE", pillar: "INFANTRY_NIGHT_OPS_FLIR", archetype: "parallax_horizon", defaultSfx: "boot_crunch", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V27", visualNote: "Phosphor-green team silhouette cresting windswept ridge" },
  { id: "CIN_THERMAL_SENTRY_SCAN", pillar: "INFANTRY_NIGHT_OPS_FLIR", archetype: "thermal_flir_cam", defaultSfx: "wind_low", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V27", visualNote: "Hot silhouette emerging behind cold concrete Jersey barrier" },
  { id: "CIN_FAST_ROPE_DROP_SHAFT", pillar: "INFANTRY_NIGHT_OPS_FLIR", archetype: "silhouette_brutalist", defaultSfx: "rotor_thump", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V27", visualNote: "Black helicopter hovering over rooftop dust vortex" },
  { id: "CIN_IR_STROBE_BEACON_PULSE", pillar: "INFANTRY_NIGHT_OPS_FLIR", archetype: "radar_scope_lock", defaultSfx: "beep_soft", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V27", visualNote: "Invisible helmet beacon pulsing clean friendly ID tick" },
  { id: "CIN_URBAN_CORNER_PIE_ARC", pillar: "INFANTRY_NIGHT_OPS_FLIR", archetype: "cutaway_blueprint", defaultSfx: "boot_soft", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V27", visualNote: "Geometric clearing arc sweeping across dark room doorway" },
  { id: "CIN_BREACH_CHARGE_SHOCK", pillar: "INFANTRY_NIGHT_OPS_FLIR", archetype: "shockwave_impact_cone", defaultSfx: "thump_deep", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V27", visualNote: "Interior door frame flexing under shaped linear breach" },
  { id: "CIN_DRONE_WINDOW_RECON", pillar: "INFANTRY_NIGHT_OPS_FLIR", archetype: "cockpit_hud_horizon", defaultSfx: "prop_buzz", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V27", visualNote: "Micro-quadcopter camera peeking through blown-out lintel" },
  { id: "CIN_OVERWATCH_RETICLE_WIND", pillar: "INFANTRY_NIGHT_OPS_FLIR", archetype: "cockpit_hud_horizon", defaultSfx: "breath_low", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V27", visualNote: "Ballistic wind-hold dots drifting onto ridge target" },
  { id: "CIN_SIGNAL_FLARE_EXTRACTION", pillar: "INFANTRY_NIGHT_OPS_FLIR", archetype: "parallax_horizon", defaultSfx: "flare_hiss", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V27", visualNote: "Amber smoke plume marking landing zone in canyon" },
  { id: "CIN_RADIO_SQUELCH_SILENCE", pillar: "INFANTRY_NIGHT_OPS_FLIR", archetype: "kinetic_timeline_strip", defaultSfx: "static_cutoff", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V27", visualNote: "Encrypted net dropping to dead silence before assault" },
  { id: "CIN_SILO_LID_RETRACT_GRIND", pillar: "MISSILE_SILO_COUNTDOWN", archetype: "cutaway_blueprint", defaultSfx: "metal_grind", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V27", visualNote: "Reinforced concrete hatch rolling aside on heavy tracks" },
  { id: "CIN_LOX_BOILOFF_CURTAIN", pillar: "MISSILE_SILO_COUNTDOWN", archetype: "parallax_horizon", defaultSfx: "steam_hiss", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V27", visualNote: "Supercooled oxygen vapor cascading down launcher skin" },
  { id: "CIN_UMBILICAL_SNAP_RELEASE", pillar: "MISSILE_SILO_COUNTDOWN", archetype: "cutaway_blueprint", defaultSfx: "metal_clunk", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V27", visualNote: "Power and guidance cables whipping free at T-minus zero" },
  { id: "CIN_COLD_LAUNCH_POP_IGNITE", pillar: "MISSILE_SILO_COUNTDOWN", archetype: "shockwave_impact_cone", defaultSfx: "thump_boom", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V27", visualNote: "Gas generator ejecting missile before mid-air main ignition" },
  { id: "CIN_FLAME_TRENCH_EXHAUST", pillar: "MISSILE_SILO_COUNTDOWN", archetype: "shockwave_impact_cone", defaultSfx: "rocket_roar", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V27", visualNote: "Deflected exhaust roaring sideways through concrete duct" },
  { id: "CIN_GYRO_GIMBAL_SPINUP", pillar: "MISSILE_SILO_COUNTDOWN", archetype: "cutaway_blueprint", defaultSfx: "whine_high", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V27", visualNote: "Ring-laser gyroscope aligning inertial reference frame" },
  { id: "CIN_STAGE_SEP_RING_FLASH", pillar: "MISSILE_SILO_COUNTDOWN", archetype: "orbital_arc_globe", defaultSfx: "thump_soft", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V27", visualNote: "First stage falling away as upper vacuum nozzle blooms" },
  { id: "CIN_MIRV_BUS_DISPENSE_ARC", pillar: "MISSILE_SILO_COUNTDOWN", archetype: "orbital_arc_globe", defaultSfx: "servo_whir", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V27", visualNote: "Multiple warhead trajectories fanning across upper atmosphere" },
  { id: "CIN_REENTRY_PLASMA_SHEATH", pillar: "MISSILE_SILO_COUNTDOWN", archetype: "shockwave_impact_cone", defaultSfx: "wind_roar", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V27", visualNote: "Hypersonic nosecone blazing amber through thick mesosphere" },
  { id: "CIN_LAUNCH_KEY_DUAL_TURN", pillar: "MISSILE_SILO_COUNTDOWN", archetype: "split_screen_duel", defaultSfx: "switch_click", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V27", visualNote: "Synchronized two-officer launch keys rotating in lockstep" },
  { id: "CIN_SWIFT_NODE_DISCONNECT", pillar: "FINANCIAL_SANCTIONS_WEAPON", archetype: "conduit_flow_network", defaultSfx: "breaker_trip", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V27", visualNote: "Central bank gateway severed from global settlement mesh" },
  { id: "CIN_GOLD_VAULT_PALLET_STACK", pillar: "FINANCIAL_SANCTIONS_WEAPON", archetype: "silhouette_brutalist", defaultSfx: "metal_clunk", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V27", visualNote: "Fortified bullion pallets stacked beneath tungsten beam" },
  { id: "CIN_BOND_YIELD_CLIFF_DROP", pillar: "FINANCIAL_SANCTIONS_WEAPON", archetype: "kinetic_timeline_strip", defaultSfx: "ticker_click", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V27", visualNote: "Ten-year sovereign yield spiking sharply on crisis news" },
  { id: "CIN_DARK_POOL_LEDGER_FLOW", pillar: "FINANCIAL_SANCTIONS_WEAPON", archetype: "conduit_flow_network", defaultSfx: "data_ping", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V27", visualNote: "Opaque shell-company transfers bouncing across jurisdictions" },
  { id: "CIN_INSURANCE_P_AND_I_PULL", pillar: "FINANCIAL_SANCTIONS_WEAPON", archetype: "dossier_evidence", defaultSfx: "stamp_slam", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V27", visualNote: "Maritime liability certificate revoked across war-risk zone" },
  { id: "CIN_FX_RESERVE_FREEZE_LOCK", pillar: "FINANCIAL_SANCTIONS_WEAPON", archetype: "dossier_evidence", defaultSfx: "metal_lock", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V27", visualNote: "Central bank foreign-asset ledger locked under freeze order" },
  { id: "CIN_COMMODITY_SPREAD_SPLIT", pillar: "FINANCIAL_SANCTIONS_WEAPON", archetype: "split_screen_duel", defaultSfx: "ticker_click", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V27", visualNote: "Discounted crude barrel widening spread against Brent curve" },
  { id: "CIN_CHIP_EXPORT_LIST_ADD", pillar: "FINANCIAL_SANCTIONS_WEAPON", archetype: "dossier_evidence", defaultSfx: "paper_slide", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V27", visualNote: "Entity list names highlighted in sweeping amber bar" },
  { id: "CIN_CONTAINER_REPRICE_SPIKE", pillar: "FINANCIAL_SANCTIONS_WEAPON", archetype: "kinetic_timeline_strip", defaultSfx: "beep_soft", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V27", visualNote: "Forty-foot freight index jumping overnight on route closure" },
  { id: "CIN_SWAP_LINE_RESCUE_LINK", pillar: "FINANCIAL_SANCTIONS_WEAPON", archetype: "conduit_flow_network", defaultSfx: "switch_click", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V27", visualNote: "Emergency central-bank liquidity bridge stabilizing partner" },
  { id: "CIN_TELETYPE_CRISIS_PRINT", pillar: "HISTORICAL_FLASHPOINT_CINEMA", archetype: "dossier_evidence", defaultSfx: "type_clack", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V27", visualNote: "Urgent embassy cable clattering onto yellow ticker tape" },
  { id: "CIN_GLASS_PLOT_BOARD_MARK", pillar: "HISTORICAL_FLASHPOINT_CINEMA", archetype: "radar_scope_lock", defaultSfx: "grease_pen", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V27", visualNote: "Backlit command glass marked with grease-pencil arrows" },
  { id: "CIN_BUNKER_ROTARY_PHONE", pillar: "HISTORICAL_FLASHPOINT_CINEMA", archetype: "silhouette_brutalist", defaultSfx: "phone_ring", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V27", visualNote: "Heavy black handset resting on bare concrete command desk" },
  { id: "CIN_MAP_PIN_FRONT_ADVANCE", pillar: "HISTORICAL_FLASHPOINT_CINEMA", archetype: "kinetic_timeline_strip", defaultSfx: "pin_click", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V27", visualNote: "Steel marker pins marching across monochrome theater map" },
  { id: "CIN_RECON_FILM_CANISTER", pillar: "HISTORICAL_FLASHPOINT_CINEMA", archetype: "cutaway_blueprint", defaultSfx: "shutter_snap", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V27", visualNote: "Aerial U-2 film spool unrolling over glowing lightbox" },
  { id: "CIN_SONOBUOY_CHAIN_DEPLOY", pillar: "HISTORICAL_FLASHPOINT_CINEMA", archetype: "parallax_horizon", defaultSfx: "splash_soft", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V27", visualNote: "Cold War patrol aircraft dropping listening line across gap" },
  { id: "CIN_RADAR_WALL_CHAIN_HOME", pillar: "HISTORICAL_FLASHPOINT_CINEMA", archetype: "radar_scope_lock", defaultSfx: "radar_ping", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V27", visualNote: "Coastal steel towers painting sweeping early-warning curtain" },
  { id: "CIN_ARCHIVE_MICROFICHE_ZOOM", pillar: "HISTORICAL_FLASHPOINT_CINEMA", archetype: "dossier_evidence", defaultSfx: "scroll_whir", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V27", visualNote: "Microfiche frame snapping onto stamped declassified memo" },
  { id: "CIN_BERLIN_CHECKPOINT_LAMP", pillar: "HISTORICAL_FLASHPOINT_CINEMA", archetype: "silhouette_brutalist", defaultSfx: "wind_low", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V27", visualNote: "Lone guardhouse beam cutting wet cobblestone border fog" },
  { id: "CIN_AIRLIFT_CORRIDOR_STREAM", pillar: "HISTORICAL_FLASHPOINT_CINEMA", archetype: "parallax_horizon", defaultSfx: "prop_drone", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V27", visualNote: "Endless cargo silhouettes queued on three-minute spacing" },
  { id: "CIN_RAIL_FLATCAR_ARMOR", pillar: "LOGISTICS_CONVOY_REALITY", archetype: "parallax_horizon", defaultSfx: "train_clack", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V27", visualNote: "Heavy tanks strapped onto night-bound flatbed rail convoy" },
  { id: "CIN_BRIDGE_TONNAGE_LIMIT", pillar: "LOGISTICS_CONVOY_REALITY", archetype: "cutaway_blueprint", defaultSfx: "stress_creak", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V27", visualNote: "Truss span deflecting under rated main-battle-tank axle load" },
  { id: "CIN_FUEL_BLADDER_DEPOT_GRID", pillar: "LOGISTICS_CONVOY_REALITY", archetype: "conduit_flow_network", defaultSfx: "pump_hum", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V27", visualNote: "Forward collapsible fuel bladders linked via pump manifold" },
  { id: "CIN_AMMO_PALLET_CONVEYOR", pillar: "LOGISTICS_CONVOY_REALITY", archetype: "cutaway_blueprint", defaultSfx: "servo_whir", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V27", visualNote: "Automated warehouse sorting artillery crated lots by caliber" },
  { id: "CIN_ICE_ROAD_SHEAR_CRACK", pillar: "LOGISTICS_CONVOY_REALITY", archetype: "shockwave_impact_cone", defaultSfx: "ice_crack", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V27", visualNote: "Pressure wave running under supply truck crossing frozen lake" },
  { id: "CIN_PORT_CRANE_GANTRY_LINE", pillar: "LOGISTICS_CONVOY_REALITY", archetype: "silhouette_brutalist", defaultSfx: "metal_clunk", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V27", visualNote: "Row of towering quay cranes frozen mid-lift at dusk" },
  { id: "CIN_AIRDROP_PALLET_CHUTES", pillar: "LOGISTICS_CONVOY_REALITY", archetype: "parallax_horizon", defaultSfx: "chute_snap", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V27", visualNote: "Heavy cargo pallets drifting down triple-canopy risers" },
  { id: "CIN_REPAIR_DEPOT_WELD_ARC", pillar: "LOGISTICS_CONVOY_REALITY", archetype: "silhouette_brutalist", defaultSfx: "arc_crack", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V27", visualNote: "Night maintenance bay lit by blinding armor welding sparks" },
  { id: "CIN_SPARE_PARTS_LEAD_CLOCK", pillar: "LOGISTICS_CONVOY_REALITY", archetype: "kinetic_timeline_strip", defaultSfx: "tick_clock", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V27", visualNote: "Turbine blade turnaround stretched across months-long queue" },
  { id: "CIN_DUAL_GAUGE_BOGIE_SWAP", pillar: "LOGISTICS_CONVOY_REALITY", archetype: "split_screen_duel", defaultSfx: "metal_slam", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V27", visualNote: "Freight railcars lifted to swap broad vs standard wheelsets" },
  { id: "CIN_AIRLOCK_NEG_PRESSURE", pillar: "BIOTECH_HAZMAT_CONTAINMENT", archetype: "cockpit_hud_horizon", defaultSfx: "air_hiss", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V27", visualNote: "Differential pressure gauge holding negative pascal seal" },
  { id: "CIN_HEPA_FILTER_FLOW_WALL", pillar: "BIOTECH_HAZMAT_CONTAINMENT", archetype: "conduit_flow_network", defaultSfx: "fan_hum", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V27", visualNote: "Layered particulate scrubber matrix trapping airborne stream" },
  { id: "CIN_SEALED_CRYO_CANISTER", pillar: "BIOTECH_HAZMAT_CONTAINMENT", archetype: "cutaway_blueprint", defaultSfx: "steam_hiss", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V27", visualNote: "Double-walled liquid nitrogen vial locked inside steel drum" },
  { id: "CIN_THERMAL_GATE_SCAN_ROW", pillar: "BIOTECH_HAZMAT_CONTAINMENT", archetype: "thermal_flir_cam", defaultSfx: "beep_soft", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V27", visualNote: "Corridor thermal scanner flagging elevated heat signature" },
  { id: "CIN_DECON_MIST_CHAMBER", pillar: "BIOTECH_HAZMAT_CONTAINMENT", archetype: "parallax_horizon", defaultSfx: "spray_hiss", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V27", visualNote: "Pressurized mist nozzles blanketing suit inside steel bay" },
  { id: "CIN_CENTRIFUGE_ROTOR_SPIN", pillar: "BIOTECH_HAZMAT_CONTAINMENT", archetype: "cutaway_blueprint", defaultSfx: "whine_high", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V27", visualNote: "Micro-sample rotor accelerating quietly inside armored lid" },
  { id: "CIN_BIOSAFETY_STATUS_FLIP", pillar: "BIOTECH_HAZMAT_CONTAINMENT", archetype: "dossier_evidence", defaultSfx: "stamp_slam", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V27", visualNote: "Facility containment rating flipping cleanly to Level 4" },
  { id: "CIN_PCR_AMPLIFICATION_CURVE", pillar: "BIOTECH_HAZMAT_CONTAINMENT", archetype: "kinetic_timeline_strip", defaultSfx: "tick_fast", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V27", visualNote: "Exponential thermal-cycle curve climbing past detect threshold" },
  { id: "CIN_LAB_SUPPLY_COLD_CHAIN", pillar: "BIOTECH_HAZMAT_CONTAINMENT", archetype: "conduit_flow_network", defaultSfx: "data_ping", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V27", visualNote: "Temperature-monitored courier route crossing continent" },
  { id: "CIN_QUARANTINE_RING_MAP", pillar: "BIOTECH_HAZMAT_CONTAINMENT", archetype: "radar_scope_lock", defaultSfx: "alarm_soft", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V27", visualNote: "Concentric response perimeters expanding around port hub" },
  { id: "CIN_CRYOSTAT_GOLD_TIER", pillar: "QUANTUM_CRYPTO_ESPIONAGE", archetype: "silhouette_brutalist", defaultSfx: "hum_low", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V27", visualNote: "Tiered gold dilution refrigerator descending to millikelvin" },
  { id: "CIN_FIBER_OPTIC_MICRO_TAP", pillar: "QUANTUM_CRYPTO_ESPIONAGE", archetype: "cutaway_blueprint", defaultSfx: "laser_ping", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V27", visualNote: "Bent subsea fiber leaking faint optical tap fraction" },
  { id: "CIN_FARADAY_SHIELD_CHAMBER", pillar: "QUANTUM_CRYPTO_ESPIONAGE", archetype: "cutaway_blueprint", defaultSfx: "metal_slam", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V27", visualNote: "Copper-lined RF-proof vault blocking external radio bleed" },
  { id: "CIN_LATTICE_CRYPTO_GRID", pillar: "QUANTUM_CRYPTO_ESPIONAGE", archetype: "conduit_flow_network", defaultSfx: "data_ping", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V27", visualNote: "High-dimensional math lattice resisting brute-force sweep" },
  { id: "CIN_KEY_ROTATION_COUNTDOWN", pillar: "QUANTUM_CRYPTO_ESPIONAGE", archetype: "kinetic_timeline_strip", defaultSfx: "tick_fast", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V27", visualNote: "Session encryption keys rotating every sixty seconds" },
  { id: "CIN_TEMPEST_RF_LEAK_TRACE", pillar: "QUANTUM_CRYPTO_ESPIONAGE", archetype: "thermal_flir_cam", defaultSfx: "static_burst", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V27", visualNote: "Monitor display signal reconstructed from ambient RF glow" },
  { id: "CIN_AIRGAP_USB_DROP_ALERT", pillar: "QUANTUM_CRYPTO_ESPIONAGE", archetype: "dossier_evidence", defaultSfx: "alarm_beep", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V27", visualNote: "Unauthorized peripheral event flagged inside isolated lab" },
  { id: "CIN_QUBIT_COHERENCE_DECAY", pillar: "QUANTUM_CRYPTO_ESPIONAGE", archetype: "split_screen_duel", defaultSfx: "hum_high", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V27", visualNote: "Shielded vs noisy quantum state stability collapsing apart" },
  { id: "CIN_HARDWARE_HSM_TAMPER", pillar: "QUANTUM_CRYPTO_ESPIONAGE", archetype: "cutaway_blueprint", defaultSfx: "switch_click", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V27", visualNote: "Zeroize mesh shredding stored key inside epoxy module" },
  { id: "CIN_BOTNET_C2_NODE_SWARM", pillar: "QUANTUM_CRYPTO_ESPIONAGE", archetype: "conduit_flow_network", defaultSfx: "pulse_fast", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V27", visualNote: "Compromised router nodes synchronizing into DDoS burst" },
  { id: "CIN_MOUNTAIN_HANGAR_CAVE", pillar: "MEGASTRUCTURE_DEFENSE_CUTAWAY", archetype: "cutaway_blueprint", defaultSfx: "echo_low", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V27", visualNote: "Jet squadron parked deep inside granite tunnel vault" },
  { id: "CIN_CARRIER_DECK_ELEVATOR", pillar: "MEGASTRUCTURE_DEFENSE_CUTAWAY", archetype: "cutaway_blueprint", defaultSfx: "hydraulic_hiss", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V27", visualNote: "Armored flight-deck lift hoisting fighter out of hangar bay" },
  { id: "CIN_SUB_PEN_CONCRETE_ROOF", pillar: "MEGASTRUCTURE_DEFENSE_CUTAWAY", archetype: "silhouette_brutalist", defaultSfx: "water_lap", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V27", visualNote: "Four-meter reinforced roof sheltering submarine dry slip" },
  { id: "CIN_COMMAND_SPRING_FLOOR", pillar: "MEGASTRUCTURE_DEFENSE_CUTAWAY", archetype: "cutaway_blueprint", defaultSfx: "metal_creak", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V27", visualNote: "Underground bunker floors suspended on giant shock springs" },
  { id: "CIN_DEEP_SHAFT_ELEVATOR", pillar: "MEGASTRUCTURE_DEFENSE_CUTAWAY", archetype: "parallax_horizon", defaultSfx: "cable_hum", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V27", visualNote: "Vertical service cage dropping 400 meters into bedrock" },
  { id: "CIN_DAM_TURBINE_HALL_CUT", pillar: "MEGASTRUCTURE_DEFENSE_CUTAWAY", archetype: "cutaway_blueprint", defaultSfx: "water_rush", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V27", visualNote: "Spiral steel casing channeling river head into rotor shaft" },
  { id: "CIN_DRY_DOCK_CAISSON_DRAIN", pillar: "MEGASTRUCTURE_DEFENSE_CUTAWAY", archetype: "parallax_horizon", defaultSfx: "pump_hum", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V27", visualNote: "Concrete drydock draining around keel blocks of giant hull" },
  { id: "CIN_HARDENED_FUEL_CAVERN", pillar: "MEGASTRUCTURE_DEFENSE_CUTAWAY", archetype: "cutaway_blueprint", defaultSfx: "pump_hum", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V27", visualNote: "Salt-dome reserve caverns linked via vertical surface riser" },
  { id: "CIN_RAIL_TUNNEL_MISSILE_BAY", pillar: "MEGASTRUCTURE_DEFENSE_CUTAWAY", archetype: "silhouette_brutalist", defaultSfx: "train_clack", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V27", visualNote: "Mobile launcher sliding inside camouflaged rail portal" },
  { id: "CIN_OVER_HORIZON_ARRAY_WALL", pillar: "MEGASTRUCTURE_DEFENSE_CUTAWAY", archetype: "parallax_horizon", defaultSfx: "radar_ping", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V27", visualNote: "Kilometer-wide phased array fence scanning beyond Earth curve" },
  { id: "CIN_HIMALAYAN_WHITEOUT_PASS", pillar: "WEATHER_TERRAIN_WARFARE", archetype: "parallax_horizon", defaultSfx: "wind_howl", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V27", visualNote: "Serrated 17,000-foot ridge vanishing into blowing spindrift" },
  { id: "CIN_MONSOON_MUD_CONVOY", pillar: "WEATHER_TERRAIN_WARFARE", archetype: "split_screen_duel", defaultSfx: "rain_heavy", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V27", visualNote: "Dry-season mobility collapsing across flooded clay corridor" },
  { id: "CIN_DESERT_HABOOB_WALL", pillar: "WEATHER_TERRAIN_WARFARE", archetype: "parallax_horizon", defaultSfx: "wind_roar", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V27", visualNote: "Amber dust wall swallowing low-horizon forward base" },
  { id: "CIN_ARCTIC_SEA_ICE_SHEAR", pillar: "WEATHER_TERRAIN_WARFARE", archetype: "shockwave_impact_cone", defaultSfx: "ice_crack", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V27", visualNote: "Pressure ridge buckling across polar navigation shortcut" },
  { id: "CIN_HIGH_ALT_OXYGEN_DROP", pillar: "WEATHER_TERRAIN_WARFARE", archetype: "kinetic_timeline_strip", defaultSfx: "breath_low", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V27", visualNote: "Helicopter lift ceiling shrinking above 15,000-foot density" },
  { id: "CIN_VOLCANIC_ASH_NOFLY", pillar: "WEATHER_TERRAIN_WARFARE", archetype: "orbital_arc_globe", defaultSfx: "wind_low", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V27", visualNote: "High-altitude ash plume severing trans-Pacific air corridors" },
  { id: "CIN_STORM_SURGE_PORT_BREACH", pillar: "WEATHER_TERRAIN_WARFARE", archetype: "parallax_horizon", defaultSfx: "wave_crash", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V27", visualNote: "Cyclone surge spilling across coastal shipyard seawall" },
  { id: "CIN_PERMAFROST_RUNWAY_SAG", pillar: "WEATHER_TERRAIN_WARFARE", archetype: "cutaway_blueprint", defaultSfx: "stress_creak", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V27", visualNote: "Thawing subsoil cracking concrete heavy-lift tarmac slab" },
  { id: "CIN_GLACIER_CREVASSE_LINE", pillar: "WEATHER_TERRAIN_WARFARE", archetype: "thermal_flir_cam", defaultSfx: "ice_groan", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V27", visualNote: "Thermal scan revealing hidden snow-bridge fracture lines" },
  { id: "CIN_FOG_BANK_OPTIC_BLIND", pillar: "WEATHER_TERRAIN_WARFARE", archetype: "split_screen_duel", defaultSfx: "fog_horn", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V27", visualNote: "Optical camera whited out while SAR radar reads clear" },
  { id: "CIN_ZOOM_OUT_WORLD_SILENCE", pillar: "OUTRO_CLIFFHANGER_REVEALS", archetype: "orbital_arc_globe", defaultSfx: "bass_hit", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V27", visualNote: "Camera pulling straight from target room to silent dark Earth" },
  { id: "CIN_CLASSIFIED_FOLDER_SLAM", pillar: "OUTRO_CLIFFHANGER_REVEALS", archetype: "dossier_evidence", defaultSfx: "stamp_slam", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V27", visualNote: "Final case file snapping shut with open-question tab" },
  { id: "CIN_UNANSWERED_RADAR_BLIP", pillar: "OUTRO_CLIFFHANGER_REVEALS", archetype: "radar_scope_lock", defaultSfx: "sonar_ping", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V27", visualNote: "Single unknown amber return blinking at outer sweep edge" },
  { id: "CIN_SPLIT_OUTCOME_FORK", pillar: "OUTRO_CLIFFHANGER_REVEALS", archetype: "split_screen_duel", defaultSfx: "tension_drone", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V27", visualNote: "Dual diverging timelines flashing red escalation vs cyan truce" },
  { id: "CIN_POWER_DOWN_BLACKOUT", pillar: "OUTRO_CLIFFHANGER_REVEALS", archetype: "silhouette_brutalist", defaultSfx: "breaker_trip", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V27", visualNote: "Command wall dying sector by sector into final silence" },
  { id: "CIN_LOOP_CLOCK_RESET", pillar: "OUTRO_CLIFFHANGER_REVEALS", archetype: "kinetic_timeline_strip", defaultSfx: "tick_clock", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V27", visualNote: "Final second sweeping back into exact opening frame hook" },
  { id: "CIN_SINGLE_TRACE_REMAIN", pillar: "OUTRO_CLIFFHANGER_REVEALS", archetype: "conduit_flow_network", defaultSfx: "static_cutoff", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V27", visualNote: "Entire network fading until one blinking wire survives" },
  { id: "CIN_HORIZON_SHADOW_ARRIVE", pillar: "OUTRO_CLIFFHANGER_REVEALS", archetype: "parallax_horizon", defaultSfx: "fog_horn", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V27", visualNote: "Distant second silhouette emerging behind first crest" },
  { id: "CIN_RETICLE_SHIFT_NEXT", pillar: "OUTRO_CLIFFHANGER_REVEALS", archetype: "cockpit_hud_horizon", defaultSfx: "lock_tone", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V27", visualNote: "HUD diamond releasing current target to snap onto next" },
  { id: "CIN_SEISMIC_AFTERSHOCK_ECHO", pillar: "OUTRO_CLIFFHANGER_REVEALS", archetype: "shockwave_impact_cone", defaultSfx: "thump_deep", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V27", visualNote: "Flatline seismograph twitching once on final frame" },
];

function hashSeed(id: string): number {
  let h = 2166136261;
  for (let i = 0; i < id.length; i++) {
    h ^= id.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) % 10000;
}

function pickComposition(meta: CinematicSceneMeta): string {
  const p = meta.pillar;
  const id = meta.id;
  if (p === "SUBMARINE_SILENT_SERVICE" || id.includes("SUB_") || id.includes("TORPEDO") || id.includes("SONAR") || id.includes("PERISCOPE")) {
    return "naval_sub";
  }
  if (p === "MARITIME_STRAIT_TENSION" || id.includes("CARRIER") || id.includes("TUG") || id.includes("MINESWEEPER") || id.includes("TANKER") || id.includes("ANCHORAGE") || id.includes("PORT_CRANE")) {
    return "naval_fleet";
  }
  if (p === "AIR_COMBAT_DOGFIGHT_HUD" || id.includes("JET") || id.includes("AFTERBURNER") || id.includes("FLARE") || id.includes("AWACS") || id.includes("STEALTH") || id.includes("AIRDROP") || id.includes("AIRLIFT")) {
    return "air_sortie";
  }
  if (p === "SATELLITE_RECON_KILL_CHAIN" || id.includes("SAT_") || id.includes("ORB") || id.includes("LEO_") || id.includes("ASAT") || id.includes("DEBRIS") || id.includes("MIRV") || id.includes("STAGE_SEP") || id.includes("ZOOM_OUT")) {
    return "orbital_pass";
  }
  if (p === "MISSILE_SILO_COUNTDOWN" || id.includes("SILO") || id.includes("COLD_LAUNCH") || id.includes("FLAME_TRENCH") || id.includes("REENTRY")) {
    return "missile_launch";
  }
  if (p === "ARTILLERY_SIEGE_CHRONICLES" || id.includes("HOWITZER") || id.includes("BARRAGE") || id.includes("SHOOT_AND_SCOOT") || id.includes("TRENCH") || id.includes("SHELL")) {
    return "artillery_battle";
  }
  if (p === "INFANTRY_NIGHT_OPS_FLIR" || id.includes("NVG") || id.includes("FAST_ROPE") || id.includes("BREACH") || id.includes("OVERWATCH") || id.includes("URBAN")) {
    return "specops_ground";
  }
  if (p === "LOGISTICS_CONVOY_REALITY" || id.includes("RAIL") || id.includes("CONVOY") || id.includes("BRIDGE") || id.includes("ICE_ROAD") || id.includes("MONSOON")) {
    return "armor_convoy";
  }
  if (p === "DARK_DIPLOMACY_CRISIS" || p === "FINANCIAL_SANCTIONS_WEAPON" || meta.archetype === "dossier_evidence") {
    return "dossier_command";
  }
  if (p === "CHIP_FAB_CLEANROOM_CINEMA" || p === "AI_TRAINING_CLUSTER_WAR" || p === "QUANTUM_CRYPTO_ESPIONAGE" || p === "BIOTECH_HAZMAT_CONTAINMENT") {
    return "facility_cutaway";
  }
  if (p === "ENERGY_GRID_COLLAPSE" || p === "MEGASTRUCTURE_DEFENSE_CUTAWAY") {
    return "industrial_monolith";
  }
  if (p === "WEATHER_TERRAIN_WARFARE") {
    return "mountain_storm";
  }
  if (p === "HISTORICAL_FLASHPOINT_CINEMA") {
    return "coldwar_front";
  }
  return "monolith_horizon";
}

export function createExpansion200Drawers(h: Record<string, any> = {}): Record<string, CinematicSceneDrawer> {
  const {
    CX = 540,
    SCENE_W = 1080,
    SCENE_H = 1920,
    LIGHTS,
    backdrop,
    clouds,
    sea,
    ground,
    mountains,
    skyline,
    building,
    ship,
    sub,
    heli,
    jet,
    tank,
    ifv,
    truck,
    soldier,
    missile,
    satellite,
    contactShadow,
    glowAt,
    muzzleFlash,
    sparks,
    dust,
    ring,
    drawImpactBloom,
    drawInterceptShatter25D,
    drawMastFlag,
    drawAmbientMotes,
    drawMlrsRig,
    drawMlrsRocket,
    posterDoc,
    roadBand,
    shadeHex,
    drawTacticalBallisticMap2D,
    lockedSoldierScale,
  } = h;

  const drawFallbackSky = (c: CanvasRenderingContext2D, top: string, mid: string, bot: string) => {
    const g = c.createLinearGradient(0, 0, 0, SCENE_H);
    g.addColorStop(0, top);
    g.addColorStop(0.55, mid);
    g.addColorStop(1, bot);
    c.fillStyle = g;
    c.fillRect(0, 0, SCENE_W, SCENE_H);
  };

  const getGroundColor = (s: any, fallback: string) => {
    try {
      const col = LIGHTS?.[s?.p?.light]?.ground;
      return col && shadeHex ? shadeHex(col, -0.22) : (col || fallback);
    } catch {
      return fallback;
    }
  };

  const out: Record<string, CinematicSceneDrawer> = {};

  EXPANSION_200_MANIFEST.forEach((meta, idx) => {
    const seed = hashSeed(meta.id);
    const kind = pickComposition(meta);

    out[meta.id] = (s: any) => {
      const c: CanvasRenderingContext2D | undefined = s?.c ?? s?.ctx;
      if (!c) return;
      const t = Number(s?.t) || 0;
      const u = Number(s?.u) || 0;
      const b = s?.b ?? { primary: "#f5c542", accent: "#38bdf8", armor: "#475569", armorHighlight: "#64748b" };
      const pulse = 0.5 + 0.5 * Math.sin(t * 3.8 + seed * 0.01);

      c.save();

      if (kind === "naval_sub") {
        // Real AI Studio submarine breaking horizon + escort frigate + foaming wake
        if (backdrop) backdrop(s, 0.54); else drawFallbackSky(c, "#0c1829", "#18324d", "#071a2b");
        if (clouds) clouds(s, 350, 5, 0.14);
        const horizonY = 930 + (seed % 40) - 20;
        if (glowAt) glowAt(c, CX, horizonY, 540, "#ffd498", 0.18);
        if (sea) sea(s, horizonY, "#246c91", "#051929", 8);
        if (ship) ship(s, b, 825 - (seed % 60), horizonY + 54, 0.36, true);
        const waveY = 1105 + Math.sin(t * 2.1) * 5;
        c.save();
        c.beginPath();
        c.rect(0, 0, SCENE_W, waveY);
        c.clip();
        if (sub) sub(s, b, CX - 30 + Math.sin(t * 0.8) * 18, 1175 - Math.min(28, t * 8), 1.42, seed % 2 === 0);
        c.restore();
        if (drawMastFlag && sub) {
          const bob = Math.sin(t * 1.8 + (CX - 30) * 0.01) * 4;
          drawMastFlag(c, b, CX - 30 + 18, 1175 + bob - 96, 0.88, t, false, "blue");
        }
        // Foaming stern wake (real water motion, zero blue gridlines)
        for (let i = 0; i < 12; i++) {
          const k = (t * 0.82 + i / 12) % 1;
          const wx = CX - 210 - k * 420;
          c.fillStyle = `rgba(220,242,255,${0.62 * (1 - k)})`;
          c.beginPath();
          c.ellipse(wx, waveY + 4 + Math.sin(t * 5 + i) * 3, 28 + k * 54, 6 + k * 7, 0, 0, Math.PI * 2);
          c.fill();
        }
        if (heli) heli(s, b, 180 + ((t * 52) % 720), 660 + Math.sin(t * 2.4) * 9, 0.44, false);
      } else if (kind === "naval_fleet") {
        // Real AI Studio surface strike group with sunlit horizon bloom & escort chopper
        if (backdrop) backdrop(s, 0.52); else drawFallbackSky(c, "#102033", "#244361", "#081b2c");
        if (clouds) clouds(s, 360, 5, 0.16);
        if (glowAt) glowAt(c, CX + ((seed % 200) - 100), 900, 560, "#ffd498", 0.22);
        if (sea) sea(s, 900, "#27779e", "#072235", 8);
        if (heli) heli(s, b, 200 + ((t * 62) % 680), 680 + Math.sin(t * 2.6) * 8, 0.50, false);
        if (ship) {
          for (let i = 0; i < 3; i++) {
            const sx = 280 + i * 235 + Math.sin(t * 1.3 + i) * 6;
            const sy = 995 + i * 145;
            ship(s, b, sx, sy, 0.66 + i * 0.20, i === 2 && seed % 3 === 0);
          }
        }
        if (jet && seed % 2 === 0) {
          jet(s, b, -80 + ((t * 260) % (SCENE_W + 220)), 520 + (seed % 90), 0.64, false);
        }
      } else if (kind === "air_sortie") {
        // Real AI Studio fighter sortie over mountain ridges with missile smoke & contrails
        if (backdrop) backdrop(s, 0.60); else drawFallbackSky(c, "#0e192d", "#243b5c", "#0f172a");
        if (clouds) clouds(s, 420, 6, 0.24);
        if (mountains) mountains(s, 1180, getGroundColor(s, "#1f2937"), 210, 3.2 + (seed % 10) * 0.2);
        if (glowAt) glowAt(c, 820, 480, 420, "#ffb86c", 0.22);
        const jx = 180 + ((t * 210) % 760);
        const jy = 660 + Math.sin(t * 1.9 + seed) * 28;
        if (jet) {
          jet(s, b, jx, jy, 0.98, false);
          jet(s, b, jx - 210, jy + 130, 0.72, false);
        }
        // Exhaust flare heat bloom behind wingman
        if (glowAt) glowAt(c, jx - 95, jy + 4, 72, "#fbbf24", 0.35 + pulse * 0.2);
        if (missile && seed % 2 === 0) {
          const mk = (t * 0.75) % 1;
          missile(c, jx + 60 + mk * 380, jy + 40 - mk * 120, -0.26, 0.62, b.primary, t, true);
        }
      } else if (kind === "orbital_pass") {
        // True dark orbital limb + stars + satellite + arc beam (modeled after orbitalSubsea.ts)
        drawFallbackSky(c, "#04070D", "#0C1626", "#1A2D42");
        for (let i = 0; i < 65; i++) {
          const sx = (i * 179 + seed) % SCENE_W;
          const sy = (i * 251 + 29) % 1280;
          const a = 0.22 + 0.55 * (0.5 + 0.5 * Math.sin(t * (1.2 + (i % 5) * 0.35) + i));
          c.fillStyle = `rgba(220,235,250,${a})`;
          c.fillRect(sx, sy, i % 6 === 0 ? 3 : 2, i % 6 === 0 ? 3 : 2);
        }
        // Curved Earth limb
        c.fillStyle = "#0D1E30";
        c.beginPath();
        c.arc(CX, 2940, 1840, Math.PI * 1.15, Math.PI * 1.85);
        c.fill();
        c.strokeStyle = "rgba(90,180,245,0.45)";
        c.lineWidth = 10;
        c.beginPath();
        c.arc(CX, 2940, 1842, Math.PI * 1.15, Math.PI * 1.85);
        c.stroke();
        const satX = 240 + ((t * 95) % 620);
        const satY = 580 + Math.sin(t * 1.2 + seed) * 32;
        if (satellite) satellite(s, b, satX, satY, 1.15, Math.sin(t * 0.6) * 0.12);
        if (glowAt) glowAt(c, satX, satY, 110, "#38bdf8", 0.24);
        // Clean amber downlink streak to horizon
        c.strokeStyle = "rgba(245,197,66,0.68)";
        c.lineWidth = 4;
        c.beginPath();
        c.moveTo(satX, satY + 24);
        c.lineTo(CX + 90, 1180);
        c.stroke();
        if (ring) ring(c, CX + 90, 1180, 44 + pulse * 36, "#f5c542", 0.65);
      } else if (kind === "missile_launch") {
        // Real AI Studio vertical MLRS/missile launch with ground bloom & rocket plume
        if (backdrop) backdrop(s, 0.62); else drawFallbackSky(c, "#0c1424", "#1e293b", "#0b1220");
        if (clouds) clouds(s, 380, 5, 0.14);
        if (mountains) mountains(s, 1180, getGroundColor(s, "#1f2937"), 190, 4.0);
        if (ground) ground(s, 1180, 0.02);
        if (drawMlrsRig) drawMlrsRig(s, b, CX - 130, 1210, 1.05, -0.62, false, true, false);
        const mk = (t * 0.55) % 1;
        const rx = CX - 60 + mk * 220;
        const ry = 1090 - mk * 620;
        if (drawMlrsRocket) drawMlrsRocket(s, b, rx, ry, -1.22, 1.12, idx);
        else if (missile) missile(c, rx, ry, -1.22, 0.95, b.primary, t, true);
        if (glowAt) glowAt(c, CX - 80, 1110, 260, "#ff9933", 0.38 * (1 - mk * 0.45));
        if (dust) dust(c, CX - 110, 1235, 1.0 + mk * 0.9, 8);
      } else if (kind === "artillery_battle") {
        // Real AI Studio armor fire support with muzzle flash, dust & distant impact bloom
        if (backdrop) backdrop(s, 0.62); else drawFallbackSky(c, "#1a1f2e", "#3b2c26", "#111827");
        if (clouds) clouds(s, 390, 4, 0.18);
        if (mountains) mountains(s, 1140, getGroundColor(s, "#2c2a29"), 200, 3.8);
        if (ground) ground(s, 1140, 0.02);
        if (contactShadow) contactShadow(c, 340, 1230, 175, 28, 0.55);
        const fire = (t % 1.4) < 0.25;
        if (tank) tank(s, b, 340, 1205, 1.08, false, 0, true, fire ? 0.45 : 0, false);
        if (fire && muzzleFlash) muzzleFlash(c, 488, 1168, 0, 1.15, t, "#ffbe55");
        if (drawImpactBloom) drawImpactBloom(c, 810, 1080, 42 + pulse * 58, "#ff9933", 0.55);
        if (sparks) sparks(c, 810, 1080, t, 14, "#fbbf24");
        if (soldier) soldier(s, b, 195, 1225, lockedSoldierScale ? lockedSoldierScale(0.72) : 0.72, false);
      } else if (kind === "specops_ground") {
        // Real AI Studio urban/ridge night op with skyline, grounded soldiers & hovering heli
        if (backdrop) backdrop(s, 0.60); else drawFallbackSky(c, "#070c17", "#152238", "#090f1d");
        if (skyline) skyline(s, 1080, 0.28, "#0b1424");
        if (ground) ground(s, 1140, 0.03);
        if (heli) heli(s, b, CX + 90, 670 + Math.sin(t * 2.2) * 14, 0.76, true);
        if (glowAt) glowAt(c, CX + 60, 740, 320, "#f5c542", 0.16);
        const ss = lockedSoldierScale ? lockedSoldierScale(0.78) : 0.78;
        if (soldier) {
          soldier(s, b, 270, 1215, ss, false);
          soldier(s, b, 430, 1235, ss, false);
          soldier(s, b, 610, 1215, ss, true);
        }
        if (ifv) ifv(s, b, 790, 1190, 0.86, true, true, 0, 0, false);
      } else if (kind === "armor_convoy") {
        // Real AI Studio moving armored convoy on roadBand with grounded contact shadows
        if (backdrop) backdrop(s, 0.62); else drawFallbackSky(c, "#111b2b", "#2a394e", "#0f172a");
        if (clouds) clouds(s, 350, 5, 0.15);
        if (mountains) mountains(s, 1100, getGroundColor(s, "#242c37"), 185, 4.4);
        if (ground) ground(s, 1100, 0.02);
        if (roadBand) roadBand(s, 1185, 135);
        const shift = (t * 95) % 420;
        if (tank) tank(s, b, 260 + shift * 0.4, 1215, 0.92, false, 0, true, 0, true);
        if (ifv) ifv(s, b, 520 + shift * 0.4, 1220, 0.84, false, true, 0, 0, true);
        if (truck) truck(s, b, 770 + shift * 0.4, 1218, 0.82, false, "troops", 0.35, true, true);
        if (dust) dust(c, 190 + shift * 0.4, 1255, 0.9, 6);
      } else if (kind === "dossier_command") {
        // Real AI Studio posterDoc intelligence card over dark atmospheric skyline
        if (backdrop) backdrop(s, 0.56); else drawFallbackSky(c, "#090f1c", "#152033", "#070c16");
        if (skyline) skyline(s, 1160, 0.22, "#0b1220");
        if (posterDoc) {
          posterDoc(c, CX, 870, 680, 520);
        } else if (drawTacticalBallisticMap2D) {
          drawTacticalBallisticMap2D(c, t, u);
        }
      } else if (kind === "facility_cutaway" || kind === "industrial_monolith") {
        // Real AI Studio architectural buildings, rim lighting, ambient motes, zero gridlines
        if (backdrop) backdrop(s, 0.58); else drawFallbackSky(c, "#0a1120", "#17263f", "#0b1322");
        if (mountains) mountains(s, 1120, getGroundColor(s, "#172030"), 150, 2.7);
        if (ground) ground(s, 1120, 0.02);
        if (building) {
          building(c, 220, 740, 210, 400, "#141d2e", "#f5c542", 0.32, seed + 1);
          building(c, 455, 620, 250, 520, "#0f172a", "#38bdf8", 0.38, seed + 2);
          building(c, 730, 800, 175, 340, "#182236", "#f5c542", 0.28, seed + 3);
        }
        if (glowAt) glowAt(c, CX, 880, 380, idx % 2 === 0 ? "#f5c542" : "#38bdf8", 0.24 + pulse * 0.10);
        if (drawAmbientMotes) drawAmbientMotes(c, t, 28, "248,250,252", 340, 1280, 12, -6);
        if (drawInterceptShatter25D && kind === "industrial_monolith" && (t % 2.4) > 1.8) {
          drawInterceptShatter25D(c, CX + 90, 650, Math.min(1, ((t % 2.4) - 1.8) / 0.6), -0.4, b.primary || "#f5c542", b.armor || "#475569", 1, seed);
        }
      } else if (kind === "mountain_storm") {
        // Real AI Studio layered Himalayan ridge silhouettes + drifting storm clouds + patrol
        if (backdrop) backdrop(s, 0.58); else drawFallbackSky(c, "#0d1624", "#1d2c42", "#0f172a");
        if (clouds) clouds(s, 310, 7, 0.34);
        if (mountains) {
          mountains(s, 1020, getGroundColor(s, "#1e293b"), 280, 5.2);
          mountains(s, 1180, getGroundColor(s, "#0f172a"), 220, 2.9);
        }
        if (ground) ground(s, 1180, 0.03);
        if (heli) heli(s, b, 240 + ((t * 78) % 620), 690 + Math.sin(t * 3.1) * 14, 0.56, false);
        if (soldier) soldier(s, b, 420, 1225, lockedSoldierScale ? lockedSoldierScale(0.68) : 0.68, false);
        if (drawAmbientMotes) drawAmbientMotes(c, t, 40, "226,232,240", 260, 1340, 42, 10);
      } else {
        // coldwar_front / monolith_horizon: dramatic skyline + ground + silhouettes + warm amber glow
        if (backdrop) backdrop(s, 0.56); else drawFallbackSky(c, "#0a101d", "#1d283a", "#090e1a");
        if (clouds) clouds(s, 340, 5, 0.15);
        if (glowAt) glowAt(c, CX, 940, 480, "#f5c542", 0.24);
        if (skyline) skyline(s, 1120, 0.25, "#0b1220");
        if (ground) ground(s, 1140, 0.02);
        if (tank) tank(s, b, CX - 130, 1205, 0.96, false, 0, true, 0, false);
        if (soldier) {
          const ss = lockedSoldierScale ? lockedSoldierScale(0.74) : 0.74;
          soldier(s, b, CX + 130, 1225, ss, true);
          soldier(s, b, CX + 205, 1230, ss, true);
        }
        if (drawAmbientMotes) drawAmbientMotes(c, t, 24, "253,230,138", 420, 1260, 10, -8);
      }

      // Single clean upper-left title badge (y=290, zero double-stack headers, zero blue gridlines)
      c.fillStyle = "#f8fafc";
      c.font = '700 28px "JetBrains Mono", monospace';
      c.textAlign = "left";
      c.fillText(meta.id.replace("CIN_", "").replace(/_/g, " "), 78, 290, 820);
      c.fillStyle = "#f5c542";
      c.font = '600 18px "JetBrains Mono", monospace';
      c.fillText(meta.pillar.replace(/_/g, " "), 78, 322, 820);

      c.restore();
    };
  });

  return out;
}
