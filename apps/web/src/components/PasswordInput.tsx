import { useState } from 'react'
import { Icon } from '#/components/Icon.tsx'
import { Button } from '#/components/ui/button.tsx'
import { InputGroup, InputGroupAddon, InputGroupInput } from '#/components/ui/input-group.tsx'
import type { InputProps } from '#/components/ui/input.tsx'

/**
 * Contraseña con el ojo para ver lo escrito. El botón va como addon del
 * InputGroup de coss, que es la forma que la librería da para un control dentro
 * del campo, y el icono sale del registro: morphicons lo anima al cambiar entre
 * el ojo abierto y el tachado.
 */
export function PasswordInput({ id, ...props }: Omit<InputProps, 'type'>) {
  const [visible, setVisible] = useState(false)

  return (
    <InputGroup>
      <InputGroupInput id={id} type={visible ? 'text' : 'password'} {...props} />
      <InputGroupAddon align="inline-end">
        <Button
          aria-controls={id}
          aria-label={visible ? 'Ocultar contraseña' : 'Mostrar contraseña'}
          aria-pressed={visible}
          onClick={() => setVisible(!visible)}
          size="icon-xs"
          type="button"
          variant="ghost"
        >
          <Icon name={visible ? 'eyeOff' : 'eye'} />
        </Button>
      </InputGroupAddon>
    </InputGroup>
  )
}
