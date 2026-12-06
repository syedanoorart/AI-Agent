"""
Adaptive 90-Day Roadmap Generation & Progress-Preservation Service (FastAPI)

Uses the student's actual profile, degree/specialization, target career,
verified & self-reported skills, assessment results, skill gaps, and existing
completed/in-progress tasks to produce a grounded, deduplicated 90-day roadmap.
"""

from __future__ import annotations

import re
from typing import Any, Dict, List, Optional, Tuple

from pydantic import BaseModel, Field

from services.ai_provider import generate_structured_json_with_fallback


class StudentProfilePayload(BaseModel):
    fullName: Optional[str] = None
    academicCategory: Optional[str] = None
    degree: Optional[str] = None
    discipline: Optional[str] = None
    specialisation: Optional[str] = None
    engineeringBranch: Optional[str] = None
    graduationStatus: Optional[str] = None
    targetCareerRole: str = Field(..., min_length=2, max_length=160)
    currentSkillLevel: Optional[str] = "Beginner"
    weeklyStudyHours: Optional[int] = 10
    careerGoals: Optional[str] = None
    learningInterests: List[str] = Field(default_factory=list)


class VerifiedSkillItem(BaseModel):
    skill: str
    score: float


class AssessmentResultItem(BaseModel):
    title: str
    percentage: float
    weaknesses: List[str] = Field(default_factory=list)
    completedAt: str = ""


class SkillGapItemPayload(BaseModel):
    skill: str
    priority: str = "High"
    gapScore: Optional[float] = None


class TaskReferencePayload(BaseModel):
    id: str
    title: str
    skillFocus: str = ""
    phaseId: str = "phase-1"
    status: str = "verified"


class EvidenceSummaryPayload(BaseModel):
    taskId: str
    title: str
    verdict: str
    score: Optional[float] = None


class ExistingTaskPayload(BaseModel):
    id: str
    title: str
    type: str = "Lab"
    skillFocus: str = "Core Skill"
    estimatedHours: str = "4h"
    status: str = "not_started"
    completed: bool = False


class ExistingPhasePayload(BaseModel):
    id: str
    dayRange: str
    title: str
    focusSummary: str = ""
    milestoneTitle: str = ""
    milestoneOutcome: str = ""
    tasks: List[ExistingTaskPayload] = Field(default_factory=list)


class RoadmapAdaptRequest(BaseModel):
    studentId: str = "student"
    profile: StudentProfilePayload
    selfReportedSkills: List[str] = Field(default_factory=list)
    verifiedSkills: List[VerifiedSkillItem] = Field(default_factory=list)
    assessmentResults: List[AssessmentResultItem] = Field(default_factory=list)
    skillGaps: List[SkillGapItemPayload] = Field(default_factory=list)
    completedOrVerifiedTasks: List[TaskReferencePayload] = Field(default_factory=list)
    inProgressTasks: List[TaskReferencePayload] = Field(default_factory=list)
    submittedEvidenceSummaries: List[EvidenceSummaryPayload] = Field(default_factory=list)
    existingPhases: List[ExistingPhasePayload] = Field(default_factory=list)
    userNotes: Optional[str] = None
    bypassCache: bool = False


ALLOWED_TASK_TYPES = {"Concept", "Lab", "Project Build", "Verification"}


def _normalize_title_key(title: str) -> str:
    return re.sub(r"[^a-z0-9]+", " ", title.lower()).strip()


def _build_adaptation_prompt(req: RoadmapAdaptRequest) -> str:
    verified_str = (
        ", ".join(f"{s.skill} ({round(s.score)}%)" for s in req.verifiedSkills)
        if req.verifiedSkills
        else "None verified yet — prioritize foundational proof tasks"
    )
    self_reported_str = ", ".join(req.selfReportedSkills) if req.selfReportedSkills else "None listed"
    gaps_str = (
        ", ".join(f"{g.skill} [{g.priority}]" for g in req.skillGaps)
        if req.skillGaps
        else "Derive top critical skill gaps for the target career"
    )
    assessments_str = (
        "\n".join(
            f"- {a.title}: {round(a.percentage)}% (Weaknesses: {', '.join(a.weaknesses) or 'None'})"
            for a in req.assessmentResults[:5]
        )
        if req.assessmentResults
        else "No practical assessments completed yet."
    )
    verified_tasks_str = (
        "\n".join(f"[{t.phaseId}] {t.title} ({t.skillFocus})" for t in req.completedOrVerifiedTasks)
        if req.completedOrVerifiedTasks
        else "None"
    )
    in_progress_str = (
        "\n".join(f"[{t.phaseId}] {t.title} ({t.status})" for t in req.inProgressTasks)
        if req.inProgressTasks
        else "None"
    )

    discipline_label = " · ".join(
        p for p in [req.profile.discipline, req.profile.specialisation] if p
    ) or (req.profile.engineeringBranch or "General")

    lines = [
        "Generate an adapted, evidence-grounded 90-day learning roadmap (3 phases: Days 1-30, Days 31-60, Days 61-90).",
        "",
        "=== STUDENT PROFILE ===",
        f"Target Career Role: {req.profile.targetCareerRole}",
        f"Academic Category: {req.profile.academicCategory or 'Engineering'}",
        f"Degree: {req.profile.degree or 'Undergraduate'}",
        f"Discipline / Specialisation: {discipline_label}",
        f"Graduation Status: {req.profile.graduationStatus or 'Student'}",
        f"Current Skill Level: {req.profile.currentSkillLevel or 'Beginner'}",
        f"Weekly Study Hours: {req.profile.weeklyStudyHours or 10} hrs/week",
        f"Learning Interests: {', '.join(req.profile.learningInterests) or 'Aligned with target career'}",
    ]
    if req.profile.careerGoals:
        lines.append(f"Career Goals: {req.profile.careerGoals}")
    if req.userNotes:
        lines.append(f"Student Notes: {req.userNotes}")

    lines.extend(
        [
            "",
            "=== SKILL & EVIDENCE STATE ===",
            f"Verified Skills: {verified_str}",
            f"Self-Reported Skills (UNASSESSED — do NOT assume mastery): {self_reported_str}",
            f"Priority Skill Gaps: {gaps_str}",
            "Recent Assessments:",
            assessments_str,
            "",
            "=== ALREADY VERIFIED OR IN-PROGRESS TASKS (DO NOT DUPLICATE) ===",
            "Verified:",
            verified_tasks_str,
            "In-Progress / Submitted:",
            in_progress_str,
            "",
            "=== STRICT OUTPUT REQUIREMENTS ===",
            f'1. Every phase, task, and milestone MUST directly serve "{req.profile.targetCareerRole}" and "{discipline_label}".',
            "2. Do NOT duplicate tasks already listed under Verified or In-Progress above.",
            '3. Each phase must have 3-4 concrete, verifiable tasks typed as "Concept", "Lab", "Project Build", or "Verification".',
            "4. Return STRICT JSON matching:",
            '{ "adaptationSummary": string, "whyChangesWereMade": string[], "weeklyHoursTarget": number, "phases": [{ "id": "phase-1"|"phase-2"|"phase-3", "dayRange": string, "title": string, "focusSummary": string, "milestoneTitle": string, "milestoneOutcome": string, "tasks": [{ "id": string, "title": string, "type": "Concept"|"Lab"|"Project Build"|"Verification", "estimatedHours": string, "skillFocus": string }] }] }',
        ]
    )
    return "\n".join(lines)


def _normalize_and_deduplicate_roadmap(
    raw: Dict[str, Any], req: RoadmapAdaptRequest
) -> Dict[str, Any]:
    seen_titles = {
        _normalize_title_key(t.title)
        for t in (*req.completedOrVerifiedTasks, *req.inProgressTasks)
        if t.title
    }
    seen_ids = {t.id for t in (*req.completedOrVerifiedTasks, *req.inProgressTasks) if t.id}

    raw_phases = raw.get("phases") if isinstance(raw.get("phases"), list) else []
    default_ranges = ["Days 1–30", "Days 31–60", "Days 61–90"]
    phases: List[Dict[str, Any]] = []

    for idx, p in enumerate(raw_phases[:3]):
        if not isinstance(p, dict):
            continue
        raw_tasks = p.get("tasks") if isinstance(p.get("tasks"), list) else []
        cleaned_tasks: List[Dict[str, Any]] = []
        for t_idx, t in enumerate(raw_tasks):
            if not isinstance(t, dict):
                continue
            title = str(t.get("title") or "").strip()
            if not title:
                continue
            key = _normalize_title_key(title)
            tid = str(t.get("id") or f"p{idx + 1}-adapt-{t_idx + 1}").strip()
            if key in seen_titles or tid in seen_ids:
                continue
            seen_titles.add(key)
            seen_ids.add(tid)
            t_type = str(t.get("type") or "Lab").strip()
            cleaned_tasks.append(
                {
                    "id": tid,
                    "title": title[:260],
                    "type": t_type if t_type in ALLOWED_TASK_TYPES else "Lab",
                    "estimatedHours": str(t.get("estimatedHours") or "4h")[:60],
                    "skillFocus": str(t.get("skillFocus") or req.profile.targetCareerRole)[:120],
                }
            )

        phases.append(
            {
                "id": str(p.get("id") or f"phase-{idx + 1}")[:80],
                "dayRange": str(p.get("dayRange") or default_ranges[idx])[:60],
                "title": str(p.get("title") or f"Phase {idx + 1}")[:200],
                "focusSummary": str(p.get("focusSummary") or "")[:600],
                "milestoneTitle": str(p.get("milestoneTitle") or f"Phase {idx + 1} Milestone")[:200],
                "milestoneOutcome": str(p.get("milestoneOutcome") or "")[:600],
                "tasks": cleaned_tasks,
            }
        )

    why_list = raw.get("whyChangesWereMade")
    if not isinstance(why_list, list) or not why_list:
        why_list = [f"Aligned 90-day roadmap with target career: {req.profile.targetCareerRole}."]

    hours = raw.get("weeklyHoursTarget")
    try:
        weekly_hours = max(4, min(40, int(hours)))
    except (TypeError, ValueError):
        weekly_hours = max(4, min(40, int(req.profile.weeklyStudyHours or 10)))

    return {
        "adaptationSummary": str(
            raw.get("adaptationSummary")
            or f"Adapted 90-day roadmap for {req.profile.targetCareerRole}."
        )[:1200],
        "whyChangesWereMade": [str(item)[:300] for item in why_list[:8]],
        "weeklyHoursTarget": weekly_hours,
        "phases": phases,
    }


async def adapt_student_roadmap(
    req: RoadmapAdaptRequest,
) -> Tuple[Dict[str, Any], str, bool]:
    system_instruction = (
        "You are SkillPilot Adaptive Roadmap Architect. Return ONLY valid JSON with "
        "3 phases tailored strictly to the student's actual discipline, target career, "
        "verified evidence, and skill gaps."
    )
    user_prompt = _build_adaptation_prompt(req)
    cache_payload = req.model_dump(exclude={"bypassCache"})

    raw_data, provider_used, cached = await generate_structured_json_with_fallback(
        cache_payload=cache_payload,
        system_instruction=system_instruction,
        user_prompt=user_prompt,
        bypass_cache=req.bypassCache,
    )
    roadmap = _normalize_and_deduplicate_roadmap(raw_data, req)
    return roadmap, provider_used, cached
