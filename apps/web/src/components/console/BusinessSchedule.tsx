import { useState } from 'react'
import { DEFAULT_MIN_LEAD_MINUTES, DEFAULT_SLOT_MINUTES } from '@septima/shared'
import type {
  CalendarExceptionRow,
  OpeningRange,
  OpeningRangeRow,
  ScheduleSettings,
  UserSummary,
} from '@septima/shared'
import { CircleAlertIcon, CopyIcon, PlusIcon, Trash2Icon } from 'lucide-react'
import ActionButton from '#/components/console/ActionButton.tsx'
import OptionSelect from '#/components/console/OptionSelect.tsx'
import ScheduleExceptions from '#/components/console/ScheduleExceptions.tsx'
import { Alert, AlertTitle } from '#/components/ui/alert.tsx'
import { Button } from '#/components/ui/button.tsx'
import { Field, FieldDescription, FieldLabel } from '#/components/ui/field.tsx'
import { Frame, FramePanel, FrameTitle } from '#/components/ui/frame.tsx'
import { Input } from '#/components/ui/input.tsx'
import { Menu, MenuItem, MenuPopup, MenuTrigger } from '#/components/ui/menu.tsx'
import { toastManager } from '#/components/ui/toast.tsx'
import { errorCopy } from '#/lib/console-copy.ts'
import { saveSchedule } from '#/lib/console.ts'
import { formatDuration } from '#/lib/format.ts'

/**
 * El horario de atención del negocio y el de cada profesional, en una grilla
 * semanal. La semana se edita entera y se guarda de una vez: la API reemplaza
 * los tramos del ámbito, así que el panel no persigue filas sueltas.
 *
 * Una profesional sin tramos propios atiende el horario del negocio, así que
 * ahí se muestran los del negocio y el botón es el que le da o le quita los
 * suyos. Cómo late la agenda, en cambio, es del negocio: por eso los ajustes
 * solo aparecen en su ámbito.
 */

/** La clave del ámbito del negocio. Las profesionales se identifican por su cuenta. */
const BUSINESS_SCOPE = 'business'

/** La semana tal como se lee un horario de trabajo: el lunes primero y el domingo al final. */
const WEEK_ORDER = [1, 2, 3, 4, 5, 6, 0] as const

const WEEKDAY_LABELS: Record<number, string> = {
  0: 'Domingo',
  1: 'Lunes',
  2: 'Martes',
  3: 'Miércoles',
  4: 'Jueves',
  5: 'Viernes',
  6: 'Sábado',
}

const MINUTES_IN_DAY = 1440
const MAX_SLOT_MINUTES = 120
const MIN_SLOT_MINUTES = 5
const MAX_LEAD_MINUTES = 10_080
const NINE_AM = 9 * 60

type RangeDraft = { opens: string; closes: string }
type WeekDraft = Record<number, Array<RangeDraft>>

type Draft = {
  week: WeekDraft
  /** Los ajustes se editan como texto para poder borrar el campo y volver a escribir. */
  slotMinutes: string
  leadMinutes: string
}

function emptyWeek(): WeekDraft {
  return { 0: [], 1: [], 2: [], 3: [], 4: [], 5: [], 6: [] }
}

/** La semana guardada de un ámbito, con sus tramos en orden de apertura. */
function draftOf(
  ranges: Array<OpeningRangeRow>,
  owner: string | null,
  settings: ScheduleSettings,
): Draft {
  const week = emptyWeek()
  const own = ranges
    .filter((range) => (range.userId ?? null) === owner)
    .sort((left, right) => left.opens.localeCompare(right.opens))

  for (const range of own) {
    week[range.weekday].push({ opens: range.opens, closes: range.closes })
  }

  return {
    week,
    slotMinutes: String(settings.slotMinutes),
    leadMinutes: String(settings.minLeadMinutes),
  }
}

/** El borrador de cada ámbito, con el del negocio bajo su propia clave. */
function draftsOf(
  ranges: Array<OpeningRangeRow>,
  settings: ScheduleSettings,
  users: Array<UserSummary>,
): Record<string, Draft> {
  const drafts: Record<string, Draft> = { [BUSINESS_SCOPE]: draftOf(ranges, null, settings) }

  for (const user of users) {
    drafts[user.id] = draftOf(ranges, user.id, settings)
  }

  return drafts
}

function cloneWeek(week: WeekDraft): WeekDraft {
  const copy = emptyWeek()

  for (const day of WEEK_ORDER) {
    copy[day] = week[day].map((range) => ({ ...range }))
  }

  return copy
}

function countRanges(week: WeekDraft): number {
  return WEEK_ORDER.reduce<number>((total, day) => total + week[day].length, 0)
}

function sameDraft(left: Draft, right: Draft): boolean {
  return JSON.stringify(left) === JSON.stringify(right)
}

/** La hora que sale de sumar minutos a un `HH:MM`, sin pasar de las 23:59. */
function shiftTime(time: string, minutes: number): string {
  const [hours = '0', rest = '0'] = time.split(':')
  const total = Math.min(Number(hours) * 60 + Number(rest) + minutes, MINUTES_IN_DAY - 1)

  return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`
}

/** `9:15`, que es como se nombra una hora del día en los ejemplos de abajo. */
function clockText(minutes: number): string {
  const normalized = ((minutes % MINUTES_IN_DAY) + MINUTES_IN_DAY) % MINUTES_IN_DAY

  return `${Math.floor(normalized / 60)}:${String(normalized % 60).padStart(2, '0')}`
}

/** Qué significa la grilla, con el ejemplo de la hora que sale de la primera. */
function slotExample(value: string): string {
  const minutes = Number(value)
  const slot =
    Number.isInteger(minutes) && minutes >= MIN_SLOT_MINUTES && minutes <= MAX_SLOT_MINUTES
      ? minutes
      : DEFAULT_SLOT_MINUTES

  return `Con ${slot} minutos, un turno puede empezar a las 9:00 o a las ${clockText(NINE_AM + slot)}.`
}

/** Qué significa la anticipación mínima, con un ejemplo del mismo día. */
function leadExample(value: string): string {
  const minutes = Number(value)
  const lead =
    Number.isInteger(minutes) && minutes >= 0 && minutes <= MAX_LEAD_MINUTES
      ? minutes
      : DEFAULT_MIN_LEAD_MINUTES

  if (lead === 0) {
    return 'Sin anticipación, una clienta puede reservar para dentro de un rato.'
  }

  if (lead < MINUTES_IN_DAY) {
    return `Con ${lead} minutos, a las 9:00 lo más pronto que se puede reservar es a las ${clockText(NINE_AM + lead)}.`
  }

  return `Con ${lead} minutos, a las 9:00 lo más pronto que se puede reservar es ${formatDuration(lead)} después.`
}

export default function BusinessSchedule({
  ranges,
  settings,
  users,
  usersError,
  exceptions,
  exceptionsError,
  canUpdate,
}: {
  ranges: Array<OpeningRangeRow>
  settings: ScheduleSettings
  users: Array<UserSummary>
  usersError: string | null
  exceptions: Array<CalendarExceptionRow>
  exceptionsError: string | null
  canUpdate: boolean
}) {
  const [scope, setScope] = useState(BUSINESS_SCOPE)
  const [drafts, setDrafts] = useState(() => draftsOf(ranges, settings, users))
  const [baselines, setBaselines] = useState(() => draftsOf(ranges, settings, users))
  const [issue, setIssue] = useState<string | null>(null)
  const [pending, setPending] = useState(false)

  // Una cuenta nueva en el equipo puede dejar el ámbito elegido sin borrador.
  const active = Object.hasOwn(drafts, scope) ? scope : BUSINESS_SCOPE

  const draft = drafts[active]
  const isBusiness = active === BUSINESS_SCOPE
  const owner = isBusiness ? null : active
  const scopeName = users.find((user) => user.id === active)?.name ?? ''
  const own = countRanges(draft.week) > 0
  const editable = canUpdate && (isBusiness || own)
  // Sin tramos propios la profesional atiende los del negocio: se muestran esos
  // en lugar de una semana vacía, que en su ámbito significa heredar.
  const week = isBusiness || own ? draft.week : drafts[BUSINESS_SCOPE].week
  const dirty = !sameDraft(draft, baselines[active])
  const scopeItems = [
    { value: BUSINESS_SCOPE, label: 'El negocio' },
    ...users.map((user) => ({ value: user.id, label: user.name })),
  ]
  const scopeNote = isBusiness
    ? 'Quien no tenga horario propio atiende con el del negocio.'
    : own
      ? 'Atiende solo estos tramos: no hereda los del negocio.'
      : 'Atiende con el horario del negocio, porque no tiene tramos propios.'

  function setWeek(next: WeekDraft) {
    setDrafts((current) => ({ ...current, [active]: { ...current[active], week: next } }))
  }

  function setRanges(day: number, next: Array<RangeDraft>) {
    setWeek({ ...draft.week, [day]: next })
  }

  function setSetting(key: 'slotMinutes' | 'leadMinutes', value: string) {
    setDrafts((current) => ({
      ...current,
      [active]: { ...current[active], [key]: value },
    }))
  }

  function addRange(day: number) {
    const current = draft.week[day]
    const last = current.at(-1)
    // El tramo nuevo arranca donde termina el anterior, que es lo que se hace
    // al abrir la tarde después de la mañana.
    const opens = last ? last.closes : '09:00'

    setRanges(day, [...current, { opens, closes: last ? shiftTime(last.closes, 120) : '12:00' }])
  }

  function removeRange(day: number, index: number) {
    setRanges(
      day,
      draft.week[day].filter((_, at) => at !== index),
    )
  }

  function copyDay(from: number, to: number) {
    setRanges(
      to,
      draft.week[from].map((range) => ({ ...range })),
    )
  }

  function setTime(day: number, index: number, key: 'opens' | 'closes', value: string) {
    setRanges(
      day,
      draft.week[day].map((range, at) => (at === index ? { ...range, [key]: value } : range)),
    )
  }

  /** Heredar es no tener tramos propios, así que se vacía la semana del ámbito. */
  function inherit() {
    setWeek(emptyWeek())
  }

  /** Arrancar con los tramos del negocio evita cargar la semana desde cero. */
  function startOwn() {
    setWeek(cloneWeek(drafts[BUSINESS_SCOPE].week))
  }

  async function handleSave() {
    if (!canUpdate || pending) {
      return
    }

    const slot = Number(draft.slotMinutes)
    const lead = Number(draft.leadMinutes)

    if (
      isBusiness &&
      (!Number.isInteger(slot) || slot < MIN_SLOT_MINUTES || slot > MAX_SLOT_MINUTES)
    ) {
      setIssue(
        'Los turnos pueden empezar cada 5 a 120 minutos, elige un valor dentro de ese rango.',
      )
      return
    }

    if (isBusiness && (!Number.isInteger(lead) || lead < 0 || lead > MAX_LEAD_MINUTES)) {
      setIssue('La anticipación va de 0 a 7 días, elige un valor dentro de ese rango.')
      return
    }

    const broken = WEEK_ORDER.find((day) =>
      draft.week[day].some((range) => !range.opens || !range.closes || range.opens >= range.closes),
    )

    if (broken !== undefined) {
      setIssue(
        `Al ${WEEKDAY_LABELS[broken].toLowerCase()} le falta una hora o el cierre no es posterior a la apertura, revísalo antes de guardar.`,
      )
      return
    }

    const rows: Array<OpeningRange> = WEEK_ORDER.flatMap((day) =>
      draft.week[day].map((range) => ({
        userId: owner,
        weekday: day,
        opens: range.opens,
        closes: range.closes,
      })),
    )

    setPending(true)
    setIssue(null)

    try {
      const result = await saveSchedule({
        data: {
          userId: owner,
          ranges: rows,
          // Cómo late la agenda es del negocio, así que no viaja en otro ámbito.
          settings: isBusiness ? { slotMinutes: slot, minLeadMinutes: lead } : null,
        },
      })

      if (!result.ok) {
        toastManager.add({ title: errorCopy(result.error), type: 'error' })
        return
      }

      setBaselines((current) => ({ ...current, [active]: draft }))
      toastManager.add({ title: 'Horario guardado', type: 'success' })
    } catch {
      toastManager.add({ title: errorCopy('offline'), type: 'error' })
    } finally {
      setPending(false)
    }
  }

  return (
    <Frame className="w-full bg-brand-beige/40">
      <FramePanel className="flex flex-col gap-3">
        <FrameTitle>Ámbito</FrameTitle>
        <div className="flex flex-wrap items-center gap-2">
          <OptionSelect
            aria-label="Ámbito del horario"
            className="max-w-64"
            items={scopeItems}
            onValueChange={(value) => setScope(value ?? BUSINESS_SCOPE)}
            value={active}
          />
          {!canUpdate || isBusiness ? null : (
            <Button onClick={own ? inherit : startOwn} size="sm" variant="outline">
              {own ? 'Heredar el del negocio' : 'Definir horario propio'}
            </Button>
          )}
        </div>
        <p className="text-muted-foreground text-sm">{scopeNote}</p>
        {usersError ? (
          <Alert variant="error">
            <CircleAlertIcon className="size-4" />
            <AlertTitle>{errorCopy(usersError)}</AlertTitle>
          </Alert>
        ) : null}
      </FramePanel>

      <FramePanel className="flex flex-col gap-4">
        <div className="flex flex-col gap-1">
          <FrameTitle>Semana</FrameTitle>
          {canUpdate ? null : (
            <p className="text-muted-foreground text-sm">
              Solo lectura: tu rol no permite cambiar el horario.
            </p>
          )}
        </div>

        <div className="flex flex-col divide-y border-t">
          {WEEK_ORDER.map((day) => {
            const label = WEEKDAY_LABELS[day].toLowerCase()
            const otherDays = WEEK_ORDER.filter((other) => other !== day)

            return (
              <div
                className="grid gap-2 py-3 sm:grid-cols-[7rem_minmax(0,1fr)] sm:items-start"
                key={day}
              >
                <span className="pt-1.5 font-medium text-sm">{WEEKDAY_LABELS[day]}</span>
                <div className="flex flex-col items-start gap-2">
                  {week[day].map((range, index) => (
                    <div className="flex items-center gap-2" key={`${day}-${index}`}>
                      <Input
                        aria-label={`Apertura del ${label}`}
                        className="w-32"
                        disabled={!editable}
                        onChange={(event) => setTime(day, index, 'opens', event.target.value)}
                        type="time"
                        value={range.opens}
                      />
                      <span className="text-muted-foreground text-sm">a</span>
                      <Input
                        aria-label={`Cierre del ${label}`}
                        className="w-32"
                        disabled={!editable}
                        onChange={(event) => setTime(day, index, 'closes', event.target.value)}
                        type="time"
                        value={range.closes}
                      />
                      {editable ? (
                        <Button
                          aria-label={`Quitar el tramo del ${label}`}
                          onClick={() => removeRange(day, index)}
                          size="icon-sm"
                          variant="ghost"
                        >
                          <Trash2Icon className="size-4" />
                        </Button>
                      ) : null}
                    </div>
                  ))}

                  {week[day].length === 0 ? (
                    <p className="pt-1 text-muted-foreground text-sm">Cerrado</p>
                  ) : null}

                  {editable ? (
                    <div className="flex flex-wrap items-center gap-1">
                      <Button onClick={() => addRange(day)} size="xs" variant="ghost">
                        <PlusIcon className="size-4" />
                        Agregar tramo
                      </Button>
                      {week[day].length > 0 ? (
                        <Menu>
                          <MenuTrigger
                            render={
                              <Button
                                aria-label={`Copiar los tramos del ${label} en otro día`}
                                size="xs"
                                variant="ghost"
                              />
                            }
                          >
                            <CopyIcon className="size-4" />
                            Copiar
                          </MenuTrigger>
                          <MenuPopup align="start">
                            {otherDays.map((other) => (
                              <MenuItem key={other} onClick={() => copyDay(day, other)}>
                                Copiar en {WEEKDAY_LABELS[other].toLowerCase()}
                              </MenuItem>
                            ))}
                          </MenuPopup>
                        </Menu>
                      ) : null}
                    </div>
                  ) : null}
                </div>
              </div>
            )
          })}
        </div>

        {isBusiness ? (
          <div className="grid gap-4 border-t pt-4 sm:grid-cols-2">
            <Field className="sm:max-w-72">
              <FieldLabel htmlFor="slot-minutes">Cada cuánto puede empezar un turno</FieldLabel>
              <Input
                disabled={!canUpdate}
                id="slot-minutes"
                max={MAX_SLOT_MINUTES}
                min={MIN_SLOT_MINUTES}
                onChange={(event) => setSetting('slotMinutes', event.target.value)}
                type="number"
                value={draft.slotMinutes}
              />
              <FieldDescription>{slotExample(draft.slotMinutes)}</FieldDescription>
            </Field>
            <Field className="sm:max-w-72">
              <FieldLabel htmlFor="lead-minutes">
                Con cuánta anticipación se puede reservar
              </FieldLabel>
              <Input
                disabled={!canUpdate}
                id="lead-minutes"
                max={MAX_LEAD_MINUTES}
                min={0}
                onChange={(event) => setSetting('leadMinutes', event.target.value)}
                type="number"
                value={draft.leadMinutes}
              />
              <FieldDescription>{leadExample(draft.leadMinutes)}</FieldDescription>
            </Field>
          </div>
        ) : null}

        {issue ? (
          <Alert variant="error">
            <CircleAlertIcon className="size-4" />
            <AlertTitle>{issue}</AlertTitle>
          </Alert>
        ) : null}

        {canUpdate ? (
          <div className="flex justify-end border-t pt-4">
            <ActionButton
              disabled={!dirty}
              loading={pending}
              onClick={() => {
                void handleSave()
              }}
            >
              Guardar horario
            </ActionButton>
          </div>
        ) : null}
      </FramePanel>

      <ScheduleExceptions
        canUpdate={canUpdate}
        error={exceptionsError}
        exceptions={exceptions}
        scopeName={scopeName}
        userId={owner}
      />
    </Frame>
  )
}
