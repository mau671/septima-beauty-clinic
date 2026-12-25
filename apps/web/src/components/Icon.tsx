import Add01Icon from '@hugeicons/core-free-icons/Add01Icon'
import ArrowDown01Icon from '@hugeicons/core-free-icons/ArrowDown01Icon'
import ArrowLeft01Icon from '@hugeicons/core-free-icons/ArrowLeft01Icon'
import ArrowRight01Icon from '@hugeicons/core-free-icons/ArrowRight01Icon'
import BubbleChatIcon from '@hugeicons/core-free-icons/BubbleChatIcon'
import Cancel01Icon from '@hugeicons/core-free-icons/Cancel01Icon'
import Clock01Icon from '@hugeicons/core-free-icons/Clock01Icon'
import Delete02Icon from '@hugeicons/core-free-icons/Delete02Icon'
import Download01Icon from '@hugeicons/core-free-icons/Download01Icon'
import EyeIcon from '@hugeicons/core-free-icons/EyeIcon'
import EyeOffIcon from '@hugeicons/core-free-icons/EyeOffIcon'
import Location01Icon from '@hugeicons/core-free-icons/Location01Icon'
import Mail01Icon from '@hugeicons/core-free-icons/Mail01Icon'
import Menu01Icon from '@hugeicons/core-free-icons/Menu01Icon'
import MinusSignIcon from '@hugeicons/core-free-icons/MinusSignIcon'
import Moon02Icon from '@hugeicons/core-free-icons/Moon02Icon'
import Search01Icon from '@hugeicons/core-free-icons/Search01Icon'
import ShoppingBag01Icon from '@hugeicons/core-free-icons/ShoppingBag01Icon'
import StarIcon from '@hugeicons/core-free-icons/StarIcon'
import Sun03Icon from '@hugeicons/core-free-icons/Sun03Icon'
import type { MorphIconProps } from 'morphicons/react'
import { MorphIcon } from 'morphicons/react'
import type { IconNode } from 'morphicons/react'

/**
 * Registro de los iconos de Hugeicons que usa la web. Los datos de icono se
 * importan acá y no en cada archivo: quien dibuja un icono pide su nombre.
 */
const ICONS = {
  add: Add01Icon,
  arrowDown: ArrowDown01Icon,
  arrowLeft: ArrowLeft01Icon,
  arrowRight: ArrowRight01Icon,
  bag: ShoppingBag01Icon,
  chat: BubbleChatIcon,
  clock: Clock01Icon,
  close: Cancel01Icon,
  delete: Delete02Icon,
  download: Download01Icon,
  eye: EyeIcon,
  eyeOff: EyeOffIcon,
  location: Location01Icon,
  mail: Mail01Icon,
  menu: Menu01Icon,
  minus: MinusSignIcon,
  moon: Moon02Icon,
  search: Search01Icon,
  star: StarIcon,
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
