import { useEffect, useState } from 'react'
import { CONTENT_STATUS, serviceCreateSchema } from '@septima/shared'
import type {
  ContentStatus,
  Service,
  ServiceCreate,
  ServiceProfessional,
  ServiceSupplyItem,
  Supply,
} from '@septima/shared'
import ActionButton from '#/components/console/ActionButton.tsx'
import ServiceSupplies from '#/components/console/ServiceSupplies.tsx'
import { Alert, AlertTitle } from '#/components/ui/alert.tsx'
import { Button } from '#/components/ui/button.tsx'
import { Checkbox } from '#/components/ui/checkbox.tsx'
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
import { Field, FieldLabel } from '#/components/ui/field.tsx'
import { Input } from '#/components/ui/input.tsx'
import {
  NumberField,
  NumberFieldDecrement,
  NumberFieldGroup,
  NumberFieldIncrement,
  NumberFieldInput,
} from '#/components/ui/number-field.tsx'
import {
  Select,
  SelectItem,
  SelectPopup,
  SelectTrigger,
  SelectValue,
} from '#/components/ui/select.tsx'
import { Textarea } from '#/components/ui/textarea.tsx'
import { useIsMobile } from '#/hooks/use-media-query.ts'
import { errorCopy } from '#/lib/console-copy.ts'
import { loadServiceSupplies, saveServiceSupplies } from '#/lib/console.ts'
import type { ConsoleResult } from '#/lib/console.ts'

export const SERVICE_STATUS_LABELS: Record<ContentStatus, string> = {
  draft: 'Borrador',
  published: 'Publicado',
  archived: 'Archivado',
}

function slugFromName(name: string): string {
  return name
    .normalize('NFD')
    .replaceAll(/\p{M}/gu, '')
    .toLowerCase()
    .trim()
    .replaceAll(/[^a-z0-9]+/g, '-')
    .replaceAll(/^-+|-+$/g, '')
    .slice(0, 80)
    .replace(/-+$/, '')
}

export default function ServiceDrawer({
  service,
  categories,
  professionals,
  canSave,
  canArchive,
  canReadSupplies,
  canEditSupplies,
  onClose,
  onSave,
  onArchive,
}: {
  service: Service | null
  categories: Array<string>
  professionals: Array<ServiceProfessional>
  canSave: boolean
  canArchive: boolean
  canReadSupplies: boolean
  canEditSupplies: boolean
  onClose: () => void
  onSave: (fields: ServiceCreate) => Promise<ConsoleResult<null>>
  onArchive: () => void
}) {
  const mobile = useIsMobile()
  const [slug, setSlug] = useState(service?.slug ?? '')
  const [slugEdited, setSlugEdited] = useState(service !== null)
  const [status, setStatus] = useState<ContentStatus>(service?.status ?? 'draft')
  const [ids, setIds] = useState(service?.professionalIds ?? [])
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [supplyOptions, setSupplyOptions] = useState<Array<Supply>>([])
  // Queda en null hasta que carga, para no guardar una lista vacía por error.
  const [supplies, setSupplies] = useState<Array<ServiceSupplyItem> | null>(null)
  const serviceId = service?.id
  const statusItems = CONTENT_STATUS.map((value) => ({
    value,
    label: SERVICE_STATUS_LABELS[value],
  }))
  const options = [
    ...professionals,
    ...ids
      .filter((id) => !professionals.some((item) => item.id === id))
      .map((id) => ({ id, name: 'Profesional no disponible' })),
  ]

  useEffect(() => {
    if (!serviceId || !canReadSupplies) {
      return
    }

    loadServiceSupplies({ data: { serviceId } })
      .then((result) => {
        if (result.ok) {
          setSupplies(result.data.items)
          setSupplyOptions(result.data.options)
        } else {
          setError(result.error)
        }
      })
      .catch(() => setError('offline'))
  }, [serviceId, canReadSupplies])

  async function saveAll(fields: ServiceCreate): Promise<ConsoleResult<null>> {
    if (serviceId && supplies && canEditSupplies) {
      const saved = await saveServiceSupplies({
        data: {
          serviceId,
          supplies: supplies.map(({ supplyId, quantity }) => ({ supplyId, quantity })),
        },
      })

      if (!saved.ok) {
        return saved
      }
    }

    return onSave(fields)
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!canSave || pending) {
      return
    }
    const form = new FormData(event.currentTarget)
    const price = String(form.get('price') ?? '')
    const parsed = serviceCreateSchema.safeParse({
      slug: String(form.get('slug') ?? '').trim(),
      name: form.get('name'),
      category: String(form.get('category') ?? '').trim() || null,
      description: String(form.get('description') ?? '').trim() || null,
      priceCents: price === '' ? -1 : Math.round(Number(price) * 100),
      durationMinutes: Number(form.get('duration')),
      sortOrder: Number(form.get('order')),
      status,
      professionalIds: ids,
    })
    if (!parsed.success) {
      setError('invalid_body')
      return
    }
    setPending(true)
    setError(null)
    try {
      const result = await saveAll(parsed.data)
      if (result.ok) {
        onClose()
      } else {
        setError(result.error)
      }
    } catch {
      setError('unexpected')
    } finally {
      setPending(false)
    }
  }

  return (
    <Drawer
      open
      onOpenChange={(open) => {
        if (!open && !pending) {
          onClose()
        }
      }}
      position={mobile ? 'bottom' : 'right'}
    >
      <DrawerPopup showBar={mobile} variant={mobile ? 'default' : 'inset'}>
        <DrawerHeader>
          <DrawerTitle>{service?.name ?? 'Registrar servicio'}</DrawerTitle>
          <DrawerDescription>
            Datos del catálogo y personal habilitado para atender el servicio.
          </DrawerDescription>
        </DrawerHeader>
        <form
          className="contents"
          onSubmit={(event) => {
            void submit(event)
          }}
        >
          <DrawerPanel className="grid gap-4">
            <Field>
              <FieldLabel htmlFor="service-name">Nombre</FieldLabel>
              <Input
                id="service-name"
                name="name"
                type="text"
                required
                maxLength={120}
                defaultValue={service?.name}
                onChange={(event) => {
                  if (!slugEdited) {
                    setSlug(slugFromName(event.target.value))
                  }
                }}
                disabled={!canSave || pending}
              />
            </Field>
            <Field>
              <FieldLabel htmlFor="service-slug">Identificador</FieldLabel>
              <Input
                id="service-slug"
                name="slug"
                type="text"
                required
                maxLength={80}
                pattern="[a-z0-9]+(-[a-z0-9]+)*"
                placeholder="limpieza-facial"
                value={slug}
                onChange={(event) => {
                  setSlugEdited(true)
                  setSlug(event.target.value)
                }}
                disabled={!canSave || pending}
              />
              <p className="text-muted-foreground text-xs">
                Se genera a partir del nombre. Puedes cambiarlo usando letras minúsculas, números y
                guiones.
              </p>
            </Field>
            <Field>
              <FieldLabel htmlFor="service-category">Categoría</FieldLabel>
              <Input
                id="service-category"
                name="category"
                type="text"
                list="service-categories"
                maxLength={80}
                defaultValue={service?.category ?? ''}
                disabled={!canSave || pending}
              />
              <datalist id="service-categories">
                {categories.map((category) => (
                  <option key={category} value={category} />
                ))}
              </datalist>
            </Field>
            <Field>
              <FieldLabel htmlFor="service-description">Descripción</FieldLabel>
              <Textarea
                id="service-description"
                name="description"
                maxLength={2000}
                rows={3}
                defaultValue={service?.description ?? ''}
                disabled={!canSave || pending}
              />
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field>
                <FieldLabel htmlFor="service-price">Precio</FieldLabel>
                <NumberField
                  defaultValue={service ? service.priceCents / 100 : undefined}
                  disabled={!canSave || pending}
                  format={{ currency: 'CRC', style: 'currency' }}
                  id="service-price"
                  locale="es-CR"
                  max={1_000_000_000}
                  min={0}
                  name="price"
                  required
                  step={0.01}
                >
                  <NumberFieldGroup>
                    <NumberFieldDecrement />
                    <NumberFieldInput />
                    <NumberFieldIncrement />
                  </NumberFieldGroup>
                </NumberField>
              </Field>
              <Field>
                <FieldLabel htmlFor="service-duration">Duración (min)</FieldLabel>
                <NumberField
                  defaultValue={service?.durationMinutes}
                  disabled={!canSave || pending}
                  id="service-duration"
                  max={600}
                  min={1}
                  name="duration"
                  required
                  step={1}
                >
                  <NumberFieldGroup>
                    <NumberFieldDecrement />
                    <NumberFieldInput />
                    <NumberFieldIncrement />
                  </NumberFieldGroup>
                </NumberField>
              </Field>
            </div>
            <Field>
              <FieldLabel htmlFor="service-order">Orden</FieldLabel>
              <NumberField
                defaultValue={service?.sortOrder ?? 0}
                disabled={!canSave || pending}
                id="service-order"
                max={1_000_000}
                min={0}
                name="order"
                required
                step={1}
              >
                <NumberFieldGroup>
                  <NumberFieldDecrement />
                  <NumberFieldInput />
                  <NumberFieldIncrement />
                </NumberFieldGroup>
              </NumberField>
            </Field>
            <Field>
              <FieldLabel>Estado</FieldLabel>
              <Select
                items={statusItems}
                value={status}
                disabled={!canSave || pending}
                onValueChange={(value) => {
                  if (value !== null) {
                    setStatus(value)
                  }
                }}
              >
                <SelectTrigger aria-label="Estado del servicio">
                  <SelectValue />
                </SelectTrigger>
                <SelectPopup>
                  {statusItems.map((item) => (
                    <SelectItem key={item.value} value={item.value}>
                      {item.label}
                    </SelectItem>
                  ))}
                </SelectPopup>
              </Select>
            </Field>
            <fieldset className="grid gap-2">
              <legend className="mb-2 font-medium text-sm">Profesionales habilitadas</legend>
              {options.length === 0 ? (
                <p className="text-muted-foreground text-sm">No hay profesionales disponibles.</p>
              ) : null}
              {options.map((item) => (
                <label className="flex items-center gap-2 text-sm" key={item.id}>
                  <Checkbox
                    checked={ids.includes(item.id)}
                    disabled={!canSave || pending}
                    onCheckedChange={(checked) =>
                      setIds((old) =>
                        checked
                          ? [...new Set([...old, item.id])]
                          : old.filter((id) => id !== item.id),
                      )
                    }
                  />
                  {item.name}
                </label>
              ))}
            </fieldset>
            {supplies ? (
              <ServiceSupplies
                disabled={!canSave || !canEditSupplies || pending}
                items={supplies}
                onChange={setSupplies}
                options={supplyOptions}
              />
            ) : null}
            {!service && canEditSupplies ? (
              <p className="text-muted-foreground text-sm">
                Los insumos que usa se indican después de registrar el servicio.
              </p>
            ) : null}
            {error ? (
              <Alert variant="error">
                <AlertTitle>{errorCopy(error)}</AlertTitle>
              </Alert>
            ) : null}
          </DrawerPanel>
          <DrawerFooter>
            {service && canArchive && service.status !== 'archived' ? (
              <Button
                type="button"
                variant="destructive-outline"
                disabled={pending}
                className="sm:me-auto"
                onClick={onArchive}
              >
                Archivar
              </Button>
            ) : null}
            <DrawerClose render={<Button type="button" variant="outline" disabled={pending} />}>
              Cerrar
            </DrawerClose>
            {canSave ? (
              <ActionButton type="submit" loading={pending}>
                {service ? 'Guardar cambios' : 'Registrar servicio'}
              </ActionButton>
            ) : null}
          </DrawerFooter>
        </form>
      </DrawerPopup>
    </Drawer>
  )
}
