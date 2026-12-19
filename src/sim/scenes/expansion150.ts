// Compute & Iron — 150 Expansion Scenes Upgraded to Native AI Studio PASS3 Helpers (v28)
// Zero blue gridlines. Zero sterile wireframe boxes.
// Reuses real engine backdrop, clouds, sea, mountains, skyline, ship, sub, jet, heli,
// tank, ifv, truck, soldier, missile, satellite, contactShadow, glowAt, muzzleFlash,
// sparks, dust, drawImpactBloom, drawInterceptShatter25D, drawMastFlag, posterDoc,
// drawAmbientMotes, and roadBand.

export type ExpansionSceneDrawer = (s: any) => void;

export interface ExpansionSceneMeta {
  id: string;
  pillar: string;
  archetype: string;
  defaultSfx: string;
  captionPos: "top" | "bottom";
  polishStatus: string;
  visualNote: string;
}

export const EXPANSION_150_SCENE_IDS: readonly string[] = [
  "STRAIT_LOCKDOWN_ARC",
  "SUBSEA_FIBER_MAP_CUT",
  "PIPELINE_VALVE_SHUTOFF",
  "BORDER_RIVER_CROSSING",
  "SANCTIONS_RING_STAMP",
  "CANAL_CONGESTION_QUEUE",
  "EEZ_RADAR_EXCLUSION",
  "ISLAND_AIRSTRIP_BUILD",
  "REFINERY_FLARE_TELEMETRY",
  "SOVEREIGN_DEBT_GAUGE",
  "EUV_MIRROR_BOUNCE_PATH",
  "CLEANROOM_WAFER_LIFT",
  "HYPERSCALE_GRID_SURGE",
  "COOLING_TOWER_THERMAL",
  "ORBITAL_DEBRIS_SHELL",
  "SAT_CONSTELLATION_MESH",
  "GROUND_STATION_UPLINK",
  "FIBER_LANDING_VAULT",
  "GIGAFACTORY_CELL_FLOW",
  "RARE_EARTH_SMELTER_FLOW",
  "DIESEL_SUB_THERMOCLINE",
  "SONAR_CONVERGENCE_ZONE",
  "MISSILE_BOAT_WOLFPACK",
  "HARBOR_DEPOT_THERMAL_MAP",
  "SEA_MINEFIELD_DRIFT_LANE",
  "ANTISHIP_SEEKER_LOCK",
  "DRYDOCK_CARRIER_REFIT",
  "HOVERCRAFT_BEACH_VECTOR",
  "ACOUSTIC_BUOY_BARRIER",
  "ARCTIC_ICEBREAKER_ROUTE",
  "NIGHT_AIRLIFT_CORRIDOR",
  "PARATROOPER_DROP_ZONE",
  "SAT_REVISIT_CLOCK",
  "SAM_AMBUSH_ENVELOPE",
  "STEALTH_RCS_POLAR",
  "FLARE_DECOY_SPREAD",
  "BUNKER_BUSTER_DEPTH",
  "AWACS_ORBIT_BUBBLE",
  "DRONE_SWARM_RELAY_MESH",
  "TANKER_BOOM_TRANSFER",
  "SEISMIC_WAVEFORM_SPIKE",
  "TEST_SHAFT_SEAL_RIG",
  "EMBASSY_SWEEP_GRID",
  "BACKCHANNEL_LINK_MAP",
  "HOTLINE_SIGNAL_PULSE",
  "WAR_ROOM_STATUS_FLIP",
  "CIPHER_TRAFFIC_BURST",
  "BLACK_TARMAC_ARRIVAL",
  "RADAR_BLACKOUT_GAP",
  "UN_COUNCIL_VOTE_TALLY",
  "PORT_CRANE_QUEUE_MAP",
  "RAIL_GAUGE_BREAKPOINT",
  "CONTAINER_THROUGHPUT_BAR",
  "WAR_INSURANCE_SPIKE",
  "LNG_TANKER_REROUTE",
  "STRATEGIC_RESERVE_GAUGE",
  "CURRENCY_SLIDE_BOARD",
  "CHIP_LEAD_TIME_COUNTER",
  "COST_EXCHANGE_RATIO",
  "WARTIME_FACTORY_SHIFT",
  "AIRLIFT_BRIDGE_CLOCK",
  "DESERT_PINCER_VECTORS",
  "MOUNTAIN_PASS_CUTOFF",
  "COASTAL_BUNKER_SECTOR",
  "NAVAL_BLOCKADE_ARC",
  "RADAR_CHAIN_OVERLAP",
  "ARTILLERY_CREEP_GRID",
  "BORDER_FENCE_STANDOFF",
  "CEASEFIRE_BUFFER_ZONE",
  "CARRIER_PIVOT_TURN",
  "GPS_SPOOF_DRIFT_RING",
  "SCADA_GRID_BLACKOUT",
  "BGP_ROUTE_HIJACK",
  "RADAR_JAMMING_LOBE",
  "DDOS_PACKET_FLOOD",
  "ZERO_DAY_EXPLOIT_CHAIN",
  "DRONE_LINK_HIJACK",
  "CELL_TOWER_STINGRAY",
  "REPEATER_TAP_NODE",
  "AIRGAP_BRIDGE_BREACH",
  "LNG_TERMINAL_THROTTLE",
  "ENRICHMENT_CASCADE_FLOW",
  "SOLAR_DESERT_DC_LINE",
  "HYDRO_DAM_DRAWDOWN",
  "LITHIUM_BRINE_MAP",
  "FERTILIZER_CHOKE_BAR",
  "OIL_SHOCK_SPIKE_CURVE",
  "COAL_STOCKPILE_DAYS",
  "NEON_GAS_SUPPLY_ARC",
  "DESALINATION_OUTAGE",
  "HYPERSONIC_GLIDE_ARC",
  "DIRECTED_ENERGY_BEAM",
  "LOYAL_WINGMAN_SWARM",
  "MICRO_REACTOR_POD",
  "SEABED_GLIDER_PATROL",
  "RAILGUN_CAPACITOR_DUMP",
  "QKD_OPTICAL_LINK",
  "AI_TARGET_FUSION_NODE",
  "MICROWAVE_CUAS_DOME",
  "SPACEPLANE_REENTRY_ARC",
  "CUSTOMS_XRAY_SCAN",
  "PALLET_CRATE_SWAP",
  "STS_GHOST_TRANSFER",
  "SHELL_BANK_HOP",
  "BADGE_CLONE_ACCESS",
  "CHIP_LASER_REMARK",
  "CONTAINER_SEAL_TAMPER",
  "DIPLOMATIC_POUCH_ROUTE",
  "WAREHOUSE_BLINDSPOT_CAM",
  "BORDER_TUNNEL_PROFILE",
  "DSRV_RESCUE_DOCK",
  "DECOMPRESSION_CHAMBER",
  "ROV_CLAW_SALVAGE",
  "CRUSH_DEPTH_GAUGE",
  "EMERGENCY_BALLAST_BLOW",
  "DISTRESS_PING_BEACON",
  "SEABED_WRECK_SONAR",
  "UMBILICAL_LINE_CUT",
  "SUB_ESCAPE_TRUNK",
  "SALVAGE_LIFT_BARGE",
  "FUEL_PUMP_PRICE_FLIP",
  "EMPTY_SHELF_INDEX",
  "BLACKOUT_CITY_BLOCKS",
  "HOSPITAL_GEN_TIMER",
  "AIRPORT_CANCEL_BOARD",
  "MARKET_HALT_BELL",
  "FUEL_QUEUE_AERIAL",
  "PORT_STRIKE_FREEZE",
  "EMERGENCY_CELL_ALERT",
  "FX_EXCHANGE_RUSH",
  "SABOT_ARMOR_PENETRATION",
  "ERA_BLAST_DEFLECT",
  "GLIDE_BOMB_WING_POP",
  "RADAR_HORIZON_DIP",
  "PHASED_ARRAY_STEER",
  "TORPEDO_CAVITATION_TRAIL",
  "CHAFF_DECOY_BLOOM",
  "SONIC_BOOM_CONE",
  "CONCRETE_SHOCK_WAVE",
  "THERMAL_SEEKER_LOCK",
  "STAGE_SEP_PLUME",
  "BOOSTER_BARGE_LANDING",
  "ORBIT_PLANE_CHANGE",
  "LASER_ISL_BEAM",
  "SOLAR_FLARE_STORM",
  "GPU_IMMERSION_TANK",
  "RACK_THERMAL_HOTSPOT",
  "CABLE_SHIP_WINCH",
  "ATOMIC_CLOCK_DRIFT",
  "LAGRANGE_RELAY_ORBIT",
];

export const EXPANSION_150_MANIFEST: readonly ExpansionSceneMeta[] = [
  { id: "STRAIT_LOCKDOWN_ARC", pillar: "GEOPOLITICS_CHOKEPOINTS", archetype: "map", defaultSfx: "radar_ping", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V28", visualNote: "Narrow maritime choke point with amber exclusion arc & live vessel counter" },
  { id: "SUBSEA_FIBER_MAP_CUT", pillar: "GEOPOLITICS_CHOKEPOINTS", archetype: "map", defaultSfx: "static_glitch", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V28", visualNote: "Dual seabed cable trunk map with red fault pulse & reroute latency bar" },
  { id: "PIPELINE_VALVE_SHUTOFF", pillar: "GEOPOLITICS_CHOKEPOINTS", archetype: "diagram", defaultSfx: "heavy_clank", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V28", visualNote: "Cross-border pipeline schematic with pressure gauge drop & shutoff stamp" },
  { id: "BORDER_RIVER_CROSSING", pillar: "GEOPOLITICS_CHOKEPOINTS", archetype: "map", defaultSfx: "low_drone", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V28", visualNote: "Top-down river bend with dashed control line & bridge range brackets" },
  { id: "SANCTIONS_RING_STAMP", pillar: "GEOPOLITICS_CHOKEPOINTS", archetype: "editorial", defaultSfx: "stamp_hit", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V28", visualNote: "Target node surrounded by multi-flag embargo rings & animated stamp" },
  { id: "CANAL_CONGESTION_QUEUE", pillar: "GEOPOLITICS_CHOKEPOINTS", archetype: "map", defaultSfx: "naval_horn", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V28", visualNote: "Canal throat map showing queued ship markers & daily trade-loss ticker" },
  { id: "EEZ_RADAR_EXCLUSION", pillar: "GEOPOLITICS_CHOKEPOINTS", archetype: "map", defaultSfx: "radar_ping", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V28", visualNote: "Concentric 200nm EEZ boundary sweep with live intercept vectors" },
  { id: "ISLAND_AIRSTRIP_BUILD", pillar: "GEOPOLITICS_CHOKEPOINTS", archetype: "diagram", defaultSfx: "construction_pulse", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V28", visualNote: "Before/after runway extension vector over dark ocean plate" },
  { id: "REFINERY_FLARE_TELEMETRY", pillar: "GEOPOLITICS_CHOKEPOINTS", archetype: "diagram", defaultSfx: "fire_rumble", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V28", visualNote: "Dark tank farm silhouette with amber heat-index bars & barrel counter" },
  { id: "SOVEREIGN_DEBT_GAUGE", pillar: "GEOPOLITICS_CHOKEPOINTS", archetype: "chart", defaultSfx: "tick_fast", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V28", visualNote: "Debt-to-GDP stress dial crossing red threshold with FX delta bar" },
  { id: "EUV_MIRROR_BOUNCE_PATH", pillar: "SEMICONDUCTORS_AI_SPACE", archetype: "diagram", defaultSfx: "laser_tick", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V28", visualNote: "Multi-mirror EUV optical zig-zag inside vacuum chamber with nm scale bar" },
  { id: "CLEANROOM_WAFER_LIFT", pillar: "SEMICONDUCTORS_AI_SPACE", archetype: "diagram", defaultSfx: "servo_whir", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V28", visualNote: "300mm wafer grid cross-section with lit yield heatmap & defect counter" },
  { id: "HYPERSCALE_GRID_SURGE", pillar: "SEMICONDUCTORS_AI_SPACE", archetype: "chart", defaultSfx: "electric_hum", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V28", visualNote: "Gigawatt load curve spiking past substation capacity line" },
  { id: "COOLING_TOWER_THERMAL", pillar: "SEMICONDUCTORS_AI_SPACE", archetype: "diagram", defaultSfx: "steam_hiss", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V28", visualNote: "Dual heat-exchanger telemetry bars comparing water & power draw" },
  { id: "ORBITAL_DEBRIS_SHELL", pillar: "SEMICONDUCTORS_AI_SPACE", archetype: "orbital", defaultSfx: "radar_ping", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V28", visualNote: "LEO shell rings with cascading red fragment vectors & conjunction timer" },
  { id: "SAT_CONSTELLATION_MESH", pillar: "SEMICONDUCTORS_AI_SPACE", archetype: "orbital", defaultSfx: "sat_beep", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V28", visualNote: "Low-orbit cross-link mesh snapping around Earth limb" },
  { id: "GROUND_STATION_UPLINK", pillar: "SEMICONDUCTORS_AI_SPACE", archetype: "orbital", defaultSfx: "sat_beep", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V28", visualNote: "Dual parabolic dish azimuth arcs locking onto passing orbital track" },
  { id: "FIBER_LANDING_VAULT", pillar: "SEMICONDUCTORS_AI_SPACE", archetype: "diagram", defaultSfx: "electric_hum", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V28", visualNote: "Coastal landing station diagram splitting submarine trunk to inland grid" },
  { id: "GIGAFACTORY_CELL_FLOW", pillar: "SEMICONDUCTORS_AI_SPACE", archetype: "diagram", defaultSfx: "servo_whir", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V28", visualNote: "Automated battery module flow diagram with GWh output ticker" },
  { id: "RARE_EARTH_SMELTER_FLOW", pillar: "SEMICONDUCTORS_AI_SPACE", archetype: "map", defaultSfx: "low_drone", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V28", visualNote: "Mine-to-refinery supply arc highlighting single-country bottleneck %" },
  { id: "DIESEL_SUB_THERMOCLINE", pillar: "NAVAL_SUBSEA", archetype: "subsea", defaultSfx: "sonar_ping", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V28", visualNote: "Cross-section ocean depth layers showing sub slipping below sound layer" },
  { id: "SONAR_CONVERGENCE_ZONE", pillar: "NAVAL_SUBSEA", archetype: "subsea", defaultSfx: "sonar_ping", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V28", visualNote: "Bending acoustic ray trace bouncing between surface and thermocline" },
  { id: "MISSILE_BOAT_WOLFPACK", pillar: "NAVAL_SUBSEA", archetype: "naval", defaultSfx: "radar_ping", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V28", visualNote: "Three fast attack craft converging on harbor bearing with vector cones" },
  { id: "HARBOR_DEPOT_THERMAL_MAP", pillar: "NAVAL_SUBSEA", archetype: "naval", defaultSfx: "explosion_distant", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V28", visualNote: "Night harbor blueprint with circular fuel-tank thermal bloom rings" },
  { id: "SEA_MINEFIELD_DRIFT_LANE", pillar: "NAVAL_SUBSEA", archetype: "naval", defaultSfx: "sonar_ping", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V28", visualNote: "Narrow swept shipping corridor flanked by pulsing tethered mine grid" },
  { id: "ANTISHIP_SEEKER_LOCK", pillar: "NAVAL_SUBSEA", archetype: "naval", defaultSfx: "lock_tone", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V28", visualNote: "Low sea-skimming missile trajectory rising to pop-up terminal lock" },
  { id: "DRYDOCK_CARRIER_REFIT", pillar: "NAVAL_SUBSEA", archetype: "diagram", defaultSfx: "heavy_clank", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V28", visualNote: "Overhead drydock timeline grid with reactor/deck maintenance bars" },
  { id: "HOVERCRAFT_BEACH_VECTOR", pillar: "NAVAL_SUBSEA", archetype: "naval", defaultSfx: "turbine_whoosh", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V28", visualNote: "Amphibious surf-zone approach arrows with wave-height constraint bar" },
  { id: "ACOUSTIC_BUOY_BARRIER", pillar: "NAVAL_SUBSEA", archetype: "subsea", defaultSfx: "sonar_ping", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V28", visualNote: "Linear SOSUS-style hydrophone array lighting up contact bearing" },
  { id: "ARCTIC_ICEBREAKER_ROUTE", pillar: "NAVAL_SUBSEA", archetype: "map", defaultSfx: "ice_crack", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V28", visualNote: "Polar projection comparing Northern Sea Route vs Suez km counter" },
  { id: "NIGHT_AIRLIFT_CORRIDOR", pillar: "AIR_MISSILE_RECON", archetype: "map", defaultSfx: "jet_flyby", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V28", visualNote: "Long-range dashed airlift arc with elapsed flight clock & km ticker" },
  { id: "PARATROOPER_DROP_ZONE", pillar: "AIR_MISSILE_RECON", archetype: "diagram", defaultSfx: "wind_rush", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V28", visualNote: "Top-down DZ ellipse with stick-spacing markers & wind-drift arrow" },
  { id: "SAT_REVISIT_CLOCK", pillar: "AIR_MISSILE_RECON", archetype: "orbital", defaultSfx: "clock_tick", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V28", visualNote: "Orbital blind-spot gap timer counting down minutes between passes" },
  { id: "SAM_AMBUSH_ENVELOPE", pillar: "AIR_MISSILE_RECON", archetype: "diagram", defaultSfx: "lock_tone", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V28", visualNote: "Overlapping radar engagement domes with low-altitude shadow notch" },
  { id: "STEALTH_RCS_POLAR", pillar: "AIR_MISSILE_RECON", archetype: "chart", defaultSfx: "radar_ping", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V28", visualNote: "Polar radar cross-section plot comparing legacy jet vs stealth lobe" },
  { id: "FLARE_DECOY_SPREAD", pillar: "AIR_MISSILE_RECON", archetype: "air", defaultSfx: "flare_pop", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V28", visualNote: "Geometric IR decoy fan pulling seeker line off primary jet track" },
  { id: "BUNKER_BUSTER_DEPTH", pillar: "AIR_MISSILE_RECON", archetype: "diagram", defaultSfx: "heavy_impact", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V28", visualNote: "Vertical concrete/earth stratum diagram with depth penetration ruler" },
  { id: "AWACS_ORBIT_BUBBLE", pillar: "AIR_MISSILE_RECON", archetype: "map", defaultSfx: "radar_ping", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V28", visualNote: "Racetrack holding pattern projecting rotating 400km sensor circle" },
  { id: "DRONE_SWARM_RELAY_MESH", pillar: "AIR_MISSILE_RECON", archetype: "diagram", defaultSfx: "buzz_soft", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V28", visualNote: "Decentralized mesh links re-routing cleanly around knocked-out node" },
  { id: "TANKER_BOOM_TRANSFER", pillar: "AIR_MISSILE_RECON", archetype: "air", defaultSfx: "turbine_whoosh", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V28", visualNote: "Dual silhouette fuel-transfer line with pounds-per-minute gauge" },
  { id: "SEISMIC_WAVEFORM_SPIKE", pillar: "COVERT_INTEL_NUCLEAR", archetype: "chart", defaultSfx: "seismic_thump", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V28", visualNote: "Multi-station seismograph trace snapping from quiet baseline to spike" },
  { id: "TEST_SHAFT_SEAL_RIG", pillar: "COVERT_INTEL_NUCLEAR", archetype: "diagram", defaultSfx: "heavy_clank", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V28", visualNote: "Underground L-shaft schematic with depth meter & containment plugs" },
  { id: "EMBASSY_SWEEP_GRID", pillar: "COVERT_INTEL_NUCLEAR", archetype: "diagram", defaultSfx: "static_glitch", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V28", visualNote: "Floorplan radio-frequency sweep grid lighting up anomalies" },
  { id: "BACKCHANNEL_LINK_MAP", pillar: "COVERT_INTEL_NUCLEAR", archetype: "map", defaultSfx: "clock_tick", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V28", visualNote: "Two-capital encrypted relay hopping through neutral third-party node" },
  { id: "HOTLINE_SIGNAL_PULSE", pillar: "COVERT_INTEL_NUCLEAR", archetype: "diagram", defaultSfx: "teletype_click", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V28", visualNote: "Direct point-to-point waveform pulse crossing red crisis threshold" },
  { id: "WAR_ROOM_STATUS_FLIP", pillar: "COVERT_INTEL_NUCLEAR", archetype: "editorial", defaultSfx: "stamp_hit", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V28", visualNote: "Alert-level flipboard shifting tier with timestamp stamp" },
  { id: "CIPHER_TRAFFIC_BURST", pillar: "COVERT_INTEL_NUCLEAR", archetype: "chart", defaultSfx: "teletype_click", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V28", visualNote: "Encrypted burst histogram spiking ahead of surprise launch window" },
  { id: "BLACK_TARMAC_ARRIVAL", pillar: "COVERT_INTEL_NUCLEAR", archetype: "map", defaultSfx: "jet_flyby", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V28", visualNote: "Unmarked flight transponder drop-off switching to dashed ghost track" },
  { id: "RADAR_BLACKOUT_GAP", pillar: "COVERT_INTEL_NUCLEAR", archetype: "diagram", defaultSfx: "static_glitch", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V28", visualNote: "Rotating sweep beam with darkened terrain-masking wedge" },
  { id: "UN_COUNCIL_VOTE_TALLY", pillar: "COVERT_INTEL_NUCLEAR", archetype: "chart", defaultSfx: "stamp_hit", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V28", visualNote: "15-seat semicircular council vote bar highlighting veto block" },
  { id: "PORT_CRANE_QUEUE_MAP", pillar: "LOGISTICS_ECONOMICS", archetype: "map", defaultSfx: "naval_horn", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V28", visualNote: "Anchor-zone ship cluster counter ticking dwell hours upward" },
  { id: "RAIL_GAUGE_BREAKPOINT", pillar: "LOGISTICS_ECONOMICS", archetype: "diagram", defaultSfx: "heavy_clank", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V28", visualNote: "Broad-to-standard gauge transfer diagram showing bogie swap delay" },
  { id: "CONTAINER_THROUGHPUT_BAR", pillar: "LOGISTICS_ECONOMICS", archetype: "chart", defaultSfx: "tick_fast", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V28", visualNote: "Weekly TEU throughput bars collapsing against baseline target line" },
  { id: "WAR_INSURANCE_SPIKE", pillar: "LOGISTICS_ECONOMICS", archetype: "chart", defaultSfx: "tick_fast", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V28", visualNote: "Hull-insurance premium line shooting up from 0.05% to crisis peak" },
  { id: "LNG_TANKER_REROUTE", pillar: "LOGISTICS_ECONOMICS", archetype: "map", defaultSfx: "naval_horn", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V28", visualNote: "Cape detour vs strait route showing extra days & fuel cost delta" },
  { id: "STRATEGIC_RESERVE_GAUGE", pillar: "LOGISTICS_ECONOMICS", archetype: "chart", defaultSfx: "clock_tick", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V28", visualNote: "Days-of-supply cylinder draining against red critical reserve band" },
  { id: "CURRENCY_SLIDE_BOARD", pillar: "LOGISTICS_ECONOMICS", archetype: "chart", defaultSfx: "tick_fast", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V28", visualNote: "Dark ticker board plotting sudden FX depreciation drop" },
  { id: "CHIP_LEAD_TIME_COUNTER", pillar: "LOGISTICS_ECONOMICS", archetype: "chart", defaultSfx: "tick_fast", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V28", visualNote: "Order-to-delivery weeks bar stretching from normal to shortage peak" },
  { id: "COST_EXCHANGE_RATIO", pillar: "LOGISTICS_ECONOMICS", archetype: "chart", defaultSfx: "stamp_hit", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V28", visualNote: "Asymmetric side-by-side price comparison ($50K vs $3B style)" },
  { id: "WARTIME_FACTORY_SHIFT", pillar: "LOGISTICS_ECONOMICS", archetype: "diagram", defaultSfx: "heavy_clank", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V28", visualNote: "Output ramp curve jumping from peacetime line to 3-shift surge" },
  { id: "AIRLIFT_BRIDGE_CLOCK", pillar: "HISTORICAL_FLASHPOINTS", archetype: "map", defaultSfx: "jet_flyby", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V28", visualNote: "Shuttle airlift cadence arc tracking tons-per-hour into encircled city" },
  { id: "DESERT_PINCER_VECTORS", pillar: "HISTORICAL_FLASHPOINTS", archetype: "map", defaultSfx: "low_drone", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V28", visualNote: "Dual flanking armored arrows closing around fixed ridge defense" },
  { id: "MOUNTAIN_PASS_CUTOFF", pillar: "HISTORICAL_FLASHPOINTS", archetype: "map", defaultSfx: "wind_rush", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V28", visualNote: "High-altitude highway choke point shaded with snowline elevation band" },
  { id: "COASTAL_BUNKER_SECTOR", pillar: "HISTORICAL_FLASHPOINTS", archetype: "diagram", defaultSfx: "explosion_distant", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V28", visualNote: "Cross-fire machine-gun arcs sweeping shallow tidal landing zone" },
  { id: "NAVAL_BLOCKADE_ARC", pillar: "HISTORICAL_FLASHPOINTS", archetype: "naval", defaultSfx: "naval_horn", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V28", visualNote: "Curved cordon line turning back incoming supply vessel markers" },
  { id: "RADAR_CHAIN_OVERLAP", pillar: "HISTORICAL_FLASHPOINTS", archetype: "map", defaultSfx: "radar_ping", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V28", visualNote: "Coastal early-warning station domes forming continuous barrier wall" },
  { id: "ARTILLERY_CREEP_GRID", pillar: "HISTORICAL_FLASHPOINTS", archetype: "diagram", defaultSfx: "explosion_distant", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V28", visualNote: "Stepped timed barrage bands walking ahead of dashed infantry line" },
  { id: "BORDER_FENCE_STANDOFF", pillar: "HISTORICAL_FLASHPOINTS", archetype: "diagram", defaultSfx: "low_drone", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V28", visualNote: "Top-down double-wire perimeter with sensor posts & watchtower cones" },
  { id: "CEASEFIRE_BUFFER_ZONE", pillar: "HISTORICAL_FLASHPOINTS", archetype: "map", defaultSfx: "stamp_hit", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V28", visualNote: "Demilitarized stripe separating two opposing force icons with UN tag" },
  { id: "CARRIER_PIVOT_TURN", pillar: "HISTORICAL_FLASHPOINTS", archetype: "naval", defaultSfx: "naval_horn", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V28", visualNote: "Task-force battle group arcing downwind for night launch vector" },
  { id: "GPS_SPOOF_DRIFT_RING", pillar: "CYBER_ELECTRONIC_WARFARE", archetype: "map", defaultSfx: "static_glitch", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V28", visualNote: "Ship/aircraft real track splitting cleanly away from false GPS pin" },
  { id: "SCADA_GRID_BLACKOUT", pillar: "CYBER_ELECTRONIC_WARFARE", archetype: "diagram", defaultSfx: "electric_hum", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V28", visualNote: "Regional substation mesh tripping sequentially from green to red" },
  { id: "BGP_ROUTE_HIJACK", pillar: "CYBER_ELECTRONIC_WARFARE", archetype: "map", defaultSfx: "static_glitch", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V28", visualNote: "Global internet prefix detouring abnormally through rogue ASN node" },
  { id: "RADAR_JAMMING_LOBE", pillar: "CYBER_ELECTRONIC_WARFARE", archetype: "diagram", defaultSfx: "static_glitch", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V28", visualNote: "Strobe noise wedge blinding half of a rotating 360-degree radar scope" },
  { id: "DDOS_PACKET_FLOOD", pillar: "CYBER_ELECTRONIC_WARFARE", archetype: "chart", defaultSfx: "tick_fast", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V28", visualNote: "Bandwidth spike chart slamming past server capacity redline" },
  { id: "ZERO_DAY_EXPLOIT_CHAIN", pillar: "CYBER_ELECTRONIC_WARFARE", archetype: "diagram", defaultSfx: "teletype_click", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V28", visualNote: "Five-stage horizontal lock-bypass chain lighting up sequentially" },
  { id: "DRONE_LINK_HIJACK", pillar: "CYBER_ELECTRONIC_WARFARE", archetype: "air", defaultSfx: "buzz_soft", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V28", visualNote: "RF control beam snapping from operator controller to intercept dish" },
  { id: "CELL_TOWER_STINGRAY", pillar: "CYBER_ELECTRONIC_WARFARE", archetype: "diagram", defaultSfx: "radar_ping", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V28", visualNote: "Rogue tower radius pulling nearby handset dot tracks into intercept" },
  { id: "REPEATER_TAP_NODE", pillar: "CYBER_ELECTRONIC_WARFARE", archetype: "subsea", defaultSfx: "static_glitch", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V28", visualNote: "Deep-sea optical amplifier split diagram showing passive mirror tap" },
  { id: "AIRGAP_BRIDGE_BREACH", pillar: "CYBER_ELECTRONIC_WARFARE", archetype: "diagram", defaultSfx: "teletype_click", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V28", visualNote: "Isolated secure terminal diagram breached via dashed USB transfer arc" },
  { id: "LNG_TERMINAL_THROTTLE", pillar: "ENERGY_CLIMATE_RESOURCES", archetype: "map", defaultSfx: "fire_rumble", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V28", visualNote: "Export liquefaction train flow bar dropping during outage window" },
  { id: "ENRICHMENT_CASCADE_FLOW", pillar: "ENERGY_CLIMATE_RESOURCES", archetype: "diagram", defaultSfx: "servo_whir", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V28", visualNote: "Centrifuge cascade schematic stepping U-235 purity % meter upward" },
  { id: "SOLAR_DESERT_DC_LINE", pillar: "ENERGY_CLIMATE_RESOURCES", archetype: "map", defaultSfx: "electric_hum", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V28", visualNote: "High-voltage DC trunk carrying desert array output to coastal hubs" },
  { id: "HYDRO_DAM_DRAWDOWN", pillar: "ENERGY_CLIMATE_RESOURCES", archetype: "diagram", defaultSfx: "low_drone", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V28", visualNote: "Reservoir cross-section dropping toward minimum turbine intake mark" },
  { id: "LITHIUM_BRINE_MAP", pillar: "ENERGY_CLIMATE_RESOURCES", archetype: "map", defaultSfx: "low_drone", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V28", visualNote: "Evaporation pond cluster with extraction-to-cathode export arrow" },
  { id: "FERTILIZER_CHOKE_BAR", pillar: "ENERGY_CLIMATE_RESOURCES", archetype: "chart", defaultSfx: "tick_fast", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V28", visualNote: "Global nitrogen/potash supply share bars highlighting export ban drop" },
  { id: "OIL_SHOCK_SPIKE_CURVE", pillar: "ENERGY_CLIMATE_RESOURCES", archetype: "chart", defaultSfx: "tick_fast", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V28", visualNote: "Brent crude price line spiking above historical crisis bands" },
  { id: "COAL_STOCKPILE_DAYS", pillar: "ENERGY_CLIMATE_RESOURCES", archetype: "chart", defaultSfx: "clock_tick", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V28", visualNote: "Power-plant coal reserve gauge counting days remaining to zero" },
  { id: "NEON_GAS_SUPPLY_ARC", pillar: "ENERGY_CLIMATE_RESOURCES", archetype: "map", defaultSfx: "laser_tick", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V28", visualNote: "Purified noble-gas supply link feeding semiconductor fab cluster" },
  { id: "DESALINATION_OUTAGE", pillar: "ENERGY_CLIMATE_RESOURCES", archetype: "diagram", defaultSfx: "heavy_clank", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V28", visualNote: "Coastal RO plant flow diagram flashing red potable-water shortfall" },
  { id: "HYPERSONIC_GLIDE_ARC", pillar: "FUTURE_TECH_AUTONOMY", archetype: "orbital", defaultSfx: "jet_flyby", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V28", visualNote: "Shallow skip-glide Mach 5+ track ducking under ballistic radar horizon" },
  { id: "DIRECTED_ENERGY_BEAM", pillar: "FUTURE_TECH_AUTONOMY", archetype: "diagram", defaultSfx: "laser_tick", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V28", visualNote: "Solid-state laser dwell-time bar melting incoming drone target icon" },
  { id: "LOYAL_WINGMAN_SWARM", pillar: "FUTURE_TECH_AUTONOMY", archetype: "air", defaultSfx: "buzz_soft", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V28", visualNote: "Crewed lead jet fanning telemetry links to four autonomous wingmen" },
  { id: "MICRO_REACTOR_POD", pillar: "FUTURE_TECH_AUTONOMY", archetype: "diagram", defaultSfx: "electric_hum", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V28", visualNote: "Containerized SMR core diagram feeding remote forward-base grid" },
  { id: "SEABED_GLIDER_PATROL", pillar: "FUTURE_TECH_AUTONOMY", archetype: "subsea", defaultSfx: "sonar_ping", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V28", visualNote: "Autonomous UUV saw-tooth depth profile cruising silently for months" },
  { id: "RAILGUN_CAPACITOR_DUMP", pillar: "FUTURE_TECH_AUTONOMY", archetype: "diagram", defaultSfx: "electric_hum", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V28", visualNote: "Pulsed-power bank discharge meter launching Mach 6 slug arrow" },
  { id: "QKD_OPTICAL_LINK", pillar: "FUTURE_TECH_AUTONOMY", archetype: "orbital", defaultSfx: "sat_beep", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V28", visualNote: "Quantum key photon stream snapping red instantly upon eavesdrop tap" },
  { id: "AI_TARGET_FUSION_NODE", pillar: "FUTURE_TECH_AUTONOMY", archetype: "diagram", defaultSfx: "radar_ping", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V28", visualNote: "Sat + drone + ground sensor feeds merging into single lock crosshair" },
  { id: "MICROWAVE_CUAS_DOME", pillar: "FUTURE_TECH_AUTONOMY", archetype: "diagram", defaultSfx: "static_glitch", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V28", visualNote: "Wide-angle HPM pulse cone dropping grouped swarm blips simultaneously" },
  { id: "SPACEPLANE_REENTRY_ARC", pillar: "FUTURE_TECH_AUTONOMY", archetype: "orbital", defaultSfx: "wind_rush", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V28", visualNote: "Thermal plasma glide path skimming upper atmosphere toward runway" },
  { id: "CUSTOMS_XRAY_SCAN", pillar: "SMUGGLING_SHADOW_FLEET", archetype: "diagram", defaultSfx: "scanner_beep", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V28", visualNote: "Container X-ray sweep beam revealing hidden banned chip pallets" },
  { id: "PALLET_CRATE_SWAP", pillar: "SMUGGLING_SHADOW_FLEET", archetype: "diagram", defaultSfx: "heavy_clank", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V28", visualNote: "Warehouse bay schematic tracing label-swapped export crates" },
  { id: "STS_GHOST_TRANSFER", pillar: "SMUGGLING_SHADOW_FLEET", archetype: "naval", defaultSfx: "sonar_ping", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V28", visualNote: "Two dark-fleet tankers moored hull-to-hull with AIS OFF tag" },
  { id: "SHELL_BANK_HOP", pillar: "SMUGGLING_SHADOW_FLEET", archetype: "map", defaultSfx: "teletype_click", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V28", visualNote: "Multi-hop offshore payment relay arcing across shell jurisdictions" },
  { id: "BADGE_CLONE_ACCESS", pillar: "SMUGGLING_SHADOW_FLEET", archetype: "editorial", defaultSfx: "static_glitch", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V28", visualNote: "RFID security door card clone pulsing past access checkpoint" },
  { id: "CHIP_LASER_REMARK", pillar: "SMUGGLING_SHADOW_FLEET", archetype: "diagram", defaultSfx: "laser_tick", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V28", visualNote: "Laser etching beam overwriting chip die markings inside lab frame" },
  { id: "CONTAINER_SEAL_TAMPER", pillar: "SMUGGLING_SHADOW_FLEET", archetype: "diagram", defaultSfx: "heavy_clank", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V28", visualNote: "High-security bolt seal cutaway flashing tampered alert ring" },
  { id: "DIPLOMATIC_POUCH_ROUTE", pillar: "SMUGGLING_SHADOW_FLEET", archetype: "map", defaultSfx: "jet_flyby", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V28", visualNote: "Sealed diplomatic courier flight path bypassing customs checkpoints" },
  { id: "WAREHOUSE_BLINDSPOT_CAM", pillar: "SMUGGLING_SHADOW_FLEET", archetype: "diagram", defaultSfx: "static_glitch", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V28", visualNote: "Dual CCTV coverage cones leaving dark corridor blind spot" },
  { id: "BORDER_TUNNEL_PROFILE", pillar: "SMUGGLING_SHADOW_FLEET", archetype: "diagram", defaultSfx: "low_drone", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V28", visualNote: "Earth cross-section cutaway tracing subterranean smuggling tunnel" },
  { id: "DSRV_RESCUE_DOCK", pillar: "SUB_RESCUE_DEEP_OCEAN", archetype: "subsea", defaultSfx: "sonar_ping", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V28", visualNote: "Deep-submergence rescue bell descending onto disabled sub hatch" },
  { id: "DECOMPRESSION_CHAMBER", pillar: "SUB_RESCUE_DEEP_OCEAN", archetype: "diagram", defaultSfx: "steam_hiss", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V28", visualNote: "Pressurized steel chamber pressure gauge stepping down safely" },
  { id: "ROV_CLAW_SALVAGE", pillar: "SUB_RESCUE_DEEP_OCEAN", archetype: "subsea", defaultSfx: "servo_whir", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V28", visualNote: "Tethered deep-sea ROV illuminating seabed object with robotic claw" },
  { id: "CRUSH_DEPTH_GAUGE", pillar: "SUB_RESCUE_DEEP_OCEAN", archetype: "chart", defaultSfx: "low_drone", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V28", visualNote: "Vertical depth meter plunging past hull redline warning mark" },
  { id: "EMERGENCY_BALLAST_BLOW", pillar: "SUB_RESCUE_DEEP_OCEAN", archetype: "subsea", defaultSfx: "steam_hiss", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V28", visualNote: "Compressed-air bubble burst pushing submarine nose rapidly upward" },
  { id: "DISTRESS_PING_BEACON", pillar: "SUB_RESCUE_DEEP_OCEAN", archetype: "subsea", defaultSfx: "sonar_ping", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V28", visualNote: "Automated 37.5 kHz acoustic distress rings fading in deep water" },
  { id: "SEABED_WRECK_SONAR", pillar: "SUB_RESCUE_DEEP_OCEAN", archetype: "subsea", defaultSfx: "sonar_ping", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V28", visualNote: "Side-scan bathymetric grid highlighting sharp metallic hull return" },
  { id: "UMBILICAL_LINE_CUT", pillar: "SUB_RESCUE_DEEP_OCEAN", archetype: "subsea", defaultSfx: "static_glitch", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V28", visualNote: "Tether cable parting cleanly with red signal-loss flash" },
  { id: "SUB_ESCAPE_TRUNK", pillar: "SUB_RESCUE_DEEP_OCEAN", archetype: "diagram", defaultSfx: "steam_hiss", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V28", visualNote: "Vertical flooding hatch schematic tracking pressure equalization" },
  { id: "SALVAGE_LIFT_BARGE", pillar: "SUB_RESCUE_DEEP_OCEAN", archetype: "naval", defaultSfx: "heavy_clank", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V28", visualNote: "Twin surface crane cables hoisting heavy steel module from depth" },
  { id: "FUEL_PUMP_PRICE_FLIP", pillar: "CIVILIAN_HOMEFRONT_IMPACT", archetype: "editorial", defaultSfx: "tick_fast", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V28", visualNote: "Digital fuel station price board flipping rapidly upward" },
  { id: "EMPTY_SHELF_INDEX", pillar: "CIVILIAN_HOMEFRONT_IMPACT", archetype: "chart", defaultSfx: "tick_fast", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V28", visualNote: "Retail stock-level bars dropping toward critical shortage zone" },
  { id: "BLACKOUT_CITY_BLOCKS", pillar: "CIVILIAN_HOMEFRONT_IMPACT", archetype: "map", defaultSfx: "electric_hum", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V28", visualNote: "Darkened city sector grid shutting down block by block" },
  { id: "HOSPITAL_GEN_TIMER", pillar: "CIVILIAN_HOMEFRONT_IMPACT", archetype: "diagram", defaultSfx: "clock_tick", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V28", visualNote: "Backup diesel generator fuel countdown ring holding critical load" },
  { id: "AIRPORT_CANCEL_BOARD", pillar: "CIVILIAN_HOMEFRONT_IMPACT", archetype: "editorial", defaultSfx: "teletype_click", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V28", visualNote: "Departure split-flap board cascading red CANCELLED strips" },
  { id: "MARKET_HALT_BELL", pillar: "CIVILIAN_HOMEFRONT_IMPACT", archetype: "chart", defaultSfx: "stamp_hit", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V28", visualNote: "Index line plunging straight through circuit-breaker floor line" },
  { id: "FUEL_QUEUE_AERIAL", pillar: "CIVILIAN_HOMEFRONT_IMPACT", archetype: "map", defaultSfx: "low_drone", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V28", visualNote: "Top-down highway queue lengthening away from single depot node" },
  { id: "PORT_STRIKE_FREEZE", pillar: "CIVILIAN_HOMEFRONT_IMPACT", archetype: "diagram", defaultSfx: "naval_horn", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V28", visualNote: "Frozen gantry crane silhouette with stacked container backlog bar" },
  { id: "EMERGENCY_CELL_ALERT", pillar: "CIVILIAN_HOMEFRONT_IMPACT", archetype: "editorial", defaultSfx: "radar_ping", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V28", visualNote: "High-contrast phone emergency broadcast banner inside safe zone" },
  { id: "FX_EXCHANGE_RUSH", pillar: "CIVILIAN_HOMEFRONT_IMPACT", archetype: "chart", defaultSfx: "tick_fast", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V28", visualNote: "Currency counter spiking steeply against dollar baseline" },
  { id: "SABOT_ARMOR_PENETRATION", pillar: "BALLISTICS_PHYSICS_CUTAWAY", archetype: "diagram", defaultSfx: "heavy_impact", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V28", visualNote: "Tungsten dart piercing angled composite armor plates in cross-section" },
  { id: "ERA_BLAST_DEFLECT", pillar: "BALLISTICS_PHYSICS_CUTAWAY", archetype: "diagram", defaultSfx: "explosion_distant", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V28", visualNote: "Reactive brick outward cone shearing incoming shaped-charge jet" },
  { id: "GLIDE_BOMB_WING_POP", pillar: "BALLISTICS_PHYSICS_CUTAWAY", archetype: "air", defaultSfx: "wind_rush", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V28", visualNote: "Tail-kit fins unfolding mid-air stretching glide-range arc" },
  { id: "RADAR_HORIZON_DIP", pillar: "BALLISTICS_PHYSICS_CUTAWAY", archetype: "diagram", defaultSfx: "radar_ping", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V28", visualNote: "Curved Earth horizon shielding low-altitude sea-skimming missile" },
  { id: "PHASED_ARRAY_STEER", pillar: "BALLISTICS_PHYSICS_CUTAWAY", archetype: "diagram", defaultSfx: "radar_ping", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V28", visualNote: "Electronic beam lobe snapping instantaneously without dish rotation" },
  { id: "TORPEDO_CAVITATION_TRAIL", pillar: "BALLISTICS_PHYSICS_CUTAWAY", archetype: "subsea", defaultSfx: "steam_hiss", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V28", visualNote: "Supercavitating bubble sheath enveloping high-speed torpedo dart" },
  { id: "CHAFF_DECOY_BLOOM", pillar: "BALLISTICS_PHYSICS_CUTAWAY", archetype: "air", defaultSfx: "flare_pop", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V28", visualNote: "Expanding radar-reflective foil cloud breaking lock reticle" },
  { id: "SONIC_BOOM_CONE", pillar: "BALLISTICS_PHYSICS_CUTAWAY", archetype: "air", defaultSfx: "jet_flyby", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V28", visualNote: "Mach cone pressure shockwave trailing swept supersonic nose" },
  { id: "CONCRETE_SHOCK_WAVE", pillar: "BALLISTICS_PHYSICS_CUTAWAY", archetype: "diagram", defaultSfx: "heavy_impact", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V28", visualNote: "Concentric spalling rings radiating deep inside reinforced bunker" },
  { id: "THERMAL_SEEKER_LOCK", pillar: "BALLISTICS_PHYSICS_CUTAWAY", archetype: "diagram", defaultSfx: "lock_tone", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V28", visualNote: "IR reticle snapping cleanly onto hot twin exhaust plume" },
  { id: "STAGE_SEP_PLUME", pillar: "SPACE_CLOUD_COMPUTE", archetype: "orbital", defaultSfx: "explosion_distant", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V28", visualNote: "Booster separation ring flashing cold-gas RCS pulse at apogee" },
  { id: "BOOSTER_BARGE_LANDING", pillar: "SPACE_CLOUD_COMPUTE", archetype: "orbital", defaultSfx: "fire_rumble", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V28", visualNote: "Vertical retro-burn cone touching centered ocean barge bullseye" },
  { id: "ORBIT_PLANE_CHANGE", pillar: "SPACE_CLOUD_COMPUTE", archetype: "orbital", defaultSfx: "sat_beep", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V28", visualNote: "Dual orbital inclination ellipses intersecting at delta-V burn node" },
  { id: "LASER_ISL_BEAM", pillar: "SPACE_CLOUD_COMPUTE", archetype: "orbital", defaultSfx: "laser_tick", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V28", visualNote: "Optical inter-satellite laser link snapping between LEO craft" },
  { id: "SOLAR_FLARE_STORM", pillar: "SPACE_CLOUD_COMPUTE", archetype: "orbital", defaultSfx: "static_glitch", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V28", visualNote: "Coronal mass ejection wave washing across magnetosphere arc" },
  { id: "GPU_IMMERSION_TANK", pillar: "SPACE_CLOUD_COMPUTE", archetype: "diagram", defaultSfx: "electric_hum", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V28", visualNote: "Liquid-cooled dielectric tank cross-section with thermal delta bar" },
  { id: "RACK_THERMAL_HOTSPOT", pillar: "SPACE_CLOUD_COMPUTE", archetype: "chart", defaultSfx: "electric_hum", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V28", visualNote: "High-density server rack heat-map spiking into amber throttle zone" },
  { id: "CABLE_SHIP_WINCH", pillar: "SPACE_CLOUD_COMPUTE", archetype: "naval", defaultSfx: "servo_whir", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V28", visualNote: "Surface repair vessel hauling deep-sea fiber splice loop aboard" },
  { id: "ATOMIC_CLOCK_DRIFT", pillar: "SPACE_CLOUD_COMPUTE", archetype: "chart", defaultSfx: "clock_tick", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V28", visualNote: "Nanosecond timing drift line comparing GPS sync vs jammed clock" },
  { id: "LAGRANGE_RELAY_ORBIT", pillar: "SPACE_CLOUD_COMPUTE", archetype: "orbital", defaultSfx: "sat_beep", captionPos: "bottom", polishStatus: "AISTUDIO_PASS3_V28", visualNote: "Earth-Moon gravity well halo orbit maintaining line-of-sight beam" },
];

function hashSeed(id: string): number {
  let h = 2166136261;
  for (let i = 0; i < id.length; i++) {
    h ^= id.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) % 10000;
}

function pickComposition150(meta: ExpansionSceneMeta): string {
  const p = meta.pillar;
  const id = meta.id;
  if (p === "SUB_RESCUE_DEEP_OCEAN" || id.includes("SUB") || id.includes("SONAR") || id.includes("ACOUSTIC") || id.includes("THERMOCLINE")) {
    return "naval_sub";
  }
  if (p === "NAVAL_SUBSEA" || p === "SMUGGLING_SHADOW_FLEET" || id.includes("STRAIT") || id.includes("CANAL") || id.includes("TANKER") || id.includes("SHIP") || id.includes("PORT") || id.includes("FLEET") || id.includes("CARRIER") || id.includes("DRYDOCK")) {
    return "naval_fleet";
  }
  if (p === "AIR_MISSILE_RECON" || id.includes("AIR") || id.includes("JET") || id.includes("STEALTH") || id.includes("AWACS") || id.includes("DRONE") || id.includes("FLARE") || id.includes("PARATROOP")) {
    return "air_sortie";
  }
  if (p === "SPACE_CLOUD_COMPUTE" || p === "SEMICONDUCTORS_AI_SPACE" || id.includes("SAT_") || id.includes("ORBIT") || id.includes("LEO") || id.includes("EUV") || id.includes("CLEANROOM") || id.includes("GROUND_STATION")) {
    return id.includes("EUV") || id.includes("CLEANROOM") || id.includes("WAFER") || id.includes("HYPERSCALE") || id.includes("COOLING") || id.includes("GIGAFACTORY")
      ? "facility_cutaway"
      : "orbital_pass";
  }
  if (p === "BALLISTICS_PHYSICS_CUTAWAY" || id.includes("MISSILE") || id.includes("BUNKER") || id.includes("TEST_SHAFT") || id.includes("SEISMIC") || id.includes("SILO")) {
    return "missile_launch";
  }
  if (p === "HISTORICAL_FLASHPOINTS" || id.includes("ARTILLERY") || id.includes("PINCER") || id.includes("BLOCKADE") || id.includes("BORDER")) {
    return "artillery_battle";
  }
  if (p === "LOGISTICS_ECONOMICS" || id.includes("RAIL") || id.includes("CONVOY") || id.includes("SHIFT") || id.includes("FACTORY")) {
    return "armor_convoy";
  }
  if (p === "COVERT_INTEL_NUCLEAR" || p === "CIVILIAN_HOMEFRONT_IMPACT" || meta.archetype === "editorial") {
    return "dossier_command";
  }
  if (p === "ENERGY_CLIMATE_RESOURCES" || p === "CYBER_ELECTRONIC_WARFARE") {
    return "industrial_monolith";
  }
  return "monolith_horizon";
}

export function createExpansion150Drawers(h: Record<string, any> = {}): Record<string, ExpansionSceneDrawer> {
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

  const out: Record<string, ExpansionSceneDrawer> = {};

  EXPANSION_150_MANIFEST.forEach((meta, idx) => {
    const seed = hashSeed(meta.id);
    const kind = pickComposition150(meta);

    out[meta.id] = (s: any) => {
      const c: CanvasRenderingContext2D | undefined = s?.c ?? s?.ctx;
      if (!c) return;
      const t = Number(s?.t) || 0;
      const u = Number(s?.u) || 0;
      const b = s?.b ?? { primary: "#f5c542", accent: "#38bdf8", armor: "#475569", armorHighlight: "#64748b" };
      const pulse = 0.5 + 0.5 * Math.sin(t * 3.8 + seed * 0.01);

      c.save();

      if (kind === "naval_sub") {
        if (backdrop) backdrop(s, 0.54); else drawFallbackSky(c, "#0c1829", "#18324d", "#071a2b");
        if (clouds) clouds(s, 350, 5, 0.14);
        const horizonY = 935 + (seed % 36) - 18;
        if (glowAt) glowAt(c, CX, horizonY, 520, "#ffd498", 0.18);
        if (sea) sea(s, horizonY, "#246c91", "#051929", 8);
        if (ship) ship(s, b, 825 - (seed % 50), horizonY + 54, 0.36, true);
        const waveY = 1105 + Math.sin(t * 2.1) * 5;
        c.save();
        c.beginPath();
        c.rect(0, 0, SCENE_W, waveY);
        c.clip();
        if (sub) sub(s, b, CX - 25 + Math.sin(t * 0.8) * 16, 1175 - Math.min(26, t * 7), 1.40, seed % 2 === 0);
        c.restore();
        if (drawMastFlag && sub) {
          const bob = Math.sin(t * 1.8 + (CX - 25) * 0.01) * 4;
          drawMastFlag(c, b, CX - 25 + 18, 1175 + bob - 96, 0.88, t, false, "blue");
        }
        for (let i = 0; i < 12; i++) {
          const k = (t * 0.82 + i / 12) % 1;
          const wx = CX - 210 - k * 420;
          c.fillStyle = `rgba(220,242,255,${0.62 * (1 - k)})`;
          c.beginPath();
          c.ellipse(wx, waveY + 4 + Math.sin(t * 5 + i) * 3, 28 + k * 54, 6 + k * 7, 0, 0, Math.PI * 2);
          c.fill();
        }
        if (heli) heli(s, b, 180 + ((t * 50) % 720), 660 + Math.sin(t * 2.4) * 9, 0.44, false);
      } else if (kind === "naval_fleet") {
        if (backdrop) backdrop(s, 0.52); else drawFallbackSky(c, "#102033", "#244361", "#081b2c");
        if (clouds) clouds(s, 360, 5, 0.16);
        if (glowAt) glowAt(c, CX + ((seed % 180) - 90), 900, 540, "#ffd498", 0.22);
        if (sea) sea(s, 900, "#27779e", "#072235", 8);
        if (heli) heli(s, b, 200 + ((t * 60) % 680), 680 + Math.sin(t * 2.6) * 8, 0.50, false);
        if (ship) {
          for (let i = 0; i < 3; i++) {
            ship(s, b, 280 + i * 235 + Math.sin(t * 1.3 + i) * 6, 995 + i * 145, 0.66 + i * 0.20, i === 2 && seed % 3 === 0);
          }
        }
        if (jet && seed % 2 === 0) jet(s, b, -80 + ((t * 255) % (SCENE_W + 220)), 520 + (seed % 85), 0.62, false);
      } else if (kind === "air_sortie") {
        if (backdrop) backdrop(s, 0.60); else drawFallbackSky(c, "#0e192d", "#243b5c", "#0f172a");
        if (clouds) clouds(s, 420, 6, 0.24);
        if (mountains) mountains(s, 1180, getGroundColor(s, "#1f2937"), 210, 3.2 + (seed % 10) * 0.2);
        if (glowAt) glowAt(c, 820, 480, 420, "#ffb86c", 0.22);
        const jx = 180 + ((t * 210) % 760);
        const jy = 660 + Math.sin(t * 1.9 + seed) * 28;
        if (jet) {
          jet(s, b, jx, jy, 0.96, false);
          jet(s, b, jx - 210, jy + 130, 0.72, false);
        }
        if (glowAt) glowAt(c, jx - 95, jy + 4, 72, "#fbbf24", 0.35 + pulse * 0.2);
        if (missile && seed % 2 === 0) {
          const mk = (t * 0.75) % 1;
          missile(c, jx + 60 + mk * 380, jy + 40 - mk * 120, -0.26, 0.62, b.primary, t, true);
        }
      } else if (kind === "orbital_pass") {
        drawFallbackSky(c, "#04070D", "#0C1626", "#1A2D42");
        for (let i = 0; i < 65; i++) {
          const sx = (i * 179 + seed) % SCENE_W;
          const sy = (i * 251 + 29) % 1280;
          const a = 0.22 + 0.55 * (0.5 + 0.5 * Math.sin(t * (1.2 + (i % 5) * 0.35) + i));
          c.fillStyle = `rgba(220,235,250,${a})`;
          c.fillRect(sx, sy, i % 6 === 0 ? 3 : 2, i % 6 === 0 ? 3 : 2);
        }
        c.fillStyle = "#0D1E30";
        c.beginPath(); c.arc(CX, 2940, 1840, Math.PI * 1.15, Math.PI * 1.85); c.fill();
        c.strokeStyle = "rgba(90,180,245,0.45)"; c.lineWidth = 10;
        c.beginPath(); c.arc(CX, 2940, 1842, Math.PI * 1.15, Math.PI * 1.85); c.stroke();
        const satX = 240 + ((t * 95) % 620);
        const satY = 580 + Math.sin(t * 1.2 + seed) * 32;
        if (satellite) satellite(s, b, satX, satY, 1.15, Math.sin(t * 0.6) * 0.12);
        if (glowAt) glowAt(c, satX, satY, 110, "#38bdf8", 0.24);
        c.strokeStyle = "rgba(245,197,66,0.68)"; c.lineWidth = 4;
        c.beginPath(); c.moveTo(satX, satY + 24); c.lineTo(CX + 90, 1180); c.stroke();
        if (ring) ring(c, CX + 90, 1180, 44 + pulse * 36, "#f5c542", 0.65);
      } else if (kind === "missile_launch") {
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
      } else if (kind === "armor_convoy") {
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
        if (backdrop) backdrop(s, 0.56); else drawFallbackSky(c, "#090f1c", "#152033", "#070c16");
        if (skyline) skyline(s, 1160, 0.22, "#0b1220");
        if (posterDoc) {
          posterDoc(c, CX, 870, 680, 520);
        } else if (drawTacticalBallisticMap2D) {
          drawTacticalBallisticMap2D(c, t, u);
        }
      } else if (kind === "facility_cutaway" || kind === "industrial_monolith") {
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
      } else {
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
      c.fillText(meta.id.replace(/_/g, " "), 78, 290, 820);
      c.fillStyle = "#f5c542";
      c.font = '600 18px "JetBrains Mono", monospace';
      c.fillText(meta.pillar.replace(/_/g, " "), 78, 322, 820);

      c.restore();
    };
  });

  return out;
}
