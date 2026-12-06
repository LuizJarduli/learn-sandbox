# Learn Sandbox

A local-first personal engineering study studio that pairs Duolingo-style roadmap pacing with split-pane interactive playgrounds, self-contained in-app reference sheets, and agent-driven source notebooks.

## Learner Profile & Self-Contained Philosophy

Learn Sandbox is built for a **busy, hands-on engineer** who learns by typing code, discovering APIs through IDE muscle-memory (`.`, autocomplete, hover docs, inline diagnostics), and consulting quick examples without leaving the workspace. Clicking out to external documentation tabs invites procrastination and breaks flow, so **every Lesson must be 100% self-contained with zero external-link homework**:
- **Core Lesson prose** stays crisp and focused on mental models, production gotchas, and the immediate task.
- **Deeper official-doc material** (method signatures, parameter tables, Bicep resource schemas, LINQ/ASP.NET overloads, and copy-pasteable snippets) lives inside in-app **Reference Sheets** via the **Lesson | Docs & Reference** tab and a **Centered Reference Modal**.
- External `docLinks` in `lesson.yaml` serve strictly as optional source provenance metadata, never as required reading pushed to the learner.

## Language

### Curriculum Structure

**Track**:
A complete learning roadmap for one technical ecosystem (such as `.NET` or `Azure`), spanning from foundational concepts to architect-level mastery.
_Avoid_: Course, Path, Curriculum

**Tier**:
A mastery band within a Track (`Foundations`, `Practitioner`, or `Architect`), optionally aligned with certification milestones such as `AZ-900`, `AZ-204`, and `AZ-305`.
_Avoid_: Level, Stage, Difficulty

**Unit**:
A thematic cluster of Lessons inside a Tier that culminates in a Mini-Lab and a Checkpoint Exam.
_Avoid_: Module, Chapter, Section

### Learning Activities

**Lesson**:
A 5–15 minute study node inside a Unit combining concise bilingual prose, an in-app **Reference Sheet**, and one interactive drill or code exercise.
_Avoid_: Step, Card

**Reference Sheet**:
A bilingual (`en` and `pt-br`) in-app official-doc digest (`reference.en.md` and `reference.pt-br.md`) attached to a Lesson and displayed in the **Docs & Reference** tab or **Centered Reference Modal** with copy-pasteable API signatures, syntax tables, and examples so the learner never leaves the studio.
_Avoid_: External Link, Cheat Sheet PDF

**Mini-Lab**:
A multi-file, split-pane hands-on coding or infrastructure-as-code challenge at the end of a Unit verified by real local checks.
_Avoid_: Project, Sandbox, Tutorial

**Checkpoint Exam**:
A mastery gate at the end of a Unit combining scenario questions and a live code or configuration fix (with a >=80% pass threshold) that unlocks the next Unit or lets a learner Test Out.
_Avoid_: Quiz, Test, Assessment

**Spaced Review**:
A recurring set of weak concepts recorded from missed Lesson drills and Checkpoint Exams, surfaced as short daily refresher exercises.
_Avoid_: Queue, Mistakes, Revision

### Knowledge & Expansion

**Source**:
A study artifact stored inside a Track (such as a documentation URL, syllabus, markdown note, or PDF) that grounds Lessons and fuels roadmap expansion.
_Avoid_: Attachment, Document, Reference

**Notebook**:
The per-Track collection of Sources and their citations across Lessons, used to expand or refine the Track.
_Avoid_: Library, Knowledge Base

**Expansion Draft**:
A staged set of candidate Units or Lessons generated from a Track's Notebook and Spaced Review gaps, held for automated validation and explicit approval before merging into the Track.
_Avoid_: Generation, Patch, Output
