export const MAX_REPORT_BYTES = 8 * 1024 * 1024;
export const MAX_REPORT_MEMBERS = 10_000;
export interface ArchiveMember {
  name: string;
  size: number;
  type: 'file' | 'directory';
  mode: string;
}
export interface ArchiveReport {
  schema: 1;
  format: 'op1-container';
  sha256: string;
  size: number;
  valid: boolean;
  crc32_valid?: boolean;
  stored_crc32?: string;
  calculated_crc32?: string;
  tar_size: number | null;
  member_count: number | null;
  members: ArchiveMember[];
  errors: string[];
}
const isInt = (value: unknown, min: number, max: number): value is number =>
  typeof value === 'number' && Number.isSafeInteger(value) && value >= min && value <= max;
const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
const hex = (value: unknown, digits: number): value is string =>
  typeof value === 'string' && value.length === digits && /^[a-f0-9]+$/i.test(value);

export function parseArchiveReport(text: string): ArchiveReport {
  if (text.length > MAX_REPORT_BYTES) throw new Error('Rapport supérieur à 8 Mio');
  const data: unknown = JSON.parse(text);
  if (!isRecord(data) || data.schema !== 1 || data.format !== 'op1-container'
      || !hex(data.sha256, 64) || !isInt(data.size, 0, Number.MAX_SAFE_INTEGER)
      || typeof data.valid !== 'boolean'
      || !(data.tar_size === null || isInt(data.tar_size, 0, 128 * 1024 * 1024))
      || !(data.member_count === null || isInt(data.member_count, 0, MAX_REPORT_MEMBERS))
      || !Array.isArray(data.members) || data.members.length > MAX_REPORT_MEMBERS
      || !Array.isArray(data.errors) || data.errors.length > 100
      || data.errors.some(x => typeof x !== 'string' || x.length > 4096)) {
    throw new Error('Rapport inspect OP-1 v1 invalide');
  }
  const members: ArchiveMember[] = data.members.map(item => {
    if (!isRecord(item) || typeof item.name !== 'string' || item.name.length < 1 || item.name.length > 1024
        || !isInt(item.size, 0, 128 * 1024 * 1024)
        || (item.type !== 'file' && item.type !== 'directory')
        || typeof item.mode !== 'string' || !/^0o[0-7]{1,6}$/.test(item.mode)) {
      throw new Error('Membre du rapport invalide');
    }
    return { name: item.name, size: item.size, type: item.type, mode: item.mode };
  });
  const crc32_valid = typeof data.crc32_valid === 'boolean' ? data.crc32_valid : undefined;
  const stored_crc32 = hex(data.stored_crc32, 8) ? data.stored_crc32 : undefined;
  const calculated_crc32 = hex(data.calculated_crc32, 8) ? data.calculated_crc32 : undefined;
  if (data.valid && (crc32_valid !== true || stored_crc32 === undefined
      || calculated_crc32 === undefined || stored_crc32.toUpperCase() !== calculated_crc32.toUpperCase()
      || data.member_count !== members.length || data.tar_size === null || data.errors.length !== 0)) {
    throw new Error('Contradiction dans le rapport déclaré valide');
  }
  return { schema: 1, format: 'op1-container', sha256: data.sha256, size: data.size,
    valid: data.valid, crc32_valid, stored_crc32, calculated_crc32,
    tar_size: data.tar_size, member_count: data.member_count, members, errors: data.errors as string[] };
}
