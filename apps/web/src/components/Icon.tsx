import Moon02Icon from '@hugeicons/core-free-icons/Moon02Icon'
import Sun03Icon from '@hugeicons/core-free-icons/Sun03Icon'
import type { MorphIconProps } from 'morphicons/react'
import { MorphIcon } from 'morphicons/react'
import type { IconNode } from 'morphicons/react'

/**
 * Registro de los iconos de Hugeicons que usa la web. Los datos de icono se
 * importan acá y no en cada archivo: quien dibuja un icono pide su nombre.
 */
const ICONS = {
  moon: Moon02Icon,
  sun: Sun03Icon,
} satisfies Record<string, IconNode>

export type IconName = keyof typeof ICONS

export interface IconProps extends Omit<MorphIconProps, 'icon'> {
  name: IconName
}

/**
 * Dibuja un icono del registro. Morphicons anima la transición cuando cambia
 * el nombre, así que sirve igual para un icono quieto que para un estado.
 * El trazo va a 1.5 porque es el grosor con el que vienen dibujados, el muelle
 * es `smooth` porque el cambio de icono es un detalle y no un anuncio, y con
 * `reducedMotion="user"` quien pidió menos movimiento ve el cambio de golpe.
 */
export function Icon({
  name,
  spring = 'smooth',
  strokeWidth = 1.5,
  reducedMotion = 'user',
  ...props
}: IconProps) {
  return (
    <MorphIcon
      icon={ICONS[name]}
      reducedMotion={reducedMotion}
      spring={spring}
      strokeWidth={strokeWidth}
      {...props}
    />
  )
}
