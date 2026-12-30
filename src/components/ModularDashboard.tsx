import React, { useState } from 'react';
import { 
  HardDrive, 
  Wrench, 
  Cpu, 
  Package, 
  Sliders, 
  ShieldCheck, 
  Radio, 
  Layers, 
  Activity, 
  Monitor, 
  Sparkles,
  Zap,
  Volume2
} from 'lucide-react';
import { 
  DashboardTab, 
  FirmwareModState, 
  SynthEngineType, 
  SynthParams, 
  EnvelopeParams, 
  FxParams, 
  LfoParams, 
  TapeState 
} from '../types';
import { FirmwareCockpitPanel } from './FirmwareCockpitPanel';
import { FirmwareManagerPanel } from './FirmwareManagerPanel';
import { ModificationWorkshopPanel } from './ModificationWorkshopPanel';
import { CreationStudioPanel } from './CreationStudioPanel';
import { ProductionPipelinePanel } from './ProductionPipelinePanel';
import { PluginStudioPanel } from './PluginStudioPanel';
import { DesktopPanel } from './DesktopPanel';
import { audioEngine } from '../audio/engine';

interface ModularDashboardProps {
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
  const [activeTab, setActiveTab] = useState<DashboardTab | 'cockpit'>('atelier-local');
  const [toolsOpen, setToolsOpen] = useState(false);

  const [hexRequest, setHexRequest] = useState(0);
  const handleTabChange = (tab: DashboardTab | 'cockpit') => {
    setActiveTab(tab);
    audioEngine.playChime('save');
  };

  return (
    <div id="modular-dashboard-container" className="w-full max-w-7xl mx-auto space-y-6 pb-12">

      {/* Navigation : trois entrées, le reste derrière Outils */}
      <nav aria-label="Navigation principale" className="flex flex-wrap items-center gap-1 rounded-xl border border-zinc-800 bg-zinc-900/60 p-1">
        <button
          id="nav-tab-atelier-local"
          onClick={() => handleTabChange('atelier-local')}
          className={`rounded-lg px-3.5 py-2 text-xs font-medium transition cursor-pointer ${
            activeTab === 'atelier-local' ? 'bg-zinc-800 text-cyan-300' : 'text-zinc-500 hover:text-zinc-200'
          }`}
        >
          Atelier
        </button>
        <button
          id="nav-tab-plugin-studio"
          onClick={() => handleTabChange('plugin-studio')}
          className={`rounded-lg px-3.5 py-2 text-xs font-medium transition cursor-pointer ${
            activeTab === 'plugin-studio' ? 'bg-zinc-800 text-cyan-300' : 'text-zinc-500 hover:text-zinc-200'
          }`}
        >
          Plugins
        </button>
        <div className="relative">
          <button
            id="nav-tools"
            onClick={() => setToolsOpen(open => !open)}
            className={`rounded-lg px-3.5 py-2 text-xs font-medium transition cursor-pointer ${
              toolsOpen ? 'bg-zinc-800 text-zinc-200' : 'text-zinc-500 hover:text-zinc-200'
            }`}
          >
            Outils {toolsOpen ? '▴' : '▾'}
          </button>
          {toolsOpen && (
            <div className="absolute left-0 top-full z-20 mt-1 w-64 rounded-xl border border-zinc-800 bg-zinc-950 p-1 shadow-2xl">
              {([
                ['cockpit', 'Vue d’ensemble'],
                ['firmware-manager', 'Firmware & rack'],
                ['mod-workshop', 'Modifications'],
                ['creation-studio', 'Studio de création'],
                ['production-pipeline', 'Pipeline & émulateur'],
              ] as const).map(([id, title]) => (
                <button
                  key={id}
                  onClick={() => { handleTabChange(id); setToolsOpen(false); }}
                  className={`block w-full rounded-lg px-3 py-2 text-left text-xs transition cursor-pointer ${
                    activeTab === id ? 'bg-zinc-800 text-cyan-300' : 'text-zinc-400 hover:bg-zinc-900 hover:text-zinc-200'
                  }`}
                >
                  {title}
                </button>
              ))}
            </div>
          )}
        </div>
        <span className="mx-1 h-5 w-px bg-zinc-800" />
        <button
          onClick={onSwitchToHardwareView}
          className="rounded-lg px-3.5 py-2 text-xs font-medium text-zinc-500 transition hover:text-zinc-200 cursor-pointer"
        >
          Console matérielle
        </button>
      </nav>

      {/* Main Panel Content Area */}
      <main className="transition-opacity duration-200">
        <div hidden={activeTab !== 'cockpit'}>
          <FirmwareCockpitPanel
            onOpenHex={() => { setHexRequest(n => n + 1); handleTabChange('firmware-manager'); }}
            onOpenWorkshop={() => handleTabChange('mod-workshop')}
            onOpenCreation={() => handleTabChange('creation-studio')}
            onOpenEmulator={onSwitchToHardwareView}
            onOpenPipeline={() => handleTabChange('production-pipeline')}
          />
        </div>
        <div hidden={activeTab !== 'firmware-manager'}>
          <FirmwareManagerPanel
            hexRequest={hexRequest}
            modState={modState}
            setModState={setModState}
            onOpenWorkshop={() => handleTabChange('mod-workshop')}
            onOpenPipeline={() => handleTabChange('production-pipeline')}
            onOpenEmulator={onSwitchToHardwareView}
          />
        </div>

        {activeTab === 'mod-workshop' && (
          <ModificationWorkshopPanel
            modState={modState}
            setModState={setModState}
          />
        )}

        {activeTab === 'creation-studio' && (
          <CreationStudioPanel
            currentEngine={currentEngine}
            setCurrentEngine={setCurrentEngine}
            synthParams={synthParams}
            setSynthParams={setSynthParams}
            envelope={envelope}
            setEnvelope={setEnvelope}
            fx={fx}
            setFx={setFx}
            lfo={lfo}
            setLfo={setLfo}
            tapeState={tapeState}
          />
        )}

        {activeTab === 'atelier-local' && (
          <DesktopPanel />
        )}

        {activeTab === 'plugin-studio' && (
          <PluginStudioPanel />
        )}

        {activeTab === 'production-pipeline' && (
          <ProductionPipelinePanel
            modState={modState}
            setModState={setModState}
            onOpenHardware={onSwitchToHardwareView}
          />
        )}
      </main>
    </div>
  );
};
