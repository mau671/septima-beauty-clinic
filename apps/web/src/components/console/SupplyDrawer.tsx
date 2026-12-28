import type { Supplier, Supply } from '@septima/shared'
import { XIcon } from 'lucide-react'
import SupplyForm from '#/components/console/SupplyForm.tsx'
import SupplyMovements from '#/components/console/SupplyMovements.tsx'
import { Button } from '#/components/ui/button.tsx'
import {
  Drawer,
  DrawerClose,
  DrawerDescription,
  DrawerHeader,
  DrawerPopup,
  DrawerTitle,
} from '#/components/ui/drawer.tsx'
import { Tabs, TabsList, TabsPanel, TabsTab } from '#/components/ui/tabs.tsx'
import { useIsMobile } from '#/hooks/use-media-query.ts'
import { formatQuantity, supplyLabel } from '#/lib/console-copy.ts'

const PANEL_STYLE = 'flex min-h-0 flex-col'

/** Un insumo: sus movimientos y sus datos, o el formulario para registrar uno nuevo. */
export default function SupplyDrawer({
  supply,
  suppliers,
  canUpdate,
  onClose,
  onChanged,
}: {
  supply: Supply | null
  suppliers: Array<Supplier>
  canUpdate: boolean
  onClose: () => void
  onChanged: (supply: Supply, message: string) => void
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
          <DrawerTitle>{supply ? supplyLabel(supply) : 'Registrar insumo'}</DrawerTitle>
          <DrawerDescription>
            {supply
              ? `Hay ${formatQuantity(supply.stock, supply.unit)}. El mínimo es ${formatQuantity(supply.minStock, supply.unit)}.`
              : 'Los insumos son de uso interno y no se muestran en el sitio.'}
          </DrawerDescription>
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
        {supply ? (
          <Tabs className="min-h-0 flex-1" defaultValue="movements">
            <TabsList className="mx-6">
              <TabsTab value="movements">Movimientos</TabsTab>
              <TabsTab value="details">Datos</TabsTab>
            </TabsList>
            <TabsPanel className={PANEL_STYLE} value="movements">
              <SupplyMovements
                canRecord={canUpdate && supply.active}
                onRecorded={onChanged}
                supply={supply}
              />
            </TabsPanel>
            <TabsPanel className={PANEL_STYLE} value="details">
              <SupplyForm
                canSave={canUpdate}
                onSaved={onChanged}
                suppliers={suppliers}
                supply={supply}
              />
            </TabsPanel>
          </Tabs>
        ) : (
          <SupplyForm canSave onSaved={onChanged} suppliers={suppliers} supply={null} />
        )}
      </DrawerPopup>
    </Drawer>
  )
}
