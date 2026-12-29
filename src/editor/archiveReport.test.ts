import { describe, expect, it } from 'vitest';
import { parseArchiveReport, MAX_REPORT_BYTES } from './archiveReport';
const base = { schema: 1, format: 'op1-container', sha256: 'a'.repeat(64), size: 12, valid: true,
  crc32_valid: true, stored_crc32: 'ABCD1234', calculated_crc32: 'abcd1234', tar_size: 10240, member_count: 1,
  members: [{ name: 'file.txt', size: 1, type: 'file', mode: '0o600' }], errors: [] };
describe('local report import', () => {
  it('accepts CLI report v1 with explicit inventory', () => expect(parseArchiveReport(JSON.stringify(base)).members[0].name).toBe('file.txt'));
  it('refuses wrong schema, format and absurd size', () => {
    for (const change of [{ schema: 2 }, { format: 'ldr-bf52x' }, { size: -1 }, { tar_size: 1e20 }])
      expect(() => parseArchiveReport(JSON.stringify({ ...base, ...change }))).toThrow();
  });
  it('refuses inconsistent valid and invalid member types', () => {
    for (const change of [{ crc32_valid: false }, { member_count: 2 }, { errors: ['bad'] }, { members: [{ ...base.members[0], type: 'symlink' }] }])
      expect(() => parseArchiveReport(JSON.stringify({ ...base, ...change }))).toThrow();
  });
  it('accepts explicitly invalid report without inventing fields', () => {
    const report = parseArchiveReport(JSON.stringify({ ...base, valid: false, crc32_valid: false, members: [], tar_size: null, member_count: null, errors: ['CRC invalid'] }));
    expect(report.valid).toBe(false); expect(report.errors).toEqual(['CRC invalid']);
  });
  it('bounds text before JSON parsing', () => expect(() => parseArchiveReport(' '.repeat(MAX_REPORT_BYTES + 1))).toThrow('8 Mio'));
});
