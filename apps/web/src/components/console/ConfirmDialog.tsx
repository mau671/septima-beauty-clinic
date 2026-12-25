import { useState } from 'react'
import ActionButton from '#/components/console/ActionButton.tsx'
import {
  AlertDialog,
  AlertDialogClose,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogPopup,
  AlertDialogTitle,
} from '#/components/ui/alert-dialog.tsx'
import { Button } from '#/components/ui/button.tsx'
import { Checkbox } from '#/components/ui/checkbox.tsx'

/**
 * La confirmación de lo que no se puede deshacer. El título nombra la acción y
 * la cosa, el cuerpo dice qué se lleva puesto, y el botón repite el verbo del
 * título. Nunca pregunta “¿seguro?”: eso no dice qué se pierde.
 */
export default function ConfirmDialog({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel,
  acknowledgement,
  pending,
  onConfirm,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  description: string
  confirmLabel: string
  /** Texto que hay que marcar para habilitar el botón, en lo que no se puede deshacer. */
  acknowledgement?: string
  pending?: boolean
  onConfirm: () => void
}) {
  const [acknowledged, setAcknowledged] = useState(false)

  return (
    <AlertDialog onOpenChange={onOpenChange} open={open}>
      <AlertDialogPopup>
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription>{description}</AlertDialogDescription>
          {acknowledgement ? (
            <label className="flex items-start gap-2 text-left text-sm">
              <Checkbox
                aria-label={acknowledgement}
                checked={acknowledged}
                onCheckedChange={setAcknowledged}
              />
              {acknowledgement}
            </label>
          ) : null}
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogClose render={<Button type="button" variant="outline" />}>
            Cancelar
          </AlertDialogClose>
          <ActionButton
            disabled={pending || (acknowledgement !== undefined && !acknowledged)}
            loading={pending}
            onClick={onConfirm}
            type="button"
            variant="destructive"
          >
            {confirmLabel}
          </ActionButton>
        </AlertDialogFooter>
      </AlertDialogPopup>
    </AlertDialog>
  )
}
