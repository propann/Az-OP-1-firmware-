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

  const [hexRequest, setHexRequest] = useState(0);
  const handleTabChange = (tab: DashboardTab | 'cockpit') => {
    setActiveTab(tab);
    audioEngine.playChime('save');
  };

  return (
    <div id="modular-dashboard-container" className="w-full max-w-7xl mx-auto space-y-6 pb-12">
      {/* Top Header & Telemetry Bar */}
      <header className="bg-zinc-900 border border-zinc-800 rounded-xl p-4 shadow-xl flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-cyan-500 to-blue-600 flex items-center justify-center text-black font-bold shadow-lg shadow-cyan-500/20">
            <Cpu className="w-5 h-5 text-white" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-base font-bold font-mono tracking-wider text-zinc-100 uppercase">
                OP-1 · ATELIER FIRMWARE
              </h1>
              <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-cyan-950 text-cyan-300 border border-cyan-800/80 font-bold">
                OP-1 LAB v2.4
              </span>
            </div>
            <p className="text-xs text-zinc-400 font-mono">
              Suite Modulaire de Firmware, DSP Blackfin & Studio de Création
            </p>
          </div>
        </div>

        {/* Telemetry Chips & Switcher Button */}
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="px-3 py-1.5 bg-zinc-950/80 rounded-lg border border-zinc-800 text-xs font-mono flex items-center gap-2">
            <span className="text-zinc-400 text-[11px]">Version démo :</span>
            <span className="text-cyan-400 font-bold">{modState.firmwareVersion}</span>
          </div>

          <div className="px-3 py-1.5 bg-zinc-950/80 rounded-lg border border-zinc-800 text-xs font-mono flex items-center gap-2">
            <span className="text-zinc-400 text-[11px]">Moteur :</span>
            <span className="text-amber-400 font-bold">{currentEngine.toUpperCase()}</span>
          </div>

          <button
            id="btn-switch-to-hardware"
            onClick={onSwitchToHardwareView}
            className="px-4 py-2 bg-gradient-to-r from-zinc-800 to-zinc-700 hover:from-zinc-700 hover:to-zinc-600 text-zinc-100 rounded-lg text-xs font-mono font-bold flex items-center gap-2 border border-zinc-600 transition-all shadow-md cursor-pointer ml-1"
          >
            <Monitor className="w-3.5 h-3.5 text-cyan-400" />
            Console OP-1 (simulation)
          </button>
        </div>
      </header>

      {/* 4 Main Tabs Navigation Bar */}
      <nav aria-label="Dashboard Panels" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        <button id="nav-tab-cockpit" onClick={() => handleTabChange('cockpit')}
          className={`p-4 rounded-xl border text-left font-mono cursor-pointer ${activeTab === 'cockpit' ? 'bg-cyan-950/40 border-cyan-500' : 'bg-zinc-900 border-zinc-800'}`}>
          <div className="text-xs text-cyan-300 font-bold">Vue d’ensemble</div>
          <h2 className="text-sm font-bold text-zinc-100 mt-2">Cockpit firmware</h2>
          <p className="text-[11px] text-zinc-400 mt-1">Projet, exploration, outils réels</p>
        </button>
        {/* Tab 1: Fondations & Firmwares */}
        <button
          id="nav-tab-firmware-manager"
          onClick={() => handleTabChange('firmware-manager')}
          className={`p-4 rounded-xl border text-left font-mono transition-all cursor-pointer ${
            activeTab === 'firmware-manager'
              ? 'bg-cyan-950/40 border-cyan-500 shadow-lg shadow-cyan-950/30 ring-1 ring-cyan-500/50'
              : 'bg-zinc-900 border-zinc-800 hover:bg-zinc-800/80 hover:border-zinc-700'
          }`}
        >
          <div className="flex items-center gap-2.5 mb-1.5">
            <div className={`p-2 rounded-lg ${activeTab === 'firmware-manager' ? 'bg-cyan-500 text-black' : 'bg-zinc-800 text-zinc-300'}`}>
              <HardDrive className="w-4 h-4" />
            </div>
            <span className="text-[10px] uppercase font-bold text-cyan-400">Phase 1</span>
          </div>
          <h2 className={`text-sm font-bold ${activeTab === 'firmware-manager' ? 'text-cyan-300' : 'text-zinc-200'}`}>
            Fondations & Rack Logiciel
          </h2>
          <p className="text-[11px] text-zinc-400 mt-1 line-clamp-1">
            Éditeur réel local, catalogue démo & CLI
          </p>
        </button>

        {/* Tab 2: Atelier de Modifications */}
        <button
          id="nav-tab-mod-workshop"
          onClick={() => handleTabChange('mod-workshop')}
          className={`p-4 rounded-xl border text-left font-mono transition-all cursor-pointer ${
            activeTab === 'mod-workshop'
              ? 'bg-cyan-950/40 border-cyan-500 shadow-lg shadow-cyan-950/30 ring-1 ring-cyan-500/50'
              : 'bg-zinc-900 border-zinc-800 hover:bg-zinc-800/80 hover:border-zinc-700'
          }`}
        >
          <div className="flex items-center gap-2.5 mb-1.5">
            <div className={`p-2 rounded-lg ${activeTab === 'mod-workshop' ? 'bg-cyan-500 text-black' : 'bg-zinc-800 text-zinc-300'}`}>
              <Wrench className="w-4 h-4" />
            </div>
            <span className="text-[10px] uppercase font-bold text-amber-400">Phase 2</span>
          </div>
          <h2 className={`text-sm font-bold ${activeTab === 'mod-workshop' ? 'text-cyan-300' : 'text-zinc-200'}`}>
            Atelier de Modifications
          </h2>
          <p className="text-[11px] text-zinc-400 mt-1 line-clamp-1">
            Atelier existant · démonstrations
          </p>
        </button>

        {/* Tab 3: Studio de Création & Rétro-Ingénierie */}
        <button
          id="nav-tab-creation-studio"
          onClick={() => handleTabChange('creation-studio')}
          className={`p-4 rounded-xl border text-left font-mono transition-all cursor-pointer ${
            activeTab === 'creation-studio'
              ? 'bg-cyan-950/40 border-cyan-500 shadow-lg shadow-cyan-950/30 ring-1 ring-cyan-500/50'
              : 'bg-zinc-900 border-zinc-800 hover:bg-zinc-800/80 hover:border-zinc-700'
          }`}
        >
          <div className="flex items-center gap-2.5 mb-1.5">
            <div className={`p-2 rounded-lg ${activeTab === 'creation-studio' ? 'bg-cyan-500 text-black' : 'bg-zinc-800 text-zinc-300'}`}>
              <Cpu className="w-4 h-4" />
            </div>
            <span className="text-[10px] uppercase font-bold text-emerald-400">Phase 3</span>
          </div>
          <h2 className={`text-sm font-bold ${activeTab === 'creation-studio' ? 'text-cyan-300' : 'text-zinc-200'}`}>
            Studio & Rétro-Ingénierie
          </h2>
          <p className="text-[11px] text-zinc-400 mt-1 line-clamp-1">
            Synthèse web · outils externes à intégrer
          </p>
        </button>

        {/* Tab 4: Émulateur & Chaîne de Test */}
        <button
          id="nav-tab-production-pipeline"
          onClick={() => handleTabChange('production-pipeline')}
          className={`p-4 rounded-xl border text-left font-mono transition-all cursor-pointer ${
            activeTab === 'production-pipeline'
              ? 'bg-cyan-950/40 border-cyan-500 shadow-lg shadow-cyan-950/30 ring-1 ring-cyan-500/50'
              : 'bg-zinc-900 border-zinc-800 hover:bg-zinc-800/80 hover:border-zinc-700'
          }`}
        >
          <div className="flex items-center gap-2.5 mb-1.5">
            <div className={`p-2 rounded-lg ${activeTab === 'production-pipeline' ? 'bg-cyan-500 text-black' : 'bg-zinc-800 text-zinc-300'}`}>
              <Package className="w-4 h-4" />
            </div>
            <span className="text-[10px] uppercase font-bold text-purple-400">Phase 4</span>
          </div>
          <h2 className={`text-sm font-bold ${activeTab === 'production-pipeline' ? 'text-cyan-300' : 'text-zinc-200'}`}>
            Émulateur & Pipeline
          </h2>
          <p className="text-[11px] text-zinc-400 mt-1 line-clamp-1">
            BF524 Lab 320x160 · moteur natif en construction
          </p>
        </button>

        {/* Tab 6: Studio plugins (catalogue, création, écran, vérification, préparation) */}
        <button
          id="nav-tab-plugin-studio"
          onClick={() => handleTabChange('plugin-studio')}
          className={`p-4 rounded-xl border text-left font-mono transition-all cursor-pointer ${
            activeTab === 'plugin-studio'
              ? 'bg-cyan-950/40 border-cyan-500 shadow-lg shadow-cyan-950/30 ring-1 ring-cyan-500/50'
              : 'bg-zinc-900 border-zinc-800 hover:bg-zinc-800/80 hover:border-zinc-700'
          }`}
        >
          <div className="flex items-center gap-2.5 mb-1.5">
            <div className={`p-2 rounded-lg ${activeTab === 'plugin-studio' ? 'bg-cyan-500 text-black' : 'bg-zinc-800 text-zinc-300'}`}>
              <Sparkles className="w-4 h-4" />
            </div>
            <span className="text-[10px] uppercase font-bold text-cyan-400">Plugins</span>
          </div>
          <h2 className={`text-sm font-bold ${activeTab === 'plugin-studio' ? 'text-cyan-300' : 'text-zinc-200'}`}>
            Studio plugins
          </h2>
          <p className="text-[11px] text-zinc-400 mt-1 line-clamp-1">
            Catalogue, création, écran 320×160, vérification .knl
          </p>
        </button>

        {/* Tab 7: Atelier local (application de bureau) */}
        <button
          id="nav-tab-atelier-local"
          onClick={() => handleTabChange('atelier-local')}
          className={`p-4 rounded-xl border text-left font-mono transition-all cursor-pointer ${
            activeTab === 'atelier-local'
              ? 'bg-cyan-950/40 border-cyan-500 shadow-lg shadow-cyan-950/30 ring-1 ring-cyan-500/50'
              : 'bg-zinc-900 border-zinc-800 hover:bg-zinc-800/80 hover:border-zinc-700'
          }`}
        >
          <div className="flex items-center gap-2.5 mb-1.5">
            <div className={`p-2 rounded-lg ${activeTab === 'atelier-local' ? 'bg-cyan-500 text-black' : 'bg-zinc-800 text-zinc-300'}`}>
              <HardDrive className="w-4 h-4" />
            </div>
            <span className="text-[10px] uppercase font-bold text-emerald-400">Bureau</span>
          </div>
          <h2 className={`text-sm font-bold ${activeTab === 'atelier-local' ? 'text-cyan-300' : 'text-zinc-200'}`}>
            Atelier local
          </h2>
          <p className="text-[11px] text-zinc-400 mt-1 line-clamp-1">
            Firmware, extraction, plugins, repack — Windows et Linux
          </p>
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
