import { useState } from 'react'
import { CircleAlertIcon, DownloadIcon } from 'lucide-react'
import ActionButton from '#/components/console/ActionButton.tsx'
import { TableHeadRow } from '#/components/console/TableChrome.tsx'
import { Alert, AlertTitle } from '#/components/ui/alert.tsx'
import { Frame } from '#/components/ui/frame.tsx'
import { Table, TableBody, TableCell, TableHead, TableRow } from '#/components/ui/table.tsx'
import { errorCopy } from '#/lib/console-copy.ts'
import { downloadReportCsv, downloadReportPdf } from '#/lib/report-export.ts'
import { formatCell } from '#/lib/reports.ts'
import type { ReportView } from '#/lib/reports.ts'
import { cn } from '#/lib/utils.ts'

const EXPORTS = [
  { label: 'Descargar PDF', download: downloadReportPdf },
  { label: 'Descargar CSV', download: downloadReportCsv },
]

/** Los totales y el detalle de un reporte, con su descarga. */
export default function ReportResult({ report }: { report: ReportView }) {
  const [exporting, setExporting] = useState<string | null>(null)
  const [hasFailed, setHasFailed] = useState(false)
  const isEmpty = report.rows.length === 0

  async function handleExport({ label, download }: (typeof EXPORTS)[number]) {
    setExporting(label)
    setHasFailed(false)

    try {
      await Promise.resolve(download(report))
    } catch {
      setHasFailed(true)
    } finally {
      setExporting(null)
    }
  }

  return (
    <section className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="font-semibold text-lg">{report.title}</h2>
          <p className="text-muted-foreground text-sm">{report.period}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {EXPORTS.map((item) => (
            <ActionButton
              disabled={isEmpty || exporting !== null}
              key={item.label}
              loading={exporting === item.label}
              onClick={() => {
                void handleExport(item)
              }}
              variant="outline"
            >
              <DownloadIcon />
              {item.label}
            </ActionButton>
          ))}
        </div>
      </div>

      {hasFailed ? (
        <Alert variant="error">
          <CircleAlertIcon />
          <AlertTitle>{errorCopy('export_failed')}</AlertTitle>
        </Alert>
      ) : null}

      <dl className="grid gap-3 sm:grid-cols-3">
        {report.totals.map(({ label, value }) => (
          <div className="rounded-lg bg-brand-beige/40 p-4" key={label}>
            <dt className="text-muted-foreground text-sm">{label}</dt>
            <dd className="font-semibold text-2xl tabular-nums">{formatCell(value)}</dd>
          </div>
        ))}
      </dl>

      <Frame className="w-full bg-brand-beige/40">
        <Table variant="card">
          <TableHeadRow>
            {report.columns.map((column) => (
              <TableHead className={cn(column.isNumber && 'text-right')} key={column.title}>
                {column.title}
              </TableHead>
            ))}
          </TableHeadRow>
          <TableBody>
            {report.rows.map((row, rowIndex) => (
              // El reporte no se reordena, así que la posición identifica la fila.
              <TableRow key={rowIndex}>
                {row.map((cell, index) => (
                  <TableCell
                    className={cn(report.columns[index].isNumber && 'text-right tabular-nums')}
                    key={report.columns[index].title}
                  >
                    {formatCell(cell)}
                  </TableCell>
                ))}
              </TableRow>
            ))}
            {isEmpty ? (
              <TableRow>
                <TableCell className="h-24 text-center" colSpan={report.columns.length}>
                  No hay datos en este período.
                </TableCell>
              </TableRow>
            ) : null}
          </TableBody>
        </Table>
      </Frame>
    </section>
  )
}
