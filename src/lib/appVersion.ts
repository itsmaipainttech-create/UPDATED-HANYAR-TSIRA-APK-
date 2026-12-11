export const CURRENT_APP_VERSION =
  (import.meta.env.VITE_APP_VERSION as string | undefined)?.trim() || '2.1.0';

function parseVersionParts(version: string): number[] | null {
  const cleaned = version.trim().replace(/^v/i, '');
  if (!cleaned) return null;
  const segments = cleaned.split(/[.-]/).filter(Boolean);
  if (segments.length === 0) return null;
  const nums: number[] = [];
  for (const seg of segments) {
    if (!/^\d+$/.test(seg)) return null;
    nums.push(Number.parseInt(seg, 10));
  }
  return nums;
}

export function compareAppVersions(a: string, b: string): number {
  const pa = parseVersionParts(a);
  const pb = parseVersionParts(b);
  if (!pa || !pb) return 0;
  const len = Math.max(pa.length, pb.length);
  for (let i = 0; i < len; i++) {
    const va = pa[i] ?? 0;
    const vb = pb[i] ?? 0;
    if (va < vb) return -1;
    if (va > vb) return 1;
  }
  return 0;
}

export function hasNewerAppVersion(
  latestVersion?: string | null,
  currentVersion: string = CURRENT_APP_VERSION
): boolean {
  if (!latestVersion || typeof latestVersion !== 'string') return false;
  return compareAppVersions(currentVersion, latestVersion) < 0;
}
