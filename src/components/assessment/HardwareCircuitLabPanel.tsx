import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  Bot,
  CheckCircle2,
  Cpu,
  ExternalLink,
  FileCode2,
  ImagePlus,
  Loader2,
  Search,
  Sparkles,
  Wrench,
  X,
} from 'lucide-react';
import {
  AgentSessionState,
  CircuitComponentCatalogItem,
  CircuitEvaluationOutput,
  CircuitSubmissionRecord,
  HardwareCircuitExercise,
  SimulationAdaptersSummary,
  StudentProfile,
} from '../../types';
import { getBranchDisplayName } from '../../data/engineeringBranches';
import {
  getDisciplineLabCatalog,
  resolveStudentTargetCareer,
} from '../../data/academicDisciplines';
import {
  evaluateCircuitDesignViaAgent,
  fetchHardwareWorkspaceStatus,
  generateHardwareExerciseViaAgent,
} from '../../services/agentApiClient';

interface HardwareCircuitLabPanelProps {
  profile?: StudentProfile;
  circuitSubmissions: CircuitSubmissionRecord[];
  onSyncAgentSession: (session: AgentSessionState) => void;
}

const LEVEL_RANK: Record<'Foundational' | 'Intermediate' | 'Advanced', number> = {
  Foundational: 1,
  Intermediate: 2,
  Advanced: 3,
};

export function HardwareCircuitLabPanel({
  profile,
  circuitSubmissions,
  onSyncAgentSession,
}: HardwareCircuitLabPanelProps) {
  const labCatalog = useMemo(() => getDisciplineLabCatalog(profile), [profile]);
  const targetCareerRole = useMemo(() => resolveStudentTargetCareer(profile), [profile]);
  const allCircuitTopics = labCatalog.circuitLabTopics;

  const profileDifficulty: 'Foundational' | 'Intermediate' | 'Advanced' =
    (profile?.learningLevelPreference ?? profile?.currentSkillLevel ?? 'Beginner') === 'Advanced'
      ? 'Advanced'
      : (profile?.learningLevelPreference ?? profile?.currentSkillLevel ?? 'Beginner') === 'Intermediate'
        ? 'Intermediate'
        : 'Foundational';

  const [simulationStatus, setSimulationStatus] = useState<SimulationAdaptersSummary | null>(null);
  const [activeAdapterId, setActiveAdapterId] = useState<string | null>(null);

  const [componentCatalog, setComponentCatalog] = useState<CircuitComponentCatalogItem[]>([]);
  const [selectedComponents, setSelectedComponents] = useState<string[]>([]);
  const [bomSearch, setBomSearch] = useState('');
  const [matchTopicOnly, setMatchTopicOnly] = useState(false);

  const [difficulty, setDifficulty] = useState<'Foundational' | 'Intermediate' | 'Advanced'>(
    profileDifficulty
  );

  // Filter circuit topics strictly by selected difficulty so Foundation students never see Buck/VLSI topics
  const circuitTopics = useMemo(() => {
    const maxRank = LEVEL_RANK[difficulty];
    const filtered = allCircuitTopics.filter(
      (t) => LEVEL_RANK[t.level ?? 'Foundational'] <= maxRank
    );
    return filtered.length > 0 ? filtered : allCircuitTopics.slice(0, 1);
  }, [allCircuitTopics, difficulty]);

  const [topicFocus, setTopicFocus] = useState<string>(
    circuitTopics[0]?.label ?? 'Basic LED & Current-Limiting Resistor'
  );
  const [exercise, setExercise] = useState<HardwareCircuitExercise | null>(null);
  const [exerciseTitle, setExerciseTitle] = useState<string>(
    'LED Current-Limiting Resistor & 5V Voltage Divider Lab'
  );
  const [circuitCategory, setCircuitCategory] = useState<string>(
    circuitTopics[0]?.label ?? 'Basic LED & Current-Limiting Resistor'
  );
  const [netlistOrDesign, setNetlistOrDesign] = useState<string>('');
  const [simulationResultsText, setSimulationResultsText] = useState<string>('');

  const [diagramBase64, setDiagramBase64] = useState<string | undefined>(undefined);
  const [diagramMimeType, setDiagramMimeType] = useState<
    'image/png' | 'image/jpeg' | 'image/webp' | undefined
  >(undefined);
  const [diagramFileName, setDiagramFileName] = useState<string | null>(null);

  const [isGenerating, setIsGenerating] = useState(false);
  const [isEvaluating, setIsEvaluating] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [catalogError, setCatalogError] = useState<string | null>(null);
  const [latestEvaluation, setLatestEvaluation] = useState<CircuitEvaluationOutput | null>(
    circuitSubmissions[0]?.evaluation ?? null
  );

  const branchLabel =
    profile?.discipline?.trim() ||
    profile?.specialisation?.trim() ||
    getBranchDisplayName(profile?.engineeringBranch, profile?.customBranchName);

  // Keep lab difficulty synced when the student changes their profile learning level
  useEffect(() => {
    setDifficulty(profileDifficulty);
  }, [profileDifficulty]);

  // Keep selected topic valid whenever discipline or difficulty changes
  useEffect(() => {
    if (circuitTopics.length > 0 && !circuitTopics.some((t) => t.label === topicFocus)) {
      setTopicFocus(circuitTopics[0].label);
      setCircuitCategory(circuitTopics[0].label);
    }
  }, [labCatalog.disciplineKey, circuitTopics, topicFocus]);

  const loadWorkspaceStatus = () => {
    setCatalogError(null);
    fetchHardwareWorkspaceStatus()
      .then((res) => {
        setSimulationStatus(res.simulation);
        setComponentCatalog(res.components);
      })
      .catch((err) => {
        setCatalogError(
          err instanceof Error
            ? `Unable to load hardware component catalog: ${err.message}`
            : 'Unable to load hardware component catalog.'
        );
      });
  };

  useEffect(() => {
    loadWorkspaceStatus();
  }, []);

  // Progressive BOM catalogue filtered by difficulty, optional topic match, and live search
  const levelEligibleComponents = useMemo(() => {
    const maxRank = LEVEL_RANK[difficulty];
    return componentCatalog.filter((item) => LEVEL_RANK[item.level ?? 'Intermediate'] <= maxRank);
  }, [componentCatalog, difficulty]);

  // If the student drops difficulty down to Foundational, prune higher-tier selected items automatically
  useEffect(() => {
    if (componentCatalog.length === 0) return;
    const allowedNames = new Set(levelEligibleComponents.map((c) => c.name));
    setSelectedComponents((prev) => prev.filter((name) => allowedNames.has(name)));
  }, [difficulty, levelEligibleComponents, componentCatalog.length]);

  const filteredComponents = useMemo(() => {
    const query = bomSearch.trim().toLowerCase();
    const activeTopicMeta = circuitTopics.find((t) => t.label === topicFocus);
    const topicKeywords = `${topicFocus} ${activeTopicMeta?.topic ?? ''}`.toLowerCase();

    return levelEligibleComponents.filter((item) => {
      if (query) {
        const hay = `${item.name} ${item.category} ${item.typicalSpecs} ${item.description ?? ''} ${item.spicePrefix}`.toLowerCase();
        if (!hay.includes(query)) return false;
      }
      if (matchTopicOnly && item.topics && item.topics.length > 0) {
        const isTopicMatch = item.topics.some((tag) => {
          const t = tag.toLowerCase();
          return (
            t === 'basic' ||
            topicKeywords.includes(t) ||
            (t === 'led' && /led|basic|divider|dc/.test(topicKeywords)) ||
            (t === 'analog' && /op-amp|analog|filter|sensor/.test(topicKeywords)) ||
            (t === 'digital' && /digital|logic|fsm|verilog|vlsi|cmos/.test(topicKeywords)) ||
            (t === 'microcontroller' && /microcontroller|embedded|sensor|iot|arduino|esp32/.test(topicKeywords)) ||
            (t === 'power' && /power|buck|ldo|regulator|motor/.test(topicKeywords)) ||
            (t === 'vlsi' && /vlsi|verilog|cmos|fpga|timing/.test(topicKeywords))
          );
        });
        if (!isTopicMatch) return false;
      }
      return true;
    });
  }, [levelEligibleComponents, bomSearch, matchTopicOnly, topicFocus, circuitTopics]);

  const activeAdapter = useMemo(
    () => (simulationStatus?.adapters ?? []).find((a) => a.id === activeAdapterId) ?? null,
    [simulationStatus, activeAdapterId]
  );

  const toggleComponent = (name: string) => {
    setSelectedComponents((prev) =>
      prev.includes(name) ? prev.filter((item) => item !== name) : [...prev, name]
    );
  };

  const handleLoadStarterTemplate = (template?: string, adapterName?: string) => {
    if (!template) return;
    setNetlistOrDesign(template);
    if (adapterName) {
      setExerciseTitle(`${adapterName} ${topicFocus} Lab`);
    }
  };

  const handleGenerateExercise = async () => {
    setErrorMsg(null);
    setIsGenerating(true);
    try {
      const selectedTopicMeta = circuitTopics.find((t) => t.label === topicFocus);
      const res = await generateHardwareExerciseViaAgent({
        engineeringBranch: profile?.engineeringBranch ?? 'ece',
        customBranchName: profile?.customBranchName,
        discipline: profile?.discipline,
        specialisation: profile?.specialisation,
        targetCareerRole: targetCareerRole || undefined,
        topicFocus: selectedTopicMeta
          ? `${selectedTopicMeta.label} — ${selectedTopicMeta.topic}`
          : topicFocus,
        difficulty,
      });
      setExercise(res.exercise);
      setSimulationStatus(res.simulation);
      setExerciseTitle(res.exercise.title);
      setCircuitCategory(res.exercise.category);
      setNetlistOrDesign(
        `// Troubleshooting & Fix for: ${res.exercise.title}\n// Faulty reference:\n${res.exercise.faultyCircuitOrNetlist}\n\n// My corrected circuit / netlist / calculations:\n`
      );
      onSyncAgentSession(res.session);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Unable to generate hardware troubleshooting lab.'
      );
    } finally {
      setIsGenerating(false);
    }
  };

  const handleDiagramUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    setErrorMsg(null);
    const file = e.target.files?.[0];
    if (!file) return;

    const allowed = ['image/png', 'image/jpeg', 'image/webp'];
    if (!allowed.includes(file.type)) {
      setErrorMsg('Schematic image must be a PNG, JPEG, or WebP file.');
      return;
    }
    if (file.size > 3.8 * 1024 * 1024) {
      setErrorMsg('Schematic image must be under 3.8 MB.');
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const base64 = result.includes(',') ? result.split(',')[1] : result;
      setDiagramBase64(base64);
      setDiagramMimeType(file.type as 'image/png' | 'image/jpeg' | 'image/webp');
      setDiagramFileName(file.name);
    };
    reader.readAsDataURL(file);
  };

  const handleEvaluateCircuit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (netlistOrDesign.trim().length < 15) {
      setErrorMsg('Please describe your circuit wiring, netlist, or calculations (min 15 chars).');
      return;
    }

    setIsEvaluating(true);
    try {
      const res = await evaluateCircuitDesignViaAgent({
        exerciseTitle: exerciseTitle.trim() || 'Hardware Circuit Lab',
        circuitCategory: circuitCategory.trim() || topicFocus,
        engineeringBranch: profile?.engineeringBranch ?? 'ece',
        customBranchName: profile?.customBranchName ?? profile?.discipline,
        selectedComponents,
        netlistOrDesign: netlistOrDesign.trim(),
        simulationResultsText: simulationResultsText.trim() || undefined,
        diagramImageBase64: diagramBase64,
        diagramMimeType,
        skillsTested: exercise?.skillsTested,
      });
      setLatestEvaluation(res.evaluation);
      onSyncAgentSession(res.session);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Failed to evaluate circuit submission.'
      );
    } finally {
      setIsEvaluating(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Transparent Simulation Tool Integration Strip */}
      <section className="sp-card sp-hero-grid border-[#14B8A6]/35 p-5 sm:p-6 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#22D3EE]">
              Hardware & Circuit Lab · {branchLabel}
              {targetCareerRole ? ` · ${targetCareerRole}` : ''}
            </p>
            <h2 className="mt-1 font-display text-lg sm:text-xl font-bold text-[#F1F5F9]">
              Component Selection, Circuit Troubleshooting & Analytical Review
            </h2>
            <p className="mt-1 text-xs text-[#94A3B8] max-w-3xl leading-relaxed">
              {simulationStatus?.mode ??
                'AI Analytical Review Mode (External Simulators Not Connected Locally)'}
              . Click any external tool below to launch it in a new tab, load a starter netlist/RTL
              template, or paste external measurements here for analytical verification.
            </p>
          </div>
          <div className="flex flex-wrap gap-2 shrink-0">
            {(simulationStatus?.adapters ?? []).map((adapter) => {
              const isSelected = activeAdapterId === adapter.id;
              return (
                <button
                  key={adapter.id}
                  type="button"
                  onClick={() =>
                    setActiveAdapterId((prev) => (prev === adapter.id ? null : adapter.id))
                  }
                  title={`Inspect ${adapter.name} integration workflow`}
                  className={`px-3 py-1.5 rounded-[10px] border text-[11px] font-mono transition-all cursor-pointer inline-flex items-center gap-1.5 ${
                    isSelected
                      ? 'bg-[#14B8A6]/15 border-[#14B8A6] text-[#F1F5F9]'
                      : 'bg-[#0B1A2E]/90 border-[#1E3A5F] hover:border-[#22D3EE]/60 text-[#F1F5F9]'
                  }`}
                >
                  <span className="font-semibold">{adapter.id.toUpperCase()}</span>
                  <span className="text-[#94A3B8]">·</span>
                  <span className={adapter.configured ? 'text-[#F5B942]' : 'text-[#94A3B8]'}>
                    {adapter.configured ? 'Connected' : 'External Tool'}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Interactive Integration Workflow Drawer */}
        {activeAdapter && (
          <div className="p-4 rounded-[12px] bg-[#0B1A2E]/95 border border-[#1E3A5F] space-y-3">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="font-display text-sm font-bold text-[#F1F5F9]">
                    {activeAdapter.name}
                  </h3>
                  <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-[#132741] border border-[#1E3A5F] text-[#CBD5E1]">
                    {activeAdapter.configured
                      ? 'Connected Live Simulator'
                      : 'External Tool · AI Analytical Review Mode'}
                  </span>
                  <span className="text-[11px] text-[#94A3B8]">{activeAdapter.domain}</span>
                </div>
                <p className="mt-1.5 text-xs text-[#CBD5E1] leading-relaxed">
                  {activeAdapter.notes}
                </p>
                {activeAdapter.workflowHint && (
                  <p className="mt-1 text-xs text-[#94A3B8] leading-relaxed">
                    <strong className="text-[#22D3EE]">Workflow:</strong> {activeAdapter.workflowHint}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => setActiveAdapterId(null)}
                className="text-[#94A3B8] hover:text-[#F1F5F9] cursor-pointer"
                aria-label="Close tool panel"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              {activeAdapter.externalUrl && (
                <a
                  href={activeAdapter.externalUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="sp-btn-primary px-3.5 py-1.5 text-xs inline-flex items-center gap-1.5"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>Open {activeAdapter.name} Externally</span>
                </a>
              )}
              {activeAdapter.starterTemplate && (
                <button
                  type="button"
                  onClick={() =>
                    handleLoadStarterTemplate(activeAdapter.starterTemplate, activeAdapter.name)
                  }
                  className="sp-btn-secondary px-3.5 py-1.5 text-xs inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <FileCode2 className="w-3.5 h-3.5 text-[#22D3EE]" />
                  <span>Load {activeAdapter.id.toUpperCase()} Starter Template</span>
                </button>
              )}
            </div>
          </div>
        )}
      </section>

      {catalogError && (
        <div className="p-3.5 rounded-[12px] bg-amber-950/50 border border-amber-400/40 flex flex-wrap items-center justify-between gap-2 text-xs text-amber-200">
          <div className="flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" />
            <span>{catalogError}</span>
          </div>
          <button
            type="button"
            onClick={loadWorkspaceStatus}
            className="sp-btn-secondary px-3 py-1 text-[11px] cursor-pointer"
          >
            Retry Catalog
          </button>
        </div>
      )}

      {errorMsg && (
        <div className="p-4 rounded-[12px] bg-red-950/60 border border-red-400/40 flex flex-wrap items-center justify-between gap-3 text-xs text-red-200">
          <div className="flex items-start gap-2.5">
            <AlertCircle className="w-4 h-4 text-red-300 shrink-0 mt-0.5" />
            <span>{errorMsg}</span>
          </div>
          <button
            type="button"
            disabled={isGenerating}
            onClick={() => void handleGenerateExercise()}
            className="sp-btn-secondary px-3 py-1.5 text-xs whitespace-nowrap cursor-pointer disabled:opacity-50"
          >
            Retry Generation
          </button>
        </div>
      )}

      {/* Exercise Generator Strip */}
      <section className="sp-card p-5 sm:p-6 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 flex-1">
            <div>
              <label
                htmlFor="hardware-topic-select"
                className="block text-xs font-semibold text-[#CBD5E1] mb-1.5"
              >
                Circuit Lab Topic ({branchLabel})
              </label>
              <select
                id="hardware-topic-select"
                value={topicFocus}
                onChange={(e) => {
                  setTopicFocus(e.target.value);
                  setCircuitCategory(e.target.value);
                }}
                className="sp-input w-full px-3 py-2 text-xs"
              >
                {circuitTopics.map((t) => (
                  <option key={t.label} value={t.label}>
                    {t.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label
                htmlFor="hardware-difficulty-select"
                className="block text-xs font-semibold text-[#CBD5E1] mb-1.5"
              >
                Challenge Difficulty (also filters Component BOM)
              </label>
              <select
                id="hardware-difficulty-select"
                value={difficulty}
                onChange={(e) =>
                  setDifficulty(e.target.value as 'Foundational' | 'Intermediate' | 'Advanced')
                }
                className="sp-input w-full px-3 py-2 text-xs"
              >
                <option value="Foundational">Foundational (Basic Components Only)</option>
                <option value="Intermediate">Intermediate (Op-Amps, Logic ICs, Arduino)</option>
                <option value="Advanced">Advanced (Power ICs, ESP32/STM32, FPGA)</option>
              </select>
            </div>
          </div>

          <button
            type="button"
            disabled={isGenerating}
            onClick={() => void handleGenerateExercise()}
            className="sp-btn-primary px-4 py-2 text-xs self-start lg:self-auto whitespace-nowrap cursor-pointer disabled:opacity-50"
          >
            {isGenerating ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Bot className="w-4 h-4" />
            )}
            <span>{isGenerating ? 'Generating Lab...' : 'Generate Circuit Lab'}</span>
          </button>
        </div>

        {exercise && (
          <div className="pt-4 border-t border-[#1E3A5F] space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-display text-base font-bold text-[#F1F5F9]">
                {exercise.title}
              </h3>
              <span className="font-mono text-xs text-[#22D3EE] font-semibold">
                {exercise.category} · {exercise.difficulty}
              </span>
            </div>
            <p className="text-sm text-[#CBD5E1] leading-relaxed">{exercise.scenario}</p>
            <pre className="p-4 rounded-[10px] bg-[#071322] border border-[#1E3A5F] text-[#F1F5F9] font-mono text-xs leading-relaxed overflow-x-auto">
              <code>{exercise.faultyCircuitOrNetlist}</code>
            </pre>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
              <div className="p-3.5 rounded-[12px] bg-[#0B1A2E]/80 border border-[#1E3A5F]">
                <p className="font-semibold text-[#F1F5F9]">Expected Circuit Behavior / Target</p>
                <p className="mt-1 text-[#94A3B8] leading-relaxed">
                  {exercise.expectedMeasurementsOrBehavior}
                </p>
              </div>
              <div className="p-3.5 rounded-[12px] bg-[#0B1A2E]/80 border border-[#1E3A5F]">
                <p className="font-semibold text-[#F1F5F9]">Evaluation Checklist</p>
                <ul className="mt-1 space-y-1 text-[#94A3B8] list-disc list-inside">
                  {exercise.evaluationChecklist.map((c) => (
                    <li key={c}>{c}</li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        )}
      </section>

      {/* Progressive Component BOM Selector + Submission Workspace */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 sp-card p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-display text-base font-bold text-[#F1F5F9] flex items-center gap-2">
              <Cpu className="w-4 h-4 text-[#22D3EE]" />
              <span>Component Selection (BOM)</span>
            </h3>
            <span className="font-mono text-xs text-[#22D3EE] tabular-nums">
              {selectedComponents.length} selected
            </span>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#94A3B8]">
            <span>
              Showing <strong className="text-[#CBD5E1]">{difficulty}</strong> catalogue (
              {filteredComponents.length} of {levelEligibleComponents.length} items). Select only
              what your exercise needs.
            </span>
            {selectedComponents.length > 0 && (
              <button
                type="button"
                onClick={() => setSelectedComponents([])}
                className="text-[#22D3EE] hover:text-[#14B8A6] cursor-pointer"
              >
                Clear BOM
              </button>
            )}
          </div>

          {/* Search & Topic Filter */}
          <div className="space-y-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={bomSearch}
                onChange={(e) => setBomSearch(e.target.value)}
                placeholder="Search resistors, LEDs, capacitors, op-amps..."
                className="sp-input w-full pl-8 pr-3 py-1.5 text-xs"
              />
            </div>
            <label className="inline-flex items-center gap-2 text-[11px] text-[#CBD5E1] cursor-pointer select-none">
              <input
                type="checkbox"
                checked={matchTopicOnly}
                onChange={(e) => setMatchTopicOnly(e.target.checked)}
                className="accent-[#14B8A6] rounded"
              />
              <span>Filter components relevant to "{topicFocus}"</span>
            </label>
          </div>

          <div className="max-h-[420px] overflow-y-auto space-y-2 pr-1">
            {filteredComponents.length === 0 ? (
              <div className="p-4 rounded-[10px] bg-[#0B1A2E]/75 border border-[#1E3A5F] text-xs text-[#94A3B8]">
                No components match your filter at the {difficulty} level. Clear search or switch
                difficulty to access additional parts.
              </div>
            ) : (
              filteredComponents.map((item) => {
                const active = selectedComponents.includes(item.name);
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => toggleComponent(item.name)}
                    className={`w-full text-left p-3 rounded-[10px] border transition-all duration-200 cursor-pointer ${
                      active
                        ? 'border-[#14B8A6] bg-[#14B8A6]/12'
                        : 'border-[#1E3A5F] bg-[#0B1A2E]/75 hover:border-[#14B8A6]/50'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-[#F1F5F9]">{item.name}</span>
                      <span className="font-mono text-[10px] text-[#22D3EE] shrink-0">
                        {item.level} · {item.spicePrefix}
                      </span>
                    </div>
                    <p className="mt-0.5 text-[11px] text-[#CBD5E1]">
                      {item.category} · {item.typicalSpecs}
                    </p>
                    {item.description && (
                      <p className="mt-0.5 text-[11px] text-[#94A3B8] leading-snug">
                        {item.description}
                      </p>
                    )}
                  </button>
                );
              })
            )}
          </div>
        </div>

        <form
          onSubmit={handleEvaluateCircuit}
          className="lg:col-span-7 sp-card p-5 sm:p-6 space-y-4"
        >
          <h3 className="font-display text-base font-bold text-[#F1F5F9] flex items-center gap-2">
            <Wrench className="w-4 h-4 text-[#22D3EE]" />
            <span>Submit Circuit Design / Netlist / Schematic for Evaluation</span>
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#CBD5E1] mb-1">
                Lab / Circuit Title
              </label>
              <input
                type="text"
                value={exerciseTitle}
                onChange={(e) => setExerciseTitle(e.target.value)}
                className="sp-input w-full px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#CBD5E1] mb-1">
                Domain Category
              </label>
              <input
                type="text"
                value={circuitCategory}
                onChange={(e) => setCircuitCategory(e.target.value)}
                className="sp-input w-full px-3 py-2 text-xs"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#CBD5E1] mb-1">
              Circuit Netlist, Wiring Pinout, Verilog Module, or Troubleshooting Solution
            </label>
            <textarea
              rows={7}
              spellCheck={false}
              placeholder={
                difficulty === 'Foundational'
                  ? 'Describe your breadboard connections and Ohm’s Law calculations (e.g., 5V supply -> 220 ohm resistor -> Red LED Vf=2.0V -> GND, I = (5-2)/220 = 13.6 mA)...'
                  : 'Paste SPICE netlist, pin connections, component calculations (fc = 1/(2*pi*R*C)), or Verilog RTL...'
              }
              value={netlistOrDesign}
              onChange={(e) => setNetlistOrDesign(e.target.value)}
              className="w-full p-3 rounded-[10px] bg-[#071322] border border-[#1E3A5F] text-[#F1F5F9] placeholder-[#94A3B8]/60 font-mono text-xs leading-relaxed focus:outline-none focus:border-[#14B8A6] focus:ring-2 focus:ring-[#14B8A6]/30"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#CBD5E1] mb-1">
              Optional External Simulator / Oscilloscope / Bench Measurements
            </label>
            <textarea
              rows={2}
              placeholder="Optional: e.g., Measured Vout = 2.98V DC, LED current = 13.4 mA, -3dB cutoff at 1.59 kHz..."
              value={simulationResultsText}
              onChange={(e) => setSimulationResultsText(e.target.value)}
              className="sp-input w-full p-2.5 text-xs"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#1E3A5F]">
            <div className="flex items-center gap-2">
              <label className="sp-btn-secondary px-3 py-1.5 text-xs cursor-pointer">
                <ImagePlus className="w-3.5 h-3.5 text-[#22D3EE]" />
                <span>{diagramFileName ? 'Replace Schematic Image' : 'Attach Schematic (PNG/JPG)'}</span>
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={handleDiagramUpload}
                  className="hidden"
                />
              </label>
              {diagramFileName && (
                <span className="inline-flex items-center gap-1 text-xs text-[#F5B942] font-medium">
                  {diagramFileName}
                  <button
                    type="button"
                    onClick={() => {
                      setDiagramBase64(undefined);
                      setDiagramMimeType(undefined);
                      setDiagramFileName(null);
                    }}
                    className="text-[#94A3B8] hover:text-[#F1F5F9] cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </span>
              )}
            </div>

            <button
              type="submit"
              disabled={isEvaluating}
              className="sp-btn-primary px-4 py-2 text-xs cursor-pointer disabled:opacity-50"
            >
              {isEvaluating ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Sparkles className="w-4 h-4" />
              )}
              <span>{isEvaluating ? 'Inspecting Circuit...' : 'Evaluate Circuit Design'}</span>
            </button>
          </div>
        </form>
      </section>

      {/* Evaluation Results Panel */}
      {latestEvaluation && (
        <section className="sp-card p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[#1E3A5F]">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[#14B8A6]">
                Analytical Hardware Technical Review
              </p>
              <h3 className="mt-0.5 font-display text-xl font-bold text-[#F1F5F9] tabular-nums">
                Score: {latestEvaluation.overallScore}/100 ·{' '}
                <span
                  className={
                    latestEvaluation.passedVerificationBar ? 'text-[#F5B942]' : 'text-[#22D3EE]'
                  }
                >
                  {latestEvaluation.passedVerificationBar
                    ? 'Verified Engineering Proof'
                    : 'Revisions Needed'}
                </span>
              </h3>
            </div>
            <p className="text-xs text-[#94A3B8] max-w-md bg-[#0B1A2E]/80 border border-[#1E3A5F] rounded-[10px] px-3 py-2">
              {latestEvaluation.simulationEngineDisclaimer}
            </p>
          </div>

          <p className="text-sm text-[#CBD5E1] leading-relaxed">
            {latestEvaluation.circuitBehaviorAnalysis}
          </p>

          {latestEvaluation.detectedErrors.length > 0 && (
            <div className="space-y-2.5">
              <h4 className="text-xs font-bold uppercase tracking-wider text-[#F5B942] flex items-center gap-1.5">
                <AlertTriangle className="w-4 h-4 text-[#F5B942]" />
                <span>Detected Electrical / Design Issues ({latestEvaluation.detectedErrors.length})</span>
              </h4>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {latestEvaluation.detectedErrors.map((err, i) => (
                  <div
                    key={`${err.issue}-${i}`}
                    className="p-3.5 rounded-[12px] bg-[#0B1A2E]/85 border border-[#F5B942]/35 text-xs space-y-1"
                  >
                    <p className="font-bold text-[#F1F5F9]">{err.issue}</p>
                    <p className="text-[#94A3B8]">
                      <span className="font-semibold text-[#CBD5E1]">Root Cause:</span> {err.rootCause}
                    </p>
                    <p className="text-[#14B8A6]">
                      <span className="font-semibold">Fix:</span> {err.recommendedFix}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {latestEvaluation.rubricScores.map((r) => (
              <div
                key={r.criterion}
                className="p-3.5 rounded-[12px] bg-[#0B1A2E]/80 border border-[#1E3A5F]"
              >
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-[#F1F5F9]">{r.criterion}</span>
                  <span className="font-mono font-bold text-[#22D3EE] tabular-nums">
                    {r.score}%
                  </span>
                </div>
                <p className="mt-1.5 text-[11px] text-[#94A3B8] leading-relaxed">{r.notes}</p>
              </div>
            ))}
          </div>

          <div className="pt-3 border-t border-[#1E3A5F] flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
            <div className="flex items-start gap-2 text-[#CBD5E1]">
              <CheckCircle2 className="w-4 h-4 text-[#F5B942] shrink-0 mt-0.5" />
              <span>
                <strong className="text-[#F1F5F9]">Mentor Feedback:</strong>{' '}
                {latestEvaluation.evaluatorFeedback}
              </span>
            </div>
            <span className="font-medium text-[#22D3EE] shrink-0">
              Next Lab: {latestEvaluation.nextRecommendedLab}
            </span>
          </div>
        </section>
      )}

      {/* Persisted Circuit Lab History */}
      {circuitSubmissions.length > 0 && (
        <section className="sp-card p-5">
          <h3 className="font-display text-sm font-bold text-[#F1F5F9]">
            Persisted Hardware Lab Submissions ({circuitSubmissions.length})
          </h3>
          <div className="mt-3 divide-y divide-[#1E3A5F] text-xs">
            {circuitSubmissions.slice(0, 5).map((sub) => (
              <div
                key={sub.id}
                className="py-2.5 flex flex-wrap items-center justify-between gap-2"
              >
                <div>
                  <span className="font-semibold text-[#F1F5F9]">{sub.exerciseTitle}</span>
                  <span className="mx-1.5 text-[#94A3B8]">·</span>
                  <span className="text-[#94A3B8]">{sub.circuitCategory}</span>
                </div>
                <span className="font-mono tabular-nums text-[#CBD5E1]">
                  {sub.evaluation.overallScore}/100 ({sub.evaluation.detectedErrors.length} issues) ·{' '}
                  {new Date(sub.evaluatedAt).toLocaleDateString()}
                </span>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
