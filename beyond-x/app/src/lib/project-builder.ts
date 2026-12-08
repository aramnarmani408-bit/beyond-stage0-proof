// app/src/lib/project-builder.ts
// Batch 1 (JD40): Project-Based Builder.
//
// A project is a complete multi-file manifest with versions, not one
// HTML file. Generation goes through the gateway capability route
// POST /projects/generate (additive route — the frontend alone does
// not activate a Lovable-level builder until the server route exists).
// Every generated project is validated BEFORE it is recorded; file
// counts and sizes are bounded for the Galaxy A10 (localStorage).

import { capCall, NeedsClarificationError } from './cap-core'
import { mergeFiles } from './project-versions'

export { NeedsClarificationError }

/** R-5: fold a clarification round into one prompt — the original
 *  request verbatim, the gateway's questions, then the user's answer
 *  — so the resumed generation keeps the full context. Pure helper
 *  (unit-tested in tests-r5). */
export function combineClarificationPrompt(
  original: string,
  questions: string[],
  answer: string,
): string {
  const qs = questions.map((q, i) => `${i + 1}. ${q}`).join('\n')
  return `${original}\n\nد وضاحت پوښتنې:\n${qs}\n\nد کارونکي ځواب:\n${answer}`
}

import {
  createRecord,
  getRecord,
  manifestHash,
  saveRecord,
  snap,
  type ProjectRecord,
  type ProjectManifest,
  type ProjectFile,
} from './project-record'

export interface ProjectGenerationRequest {
  prompt: string
  projectId?: string
  projectVersion?: number
  requirements: string[]
  existingFiles: ProjectFile[]
  framework?: 'react' | 'html' | 'none'
}

export interface GeneratedProject {
  name: string
  type: 'app' | 'website' | 'code'
  framework: 'html' | 'react' | 'none'
  language: string
  toolchain: string
  files: ProjectFile[]
  dependencies: string[]
  scripts: Record<string, string>
  targets: string[]
}

export interface ProjectGenerationResult {
  project: GeneratedProject
  summary: string
  changedFiles: string[]
  questions: string[]
}

const MAX_FILES = 80
const MAX_FILE_SIZE = 100_000
const MAX_PROJECT_SIZE = 500_000

function validPath(path: string): boolean {
  if (!path || path.length > 180) return false

  if (
    path.startsWith('/') ||
    path.includes('\\') ||
    path.includes('..') ||
    path.includes('\0') ||
    /^[a-z]+:/i.test(path)
  ) {
    return false
  }

  return /^[a-zA-Z0-9._/@-]+$/.test(path)
}

function validateProject(project: GeneratedProject): GeneratedProject {
  if (!project || !Array.isArray(project.files)) {
    throw new Error('Invalid project response')
  }

  if (project.files.length === 0 || project.files.length > MAX_FILES) {
    throw new Error('Invalid project file count')
  }

  const seen = new Set<string>()
  let total = 0

  const files = project.files.map((file) => {
    if (
      !file ||
      typeof file.path !== 'string' ||
      typeof file.content !== 'string' ||
      !validPath(file.path)
    ) {
      throw new Error('Invalid project file')
    }

    if (seen.has(file.path)) {
      throw new Error('Duplicate project file: ' + file.path)
    }

    seen.add(file.path)

    const size = new TextEncoder().encode(file.content).length

    if (size > MAX_FILE_SIZE) {
      throw new Error('File too large: ' + file.path)
    }

    total += size

    if (total > MAX_PROJECT_SIZE) {
      throw new Error('Project exceeds size limit')
    }

    return {
      path: file.path,
      content: file.content,
    }
  })

  if (!['app', 'website', 'code'].includes(project.type)) {
    throw new Error('Unsupported project type')
  }

  if (!['html', 'react', 'none'].includes(project.framework)) {
    throw new Error('Unsupported framework')
  }

  return {
    ...project,
    files,
    dependencies: Array.isArray(project.dependencies)
      ? project.dependencies.slice(0, 50)
      : [],
    scripts:
      project.scripts && typeof project.scripts === 'object'
        ? project.scripts
        : {},
    targets: Array.isArray(project.targets)
      ? project.targets.slice(0, 10)
      : [],
  }
}

function createProjectSnapshot(
  record: ProjectRecord,
  project: GeneratedProject,
): ProjectManifest {
  return {
    ...record.manifest,
    name: project.name.slice(0, 60),
    type: project.type,
    framework: project.framework,
    language: project.language,
    toolchain: project.toolchain,
    // R-3 rules 2+3: update only the files this generation specified;
    // existing files it did not mention are preserved, never treated
    // as deleted. (For a brand-new record there are none to preserve.)
    files: mergeFiles(record.manifest.files, project.files),
    dependencies: project.dependencies,
    scripts: project.scripts,
    targets: project.targets,
    version: record.manifest.version + 1,
  }
}

/**
 * Generate a complete project through the gateway.
 *
 * R-3 rule 1: updating an existing project REQUIRES its explicit
 * `projectId` — that project's manifest is loaded by id and only its
 * specified files are updated. The global `beyondx-active-project`
 * pointer is never consulted for a write. Omitting `projectId`
 * explicitly means "create a new project"; a `projectId` that does
 * not exist is an error, never a fallback to the active project.
 * The named project's files and requirements are sent along, so a
 * follow-up change keeps the previous work and lands as a new
 * version snapshot (newest 30 kept).
 *
 * The server route /projects/generate must be deployed as an additive
 * capability route; until then this throws the gateway's error
 * (NotFound on 404) — never a fake success.
 */
export async function generateProject(
  prompt: string,
  options?: {
    /** Explicit project to update. Omit only to create a new one. */
    projectId?: string
    framework?: 'react' | 'html' | 'none'
  },
): Promise<{
  record: ProjectRecord
  result: ProjectGenerationResult
  truncatedFiles: number
}> {
  const text = prompt.trim()

  if (!text) {
    throw new Error('Project prompt is empty')
  }

  const record = options?.projectId ? getRecord(options.projectId) : null
  if (options?.projectId && !record) {
    throw new Error('Project not found: ' + options.projectId)
  }
  // R-3 rule 5: remember the exact revision this generation is based
  // on; if the manifest moves while the gateway call is in flight,
  // refuse to overwrite the newer change (checked below).
  const baseHash = record ? manifestHash(record.manifest) : null

  const previousFiles = record?.manifest.files ?? []
  const previousRequirements = record?.requirements ?? []

  const request: ProjectGenerationRequest = {
    prompt: text,
    projectId: record?.manifest.projectId,
    projectVersion: record?.manifest.version,
    requirements: previousRequirements,
    existingFiles: previousFiles,
    framework: options?.framework,
  }

  // R-5: a 409 needs_clarification throws NeedsClarificationError
  // here and propagates unchanged. No record is created or modified
  // on clarification — createRecord/saveRecord only run after a
  // successful, validated generation below.
  const raw = await capCall<ProjectGenerationResult>(
    'POST',
    '/projects/generate',
    request,
  )

  const validated = validateProject(raw.project)

  // Workspace Prototype v1 — file-cap reconcile: validateProject allows
  // 80 files, but project-versions.validateFiles() (what recordFiles
  // enforces, and what localStorage on the A10 can hold) caps at 20.
  // The GOVERNING cap is 20: keep the first 20 files and report how
  // many were dropped, so a generated project can never pass
  // generation and then fail recording. Never silently keep all 80.
  const truncatedFiles = validated.files.length > 20 ? validated.files.length - 20 : 0
  const project =
    truncatedFiles > 0
      ? { ...validated, files: validated.files.slice(0, 20) }
      : validated

  // R-3 rule 5: re-load the named project and verify nobody changed
  // it during generation. A changed revision is a conflict to report,
  // never something to silently overwrite.
  let base = record
  if (record && baseHash !== null) {
    const fresh = getRecord(record.manifest.projectId)
    if (!fresh || manifestHash(fresh.manifest) !== baseHash) {
      throw new Error(
        'Project changed during generation (revision conflict) — nothing was overwritten. Reopen the project and try again.',
      )
    }
    base = fresh
  }

  const rec =
    base ??
    createRecord(project.name, project.type, text, project.language)

  // The merged manifest must still fit the governing 20-file cap.
  // Exceeding it is reported, never "fixed" by dropping files the
  // operation was not asked to delete (R-3 rules 2+3).
  if (mergeFiles(rec.manifest.files, project.files).length > 20) {
    throw new Error(
      'Generated files would exceed the 20-file project limit when merged with the existing files — nothing was overwritten.',
    )
  }

  // Capture the prior manifest BEFORE replacing it (rule 5 below).
  const priorManifest = base ? snap(base.manifest) : null
  const manifest = createProjectSnapshot(rec, project)

  rec.manifest = manifest
  rec.requirements = [...rec.requirements, text.slice(0, 500)].slice(-50)

  rec.workState = 'reviewing'

  rec.activity.push({
    at: Date.now(),
    text: `نسخه ${manifest.version} جوړه شوه`,
  })

  // R-3 rule 5: the prior manifest must be in versions[] before it is
  // replaced (normally the last snapshot already is the prior one).
  const lastSnap = rec.versions[rec.versions.length - 1]
  if (
    priorManifest &&
    priorManifest.files.length &&
    (!lastSnap ||
      lastSnap.version !== priorManifest.version ||
      manifestHash(lastSnap) !== manifestHash(priorManifest))
  ) {
    rec.versions.push(snap(priorManifest))
  }
  rec.versions.push(snap(manifest))

  // Preserve the newest 30 snapshots.
  rec.versions = rec.versions.slice(-30)

  saveRecord(rec)

  return {
    record: rec,
    result: raw,
    /** Workspace Prototype v1: files dropped by the governing 20-file
     *  cap (0 = nothing dropped). The UI must say so plainly. */
    truncatedFiles,
  }
}
