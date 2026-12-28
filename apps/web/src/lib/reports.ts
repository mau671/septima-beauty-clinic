import { dayInCostaRica } from '@septima/shared'
import type { ClientsReport, ReportPeriod, ReportType, SuppliesReport } from '@septima/shared'
import { formatQuantity } from './console-copy.ts'
import { formatDay } from './format.ts'

type Cell = string | number

/** Un reporte ya armado. La pantalla, el CSV y el PDF salen de acá, así siempre coinciden. */
export type ReportView = {
  title: string
  period: string
  fileName: string
  totals: Array<{ label: string; value: number }>
  columns: Array<{ title: string; isNumber?: boolean }>
  rows: Array<Array<Cell>>
}

export const REPORT_LABELS: Record<ReportType, string> = {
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
