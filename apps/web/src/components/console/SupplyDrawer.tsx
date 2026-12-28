import type { Supplier, Supply } from '@septima/shared'
import ConsoleDrawer from '#/components/console/ConsoleDrawer.tsx'
import SupplyForm from '#/components/console/SupplyForm.tsx'
import SupplyMovements from '#/components/console/SupplyMovements.tsx'
import { Tabs, TabsList, TabsPanel, TabsTab } from '#/components/ui/tabs.tsx'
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
  return (
    <ConsoleDrawer
      title={supply ? supplyLabel(supply) : 'Registrar insumo'}
      description={
        supply
          ? `Hay ${formatQuantity(supply.stock, supply.unit)}. El mínimo es ${formatQuantity(supply.minStock, supply.unit)}.`
          : 'Los insumos son de uso interno y no se muestran en el sitio.'
      }
      onClose={onClose}
    >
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
    </ConsoleDrawer>
  )
}
