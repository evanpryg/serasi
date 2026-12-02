import { useEffect, useRef, useState } from 'react'
import { MoreHorizontal, Pencil, Plus, Trash2 } from 'lucide-react'
import { Sheet } from '@/components/ui/Sheet'
import { Button } from '@/components/ui/Button'
import { IconButton, ListCard, SectionLabel } from '@/components/ui/PageKit'
import { cn } from '@/lib/cn'
import { formatRupiah } from '@/lib/format'
import type { CategorySummary } from '@/lib/finance'
import type { BudgetCategory, BudgetEvent, Expense } from '@/lib/database.types'
import type { CategoryInput, ExpenseInput } from '@/hooks/usePlanningData'
import { CategoryForm } from './CategoryForm'
import { ItemForm, actualPatch } from './ItemForm'
import { RincianDetail, RincianRow, VendorContracts, type RowPanel, type VendorLine } from './CategoryCard'

type CategorySheetProps = {
  category: BudgetCategory
  summary: CategorySummary | undefined
  items: Expense[]
  vendors: VendorLine[]
  events: BudgetEvent[]
  existingNames: (eventId: string | null) => string[]
  onClose: () => void
  onAddItem: (input: ExpenseInput) => Promise<void>
  onUpdateItem: (id: string, input: Partial<ExpenseInput>) => Promise<void>
  onAskDeleteItem: (item: Expense) => void
  onUpdateCategory: (input: CategoryInput) => Promise<void>
  onAskDeleteCategory: () => void
  uploadPhoto: (file: File) => Promise<string>
  removePhoto: (path: string | null | undefined) => Promise<void>
}

type View = { kind: 'list' } | { kind: 'detail'; id: string } | { kind: 'editItem'; id: string } | { kind: 'editPos' }

/**
 * Lembar Kebutuhan (#pos-<id>): daftar rincian dengan chip Bayar/Lunas, detail rincian di dalam lembar,
 * kontrak vendor (hanya baca), dan "Tambah rincian" yang tetap terbuka setelah menyimpan.
 */
export function CategorySheet({
  category,
  summary,
  items,
  vendors,
  events,
  existingNames,
  onClose,
  onAddItem,
  onUpdateItem,
  onAskDeleteItem,
  onUpdateCategory,
  onAskDeleteCategory,
  uploadPhoto,
  removePhoto,
}: CategorySheetProps) {
  const [view, setView] = useState<View>({ kind: 'list' })
  const [panel, setPanel] = useState<RowPanel>(null)
  const [adding, setAdding] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  const addRef = useRef<HTMLDivElement>(null)

  const planned = category.planned_amount
  const left = summary?.left ?? planned
  const over = left < 0
  const viewItem = view.kind === 'detail' || view.kind === 'editItem' ? items.find((i) => i.id === view.id) : undefined

  // Rincian yang dibuka sudah dihapus: kembali ke daftar.
  useEffect(() => {
    if ((view.kind === 'detail' || view.kind === 'editItem') && !viewItem) setView({ kind: 'list' })
  }, [view, viewItem])

  /** Simpan perubahan rincian; foto lama dihapus dari storage bila diganti/dihapus. */
  async function saveItem(item: Expense, input: Partial<ExpenseInput>) {
    await onUpdateItem(item.id, input)
    if (input.proof_path !== undefined && input.proof_path !== item.proof_path) void removePhoto(item.proof_path)
  }

  function startAdding() {
    setAdding(true)
    setPanel(null)
    requestAnimationFrame(() => addRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }))
  }

  const menu = (
    <div className="relative">
      <IconButton
        label="Pilihan kebutuhan"
        aria-haspopup="menu"
        aria-expanded={menuOpen}
        onClick={() => setMenuOpen((v) => !v)}
      >
        <MoreHorizontal className="size-5" aria-hidden />
      </IconButton>
      {menuOpen && (
        <HeaderMenu
          onClose={() => setMenuOpen(false)}
          onEdit={() => {
            setMenuOpen(false)
            setAdding(false)
            setView({ kind: 'editPos' })
          }}
          onDelete={() => {
            setMenuOpen(false)
            onAskDeleteCategory()
          }}
        />
      )}
    </div>
  )

  const showFooter = view.kind === 'list' && !adding

  return (
    <Sheet
      open
      onClose={onClose}
      title={category.name}
      description={
        <span className="tabular">
          Anggaran {formatRupiah(planned)} ·{' '}
          <span className={cn(over && 'font-medium text-danger')}>
            {over ? 'lebih' : 'sisa'} {formatRupiah(Math.abs(left))}
          </span>
        </span>
      }
      headerAction={menu}
      size={items.length > 4 ? 'tall' : 'auto'}
      footer={
        showFooter ? (
          <Button variant="secondary" className="w-full" icon={<Plus className="size-4" aria-hidden />} onClick={startAdding}>
            Tambah rincian
          </Button>
        ) : undefined
      }
    >
      {view.kind === 'editPos' && (
        <CategoryForm
          initial={category}
          events={events}
          existingNames={existingNames}
          onSubmit={async (input) => {
            await onUpdateCategory(input)
            setView({ kind: 'list' })
          }}
          onCancel={() => setView({ kind: 'list' })}
        />
      )}

      {view.kind === 'detail' && viewItem && (
        <RincianDetail
          item={viewItem}
          onBack={() => setView({ kind: 'list' })}
          onEdit={() => setView({ kind: 'editItem', id: viewItem.id })}
          onDelete={() => onAskDeleteItem(viewItem)}
          onAddPhoto={async (file) => saveItem(viewItem, { proof_path: await uploadPhoto(file) })}
        />
      )}

      {view.kind === 'editItem' && viewItem && (
        <ItemForm
          initial={viewItem}
          remainingBefore={left + (viewItem.status === 'cancelled' ? 0 : viewItem.amount)}
          uploadPhoto={uploadPhoto}
          onSubmit={async (input) => {
            await saveItem(viewItem, input)
            setView({ kind: 'detail', id: viewItem.id })
          }}
          onCancel={() => setView({ kind: 'detail', id: viewItem.id })}
          autoFocus
        />
      )}

      {view.kind === 'list' && (
        <>
          {category.notes && <p className="whitespace-pre-line text-meta text-ink-muted">{category.notes}</p>}

          <section aria-labelledby="rincian-label">
            <SectionLabel id="rincian-label">Rincian</SectionLabel>
            {items.length === 0 ? (
              <p className="rounded-card border border-dashed border-border-strong px-4 py-4 text-meta text-ink-muted">
                Belum ada rincian. Tambah barang atau biaya yang mau dibayar, lalu ketuk Bayar saat sudah dibayar.
              </p>
            ) : (
              <ListCard>
                {items.map((item) => (
                  <RincianRow
                    key={item.id}
                    item={item}
                    panel={panel}
                    onPanel={setPanel}
                    onOpenDetail={() => {
                      setPanel(null)
                      setAdding(false)
                      setView({ kind: 'detail', id: item.id })
                    }}
                    onMarkPaid={async (actual, date) => {
                      await onUpdateItem(item.id, { status: 'paid', expense_date: date, ...actualPatch(item, item.amount, actual) })
                      setPanel(null)
                    }}
                    onMarkUnpaid={async () => {
                      await onUpdateItem(item.id, { status: 'planned' })
                      setPanel(null)
                    }}
                  />
                ))}
              </ListCard>
            )}
          </section>

          {adding && (
            <div ref={addRef} className="scroll-mb-4">
              <ItemForm
                remainingBefore={left}
                uploadPhoto={uploadPhoto}
                onSubmit={onAddItem}
                onCancel={() => setAdding(false)}
                autoFocus
              />
            </div>
          )}

          <VendorContracts vendors={vendors} />
        </>
      )}
    </Sheet>
  )
}

/** Menu kecil di kepala lembar: Ubah kebutuhan / Hapus kebutuhan. Tutup dengan Escape atau ketuk di luar. */
function HeaderMenu({ onClose, onEdit, onDelete }: { onClose: () => void; onEdit: () => void; onDelete: () => void }) {
  const ref = useRef<HTMLDivElement>(null)
  const onCloseRef = useRef(onClose)
  onCloseRef.current = onClose

  useEffect(() => {
    ref.current?.querySelector<HTMLElement>('[role="menuitem"]')?.focus()
    const onPointer = (e: PointerEvent) => {
      const trigger = ref.current?.parentElement
      if (trigger && !trigger.contains(e.target as Node)) onCloseRef.current()
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      // Escape menutup menu saja, bukan lembarnya.
      e.preventDefault()
      e.stopPropagation()
      onCloseRef.current()
      ref.current?.parentElement?.querySelector<HTMLElement>('button')?.focus()
    }
    document.addEventListener('pointerdown', onPointer)
    window.addEventListener('keydown', onKey, true)
    return () => {
      document.removeEventListener('pointerdown', onPointer)
      window.removeEventListener('keydown', onKey, true)
    }
  }, [])

  function onMenuKey(e: React.KeyboardEvent<HTMLDivElement>) {
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return
    e.preventDefault()
    const items = [...(ref.current?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? [])]
    const idx = items.indexOf(document.activeElement as HTMLElement)
    const next = e.key === 'ArrowDown' ? (idx + 1) % items.length : (idx - 1 + items.length) % items.length
    items[next]?.focus()
  }

  const itemClass =
    'flex min-h-11 w-full cursor-pointer items-center gap-2.5 px-3.5 text-left text-sm font-medium transition-colors focus-visible:bg-surface-muted focus-visible:outline-none'

  return (
    <div
      ref={ref}
      role="menu"
      aria-label="Pilihan kebutuhan"
      onKeyDown={onMenuKey}
      className="animate-fade-up absolute right-0 top-full z-10 mt-1 w-52 overflow-hidden rounded-xl border border-border bg-surface py-1 shadow-pop"
    >
      <button type="button" role="menuitem" onClick={onEdit} className={cn(itemClass, 'text-ink hover:bg-surface-muted')}>
        <Pencil className="size-4 text-ink-subtle" aria-hidden />
        Ubah kebutuhan
      </button>
      <button type="button" role="menuitem" onClick={onDelete} className={cn(itemClass, 'text-danger hover:bg-danger-soft')}>
        <Trash2 className="size-4" aria-hidden />
        Hapus kebutuhan
      </button>
    </div>
  )
}
