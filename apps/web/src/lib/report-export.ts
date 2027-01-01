import { loadLogo, toLines, toPdfText } from './pdf.ts'
import { formatCell } from './reports.ts'
import type { ReportView } from './reports.ts'

function toCsvCell(cell: string | number): string {
  if (typeof cell === 'number') {
    return String(cell)
  }

  // Un texto que empieza así, Excel lo ejecutaría como fórmula.
  const safe = /^[=+\-@\t\r]/.test(cell) ? `'${cell}` : cell

  return `"${safe.replaceAll('"', '""')}"`
}

export function downloadReportCsv(report: ReportView): void {
  const lines = [
    [report.title],
    [report.period],
    ...report.totals.map(({ label, value }) => [label, value]),
    [],
    report.columns.map((column) => column.title),
    ...report.rows,
  ]
  // La marca inicial y el punto y coma hacen que Excel en español lo abra bien.
  const text = `\uFEFF${lines.map((line) => line.map(toCsvCell).join(';')).join('\r\n')}`
  const url = URL.createObjectURL(new Blob([text], { type: 'text/csv;charset=utf-8' }))
  const link = document.createElement('a')

  link.href = url
  link.download = `${report.fileName}.csv`
  link.click()
  URL.revokeObjectURL(url)
}

const LEFT = 20
const RIGHT = 190
const PAGE_END = 275
const LINE_HEIGHT = 5
const FIRST_COLUMN_WIDTH = 44

export async function downloadReportPdf(report: ReportView): Promise<void> {
  // Se elimina en el build del servidor: jsPDF no entra al Worker.
  if (import.meta.env.SSR) {
    return
  }

  const [{ jsPDF }, logo] = await Promise.all([import('jspdf'), loadLogo()])
  const doc = new jsPDF({ unit: 'mm', format: 'a4' })
  const columnWidth = (RIGHT - LEFT - FIRST_COLUMN_WIDTH) / (report.columns.length - 1)
  let y = 20

  function drawRow(cells: Array<string>) {
    const wrapped = cells.map((cell, index) => {
      const width = index === 0 ? FIRST_COLUMN_WIDTH : columnWidth
      const text = toPdfText(cell)

      return toLines(doc.splitTextToSize(text, width - 3), text)
    })
    const height = Math.max(...wrapped.map((lines) => lines.length)) * LINE_HEIGHT

    if (y + height > PAGE_END) {
      doc.addPage()
      y = 20
    }

    for (const [index, lines] of wrapped.entries()) {
      const start = index === 0 ? LEFT : LEFT + FIRST_COLUMN_WIDTH + (index - 1) * columnWidth

      if (report.columns[index].isNumber) {
        doc.text(lines, start + columnWidth, y, { align: 'right' })
      } else {
        doc.text(lines, start, y)
      }
    }

    y += height + 2
  }

  if (logo) {
    doc.addImage(logo, 'PNG', LEFT, y - 4, 24, 24)
  }

  doc.setFont('helvetica', 'bold').setFontSize(14)
  doc.text(report.title, RIGHT, y + 4, { align: 'right' })
  doc.setFont('helvetica', 'normal').setFontSize(10).setTextColor(90)
  doc.text(toPdfText(report.period), RIGHT, y + 10, { align: 'right' })
  y += 32

  doc.setTextColor(40)

  for (const { label, value } of report.totals) {
    doc.text(toPdfText(`${label}: ${formatCell(value)}`), LEFT, y)
    y += 6
  }

  y += 6
  doc.setFont('helvetica', 'bold')
  drawRow(report.columns.map((column) => column.title))
  doc.setDrawColor(220).line(LEFT, y - 4, RIGHT, y - 4)
  y += 2
  doc.setFont('helvetica', 'normal')

  for (const row of report.rows) {
    drawRow(row.map(formatCell))
  }

  await doc.save(`${report.fileName}.pdf`, { returnPromise: true })
}
