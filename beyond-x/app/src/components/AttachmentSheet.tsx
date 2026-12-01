import { Camera, FileText, Image as ImageIcon, ImagePlus } from 'lucide-react'
import { BottomSheet, SheetRow } from './Sheets'

interface AttachmentSheetProps {
  open: boolean
  onClose: () => void
  onPickImage: () => void
  onPickCamera: () => void
  onQuickDoc: () => void
  onQuickImage: () => void
}

/** The + menu: every capability that is not one of the three compact modes
 *  lives behind this sheet (R3). No permanent tools row. */
export default function AttachmentSheet({
  open,
  onClose,
  onPickImage,
  onPickCamera,
  onQuickDoc,
  onQuickImage,
}: AttachmentSheetProps) {
  return (
    <BottomSheet open={open} onClose={onClose} title="ضمیمه کول">
      <SheetRow
        icon={<ImagePlus className="h-5 w-5" />}
        label="انځور ضمیمه کړه"
        onClick={onPickImage}
      />
      <SheetRow icon={<Camera className="h-5 w-5" />} label="کامره" onClick={onPickCamera} />
      <SheetRow icon={<FileText className="h-5 w-5" />} label="سند جوړ کړه" onClick={onQuickDoc} />
      <SheetRow
        icon={<ImageIcon className="h-5 w-5" />}
        label="انځور جوړول"
        onClick={onQuickImage}
      />
    </BottomSheet>
  )
}
