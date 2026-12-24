import { PixelsAvatar } from '@winkfold/avatars/pixels'

/**
 * El avatar de una cuenta, con los sprites de píxeles de Winkfold en forma de
 * círculo. La cara sale del nombre, así que la misma cuenta se ve igual en la
 * barra lateral y en la tabla sin guardar nada.
 *
 * El movimiento va en `hover`: un avatar que se anima solo, todo el tiempo, es
 * ruido al lado de la navegación.
 */
export default function AccountAvatar({
  name,
  size = 32,
  className,
}: {
  name: string
  size?: number
  className?: string
}) {
  return (
    <PixelsAvatar
      alt=""
      aria-hidden="true"
      className={className}
      interactive={false}
      motion="hover"
      name={name}
      shape="circle"
      size={size}
    />
  )
}
