import { useState } from 'react'
import type { PaymentRow } from '@septima/shared'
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
import { Field, FieldLabel } from '#/components/ui/field.tsx'
import { Textarea } from '#/components/ui/textarea.tsx'
import { shortDate } from '#/lib/console-copy.ts'
import { formatPrice } from '#/lib/format.ts'

/**
 * Anular un cobro pide su motivo y deja el registro en su lugar: el cobro no se
 * borra, se marca. El título nombra la fecha y el total, así el panel confirma
 * sobre el cobro que se está mirando y no sobre uno parecido.
 */
export default function VoidPaymentDialog({
  payment,
  pending,
  onOpenChange,
  onConfirm,
}: {
  payment: PaymentRow | null
  pending: boolean
  onOpenChange: (open: boolean) => void
  onConfirm: (reason: string) => void
}) {
  const [reason, setReason] = useState('')

  return (
    <AlertDialog onOpenChange={onOpenChange} open={payment !== null}>
      <AlertDialogPopup>
        <AlertDialogHeader>
          <AlertDialogTitle>
            {payment
              ? `Anular el cobro del ${shortDate(payment.paidAt)} por ${formatPrice(payment.totalCents / 100)}`
              : 'Anular cobro'}
          </AlertDialogTitle>
          <AlertDialogDescription>
            Queda en el historial como anulado, con el motivo que escribas, y deja de contar en el
            total del periodo.
          </AlertDialogDescription>
        </AlertDialogHeader>

        <div className="px-6 pb-6">
          <Field>
            <FieldLabel htmlFor="void-reason">Motivo</FieldLabel>
            <Textarea
              autoFocus
              id="void-reason"
              maxLength={200}
              onChange={(event) => setReason(event.target.value)}
              placeholder="Se cobró dos veces, la clienta pidió la devolución"
              required
              rows={3}
              value={reason}
            />
          </Field>
        </div>

        <AlertDialogFooter>
          <AlertDialogClose render={<Button disabled={pending} type="button" variant="outline" />}>
            Cancelar
          </AlertDialogClose>
          <ActionButton
            disabled={reason.trim().length === 0}
            loading={pending}
            onClick={() => onConfirm(reason.trim())}
            type="button"
            variant="destructive"
          >
            Anular cobro
          </ActionButton>
        </AlertDialogFooter>
      </AlertDialogPopup>
    </AlertDialog>
  )
}
