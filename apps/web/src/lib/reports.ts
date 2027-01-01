import { dayInCostaRica } from '@septima/shared'
import type {
  AppointmentsReport,
  ClientsReport,
  IncomeReport,
  ReportPeriod,
  ReportType,
  SuppliesReport,
} from '@septima/shared'
import { APPOINTMENT_STATUS_LABELS } from './agenda.ts'
import { formatQuantity } from './console-copy.ts'
import { formatDay } from './format.ts'
import { PAYMENT_METHOD_LABELS } from './payments.ts'

type Cell = string | number

/** Un reporte ya armado. La pantalla, el CSV y el PDF salen de acá, así siempre coinciden. */
export type ReportView = {
  title: string
  period: string
  fileName: string
  totals: Array<{ label: string; value: Cell }>
  columns: Array<{ title: string; isNumber?: boolean }>
  rows: Array<Array<Cell>>
}

export const REPORT_LABELS: Record<ReportType, string> = {
  appointments: 'Citas',
  income: 'Ingresos',
  clients: 'Clientas',
  supplies: 'Insumos',
}

function reportHeading(label: string, { from, to }: ReportPeriod) {
  return {
    title: `Reporte de ${label}`,
    period: `Del ${formatDay(from)} al ${formatDay(to)}`,
    fileName: `reporte-${label}-${from}-a-${to}`,
  }
}

function toDay(instant: string) {
  return formatDay(dayInCostaRica(new Date(instant)))
}

function withShare(part: number, total: number) {
  return total === 0 ? '0' : `${part} (${Math.round((part / total) * 100)} %)`
}

function changeText(current: number, previous: number) {
  if (previous === 0) {
    return 'Sin citas para comparar'
  }

  const change = Math.round(((current - previous) / previous) * 100)

  return change === 0 ? 'Igual' : `${change > 0 ? 'Subió' : 'Bajó'} ${Math.abs(change)} %`
}

export function appointmentsView(report: AppointmentsReport, period: ReportPeriod): ReportView {
  const { booked, done, cancelled, noShow, previousDone, rows } = report

  return {
    ...reportHeading('citas', period),
    totals: [
      { label: 'Agendadas', value: booked },
      { label: 'Atendidas', value: withShare(done, booked) },
      { label: 'Canceladas', value: withShare(cancelled, booked) },
      { label: 'Inasistencias', value: withShare(noShow, booked) },
      {
        label: `Atendidas frente al período anterior (${previousDone})`,
        value: changeText(done, previousDone),
      },
    ],
    columns: [
      { title: 'Clienta' },
      { title: 'Servicio' },
      { title: 'Profesional' },
      { title: 'Fecha' },
      { title: 'Estado' },
    ],
    rows: rows.map((row) => [
      row.clientName,
      row.serviceName,
      row.professionalName,
      toDay(row.startsAt),
      APPOINTMENT_STATUS_LABELS[row.status],
    ]),
  }
}

export function incomeView({ methods, rows }: IncomeReport, period: ReportPeriod): ReportView {
  const totalCents = methods.reduce((total, { amountCents }) => total + amountCents, 0)

  return {
    ...reportHeading('ingresos', period),
    totals: [
      { label: 'Total (₡)', value: totalCents / 100 },
      ...methods.map(({ method, amountCents }) => ({
        label: `${PAYMENT_METHOD_LABELS[method]} (₡)`,
        value: amountCents / 100,
      })),
    ],
    columns: [
      { title: 'Fecha' },
      { title: 'Método' },
      { title: 'Referencia' },
      { title: 'Recibió' },
      { title: 'Monto (₡)', isNumber: true },
    ],
    rows: rows.map((row) => [
      toDay(row.paidAt),
      PAYMENT_METHOD_LABELS[row.method],
      row.reference ?? 'Sin referencia',
      row.takenByName,
      row.amountCents / 100,
    ]),
  }
}

export function clientsView(report: ClientsReport, period: ReportPeriod): ReportView {
  return {
    ...reportHeading('clientas', period),
    totals: [
      { label: 'Clientas nuevas', value: report.newClients },
      { label: 'Con consentimiento', value: report.withConsent },
    ],
    columns: [{ title: 'Clienta' }, { title: 'Registro' }, { title: 'Consentimiento' }],
    rows: report.rows.map((row) => [
      row.fullName,
      toDay(row.createdAt),
      row.consentAt ? toDay(row.consentAt) : 'Sin registrar',
    ]),
  }
}

export function suppliesView(report: SuppliesReport, period: ReportPeriod): ReportView {
  return {
    ...reportHeading('insumos', period),
    totals: [
      { label: 'Entradas registradas', value: report.entries },
      { label: 'Consumos registrados', value: report.consumptions },
      { label: 'Ajustes registrados', value: report.adjustments },
    ],
    columns: [
      { title: 'Insumo' },
      { title: 'Marca' },
      { title: 'Unidad' },
      { title: 'Entró', isNumber: true },
      { title: 'Se consumió', isNumber: true },
      { title: 'Ajuste', isNumber: true },
    ],
    rows: report.rows.map((row) => [
      row.name,
      row.brand ?? 'Sin marca',
      row.unit,
      row.entered,
      row.consumed,
      row.adjusted,
    ]),
  }
}

export function formatCell(cell: Cell): string {
  return typeof cell === 'number' ? formatQuantity(cell) : cell
}
