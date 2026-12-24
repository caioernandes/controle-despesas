import { useEffect, useRef, useState } from 'react'

/** Detalhe dos gráficos: aparece ao passar o mouse, tocar ou chegar pelo teclado em algo com `data-tip`. */
export function TipLayer() {
  const [tip, setTip] = useState<{ text: string; x: number; y: number } | null>(null)
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const target = (event: Event) => (event.target instanceof Element ? event.target.closest<HTMLElement>('[data-tip]') : null)
    const move = (event: PointerEvent) => {
      if (event.pointerType !== 'mouse') return
      const text = target(event)?.dataset.tip
      setTip(text ? { text, x: event.clientX, y: event.clientY } : null)
    }
    const focus = (event: FocusEvent) => {
      const element = target(event)
      const box = element?.getBoundingClientRect()
      setTip(element?.dataset.tip && box ? { text: element.dataset.tip, x: box.left, y: box.top } : null)
    }
    const hide = () => setTip(null)
    const escape = (event: KeyboardEvent) => { if (event.key === 'Escape') hide() }
    document.addEventListener('pointermove', move)
    document.addEventListener('focusin', focus)
    document.addEventListener('focusout', hide)
    document.addEventListener('keydown', escape)
    window.addEventListener('scroll', hide, true)
    window.addEventListener('hashchange', hide)
    return () => {
      document.removeEventListener('pointermove', move)
      document.removeEventListener('focusin', focus)
      document.removeEventListener('focusout', hide)
      document.removeEventListener('keydown', escape)
      window.removeEventListener('scroll', hide, true)
      window.removeEventListener('hashchange', hide)
    }
  }, [])
  useEffect(() => {
    const box = ref.current
    if (!box || !tip) return
    box.style.left = `${Math.max(8, Math.min(tip.x + 12, window.innerWidth - box.offsetWidth - 8))}px`
    box.style.top = `${Math.max(8, tip.y - box.offsetHeight - 10)}px`
  }, [tip])
  return tip && <div ref={ref} className="tip" role="tooltip">{tip.text}</div>
}

/** Topo redondo da escala, acima do maior valor. */
export function niceCeiling(max: number): number {
  const base = 10 ** Math.floor(Math.log10(Math.max(max, 100)))
  return [1, 2, 2.5, 5, 10].map((step) => step * base).find((top) => top >= max) ?? max
}

/** Barra dividida, na escala de quem a contém. */
export function SplitBar({ label, scale, parts }: { label: string; scale: number; parts: [className: string, cents: number][] }) {
  return (
    <div className="fb" role="img" aria-label={label}>
      {parts.filter(([, cents]) => cents > 0).map(([className, cents]) => <i key={className} className={className} style={{ width: `${(cents / scale) * 100}%` }} />)}
    </div>
  )
}
