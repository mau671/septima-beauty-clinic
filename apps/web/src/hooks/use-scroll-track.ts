import { useCallback, useEffect, useRef, useState } from 'react'

const SCROLL_SETTLE_MS = 140

// Con `loop` el riel trae tres copias y al detenerse salta a la del medio.
export function useScrollTrack<T extends HTMLElement>({ loop = 0 }: { loop?: number } = {}) {
  const ref = useRef<T>(null)
  const [state, setState] = useState({
    canPrevious: false,
    canNext: false,
    index: 0,
    // Copias del loop que tocan el riel. Solo esas reciben puntero: las de
    // afuera van `inert` para no duplicar enlaces en el orden de tabulación.
    visible: loop > 1 ? [1] : [0],
  })

  const step = useCallback((node: HTMLElement): number => {
    const [first, second] = node.children

    if (!first) {
      return node.clientWidth || 1
    }

    const width = first.getBoundingClientRect().width

    return second
      ? second.getBoundingClientRect().left - first.getBoundingClientRect().left
      : width || 1
  }, [])

  const markVisible = useCallback((node: HTMLElement) => {
    const view = node.getBoundingClientRect()

    for (const child of node.children) {
      const box = child.getBoundingClientRect()
      const visible = Math.min(box.right, view.right) - Math.max(box.left, view.left)

      child.toggleAttribute('data-inview', visible / (box.width || 1) > 0.9)
    }
  }, [])

  const measure = useCallback(() => {
    const node = ref.current

    if (!node) {
      return
    }

    const max = node.scrollWidth - node.clientWidth
    const raw = Math.round(node.scrollLeft / step(node))
    const span = loop * step(node)
    const left = node.scrollLeft
    const right = left + node.clientWidth

    markVisible(node)
    setState({
      canPrevious: loop > 1 || node.scrollLeft > 4,
      canNext: loop > 1 || node.scrollLeft < max - 4,
      index: loop > 1 ? ((raw % loop) + loop) % loop : raw,
      visible:
        loop > 1
          ? [0, 1, 2].filter((copy) => copy * span < right && (copy + 1) * span > left)
          : [0],
    })
  }, [loop, markVisible, step])

  const snapInstantly = useCallback(
    (node: HTMLElement, left: number) => {
      node.dataset.jumping = ''
      node.scrollTo({ left, behavior: 'instant' })
      markVisible(node)
      requestAnimationFrame(() => {
        delete node.dataset.jumping
      })
    },
    [markVisible],
  )

  useEffect(() => {
    const node = ref.current

    if (!node) {
      return
    }

    if (loop > 1) {
      snapInstantly(node, loop * step(node))
    }

    let settle = 0

    function onScroll() {
      measure()

      if (loop < 2 || !node) {
        return
      }

      window.clearTimeout(settle)
      settle = window.setTimeout(() => {
        const size = step(node)
        const index = Math.round(node.scrollLeft / size)

        if (index < loop || index >= loop * 2) {
          snapInstantly(node, node.scrollLeft + (index < loop ? 1 : -1) * loop * size)
        }
      }, SCROLL_SETTLE_MS)
    }

    measure()
    node.addEventListener('scroll', onScroll, { passive: true })
    const resize = new ResizeObserver(measure)
    resize.observe(node)

    return () => {
      window.clearTimeout(settle)
      node.removeEventListener('scroll', onScroll)
      resize.disconnect()
    }
  }, [snapInstantly, loop, measure, step])

  const scrollByItem = useCallback(
    (direction: 1 | -1) => {
      const node = ref.current

      node?.scrollBy({ left: direction * step(node), behavior: 'smooth' })
    },
    [step],
  )

  const scrollToItem = useCallback(
    (index: number) => {
      const node = ref.current

      node?.scrollTo({ left: (index + (loop > 1 ? loop : 0)) * step(node), behavior: 'smooth' })
    },
    [loop, step],
  )

  return { ref, ...state, measure, scrollByItem, scrollToItem }
}
