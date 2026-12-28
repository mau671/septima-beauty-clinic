import { useState } from 'react'
import { createFileRoute, redirect } from '@tanstack/react-router'
import { REPORT_TYPES, todayInCostaRica } from '@septima/shared'
import type { ReportPeriod, ReportType } from '@septima/shared'
import { CircleAlertIcon } from 'lucide-react'
import ActionButton from '#/components/console/ActionButton.tsx'
import ConsoleHeader from '#/components/console/ConsoleHeader.tsx'
import ReportResult from '#/components/console/ReportResult.tsx'
import { Alert, AlertTitle } from '#/components/ui/alert.tsx'
import { Field, FieldLabel } from '#/components/ui/field.tsx'
import { Input } from '#/components/ui/input.tsx'
import {
  Select,
  SelectItem,
  SelectPopup,
  SelectTrigger,
  SelectValue,
} from '#/components/ui/select.tsx'
import { errorCopy } from '#/lib/console-copy.ts'
import { loadReport } from '#/lib/console.ts'
import { REPORT_LABELS } from '#/lib/reports.ts'

const TYPE_ITEMS = REPORT_TYPES.map((value) => ({ value, label: REPORT_LABELS[value] }))

type ReportSearch = Partial<ReportPeriod> & { type?: ReportType }

/** Sin nada elegido, el reporte va del primer día del mes a hoy. */
function withDefaults({ type = 'clients', from, to }: ReportSearch) {
  const today = todayInCostaRica()

  return { type, from: from ?? `${today.slice(0, 7)}-01`, to: to ?? today }
}

export const Route = createFileRoute('/console/reports')({
  validateSearch: (search): ReportSearch => ({
    type: REPORT_TYPES.find((type) => type === search.type),
    from: typeof search.from === 'string' ? search.from : undefined,
    to: typeof search.to === 'string' ? search.to : undefined,
  }),
  beforeLoad: ({ context }) => {
    if (!context.session?.permissions.includes('report:read')) {
      throw redirect({ to: '/console' })
    }
  },
  loaderDeps: ({ search }) => search,
  head: () => ({ meta: [{ title: 'Reportes · Séptima Beauty Clinic' }] }),
  loader: async ({ deps }) => {
    const query = withDefaults(deps)

    return { query, result: await loadReport({ data: query }) }
  },
  component: ReportsPage,
})

function ReportsPage() {
  const navigate = Route.useNavigate()
  const { query, result } = Route.useLoaderData()
  const [type, setType] = useState(query.type)
  const [from, setFrom] = useState(query.from)
  const [to, setTo] = useState(query.to)
  const isInvalid = to < from

  return (
    <>
      <ConsoleHeader
        crumbs={[
          { label: 'Séptima Beauty Clinic', to: '/' },
          { label: 'Consola', to: '/console' },
          { label: 'Reportes' },
        ]}
        description="Elige un reporte y su período para verlo o descargarlo."
        title="Reportes"
      />

      <div className="flex flex-1 flex-col gap-8 px-4 pb-8">
        <div className="flex flex-col gap-3">
          <form
            className="flex flex-wrap items-end gap-3"
            onSubmit={(event) => {
              event.preventDefault()
              void navigate({ search: { type, from, to } })
            }}
          >
            <Field className="w-full sm:w-44">
              <FieldLabel>Reporte</FieldLabel>
              <Select
                items={TYPE_ITEMS}
                onValueChange={(value) => {
                  if (value) {
                    setType(value)
                  }
                }}
                value={type}
              >
                <SelectTrigger aria-label="Tipo de reporte">
                  <SelectValue />
                </SelectTrigger>
                <SelectPopup>
                  {TYPE_ITEMS.map((item) => (
                    <SelectItem key={item.value} value={item.value}>
                      {item.label}
                    </SelectItem>
                  ))}
                </SelectPopup>
              </Select>
            </Field>
            <Field className="w-full sm:w-40">
              <FieldLabel htmlFor="report-from">Desde</FieldLabel>
              <Input
                id="report-from"
                onChange={(event) => setFrom(event.target.value)}
                required
                type="date"
                value={from}
              />
            </Field>
            <Field className="w-full sm:w-40">
              <FieldLabel htmlFor="report-to">Hasta</FieldLabel>
              <Input
                id="report-to"
                onChange={(event) => setTo(event.target.value)}
                required
                type="date"
                value={to}
              />
            </Field>
            <ActionButton disabled={isInvalid} type="submit">
              Generar reporte
            </ActionButton>
          </form>
          {isInvalid || !result.ok ? (
            <Alert variant="error">
              <CircleAlertIcon />
              <AlertTitle>{errorCopy(result.ok ? 'invalid_period' : result.error)}</AlertTitle>
            </Alert>
          ) : null}
        </div>

        {result.ok ? <ReportResult report={result.data} /> : null}
      </div>
    </>
  )
}
