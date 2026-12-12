'use client'

import { createContext, useContext, useId, useState } from 'react'
import { DndContext, KeyboardSensor, PointerSensor, useSensor, useSensors, type Announcements, type CollisionDetection, type DragEndEvent } from '@dnd-kit/core'
import { arrayMove, SortableContext, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { ChevronRight, ChevronsDownUp, ChevronsUpDown, Copy, GripVertical, Plus, Trash } from 'lucide-react'
import { emptyLike, isLongText, isObject, itemTitle, looksLikeImage, words, type Path } from './json'
import { Switch } from './Switch'

type EditorApi = {
  update: (path: Path, value: unknown) => void
  // Removes one list item and offers Undo.
  removeItem: (listPath: Path, list: unknown[], index: number) => void
  imageBase: string | null
}

export const EditorContext = createContext<EditorApi | null>(null)
const useEditor = () => {
  const api = useContext(EditorContext)
  if (!api) throw new Error('EditorContext missing')
  return api
}

const pathId = (path: Path) => `f-${path.join('-').replace(/[^a-zA-Z0-9_-]/g, '_') || 'root'}`

function Thumb({ src }: { src: string }) {
  const { imageBase } = useEditor()
  const [failed, setFailed] = useState<string | null>(null)
  if (!imageBase || failed === src) return null
  const url = /^https?:\/\//.test(src) ? src : `${imageBase}${src.startsWith('/') ? '' : '/'}${src}`
  return (
    // A plain img: the picture lives on the public site, not in this app, and only a small preview is wanted.
    // eslint-disable-next-line @next/next/no-img-element
    <img className="cms-thumb" src={url} alt="" loading="lazy" onError={() => setFailed(src)} />
  )
}

function StringField({ value, path, label }: { value: string; path: Path; label: string }) {
  const { update } = useEditor()
  // Decided once, so the control does not swap (and lose focus) while typing past the threshold.
  const [long] = useState(() => isLongText(value))
  const id = pathId(path)
  return (
    <div className="field cms-field">
      <label htmlFor={id}>{label}</label>
      <div className={looksLikeImage(value) ? 'cms-image-row' : undefined}>
        {looksLikeImage(value) ? <Thumb src={value} /> : null}
        {long ? (
          <textarea id={id} className="textarea" value={value} rows={Math.min(10, Math.max(3, Math.ceil(value.length / 90)))} onChange={(e) => update(path, e.target.value)} />
        ) : (
          <input id={id} className="input" value={value} onChange={(e) => update(path, e.target.value)} />
        )}
      </div>
    </div>
  )
}

function NullField({ path, label }: { path: Path; label: string }) {
  const { update } = useEditor()
  const id = pathId(path)
  return (
    <div className="field cms-field">
      <label htmlFor={id}>{label}</label>
      <input id={id} className="input" value="" placeholder="Empty" onChange={(e) => update(path, e.target.value === '' ? null : e.target.value)} />
    </div>
  )
}

function NumberField({ value, path, label }: { value: number; path: Path; label: string }) {
  const { update } = useEditor()
  const [text, setText] = useState(String(value))
  const [last, setLast] = useState(value)
  // Follow outside changes (Discard, Undo) without fighting the user's typing.
  if (last !== value) {
    setLast(value)
    if (Number(text) !== value) setText(String(value))
  }
  const id = pathId(path)
  const invalid = text.trim() === '' || !Number.isFinite(Number(text))
  return (
    <div className="field cms-field">
      <label htmlFor={id}>{label}</label>
      <input
        id={id}
        className="input cms-number"
        inputMode="decimal"
        value={text}
        aria-invalid={invalid}
        aria-describedby={invalid ? `${id}-err` : undefined}
        onChange={(e) => {
          setText(e.target.value)
          const n = Number(e.target.value)
          if (e.target.value.trim() !== '' && Number.isFinite(n)) update(path, n)
        }}
      />
      {invalid ? (
        <span id={`${id}-err`} className="cms-field-error">
          Enter a number. The last valid value is kept.
        </span>
      ) : null}
    </div>
  )
}

function BoolField({ value, path, label }: { value: boolean; path: Path; label: string }) {
  const { update } = useEditor()
  const id = pathId(path)
  return (
    <div className="cms-bool">
      <span id={id} className="cms-bool-label">
        {label}
      </span>
      <Switch checked={value} onChange={(v) => update(path, v)} labelledBy={id} onText="Yes" offText="No" />
    </div>
  )
}

function ObjectFields({ value, path }: { value: Record<string, unknown>; path: Path }) {
  return (
    <div className="cms-fields">
      {Object.entries(value).map(([k, v]) => (
        <ValueField key={k} value={v} path={[...path, k]} label={words(k)} />
      ))}
    </div>
  )
}

// One value of any JSON kind, with its label.
export function ValueField({ value, path, label }: { value: unknown; path: Path; label: string }) {
  if (typeof value === 'string') return <StringField value={value} path={path} label={label} />
  if (typeof value === 'number') return <NumberField value={value} path={path} label={label} />
  if (typeof value === 'boolean') return <BoolField value={value} path={path} label={label} />
  if (value === null || value === undefined) return <NullField path={path} label={label} />
  if (Array.isArray(value)) return <SortableList items={value} path={path} label={label} />
  if (isObject(value)) {
    if (path.length === 0) return <ObjectFields value={value} path={path} />
    return (
      <fieldset className="cms-group">
        <legend>{label}</legend>
        <ObjectFields value={value} path={path} />
      </fieldset>
    )
  }
  return null
}

// Nearest edge, not nearest centre: the keyboard moves an item so its top meets the item above or its bottom meets
// the item below. With centres, a tall (expanded) item never got past a short neighbour.
const nearestEdge: CollisionDetection = ({ collisionRect, droppableRects, droppableContainers }) =>
  droppableContainers
    .flatMap((container) => {
      const rect = droppableRects.get(container.id)
      if (!rect) return []
      const value = Math.min(Math.abs(rect.top - collisionRect.top), Math.abs(rect.top + rect.height - (collisionRect.top + collisionRect.height)))
      return [{ id: container.id, data: { droppableContainer: container, value } }]
    })
    .sort((a, b) => a.data.value - b.data.value)

let idSeed = 0
const newIds = (n: number) => Array.from({ length: n }, () => `i${++idSeed}`)

// A list: drag handle (pointer or keyboard), collapsible items, add, duplicate and remove with undo.
export function SortableList({ items, path, label }: { items: unknown[]; path: Path; label: string }) {
  const { update, removeItem } = useEditor()
  const dndId = useId()
  const headingId = `${pathId(path)}-h`
  const [ids, setIds] = useState(() => newIds(items.length))
  const [open, setOpen] = useState<Set<string>>(() => new Set())
  // Items keep their ids through moves; an outside change in length (Undo, Discard) issues fresh ones.
  if (ids.length !== items.length) setIds(newIds(items.length))
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 4 } }), useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }))
  const objects = items.some((i) => isObject(i) || Array.isArray(i))
  const titleOf = (id: string | number) => {
    const i = ids.indexOf(String(id))
    return i >= 0 ? `"${itemTitle(items[i], i)}"` : 'the item'
  }
  const posOf = (id: string | number | undefined) => (id === undefined ? 0 : ids.indexOf(String(id)) + 1)

  const announcements: Announcements = {
    onDragStart: ({ active }) => `Picked up ${titleOf(active.id)}, position ${posOf(active.id)} of ${ids.length}.`,
    onDragOver: ({ active, over }) => (over ? `${titleOf(active.id)} is now at position ${posOf(over.id)} of ${ids.length}.` : `${titleOf(active.id)} is not over the list.`),
    onDragEnd: ({ active, over }) => (over ? `${titleOf(active.id)} dropped at position ${posOf(over.id)} of ${ids.length}.` : `${titleOf(active.id)} dropped. Order unchanged.`),
    onDragCancel: ({ active }) => `Moving cancelled. ${titleOf(active.id)} is back at position ${posOf(active.id)}.`,
  }

  function onDragEnd({ active, over }: DragEndEvent) {
    if (!over || active.id === over.id) return
    const from = ids.indexOf(String(active.id))
    const to = ids.indexOf(String(over.id))
    if (from < 0 || to < 0) return
    setIds(arrayMove(ids, from, to))
    update(path, arrayMove(items, from, to))
  }

  function add() {
    const fresh = emptyLike(items[0])
    const [id] = newIds(1)
    setIds([...ids, id])
    setOpen((s) => new Set(s).add(id))
    update(path, [...items, fresh])
  }
  function duplicate(i: number) {
    const [id] = newIds(1)
    setIds([...ids.slice(0, i + 1), id, ...ids.slice(i + 1)])
    setOpen((s) => new Set(s).add(id))
    update(path, [...items.slice(0, i + 1), structuredClone(items[i]), ...items.slice(i + 1)])
  }
  function remove(i: number) {
    setIds(ids.filter((_, j) => j !== i))
    removeItem(path, items, i)
  }
  const toggle = (id: string) =>
    setOpen((s) => {
      const next = new Set(s)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })

  return (
    <section className="cms-list" aria-labelledby={headingId}>
      <div className="cms-list-head">
        <h3 id={headingId}>{label}</h3>
        <span className="sec-meta">{items.length === 1 ? '1 item' : `${items.length} items`}</span>
        {objects && items.length > 1 ? (
          <span className="cms-list-tools">
            <button type="button" className="btn btn-ghost btn-tiny" onClick={() => setOpen(new Set(ids))}>
              <ChevronsUpDown className="icon-xs" aria-hidden="true" />
              Expand all
            </button>
            <button type="button" className="btn btn-ghost btn-tiny" onClick={() => setOpen(new Set())}>
              <ChevronsDownUp className="icon-xs" aria-hidden="true" />
              Collapse all
            </button>
          </span>
        ) : null}
      </div>
      {items.length ? (
        <DndContext
          id={dndId}
          sensors={sensors}
          collisionDetection={nearestEdge}
          onDragEnd={onDragEnd}
          accessibility={{
            announcements,
            screenReaderInstructions: { draggable: 'To move an item, press Space or Enter to pick it up. Use the up and down arrow keys to move it, Space or Enter to drop it, or Escape to cancel.' },
          }}
        >
          <SortableContext items={ids} strategy={verticalListSortingStrategy}>
            <ol className="cms-items">
              {items.map((item, i) => (
                <SortableItem key={ids[i] ?? i} id={ids[i] ?? String(i)} item={item} index={i} path={[...path, i]} expanded={open.has(ids[i] ?? '')} onToggle={() => toggle(ids[i] ?? '')} onDuplicate={() => duplicate(i)} onRemove={() => remove(i)} />
              ))}
            </ol>
          </SortableContext>
        </DndContext>
      ) : (
        <p className="cms-list-empty">This list is empty.</p>
      )}
      <div>
        {items.length ? (
          <button type="button" className="btn btn-quiet btn-tiny" onClick={add}>
            <Plus className="icon-xs" aria-hidden="true" />
            Add item
          </button>
        ) : (
          <p className="meta">With no item to copy the shape from, new items cannot be added here. Undo a removal, or restore an earlier version from History.</p>
        )}
      </div>
    </section>
  )
}

function SortableItem({ id, item, index, path, expanded, onToggle, onDuplicate, onRemove }: { id: string; item: unknown; index: number; path: Path; expanded: boolean; onToggle: () => void; onDuplicate: () => void; onRemove: () => void }) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({ id })
  const title = itemTitle(item, index)
  const complex = isObject(item) || Array.isArray(item)
  const bodyId = `${pathId(path)}-body`
  const style = { transform: CSS.Translate.toString(transform), transition }
  const handle = (
    <button type="button" ref={setActivatorNodeRef} className="cms-handle" {...attributes} {...listeners} aria-label={`Move "${title}", position ${index + 1}`}>
      <GripVertical className="icon-sm" aria-hidden="true" />
    </button>
  )
  const actions = (
    <span className="cms-item-actions">
      <button type="button" className="btn btn-ghost btn-icon btn-tiny" onClick={onDuplicate} aria-label={`Duplicate "${title}"`} title="Duplicate">
        <Copy className="icon-xs" aria-hidden="true" />
      </button>
      <button type="button" className="btn btn-ghost btn-icon btn-tiny cms-remove" onClick={onRemove} aria-label={`Remove "${title}"`} title="Remove">
        <Trash className="icon-xs" aria-hidden="true" />
      </button>
    </span>
  )
  if (!complex) {
    return (
      <li ref={setNodeRef} style={style} className="cms-item cms-item-flat" data-dragging={isDragging}>
        {handle}
        <div className="cms-item-flat-field">
          <ValueField value={item} path={path} label={`Item ${index + 1}`} />
        </div>
        {actions}
      </li>
    )
  }
  return (
    <li ref={setNodeRef} style={style} className="cms-item" data-dragging={isDragging}>
      <div className="cms-item-head">
        {handle}
        <button type="button" className="cms-item-toggle" aria-expanded={expanded} aria-controls={bodyId} onClick={onToggle}>
          <ChevronRight className="icon-sm cms-chevron" aria-hidden="true" />
          <span className="cms-item-index num">{index + 1}</span>
          <span className="cms-item-title">{title}</span>
        </button>
        {actions}
      </div>
      {expanded ? (
        <div id={bodyId} className="cms-item-body">
          {isObject(item) ? <ObjectFields value={item} path={path} /> : <ValueField value={item} path={path} label="Items" />}
        </div>
      ) : null}
    </li>
  )
}

// layout.* documents: the page's sections in order, each with a visibility switch.
export function LayoutEditor({ sections, labels }: { sections: { id: string; visible: boolean }[]; labels?: Record<string, string> }) {
  const { update } = useEditor()
  const dndId = useId()
  const ids = sections.map((s) => s.id)
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 4 } }), useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }))
  const name = (id: string | number) => labels?.[String(id)] ?? words(String(id))
  const pos = (id: string | number | undefined) => (id === undefined ? 0 : ids.indexOf(String(id)) + 1)
  return (
    <section className="cms-list" aria-labelledby="layout-h">
      <div className="cms-list-head">
        <h3 id="layout-h">Sections, top to bottom</h3>
        <span className="sec-meta">
          {sections.filter((s) => s.visible !== false).length} of {sections.length} shown
        </span>
      </div>
      <p className="meta">Drag a section to change where it appears on the page. Hidden sections stay in the list so you can show them again.</p>
      <DndContext
        id={dndId}
        sensors={sensors}
        collisionDetection={nearestEdge}
        onDragEnd={({ active, over }) => {
          if (!over || active.id === over.id) return
          update([], arrayMove(sections, ids.indexOf(String(active.id)), ids.indexOf(String(over.id))))
        }}
        accessibility={{
          announcements: {
            onDragStart: ({ active }) => `Picked up ${name(active.id)}, position ${pos(active.id)} of ${ids.length}.`,
            onDragOver: ({ active, over }) => (over ? `${name(active.id)} is now at position ${pos(over.id)} of ${ids.length}.` : `${name(active.id)} is not over the list.`),
            onDragEnd: ({ active, over }) => (over ? `${name(active.id)} dropped at position ${pos(over.id)}.` : `${name(active.id)} dropped. Order unchanged.`),
            onDragCancel: ({ active }) => `Moving cancelled. ${name(active.id)} is back at position ${pos(active.id)}.`,
          },
          screenReaderInstructions: { draggable: 'To move a section, press Space or Enter to pick it up. Use the up and down arrow keys to move it, Space or Enter to drop it, or Escape to cancel.' },
        }}
      >
        <SortableContext items={ids} strategy={verticalListSortingStrategy}>
          <ol className="cms-items">
            {sections.map((s, i) => (
              <LayoutRow key={s.id} id={s.id} name={name(s.id)} index={i} visible={s.visible !== false} onVisible={(v) => update([i, 'visible'], v)} />
            ))}
          </ol>
        </SortableContext>
      </DndContext>
    </section>
  )
}

function LayoutRow({ id, name, index, visible, onVisible }: { id: string; name: string; index: number; visible: boolean; onVisible: (v: boolean) => void }) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({ id })
  return (
    <li ref={setNodeRef} style={{ transform: CSS.Translate.toString(transform), transition }} className="cms-item cms-layout-row" data-dragging={isDragging} data-hidden={!visible}>
      <button type="button" ref={setActivatorNodeRef} className="cms-handle" {...attributes} {...listeners} aria-label={`Move ${name}, position ${index + 1}`}>
        <GripVertical className="icon-sm" aria-hidden="true" />
      </button>
      <span className="cms-item-index num">{index + 1}</span>
      <span className="cms-layout-name">
        {name}
        <code className="cms-layout-id">{id}</code>
      </span>
      <Switch checked={visible} onChange={onVisible} label={`Show ${name} on the page`} onText="Shown" offText="Hidden" />
    </li>
  )
}
