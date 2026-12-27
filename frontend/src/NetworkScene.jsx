import { useState, useEffect, useRef } from 'react'
import { motion as M } from 'motion/react'
import { FlaskConical, UserRound, Globe, ScanLine, Monitor, Database, Network } from 'lucide-react'
import { Panel } from './ui'

// Logical Docker roles, not geolocated IPs. Both renderers share one projected layout.
const roles = [
  [
    FlaskConical,
    'Simulator',
    '172.28.0.40',
    'Optional lab source. Browser playback never calls this container.',
  ],
  [UserRound, 'Normal user', '172.28.0.50', 'Optional client for routine demo-site requests.'],
  [Globe, 'Nginx', '172.28.0.10', 'The demo site writes access.log on a shared volume.'],
  [ScanLine, 'Analyzer', '172.28.0.20', 'FastAPI reads logs and publishes detections and source scores.'],
  [
    Monitor,
    'Dashboard',
    '172.28.0.30',
    'React reads reports over HTTP and listens for live WebSocket updates.',
  ],
  [
    Database,
    'SQLite',
    'Local volume',
    'Local report history on the analyzer volume. This is not a network service.',
  ],
]
const desktop = [
  [115, 97],
  [115, 359],
  [343, 228],
  [652, 228],
  [885, 97],
  [885, 359],
]
const mobile = [
  [125, 92],
  [475, 92],
  [125, 354],
  [475, 354],
  [125, 617],
  [475, 617],
]
const edges = [
  [0, 2],
  [1, 2],
  [2, 3],
  [3, 4],
  [3, 5],
]
const colors = ['#ff5166', '#73bafa', '#babccf', '#ff3750', '#f0f2ff', '#9587ff']
const lit = (i, scenario) => !scenario || i >= 2 || i === (scenario.severity ? 0 : 1)

// Projected fallback stays available while Three loads, on context loss, and for reduced motion.
function Diagram({ points, w, h, scenario }) {
  return (
    <svg className="diagram" aria-hidden="true" viewBox={'0 0 ' + w + ' ' + h}>
      {edges.map(([a, b]) => (
        <line
          key={a + '-' + b}
          x1={points[a][0]}
          y1={points[a][1]}
          x2={points[b][0]}
          y2={points[b][1]}
          stroke={colors[a === 2 ? 3 : a]}
          opacity={lit(a, scenario) ? 0.78 : 0.18}
          strokeDasharray="7 5"
          strokeWidth="3"
        />
      ))}
      {points.map(([x, y], i) => (
        <g key={i} transform={'translate(' + x + ' ' + y + ')'}>
          {[28, 13, -2].map((shift, k) => (
            <path
              key={k}
              d="M-76 0 L0 -45 L76 0 L0 45 Z"
              transform={'translate(0 ' + shift + ')'}
              fill={k === 2 ? '#252832' : '#15161c'}
              stroke={colors[i]}
              strokeOpacity={k === 1 ? 1 : 0.52}
              strokeWidth="2.5"
            />
          ))}
        </g>
      ))}
    </svg>
  )
}
async function mountScene(canvas, points, w, h, dead) {
  const {
    WebGLRenderer,
    OrthographicCamera,
    Scene,
    Mesh,
    BoxGeometry,
    MeshStandardMaterial,
    AmbientLight,
    DirectionalLight,
    MeshBasicMaterial,
    EdgesGeometry,
    LineBasicMaterial,
    LineSegments,
    Vector3,
    TubeGeometry,
    QuadraticBezierCurve3,
    SphereGeometry,
    Color,
  } = await import('three')
  if (dead()) return
  const context = canvas.getContext('webgl2', { alpha: true, antialias: true })
  if (!context) return
  const renderer = new WebGLRenderer({ canvas, context, alpha: true, antialias: true })
  const scene = new Scene(),
    camera = new OrthographicCamera(-w / 2, w / 2, h / 2, -h / 2, 1, 4000)
  camera.position.set(0, 1500, 2000)
  camera.lookAt(0, 0, 0)
  const world = points.map(([x, y]) => new Vector3(x - w / 2, 0, (y - h / 2) / 0.6))
  const sun = new DirectionalLight(0xf3f5ff, 3)
  sun.position.set(-400, 600, 200)
  scene.add(new AmbientLight(0xd4dcff, 1.25), sun)
  const assets = new Set()
  function keep(obj) {
    assets.add(obj)
    return obj
  }
  function mesh(geometry, material, pos) {
    const obj = new Mesh(keep(geometry), keep(material))
    obj.position.copy(pos)
    scene.add(obj)
    return obj
  }
  const stacks = world.map((pos, i) => {
    const tone = colors[i]
    const leds = keep(new MeshBasicMaterial({ color: tone }))
    const edge = keep(new LineBasicMaterial({ color: tone, transparent: true, opacity: 0.66 }))
    for (const [j, alt] of [-32, -14, 3].entries()) {
      const block = mesh(
        new BoxGeometry(109, 13, 109),
        new MeshStandardMaterial({ color: j === 2 ? 0x272932 : 0x13141a, roughness: 0.45, metalness: 0.25 }),
        pos,
      )
      block.rotation.y = Math.PI / 4
      block.position.y = alt
      block.add(new LineSegments(keep(new EdgesGeometry(block.geometry)), edge))
      if (j === 1) {
        const strip = mesh(new BoxGeometry(105, 5, 105), leds, pos)
        strip.position.y = alt + 9
        strip.rotation.y = Math.PI / 4
      }
    }
    return { edge, leds, tone: new Color(tone) }
  })
  const routes = edges.map(([a, b]) => {
    const start = world[a],
      end = world[b],
      mid = start.clone().lerp(end, 0.5)
    mid.y = 68
    const curve = new QuadraticBezierCurve3(start, mid, end)
    const color = a === 2 ? colors[3] : colors[a < 2 ? a : b]
    const path = mesh(
      new TubeGeometry(curve, 36, 1.65, 5, false),
      new MeshBasicMaterial({ color, transparent: true, opacity: 0.6 }),
      new Vector3(),
    )
    const trail = Array.from({ length: 6 }, (_, i) =>
      mesh(
        new SphereGeometry(5 - i * 0.66, 8, 6),
        new MeshBasicMaterial({ color: i ? color : 0xffffff, transparent: true, opacity: 1 - i * 0.14 }),
        start,
      ),
    )
    return { a, path, curve, trail }
  })
  let width = 0
  return {
    draw(clock, props) {
      if (width !== canvas.clientWidth) {
        width = canvas.clientWidth
        renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.5))
        renderer.setSize(width, (width * h) / w, false)
      }
      stacks.forEach(({ edge, leds, tone }, i) => {
        const enabled = lit(i, props.scenario)
        edge.opacity = !enabled ? 0.15 : i === props.focus ? 1 : 0.6
        leds.color.copy(tone).multiplyScalar(enabled ? 0.82 + 0.18 * Math.sin(clock * 2 + i) : 0.12)
      })
      routes.forEach(({ path, curve, trail, a }, idx) => {
        const enabled = lit(a, props.scenario)
        path.material.opacity = enabled ? 0.64 : 0.12
        trail.forEach((dot, j) => {
          dot.visible = enabled && props.flow
          if (dot.visible) curve.getPoint((clock * 0.29 + idx * 0.21 - j * 0.025 + 1) % 1, dot.position)
        })
      })
      renderer.render(scene, camera)
    },
    dispose() {
      assets.forEach((x) => x.dispose())
      renderer.dispose()
    },
  }
}

export default function NetworkScene({ d }) {
  const [focus, select] = useState(3),
    [small, compact] = useState(false)
  const [gpu, show] = useState(false),
    canvas = useRef(),
    stage = useRef()
  const points = small ? mobile : desktop,
    w = small ? 600 : 1000,
    h = small ? 740 : 492
  const current = useRef(),
    refresh = useRef(null)
  current.current = {
    focus,
    flow: !!d.report?.total_events,
    scenario: d.scenario,
    speed: d.speed,
    pause: d.pause,
  }
  useEffect(() => {
    const ro = new ResizeObserver(([entry]) => compact(entry.contentRect.width < 545))
    ro.observe(stage.current)
    return () => ro.disconnect()
  }, [])
  useEffect(() => {
    show(false)
    if (!d.motion) return
    const el = canvas.current
    let renderer,
      visible = false,
      dead = false,
      pending = false,
      raf = 0,
      clock = 0,
      last = 0
    function frame(now) {
      raf = 0
      if (dead || !visible || document.hidden || !renderer) return
      if (!last || now - last >= 1000 / 60 - 1) {
        if (last && !current.current.pause)
          clock += Math.min(0.1, (now - last) / 1000) * current.current.speed
        last = now
        renderer.draw(clock, current.current)
      }
      if (!current.current.pause) raf = requestAnimationFrame(frame)
    }
    function sync() {
      cancelAnimationFrame(raf)
      last = 0
      if (dead || !visible || document.hidden) return
      if (renderer) raf = requestAnimationFrame(frame)
      else if (!pending) {
        pending = true
        mountScene(el, points, w, h, () => dead)
          .then((r) => {
            if (!r || dead) {
              r?.dispose()
              return
            }
            renderer = r
            sync()
            show(true)
          })
          .catch(() => show(false))
      }
    }
    function lost() {
      dead = true
      show(false)
      cancelAnimationFrame(raf)
    }
    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting
      sync()
    })
    io.observe(el)
    const ro = new ResizeObserver(sync)
    ro.observe(el)
    el.addEventListener('webglcontextlost', lost)
    document.addEventListener('visibilitychange', sync)
    refresh.current = sync
    return () => {
      dead = true
      cancelAnimationFrame(raf)
      io.disconnect()
      ro.disconnect()
      renderer?.dispose()
      refresh.current = null
      el.removeEventListener('webglcontextlost', lost)
      document.removeEventListener('visibilitychange', sync)
    }
  }, [points, w, h, d.motion])
  useEffect(() => {
    refresh.current?.()
  }, [focus, d.pause, d.scenario, d.speed])
  const [Icon, name, address, description] = roles[focus]
  return (
    <Panel
      title="Lab topology"
      icon={Network}
      extra="network"
      action={<span className="tag">Illustrative flow</span>}
    >
      <div className="labStage" ref={stage} style={{ aspectRatio: w + '/' + h }}>
        {!gpu && <Diagram {...{ points, w, h, scenario: d.scenario }} />}
        <canvas aria-hidden="true" ref={canvas} style={{ visibility: gpu ? 'visible' : 'hidden' }} />
        {points.map(([x, y], i) => {
          const [Glyph, label] = roles[i]
          return (
            <button
              key={label}
              className="node"
              aria-pressed={focus === i}
              style={{ left: (x / w) * 100 + '%', top: (y / h) * 100 + '%', '--tone': colors[i] }}
              onClick={() => select(i)}
            >
              <Glyph />
              <b>{label}</b>
            </button>
          )
        })}
      </div>
      <M.div
        className="nodeDetail"
        key={focus}
        initial={d.motion ? { opacity: 0, y: 5 } : false}
        animate={{ opacity: 1, y: 0 }}
      >
        <Icon />
        <div>
          <div className="flow">
            <b>{name}</b>
            <code>{address}</code>
          </div>
          <p>{description}</p>
        </div>
      </M.div>
    </Panel>
  )
}
