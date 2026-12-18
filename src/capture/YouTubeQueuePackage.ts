import type { ShotCue } from './ProductionRenderer';

export interface YouTubeQueuePackage {
  title: string;
  description: string;
  tags: string[];
  categoryId: '28';
  privacy: 'private';
}

export interface BuildYouTubeQueueInput {
  topic?: string;
  pastedScript?: string;
  theaterLabel?: string;
  blueName?: string;
  redName?: string;
  era?: string;
  shots?: ShotCue[];
}

export function ensureShortsSuffix(rawDescription: string): string {
  const trimmed = rawDescription.trim();
  if (!trimmed) return '#Shorts';
  if (/#shorts\s*$/i.test(trimmed)) {
    return trimmed.replace(/#shorts\s*$/i, '#Shorts');
  }
  return `${trimmed}\n\n#Shorts`;
}

export function slugifyQueueFilename(title: string): string {
  const slug = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);
  return `${slug || 'director-short'}.json`;
}

function cleanLine(text?: string): string {
  return (text ?? '').replace(/\s+/g, ' ').trim();
}

export function buildDefaultYouTubeQueuePackage(
  input: BuildYouTubeQueueInput,
): YouTubeQueuePackage {
  const blue = cleanLine(input.blueName) || 'Blue Force';
  const red = cleanLine(input.redName) || 'Red Force';
  const theater = cleanLine(input.theaterLabel) || 'Tactical Flashpoint';
  const era = cleanLine(input.era);
  const topicClean = cleanLine(input.topic);
  const scriptClean = cleanLine(input.pastedScript);

  const firstBeatVo = cleanLine(input.shots?.find((s) => cleanLine(s.voText))?.voText);
  const rawTitle = topicClean || `${blue} vs ${red}: ${theater}`;
  const title = rawTitle.length > 96 ? `${rawTitle.slice(0, 93).trim()}...` : rawTitle;

  const beatLines = (input.shots ?? [])
    .map((s) => cleanLine(s.voText))
    .filter((v) => v.length > 0)
    .slice(0, 6);

  const bodyParts: string[] = [];
  if (topicClean) {
    bodyParts.push(topicClean);
  } else {
    bodyParts.push(`${blue} vs ${red} tactical simulation — ${theater}.`);
  }
  if (beatLines.length > 0) {
    bodyParts.push(beatLines.join(' '));
  } else if (scriptClean) {
    bodyParts.push(scriptClean.slice(0, 320));
  } else if (firstBeatVo) {
    bodyParts.push(firstBeatVo);
  }

  const rawTags = [
    blue,
    red,
    theater,
    era && era !== 'MODERN' ? `${era} warfare` : 'modern warfare',
    'military analysis',
    'geopolitics',
    'defense',
    'tactical simulation',
    'wargame',
    'shorts',
  ]
    .map((t) => cleanLine(t))
    .filter((t) => t.length > 1);

  const tags = Array.from(new Set(rawTags)).slice(0, 15);

  return {
    title,
    description: ensureShortsSuffix(bodyParts.join('\n\n')),
    tags,
    categoryId: '28',
    privacy: 'private',
  };
}

export function serializeYouTubeQueuePackage(pkg: YouTubeQueuePackage): YouTubeQueuePackage {
  return {
    title: cleanLine(pkg.title) || 'Tactical Simulation Briefing',
    description: ensureShortsSuffix(pkg.description),
    tags: pkg.tags.map((t) => cleanLine(t)).filter((t) => t.length > 0),
    categoryId: '28',
    privacy: 'private',
  };
}

export function downloadYouTubeQueuePackage(
  pkg: YouTubeQueuePackage,
  filenameOrSlug?: string,
): string {
  const payload = serializeYouTubeQueuePackage(pkg);
  const rawName = cleanLine(filenameOrSlug);
  const filename = rawName
    ? `${rawName.replace(/\.json$/i, '').replace(/[^a-z0-9-_]+/gi, '-').replace(/^-+|-+$/g, '') || 'director-short'}.json`
    : slugifyQueueFilename(payload.title);

  const blob = new Blob([`${JSON.stringify(payload, null, 2)}\n`], {
    type: 'application/json',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
  return filename;
}

export async function copyYouTubeQueuePackage(pkg: YouTubeQueuePackage): Promise<boolean> {
  if (typeof navigator === 'undefined' || !navigator.clipboard?.writeText) {
    return false;
  }
  const payload = serializeYouTubeQueuePackage(pkg);
  await navigator.clipboard.writeText(`${JSON.stringify(payload, null, 2)}\n`);
  return true;
}
