// app/src/lib/project-builder.ts
// Batch 1 (JD40): Project-Based Builder.
//
// A project is a complete multi-file manifest with versions, not one
// HTML file. Generation goes through the gateway capability route
// POST /projects/generate (additive route — the frontend alone does
// not activate a Lovable-level builder until the server route exists).
// Every generated project is validated BEFORE it is recorded; file
// counts and sizes are bounded for the Galaxy A10 (localStorage).

import { capCall } from './cap-core'

import {
  createRecord,
  getActiveProject,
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
    files: project.files,
    dependencies: project.dependencies,
    scripts: project.scripts,
    targets: project.targets,
    version: record.manifest.version + 1,
  }
}

/**
 * Generate a complete project through the gateway.
 *
 * First call: creates a new project record. With
 * `continueProject: true` the active project's files and requirements
 * are sent along, so a follow-up change keeps the previous work and
 * lands as a new version snapshot (newest 30 kept).
 *
 * The server route /projects/generate must be deployed as an additive
 * capability route; until then this throws the gateway's error
 * (NotFound on 404) — never a fake success.
 */
export async function generateProject(
  prompt: string,
  options?: {
    continueProject?: boolean
    framework?: 'react' | 'html' | 'none'
  },
): Promise<{
  record: ProjectRecord
  result: ProjectGenerationResult
}> {
  const text = prompt.trim()

  if (!text) {
    throw new Error('Project prompt is empty')
  }

  const record = options?.continueProject ? getActiveProject() : null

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

  const raw = await capCall<ProjectGenerationResult>(
    'POST',
    '/projects/generate',
    request,
  )

  const project = validateProject(raw.project)

  const rec =
    record ??
    createRecord(project.name, project.type, text, project.language)

  const manifest = createProjectSnapshot(rec, project)

  rec.manifest = manifest
  rec.requirements = [...rec.requirements, text.slice(0, 500)].slice(-50)

  rec.workState = 'reviewing'

  rec.activity.push({
    at: Date.now(),
    text: `نسخه ${manifest.version} جوړه شوه`,
  })

  rec.versions.push(snap(manifest))

  // Preserve the newest 30 snapshots.
  rec.versions = rec.versions.slice(-30)

  saveRecord(rec)

  return {
    record: rec,
    result: raw,
  }
}
