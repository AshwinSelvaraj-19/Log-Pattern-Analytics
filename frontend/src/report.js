export const pages = [
  'Overview',
  'Live Monitor',
  'Detections',
  'IP Investigation',
  'Log Explorer',
  'Attack Simulator',
  'Reports',
  'Settings',
]
export const levels = ['Critical', 'High', 'Medium', 'Low']
export const fmt = (n) => (n == null ? '—' : Number(n).toLocaleString('en-US'))
export const stamp = (n) => (n ? new Date(n).toLocaleTimeString('en-GB', { hour12: false }) : '—')
export function bucket(rows) {
  const map = new Map()
  for (const { time, weight = 1 } of rows)
    if (time) {
      const t = Math.floor(time / 60000) * 60000
      map.set(t, (map.get(t) || 0) + weight)
    }
  return [...map].sort(([a], [b]) => a - b).slice(-30)
}

export function download(report, csv) {
  const columns = ['severity', 'attack_type', 'ip', 'count', 'mitre', 'recommendation']
  const escape = (v) =>
    '"' +
    String(v ?? '')
      .replace(/^\s*[=+@\-\t\r]/, "'$&")
      .replaceAll('"', '""') +
    '"'
  const payload = csv
    ? [columns.join(','), ...report.detections.map((d) => columns.map((k) => escape(d[k])).join(','))].join(
        '\r\n',
      )
    : JSON.stringify(report, null, 2)
  const a = document.createElement('a')
  a.href = URL.createObjectURL(
    new Blob([payload], { type: csv ? 'text/csv;charset=utf-8' : 'application/json' }),
  )
  a.download = 'cybertrace-' + (report.events ? 'simulation-' : '') + (csv ? 'alerts.csv' : 'report.json')
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 2000)
}

export function aggregate(items, key, weight = () => 1) {
  const counts = new Map()
  for (const item of items) {
    const id = key(item)
    if (id) counts.set(id, (counts.get(id) || 0) + weight(item))
  }
  return [...counts].sort((a, b) => b[1] - a[1])
}
export const ipOrder = (a, b) => a.localeCompare(b, 'en', { numeric: true })
export const includes = (term, ...fields) =>
  fields.join(' ').toLowerCase().includes(term.trim().toLowerCase())
export const severityRank = (a) => {
  const i = levels.indexOf(a.severity)
  return i < 0 ? levels.length : i
}
export const sourceName = (d) =>
  d.scenario
    ? 'Simulation · ' + d.scenario.name
    : d.mode === 'upload'
      ? d.report?.source?.replace(/^upload:/, '') || 'Uploaded log'
      : d.mode === 'live'
        ? 'Live WebSocket'
        : 'Sample log'
export const eventId = (a) => [a.ip, a.attack_type, a.mitre, a.time].join('|')
