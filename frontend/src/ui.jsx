import { createContext, useContext, useRef, useLayoutEffect, useId, useState } from 'react'
import { motion as M, animate, useInView, useMotionValue, useSpring } from 'motion/react'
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

// Only non-reading surfaces use perspective. Tables and charts stay in screen space.
export function Depth({ as = 'div', className = '', index = 0, children, ...rest }) {
  const on = useContext(Effects)
  const Tag = as === 'button' ? M.button : M.div
  const x = useMotionValue(0),
    y = useMotionValue(0)
  const spring = { stiffness: 260, damping: 24, mass: 0.6 }
  const rotateY = useSpring(x, spring),
    rotateX = useSpring(y, spring)
  function move(e) {
    if (!on || e.pointerType !== 'mouse') return
    const el = e.currentTarget,
      r = el.getBoundingClientRect()
    const a = (e.clientX - r.left) / r.width,
      b = (e.clientY - r.top) / r.height
    x.set((a - 0.5) * 6)
    y.set((0.5 - b) * 8)
    el.style.setProperty('--mx', a * 100 + '%')
    el.style.setProperty('--my', b * 100 + '%')
  }
  function reset() {
    x.set(0)
    y.set(0)
  }
  return (
    <Tag
      {...rest}
      {...useEnter(index)}
      className={'depth ' + className}
      onPointerMove={move}
      onPointerLeave={reset}
      onPointerCancel={reset}
      style={on ? { transformPerspective: 860, rotateX, rotateY } : {}}
      whileTap={on && as === 'button' ? { scale: 0.985 } : undefined}
    >
      {children}
    </Tag>
  )
}
export function Segments({ label, items, value, set }) {
  const id = useId(),
    on = useContext(Effects)
  return (
    <div className="segments" role="group" aria-label={label}>
      {items.map((name, i) => (
        <button
          key={name}
          type="button"
          aria-pressed={i === value}
          onClick={() => set(i)}
          onKeyDown={(e) => {
            if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return
            e.preventDefault()
            const next = (i + (e.key === 'ArrowRight' ? 1 : -1) + items.length) % items.length
            set(next)
            e.currentTarget.parentElement?.children[next]?.focus()
          }}
        >
          {i === value && (
            <M.span
              className="tabBed"
              layoutId={on ? id : undefined}
              transition={{ type: 'spring', stiffness: 430, damping: 34 }}
            />
          )}
          {name}
        </button>
      ))}
    </div>
  )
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
    <span key={level} className="pill" data-level={level}>
      <i />
      {level || 'Unrated'}
    </span>
  )
}
export function Meter({ n, max = 100, label, level, index = 0 }) {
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
        transition={{ duration: on ? 0.46 : 0, delay: on ? Math.min(6, index) * 0.04 : 0, ease }}
      />
    </span>
  )
}
export function Count({ n, index = 0 }) {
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
    node.textContent = fmt(Math.round(prev.current))
    const anim = animate(prev.current, n, {
      duration: 0.42,
      delay: Math.min(6, index) * 0.045,
      ease,
      onUpdate: (v) => {
        prev.current = v
        node.textContent = fmt(Math.round(v))
      },
    })
    return () => anim.stop()
  }, [n, on, visible, index])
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
    <div className="rowWindow">
      {rows.slice(0, count).map(render)}
      {rows.length > count && (
        <Button className="more" onClick={() => more(count + limit)}>
          Show more · {rows.length - count} remaining
          <ChevronDown />
        </Button>
      )}
    </div>
  )
}

export function RiskRow({ row: [address, s], open, selected, index = 0 }) {
  const list = selected !== undefined
  return (
    <button
      className={'riskRow rowIn ' + (list ? 'pickSource' : 'rankSource')}
      data-level={s.level}
      onClick={() => open(address)}
      aria-pressed={selected}
      style={{ '--i': Math.min(index, 5) }}
    >
      <code>{address}</code>
      {list ? (
        <>
          <Pill level={s.level} />
          <strong className="pickScore">
            <Count n={s.score} index={index} />
          </strong>
        </>
      ) : (
        <>
          <Pill level={s.level} />
          <span className="matchNames">{s.attack_types?.join(' · ') || '—'}</span>
          <span className="riskScale">
            <Meter n={s.score} level={s.level} label={'Risk for ' + address} index={index} />
            <strong>
              <Count n={s.score} index={index} />
            </strong>
          </span>
        </>
      )}
      <ChevronRight />
      {list && <Meter n={s.score} level={s.level} label={'Risk for ' + address} index={index} />}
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
        layout={on && kind === 'palette' ? 'size' : false}
        initial={
          on
            ? {
                opacity: 0.45,
                scale: kind === 'palette' ? 0.93 : 0.985,
                rotateX: kind === 'palette' ? -5 : 0,
                x: kind === 'drawer' ? 66 : kind === 'mobileNav' ? -66 : 0,
                y: kind === 'palette' ? -20 : 0,
              }
            : false
        }
        animate={{ opacity: 1, x: 0, y: 0, scale: 1, rotateX: 0 }}
        style={{
          transformPerspective: 980,
          transformOrigin: kind === 'drawer' ? 'right center' : 'center top',
        }}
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
