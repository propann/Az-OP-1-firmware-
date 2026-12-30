import React, { useCallback, useEffect, useState } from 'react';
import { HardDrive, Sliders, ShieldCheck, Wrench } from 'lucide-react';
import type { FirmwareModState, SynthEngineType, SynthParams, EnvelopeParams, FxParams, LfoParams, TapeState } from '../types';
import { FirmwareCockpitPanel, type CockpitTool } from './FirmwareCockpitPanel';
import { FirmwareManagerPanel } from './FirmwareManagerPanel';
import { ModificationWorkshopPanel } from './ModificationWorkshopPanel';
import { CreationStudioPanel } from './CreationStudioPanel';
import { ProductionPipelinePanel } from './ProductionPipelinePanel';
import { PluginStudioPanel, type StudioTab } from './PluginStudioPanel';
import { DesktopPanel } from './DesktopPanel';
import { desktopApi } from '../desktop/api';
import { DEFAULT_FLOW, FIRMWARE_PROFILES, desktopSectionForFlow, flowForHash, type DesktopSection, type FirmwareProfile, type FirmwareSource, type FlowLocation } from '../editor/workspaceFlow';

interface ModularDashboardProps {
  active: boolean;
  modState: FirmwareModState;
  setModState: React.Dispatch<React.SetStateAction<FirmwareModState>>;
  currentEngine: SynthEngineType;
  setCurrentEngine: (engine: SynthEngineType) => void;
  synthParams: SynthParams;
  setSynthParams: React.Dispatch<React.SetStateAction<SynthParams>>;
  envelope: EnvelopeParams;
  setEnvelope: React.Dispatch<React.SetStateAction<EnvelopeParams>>;
  fx: FxParams;
  setFx: React.Dispatch<React.SetStateAction<FxParams>>;
  lfo: LfoParams;
  setLfo: React.Dispatch<React.SetStateAction<LfoParams>>;
  tapeState: TapeState;
  onSwitchToHardwareView: () => void;
}

export const ModularDashboard: React.FC<ModularDashboardProps> = ({
  active,
  modState,
  setModState,
  currentEngine,
  setCurrentEngine,
  synthParams,
  setSynthParams,
  envelope,
  setEnvelope,
  fx,
  setFx,
  lfo,
  setLfo,
  tapeState,
  onSwitchToHardwareView
}) => {
  const isDesktop = desktopApi() !== null;
  const [flow, setFlow] = useState<FlowLocation>(() => typeof window === 'undefined' ? DEFAULT_FLOW : flowForHash(window.location.hash) ?? DEFAULT_FLOW);
  const [profile, setProfile] = useState<FirmwareProfile>('unknown');
  const [source, setSource] = useState<FirmwareSource | null>(null);
  useEffect(() => {
    const onHash = () => { const next = flowForHash(window.location.hash); if (next) setFlow(next); };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange',onHash);
  }, []);

  const onDesktopNavigate = useCallback((section: Exclude<DesktopSection,'idle'>) => {
    if (section === 'source') setFlow(DEFAULT_FLOW);
    else if (section === 'study') setFlow({phase:'modifications',view:'resources'});
    else if (section === 'control') setFlow({phase:'control',view:'archive'});
    else setFlow({phase:'advanced',view:section});
  }, []);
  const desktopSection = active ? desktopSectionForFlow(flow) : 'idle';
  const cockpitTool: CockpitTool = flow.phase === 'source' ? (isDesktop?'idle':'source')
    : flow.phase === 'modifications' && flow.view === 'resources' ? 'resource'
    : flow.phase === 'control' && flow.view === 'archive' ? 'report'
    : flow.phase === 'control' && flow.view === 'build' ? 'build'
    : flow.phase === 'advanced' && ['hex','catalogue','plan'].includes(flow.view) ? flow.view as CockpitTool : 'idle';
  const pluginTab: StudioTab|null = flow.phase === 'modifications' && flow.view !== 'resources' ? flow.view
    : flow.phase === 'control' && (flow.view === 'verify' || flow.view === 'prepare') ? flow.view : null;
  const legacyView = active && flow.phase === 'advanced' ? flow.view : '';
  const secondary = (view: string, label: string, next: FlowLocation) => <button key={view} type="button" aria-pressed={'view' in flow && flow.view===view}
    className={`rounded-lg border px-3 py-2 text-sm transition ${'view' in flow && flow.view===view ? 'bg-zinc-800 border-cyan-600 text-cyan-200':'border-zinc-800 text-zinc-400 hover:text-zinc-100'}`}
    onClick={()=>setFlow(next)}>{label}</button>;
  const stages = [
    {id:'source',name:'01 · Source',hint:'Choisir une copie',icon:HardDrive,to:DEFAULT_FLOW},
    {id:'modifications',name:'02 · Modifications',hint:'Organiser par type',icon:Sliders,to:{phase:'modifications',view:'library'} as FlowLocation},
    {id:'control',name:'03 · Contrôle / export',hint:'Vérifier et préparer',icon:ShieldCheck,to:{phase:'control',view:'archive'} as FlowLocation},
    {id:'advanced',name:'Avancé',hint:'Technique et simulation',icon:Wrench,to:{phase:'advanced',view:isDesktop?'appareil':'hex'} as FlowLocation},
  ] as const;

  return (
    <div id="modular-dashboard-container" className="w-full max-w-7xl mx-auto space-y-4 pb-12">
      <nav aria-label="Parcours firmware" className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
        {stages.map(stage=><button type="button" key={stage.id} aria-current={flow.phase===stage.id?'step':undefined}
          onClick={()=>setFlow(stage.to)}
          className={`flex min-w-0 items-center gap-3 rounded-xl border p-3 text-left transition ${flow.phase===stage.id?'border-cyan-600 bg-cyan-950/30 text-cyan-200':'border-zinc-800 bg-zinc-900/60 text-zinc-300 hover:border-zinc-600'}`}>
          <stage.icon className="h-5 w-5 shrink-0" />
          <span><span className="block text-sm font-semibold">{stage.name}</span><span className="block text-xs text-zinc-500">{stage.hint}</span></span>
        </button>)}
      </nav>

      <section aria-label="Source de travail" className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-zinc-800 bg-zinc-900/60 p-4">
        <div className="min-w-0 flex-1">
          <p className="text-[11px] uppercase tracking-widest text-zinc-500">{isDesktop?'Atelier de bureau · corpus local':'Atelier web · copie en mémoire'}</p>
          <p className="mt-1 break-all text-sm font-semibold text-zinc-100">{source?.name ?? 'Aucune source sélectionnée'}</p>
          {source ? <p className="text-xs break-all text-zinc-400">SHA-256 : {source.sha256} · {source.bytes.toLocaleString('fr-FR')} octets</p> : <p className="text-xs text-zinc-500">Le catalogue peut être consulté sans charger de firmware.</p>}
        </div>
        <label className="text-xs text-zinc-400">Profil déclaré (non détecté)
          <select aria-label="Profil du firmware" className="mt-1 block max-w-full rounded-lg border border-zinc-700 bg-zinc-950 p-2 text-xs text-zinc-200" value={profile} onChange={event=>setProfile(event.target.value as FirmwareProfile)}>
            {FIRMWARE_PROFILES.map(([id,label])=><option key={id} value={id}>{label}</option>)}
          </select>
        </label>
        {flow.phase !== 'source' && <button className="rounded border border-zinc-700 px-3 py-2 text-xs text-zinc-300" onClick={()=>setFlow(DEFAULT_FLOW)}>Changer de source</button>}
      </section>

      {flow.phase==='modifications' && <nav aria-label="Type de modification" className="flex flex-wrap gap-2">
        {secondary('library','Plugins / catalogue',{phase:'modifications',view:'library'})}
        {secondary('create','Créer un plugin',{phase:'modifications',view:'create'})}
        {secondary('screen','Graphismes / écran',{phase:'modifications',view:'screen'})}
        {secondary('resources','Ressources / presets',{phase:'modifications',view:'resources'})}
      </nav>}
      {flow.phase==='control' && <nav aria-label="Contrôle et export" className="flex flex-wrap gap-2">
        {secondary('archive','Archive / rapports',{phase:'control',view:'archive'})}
        {secondary('verify','Vérifier un .knl',{phase:'control',view:'verify'})}
        {secondary('prepare','Plan de plugins',{phase:'control',view:'prepare'})}
        {secondary('build','Rapport de compilation',{phase:'control',view:'build'})}
      </nav>}
      {flow.phase==='advanced' && <div className="space-y-3 rounded-xl border border-zinc-800 p-3">
        <nav aria-label="Outils avancés" className="flex flex-wrap gap-2">
          {secondary('appareil','Appareil / dépôt',{phase:'advanced',view:'appareil'})}
          {secondary('ecran','Écran / émulation',{phase:'advanced',view:'ecran'})}
          {secondary('plugins','Plugins locaux / envoi',{phase:'advanced',view:'plugins'})}
          {secondary('hex','Éditeur hex local',{phase:'advanced',view:'hex'})}
          {secondary('catalogue','Catalogue détaillé',{phase:'advanced',view:'catalogue'})}
          {secondary('plan','Plan HK détaillé',{phase:'advanced',view:'plan'})}
        </nav>
        <details open={['rack','workshop','creation','pipeline'].includes(legacyView)}>
          <summary className="text-xs text-amber-300 cursor-pointer">Anciennes démonstrations (données simulées, non firmware)</summary>
          <nav aria-label="Démonstrations historiques" className="flex flex-wrap gap-2 mt-3">
            {secondary('rack','Rack logiciel (démo)',{phase:'advanced',view:'rack'})}
            {secondary('workshop','Modifications (démo)',{phase:'advanced',view:'workshop'})}
            {secondary('creation','Synthèse web (démo)',{phase:'advanced',view:'creation'})}
            {secondary('pipeline','Pipeline (démo)',{phase:'advanced',view:'pipeline'})}
            <button type="button" className="rounded-lg border border-zinc-700 px-3 py-2 text-sm text-zinc-400" onClick={onSwitchToHardwareView}>Simulateur OP-1</button>
          </nav>
        </details>
      </div>}

      <main className="space-y-4">
        {/* Les outils réels restent montés. Les anciennes simulations ne tournent pas en arrière-plan. */}
        {isDesktop ? <DesktopPanel section={desktopSection} onNavigate={onDesktopNavigate} onSourceChange={setSource} />
          : ['appareil','ecran','plugins'].includes(desktopSection) && <p className="rounded-xl border border-zinc-800 bg-zinc-900 p-4 text-sm text-amber-200">Cet outil exige l’application Electron (npm run desktop). Aucune opération disque ou appareil dans le navigateur.</p>}
        <FirmwareCockpitPanel tool={cockpitTool} source={source} onSourceChange={setSource} />
        <div hidden={pluginTab===null}>
          <PluginStudioPanel tab={pluginTab??'library'} source={source} profile={profile} onPrepare={()=>setFlow({phase:'control',view:'prepare'})} />
        </div>

        {legacyView==='rack' && (
          <FirmwareManagerPanel modState={modState} setModState={setModState}
            onOpenWorkshop={()=>setFlow({phase:'advanced',view:'workshop'})}
            onOpenPipeline={()=>setFlow({phase:'advanced',view:'pipeline'})}
            onOpenEmulator={onSwitchToHardwareView} />
        )}
        {legacyView==='workshop' && <ModificationWorkshopPanel modState={modState} setModState={setModState}/>}
        {legacyView==='creation' && <CreationStudioPanel currentEngine={currentEngine} setCurrentEngine={setCurrentEngine}
          synthParams={synthParams} setSynthParams={setSynthParams} envelope={envelope} setEnvelope={setEnvelope}
          fx={fx} setFx={setFx} lfo={lfo} setLfo={setLfo} tapeState={tapeState} />}
        {legacyView==='pipeline' && <ProductionPipelinePanel modState={modState} setModState={setModState} onOpenHardware={onSwitchToHardwareView}/>}
      </main>
    </div>
  );
};
