import { useState, useRef, useEffect, lazy, Suspense } from 'react'
import { motion as M, MotionConfig } from 'motion/react'
import {
  ArrowUpRight,
  ChevronRight,
  Database,
  FileSearch,
  FileText,
  Fingerprint,
  FlaskConical,
  LayoutDashboard,
  Menu,
  Radio,
  RefreshCw,
  Search,
  Server,
  Settings2,
  ShieldAlert,
  TriangleAlert,
  Upload,
  X,
} from 'lucide-react'
import { Button, Effects, Empty, Loading, Modal } from './ui'
import { pages, sourceName, stamp, includes } from './report'
import { Overview } from './Insights'
import { Dossier, Detections, Investigation, Explorer } from './Investigation'
import { Reports, Preferences } from './Management'
import './workspace.css'

const Monitor = lazy(() => import('./Monitor.jsx'))
const icons = [
  LayoutDashboard,
  Radio,
  ShieldAlert,
  Fingerprint,
  FileSearch,
  FlaskConical,
  FileText,
  Settings2,
]
const screens = [Overview, Monitor, Detections, Investigation, Explorer, Monitor, Reports, Preferences]
function Sidebar({ LogoMark, d, page, go, home, mobile = false }) {
  return (
    <div className="railBody">
      {!mobile && (
        <button className="appLogo" aria-label="Back to landing page" onClick={() => home(null)}>
          <LogoMark size={32} />
          <strong>
            CYBER <em>TRACE</em>
          </strong>
        </button>
      )}
      <nav aria-label="Workspace">
        {pages.map((title, i) => {
          const Icon = icons[i]
          return (
            <div key={title}>
              {[0, 2, 5].includes(i) && (
                <div className="overline">{i === 0 ? 'Monitor' : i === 2 ? 'Investigate' : 'Workspace'}</div>
              )}
              <M.button
                whileTap={d.motion ? { scale: 0.97 } : undefined}
                onClick={() => go(i)}
                aria-current={page === i ? 'page' : undefined}
              >
                {page === i && (
                  <M.span
                    className="activeTab"
                    layoutId={d.motion ? (mobile ? 'mobile-tab' : 'tab') : undefined}
                    transition={{ type: 'spring', stiffness: 480, damping: 37 }}
                  />
                )}
                <M.span
                  className="navGlyph"
                  animate={
                    d.motion && page === i ? { y: [0, -3, 1, 0], scale: [1, 1.1, 1] } : { y: 0, scale: 1 }
                  }
                  transition={{ duration: d.motion ? 0.36 : 0 }}
                >
                  <Icon />
                </M.span>
                {title}
              </M.button>
            </div>
          )
        })}
      </nav>
      <div className="sideEnd">
        {mobile && (
          <Button onClick={() => home(null)}>
            Back to landing <ArrowUpRight />
          </Button>
        )}
        <button className="api" onClick={() => go(7)}>
          <Server />
          <span>
            <b>
              <i className={'led ' + (d.health ? 'ok' : d.health === false ? 'bad' : '')} />
              {d.health ? 'API online' : d.health === false ? 'API offline' : 'Checking API'}
            </b>
          </span>
          <ChevronRight />
        </button>
      </div>
    </div>
  )
}
function Palette({ d, go, upload, close }) {
  const [q, query] = useState(''),
    [cursor, set] = useState(0),
    ref = useRef()
  const options = [
    ...pages.map((p, i) => [p, 'Page', icons[i], () => go(i)]),
    [
      'Upload log',
      'Action',
      Upload,
      () => {
        close()
        upload()
      },
    ],
    ...d.scores.map(([ip]) => [ip, 'IP investigation', Fingerprint, () => go(3, { ip })]),
  ]
    .filter(([name, group]) => includes(q, name, group))
    .slice(0, 40)
  const selected = Math.min(options.length - 1, cursor)
  useEffect(() => {
    ref.current?.querySelector('[aria-selected=true]')?.scrollIntoView({ block: 'nearest' })
  }, [selected, q])
  return (
    <Modal title="Quick search" kind="palette" close={close}>
      <div className="query">
        <Search />
        <input
          aria-label="Find a page or IP"
          role="combobox"
          autoComplete="off"
          aria-controls="cmd-list"
          aria-expanded="true"
          aria-activedescendant={selected >= 0 ? 'cmd-' + selected : undefined}
          placeholder="Search pages, IPs or actions"
          value={q}
          onChange={(e) => {
            query(e.target.value)
            set(0)
          }}
          onKeyDown={(e) => {
            if (!options.length) return
            if (e.key === 'Enter') {
              e.preventDefault()
              options[selected][3]()
            }
            if (['ArrowUp', 'ArrowDown'].includes(e.key)) {
              e.preventDefault()
              set((selected + (e.key === 'ArrowDown' ? 1 : -1) + options.length) % options.length)
            }
          }}
        />
      </div>
      <div className="cmdList" id="cmd-list" ref={ref} role="listbox" aria-label="Results">
        {options.map(([title, group, Icon, fn], i) => (
          <button
            key={title}
            tabIndex={-1}
            role="option"
            aria-selected={selected === i}
            id={'cmd-' + i}
            onClick={fn}
          >
            <Icon />
            {title}
            <small>{group}</small>
          </button>
        ))}
      </div>
      {!options.length && <Empty />}
      <small>↑ ↓ Navigate　 Enter Open　 Esc Close</small>
    </Modal>
  )
}
function Sources({ LogoMark, d, select, upload, menu, search }) {
  return (
    <div className="toolBar">
      <div className="barInner">
        <Button className="iconOnly navToggle" aria-label="Open navigation" onClick={menu}>
          <LogoMark size={23} />
          <Menu />
        </Button>
        <button className="globalQuery" onClick={search} aria-label="Quick search">
          <Search />
          <span>Search pages or IPs</span>
          <kbd>{/Mac|iPhone|iPad/.test(navigator.platform) ? '⌘ K' : 'Ctrl K'}</kbd>
        </button>
        <div className="sourceSwitch" aria-label="Analysis source" role="group">
          <button aria-pressed={d.mode === 'sample'} onClick={() => select('sample')}>
            {d.mode === 'sample' && (
              <M.span
                className="tabBed"
                layoutId={d.motion ? 'source' : undefined}
                transition={{ type: 'spring', stiffness: 430, damping: 33 }}
              />
            )}
            <Database />
            Sample
          </button>
          <button
            aria-pressed={d.mode === 'live'}
            onClick={() => select('live')}
            title="Connect to the live log"
          >
            {d.mode === 'live' && (
              <M.span
                className="tabBed"
                layoutId={d.motion ? 'source' : undefined}
                transition={{ type: 'spring', stiffness: 430, damping: 33 }}
              />
            )}
            <Radio />
            Live
          </button>
        </div>
        <Button className="primary upload" aria-label="Upload log" onClick={upload}>
          <Upload />
          <span>Upload log</span>
        </Button>
      </div>
    </div>
  )
}
export default function Workspace({ d, prefs, setPrefs, entry, home, LogoMark, ...settings }) {
  const [route, setRoute] = useState({ page: entry }),
    [overlay, modal] = useState(null)
  const { page } = route,
    Page = screens[page],
    file = useRef(),
    main = useRef(),
    [rev, reset] = useState(0)
  const close = () => modal(null)
  const go = (page, options = {}) => {
    close()
    setRoute({ page, ...options })
    reset((n) => n + 1)
    window.scrollTo(0, 0)
  }
  const upload = () => file.current.click()
  const inspect = (ip) => modal({ kind: 'drawer', ip })
  const select = (mode, log, scenario) => {
    close()
    if (log && (!log.size || log.size > 5242880)) {
      d.setError('Choose a non-empty log up to 5 MB.')
      return
    }
    d.start(mode, log, scenario)
    if (mode !== 'demo' && [5, 6, 7].includes(page)) go(0)
    else if (mode !== 'demo') {
      setRoute({ page })
      reset((n) => n + 1)
    }
  }
  useEffect(() => {
    const keys = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        modal((prev) => (prev?.kind === 'palette' ? null : { kind: 'palette' }))
      }
    }
    window.addEventListener('keydown', keys)
    return () => window.removeEventListener('keydown', keys)
  }, [])
  useEffect(() => {
    main.current?.focus({ preventScroll: true })
  }, [page])
  useEffect(() => {
    if (!overlay) return
    const original = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = original
    }
  }, [!!overlay])
  const live = d.mode === 'live',
    demo = !!d.scenario
  // Pause decorative loops off screen without interrupting sockets or API state.
  useEffect(() => {
    if (!d.motion) return
    const io = new IntersectionObserver((entries) => {
      for (const { target, isIntersecting } of entries) target.classList.toggle('asleep', !isIntersecting)
    })
    document.querySelectorAll('.soc .logo3d,.soc .context').forEach((el) => io.observe(el))
    return () => io.disconnect()
  }, [d.motion])
  const ready = !d.busy && !!d.report
  const status = d.pause ? 'Paused' : demo ? 'Running' : d.state
  const side = { LogoMark, d, page, go, home }
  const common = { ...settings, d, prefs, setPrefs, route, page, go, inspect, select, upload }
  const transport = (demo || live) && page !== 1 && !(demo && page === 5)
  const title = page === 0 ? 'Security overview' : pages[page]
  return (
    <MotionConfig
      reducedMotion={d.motion ? 'never' : 'always'}
      transition={d.motion ? { duration: 0.24 } : { duration: 0 }}
    >
      <Effects.Provider value={d.motion}>
        <div className="soc" data-compact={prefs.compact} data-motion={d.motion}>
          <aside className="railNav">
            <Sidebar {...side} />
          </aside>
          <div className="bodyColumn">
            <input
              type="file"
              hidden
              ref={file}
              accept=".log,.txt,.gz"
              onChange={(e) => {
                const log = e.target.files?.[0]
                e.target.value = ''
                if (log) select('upload', log)
              }}
            />
            <Sources
              {...{ d, select, upload, LogoMark }}
              search={() => modal({ kind: 'palette' })}
              menu={() => modal({ kind: 'mobile' })}
            />
            <main ref={main} tabIndex={-1}>
              <div className="pageTitle">
                <div>
                  <h1 key={page}>
                    {title.split(' ').map((word, i) => (
                      <M.span
                        key={word}
                        initial={d.motion ? { opacity: 0.3, rotateX: -38, y: 5 } : false}
                        animate={{ opacity: 1, rotateX: 0, y: 0 }}
                        transition={{ duration: d.motion ? 0.29 : 0, delay: d.motion ? i * 0.03 : 0 }}
                      >
                        {word}{' '}
                      </M.span>
                    ))}
                  </h1>
                  <div className="context">
                    <i
                      className={
                        'led ' +
                        (d.state === 'Disconnected' || d.state === 'Unavailable'
                          ? 'bad'
                          : demo || d.pause
                            ? 'demo'
                            : ready
                              ? 'ok'
                              : '')
                      }
                    />
                    <span>{sourceName(d)}</span>
                    <span className="stateBadge" key={status}>
                      {status}
                    </span>
                    {!!d.updated && (
                      <time title={new Date(d.updated).toLocaleString()}>Updated {stamp(d.updated)}</time>
                    )}
                  </div>
                </div>
                {page === 0 && (
                  <Button onClick={() => go(6)}>
                    <FileText />
                    View report
                    <ArrowUpRight />
                  </Button>
                )}
                {transport && (
                  <div className="flow">
                    {ready && <Button onClick={d.toggle}>{d.pause ? 'Resume' : 'Pause'}</Button>}
                    {demo && <Button onClick={() => select('sample')}>End demo</Button>}
                  </div>
                )}
              </div>
              {d.error && (
                <div className="notice" role="alert">
                  <TriangleAlert />
                  <span>{d.error}</span>
                  <Button
                    onClick={() =>
                      d.mode === 'upload' || d.report ? upload() : select(live ? 'live' : 'sample')
                    }
                  >
                    {d.mode === 'upload' || d.report ? 'Choose file' : 'Retry'}
                  </Button>
                  {d.report && (
                    <Button className="iconOnly" onClick={() => d.setError('')} aria-label="Dismiss error">
                      <X />
                    </Button>
                  )}
                </div>
              )}
              {live && (d.state === 'Disconnected' || (ready && !d.report.total_events)) && (
                <div className="notice">
                  <Radio />
                  <span>
                    {d.state === 'Disconnected'
                      ? 'WebSocket disconnected. The last report may be stale.'
                      : d.report.note || 'Waiting for log activity.'}
                  </span>
                  <Button onClick={() => select('live')}>
                    <RefreshCw />
                    Reconnect
                  </Button>
                </div>
              )}
              <M.div
                className="pageBody stack"
                key={page + '-' + rev}
                initial={d.motion ? { opacity: 0.4, y: 6 } : false}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.22 }}
              >
                <Suspense fallback={<Loading />}>
                  {d.busy && page < 5 ? (
                    <Loading />
                  ) : !d.report && ![1, 5, 6, 7].includes(page) ? (
                    <Empty>Choose a source above to start an analysis.</Empty>
                  ) : (
                    <Page {...common} />
                  )}
                </Suspense>
              </M.div>
            </main>
          </div>
          {overlay?.kind === 'palette' && <Palette {...{ d, go, upload, close }} />}
          {overlay?.kind === 'mobile' && (
            <Modal kind="mobileNav" title="CYBER TRACE" close={close}>
              <Sidebar {...side} mobile />
            </Modal>
          )}
          {overlay?.kind === 'drawer' && (
            <Modal kind="drawer" title="IP inspection" close={close}>
              <Dossier d={d} ip={overlay.ip} go={go} />
            </Modal>
          )}
        </div>
      </Effects.Provider>
    </MotionConfig>
  )
}
