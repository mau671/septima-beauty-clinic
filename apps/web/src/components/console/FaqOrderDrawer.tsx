import { useEffect, useState } from 'react'
import type { Post } from '@septima/shared'
import { ArrowDownIcon, ArrowUpIcon, CircleAlertIcon } from 'lucide-react'
import ActionButton from '#/components/console/ActionButton.tsx'
import { Alert, AlertTitle } from '#/components/ui/alert.tsx'
import { Button } from '#/components/ui/button.tsx'
import {
  Drawer,
  DrawerClose,
  DrawerDescription,
  DrawerFooter,
  DrawerHeader,
  DrawerPanel,
  DrawerPopup,
  DrawerTitle,
} from '#/components/ui/drawer.tsx'
import { useIsMobile } from '#/hooks/use-media-query.ts'
import { errorCopy } from '#/lib/console-copy.ts'
import { loadFaqs, savePostOrder } from '#/lib/console.ts'

export default function FaqOrderDrawer({
  onClose,
  onSaved,
}: {
  onClose: () => void
  onSaved: () => void
}) {
  const isMobile = useIsMobile()
  const [faqs, setFaqs] = useState<Array<Post> | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [pending, setPending] = useState(false)

  useEffect(() => {
    loadFaqs()
      .then((result) => (result.ok ? setFaqs(result.data) : setError(result.error)))
      .catch(() => setError('offline'))
  }, [])

  function move(from: number, to: number) {
    setFaqs((current) => {
      const next = [...(current ?? [])]
      next.splice(to, 0, ...next.splice(from, 1))

      return next
    })
  }

  async function save(ordered: Array<Post>) {
    setPending(true)
    setError(null)

    try {
      const result = await savePostOrder({ data: { ids: ordered.map((faq) => faq.id) } })

      if (result.ok) {
        onSaved()
      } else {
        setError(result.error)
      }
    } catch {
      setError('offline')
    } finally {
      setPending(false)
    }
  }

  return (
    <Drawer
      onOpenChange={(open) => {
        if (!open) {
          onClose()
        }
      }}
      open
      position={isMobile ? 'bottom' : 'right'}
    >
      <DrawerPopup showBar={isMobile} variant={isMobile ? 'default' : 'inset'}>
        <DrawerHeader>
          <DrawerTitle>Ordenar preguntas</DrawerTitle>
          <DrawerDescription>El sitio las muestra en este mismo orden.</DrawerDescription>
        </DrawerHeader>
        <DrawerPanel className="grid content-start gap-4">
          {faqs?.length === 0 ? (
            <p className="text-muted-foreground text-sm">Todavía no hay preguntas frecuentes.</p>
          ) : null}
          <ol className="grid list-none divide-y divide-border p-0">
            {faqs?.map((faq, index) => (
              <li className="flex items-center gap-2 py-2 text-sm" key={faq.id}>
                <span className="w-6 shrink-0 text-muted-foreground tabular-nums">{index + 1}</span>
                <span className="min-w-0 flex-1 break-words">{faq.title}</span>
                <Button
                  aria-label={`Subir ${faq.title}`}
                  disabled={index === 0}
                  onClick={() => move(index, index - 1)}
                  size="icon-sm"
                  variant="ghost"
                >
                  <ArrowUpIcon />
                </Button>
                <Button
                  aria-label={`Bajar ${faq.title}`}
                  disabled={index === faqs.length - 1}
                  onClick={() => move(index, index + 1)}
                  size="icon-sm"
                  variant="ghost"
                >
                  <ArrowDownIcon />
                </Button>
              </li>
            ))}
          </ol>
          {error ? (
            <Alert variant="error">
              <CircleAlertIcon />
              <AlertTitle>{errorCopy(error)}</AlertTitle>
            </Alert>
          ) : null}
        </DrawerPanel>
        <DrawerFooter>
          <DrawerClose render={<Button variant="outline" />}>Cancelar</DrawerClose>
          <ActionButton
            disabled={!faqs || faqs.length < 2}
            loading={pending}
            onClick={() => {
              void save(faqs ?? [])
            }}
          >
            Guardar orden
          </ActionButton>
        </DrawerFooter>
      </DrawerPopup>
    </Drawer>
  )
}
