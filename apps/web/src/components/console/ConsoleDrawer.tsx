import { XIcon } from 'lucide-react'
import { Button } from '#/components/ui/button.tsx'
import {
  Drawer,
  DrawerClose,
  DrawerDescription,
  DrawerHeader,
  DrawerPopup,
  DrawerTitle,
} from '#/components/ui/drawer.tsx'
import { useIsMobile } from '#/hooks/use-media-query.ts'

/** El panel de un registro: sale a la derecha, y en el teléfono desde abajo. */
export default function ConsoleDrawer({
  title,
  description,
  onClose,
  children,
}: {
  title: string
  description: string
  onClose: () => void
  children: React.ReactNode
}) {
  const isMobile = useIsMobile()

  return (
    <Drawer
      onOpenChange={(open) => {
        if (!open) {
          onClose()
        }
      }}
      open
      position={isMobile ? 'bottom' : 'right'}
    >
      <DrawerPopup showBar={isMobile} variant={isMobile ? 'default' : 'inset'}>
        <DrawerHeader className="relative">
          <DrawerTitle>{title}</DrawerTitle>
          <DrawerDescription>{description}</DrawerDescription>
          <DrawerClose
            aria-label="Cerrar"
            render={
              <Button
                className="absolute end-3 top-3 rounded-full"
                size="icon-sm"
                variant="ghost"
              />
            }
          >
            <XIcon />
          </DrawerClose>
        </DrawerHeader>
        {children}
      </DrawerPopup>
    </Drawer>
  )
}
