import { capCall } from './cap-core'

/** Media clients not in gateway-extra.ts: image EDIT (the only gateway
 *  capability the old app never called) and the voice/image status
 *  routes, for a future diagnostics view. generate/analyze/transcribe/
 *  speak live in gateway-extra.ts (response-envelope pattern there). */

export interface ImageEditResult {
  image: string | null
  mimeType: string
  reason?: string
}
export async function editImage(
  image: string,
  instruction: string,
): Promise<ImageEditResult> {
  const r = await capCall<ImageEditResult>('POST', '/images/edit', { image, instruction })
  if (!r.image) throw new Error('Failed: ' + (r.reason || 'no image'))
  return r
}

export interface ProviderStatus {
  ok: boolean | null
  last_at: number | null
  detail: string
}
export interface VoiceStatusResult {
  type: string
  providers: Record<string, ProviderStatus>
}
export async function voiceStatus(): Promise<VoiceStatusResult> {
  return capCall<VoiceStatusResult>('GET', '/voice/status')
}

export interface ImageStatusResult {
  type: string
  providers: Record<string, ProviderStatus>
}
export async function imageStatus(): Promise<ImageStatusResult> {
  return capCall<ImageStatusResult>('GET', '/images/status')
}
