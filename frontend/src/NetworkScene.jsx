import { useState } from 'react'
import { Shield, UserRound, Globe, Database, Monitor, Skull, Network, Focus, X } from 'lucide-react'

// Docker lab nodes. SQLite is a local volume, not a network endpoint.
// Simple dark boxes joined by ONE blue lighting line, per the approved design.
const nodes = [
  ['Attack Simulator', '172.28.0.40', Skull, 'Optional Docker tool. The simulator route represents a traffic source. Report IPs may be external to this lab.'],
  ['Normal User', '172.28.0.50', UserRound, 'Optional Docker client for routine web requests.'],
  ['Demo Website', '172.28.0.10', Globe, 'Nginx writes access.log to the shared demo-logs volume.'],
  ['Log Analyzer', '172.28.0.20', Shield, 'FastAPI reads the shared volume and serves reports over HTTP and WebSocket.'],
  ['Dashboard', '172.28.0.30', Monitor, 'React receives reports from FastAPI through the frontend proxy.'],
  ['SQLite', 'Local volume', Database, 'Local SQLite history on analyzer-data. Supabase is an optional integration. This route illustrates persistence, not a network service.'],
]

export default function NetworkScene({ motion, pause, speed, signal, setFocus, scenario, health, traffic, children }) {
  const [detail, setDetail] = useState(null)
  const active = scenario ? (scenario.severity ? 0 : 1) : null
  const flowing = motion && !pause && traffic
  return (
    <section className="panel network labNetwork">
      <div className="panelTitle">
        <h2><Network />Lab network</h2>
        <span className="tag">{scenario ? 'Simulation · ' + scenario.name : 'Docker lab'}</span>
      </div>
      <div className="labStage">
        <div className={'labLine' + (flowing ? ' flowing' : '')} aria-hidden="true">
          <i style={{ animationDuration: 7 / (speed || 1) + 's' }} />
          <i style={{ animationDuration: 7 / (speed || 1) + 's', animationDelay: '-2.3s' }} />
          <i style={{ animationDuration: 7 / (speed || 1) + 's', animationDelay: '-4.6s' }} />
        </div>
        <div className="labBoxes">
          {nodes.map(([name, ip, Icon], i) => (
            <button
              key={name}
              className={'labBox' + (active === i ? ' active' : '') + (i === 2 && signal ? ' detected' : '')}
              aria-pressed={detail === i}
              onClick={() => { setDetail(detail === i ? null : i); setFocus?.(i) }}
            >
              <Icon />
              <strong>{name}</strong>
              <code>{ip}</code>
              {i === 2 && signal && (
                <span className="detectedTag" role="status">{scenario ? 'Demo · ' : ''}Detected</span>
              )}
            </button>
          ))}
        </div>
      </div>
      {detail != null && (
        <div className="detail">
          <Focus />
          <div>
            <b>{nodes[detail][0]} · {nodes[detail][1]}</b>
            <p>
              {nodes[detail][3]}{' '}
              {detail === 5 && health?.supabase_configured ? 'Supabase URL configured. Sync is unverified.' : ''}
            </p>
          </div>
          <button className="square right" onClick={() => { setDetail(null); setFocus?.(null) }} aria-label="Close details">
            <X />
          </button>
        </div>
      )}
      {children}
    </section>
  )
}
