import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { Billboard, Html, OrbitControls, QuadraticBezierLine, RoundedBox, Trail } from '@react-three/drei'
import { useMemo, useRef, useState } from 'react'
import * as THREE from 'three'

// Coordinates are design positions, not geographic coordinates.
// IP addresses and connectivity come from docker-compose.yml.
const NODES = [
  { id: 'simulator', label: 'Attack Simulator', ip: '172.28.0.40', detail: 'CLI-controlled, local-only traffic generator', x: -2.85, y: 0.85, z: 0.5, color: '#f16c83', shape: 'attacker' },
  { id: 'normal', label: 'Normal User', ip: '172.28.0.50', detail: 'CLI-driven normal browsing simulator', x: -2.85, y: -1.15, z: 0.2, color: '#45bf9f', shape: 'user' },
  { id: 'nginx', label: 'Demo Website · Nginx', ip: '172.28.0.10', detail: 'Access logs written to shared Docker volume', x: -0.65, y: -0.17, z: 0, color: '#589ded', shape: 'web' },
  { id: 'backend', label: 'Log Analyzer · FastAPI', ip: '172.28.0.20', detail: 'FastAPI parses Nginx log volume and emits findings', x: 1.55, y: -0.17, z: 0.2, color: '#a084ec', shape: 'analyzer' },
  { id: 'dashboard', label: 'Dashboard · React', ip: '172.28.0.30', detail: 'Vite-built frontend served via Nginx container', x: 3.65, y: 0.95, z: -0.1, color: '#70a4ed', shape: 'dashboard' },
  { id: 'storage', label: 'SQLite · persistent volume', ip: null, detail: 'SQLite persists analysis history; Supabase is optional and not a Docker node', x: 3.65, y: -1.25, z: -0.2, color: '#d49c69', shape: 'storage' },
]
const LINKS = [
  { from: 'simulator', to: 'nginx', color: '#ef7188', kind: 'attack', curve: .22 },
  { from: 'normal', to: 'nginx', color: '#45bd9e', kind: 'normal', curve: -.22 },
  { from: 'nginx', to: 'backend', color: '#91a8da', kind: 'logs', curve: -.22 },
  { from: 'backend', to: 'dashboard', color: '#a78bea', kind: 'api', curve: .18 },
  { from: 'backend', to: 'storage', color: '#c59e7e', kind: 'storage', curve: -.24 },
]
function bezier(from, to, height) {
  const midpoint = from.clone().lerp(to, .5)
  const control = midpoint.clone().add(new THREE.Vector3(0, height, .45))
  return new THREE.QuadraticBezierCurve3(from, control, to)
}
function Packet({ curve, color, offset, speed, motion }) {
  const ref = useRef()
  const elapsed = useRef(offset)
  useFrame((_, delta) => {
    if (!ref.current || !motion) return
    elapsed.current = (elapsed.current + delta * speed) % 1
    ref.current.position.copy(curve.getPointAt(elapsed.current))
  })
  return <group ref={ref} position={curve.getPointAt(offset)}><Trail width={1.6} length={4} color={color} decay={.85} attenuation={t => t * t}><mesh><sphereGeometry args={[.055, 8, 8]} /><meshBasicMaterial color={color} toneMapped={false} /></mesh></Trail></group>
}
function Node({ item, selected, onSelect, motion, threatening }) {
  const [hover, setHover] = useState(false)
  const ref = useRef()
  useFrame(({ clock }) => { if (ref.current && motion) ref.current.position.y = item.y + Math.sin(clock.elapsedTime * 1.2 + item.x) * .045 })
  const selectedHere = selected?.id === item.id
  const inAlert = threatening && (item.id === 'backend' || item.id === 'nginx')
  return <group ref={ref} position={[item.x, item.y, item.z]}>
    <mesh position={[0, -.27, 0]} rotation={[-Math.PI / 2, 0, 0]}><circleGeometry args={[.48, 32]} /><meshBasicMaterial transparent opacity={.08} color={item.color} depthWrite={false} /></mesh>
    <group onPointerOver={e => { e.stopPropagation(); setHover(true); document.body.style.cursor = 'pointer' }} onPointerOut={() => { setHover(false); document.body.style.cursor = '' }} onClick={e => { e.stopPropagation(); onSelect(item) }}>
      <RoundedBox args={[.64, .55, .64]} radius={.15} smoothness={3} scale={hover || selectedHere ? 1.10 : 1}><meshPhysicalMaterial color={item.color} metalness={.12} roughness={.18} transparent opacity={.94} transmission={.08} clearcoat={.9} clearcoatRoughness={.1} emissive={item.color} emissiveIntensity={hover ? .35 : .08} /></RoundedBox>
      <mesh position={[0, .02, .337]}><planeGeometry args={[.34, .2]} /><meshBasicMaterial color="#ffffff" transparent opacity={.78} /></mesh>
      {inAlert && <mesh rotation={[-Math.PI / 2, 0, 0]}><ringGeometry args={[.47, .54, 48]} /><meshBasicMaterial color="#f26b83" transparent opacity={.85} side={THREE.DoubleSide} /></mesh>}
    </group>
    <Html center distanceFactor={11} position={[0, -.60, 0]} style={{ pointerEvents: 'none' }}><div className={`node-label ${hover || selectedHere ? 'node-label-active' : ''}`}><strong>{item.label}</strong><small>{item.ip || 'Local data store'}</small></div></Html>
    {hover && <Html center position={[0, .66, 0]} distanceFactor={12} style={{ pointerEvents: 'none' }}><div className="node-hover">Click to inspect service</div></Html>}
  </group>
}
function World({ detections, motion, selected, onSelect }) {
  const controls = useRef()
  const { size } = useThree()
  const isMobile = size.width < 500
  const points = useMemo(() => Object.fromEntries(NODES.map(n => [n.id, new THREE.Vector3(n.x, n.y, n.z)])), [])
  const lines = useMemo(() => LINKS.map(link => ({ ...link, curve3: bezier(points[link.from], points[link.to], link.curve) })), [points])
  const threatening = detections.length > 0
  useFrame(({ clock }) => { if (controls.current && motion && !controls.current._dragging) { /* OrbitControls damping handles interaction; idle sway is via nodes. */ } })
  return <>
    <ambientLight intensity={2.25} /><directionalLight position={[3, 6, 6]} intensity={2.7} color="#ffffff" /><pointLight position={[-3, 3, 2]} intensity={13} color="#accfff" distance={11} />
    <group>
      {lines.map(line => <group key={`${line.from}-${line.to}`}>
        <QuadraticBezierLine start={points[line.from].toArray()} end={points[line.to].toArray()} mid={line.curve3.getPoint(.5).toArray()} color={line.color} lineWidth={2.1} transparent opacity={.56} />
        {motion && <><Packet curve={line.curve3} color={line.color} offset={.15} speed={line.kind === 'attack' ? .25 : .16} motion /><Packet curve={line.curve3} color={line.color} offset={.63} speed={line.kind === 'attack' ? .25 : .16} motion /></>}
      </group>)}
      {NODES.map(item => <Node key={item.id} item={item} selected={selected} onSelect={onSelect} motion={motion} threatening={threatening} />)}
    </group>
    <OrbitControls ref={controls} enablePan={false} enableZoom={!isMobile} minDistance={8.8} maxDistance={16} minPolarAngle={.7} maxPolarAngle={2.2} minAzimuthAngle={-.65} maxAzimuthAngle={.65} enableDamping dampingFactor={.065} rotateSpeed={.55} />
  </>
}
export default function NetworkScene({ detections = [], motion = true, selected, onSelect }) {
  return <div className="network-canvas"><Canvas camera={{ position: [0, 1, 11.2], fov: 47 }} dpr={[1, 1.7]} gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }} frameloop={motion ? 'always' : 'demand'}><World detections={detections} motion={motion} selected={selected} onSelect={onSelect} /></Canvas></div>
}
