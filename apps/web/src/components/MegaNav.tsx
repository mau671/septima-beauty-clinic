import { Link } from '@tanstack/react-router'
import { ArrowRightIcon, ChevronDownIcon } from 'lucide-react'
import { ImageSlot } from '#/components/ImageSlot.tsx'
import { useCallback, useEffect, useId, useRef, useState } from 'react'
import { cn } from '#/lib/utils.ts'

/**
 * Navegación con un solo panel flotante que se comparte entre secciones. Al
 * pasar de una a otra el panel cambia de ancho y de alto, la flecha se corre
 * bajo la pestaña nueva y el contenido entra desde el lado por el que se llegó,
 * en lugar de cerrar un menú y abrir otro.
 *
 * La geometría se mide del DOM: cada cara se dibuja con su ancho natural dentro
 * del recorte, así el panel puede animar hacia el tamaño de la cara que toca.
 */

export interface MegaNavLink {
  label: string
  description?: string
  meta?: string
  /** Imagen de la vista previa, si la sección es de ese tipo. */
  image?: string | null
  /** Ancla de la portada. Es el destino cuando no hay `to`. */
  hash?: string
  /** Página a la que lleva el enlace, con su búsqueda, si no es la portada. */
  to?: '/catalogo'
  search?: { categoria: Array<string> }
}

export interface MegaNavGroup {
  title?: string
  links: Array<MegaNavLink>
}

export interface MegaNavFeature {
  title: string
  description?: string
  cta: string
  hash?: string
  to?: '/catalogo'
  search?: { categoria: Array<string> }
}

export interface MegaNavSection {
  value: string
  label: string
  /** Destino de la sección cuando no tiene menú. */
  hash?: string
  groups?: Array<MegaNavGroup>
  /**
   * Dibuja la lista con una vista previa al costado: el enlace que tiene el
   * puntero o el foco muestra ahí su imagen y su texto.
   */
  preview?: boolean
  /** Texto que ocupa el lugar de los enlaces cuando no hay nada publicado. */
  empty?: string
  feature?: MegaNavFeature
  /** Línea de pie del panel, como el estado del catálogo. */
  footer?: string
}

const OPEN_DELAY = 90
const CLOSE_DELAY = 240
const EDGE = 8
const SWING = 24
const EASE = 'ease-[cubic-bezier(0.32,0.72,0,1)]'

interface Geometry {
  left: number
  top: number
  width: number
  height: number
  caret: number
}

interface Pill {
  left: number
  width: number
}

const ITEM_CLASS =
  'relative z-10 inline-flex h-11 items-center gap-1 rounded-full px-3.5 font-medium text-[15px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background'

const ART_WIDTHS = ['w-[34%]', 'w-[44%]', 'w-[28%]']

/**
 * Dibujo de relleno para la tarjeta destacada: tres filas con una etiqueta y un
 * acento, sin imágenes que cargar.
 */
function FeatureArt() {
  return (
    <span
      aria-hidden="true"
      className="mb-2.5 grid gap-1.5 rounded-xl border border-border bg-card p-2.5"
    >
      {ART_WIDTHS.map((width) => (
        <span key={width} className="relative block h-4 rounded-md bg-muted">
          <span className={cn('absolute top-1.5 left-2 h-1 rounded-sm bg-foreground/15', width)} />
          <span className="absolute top-1.5 right-2 h-1 w-[18%] rounded-sm bg-brand-gold/60" />
        </span>
      ))}
    </span>
  )
}

/**
 * Tarjeta destacada del panel: lleva a una página con su búsqueda, como el
 * catálogo filtrado, o a un ancla de la portada.
 */
function FeatureLink({
  feature,
  onNavigate,
}: {
  feature: MegaNavFeature
  onNavigate?: () => void
}) {
  const featureClass =
    'group/feature flex w-[13.5rem] flex-[0_1_13.5rem] flex-col gap-1 self-start rounded-[18px] bg-muted p-3.5 transition-colors hover:bg-secondary focus-visible:bg-secondary focus-visible:outline-none'
  const body = (
    <>
      <FeatureArt />
      <span className="font-medium text-pretty">{feature.title}</span>
      {feature.description ? (
        <span className="text-pretty text-muted-foreground text-xs">{feature.description}</span>
      ) : null}
      <span className="mt-auto inline-flex items-center gap-1 pt-2 font-medium text-xs">
        {feature.cta}
        <ArrowRightIcon
          aria-hidden="true"
          className="size-3 transition-transform duration-300 group-hover/feature:translate-x-0.5 motion-reduce:transition-none"
        />
      </span>
    </>
  )

  return feature.to ? (
    <Link to={feature.to} search={feature.search} className={featureClass} onClick={onNavigate}>
      {body}
    </Link>
  ) : (
    <Link to="/" hash={feature.hash} className={featureClass} onClick={onNavigate}>
      {body}
    </Link>
  )
}

/**
 * Sección con vista previa: la lista a la izquierda y, a la derecha, la imagen
 * y el texto del enlace que tiene el puntero. El alto se mantiene estable para
 * que el panel no se reajuste mientras se recorre la lista.
 */
function PreviewContent({
  section,
  onNavigate,
}: {
  section: MegaNavSection
  onNavigate?: () => void
}) {
  const links = section.groups?.flatMap((group) => group.links) ?? []
  const [active, setActive] = useState(0)
  const current = links[Math.min(active, links.length - 1)]

  return (
    <div className="flex items-stretch gap-2 p-3">
      <ul className="grid list-none content-start gap-px p-0">
        {links.map((link, index) => (
          <li key={link.label}>
            <Link
              to="/"
              hash={link.hash}
              className={cn(
                'flex min-w-[15rem] items-center justify-between gap-3 rounded-2xl px-3 py-2.5 transition-colors focus-visible:outline-none',
                index === active ? 'bg-accent' : 'hover:bg-accent/60 focus-visible:bg-accent/60',
              )}
              onClick={onNavigate}
              onFocus={() => setActive(index)}
              onPointerEnter={() => setActive(index)}
            >
              <span className="truncate font-medium">{link.label}</span>
              {link.meta ? (
                <span className="shrink-0 text-muted-foreground text-xs">{link.meta}</span>
              ) : null}
            </Link>
          </li>
        ))}
      </ul>

      {current ? (
        <div
          aria-hidden="true"
          className="flex w-[15rem] shrink-0 flex-col gap-2.5 self-start rounded-[18px] bg-muted p-3.5"
        >
          <ImageSlot
            src={current.image ?? null}
            alt={current.label}
            tone="blush"
            className="h-[8.5rem] w-full rounded-xl"
          />
          <p className="line-clamp-3 min-h-[3.75rem] text-pretty text-muted-foreground text-xs leading-relaxed">
            {current.description}
          </p>
        </div>
      ) : null}
    </div>
  )
}

/**
 * Contenido de una sección. Lo usan tanto el panel del escritorio como la hoja
 * de pantallas angostas, para que las dos muestren lo mismo.
 */
export function MegaNavContent({
  section,
  onNavigate,
  mode = 'panel',
}: {
  section: MegaNavSection
  onNavigate?: () => void
  /** La hoja de móvil no tiene puntero: ahí la vista previa va como lista. */
  mode?: 'panel' | 'sheet'
}) {
  const groups = section.groups?.filter((group) => group.links.length > 0) ?? []

  if (section.preview && mode === 'panel' && groups.length > 0) {
    return <PreviewContent onNavigate={onNavigate} section={section} />
  }

  return (
    <>
      <div className="flex flex-wrap items-stretch gap-x-2 gap-y-1 p-3">
        {groups.length === 0 && section.empty ? (
          <p className="max-w-[16rem] px-3 py-2 text-pretty text-muted-foreground text-sm">
            {section.empty}
          </p>
        ) : null}

        {groups.map((group) => (
          <div
            key={group.title ?? 'sin-titulo'}
            className="grid min-w-[12.5rem] max-w-[17rem] flex-[0_1_auto] content-start"
          >
            {group.title ? (
              <p className="px-3 pt-1.5 pb-1 text-muted-foreground text-xs">{group.title}</p>
            ) : null}
            <ul className="grid list-none gap-px p-0">
              {group.links.map((link) => {
                const itemClass =
                  'block rounded-2xl px-3 py-2.5 transition-colors hover:bg-accent focus-visible:bg-accent focus-visible:outline-none'
                const body = (
                  <>
                    <span className="flex items-center justify-between gap-3">
                      <span className="truncate font-medium">{link.label}</span>
                      {link.meta ? (
                        <span className="shrink-0 text-muted-foreground text-xs tabular-nums">
                          {link.meta}
                        </span>
                      ) : null}
                    </span>
                    {link.description ? (
                      <span className="mt-0.5 line-clamp-2 block text-pretty text-muted-foreground text-xs">
                        {link.description}
                      </span>
                    ) : null}
                  </>
                )

                return (
                  <li key={link.label}>
                    {link.to ? (
                      <Link
                        to={link.to}
                        search={link.search}
                        className={itemClass}
                        onClick={onNavigate}
                      >
                        {body}
                      </Link>
                    ) : (
                      <Link to="/" hash={link.hash} className={itemClass} onClick={onNavigate}>
                        {body}
                      </Link>
                    )}
                  </li>
                )
              })}
            </ul>
          </div>
        ))}

        {section.feature ? <FeatureLink feature={section.feature} onNavigate={onNavigate} /> : null}
      </div>

      {section.footer ? (
        <div className="mt-auto flex min-h-11 items-center border-t border-border bg-muted/60 px-6 py-2.5 text-muted-foreground text-xs">
          {section.footer}
        </div>
      ) : null}
    </>
  )
}

export function MegaNav({
  sections,
  className,
  label = 'Secciones',
}: {
  sections: Array<MegaNavSection>
  className?: string
  label?: string
}) {
  const panelId = useId()
  const navRef = useRef<HTMLElement>(null)
  const itemRefs = useRef(new Map<string, HTMLElement>())
  const faceRefs = useRef(new Map<string, HTMLDivElement>())
  const sizes = useRef(new Map<string, { width: number; height: number }>())
  const timers = useRef<{ open: number; close: number }>({ open: 0, close: 0 })

  const [open, setOpen] = useState<string | null>(null)
  const [hot, setHot] = useState<string | null>(null)
  const [pill, setPill] = useState<Pill | null>(null)
  const [geometry, setGeometry] = useState<Geometry | null>(null)

  const clearTimer = useCallback((key: 'open' | 'close') => {
    window.clearTimeout(timers.current[key])
    timers.current[key] = 0
  }, [])

  const measure = useCallback(() => {
    for (const section of sections) {
      const face = faceRefs.current.get(section.value)

      if (face) {
        sizes.current.set(section.value, { width: face.offsetWidth, height: face.offsetHeight })
      }
    }
  }, [sections])

  /**
   * Coloca el panel bajo la pestaña que está abierta: se centra en ella, se
   * corre para no salirse de la cabecera y arranca en la base de la barra.
   *
   * Las medidas van contra el propio `nav`, que es el bloque contenedor del
   * panel a propósito: un `filter` o un `backdrop-filter` en la barra también
   * crea bloque contenedor y, si el panel colgara de ahí, se correría con el
   * ancho de la barra. El `nav` queda más cerca y manda.
   */
  const place = useCallback((value: string) => {
    const nav = navRef.current
    const item = itemRefs.current.get(value)
    const size = sizes.current.get(value)
    const host = nav?.closest('header')
    const bar = nav?.parentElement

    if (!nav || !item || !size || !host || !bar) {
      return
    }

    const navRect = nav.getBoundingClientRect()
    const hostRect = host.getBoundingClientRect()
    const barRect = bar.getBoundingClientRect()
    const itemRect = item.getBoundingClientRect()

    const width = Math.min(size.width, hostRect.width - EDGE * 2)
    const center = itemRect.left - navRect.left + itemRect.width / 2
    const left = Math.min(
      Math.max(center - width / 2, hostRect.left - navRect.left + EDGE),
      hostRect.right - navRect.left - EDGE - width,
    )
    const caret = Math.min(Math.max(center - left, 26), width - 26)

    setGeometry({ left, top: barRect.bottom - navRect.top, width, height: size.height, caret })
  }, [])

  const measurePill = useCallback((value: string | null) => {
    const item = value ? itemRefs.current.get(value) : undefined

    setPill(item ? { left: item.offsetLeft, width: item.offsetWidth } : null)
  }, [])

  useEffect(() => {
    measure()

    if (open) {
      place(open)
    }
  }, [measure, place, open])

  useEffect(() => {
    measurePill(hot ?? open)
  }, [hot, open, measurePill])

  useEffect(() => {
    if (typeof ResizeObserver === 'undefined') {
      return
    }

    const observer = new ResizeObserver(() => {
      measure()

      if (open) {
        place(open)
      }

      measurePill(hot ?? open)
    })

    const nav = navRef.current

    if (nav) {
      observer.observe(nav)

      if (nav.parentElement) {
        observer.observe(nav.parentElement)
      }
    }

    for (const face of faceRefs.current.values()) {
      observer.observe(face)
    }

    return () => observer.disconnect()
  }, [measure, place, measurePill, open, hot])

  useEffect(() => {
    const pending = timers.current

    return () => {
      window.clearTimeout(pending.open)
      window.clearTimeout(pending.close)
    }
  }, [])

  useEffect(() => {
    if (!open) {
      return
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') {
        return
      }

      setOpen(null)
      itemRefs.current.get(open)?.focus()
    }

    const handlePointerDown = (event: PointerEvent) => {
      const nav = navRef.current

      if (nav && event.composedPath().includes(nav)) {
        return
      }

      setOpen(null)
      setHot(null)
    }

    document.addEventListener('keydown', handleKeyDown)
    document.addEventListener('pointerdown', handlePointerDown)

    return () => {
      document.removeEventListener('keydown', handleKeyDown)
      document.removeEventListener('pointerdown', handlePointerDown)
    }
  }, [open])

  const show = useCallback(
    (value: string) => {
      setOpen(value)
      place(value)
    },
    [place],
  )

  /**
   * Con el panel abierto el cambio es inmediato: el panel se transforma hacia
   * la sección nueva en el mismo cuadro en que entra su contenido. La espera
   * queda solo para la primera apertura, y ahí la geometría se coloca antes,
   * mientras el panel sigue oculto, para que no crezca desde cero.
   */
  const scheduleOpen = useCallback(
    (value: string) => {
      clearTimer('close')
      clearTimer('open')

      if (open) {
        show(value)
        return
      }

      place(value)
      timers.current.open = window.setTimeout(() => setOpen(value), OPEN_DELAY)
    },
    [clearTimer, open, place, show],
  )

  const scheduleClose = useCallback(() => {
    clearTimer('open')
    clearTimer('close')
    timers.current.close = window.setTimeout(() => setOpen(null), CLOSE_DELAY)
  }, [clearTimer])

  const cancelClose = useCallback(() => {
    clearTimer('close')
  }, [clearTimer])

  const close = useCallback(() => {
    clearTimer('open')
    clearTimer('close')
    setOpen(null)
    setHot(null)
  }, [clearTimer])

  /** Baja al primer enlace del menú abierto, como se espera de una barra. */
  const focusFirstLink = useCallback((value: string) => {
    faceRefs.current.get(value)?.querySelector('a')?.focus()
  }, [])

  const menuSections = sections.filter((section) => section.groups)
  const openIndex = open ? sections.findIndex((section) => section.value === open) : -1

  return (
    <nav
      ref={navRef}
      aria-label={label}
      className={cn('relative min-w-0 flex-1 items-center', className)}
      onPointerEnter={cancelClose}
      onPointerLeave={() => {
        setHot(null)
        scheduleClose()
      }}
    >
      <div className="relative flex min-w-0 items-center">
        <span
          aria-hidden="true"
          className={cn(
            'pointer-events-none absolute top-1/2 h-11 -translate-y-1/2 rounded-full bg-foreground/5 transition-[left,width,opacity] duration-200 ease-out motion-reduce:transition-none',
            pill ? 'opacity-100' : 'opacity-0',
          )}
          style={{ left: pill?.left ?? 0, width: pill?.width ?? 0 }}
        />

        <ul className="flex list-none items-center gap-1 p-0">
          {sections.map((section) =>
            section.groups ? (
              <li
                key={section.value}
                ref={(node) => {
                  if (node) {
                    itemRefs.current.set(section.value, node)
                  } else {
                    itemRefs.current.delete(section.value)
                  }
                }}
                className="flex"
              >
                <button
                  type="button"
                  aria-controls={panelId}
                  aria-expanded={open === section.value}
                  className={cn(
                    ITEM_CLASS,
                    open === section.value || hot === section.value
                      ? 'text-foreground'
                      : 'text-muted-foreground',
                  )}
                  onClick={() => {
                    if (open === section.value) {
                      setOpen(null)
                    } else {
                      show(section.value)
                    }
                  }}
                  onFocus={() => {
                    setHot(section.value)
                    clearTimer('close')
                    show(section.value)
                  }}
                  onKeyDown={(event) => {
                    if (event.key !== 'ArrowDown') {
                      return
                    }

                    event.preventDefault()
                    show(section.value)
                    window.requestAnimationFrame(() => focusFirstLink(section.value))
                  }}
                  onPointerEnter={() => {
                    setHot(section.value)
                    scheduleOpen(section.value)
                  }}
                >
                  {section.label}
                  <ChevronDownIcon
                    aria-hidden="true"
                    className={cn(
                      'size-3.5 text-muted-foreground transition-transform duration-300 motion-reduce:transition-none',
                      open === section.value && 'rotate-180 text-foreground',
                    )}
                  />
                </button>
              </li>
            ) : (
              <li
                key={section.value}
                ref={(node) => {
                  if (node) {
                    itemRefs.current.set(section.value, node)
                  } else {
                    itemRefs.current.delete(section.value)
                  }
                }}
                className="flex"
              >
                <Link
                  to="/"
                  hash={section.hash}
                  className={cn(ITEM_CLASS, 'text-muted-foreground hover:text-foreground')}
                  onClick={close}
                  onPointerEnter={() => {
                    setHot(section.value)
                    scheduleClose()
                  }}
                >
                  {section.label}
                </Link>
              </li>
            ),
          )}
        </ul>
      </div>

      {/*
        El panel vive fuera del flujo para que la cabecera no cambie de alto.
        Mientras está cerrado sigue montado —hace falta medir cada cara— pero
        queda inerte, sin recibir puntero ni entrar en el orden de tabulación.
      */}
      <div
        id={panelId}
        inert={open ? undefined : true}
        className={cn(
          'absolute z-40 pt-2 motion-reduce:transition-none',
          open
            ? cn('transition-[left,top,width,opacity,transform] duration-300', EASE)
            : 'transition-[opacity,transform] duration-200 ease-out',
          open ? 'opacity-100' : '-translate-y-1 pointer-events-none opacity-0',
        )}
        style={{
          left: geometry?.left ?? 0,
          top: geometry?.top ?? 0,
          width: geometry?.width ?? 0,
        }}
      >
        <div className="relative">
          <span
            aria-hidden="true"
            className={cn(
              'absolute -top-1.5 z-10 size-3 rotate-45 rounded-tl-[3px] border-border border-t border-l bg-popover motion-reduce:transition-none',
              open ? cn('transition-[left] duration-300', EASE) : 'transition-none',
            )}
            style={{ left: (geometry?.caret ?? 26) - 6 }}
          />
          <div
            className={cn(
              'overflow-hidden rounded-2xl border border-border bg-popover shadow-xl/10 motion-reduce:transition-none',
              open ? cn('transition-[height] duration-300', EASE) : 'transition-none',
            )}
            style={{ height: geometry?.height ?? 0 }}
          >
            <div className="relative">
              {menuSections.map((section) => {
                const active = open === section.value
                const index = sections.findIndex((item) => item.value === section.value)
                const offset = index > openIndex ? SWING : -SWING

                return (
                  <div
                    key={section.value}
                    ref={(node) => {
                      if (node) {
                        faceRefs.current.set(section.value, node)
                      } else {
                        faceRefs.current.delete(section.value)
                      }
                    }}
                    aria-hidden={!active}
                    inert={active ? undefined : true}
                    className="absolute top-0 left-0 flex w-max flex-col transition-[transform,opacity] duration-300 ease-out motion-reduce:transition-none"
                    style={{
                      transform: `translateX(${active ? 0 : offset}px)`,
                      opacity: active ? 1 : 0,
                    }}
                  >
                    <MegaNavContent onNavigate={close} section={section} />
                  </div>
                )
              })}
            </div>
          </div>
        </div>
      </div>
    </nav>
  )
}
