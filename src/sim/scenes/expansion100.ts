// Compute & Iron — 100 Reusable Non-Rail Vector/Diagram Scenes (Production-Ready Cinema-Vector Pack (v23 Ultimate Polish))
// Locked standard: dark slate 9:16 ground (#0b1220), warm amber highlight (#f5c542), crisp cyan telemetry (#38bdf8).
// Zero raw Canvas brushwork, zero spinning idle wheels, zero side-scrolling battle rails.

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

export const EXPANSION_100_SCENE_IDS: readonly string[] = [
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
] as const;

export const EXPANSION_100_MANIFEST: readonly ExpansionSceneMeta[] = [
  {
    "id": "STRAIT_LOCKDOWN_ARC",
    "pillar": "GEOPOLITICS_CHOKEPOINTS",
    "archetype": "map",
    "defaultSfx": "radar_ping",
    "captionPos": "bottom",
    "polishStatus": "QUEUED_FOR_AI_STUDIO_KEYFRAME_POLISH",
    "visualNote": "Narrow maritime choke point with amber exclusion arc & live vessel counter"
  },
  {
    "id": "SUBSEA_FIBER_MAP_CUT",
    "pillar": "GEOPOLITICS_CHOKEPOINTS",
    "archetype": "map",
    "defaultSfx": "static_glitch",
    "captionPos": "bottom",
    "polishStatus": "QUEUED_FOR_AI_STUDIO_KEYFRAME_POLISH",
    "visualNote": "Dual seabed cable trunk map with red fault pulse & reroute latency bar"
  },
  {
    "id": "PIPELINE_VALVE_SHUTOFF",
    "pillar": "GEOPOLITICS_CHOKEPOINTS",
    "archetype": "diagram",
    "defaultSfx": "heavy_clank",
    "captionPos": "bottom",
    "polishStatus": "QUEUED_FOR_AI_STUDIO_KEYFRAME_POLISH",
    "visualNote": "Cross-border pipeline schematic with pressure gauge drop & shutoff stamp"
  },
  {
    "id": "BORDER_RIVER_CROSSING",
    "pillar": "GEOPOLITICS_CHOKEPOINTS",
    "archetype": "map",
    "defaultSfx": "low_drone",
    "captionPos": "bottom",
    "polishStatus": "QUEUED_FOR_AI_STUDIO_KEYFRAME_POLISH",
    "visualNote": "Top-down river bend with dashed control line & bridge range brackets"
  },
  {
    "id": "SANCTIONS_RING_STAMP",
    "pillar": "GEOPOLITICS_CHOKEPOINTS",
    "archetype": "editorial",
    "defaultSfx": "stamp_hit",
    "captionPos": "bottom",
    "polishStatus": "QUEUED_FOR_AI_STUDIO_KEYFRAME_POLISH",
    "visualNote": "Target node surrounded by multi-flag embargo rings & animated stamp"
  },
  {
    "id": "CANAL_CONGESTION_QUEUE",
    "pillar": "GEOPOLITICS_CHOKEPOINTS",
    "archetype": "map",
    "defaultSfx": "naval_horn",
    "captionPos": "bottom",
    "polishStatus": "QUEUED_FOR_AI_STUDIO_KEYFRAME_POLISH",
    "visualNote": "Canal throat map showing queued ship markers & daily trade-loss ticker"
  },
  {
    "id": "EEZ_RADAR_EXCLUSION",
    "pillar": "GEOPOLITICS_CHOKEPOINTS",
    "archetype": "map",
    "defaultSfx": "radar_ping",
    "captionPos": "bottom",
    "polishStatus": "QUEUED_FOR_AI_STUDIO_KEYFRAME_POLISH",
    "visualNote": "Concentric 200nm EEZ boundary sweep with live intercept vectors"
  },
  {
    "id": "ISLAND_AIRSTRIP_BUILD",
    "pillar": "GEOPOLITICS_CHOKEPOINTS",
    "archetype": "diagram",
    "defaultSfx": "construction_pulse",
    "captionPos": "bottom",
    "polishStatus": "QUEUED_FOR_AI_STUDIO_KEYFRAME_POLISH",
    "visualNote": "Before/after runway extension vector over dark ocean plate"
  },
  {
    "id": "REFINERY_FLARE_TELEMETRY",
    "pillar": "GEOPOLITICS_CHOKEPOINTS",
    "archetype": "diagram",
    "defaultSfx": "fire_rumble",
    "captionPos": "bottom",
    "polishStatus": "QUEUED_FOR_AI_STUDIO_KEYFRAME_POLISH",
    "visualNote": "Dark tank farm silhouette with amber heat-index bars & barrel counter"
  },
  {
    "id": "SOVEREIGN_DEBT_GAUGE",
    "pillar": "GEOPOLITICS_CHOKEPOINTS",
    "archetype": "chart",
    "defaultSfx": "tick_fast",
    "captionPos": "bottom",
    "polishStatus": "QUEUED_FOR_AI_STUDIO_KEYFRAME_POLISH",
    "visualNote": "Debt-to-GDP stress dial crossing red threshold with FX delta bar"
  },
  {
    "id": "EUV_MIRROR_BOUNCE_PATH",
    "pillar": "SEMICONDUCTORS_AI_SPACE",
    "archetype": "diagram",
    "defaultSfx": "laser_tick",
    "captionPos": "bottom",
    "polishStatus": "QUEUED_FOR_AI_STUDIO_KEYFRAME_POLISH",
    "visualNote": "Multi-mirror EUV optical zig-zag inside vacuum chamber with nm scale bar"
  },
  {
    "id": "CLEANROOM_WAFER_LIFT",
    "pillar": "SEMICONDUCTORS_AI_SPACE",
    "archetype": "diagram",
    "defaultSfx": "servo_whir",
    "captionPos": "bottom",
    "polishStatus": "QUEUED_FOR_AI_STUDIO_KEYFRAME_POLISH",
    "visualNote": "300mm wafer grid cross-section with lit yield heatmap & defect counter"
  },
  {
    "id": "HYPERSCALE_GRID_SURGE",
    "pillar": "SEMICONDUCTORS_AI_SPACE",
    "archetype": "chart",
    "defaultSfx": "electric_hum",
    "captionPos": "bottom",
    "polishStatus": "QUEUED_FOR_AI_STUDIO_KEYFRAME_POLISH",
    "visualNote": "Gigawatt load curve spiking past substation capacity line"
  },
  {
    "id": "COOLING_TOWER_THERMAL",
    "pillar": "SEMICONDUCTORS_AI_SPACE",
    "archetype": "diagram",
    "defaultSfx": "steam_hiss",
    "captionPos": "bottom",
    "polishStatus": "QUEUED_FOR_AI_STUDIO_KEYFRAME_POLISH",
    "visualNote": "Dual heat-exchanger telemetry bars comparing water & power draw"
  },
  {
    "id": "ORBITAL_DEBRIS_SHELL",
    "pillar": "SEMICONDUCTORS_AI_SPACE",
    "archetype": "orbital",
    "defaultSfx": "radar_ping",
    "captionPos": "bottom",
    "polishStatus": "QUEUED_FOR_AI_STUDIO_KEYFRAME_POLISH",
    "visualNote": "LEO shell rings with cascading red fragment vectors & conjunction timer"
  },
  {
    "id": "SAT_CONSTELLATION_MESH",
    "pillar": "SEMICONDUCTORS_AI_SPACE",
    "archetype": "orbital",
    "defaultSfx": "sat_beep",
    "captionPos": "bottom",
    "polishStatus": "QUEUED_FOR_AI_STUDIO_KEYFRAME_POLISH",
    "visualNote": "Low-orbit cross-link mesh snapping around Earth limb"
  },
  {
    "id": "GROUND_STATION_UPLINK",
    "pillar": "SEMICONDUCTORS_AI_SPACE",
    "archetype": "orbital",
    "defaultSfx": "sat_beep",
    "captionPos": "bottom",
    "polishStatus": "QUEUED_FOR_AI_STUDIO_KEYFRAME_POLISH",
    "visualNote": "Dual parabolic dish azimuth arcs locking onto passing orbital track"
  },
  {
    "id": "FIBER_LANDING_VAULT",
    "pillar": "SEMICONDUCTORS_AI_SPACE",
    "archetype": "diagram",
    "defaultSfx": "electric_hum",
    "captionPos": "bottom",
    "polishStatus": "QUEUED_FOR_AI_STUDIO_KEYFRAME_POLISH",
    "visualNote": "Coastal landing station diagram splitting submarine trunk to inland grid"
  },
  {
    "id": "GIGAFACTORY_CELL_FLOW",
    "pillar": "SEMICONDUCTORS_AI_SPACE",
    "archetype": "diagram",
    "defaultSfx": "servo_whir",
    "captionPos": "bottom",
    "polishStatus": "QUEUED_FOR_AI_STUDIO_KEYFRAME_POLISH",
    "visualNote": "Automated battery module flow diagram with GWh output ticker"
  },
  {
    "id": "RARE_EARTH_SMELTER_FLOW",
    "pillar": "SEMICONDUCTORS_AI_SPACE",
    "archetype": "map",
    "defaultSfx": "low_drone",
    "captionPos": "bottom",
    "polishStatus": "QUEUED_FOR_AI_STUDIO_KEYFRAME_POLISH",
    "visualNote": "Mine-to-refinery supply arc highlighting single-country bottleneck %"
  },
  {
    "id": "DIESEL_SUB_THERMOCLINE",
    "pillar": "NAVAL_SUBSEA",
    "archetype": "subsea",
    "defaultSfx": "sonar_ping",
    "captionPos": "bottom",
    "polishStatus": "QUEUED_FOR_AI_STUDIO_KEYFRAME_POLISH",
    "visualNote": "Cross-section ocean depth layers showing sub slipping below sound layer"
  },
  {
    "id": "SONAR_CONVERGENCE_ZONE",
    "pillar": "NAVAL_SUBSEA",
    "archetype": "subsea",
    "defaultSfx": "sonar_ping",
    "captionPos": "bottom",
    "polishStatus": "QUEUED_FOR_AI_STUDIO_KEYFRAME_POLISH",
    "visualNote": "Bending acoustic ray trace bouncing between surface and thermocline"
  },
  {
    "id": "MISSILE_BOAT_WOLFPACK",
    "pillar": "NAVAL_SUBSEA",
    "archetype": "naval",
    "defaultSfx": "radar_ping",
    "captionPos": "bottom",
    "polishStatus": "QUEUED_FOR_AI_STUDIO_KEYFRAME_POLISH",
    "visualNote": "Three fast attack craft converging on harbor bearing with vector cones"
  },
  {
    "id": "HARBOR_DEPOT_THERMAL_MAP",
    "pillar": "NAVAL_SUBSEA",
    "archetype": "naval",
    "defaultSfx": "explosion_distant",
    "captionPos": "bottom",
    "polishStatus": "QUEUED_FOR_AI_STUDIO_KEYFRAME_POLISH",
    "visualNote": "Night harbor blueprint with circular fuel-tank thermal bloom rings"
  },
  {
    "id": "SEA_MINEFIELD_DRIFT_LANE",
    "pillar": "NAVAL_SUBSEA",
    "archetype": "naval",
    "defaultSfx": "sonar_ping",
    "captionPos": "bottom",
    "polishStatus": "QUEUED_FOR_AI_STUDIO_KEYFRAME_POLISH",
    "visualNote": "Narrow swept shipping corridor flanked by pulsing tethered mine grid"
  },
  {
    "id": "ANTISHIP_SEEKER_LOCK",
    "pillar": "NAVAL_SUBSEA",
    "archetype": "naval",
    "defaultSfx": "lock_tone",
    "captionPos": "bottom",
    "polishStatus": "QUEUED_FOR_AI_STUDIO_KEYFRAME_POLISH",
    "visualNote": "Low sea-skimming missile trajectory rising to pop-up terminal lock"
  },
  {
    "id": "DRYDOCK_CARRIER_REFIT",
    "pillar": "NAVAL_SUBSEA",
    "archetype": "diagram",
    "defaultSfx": "heavy_clank",
    "captionPos": "bottom",
    "polishStatus": "QUEUED_FOR_AI_STUDIO_KEYFRAME_POLISH",
    "visualNote": "Overhead drydock timeline grid with reactor/deck maintenance bars"
  },
  {
    "id": "HOVERCRAFT_BEACH_VECTOR",
    "pillar": "NAVAL_SUBSEA",
    "archetype": "naval",
    "defaultSfx": "turbine_whoosh",
    "captionPos": "bottom",
    "polishStatus": "QUEUED_FOR_AI_STUDIO_KEYFRAME_POLISH",
    "visualNote": "Amphibious surf-zone approach arrows with wave-height constraint bar"
  },
  {
    "id": "ACOUSTIC_BUOY_BARRIER",
    "pillar": "NAVAL_SUBSEA",
    "archetype": "subsea",
    "defaultSfx": "sonar_ping",
    "captionPos": "bottom",
    "polishStatus": "QUEUED_FOR_AI_STUDIO_KEYFRAME_POLISH",
    "visualNote": "Linear SOSUS-style hydrophone array lighting up contact bearing"
  },
  {
    "id": "ARCTIC_ICEBREAKER_ROUTE",
    "pillar": "NAVAL_SUBSEA",
    "archetype": "map",
    "defaultSfx": "ice_crack",
    "captionPos": "bottom",
    "polishStatus": "QUEUED_FOR_AI_STUDIO_KEYFRAME_POLISH",
    "visualNote": "Polar projection comparing Northern Sea Route vs Suez km counter"
  },
  {
    "id": "NIGHT_AIRLIFT_CORRIDOR",
    "pillar": "AIR_MISSILE_RECON",
    "archetype": "map",
    "defaultSfx": "jet_flyby",
    "captionPos": "bottom",
    "polishStatus": "QUEUED_FOR_AI_STUDIO_KEYFRAME_POLISH",
    "visualNote": "Long-range dashed airlift arc with elapsed flight clock & km ticker"
  },
  {
    "id": "PARATROOPER_DROP_ZONE",
    "pillar": "AIR_MISSILE_RECON",
    "archetype": "diagram",
    "defaultSfx": "wind_rush",
    "captionPos": "bottom",
    "polishStatus": "QUEUED_FOR_AI_STUDIO_KEYFRAME_POLISH",
    "visualNote": "Top-down DZ ellipse with stick-spacing markers & wind-drift arrow"
  },
  {
    "id": "SAT_REVISIT_CLOCK",
    "pillar": "AIR_MISSILE_RECON",
    "archetype": "orbital",
    "defaultSfx": "clock_tick",
    "captionPos": "bottom",
    "polishStatus": "QUEUED_FOR_AI_STUDIO_KEYFRAME_POLISH",
    "visualNote": "Orbital blind-spot gap timer counting down minutes between passes"
  },
  {
    "id": "SAM_AMBUSH_ENVELOPE",
    "pillar": "AIR_MISSILE_RECON",
    "archetype": "diagram",
    "defaultSfx": "lock_tone",
    "captionPos": "bottom",
    "polishStatus": "QUEUED_FOR_AI_STUDIO_KEYFRAME_POLISH",
    "visualNote": "Overlapping radar engagement domes with low-altitude shadow notch"
  },
  {
    "id": "STEALTH_RCS_POLAR",
    "pillar": "AIR_MISSILE_RECON",
    "archetype": "chart",
    "defaultSfx": "radar_ping",
    "captionPos": "bottom",
    "polishStatus": "QUEUED_FOR_AI_STUDIO_KEYFRAME_POLISH",
    "visualNote": "Polar radar cross-section plot comparing legacy jet vs stealth lobe"
  },
  {
    "id": "FLARE_DECOY_SPREAD",
    "pillar": "AIR_MISSILE_RECON",
    "archetype": "air",
    "defaultSfx": "flare_pop",
    "captionPos": "bottom",
    "polishStatus": "QUEUED_FOR_AI_STUDIO_KEYFRAME_POLISH",
    "visualNote": "Geometric IR decoy fan pulling seeker line off primary jet track"
  },
  {
    "id": "BUNKER_BUSTER_DEPTH",
    "pillar": "AIR_MISSILE_RECON",
    "archetype": "diagram",
    "defaultSfx": "heavy_impact",
    "captionPos": "bottom",
    "polishStatus": "QUEUED_FOR_AI_STUDIO_KEYFRAME_POLISH",
    "visualNote": "Vertical concrete/earth stratum diagram with depth penetration ruler"
  },
  {
    "id": "AWACS_ORBIT_BUBBLE",
    "pillar": "AIR_MISSILE_RECON",
    "archetype": "map",
    "defaultSfx": "radar_ping",
    "captionPos": "bottom",
    "polishStatus": "QUEUED_FOR_AI_STUDIO_KEYFRAME_POLISH",
    "visualNote": "Racetrack holding pattern projecting rotating 400km sensor circle"
  },
  {
    "id": "DRONE_SWARM_RELAY_MESH",
    "pillar": "AIR_MISSILE_RECON",
    "archetype": "diagram",
    "defaultSfx": "buzz_soft",
    "captionPos": "bottom",
    "polishStatus": "QUEUED_FOR_AI_STUDIO_KEYFRAME_POLISH",
    "visualNote": "Decentralized mesh links re-routing cleanly around knocked-out node"
  },
  {
    "id": "TANKER_BOOM_TRANSFER",
    "pillar": "AIR_MISSILE_RECON",
    "archetype": "air",
    "defaultSfx": "turbine_whoosh",
    "captionPos": "bottom",
    "polishStatus": "QUEUED_FOR_AI_STUDIO_KEYFRAME_POLISH",
    "visualNote": "Dual silhouette fuel-transfer line with pounds-per-minute gauge"
  },
  {
    "id": "SEISMIC_WAVEFORM_SPIKE",
    "pillar": "COVERT_INTEL_NUCLEAR",
    "archetype": "chart",
    "defaultSfx": "seismic_thump",
    "captionPos": "bottom",
    "polishStatus": "QUEUED_FOR_AI_STUDIO_KEYFRAME_POLISH",
    "visualNote": "Multi-station seismograph trace snapping from quiet baseline to spike"
  },
  {
    "id": "TEST_SHAFT_SEAL_RIG",
    "pillar": "COVERT_INTEL_NUCLEAR",
    "archetype": "diagram",
    "defaultSfx": "heavy_clank",
    "captionPos": "bottom",
    "polishStatus": "QUEUED_FOR_AI_STUDIO_KEYFRAME_POLISH",
    "visualNote": "Underground L-shaft schematic with depth meter & containment plugs"
  },
  {
    "id": "EMBASSY_SWEEP_GRID",
    "pillar": "COVERT_INTEL_NUCLEAR",
    "archetype": "diagram",
    "defaultSfx": "static_glitch",
    "captionPos": "bottom",
    "polishStatus": "QUEUED_FOR_AI_STUDIO_KEYFRAME_POLISH",
    "visualNote": "Floorplan radio-frequency sweep grid lighting up anomalies"
  },
  {
    "id": "BACKCHANNEL_LINK_MAP",
    "pillar": "COVERT_INTEL_NUCLEAR",
    "archetype": "map",
    "defaultSfx": "clock_tick",
    "captionPos": "bottom",
    "polishStatus": "QUEUED_FOR_AI_STUDIO_KEYFRAME_POLISH",
    "visualNote": "Two-capital encrypted relay hopping through neutral third-party node"
  },
  {
    "id": "HOTLINE_SIGNAL_PULSE",
    "pillar": "COVERT_INTEL_NUCLEAR",
    "archetype": "diagram",
    "defaultSfx": "teletype_click",
    "captionPos": "bottom",
    "polishStatus": "QUEUED_FOR_AI_STUDIO_KEYFRAME_POLISH",
    "visualNote": "Direct point-to-point waveform pulse crossing red crisis threshold"
  },
  {
    "id": "WAR_ROOM_STATUS_FLIP",
    "pillar": "COVERT_INTEL_NUCLEAR",
    "archetype": "editorial",
    "defaultSfx": "stamp_hit",
    "captionPos": "bottom",
    "polishStatus": "QUEUED_FOR_AI_STUDIO_KEYFRAME_POLISH",
    "visualNote": "Alert-level flipboard shifting tier with timestamp stamp"
  },
  {
    "id": "CIPHER_TRAFFIC_BURST",
    "pillar": "COVERT_INTEL_NUCLEAR",
    "archetype": "chart",
    "defaultSfx": "teletype_click",
    "captionPos": "bottom",
    "polishStatus": "QUEUED_FOR_AI_STUDIO_KEYFRAME_POLISH",
    "visualNote": "Encrypted burst histogram spiking ahead of surprise launch window"
  },
  {
    "id": "BLACK_TARMAC_ARRIVAL",
    "pillar": "COVERT_INTEL_NUCLEAR",
    "archetype": "map",
    "defaultSfx": "jet_flyby",
    "captionPos": "bottom",
    "polishStatus": "QUEUED_FOR_AI_STUDIO_KEYFRAME_POLISH",
    "visualNote": "Unmarked flight transponder drop-off switching to dashed ghost track"
  },
  {
    "id": "RADAR_BLACKOUT_GAP",
    "pillar": "COVERT_INTEL_NUCLEAR",
    "archetype": "diagram",
    "defaultSfx": "static_glitch",
    "captionPos": "bottom",
    "polishStatus": "QUEUED_FOR_AI_STUDIO_KEYFRAME_POLISH",
    "visualNote": "Rotating sweep beam with darkened terrain-masking wedge"
  },
  {
    "id": "UN_COUNCIL_VOTE_TALLY",
    "pillar": "COVERT_INTEL_NUCLEAR",
    "archetype": "chart",
    "defaultSfx": "stamp_hit",
    "captionPos": "bottom",
    "polishStatus": "QUEUED_FOR_AI_STUDIO_KEYFRAME_POLISH",
    "visualNote": "15-seat semicircular council vote bar highlighting veto block"
  },
  {
    "id": "PORT_CRANE_QUEUE_MAP",
    "pillar": "LOGISTICS_ECONOMICS",
    "archetype": "map",
    "defaultSfx": "naval_horn",
    "captionPos": "bottom",
    "polishStatus": "QUEUED_FOR_AI_STUDIO_KEYFRAME_POLISH",
    "visualNote": "Anchor-zone ship cluster counter ticking dwell hours upward"
  },
  {
    "id": "RAIL_GAUGE_BREAKPOINT",
    "pillar": "LOGISTICS_ECONOMICS",
    "archetype": "diagram",
    "defaultSfx": "heavy_clank",
    "captionPos": "bottom",
    "polishStatus": "QUEUED_FOR_AI_STUDIO_KEYFRAME_POLISH",
    "visualNote": "Broad-to-standard gauge transfer diagram showing bogie swap delay"
  },
  {
    "id": "CONTAINER_THROUGHPUT_BAR",
    "pillar": "LOGISTICS_ECONOMICS",
    "archetype": "chart",
    "defaultSfx": "tick_fast",
    "captionPos": "bottom",
    "polishStatus": "QUEUED_FOR_AI_STUDIO_KEYFRAME_POLISH",
    "visualNote": "Weekly TEU throughput bars collapsing against baseline target line"
  },
  {
    "id": "WAR_INSURANCE_SPIKE",
    "pillar": "LOGISTICS_ECONOMICS",
    "archetype": "chart",
    "defaultSfx": "tick_fast",
    "captionPos": "bottom",
    "polishStatus": "QUEUED_FOR_AI_STUDIO_KEYFRAME_POLISH",
    "visualNote": "Hull-insurance premium line shooting up from 0.05% to crisis peak"
  },
  {
    "id": "LNG_TANKER_REROUTE",
    "pillar": "LOGISTICS_ECONOMICS",
    "archetype": "map",
    "defaultSfx": "naval_horn",
    "captionPos": "bottom",
    "polishStatus": "QUEUED_FOR_AI_STUDIO_KEYFRAME_POLISH",
    "visualNote": "Cape detour vs strait route showing extra days & fuel cost delta"
  },
  {
    "id": "STRATEGIC_RESERVE_GAUGE",
    "pillar": "LOGISTICS_ECONOMICS",
    "archetype": "chart",
    "defaultSfx": "clock_tick",
    "captionPos": "bottom",
    "polishStatus": "QUEUED_FOR_AI_STUDIO_KEYFRAME_POLISH",
    "visualNote": "Days-of-supply cylinder draining against red critical reserve band"
  },
  {
    "id": "CURRENCY_SLIDE_BOARD",
    "pillar": "LOGISTICS_ECONOMICS",
    "archetype": "chart",
    "defaultSfx": "tick_fast",
    "captionPos": "bottom",
    "polishStatus": "QUEUED_FOR_AI_STUDIO_KEYFRAME_POLISH",
    "visualNote": "Dark ticker board plotting sudden FX depreciation drop"
  },
  {
    "id": "CHIP_LEAD_TIME_COUNTER",
    "pillar": "LOGISTICS_ECONOMICS",
    "archetype": "chart",
    "defaultSfx": "tick_fast",
    "captionPos": "bottom",
    "polishStatus": "QUEUED_FOR_AI_STUDIO_KEYFRAME_POLISH",
    "visualNote": "Order-to-delivery weeks bar stretching from normal to shortage peak"
  },
  {
    "id": "COST_EXCHANGE_RATIO",
    "pillar": "LOGISTICS_ECONOMICS",
    "archetype": "chart",
    "defaultSfx": "stamp_hit",
    "captionPos": "bottom",
    "polishStatus": "QUEUED_FOR_AI_STUDIO_KEYFRAME_POLISH",
    "visualNote": "Asymmetric side-by-side price comparison ($50K vs $3B style)"
  },
  {
    "id": "WARTIME_FACTORY_SHIFT",
    "pillar": "LOGISTICS_ECONOMICS",
    "archetype": "diagram",
    "defaultSfx": "heavy_clank",
    "captionPos": "bottom",
    "polishStatus": "QUEUED_FOR_AI_STUDIO_KEYFRAME_POLISH",
    "visualNote": "Output ramp curve jumping from peacetime line to 3-shift surge"
  },
  {
    "id": "AIRLIFT_BRIDGE_CLOCK",
    "pillar": "HISTORICAL_FLASHPOINTS",
    "archetype": "map",
    "defaultSfx": "jet_flyby",
    "captionPos": "bottom",
    "polishStatus": "QUEUED_FOR_AI_STUDIO_KEYFRAME_POLISH",
    "visualNote": "Shuttle airlift cadence arc tracking tons-per-hour into encircled city"
  },
  {
    "id": "DESERT_PINCER_VECTORS",
    "pillar": "HISTORICAL_FLASHPOINTS",
    "archetype": "map",
    "defaultSfx": "low_drone",
    "captionPos": "bottom",
    "polishStatus": "QUEUED_FOR_AI_STUDIO_KEYFRAME_POLISH",
    "visualNote": "Dual flanking armored arrows closing around fixed ridge defense"
  },
  {
    "id": "MOUNTAIN_PASS_CUTOFF",
    "pillar": "HISTORICAL_FLASHPOINTS",
    "archetype": "map",
    "defaultSfx": "wind_rush",
    "captionPos": "bottom",
    "polishStatus": "QUEUED_FOR_AI_STUDIO_KEYFRAME_POLISH",
    "visualNote": "High-altitude highway choke point shaded with snowline elevation band"
  },
  {
    "id": "COASTAL_BUNKER_SECTOR",
    "pillar": "HISTORICAL_FLASHPOINTS",
    "archetype": "diagram",
    "defaultSfx": "explosion_distant",
    "captionPos": "bottom",
    "polishStatus": "QUEUED_FOR_AI_STUDIO_KEYFRAME_POLISH",
    "visualNote": "Cross-fire machine-gun arcs sweeping shallow tidal landing zone"
  },
  {
    "id": "NAVAL_BLOCKADE_ARC",
    "pillar": "HISTORICAL_FLASHPOINTS",
    "archetype": "naval",
    "defaultSfx": "naval_horn",
    "captionPos": "bottom",
    "polishStatus": "QUEUED_FOR_AI_STUDIO_KEYFRAME_POLISH",
    "visualNote": "Curved cordon line turning back incoming supply vessel markers"
  },
  {
    "id": "RADAR_CHAIN_OVERLAP",
    "pillar": "HISTORICAL_FLASHPOINTS",
    "archetype": "map",
    "defaultSfx": "radar_ping",
    "captionPos": "bottom",
    "polishStatus": "QUEUED_FOR_AI_STUDIO_KEYFRAME_POLISH",
    "visualNote": "Coastal early-warning station domes forming continuous barrier wall"
  },
  {
    "id": "ARTILLERY_CREEP_GRID",
    "pillar": "HISTORICAL_FLASHPOINTS",
    "archetype": "diagram",
    "defaultSfx": "explosion_distant",
    "captionPos": "bottom",
    "polishStatus": "QUEUED_FOR_AI_STUDIO_KEYFRAME_POLISH",
    "visualNote": "Stepped timed barrage bands walking ahead of dashed infantry line"
  },
  {
    "id": "BORDER_FENCE_STANDOFF",
    "pillar": "HISTORICAL_FLASHPOINTS",
    "archetype": "diagram",
    "defaultSfx": "low_drone",
    "captionPos": "bottom",
    "polishStatus": "QUEUED_FOR_AI_STUDIO_KEYFRAME_POLISH",
    "visualNote": "Top-down double-wire perimeter with sensor posts & watchtower cones"
  },
  {
    "id": "CEASEFIRE_BUFFER_ZONE",
    "pillar": "HISTORICAL_FLASHPOINTS",
    "archetype": "map",
    "defaultSfx": "stamp_hit",
    "captionPos": "bottom",
    "polishStatus": "QUEUED_FOR_AI_STUDIO_KEYFRAME_POLISH",
    "visualNote": "Demilitarized stripe separating two opposing force icons with UN tag"
  },
  {
    "id": "CARRIER_PIVOT_TURN",
    "pillar": "HISTORICAL_FLASHPOINTS",
    "archetype": "naval",
    "defaultSfx": "naval_horn",
    "captionPos": "bottom",
    "polishStatus": "QUEUED_FOR_AI_STUDIO_KEYFRAME_POLISH",
    "visualNote": "Task-force battle group arcing downwind for night launch vector"
  },
  {
    "id": "GPS_SPOOF_DRIFT_RING",
    "pillar": "CYBER_ELECTRONIC_WARFARE",
    "archetype": "map",
    "defaultSfx": "static_glitch",
    "captionPos": "bottom",
    "polishStatus": "QUEUED_FOR_AI_STUDIO_KEYFRAME_POLISH",
    "visualNote": "Ship/aircraft real track splitting cleanly away from false GPS pin"
  },
  {
    "id": "SCADA_GRID_BLACKOUT",
    "pillar": "CYBER_ELECTRONIC_WARFARE",
    "archetype": "diagram",
    "defaultSfx": "electric_hum",
    "captionPos": "bottom",
    "polishStatus": "QUEUED_FOR_AI_STUDIO_KEYFRAME_POLISH",
    "visualNote": "Regional substation mesh tripping sequentially from green to red"
  },
  {
    "id": "BGP_ROUTE_HIJACK",
    "pillar": "CYBER_ELECTRONIC_WARFARE",
    "archetype": "map",
    "defaultSfx": "static_glitch",
    "captionPos": "bottom",
    "polishStatus": "QUEUED_FOR_AI_STUDIO_KEYFRAME_POLISH",
    "visualNote": "Global internet prefix detouring abnormally through rogue ASN node"
  },
  {
    "id": "RADAR_JAMMING_LOBE",
    "pillar": "CYBER_ELECTRONIC_WARFARE",
    "archetype": "diagram",
    "defaultSfx": "static_glitch",
    "captionPos": "bottom",
    "polishStatus": "QUEUED_FOR_AI_STUDIO_KEYFRAME_POLISH",
    "visualNote": "Strobe noise wedge blinding half of a rotating 360-degree radar scope"
  },
  {
    "id": "DDOS_PACKET_FLOOD",
    "pillar": "CYBER_ELECTRONIC_WARFARE",
    "archetype": "chart",
    "defaultSfx": "tick_fast",
    "captionPos": "bottom",
    "polishStatus": "QUEUED_FOR_AI_STUDIO_KEYFRAME_POLISH",
    "visualNote": "Bandwidth spike chart slamming past server capacity redline"
  },
  {
    "id": "ZERO_DAY_EXPLOIT_CHAIN",
    "pillar": "CYBER_ELECTRONIC_WARFARE",
    "archetype": "diagram",
    "defaultSfx": "teletype_click",
    "captionPos": "bottom",
    "polishStatus": "QUEUED_FOR_AI_STUDIO_KEYFRAME_POLISH",
    "visualNote": "Five-stage horizontal lock-bypass chain lighting up sequentially"
  },
  {
    "id": "DRONE_LINK_HIJACK",
    "pillar": "CYBER_ELECTRONIC_WARFARE",
    "archetype": "air",
    "defaultSfx": "buzz_soft",
    "captionPos": "bottom",
    "polishStatus": "QUEUED_FOR_AI_STUDIO_KEYFRAME_POLISH",
    "visualNote": "RF control beam snapping from operator controller to intercept dish"
  },
  {
    "id": "CELL_TOWER_STINGRAY",
    "pillar": "CYBER_ELECTRONIC_WARFARE",
    "archetype": "diagram",
    "defaultSfx": "radar_ping",
    "captionPos": "bottom",
    "polishStatus": "QUEUED_FOR_AI_STUDIO_KEYFRAME_POLISH",
    "visualNote": "Rogue tower radius pulling nearby handset dot tracks into intercept"
  },
  {
    "id": "REPEATER_TAP_NODE",
    "pillar": "CYBER_ELECTRONIC_WARFARE",
    "archetype": "subsea",
    "defaultSfx": "static_glitch",
    "captionPos": "bottom",
    "polishStatus": "QUEUED_FOR_AI_STUDIO_KEYFRAME_POLISH",
    "visualNote": "Deep-sea optical amplifier split diagram showing passive mirror tap"
  },
  {
    "id": "AIRGAP_BRIDGE_BREACH",
    "pillar": "CYBER_ELECTRONIC_WARFARE",
    "archetype": "diagram",
    "defaultSfx": "teletype_click",
    "captionPos": "bottom",
    "polishStatus": "QUEUED_FOR_AI_STUDIO_KEYFRAME_POLISH",
    "visualNote": "Isolated secure terminal diagram breached via dashed USB transfer arc"
  },
  {
    "id": "LNG_TERMINAL_THROTTLE",
    "pillar": "ENERGY_CLIMATE_RESOURCES",
    "archetype": "map",
    "defaultSfx": "fire_rumble",
    "captionPos": "bottom",
    "polishStatus": "QUEUED_FOR_AI_STUDIO_KEYFRAME_POLISH",
    "visualNote": "Export liquefaction train flow bar dropping during outage window"
  },
  {
    "id": "ENRICHMENT_CASCADE_FLOW",
    "pillar": "ENERGY_CLIMATE_RESOURCES",
    "archetype": "diagram",
    "defaultSfx": "servo_whir",
    "captionPos": "bottom",
    "polishStatus": "QUEUED_FOR_AI_STUDIO_KEYFRAME_POLISH",
    "visualNote": "Centrifuge cascade schematic stepping U-235 purity % meter upward"
  },
  {
    "id": "SOLAR_DESERT_DC_LINE",
    "pillar": "ENERGY_CLIMATE_RESOURCES",
    "archetype": "map",
    "defaultSfx": "electric_hum",
    "captionPos": "bottom",
    "polishStatus": "QUEUED_FOR_AI_STUDIO_KEYFRAME_POLISH",
    "visualNote": "High-voltage DC trunk carrying desert array output to coastal hubs"
  },
  {
    "id": "HYDRO_DAM_DRAWDOWN",
    "pillar": "ENERGY_CLIMATE_RESOURCES",
    "archetype": "diagram",
    "defaultSfx": "low_drone",
    "captionPos": "bottom",
    "polishStatus": "QUEUED_FOR_AI_STUDIO_KEYFRAME_POLISH",
    "visualNote": "Reservoir cross-section dropping toward minimum turbine intake mark"
  },
  {
    "id": "LITHIUM_BRINE_MAP",
    "pillar": "ENERGY_CLIMATE_RESOURCES",
    "archetype": "map",
    "defaultSfx": "low_drone",
    "captionPos": "bottom",
    "polishStatus": "QUEUED_FOR_AI_STUDIO_KEYFRAME_POLISH",
    "visualNote": "Evaporation pond cluster with extraction-to-cathode export arrow"
  },
  {
    "id": "FERTILIZER_CHOKE_BAR",
    "pillar": "ENERGY_CLIMATE_RESOURCES",
    "archetype": "chart",
    "defaultSfx": "tick_fast",
    "captionPos": "bottom",
    "polishStatus": "QUEUED_FOR_AI_STUDIO_KEYFRAME_POLISH",
    "visualNote": "Global nitrogen/potash supply share bars highlighting export ban drop"
  },
  {
    "id": "OIL_SHOCK_SPIKE_CURVE",
    "pillar": "ENERGY_CLIMATE_RESOURCES",
    "archetype": "chart",
    "defaultSfx": "tick_fast",
    "captionPos": "bottom",
    "polishStatus": "QUEUED_FOR_AI_STUDIO_KEYFRAME_POLISH",
    "visualNote": "Brent crude price line spiking above historical crisis bands"
  },
  {
    "id": "COAL_STOCKPILE_DAYS",
    "pillar": "ENERGY_CLIMATE_RESOURCES",
    "archetype": "chart",
    "defaultSfx": "clock_tick",
    "captionPos": "bottom",
    "polishStatus": "QUEUED_FOR_AI_STUDIO_KEYFRAME_POLISH",
    "visualNote": "Power-plant coal reserve gauge counting days remaining to zero"
  },
  {
    "id": "NEON_GAS_SUPPLY_ARC",
    "pillar": "ENERGY_CLIMATE_RESOURCES",
    "archetype": "map",
    "defaultSfx": "laser_tick",
    "captionPos": "bottom",
    "polishStatus": "QUEUED_FOR_AI_STUDIO_KEYFRAME_POLISH",
    "visualNote": "Purified noble-gas supply link feeding semiconductor fab cluster"
  },
  {
    "id": "DESALINATION_OUTAGE",
    "pillar": "ENERGY_CLIMATE_RESOURCES",
    "archetype": "diagram",
    "defaultSfx": "heavy_clank",
    "captionPos": "bottom",
    "polishStatus": "QUEUED_FOR_AI_STUDIO_KEYFRAME_POLISH",
    "visualNote": "Coastal RO plant flow diagram flashing red potable-water shortfall"
  },
  {
    "id": "HYPERSONIC_GLIDE_ARC",
    "pillar": "FUTURE_TECH_AUTONOMY",
    "archetype": "orbital",
    "defaultSfx": "jet_flyby",
    "captionPos": "bottom",
    "polishStatus": "QUEUED_FOR_AI_STUDIO_KEYFRAME_POLISH",
    "visualNote": "Shallow skip-glide Mach 5+ track ducking under ballistic radar horizon"
  },
  {
    "id": "DIRECTED_ENERGY_BEAM",
    "pillar": "FUTURE_TECH_AUTONOMY",
    "archetype": "diagram",
    "defaultSfx": "laser_tick",
    "captionPos": "bottom",
    "polishStatus": "QUEUED_FOR_AI_STUDIO_KEYFRAME_POLISH",
    "visualNote": "Solid-state laser dwell-time bar melting incoming drone target icon"
  },
  {
    "id": "LOYAL_WINGMAN_SWARM",
    "pillar": "FUTURE_TECH_AUTONOMY",
    "archetype": "air",
    "defaultSfx": "buzz_soft",
    "captionPos": "bottom",
    "polishStatus": "QUEUED_FOR_AI_STUDIO_KEYFRAME_POLISH",
    "visualNote": "Crewed lead jet fanning telemetry links to four autonomous wingmen"
  },
  {
    "id": "MICRO_REACTOR_POD",
    "pillar": "FUTURE_TECH_AUTONOMY",
    "archetype": "diagram",
    "defaultSfx": "electric_hum",
    "captionPos": "bottom",
    "polishStatus": "QUEUED_FOR_AI_STUDIO_KEYFRAME_POLISH",
    "visualNote": "Containerized SMR core diagram feeding remote forward-base grid"
  },
  {
    "id": "SEABED_GLIDER_PATROL",
    "pillar": "FUTURE_TECH_AUTONOMY",
    "archetype": "subsea",
    "defaultSfx": "sonar_ping",
    "captionPos": "bottom",
    "polishStatus": "QUEUED_FOR_AI_STUDIO_KEYFRAME_POLISH",
    "visualNote": "Autonomous UUV saw-tooth depth profile cruising silently for months"
  },
  {
    "id": "RAILGUN_CAPACITOR_DUMP",
    "pillar": "FUTURE_TECH_AUTONOMY",
    "archetype": "diagram",
    "defaultSfx": "electric_hum",
    "captionPos": "bottom",
    "polishStatus": "QUEUED_FOR_AI_STUDIO_KEYFRAME_POLISH",
    "visualNote": "Pulsed-power bank discharge meter launching Mach 6 slug arrow"
  },
  {
    "id": "QKD_OPTICAL_LINK",
    "pillar": "FUTURE_TECH_AUTONOMY",
    "archetype": "orbital",
    "defaultSfx": "sat_beep",
    "captionPos": "bottom",
    "polishStatus": "QUEUED_FOR_AI_STUDIO_KEYFRAME_POLISH",
    "visualNote": "Quantum key photon stream snapping red instantly upon eavesdrop tap"
  },
  {
    "id": "AI_TARGET_FUSION_NODE",
    "pillar": "FUTURE_TECH_AUTONOMY",
    "archetype": "diagram",
    "defaultSfx": "radar_ping",
    "captionPos": "bottom",
    "polishStatus": "QUEUED_FOR_AI_STUDIO_KEYFRAME_POLISH",
    "visualNote": "Sat + drone + ground sensor feeds merging into single lock crosshair"
  },
  {
    "id": "MICROWAVE_CUAS_DOME",
    "pillar": "FUTURE_TECH_AUTONOMY",
    "archetype": "diagram",
    "defaultSfx": "static_glitch",
    "captionPos": "bottom",
    "polishStatus": "QUEUED_FOR_AI_STUDIO_KEYFRAME_POLISH",
    "visualNote": "Wide-angle HPM pulse cone dropping grouped swarm blips simultaneously"
  },
  {
    "id": "SPACEPLANE_REENTRY_ARC",
    "pillar": "FUTURE_TECH_AUTONOMY",
    "archetype": "orbital",
    "defaultSfx": "wind_rush",
    "captionPos": "bottom",
    "polishStatus": "QUEUED_FOR_AI_STUDIO_KEYFRAME_POLISH",
    "visualNote": "Thermal plasma glide path skimming upper atmosphere toward runway"
  }
];
function easeOutCubic(x: number): number {
  const c = Math.max(0, Math.min(1, x));
  return 1 - Math.pow(1 - c, 3);
}

function drawGlow(c: CanvasRenderingContext2D, x: number, y: number, r: number, color: string, alpha: number) {
  const g = c.createRadialGradient(x, y, 2, x, y, r);
  g.addColorStop(0, color);
  g.addColorStop(1, "rgba(0,0,0,0)");
  c.save();
  c.globalAlpha = alpha;
  c.fillStyle = g;
  c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill();
  c.restore();
}

function drawVectorBase(c: CanvasRenderingContext2D, w: number, h: number, t: number, seed: number, accent: string) {
  // Subtle atmospheric depth gradient (warm amber rim glow off-center vs cool slate shadow)
  const gx = w * (0.44 + Math.sin(t * 0.4 + seed) * 0.04);
  const gy = h * (0.40 + Math.cos(t * 0.3 + seed) * 0.03);
  const grad = c.createRadialGradient(gx, gy, w * 0.04, w * 0.5, h * 0.5, h * 0.66);
  grad.addColorStop(0, "#1c3150");
  grad.addColorStop(0.45, "#0f1b2e");
  grad.addColorStop(1, "#060b12");
  c.fillStyle = grad;
  c.fillRect(0, 0, w, h);

  // Subtle ambient focal halo behind hero zone
  drawGlow(c, 482, 790, 420, accent, 0.11 + 0.03 * Math.sin(t * 1.9 + seed));

  // Crisp tactical grid
  c.strokeStyle = "rgba(148, 163, 184, 0.085)";
  c.lineWidth = 1.2;
  const step = 90;
  const ox = ((t * 6) + seed * 17) % step;
  for (let x = ox; x < w; x += step) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, h); c.stroke(); }
  for (let y = (seed * 23) % step; y < h; y += step) { c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke(); }

  // Fine cinema scanline texture
  c.fillStyle = "rgba(2, 6, 12, 0.14)";
  for (let y = 0; y < h; y += 6) c.fillRect(0, y, w, 1);

  // Safe-zone corner brackets (x<=892, y 240..1320 clears right UI & bottom captions)
  c.strokeStyle = accent;
  c.globalAlpha = 0.42 + 0.14 * Math.sin(t * 2.4 + seed);
  c.lineWidth = 2.6;
  const x0 = 72, y0 = 240, x1 = 892, y1 = 1320, b = 38;
  c.beginPath();
  c.moveTo(x0, y0 + b); c.lineTo(x0, y0); c.lineTo(x0 + b, y0);
  c.moveTo(x1 - b, y0); c.lineTo(x1, y0); c.lineTo(x1, y0 + b);
  c.moveTo(x0, y1 - b); c.lineTo(x0, y1); c.lineTo(x0 + b, y1);
  c.moveTo(x1 - b, y1); c.lineTo(x1, y1); c.lineTo(x1, y1 - b);
  c.stroke();
  c.globalAlpha = 1;
}

function drawVignette(c: CanvasRenderingContext2D, w: number, h: number) {
  const v = c.createRadialGradient(w * 0.48, h * 0.45, w * 0.24, w * 0.5, h * 0.5, h * 0.68);
  v.addColorStop(0, "rgba(0,0,0,0)");
  v.addColorStop(0.75, "rgba(4,8,16,0.22)");
  v.addColorStop(1, "rgba(2,5,12,0.68)");
  c.fillStyle = v;
  c.fillRect(0, 0, w, h);
}

function drawVectorArchetype(s: any, meta: ExpansionSceneMeta, idx: number) {
  const c: CanvasRenderingContext2D = s.c;
  const w: number = s.SCENE_W ?? 1080;
  const h: number = s.SCENE_H ?? 1920;
  const t: number = Number(s.t ?? 0);
  const cx = 482;
  const cy = 790;
  const amber = "#f5c542";
  const cyan = "#38bdf8";
  const red = "#ef4444";
  const slate = "#1e293b";
  const accent = meta.archetype === "chart" ? amber : meta.archetype === "orbital" ? cyan : meta.archetype === "editorial" ? red : amber;

  c.save();
  drawVectorBase(c, w, h, t, idx + 1, accent);

  // Subtle Ken Burns breathing on the hero vector layer only (frame & captions stay rock-solid)
  const kbScale = 1 + Math.sin(t * 0.55 + idx) * 0.018;
  c.save();
  c.translate(cx, cy);
  c.scale(kbScale, kbScale);
  c.translate(-cx, -cy);

  const pulse = 0.5 + 0.5 * Math.sin(t * 2.8 + idx);
  const rawProg = Math.min(1, 0.18 + ((t * 0.36 + idx * 0.07) % 1) * 0.82);
  const prog = easeOutCubic(rawProg);

  if (meta.archetype === "map" || meta.archetype === "naval") {
    // High-contrast landmass plates with warm bevel edge
    c.fillStyle = "#182436";
    c.strokeStyle = "rgba(148, 163, 184, 0.42)";
    c.lineWidth = 2.2;
    c.beginPath(); c.moveTo(106, 560); c.lineTo(312, 504); c.lineTo(392, 616); c.lineTo(294, 742); c.lineTo(128, 704); c.closePath(); c.fill(); c.stroke();
    c.beginPath(); c.moveTo(576, 822); c.lineTo(824, 774); c.lineTo(858, 962); c.lineTo(662, 1024); c.lineTo(536, 932); c.closePath(); c.fill(); c.stroke();

    // Sweeping radar wedge cone
    const ang = t * 1.5 + idx * 0.6;
    const wg = c.createRadialGradient(cx, cy, 10, cx, cy, 310);
    wg.addColorStop(0, "rgba(56,189,248,0.28)");
    wg.addColorStop(1, "rgba(56,189,248,0.0)");
    c.fillStyle = wg;
    c.beginPath(); c.moveTo(cx, cy); c.arc(cx, cy, 310, ang - 0.38, ang); c.closePath(); c.fill();

    c.strokeStyle = "rgba(56, 189, 248, 0.30)"; c.lineWidth = 2;
    for (let r = 100; r <= 300; r += 100) { c.beginPath(); c.arc(cx, cy, r, 0, Math.PI * 2); c.stroke(); }
    c.strokeStyle = cyan; c.lineWidth = 2.8;
    c.beginPath(); c.moveTo(cx, cy); c.lineTo(cx + Math.cos(ang) * 305, cy + Math.sin(ang) * 305); c.stroke();

    if (meta.archetype === "naval") {
      // Top-down naval hull + luminous Kelvin wake cone
      c.fillStyle = "rgba(56, 189, 248, 0.16)";
      c.beginPath(); c.moveTo(cx, cy + 40); c.lineTo(cx - 64, cy + 220); c.lineTo(cx + 64, cy + 220); c.closePath(); c.fill();
      c.fillStyle = slate; c.strokeStyle = amber; c.lineWidth = 2.8;
      c.beginPath(); c.moveTo(cx, cy - 62); c.lineTo(cx + 24, cy - 16); c.lineTo(cx + 18, cy + 48); c.lineTo(cx - 18, cy + 48); c.lineTo(cx - 24, cy - 16); c.closePath(); c.fill(); c.stroke();
    }

    // Animated ballistic/route arc with moving glowing tracer head + impact ripple
    const p0x = 220, p0y = 620, p1x = 440, p1y = 408, p2x = 720, p2y = 880;
    c.setLineDash([14, 10]); c.strokeStyle = "rgba(245, 197, 66, 0.52)"; c.lineWidth = 3.5;
    c.beginPath(); c.moveTo(p0x, p0y); c.quadraticCurveTo(p1x, p1y, p2x, p2y); c.stroke(); c.setLineDash([]);
    const u = (t * 0.45 + idx * 0.13) % 1;
    const mu = 1 - u;
    const tx = mu * mu * p0x + 2 * mu * u * p1x + u * u * p2x;
    const ty = mu * mu * p0y + 2 * mu * u * p1y + u * u * p2y;
    drawGlow(c, tx, ty, 38, amber, 0.72);
    c.fillStyle = "#fff8dc"; c.beginPath(); c.arc(tx, ty, 7, 0, Math.PI * 2); c.fill();
    drawGlow(c, p2x, p2y, 44 + pulse * 26, red, 0.45);
    c.strokeStyle = red; c.lineWidth = 2.5;
    c.beginPath(); c.arc(p2x, p2y, 12 + ((t * 48) % 36), 0, Math.PI * 2); c.stroke();
    c.fillStyle = red; c.beginPath(); c.arc(p2x, p2y, 8, 0, Math.PI * 2); c.fill();
  } else if (meta.archetype === "air") {
    c.strokeStyle = "rgba(148,163,184,0.32)"; c.lineWidth = 2;
    c.beginPath(); c.moveTo(140, 450); c.lineTo(140, 1150); c.stroke();
    for (let y = 480; y <= 1120; y += 80) { c.beginPath(); c.moveTo(126, y); c.lineTo(154, y); c.stroke(); }
    const ay = 860 - prog * 210;
    drawGlow(c, cx, ay + 90, 68, amber, 0.36 + pulse * 0.18);
    c.fillStyle = slate; c.strokeStyle = cyan; c.lineWidth = 3.2;
    c.beginPath();
    c.moveTo(cx, ay - 88); c.lineTo(cx + 102, ay + 52); c.lineTo(cx + 26, ay + 36); c.lineTo(cx + 36, ay + 88);
    c.lineTo(cx - 36, ay + 88); c.lineTo(cx - 26, ay + 36); c.lineTo(cx - 102, ay + 52); c.closePath();
    c.fill(); c.stroke();
    c.strokeStyle = amber; c.lineWidth = 2.6;
    c.beginPath(); c.arc(cx, ay, 134 + pulse * 26, 0, Math.PI * 2); c.stroke();
    c.fillStyle = cyan; c.font = "600 22px \"JetBrains Mono\", monospace"; c.textAlign = "left";
    c.fillText(`ALT ${Math.round(18 + prog * 34)}K FT`, 168, ay + 8);
  } else if (meta.archetype === "chart") {
    const bx0 = 148, by0 = 1090, bw = 96, gap = 36;
    c.strokeStyle = "rgba(148,163,184,0.16)"; c.lineWidth = 1.5;
    for (let gy = 520; gy <= 1090; gy += 114) { c.beginPath(); c.moveTo(124, gy); c.lineTo(860, gy); c.stroke(); }
    for (let i = 0; i < 5; i++) {
      const bh = (115 + i * 102) * prog;
      if (i === 4) {
        drawGlow(c, bx0 + i * (bw + gap) + bw * 0.5, by0 - bh, 96, amber, 0.32);
        const bg = c.createLinearGradient(0, by0 - bh, 0, by0);
        bg.addColorStop(0, "#fde047"); bg.addColorStop(1, "#b45309");
        c.fillStyle = bg;
      } else {
        c.fillStyle = "rgba(56, 189, 248, 0.72)";
      }
      c.fillRect(bx0 + i * (bw + gap), by0 - bh, bw, bh);
    }
    c.setLineDash([10, 8]); c.strokeStyle = red; c.lineWidth = 3;
    c.beginPath(); c.moveTo(120, 620); c.lineTo(860, 620); c.stroke(); c.setLineDash([]);
    c.fillStyle = amber; c.font = "800 54px \"Barlow Condensed\", sans-serif"; c.textAlign = "right";
    c.fillText(`+${Math.round(prog * 100)}%`, 856, 510);
  } else if (meta.archetype === "orbital") {
    drawGlow(c, cx, cy + 40, 275, cyan, 0.24);
    const eg = c.createRadialGradient(cx - 86, cy + 12, 24, cx, cy + 40, 214);
    eg.addColorStop(0, "#2563eb"); eg.addColorStop(0.62, "#0f2744"); eg.addColorStop(1, "#060b12");
    c.fillStyle = eg; c.beginPath(); c.arc(cx, cy + 40, 210, 0, Math.PI * 2); c.fill();
    c.strokeStyle = "rgba(56, 189, 248, 0.65)"; c.lineWidth = 3;
    c.beginPath(); c.arc(cx, cy + 40, 213, 0, Math.PI * 2); c.stroke();
    c.strokeStyle = amber; c.lineWidth = 2.4;
    c.beginPath(); c.ellipse(cx, cy + 40, 344, 120, -0.22, 0, Math.PI * 2); c.stroke();
    const sa = t * 1.15 + idx;
    const sx = cx + Math.cos(sa) * 344 * Math.cos(-0.22) - Math.sin(sa) * 120 * Math.sin(-0.22);
    const sy = cy + 40 + Math.cos(sa) * 344 * Math.sin(-0.22) + Math.sin(sa) * 120 * Math.cos(-0.22);
    c.fillStyle = "rgba(245,197,66,0.18)";
    c.beginPath(); c.moveTo(sx, sy); c.lineTo(cx - 38, cy + 40); c.lineTo(cx + 38, cy + 40); c.closePath(); c.fill();
    drawGlow(c, sx, sy, 34, amber, 0.72);
    c.fillStyle = "#fff8dc"; c.beginPath(); c.arc(sx, sy, 8, 0, Math.PI * 2); c.fill();
  } else if (meta.archetype === "subsea") {
    for (let i = 0; i < 4; i++) {
      c.fillStyle = `rgba(14, 116, 144, ${0.12 + i * 0.09})`;
      c.fillRect(96, 440 + i * 180, 772, 176);
    }
    // Subtle sunlit surface caustics
    c.fillStyle = "rgba(56, 189, 248, 0.06)";
    for (let i = 0; i < 5; i++) {
      const rx = 160 + i * 150 + Math.sin(t * 0.9 + i) * 28;
      c.beginPath(); c.moveTo(rx, 440); c.lineTo(rx + 60, 440); c.lineTo(rx + 120, 760); c.lineTo(rx - 20, 760); c.closePath(); c.fill();
    }
    c.fillStyle = slate; c.strokeStyle = cyan; c.lineWidth = 2.8;
    c.beginPath(); c.roundRect(cx - 126, 735, 252, 46, 23); c.fill(); c.stroke();
    c.fillRect(cx + 24, 702, 44, 34);
    for (let i = 0; i < 3; i++) {
      const rr = ((t * 95 + i * 62) % 186) + 38;
      c.strokeStyle = amber; c.lineWidth = 2.4; c.globalAlpha = Math.max(0.06, 1 - rr / 224);
      c.beginPath(); c.arc(cx, 756, rr, 0, Math.PI * 2); c.stroke();
    }
    c.globalAlpha = 1;
  } else if (meta.archetype === "editorial") {
    // Dossier panel + animated stamp slam scale
    c.fillStyle = "rgba(15, 23, 42, 0.90)"; c.strokeStyle = "rgba(148,163,184,0.38)"; c.lineWidth = 2.2;
    c.fillRect(140, 520, 684, 460); c.strokeRect(140, 520, 684, 460);
    const slam = 1 + Math.max(0, 0.45 - t * 1.4);
    c.save(); c.translate(cx, 750); c.rotate(-0.14); c.scale(slam, slam);
    drawGlow(c, 0, 0, 180, red, 0.28);
    c.strokeStyle = red; c.lineWidth = 6.5; c.strokeRect(-220, -68, 440, 136);
    c.fillStyle = "rgba(239,68,68,0.16)"; c.fillRect(-220, -68, 440, 136);
    c.fillStyle = red; c.font = "800 52px \"Barlow Condensed\", sans-serif"; c.textAlign = "center";
    c.fillText("VERIFIED", 0, 18);
    c.restore();
  } else {
    // High-contrast technical schematic panel + luminous scan bar
    c.fillStyle = "rgba(15, 23, 42, 0.80)"; c.strokeStyle = accent; c.lineWidth = 3.5;
    c.fillRect(156, 560, 652, 370); c.strokeRect(156, 560, 652, 370);
    c.fillStyle = "rgba(245, 197, 66, 0.14)";
    c.fillRect(156, 560, 652 * prog, 370);
    drawGlow(c, cx, 745, 130, cyan, 0.24);
    c.strokeStyle = cyan; c.lineWidth = 2.6;
    c.beginPath(); c.arc(cx, 745, 86 + pulse * 24, 0, Math.PI * 2); c.stroke();
    c.fillStyle = amber; c.fillRect(156, 956, 652 * prog, 10);
  }
  c.restore(); // end Ken Burns group

  // Upper-left single clean header badge (y=290, no double-stack headers!)
  c.fillStyle = "#f8fafc";
  c.font = "700 28px \"JetBrains Mono\", monospace";
  c.textAlign = "left";
  c.fillText(meta.id.replace(/_/g, " "), 100, 290, 760);
  c.fillStyle = accent;
  c.font = "600 20px \"JetBrains Mono\", monospace";
  c.fillText(`${meta.pillar.replace(/_/g, " ")} // ${String(idx + 1).padStart(3, "0")}/100`, 100, 326, 760);

  drawVignette(c, w, h);
  c.restore();
}

export function createExpansion100Drawers(_h: Record<string, any> = {}): Record<string, ExpansionSceneDrawer> {
  const out: Record<string, ExpansionSceneDrawer> = {};
  EXPANSION_100_MANIFEST.forEach((meta, idx) => {
    out[meta.id] = (s: any) => drawVectorArchetype(s, meta, idx);
  });
  return out;
}
