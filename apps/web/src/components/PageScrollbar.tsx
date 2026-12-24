import type { PartialOptions } from 'overlayscrollbars'
import { useOverlayScrollbars } from 'overlayscrollbars-react'
import { useEffect } from 'react'

/**
 * La barra de scroll del documento, con OverlayScrollbars.
 *
 * La librería reemplaza la nativa por una propia —y arrastrable—, así que se ve
 * igual en todos los motores. Hace falta porque la nativa no se deja corregir:
 * en Gecko sobre GTK es el overlay del sistema y se ensancha al pasar el
 * puntero, y en Chromium reserva una franja que con el riel transparente se ve
 * del color del papel. `os-theme-septima`, en `styles.css`, la deja de 8 px, sin
 * riel y con un pulgar que solo cambia de tono.
 *
 * La cancelación por barras flotantes queda apagada a propósito: si el motor
 * informa barras overlay, la nativa ya está oculta por CSS y no habría ninguna.
 */
const OPTIONS: PartialOptions = {
  scrollbars: {
    theme: 'os-theme-septima',
    autoHide: 'never',
    clickScroll: false,
    dragScroll: true,
  },
}

export default function PageScrollbar() {
  const [initialize, instance] = useOverlayScrollbars({ options: OPTIONS })

  useEffect(() => {
    initialize({
      target: document.body,
      cancel: { nativeScrollbarsOverlaid: false, body: null },
    })

    return () => {
      instance()?.destroy()
    }
  }, [initialize, instance])

  return null
}
