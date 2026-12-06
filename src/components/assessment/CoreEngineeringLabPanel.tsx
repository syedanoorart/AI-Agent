import React, { useEffect, useMemo, useState } from 'react';
import {
  Wrench,
  Bot,
  Loader2,
  CheckCircle2,
  AlertTriangle,
  AlertCircle,
  Upload,
  FileCheck2,
  X,
  Info,
  ShieldCheck,
  Layers,
} from 'lucide-react';
import {
  AgentSessionState,
  CoreEngineeringLabEvaluation,
  CoreEngineeringLabExercise,
  CoreLabSubmissionRecord,
  CoreMaterialOrStandardItem,
  StudentProfile,
} from '../../types';
import { getBranchDisplayName } from '../../data/engineeringBranches';
import {
  getDisciplineLabCatalog,
  resolveStudentTargetCareer,
} from '../../data/academicDisciplines';
import {
  evaluateCoreLabViaAgent,
  fetchCoreLabCatalog,
  generateCoreLabExerciseViaAgent,
} from '../../services/agentApiClient';

interface CoreEngineeringLabPanelProps {
  profile?: StudentProfile;
  coreLabSubmissions: CoreLabSubmissionRecord[];
  onSyncAgentSession: (session: AgentSessionState) => void;
}

const LEVEL_RANK: Record<'Foundational' | 'Intermediate' | 'Advanced', number> = {
  Foundational: 1,
  Intermediate: 2,
  Advanced: 3,
};

export function CoreEngineeringLabPanel({
  profile,
  coreLabSubmissions,
  onSyncAgentSession,
}: CoreEngineeringLabPanelProps) {
  const labCatalog = useMemo(() => getDisciplineLabCatalog(profile), [profile]);
  const targetCareerRole = useMemo(() => resolveStudentTargetCareer(profile), [profile]);

  const profileDifficulty: 'Foundational' | 'Intermediate' | 'Advanced' =
    (profile?.learningLevelPreference ?? profile?.currentSkillLevel ?? 'Beginner') === 'Advanced'
      ? 'Advanced'
      : (profile?.learningLevelPreference ?? profile?.currentSkillLevel ?? 'Beginner') === 'Intermediate'
        ? 'Intermediate'
        : 'Foundational';

  const [catalog, setCatalog] = useState<CoreMaterialOrStandardItem[]>([]);
  const [catalogError, setCatalogError] = useState<string | null>(null);
  const [showCrossDisciplinary, setShowCrossDisciplinary] = useState(false);
  const [difficulty, setDifficulty] = useState<'Foundational' | 'Intermediate' | 'Advanced'>(
    profileDifficulty
  );

  // Filter primary and cross-disciplinary topics strictly by selected difficulty level
  const levelPrimaryTopics = useMemo(() => {
    const maxRank = LEVEL_RANK[difficulty];
    const filtered = labCatalog.primaryTopics.filter(
      (t) => LEVEL_RANK[t.level ?? 'Foundational'] <= maxRank
    );
    return filtered.length > 0 ? filtered : labCatalog.primaryTopics.slice(0, 1);
  }, [labCatalog.primaryTopics, difficulty]);

  const levelCrossTopics = useMemo(() => {
    const maxRank = LEVEL_RANK[difficulty];
    return labCatalog.crossDisciplinaryTopics.filter(
      (t) => LEVEL_RANK[t.level ?? 'Foundational'] <= maxRank
    );
  }, [labCatalog.crossDisciplinaryTopics, difficulty]);

  const availableTopics = useMemo(
    () =>
      showCrossDisciplinary
        ? [...levelPrimaryTopics, ...levelCrossTopics]
        : levelPrimaryTopics,
    [levelPrimaryTopics, levelCrossTopics, showCrossDisciplinary]
  );

  const defaultTopicItem = levelPrimaryTopics[0] ?? labCatalog.primaryTopics[0];

  const [selectedTopicId, setSelectedTopicId] = useState<string>(defaultTopicItem.id);
  const [selectedItems, setSelectedItems] = useState<string[]>(defaultTopicItem.defaultMaterials);

  const [exercise, setExercise] = useState<CoreEngineeringLabExercise | null>(null);
  const [exerciseTitle, setExerciseTitle] = useState(defaultTopicItem.defaultTitle);
  const [labCategory, setLabCategory] = useState(defaultTopicItem.category);
  const [designSolution, setDesignSolution] = useState('');
  const [calculationsText, setCalculationsText] = useState('');

  const [diagramName, setDiagramName] = useState<string | null>(null);
  const [diagramBase64, setDiagramBase64] = useState<string | undefined>(undefined);
  const [diagramMimeType, setDiagramMimeType] = useState<
    'image/png' | 'image/jpeg' | 'image/webp' | undefined
  >(undefined);

  const [isGenerating, setIsGenerating] = useState(false);
  const [isEvaluating, setIsEvaluating] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [latestEvaluation, setLatestEvaluation] = useState<CoreEngineeringLabEvaluation | null>(null);

  const branchLabel =
    profile?.discipline?.trim() ||
    profile?.specialisation?.trim() ||
    getBranchDisplayName(profile?.engineeringBranch, profile?.customBranchName);

  // Sync difficulty whenever profile learning level updates
  useEffect(() => {
    setDifficulty(profileDifficulty);
  }, [profileDifficulty]);

  // Keep selected topic valid whenever discipline or difficulty changes
  useEffect(() => {
    const stillValid = availableTopics.some((t) => t.id === selectedTopicId);
    if (!stillValid && levelPrimaryTopics[0]) {
      const first = levelPrimaryTopics[0];
      setSelectedTopicId(first.id);
      setExerciseTitle(first.defaultTitle);
      setLabCategory(first.category);
      setSelectedItems(first.defaultMaterials);
      setExercise(null);
      setLatestEvaluation(null);
    }
  }, [labCatalog.disciplineKey, availableTopics, selectedTopicId, levelPrimaryTopics]);

  const loadCoreCatalog = () => {
    setCatalogError(null);
    fetchCoreLabCatalog()
      .then((res) => setCatalog(res.materialsAndStandards))
      .catch((err) => {
        setCatalogError(
          err instanceof Error
            ? `Unable to load lab standards catalog: ${err.message}`
            : 'Unable to load lab standards catalog.'
        );
      });
  };

  useEffect(() => {
    loadCoreCatalog();
  }, []);

  const activeTopicItem = useMemo(
    () =>
      availableTopics.find((item) => item.id === selectedTopicId) ??
      levelPrimaryTopics[0] ??
      labCatalog.primaryTopics[0],
    [availableTopics, selectedTopicId, levelPrimaryTopics, labCatalog.primaryTopics]
  );

  const filteredCatalog = useMemo(() => {
    if (showCrossDisciplinary) return catalog;
    const allowed = new Set(labCatalog.allowedMaterialDomains);
    const matching = catalog.filter((item) => allowed.has(item.domain));
    return matching.length > 0 ? matching : catalog;
  }, [catalog, labCatalog.allowedMaterialDomains, showCrossDisciplinary]);

  const handleSelectTopic = (topicId: string) => {
    setSelectedTopicId(topicId);
    const matched = availableTopics.find((t) => t.id === topicId);
    if (matched) {
      setExerciseTitle(matched.defaultTitle);
      setLabCategory(matched.category);
      setSelectedItems(matched.defaultMaterials);
    }
  };

  const toggleMaterial = (name: string) => {
    setSelectedItems((prev) =>
      prev.includes(name) ? prev.filter((item) => item !== name) : [...prev, name]
    );
  };

  const handleGenerateExercise = async () => {
    setErrorMsg(null);
    setIsGenerating(true);
    try {
      const res = await generateCoreLabExerciseViaAgent({
        engineeringBranch: profile?.engineeringBranch,
        customBranchName: profile?.customBranchName,
        discipline: profile?.discipline,
        specialisation: profile?.specialisation,
        academicCategory: profile?.academicCategory,
        targetCareerRole: targetCareerRole || undefined,
        topicFocus: `${activeTopicItem.label}: ${activeTopicItem.topic}`,
        difficulty,
      });
      onSyncAgentSession(res.session);
      setExercise(res.exercise);
      setExerciseTitle(res.exercise.title);
      setLabCategory(res.exercise.category);
      setLatestEvaluation(null);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Unable to generate practical lab exercise.'
      );
    } finally {
      setIsGenerating(false);
    }
  };

  const handleDiagramUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    setErrorMsg(null);
    const file = e.target.files?.[0];
    if (!file) return;
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
      setErrorMsg('Upload a PNG, JPEG, or WebP schematic, CAD, or diagram image.');
      return;
    }
    if (file.size > 4 * 1024 * 1024) {
      setErrorMsg('Diagram image must be under 4 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result ?? '');
      const base64 = dataUrl.includes(',') ? dataUrl.split(',')[1] : dataUrl;
      setDiagramName(file.name);
      setDiagramBase64(base64);
      setDiagramMimeType(file.type as 'image/png' | 'image/jpeg' | 'image/webp');
    };
    reader.readAsDataURL(file);
  };

  const handleEvaluate = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (designSolution.trim().length < 15) {
      setErrorMsg('Enter your technical design rationale, equations, or analysis (at least 15 characters).');
      return;
    }
    setIsEvaluating(true);
    try {
      const res = await evaluateCoreLabViaAgent({
        exerciseTitle: exerciseTitle.trim() || activeTopicItem.defaultTitle,
        labCategory: labCategory.trim() || activeTopicItem.category,
        engineeringBranch: profile?.engineeringBranch,
        customBranchName: profile?.customBranchName ?? profile?.discipline,
        selectedMaterialsOrStandards: selectedItems,
        designSolution: designSolution.trim(),
        calculationsOrMeasurements: calculationsText.trim() || undefined,
        diagramImageBase64: diagramBase64,
        diagramMimeType,
        skillsTested: exercise?.skillsTested,
      });
      onSyncAgentSession(res.session);
      setLatestEvaluation(res.evaluation);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Failed to evaluate practical lab submission.'
      );
    } finally {
      setIsEvaluating(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Honest Analytical Review Notice — Discipline Tailored */}
      <div className="sp-card p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <Wrench className="w-5 h-5 text-[#22D3EE] shrink-0 mt-0.5" />
          <div>
            <h2 className="font-display text-base font-bold text-[#F1F5F9]">
              {labCatalog.workspaceTitle} ({branchLabel})
            </h2>
            <p className="text-xs text-[#94A3B8] mt-0.5 leading-relaxed">
              {labCatalog.workspaceSubtitle}{' '}
              {targetCareerRole
                ? `Aligned with your saved target career: ${targetCareerRole}. `
                : ''}
              AI-assisted analytical review verifies equations, units, design constraints, and
              uploaded diagrams transparently (no external CAD/SPICE/FEA simulator is executed locally).
            </p>
          </div>
        </div>
        <span className="font-mono text-xs text-[#22D3EE] whitespace-nowrap">
          {coreLabSubmissions.length} evaluated lab{coreLabSubmissions.length === 1 ? '' : 's'}
        </span>
      </div>

      {/* Generator Controls */}
      <section className="sp-card p-6 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 flex-1">
            <div>
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <label className="block text-xs font-semibold text-[#CBD5E1]">
                  Discipline-Specific Lab Topic
                </label>
                {levelCrossTopics.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setShowCrossDisciplinary((prev) => !prev)}
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-[#22D3EE] hover:text-[#14B8A6] transition-colors cursor-pointer"
                  >
                    <Layers className="w-3 h-3" />
                    <span>
                      {showCrossDisciplinary
                        ? 'Hide Optional Cross-Disciplinary'
                        : 'Show Optional Cross-Disciplinary'}
                    </span>
                  </button>
                )}
              </div>
              <select
                value={selectedTopicId}
                onChange={(e) => handleSelectTopic(e.target.value)}
                className="sp-input w-full px-3 py-2 text-xs"
              >
                <optgroup label={`Recommended for ${branchLabel} (${difficulty})`}>
                  {levelPrimaryTopics.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.label}
                    </option>
                  ))}
                </optgroup>
                {showCrossDisciplinary && levelCrossTopics.length > 0 && (
                  <optgroup label={`Optional Cross-Disciplinary Labs (${difficulty})`}>
                    {levelCrossTopics.map((item) => (
                      <option key={item.id} value={item.id}>
                        [Optional · {item.domain}] {item.label}
                      </option>
                    ))}
                  </optgroup>
                )}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#CBD5E1] mb-1.5">
                Challenge Rigor
              </label>
              <select
                value={difficulty}
                onChange={(e) =>
                  setDifficulty(e.target.value as 'Foundational' | 'Intermediate' | 'Advanced')
                }
                className="sp-input w-full px-3 py-2 text-xs"
              >
                <option value="Foundational">Foundational</option>
                <option value="Intermediate">Intermediate</option>
                <option value="Advanced">Advanced</option>
              </select>
            </div>
          </div>

          <button
            type="button"
            disabled={isGenerating}
            onClick={() => void handleGenerateExercise()}
            className="sp-btn-primary px-4 py-2 text-xs whitespace-nowrap cursor-pointer disabled:opacity-50"
          >
            {isGenerating ? <Loader2 className="w-4 h-4 animate-spin" /> : <Bot className="w-4 h-4" />}
            <span>{isGenerating ? 'Generating Lab Challenge…' : 'Generate Practical Lab'}</span>
          </button>
        </div>

        <p className="text-[11px] text-[#94A3B8]">
          Topic focus: <span className="text-[#CBD5E1]">{activeTopicItem.topic}</span>
        </p>

        {catalogError && (
          <div className="p-3 rounded-[10px] bg-amber-950/50 border border-amber-400/40 flex flex-wrap items-center justify-between gap-2 text-xs text-amber-200">
            <span>{catalogError}</span>
            <button
              type="button"
              onClick={loadCoreCatalog}
              className="sp-btn-secondary px-2.5 py-1 text-[11px] cursor-pointer"
            >
              Retry Catalog
            </button>
          </div>
        )}

        {errorMsg && (
          <div className="p-3.5 rounded-[10px] bg-red-950/60 border border-red-400/40 flex flex-wrap items-center justify-between gap-2 text-xs text-red-200">
            <div className="flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 text-red-300" />
              <span>{errorMsg}</span>
            </div>
            <button
              type="button"
              disabled={isGenerating}
              onClick={() => void handleGenerateExercise()}
              className="sp-btn-secondary px-3 py-1 text-xs cursor-pointer disabled:opacity-50"
            >
              Retry
            </button>
          </div>
        )}

        {exercise && (
          <div className="mt-4 p-5 rounded-[14px] bg-[#0B1A2E]/85 border border-[#1E3A5F] space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-semibold text-[#22D3EE]">
                {exercise.category} · {exercise.difficulty}
              </span>
              <span className="font-mono text-[#94A3B8]">{exercise.engineeringBranch}</span>
            </div>
            <h3 className="font-display text-lg font-bold text-[#F1F5F9]">{exercise.title}</h3>
            <p className="text-xs text-[#CBD5E1] leading-relaxed">{exercise.scenario}</p>

            <div className="p-3.5 rounded-[10px] bg-[#071322] border border-[#1E3A5F] text-[#F1F5F9] font-mono text-xs leading-relaxed whitespace-pre-wrap">
              {exercise.problemParametersAndGivenData}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-1 text-xs">
              <div>
                <p className="font-semibold text-[#F1F5F9]">Expected Deliverables</p>
                <p className="mt-1 text-[#94A3B8] leading-relaxed">{exercise.expectedDeliverables}</p>
              </div>
              <div>
                <p className="font-semibold text-[#F1F5F9]">Relevant Equations / Standards</p>
                <ul className="mt-1 space-y-1 text-[#94A3B8] list-disc list-inside">
                  {exercise.standardsOrEquationsHint.map((h) => (
                    <li key={h}>{h}</li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        )}
      </section>

      {/* Standards / Substrates Selector + Submission Form */}
      <form onSubmit={handleEvaluate} className="sp-card p-6 space-y-5">
        <div>
          <h3 className="font-display text-base font-bold text-[#F1F5F9]">
            Submit Design Specifications, Calculations & Optional Diagram
          </h3>
          <p className="text-xs text-[#94A3B8] mt-0.5">
            Select applicable standards or substrates for your discipline, show step-by-step
            derivations with units, and receive analytical review and skill verification.
          </p>
        </div>

        {filteredCatalog.length > 0 && (
          <div>
            <p className="text-xs font-semibold text-[#CBD5E1] mb-2">
              Relevant Standards, Substrates & Reference Specs ({selectedItems.length} selected)
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
              {filteredCatalog.map((item) => {
                const active = selectedItems.includes(item.name);
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => toggleMaterial(item.name)}
                    className={`text-left p-2.5 rounded-[10px] border text-xs transition-all duration-200 cursor-pointer ${
                      active
                        ? 'border-[#14B8A6] bg-[#14B8A6]/12 text-[#F1F5F9]'
                        : 'border-[#1E3A5F] bg-[#0B1A2E]/75 hover:border-[#14B8A6]/50 text-[#CBD5E1]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <p className="font-semibold truncate">{item.name}</p>
                      <span className="text-[10px] font-mono text-[#22D3EE] shrink-0">
                        {item.domain}
                      </span>
                    </div>
                    <p className="text-[11px] text-[#94A3B8] truncate mt-0.5">{item.spec}</p>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-[#CBD5E1] mb-1.5">
              Lab Challenge Title
            </label>
            <input
              type="text"
              value={exerciseTitle}
              onChange={(e) => setExerciseTitle(e.target.value)}
              className="sp-input w-full px-3 py-2 text-xs"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#CBD5E1] mb-1.5">
              Lab Category
            </label>
            <input
              type="text"
              value={labCategory}
              onChange={(e) => setLabCategory(e.target.value)}
              className="sp-input w-full px-3 py-2 text-xs"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-[#CBD5E1] mb-1.5">
            Design Solution, Equations & Technical Justification
          </label>
          <textarea
            rows={6}
            value={designSolution}
            onChange={(e) => setDesignSolution(e.target.value)}
            placeholder={
              labCatalog.disciplineKey === 'ece'
                ? 'e.g., Non-inverting op-amp stage: Av = 1 + Rf/R1 = 1 + 47k/10k = 5.7 V/V. Anti-aliasing RC LPF with R = 10k, C = 10nF -> fc = 1/(2*pi*R*C) = 1.59 kHz. Checked phase margin and 3.3V rail headroom...'
                : 'Show your step-by-step equations, design parameters, units, constraints, and verification calculations...'
            }
            className="w-full p-3 text-xs font-mono rounded-[10px] bg-[#071322] border border-[#1E3A5F] text-[#F1F5F9] placeholder-[#94A3B8]/60 focus:outline-none focus:border-[#14B8A6] focus:ring-2 focus:ring-[#14B8A6]/30"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-[#CBD5E1] mb-1.5">
            Optional Simulation / Measurement / Test Bench Data
          </label>
          <textarea
            rows={3}
            value={calculationsText}
            onChange={(e) => setCalculationsText(e.target.value)}
            placeholder="Optional: paste SPICE/Verilog/MATLAB/bench output measurements or verification checks."
            className="sp-input w-full p-3 text-xs font-mono"
          />
        </div>

        {/* Optional Diagram Upload */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div className="flex items-center gap-3">
            <label className="sp-btn-secondary px-3.5 py-2 text-xs cursor-pointer">
              <Upload className="w-3.5 h-3.5 text-[#22D3EE]" />
              <span>Attach Schematic / Diagram (PNG/JPEG/WebP)</span>
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={handleDiagramUpload}
                className="hidden"
              />
            </label>
            {diagramName && (
              <span className="inline-flex items-center gap-1.5 text-xs text-[#F5B942] font-medium">
                <FileCheck2 className="w-3.5 h-3.5" />
                <span>{diagramName}</span>
                <button
                  type="button"
                  onClick={() => {
                    setDiagramName(null);
                    setDiagramBase64(undefined);
                    setDiagramMimeType(undefined);
                  }}
                  className="text-[#94A3B8] hover:text-[#F1F5F9] cursor-pointer"
                  aria-label="Remove diagram"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </span>
            )}
          </div>

          <button
            type="submit"
            disabled={isEvaluating}
            className="sp-btn-primary px-5 py-2.5 text-xs disabled:opacity-50 cursor-pointer"
          >
            {isEvaluating ? <Loader2 className="w-4 h-4 animate-spin" /> : <ShieldCheck className="w-4 h-4" />}
            <span>{isEvaluating ? 'Evaluating Design & Units…' : 'Evaluate Practical Lab'}</span>
          </button>
        </div>

        {errorMsg && (
          <div className="p-3 rounded-[10px] bg-red-950/60 border border-red-400/40 flex items-center gap-2 text-xs text-red-200">
            <AlertCircle className="w-4 h-4 shrink-0 text-red-300" />
            <span>{errorMsg}</span>
          </div>
        )}
      </form>

      {/* Evaluation Output */}
      {latestEvaluation && (
        <section className="sp-card p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[#1E3A5F]">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[#14B8A6]">
                Analytical Technical Audit
              </p>
              <h3 className="font-display text-xl font-bold text-[#F1F5F9] tabular-nums mt-0.5">
                Score: {latestEvaluation.overallScore}/100 ·{' '}
                <span className={latestEvaluation.passedVerificationBar ? 'text-[#F5B942]' : 'text-[#22D3EE]'}>
                  {latestEvaluation.passedVerificationBar ? 'Verified Competency' : 'Revisions Needed'}
                </span>
              </h3>
            </div>
            <div className="inline-flex items-center gap-1.5 text-xs text-[#94A3B8]">
              {latestEvaluation.passedVerificationBar ? (
                <CheckCircle2 className="w-4 h-4 text-[#F5B942]" />
              ) : (
                <AlertTriangle className="w-4 h-4 text-[#22D3EE]" />
              )}
              <span>{latestEvaluation.detectedErrors.length} technical issue(s) detected</span>
            </div>
          </div>

          <div className="p-3.5 rounded-[12px] bg-[#0B1A2E]/80 border border-[#1E3A5F] flex items-start gap-2.5 text-xs text-[#CBD5E1]">
            <Info className="w-4 h-4 text-[#22D3EE] shrink-0 mt-0.5" />
            <span>{latestEvaluation.simulationEngineDisclaimer}</span>
          </div>

          <p className="text-xs text-[#CBD5E1] leading-relaxed">{latestEvaluation.engineeringAnalysis}</p>

          {latestEvaluation.detectedErrors.length > 0 && (
            <div className="space-y-2.5">
              <h4 className="font-display text-sm font-bold text-[#F1F5F9]">
                Detected Issues & Root Causes
              </h4>
              <div className="divide-y divide-[#1E3A5F] border border-[#F5B942]/35 rounded-[12px] bg-[#0B1A2E]/85">
                {latestEvaluation.detectedErrors.map((err, idx) => (
                  <div key={`${err.issue}-${idx}`} className="p-3.5 text-xs space-y-1">
                    <p className="font-semibold text-[#F5B942]">{err.issue}</p>
                    <p className="text-[#94A3B8]">
                      <span className="font-semibold text-[#CBD5E1]">Root cause:</span> {err.rootCause}
                    </p>
                    <p className="text-[#14B8A6]">
                      <span className="font-semibold">Recommended fix:</span> {err.recommendedFix}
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
                <p className="text-xs text-[#94A3B8]">{r.criterion}</p>
                <p className="mt-1 font-mono text-lg font-bold text-[#F1F5F9] tabular-nums">
                  {r.score}/100
                </p>
                <p className="mt-1 text-[11px] text-[#94A3B8] leading-snug">{r.notes}</p>
              </div>
            ))}
          </div>

          <p className="text-xs text-[#CBD5E1] leading-relaxed pt-2 border-t border-[#1E3A5F]">
            <strong className="text-[#F1F5F9]">Mentor Feedback: </strong>
            {latestEvaluation.evaluatorFeedback}
          </p>
        </section>
      )}

      {/* Persisted Core Lab History */}
      {coreLabSubmissions.length > 0 && (
        <section className="sp-card p-5">
          <h3 className="font-display text-sm font-bold text-[#F1F5F9]">
            Persisted Practical Lab Submissions ({coreLabSubmissions.length})
          </h3>
          <div className="mt-3 divide-y divide-[#1E3A5F] text-xs">
            {coreLabSubmissions.slice(0, 5).map((sub) => (
              <div key={sub.id} className="py-2.5 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="font-semibold text-[#F1F5F9]">{sub.exerciseTitle}</p>
                  <p className="text-[#94A3B8] mt-0.5">
                    {sub.labCategory} · {sub.engineeringBranch.toUpperCase()}
                  </p>
                </div>
                <span className="font-mono font-semibold text-[#CBD5E1] tabular-nums">
                  {sub.evaluation.overallScore}/100 ·{' '}
                  <span
                    className={
                      sub.evaluation.passedVerificationBar ? 'text-[#F5B942]' : 'text-[#22D3EE]'
                    }
                  >
                    {sub.evaluation.passedVerificationBar ? 'Verified' : 'Needs Revision'}
                  </span>{' '}
                  · {new Date(sub.evaluatedAt).toLocaleDateString()}
                </span>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
