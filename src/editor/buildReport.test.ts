import {describe,it,expect} from 'vitest';
import {parseBuildReport} from './buildReport';
const base={schema:1,kind:'az-plugin-build-report',plugin:'az_drive',mode:'host',status:'pass',qualification:'local-build-only',sdk_sha256_expected:'325cf5e1e14277d631a9280667f8952a9ac50f229cab70e3780f6f27e4d84725',sdk_ref:'72cbf4b81df0bc92f7226392599f63ab73b6691f',sdk_verified:false,host_tests:'pass',sdk_syntax:'not-run',cross_build:'not-run',artifact:null,errors:[]};
describe('build report validation',()=>{
 it('accepts host report, no artifact',()=>expect(parseBuildReport(JSON.stringify(base)).cross_build).toBe('not-run'));
 it('refuses fictitious artifact / cross success',()=>{for(const r of [{...base,artifact:{name:'fake.knl'}},{...base,mode:'cross'},{...base,sdk_syntax:'pass'},{...base,cross_build:'pass'}])expect(()=>parseBuildReport(JSON.stringify(r))).toThrow();});
 it('accepts explicit failed report without artifact',()=>expect(parseBuildReport(JSON.stringify({...base,status:'failed',mode:'cross',host_tests:'not-run',errors:['missing compiler']})).status).toBe('failed'));
});
