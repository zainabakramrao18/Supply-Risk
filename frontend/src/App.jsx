import { Suspense, lazy, useEffect, useState } from 'react'
import { NavLink, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import {
  LayoutDashboard,
  PackageCheck,
  Activity,
  Route as RouteIcon,
  FlaskConical,
  Wheat,
  Database,
  FileBarChart2,
  Menu,
  Truck,
} from 'lucide-react'
import { Loading } from './components/ui'
import { useApi } from './lib/api'

const Dashboard = lazy(() => import('./pages/Dashboard'))
const Shipments = lazy(() => import('./pages/Shipments'))
const Transportation = lazy(() => import('./pages/Transportation'))
const RouteOptimization = lazy(() => import('./pages/RouteOptimization'))
const SimulationLab = lazy(() => import('./pages/SimulationLab'))
const QualityRisk = lazy(() => import('./pages/QualityRisk'))
const DataInsights = lazy(() => import('./pages/DataInsights'))
const Reports = lazy(() => import('./pages/Reports'))

const nav = [
  { to: '/dashboard', label: 'Executive Dashboard', icon: LayoutDashboard, group: 'Overview' },
  { to: '/shipments', label: 'Shipment Management', icon: PackageCheck, group: 'Operations' },
  { to: '/transportation', label: 'Transportation Risk', icon: Activity, group: 'Operations' },
  { to: '/routes', label: 'Route Optimization', icon: RouteIcon, group: 'Operations' },
  { to: '/simulation', label: 'Simulation Lab', icon: FlaskConical, group: 'Analysis' },
  { to: '/quality', label: 'Commodity Quality Risk', icon: Wheat, group: 'Analysis' },
  { to: '/insights', label: 'Data Insights', icon: Database, group: 'Analysis' },
  { to: '/reports', label: 'Reports & Analytics', icon: FileBarChart2, group: 'Reporting' },
]

export default function App() {
  const [open, setOpen] = useState(false)
  const location = useLocation()
  const health = useApi('/api/data-info')

  useEffect(() => setOpen(false), [location.pathname])

  const current = nav.find(item => location.pathname.startsWith(item.to))
  const groups = [...new Set(nav.map(item => item.group))]

  return (
    <div className="shell">
      <aside className={`sidebar ${open ? 'open' : ''}`} aria-label="Primary">
        <div className="brand">
          <div className="brand-mark">
            <Truck size={18} />
          </div>
          <div>
            <strong>SupplyRisk</strong>
            <span>Commodity transport risk</span>
          </div>
        </div>

        {groups.map(group => (
          <div key={group}>
            <div className="nav-group">{group}</div>
            {nav
              .filter(item => item.group === group)
              .map(({ to, label, icon: Icon }) => (
                <NavLink
                  key={to}
                  to={to}
                  className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
                >
                  <Icon size={17} />
                  {label}
                </NavLink>
              ))}
          </div>
        ))}

        <div className="sidebar-foot">
          <span className={`dot ${health.error ? 'bad' : health.data ? 'ok' : ''}`} />
          <span>
            {health.error ? 'API unreachable' : health.data ? 'API connected' : 'Connecting…'}
          </span>
        </div>
      </aside>
      <div className={`scrim ${open ? 'open' : ''}`} onClick={() => setOpen(false)} />

      <div className="main">
        <header className="topbar">
          <button className="menu-btn" onClick={() => setOpen(true)} aria-label="Open navigation">
            <Menu size={20} />
          </button>
          <div className="crumb">
            Multan ⇄ Lahore corridor · <strong>{current?.label ?? 'SupplyRisk'}</strong>
          </div>
          <div className="spacer" />
        </header>

        <main className="content">
          <Suspense fallback={<Loading>Loading page…</Loading>}>
            <Routes>
              <Route path="/" element={<Navigate to="/dashboard" replace />} />
              <Route path="/dashboard" element={<Dashboard />} />
              <Route path="/shipments" element={<Shipments />} />
              <Route path="/transportation" element={<Transportation />} />
              <Route path="/routes" element={<RouteOptimization />} />
              <Route path="/simulation" element={<SimulationLab />} />
              <Route path="/quality" element={<QualityRisk />} />
              <Route path="/insights" element={<DataInsights />} />
              <Route path="/reports" element={<Reports />} />
              <Route path="*" element={<Navigate to="/dashboard" replace />} />
            </Routes>
          </Suspense>
        </main>
      </div>
    </div>
  )
}
