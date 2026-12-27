import { useState, useEffect, useRef } from 'react'
import { motion as M, useInView } from 'motion/react'
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  FlaskConical,
  Pause,
  Play,
  Radio,
  RotateCcw,
  ScrollText,
} from 'lucide-react'
import { Panel, Depth, Button, Empty, Pill, Select } from './ui'
import { fmt, stamp } from './report'
import { Feed } from './Insights'
import NetworkScene from './NetworkScene'

function Ticker({ d, inspect }) {
  const [idx, set] = useState(0),
    [hover, hold] = useState(false)
  const logs = d.logs,
    root = useRef(null),
    visible = useInView(root)
  useEffect(() => {
    if (!hover) set(0)
  }, [d.mode, d.scenario?.id, d.updated])
  useEffect(() => {
    if (!visible || d.pause || !d.motion || logs.length < 2 || hover) return
    const id = setInterval(() => {
      if (!document.hidden) set((i) => (i + 1) % logs.length)
    }, 4400 / d.speed)
    return () => clearInterval(id)
  }, [d.speed, d.motion, d.pause, logs.length, hover, visible])
  const current = idx % Math.max(logs.length, 1),
    item = logs[current]
  return (
    <div ref={root}>
      <Panel
        title={d.scenario ? 'Simulated events' : 'Evidence ticker'}
        icon={ScrollText}
        action={
          item && (
            <div className="flow">
              <Button
                aria-label="Previous record"
                disabled={logs.length < 2}
                className="iconOnly"
                onClick={() => set((current + logs.length - 1) % logs.length)}
              >
                <ChevronLeft />
              </Button>
              <code>
                {current + 1} / {logs.length}
              </code>
              <Button
                aria-label="Next record"
                disabled={logs.length < 2}
                className="iconOnly"
                onClick={() => set((current + 1) % logs.length)}
              >
                <ChevronRight />
              </Button>
            </div>
          )
        }
      >
        {item ? (
          <div
            className="ticker"
            onMouseEnter={() => hold(true)}
            onMouseLeave={() => hold(false)}
            onFocus={() => hold(true)}
            onBlur={() => hold(false)}
          >
            <button className="sourceLink" onClick={() => inspect(item.ip)}>
              {item.ip} <ArrowRight />
            </button>
            <code>{item.time ? stamp(item.time) : 'Untimed'}</code>
            <M.pre
              key={item.text + current}
              initial={d.motion ? { opacity: 0.4, x: 10 } : false}
              animate={{ opacity: 1, x: 0 }}
            >
              {item.text}
            </M.pre>
          </div>
        ) : (
          <Empty>No evidence records yet.</Empty>
        )}
      </Panel>
    </div>
  )
}

function Controls({ d, scenarios, select, studio, go }) {
  const demo = !!d.scenario
  return (
    <div className="transport">
      <div className="flow">
        <Radio />
        <b>{demo ? 'Playback' : d.mode === 'live' ? 'Live feed' : 'Evidence replay'}</b>
        {demo && <Button onClick={() => select('sample')}>End demo</Button>}
        {studio && (
          <Button onClick={() => go(1)}>
            Live Monitor <ArrowRight />
          </Button>
        )}
      </div>
      <div className="flow">
        {!studio && (
          <Select
            label="Play scenario"
            value={d.scenario?.id ?? ''}
            set={(id) => {
              if (id !== '') select('demo', null, scenarios[Number(id)])
            }}
            items={[['', 'Play scenario…'], ...scenarios.map((s) => [s.id, s.name])]}
          />
        )}
        <Select
          label="Playback speed"
          value={d.speed}
          set={(v) => d.setSpeed(Number(v))}
          items={[0.5, 1, 1.5, 2].map((n) => [n, n + '×'])}
        />
        <Button disabled={!d.report} onClick={d.toggle}>
          {d.pause ? <Play /> : <Pause />}
          {d.pause ? 'Resume' : 'Pause'}
        </Button>
      </div>
    </div>
  )
}
function Studio({ scenarios, d, select, go }) {
  return (
    <Panel title="Scenario studio" icon={FlaskConical}>
      <p className="note">
        Browser-only playback replaces the current view. No traffic is sent or history saved.
      </p>
      <div className="scenarioGrid">
        {scenarios.map(({ id, name, Icon, description, severity }, i) => {
          const active = d.scenario?.id === id
          return (
            <Depth
              as="button"
              index={i}
              className="scenario"
              data-level={severity || 'Low'}
              key={id}
              aria-pressed={active}
              onClick={() => select('demo', null, scenarios[i])}
            >
              <span className="spread">
                <Icon />
                {severity ? <Pill level={severity} /> : <small>Baseline</small>}
              </span>
              <b>{name}</b>
              <span>{description}</span>
              <strong>
                {active ? (
                  <>
                    <RotateCcw />
                    Restart
                  </>
                ) : (
                  <>
                    <Play />
                    Play
                  </>
                )}
              </strong>
            </Depth>
          )
        })}
      </div>
    </Panel>
  )
}
export default function Monitor(props) {
  const { d, page } = props,
    studio = page === 5

  if (studio)
    return (
      <>
        <Studio {...props} />
        {d.scenario && (
          <>
            <Controls {...props} studio />
            <M.div
              className="playback"
              key={d.scenario.id}
              initial={d.motion ? { opacity: 0.4, y: 8 } : false}
              animate={{ opacity: 1, y: 0 }}
            >
              <b>Latest batch</b>
              <code>{d.logs[0]?.text}</code>
              <small>{fmt(d.logs.length)} of 180 retained batches</small>
            </M.div>
          </>
        )}
      </>
    )
  return (
    <>
      <Controls {...props} studio={false} />
      <div className="monitorGrid">
        <NetworkScene d={d} />
        <Feed {...props} />
      </div>
      <Ticker key={d.mode} {...props} />
      {d.mode === 'live' && (
        <p className="note">Speed affects playback only. Pausing holds the latest report until you resume.</p>
      )}
    </>
  )
}
