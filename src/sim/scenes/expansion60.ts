// Compute & Iron — 60 Reusable Non-Rail Vector/Diagram Scenes (Banked for Future Reels & AI Studio Polish)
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

export const EXPANSION_60_SCENE_IDS: readonly string[] = [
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
] as const;

export const EXPANSION_60_MANIFEST: readonly ExpansionSceneMeta[] = [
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
  }
];

function drawVectorBase(c: CanvasRenderingContext2D, w: number, h: number, t: number, seed: number, accent: string) {
  // Dark slate atmospheric base (no muddy pure black)
  const grad = c.createRadialGradient(w * 0.5, h * 0.42, w * 0.06, w * 0.5, h * 0.48, h * 0.62);
  grad.addColorStop(0, "#152338");
  grad.addColorStop(0.55, "#0d1626");
  grad.addColorStop(1, "#080d17");
  c.fillStyle = grad;
  c.fillRect(0, 0, w, h);
  // Subtle tactical coordinate grid
  c.strokeStyle = "rgba(148, 163, 184, 0.09)";
  c.lineWidth = 1.2;
  const step = 90;
  for (let x = (seed * 17) % step; x < w; x += step) {
    c.beginPath(); c.moveTo(x, 0); c.lineTo(x, h); c.stroke();
  }
  for (let y = (seed * 23) % step; y < h; y += step) {
    c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke();
  }
  // Slow corner reticle brackets inside Shorts safe zone (x<=904, y 192..1360)
  c.strokeStyle = accent;
  c.globalAlpha = 0.35 + 0.1 * Math.sin(t * 2.2 + seed);
  c.lineWidth = 2.5;
  const x0 = 72, y0 = 240, x1 = 892, y1 = 1320, b = 36;
  c.beginPath();
  c.moveTo(x0, y0 + b); c.lineTo(x0, y0); c.lineTo(x0 + b, y0);
  c.moveTo(x1 - b, y0); c.lineTo(x1, y0); c.lineTo(x1, y0 + b);
  c.moveTo(x0, y1 - b); c.lineTo(x0, y1); c.lineTo(x0 + b, y1);
  c.moveTo(x1 - b, y1); c.lineTo(x1, y1); c.lineTo(x1, y1 - b);
  c.stroke();
  c.globalAlpha = 1;
}

function drawVectorArchetype(s: any, meta: ExpansionSceneMeta, idx: number) {
  const c: CanvasRenderingContext2D = s.c;
  const w: number = s.SCENE_W ?? 1080;
  const h: number = s.SCENE_H ?? 1920;
  const t: number = Number(s.t ?? 0);
  const cx = w * 0.48;
  const cy = h * 0.44;
  const amber = "#f5c542";
  const cyan = "#38bdf8";
  const red = "#ef4444";
  const accent = meta.archetype === "chart" ? amber : meta.archetype === "orbital" ? cyan : meta.archetype === "editorial" ? red : amber;
  c.save();
  drawVectorBase(c, w, h, t, idx + 1, accent);
  const pulse = 0.5 + 0.5 * Math.sin(t * 2.8 + idx);
  if (meta.archetype === "map" || meta.archetype === "naval") {
    // Clean radar sweep & dashed strike/route arc
    c.strokeStyle = "rgba(56, 189, 248, 0.28)";
    c.lineWidth = 2;
    for (let r = 110; r <= 330; r += 110) {
      c.beginPath(); c.arc(cx, cy, r, 0, Math.PI * 2); c.stroke();
    }
    const ang = t * 1.4 + idx * 0.7;
    c.strokeStyle = cyan;
    c.lineWidth = 3;
    c.beginPath(); c.moveTo(cx, cy); c.lineTo(cx + Math.cos(ang) * 330, cy + Math.sin(ang) * 330); c.stroke();
    c.setLineDash([14, 10]);
    c.strokeStyle = amber;
    c.lineWidth = 4;
    c.beginPath();
    c.moveTo(cx - 260, cy + 160);
    c.quadraticCurveTo(cx - 40, cy - 220, cx + 240, cy - 40);
    c.stroke();
    c.setLineDash([]);
    c.fillStyle = red;
    c.beginPath(); c.arc(cx + 240, cy - 40, 10 + pulse * 8, 0, Math.PI * 2); c.fill();
  } else if (meta.archetype === "chart") {
    // Animated escalation bars with crisp threshold line
    const bx0 = 150, by0 = 1040, bw = 96, gap = 36;
    const prog = Math.min(1, 0.25 + (t % 4) * 0.22);
    for (let i = 0; i < 5; i++) {
      const bh = (120 + i * 95) * prog;
      c.fillStyle = i === 4 ? amber : "rgba(56, 189, 248, 0.72)";
      c.fillRect(bx0 + i * (bw + gap), by0 - bh, bw, bh);
    }
    c.setLineDash([10, 8]); c.strokeStyle = red; c.lineWidth = 3;
    c.beginPath(); c.moveTo(120, 620); c.lineTo(860, 620); c.stroke(); c.setLineDash([]);
  } else if (meta.archetype === "orbital") {
    // Tilted LEO shell rings + moving satellite node
    c.strokeStyle = "rgba(56, 189, 248, 0.45)"; c.lineWidth = 2.5;
    c.beginPath(); c.arc(cx, cy + 40, 210, 0, Math.PI * 2); c.stroke();
    c.strokeStyle = amber; c.lineWidth = 2;
    c.beginPath(); c.ellipse(cx, cy + 40, 340, 115, -0.22, 0, Math.PI * 2); c.stroke();
    const sa = t * 1.1 + idx;
    const sx = cx + Math.cos(sa) * 340 * Math.cos(-0.22) - Math.sin(sa) * 115 * Math.sin(-0.22);
    const sy = cy + 40 + Math.cos(sa) * 340 * Math.sin(-0.22) + Math.sin(sa) * 115 * Math.cos(-0.22);
    c.fillStyle = amber; c.beginPath(); c.arc(sx, sy, 10, 0, Math.PI * 2); c.fill();
  } else if (meta.archetype === "subsea") {
    // Ocean depth strata + acoustic thermocline wave
    for (let i = 0; i < 4; i++) {
      c.fillStyle = `rgba(14, 116, 144, ${0.14 + i * 0.08})`;
      c.fillRect(72, 420 + i * 190, 820, 186);
    }
    c.strokeStyle = cyan; c.lineWidth = 3.5; c.beginPath();
    for (let x = 90; x <= 870; x += 20) {
      const y = 700 + Math.sin(x * 0.015 + t * 2.4) * 34;
      if (x === 90) c.moveTo(x, y); else c.lineTo(x, y);
    }
    c.stroke();
  } else {
    // Clean technical diagram / editorial stamp frame
    c.strokeStyle = accent; c.lineWidth = 4;
    c.strokeRect(180, 560, 640, 360);
    c.fillStyle = "rgba(245, 197, 66, 0.10)";
    c.fillRect(180, 560, 640 * (0.3 + 0.7 * pulse), 360);
    c.strokeStyle = cyan; c.lineWidth = 2.5;
    c.beginPath(); c.arc(cx, 740, 90 + pulse * 26, 0, Math.PI * 2); c.stroke();
  }
  // Crisp minimal ID tag in upper safe zone (y=280, avoids bottom captions)
  c.fillStyle = "#e2e8f0";
  c.font = "700 28px \"JetBrains Mono\", monospace";
  c.textAlign = "left";
  c.fillText(meta.id.replace(/_/g, " "), 100, 290, 760);
  c.fillStyle = accent;
  c.font = "600 20px \"JetBrains Mono\", monospace";
  c.fillText(meta.pillar.replace(/_/g, " "), 100, 324, 760);
  c.restore();
}

export function createExpansion60Drawers(_h: Record<string, any> = {}): Record<string, ExpansionSceneDrawer> {
  const out: Record<string, ExpansionSceneDrawer> = {};
  EXPANSION_60_MANIFEST.forEach((meta, idx) => {
    out[meta.id] = (s: any) => drawVectorArchetype(s, meta, idx);
  });
  return out;
}
