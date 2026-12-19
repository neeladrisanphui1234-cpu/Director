import type { SoundEngine } from '../audio/SoundEngine';
import {
  KARGIL_BEATS,
  KARGIL_DURATION_SEC,
  KARGIL_LGB_IMPACT_T,
  KARGIL_LGB_RELEASE_T,
  KARGIL_SLOWMO_SCALE,
  scheduleKargilAudioTrack,
  type ContinuousCampaignId,
  type KargilBeatMeta,
} from './KargilLevel';
import {
  LONGEWALA_BEATS,
  LONGEWALA_DURATION_SEC,
  LONGEWALA_ORDNANCE_IMPACT_T,
  LONGEWALA_ORDNANCE_RELEASE_T,
  LONGEWALA_SLOWMO_SCALE,
  scheduleLongewalaAudioTrack,
} from './LongewalaLevel';

export interface ContinuousCampaignSpec {
  id: ContinuousCampaignId;
  title: string;
  shortTitle: string;
  subtitle: string;
  durationSec: number;
  slowMoStartSec: number;
  slowMoEndSec: number;
  slowMoScale: number;
  ordnanceReleaseSec: number;
  ordnanceImpactSec: number;
  ordnanceName: string;
  targetLabel: string;
  victoryLabel: string;
  beats: KargilBeatMeta[];
  defaultBlueIso: string;
  defaultRedIso: string;
}

export const CONTINUOUS_CAMPAIGNS: Record<ContinuousCampaignId, ContinuousCampaignSpec> = {
  SIM_KARGIL_1999: {
    id: 'SIM_KARGIL_1999',
    title: 'Kargil 1999',
    shortTitle: 'Kargil 1999',
    subtitle: '9200px alpine corridor · NH-1A ambush -> Gwalior Mirage scramble -> Pt 5060 LGB strike',
    durationSec: KARGIL_DURATION_SEC,
    slowMoStartSec: 34.0,
    slowMoEndSec: 38.8,
    slowMoScale: KARGIL_SLOWMO_SCALE,
    ordnanceReleaseSec: KARGIL_LGB_RELEASE_T,
    ordnanceImpactSec: KARGIL_LGB_IMPACT_T,
    ordnanceName: 'Paveway',
    targetLabel: 'Pt 5060 Bunker direct impact & hit-stop',
    victoryLabel: 'Indian Tricolor raised on Tololing Ridge',
    beats: KARGIL_BEATS,
    defaultBlueIso: 'INDIA',
    defaultRedIso: 'PAKISTAN',
  },
  SIM_LONGEWALA_1971: {
    id: 'SIM_LONGEWALA_1971',
    title: 'Longewala 1971',
    shortTitle: 'Longewala 1971',
    subtitle: '8800px Thar desert night hold -> Jalipa Hunter scramble -> dawn depot strike',
    durationSec: LONGEWALA_DURATION_SEC,
    slowMoStartSec: 31.2,
    slowMoEndSec: 35.8,
    slowMoScale: LONGEWALA_SLOWMO_SCALE,
    ordnanceReleaseSec: LONGEWALA_ORDNANCE_RELEASE_T,
    ordnanceImpactSec: LONGEWALA_ORDNANCE_IMPACT_T,
    ordnanceName: 'Ordnance',
    targetLabel: 'Longewala armor depot direct impact & hit-stop',
    victoryLabel: 'Indian Tricolor hoisted across Thar dunes',
    beats: LONGEWALA_BEATS,
    defaultBlueIso: 'INDIA',
    defaultRedIso: 'PAKISTAN',
  },
};

export function isContinuousCampaignSceneId(sceneId: string): sceneId is ContinuousCampaignId {
  return sceneId === 'SIM_KARGIL_1999' || sceneId === 'SIM_LONGEWALA_1971';
}

export function getContinuousCampaignSpec(id: string): ContinuousCampaignSpec | null {
  if (!isContinuousCampaignSceneId(id)) return null;
  return CONTINUOUS_CAMPAIGNS[id];
}

export function scheduleContinuousCampaignAudio(
  campaignId: ContinuousCampaignId,
  sound: SoundEngine,
  startTimeSec: number,
  durationSec?: number,
  offsetSec = 0,
  playbackRate = 1,
): void {
  if (campaignId === 'SIM_LONGEWALA_1971') {
    scheduleLongewalaAudioTrack(
      sound,
      startTimeSec,
      durationSec ?? LONGEWALA_DURATION_SEC,
      offsetSec,
      playbackRate,
    );
    return;
  }
  scheduleKargilAudioTrack(
    sound,
    startTimeSec,
    durationSec ?? KARGIL_DURATION_SEC,
    offsetSec,
    playbackRate,
  );
}

export interface StudioSequenceTemplate {
  id: string;
  title: string;
  tag: string;
  summary: string;
  manifestJson: string;
}

export const STUDIO_SEQUENCE_TEMPLATES: StudioSequenceTemplate[] = [
  {
    id: 'galwan_2020',
    title: 'Galwan 2020 · LAC Ridge Clash',
    tag: '4 Beats · 12s',
    summary: 'High-altitude Ladakh mountain patrol standoff, ridge ambush & dusk outpost hold',
    manifestJson: JSON.stringify(
      {
        title: 'GALWAN 2020 // LAC HIGH-ALTITUDE CLASH',
        theaterLabel: 'INDIA vs CHINA // GALWAN VALLEY LAC',
        flags: ['INDIA', 'CHINA'],
        theater: 'ladakh',
        stylePreset: 'BORDERLANDS_INK',
        silent: false,
        beats: [
          {
            sceneId: 'MOUNTAIN_TROOP_COLUMN',
            voText: 'High-altitude infantry patrol climbs the freezing ridge above 14,000 feet.',
            durationSec: 3.0,
            captionPos: 'top',
            sfx: 'footstep',
          },
          {
            sceneId: 'BORDER_PATROL_CLASH',
            voText: 'Forward detachments collide in close-quarters ridge skirmish at dusk.',
            durationSec: 3.0,
            captionPos: 'top',
            sfx: 'rifle_burst',
          },
          {
            sceneId: 'HOWITZER_FIRING_BATTERY',
            voText: 'Heavy artillery batteries lock onto mountain supply passes below.',
            durationSec: 3.0,
            captionPos: 'top',
            sfx: 'cannon_fire',
          },
          {
            sceneId: 'FLAG_RAISE_OUTPOST',
            voText: 'Reinforced frontier post holds the frozen ridgeline through first light.',
            durationSec: 3.0,
            captionPos: 'top',
            sfx: 'wind',
          },
        ],
      },
      null,
      2,
    ),
  },
  {
    id: 'op_sindoor',
    title: 'Operation Sindoor · Deep Strike',
    tag: '4 Beats · 12s',
    summary: 'AWACS air picture, standoff cruise missile run, SAM suppression & precision strike',
    manifestJson: JSON.stringify(
      {
        title: 'OPERATION SINDOOR // STANDOFF PRECISION STRIKE',
        theaterLabel: 'INDIA vs PAKISTAN // WESTERN SECTOR',
        flags: ['INDIA', 'PAKISTAN'],
        theater: 'city_skyline',
        stylePreset: 'BORDERLANDS_INK',
        silent: false,
        beats: [
          {
            sceneId: 'AWACS_SWEEP',
            voText: 'Airborne early warning radar sweeps across the western sector before midnight.',
            durationSec: 2.8,
            captionPos: 'top',
            sfx: 'radar_ping',
          },
          {
            sceneId: 'CRUISE_MISSILE_LOW_ALT',
            voText: 'Low-altitude standoff missiles hug terrain to slip beneath hostile radar.',
            durationSec: 3.0,
            captionPos: 'top',
            sfx: 'missile_launch',
          },
          {
            sceneId: 'SEAD_RADAR_LOCK',
            voText: 'Anti-radiation strike aircraft lock onto opposing air-defense emitters.',
            durationSec: 3.0,
            captionPos: 'top',
            sfx: 'jet_flyby',
          },
          {
            sceneId: 'BUNKER_BUSTER_DROP',
            voText: 'Deep penetrator strikes harden command bunkers with surgical precision.',
            durationSec: 3.2,
            captionPos: 'top',
            sfx: 'explosion',
          },
        ],
      },
      null,
      2,
    ),
  },
  {
    id: 'op_trident_1971',
    title: 'Operation Trident 1971 · Karachi Raid',
    tag: '4 Beats · 12s',
    summary: 'Night missile boat sortie, Styx anti-ship salvo & Karachi oil tank inferno',
    manifestJson: JSON.stringify(
      {
        title: 'OPERATION TRIDENT 1971 // KARACHI HARBOR RAID',
        theaterLabel: 'INDIA vs PAKISTAN // ARABIAN SEA',
        flags: ['INDIA', 'PAKISTAN'],
        theater: 'hormuz',
        stylePreset: 'WAR_DOC_MUTED',
        silent: false,
        beats: [
          {
            sceneId: 'FLEET_SORTIE_LINE',
            voText: 'Osa-class missile boats steam silently toward Karachi under radar blackout.',
            durationSec: 3.0,
            captionPos: 'top',
            sfx: 'naval_horn',
          },
          {
            sceneId: 'MISSILE_PARADE_ERECT',
            voText: 'Surface-to-surface missile tubes lock target bearings 40 miles off the coast.',
            durationSec: 2.8,
            captionPos: 'top',
            sfx: 'missile_launch',
          },
          {
            sceneId: 'DESTROYER_CIWS_INTERCEPT',
            voText: 'Skimming anti-ship missiles pierce coastal picket defenses in midnight darkness.',
            durationSec: 3.0,
            captionPos: 'top',
            sfx: 'missile_launch',
          },
          {
            sceneId: 'OIL_REFINERY_INFERNO',
            voText: 'Kemari oil storage tanks erupt into a harbor-wide inferno visible 60 miles away.',
            durationSec: 3.2,
            captionPos: 'top',
            ambientTail: 'fire_burn',
            sfx: 'explosion',
          },
        ],
      },
      null,
      2,
    ),
  },
  {
    id: 'hormuz_chokepoint',
    title: 'Strait of Hormuz · Carrier Blockade',
    tag: '4 Beats · 12s',
    summary: 'Tanker interdiction, sub-surface torpedo threat, CIWS intercept & market shock',
    manifestJson: JSON.stringify(
      {
        title: 'STRAIT OF HORMUZ // CHOKEPOINT ESCALATION',
        theaterLabel: 'USA vs IRAN // STRAIT OF HORMUZ',
        flags: ['USA', 'IRAN'],
        theater: 'hormuz',
        stylePreset: 'BORDERLANDS_INK',
        silent: false,
        beats: [
          {
            sceneId: 'TANKER_BLOCKADE_HALT',
            voText: 'Fast attack craft and naval escorts lock down commercial tanker lanes.',
            durationSec: 3.0,
            captionPos: 'top',
            sfx: 'naval_horn',
          },
          {
            sceneId: 'SUBMARINE_TORPEDO_AMBUSH',
            voText: 'Sub-surface contacts track the surface task force through sonar blackouts.',
            durationSec: 3.0,
            captionPos: 'top',
            sfx: 'sonar',
          },
          {
            sceneId: 'DESTROYER_CIWS_INTERCEPT',
            voText: 'Aegis destroyers spin up rotary defense against incoming coastal salvos.',
            durationSec: 3.0,
            captionPos: 'top',
            sfx: 'missile_launch',
          },
          {
            sceneId: 'TICKER_FLASH_CRASH',
            voText: 'Global crude futures spike as chokepoint shipping stalls overnight.',
            durationSec: 3.0,
            captionPos: 'top',
            sfx: 'breaking_news',
          },
        ],
      },
      null,
      2,
    ),
  },
];
