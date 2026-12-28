import { useEffect, useState } from 'react'
import type { Post } from '@septima/shared'
import ActionButton from '#/components/console/ActionButton.tsx'
import ConsoleDrawer from '#/components/console/ConsoleDrawer.tsx'
import ErrorAlert from '#/components/console/ErrorAlert.tsx'
import MoveButtons from '#/components/console/MoveButtons.tsx'
import { Button } from '#/components/ui/button.tsx'
import { DrawerClose, DrawerFooter, DrawerPanel } from '#/components/ui/drawer.tsx'
import { loadFaqs, savePostOrder } from '#/lib/console.ts'

export default function FaqOrderDrawer({
  onClose,
  onSaved,
}: {
  onClose: () => void
  onSaved: () => void
}) {
  const [faqs, setFaqs] = useState<Array<Post> | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [pending, setPending] = useState(false)

  useEffect(() => {
    loadFaqs()
      .then((result) => (result.ok ? setFaqs(result.data) : setError(result.error)))
      .catch(() => setError('offline'))
  }, [])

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
    <ConsoleDrawer
      title="Ordenar preguntas"
      description="El sitio las muestra en este mismo orden."
      onClose={onClose}
    >
      <DrawerPanel className="grid content-start gap-4">
        {faqs?.length === 0 ? (
          <p className="text-muted-foreground text-sm">Todavía no hay preguntas frecuentes.</p>
        ) : null}
        <ol className="grid list-none divide-y divide-border p-0">
          {faqs?.map((faq, index) => (
            <li className="flex items-center gap-2 py-2 text-sm" key={faq.id}>
              <span className="w-6 shrink-0 text-muted-foreground tabular-nums">{index + 1}</span>
              <span className="min-w-0 flex-1 break-words">{faq.title}</span>
              <MoveButtons index={index} items={faqs} name={faq.title} onChange={setFaqs} />
            </li>
          ))}
        </ol>
        <ErrorAlert code={error} />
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
    </ConsoleDrawer>
  )
}
