import { describe, it, expect } from 'vitest';
import { catalogueRows } from './communityCatalogue';
import { analyzePluginPlan, eligibleRows, arenaLimit } from './pluginPlan';
const key = (id: string, channel: string = 'beta') => catalogueRows.find(r => r.source === 'Hundekraft' && r.channel === channel && r.id === id)!.key;
describe('offline plugin preparation', () => {
  it('limits selection by channel and explicit beta Oplug inclusion', () => {
    expect(eligibleRows('stable', true)).toHaveLength(95);
    expect(eligibleRows('beta', false)).toHaveLength(121);
    expect(eligibleRows('beta', true)).toHaveLength(159);
    expect(analyzePluginPlan('stable', false, [key('flux')]).rejectedKeys).toEqual([key('flux')]);
  });
  it('finds actual declared claim overlap and sums without verdict', () => {
    const p = analyzePluginPlan('beta', false, [key('perform'), key('chopunch'), key('perform')]);
    expect(p.modules).toHaveLength(2);
    expect(p.sums.knownArenaBytes).toBe(14214 + 143614);
    expect(p.sums.knownPackageBytes).toBe(9516 + 48965);
    expect(p.exactClaimOverlaps.map(x => x.value)).toEqual(['key:tape:s6','key:mixer:s6']);
    expect(p.channel.arenaLimit).toBe(arenaLimit);
    expect(p.qualification).toBe('documentary-analysis-only');
  });
  it('detects actual dependency FLUX → HITS and clears it only when chosen', () => {
    expect(analyzePluginPlan('beta', false, [key('flux')]).missingDependencies).toEqual([{module:'flux',requires:'hits'}]);
    expect(analyzePluginPlan('beta', false, [key('flux'),key('hits')]).missingDependencies).toEqual([]);
  });
  it('keeps unknown fields unknown, detects package aliases case-insensitively', () => {
    const original = catalogueRows.find(r => r.key === key('perform'))!;
    const duplicate = {...original, key:'second', id:'second', packageName: 'PERFORM.KNL', memoryBytes:null, packageBytes:null, requires:null, conflicts:null, claims:null};
    const p = analyzePluginPlan('beta', false, [original.key,duplicate.key], [original,duplicate]);
    expect(p.duplicatePackages[0].value).toBe('perform.knl');
    expect(p.sums.missingArena).toEqual(['second']);
    expect(p.sums.missingPackage).toEqual(['second']);
    expect(p.unknownClaims).toEqual(['second']); expect(p.unknownRequires).toEqual(['second']);
  });
});
