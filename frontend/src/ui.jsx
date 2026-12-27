import { createContext, useContext, useRef, useLayoutEffect, useState } from 'react'
import { motion as M, animate, useInView } from 'motion/react'
import { ChevronDown, Search, SearchX, X, ArrowRight, ChevronRight } from 'lucide-react'
import { fmt } from './report'

export const Effects = createContext(false)
export const ease = [0.18, 0.82, 0.22, 1]
export function useEnter(i = 0) {
  const on = useContext(Effects)
  return on
    ? {
        initial: { opacity: 0.35, y: 9 },
        animate: { opacity: 1, y: 0 },
        transition: { duration: 0.3, ease, delay: Math.min(i, 6) * 0.036 },
      }
    : { initial: false }
}
export function Panel({ title, icon: Icon, action, children, extra = '', index = 0 }) {
  return (
    <M.section className={'panel ' + extra} {...useEnter(index)}>
      {title && (
        <div className="panelHead">
          <h2>
            {Icon && <Icon />}
            {title}
          </h2>
          {action}
        </div>
      )}
      {children}
    </M.section>
  )
}
export function Button({ className = '', children, ...p }) {
  const on = useContext(Effects)
  return (
    <M.button
      type="button"
      className={'control ' + className}
      whileTap={on ? { scale: 0.97 } : undefined}
      whileHover={on ? { y: -1 } : undefined}
      onPointerMove={
        on
          ? (e) => {
              const el = e.currentTarget,
                r = el.getBoundingClientRect()
              el.style.setProperty('--mx', e.clientX - r.left + 'px')
              el.style.setProperty('--my', e.clientY - r.top + 'px')
            }
          : undefined
      }
      {...p}
    >
      {children}
    </M.button>
  )
}
export function Link({ children, ...p }) {
  return (
    <button className="jump" {...p}>
      {children}
      <ArrowRight />
    </button>
  )
}
export function Pill({ level }) {
  return (
    <span className="pill" data-level={level}>
      <i />
      {level || 'Unrated'}
    </span>
  )
}
export function Meter({ n, max = 100, label, level }) {
  const on = useContext(Effects)
  return (
    <span
      className="meter"
      data-level={level}
      role="meter"
      aria-label={label}
      aria-valuenow={n}
      aria-valuemin="0"
      aria-valuemax={max}
    >
      <M.i
        initial={on ? { scaleX: 0 } : false}
        animate={{ scaleX: Math.min(1, n / (max || 1)) }}
        transition={{ duration: on ? 0.54 : 0, ease }}
      />
    </span>
  )
}
export function Count({ n }) {
  const on = useContext(Effects),
    el = useRef(null),
    prev = useRef(0),
    visible = useInView(el)
  useLayoutEffect(() => {
    const node = el.current
    if (!on || n == null || !visible) {
      node.textContent = fmt(n)
      if (!on || n == null) prev.current = n || 0
      return
    }
    const anim = animate(prev.current, n, {
      duration: 0.42,
      ease,
      onUpdate: (v) => {
        prev.current = v
        node.textContent = fmt(Math.round(v))
      },
    })
    return () => anim.stop()
  }, [n, on, visible])
  return (
    <span ref={el} aria-label={fmt(n)}>
      {fmt(n)}
    </span>
  )
}
export function Empty({ children = 'No matching results.', reset }) {
  return (
    <div className="nothing">
      <SearchX />
      <span>{children}</span>
      {reset && <Button onClick={reset}>Clear filters</Button>}
    </div>
  )
}
export function SearchBox({ value, set, label }) {
  return (
    <div className="query">
      <Search />
      <input
        type="search"
        aria-label={label}
        placeholder={label}
        value={value}
        onChange={(e) => set(e.target.value)}
      />
    </div>
  )
}
export function Select({ value, set, label, items }) {
  return (
    <label className="picker">
      <select aria-label={label} value={value} onChange={(e) => set(e.target.value)}>
        {items.map((x) => {
          const [id, name] = Array.isArray(x) ? x : [x, x]
          return (
            <option key={id} value={id}>
              {name}
            </option>
          )
        })}
      </select>
      <ChevronDown />
    </label>
  )
}
export function Rows({ rows, render, reset, empty, limit = 15 }) {
  const [count, more] = useState(limit)
  if (!rows.length) return <Empty reset={reset}>{empty}</Empty>
  return (
    <>
      {rows.slice(0, count).map(render)}
      {rows.length > count && (
        <Button className="more" onClick={() => more(count + limit)}>
          Show more · {rows.length - count} remaining
          <ChevronDown />
        </Button>
      )}
    </>
  )
}
export function RiskRow({ row: [address, s], open, selected }) {
  return (
    <button className="riskRow" data-level={s.level} onClick={() => open(address)} aria-pressed={selected}>
      <span className="ipMeta">
        <code>{address}</code>
        <Pill level={s.level} />
      </span>
      <strong>{fmt(s.score)}</strong>
      <ChevronRight />
      <Meter n={s.score} label={'Threat score for ' + address} level={s.level} />
    </button>
  )
}
export function Modal({ kind, title, close, children }) {
  const ref = useRef(),
    on = useContext(Effects)
  useLayoutEffect(() => {
    const modal = ref.current,
      prior = document.activeElement
    modal.showModal()
    ;(modal.querySelector('input') || modal.querySelector('button'))?.focus({ preventScroll: true })
    return () => {
      modal.close()
      prior?.focus({ preventScroll: true })
    }
  }, [])
  return (
    <dialog
      ref={ref}
      className={'overlay ' + kind}
      aria-label={title}
      onCancel={(e) => {
        e.preventDefault()
        close()
      }}
      onClick={(e) => {
        if (e.target === ref.current) close()
      }}
    >
      <M.div
        className="surface"
        initial={
          on
            ? {
                opacity: 0.5,
                x: kind === 'drawer' ? 50 : kind === 'mobileNav' ? -50 : 0,
                y: kind === 'palette' ? -20 : 0,
              }
            : false
        }
        animate={{ opacity: 1, x: 0, y: 0 }}
        transition={{ type: 'spring', stiffness: 420, damping: 35 }}
      >
        <div className="modalHead">
          <h2>{title}</h2>
          <Button aria-label={'Close ' + title} onClick={close} className="iconOnly">
            <X />
          </Button>
        </div>
        {children}
      </M.div>
    </dialog>
  )
}
export function Loading() {
  return (
    <div className="loading" role="status">
      <span>Reading the report…</span>
      {Array.from({ length: 6 }, (_, i) => (
        <i key={i} />
      ))}
    </div>
  )
}
