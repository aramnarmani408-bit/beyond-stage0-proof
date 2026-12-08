/** Phase 4 closure — lazy React/TSX preview entry point.
 *
 * ProjectPreview dynamic-imports this module ONLY for React/TSX
 * projects, so sucrase + the React/ReactDOM UMD strings land in a
 * separate lazy chunk: first load and HTML previews on the A10 pay
 * nothing for it. The UMD builds come from the app's existing
 * react/react-dom 18.3.1 dependencies (relative node_modules paths
 * because the packages' "exports" maps do not expose ./umd). */
import reactUmd from '../../node_modules/react/umd/react.production.min.js?raw'
import reactDomUmd from '../../node_modules/react-dom/umd/react-dom.production.min.js?raw'
import { buildReactPreview } from './react-preview-core'
import type { PreviewFile, PreviewResult } from './preview'

export function buildReactPreviewLazy(files: PreviewFile[], nonce: string): PreviewResult {
  return buildReactPreview(files, { nonce, runtime: { reactUmd, reactDomUmd } })
}
