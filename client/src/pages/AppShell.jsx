import { createContext, useContext, useEffect, useState } from 'react'
import { BrowserRouter, Navigate, NavLink, Route, Routes, useLocation, useNavigate, useParams } from 'react-router-dom'
import { MapContainer, Marker, Popup, TileLayer, useMap, useMapEvents } from 'react-leaflet'
import L from 'leaflet'
import { AlertCircle, Bell, ChevronRight, ClipboardList, LayoutDashboard, LogOut, MapPin, Menu, Moon, Plus, Search, Sun, ThumbsUp, UserRound, X } from 'lucide-react'
import { api, getApiErrorMessage, SERVER_URL } from '../api'

const AuthContext = createContext(null)
const categories = [
  ['pothole', 'Pothole'], ['garbage', 'Garbage'], ['streetlight', 'Streetlight'],
  ['water_leakage', 'Water leakage'], ['drainage', 'Drainage'], ['other', 'Other'],
]
const statuses = ['Submitted', 'Under Review', 'In Progress', 'Resolved']
const statusStyle = {
  Submitted: 'bg-sky-100 text-sky-700 dark:bg-sky-950 dark:text-sky-300',
  'Under Review': 'bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300',
  'In Progress': 'bg-violet-100 text-violet-700 dark:bg-violet-950 dark:text-violet-300',
  Resolved: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300',
}
const markerIcon = L.divIcon({ className: '', html: '<div style="width:22px;height:22px;border-radius:50% 50% 50% 0;background:#16a34a;border:3px solid white;transform:rotate(-45deg);box-shadow:0 2px 8px #64748b"></div>', iconSize: [22, 22], iconAnchor: [11, 22] })

function getIssueImageUrl(imageUrl) {
  if (!imageUrl) return null
  if (/^https?:\/\//i.test(imageUrl)) return imageUrl
  if (imageUrl.startsWith('/uploads') && SERVER_URL) return `${SERVER_URL}${imageUrl}`
  return imageUrl
}

function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    try { return JSON.parse(localStorage.getItem('civictrack_user')) } catch { return null }
  })
  const login = (data) => {
    localStorage.setItem('civictrack_token', data.token)
    localStorage.setItem('civictrack_user', JSON.stringify(data.user))
    setUser(data.user)
  }
  const logout = () => {
    localStorage.removeItem('civictrack_token')
    localStorage.removeItem('civictrack_user')
    setUser(null)
  }
  useEffect(() => {
    const handleUnauthorized = () => setUser(null)
    window.addEventListener('civictrack:unauthorized', handleUnauthorized)
    return () => window.removeEventListener('civictrack:unauthorized', handleUnauthorized)
  }, [])
  return <AuthContext.Provider value={{ user, login, logout }}>{children}</AuthContext.Provider>
}
const useAuth = () => useContext(AuthContext)

function UnauthorizedRedirect() {
  const navigate = useNavigate()
  const { pathname } = useLocation()
  useEffect(() => {
    const handleUnauthorized = () => {
      if (pathname !== '/login') navigate('/login', { replace: true })
    }
    window.addEventListener('civictrack:unauthorized', handleUnauthorized)
    return () => window.removeEventListener('civictrack:unauthorized', handleUnauthorized)
  }, [navigate, pathname])
  return null
}

function StatusBadge({ status }) {
  return <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${statusStyle[status] || statusStyle.Submitted}`}>{status}</span>
}

function RoleBadge({ role }) {
  const styles = {
    citizen: 'bg-sky-100 text-sky-700 dark:bg-sky-950 dark:text-sky-300',
    authority: 'bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300',
    admin: 'bg-violet-100 text-violet-700 dark:bg-violet-950 dark:text-violet-300',
  }
  return <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${styles[role] || styles.citizen}`}>{role}</span>
}

function Protected({ children, role }) {
  const { user } = useAuth()
  if (!user) return <Navigate to="/login" replace />
  if (role) {
    const allowedRoles = Array.isArray(role) ? role : [role]
    if (!allowedRoles.includes(user.role)) {
      return <Navigate to={user.role === 'admin' ? '/admin' : user.role === 'authority' ? '/authority' : '/dashboard'} replace />
    }
  }
  return children
}

function Shell({ children }) {
  const [open, setOpen] = useState(false)
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const [dark, setDark] = useState(() => localStorage.getItem('theme') === 'dark')
  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark)
    localStorage.setItem('theme', dark ? 'dark' : 'light')
  }, [dark])
  const authority = user?.role === 'authority'
  const admin = user?.role === 'admin'
  const links = admin
    ? [['/admin', LayoutDashboard, 'Overview'], ['/admin/manage', ClipboardList, 'Manage Issues'], ['/admin/trash', ClipboardList, 'Deleted Issues'], ['/admin/users', UserRound, 'Manage Authorities']]
    : authority
      ? [['/authority', LayoutDashboard, 'Overview'], ['/authority/manage', ClipboardList, 'Manage Issues']]
      : [['/dashboard', LayoutDashboard, 'Dashboard'], ['/explore', Search, 'Explore Issues'], ['/report', Plus, 'Report Issue'], ['/my-reports', ClipboardList, 'My Reports']]
  return (
    <div className="min-h-screen bg-[#f4f7f5] dark:bg-[#101713]">
      {open && <button className="fixed inset-0 z-40 bg-black/40 lg:hidden" onClick={() => setOpen(false)} aria-label="Close menu" />}
      <aside className={`fixed inset-y-0 left-0 z-50 flex w-64 flex-col bg-[#17372b] text-white transition-transform lg:translate-x-0 ${open ? 'translate-x-0' : '-translate-x-full'}`}>
        <div className="flex h-16 items-center justify-between px-5"><NavLink to={authority ? '/authority' : '/dashboard'} className="flex items-center gap-3"><span className="grid h-9 w-9 place-items-center rounded-xl bg-emerald-400 text-[#17372b]"><MapPin size={20} /></span><span className="text-lg font-bold">CivicTrack</span></NavLink><button className="lg:hidden" onClick={() => setOpen(false)}><X size={20} /></button></div>
        <nav className="mt-5 space-y-1 px-3">{links.map(([to, Icon, label]) => <NavLink key={to} to={to} end={to === '/dashboard' || to === '/authority'} onClick={() => setOpen(false)} className={({ isActive }) => `flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-semibold ${isActive ? 'bg-emerald-400 text-[#17372b]' : 'text-emerald-50/75 hover:bg-white/10'}`}><Icon size={18} />{label}</NavLink>)}</nav>
        {user && <div className="mt-auto border-t border-white/10 p-4"><div className="flex items-center gap-3 rounded-xl bg-white/5 p-3"><span className="grid h-9 w-9 place-items-center rounded-full bg-emerald-400/20"><UserRound size={18} /></span><div className="min-w-0"><p className="truncate text-sm font-bold">{user.name}</p><p className="text-xs capitalize text-emerald-100/60">{user.role}</p></div></div></div>}
      </aside>
      <header className="fixed inset-x-0 top-0 z-40 flex h-16 items-center justify-between border-b border-slate-200/80 bg-white/95 px-4 dark:border-white/10 dark:bg-[#101713]/95 lg:left-64 lg:px-7">
        <button onClick={() => setOpen(true)} className="rounded-lg p-2 lg:hidden"><Menu size={20} /></button>
        <div className="hidden items-center gap-2 text-sm text-slate-500 sm:flex"><MapPin size={15} className="text-emerald-600" />CivicTrack Community</div>
        <div className="flex items-center gap-2"><button onClick={() => setDark((v) => !v)} className="grid h-9 w-9 place-items-center rounded-full border border-slate-200 dark:border-white/10" aria-label="Toggle theme">{dark ? <Sun size={17} /> : <Moon size={17} />}</button><button onClick={() => { logout(); navigate('/login') }} className="flex h-9 items-center gap-2 rounded-full border border-slate-200 px-3 text-sm font-semibold dark:border-white/10"><LogOut size={16} /><span className="hidden sm:inline">Logout</span></button></div>
      </header>
      <main className="pt-16 lg:ml-64"><div className="mx-auto max-w-[1200px] p-4 sm:p-6 lg:p-8">{children}</div></main>
    </div>
  )
}

function AuthPage({ register = false }) {
  const { user, login } = useAuth()
  const navigate = useNavigate()
  const [form, setForm] = useState({ name: '', email: '', password: '' })
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  if (user) return <Navigate to={user.role === 'admin' ? '/admin' : user.role === 'authority' ? '/authority' : '/dashboard'} replace />
  const submit = async (event) => {
    event.preventDefault(); setBusy(true); setError('')
    try {
      const { data } = await api.post(register ? '/auth/register' : '/auth/login', register ? form : { email: form.email, password: form.password })
      login(data)
      const destination = sessionStorage.getItem('civictrack_return_to')
      sessionStorage.removeItem('civictrack_return_to')
      navigate(destination && destination !== '/login'
        ? destination
        : (data.user.role === 'admin' ? '/admin' : data.user.role === 'authority' ? '/authority' : '/dashboard'))
    } catch (err) { setError(getApiErrorMessage(err, 'Unable to sign in')) } finally { setBusy(false) }
  }
  return <div className="grid min-h-screen lg:grid-cols-[1fr_480px]">
    <div className="hidden flex-col justify-between bg-[#17372b] p-12 text-white lg:flex"><NavLink to="/" className="flex items-center gap-3 text-xl font-bold"><span className="grid h-10 w-10 place-items-center rounded-xl bg-emerald-400 text-[#17372b]"><MapPin /></span>CivicTrack</NavLink><div><p className="mb-4 text-sm font-bold uppercase tracking-[0.25em] text-emerald-300">Community action</p><h1 className="text-5xl font-bold leading-tight">Report an issue.<br />Track its progress.<br /><span className="text-emerald-300">Improve your neighbourhood.</span></h1></div><p className="text-sm text-emerald-100/60">Transparent reporting for stronger communities.</p></div>
    <div className="flex items-center justify-center bg-white px-5 dark:bg-[#101713]"><form onSubmit={submit} className="w-full max-w-sm"><div className="mb-8"><p className="mb-2 text-sm font-bold text-emerald-600">{register ? 'Join CivicTrack' : 'Welcome back'}</p><h2 className="text-3xl font-bold text-slate-900 dark:text-white">{register ? 'Create your account' : 'Sign in to your account'}</h2></div>{error && <div className="mb-4 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700"><AlertCircle size={18} />{error}</div>}<div className="space-y-4">{register && <label className="block text-sm font-semibold">Full name<input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="mt-1.5 h-12 w-full rounded-xl border border-slate-200 px-3 outline-none focus:border-emerald-500 dark:border-white/10 dark:bg-white/5" /></label>}<label className="block text-sm font-semibold">Email address<input required type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="mt-1.5 h-12 w-full rounded-xl border border-slate-200 px-3 outline-none focus:border-emerald-500 dark:border-white/10 dark:bg-white/5" /></label><label className="block text-sm font-semibold">Password<input required type="password" minLength={8} value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} className="mt-1.5 h-12 w-full rounded-xl border border-slate-200 px-3 outline-none focus:border-emerald-500 dark:border-white/10 dark:bg-white/5" /></label></div><button disabled={busy} className="mt-6 h-12 w-full rounded-xl bg-emerald-600 font-bold text-white disabled:opacity-60">{busy ? 'Please wait...' : register ? 'Create account' : 'Sign in'}</button><p className="mt-5 text-center text-sm text-slate-500">{register ? 'Already registered?' : 'New to CivicTrack?'} <NavLink to={register ? '/login' : '/register'} className="font-bold text-emerald-700">{register ? 'Sign in' : 'Create account'}</NavLink></p></form></div>
  </div>
}

function IssueCard({ issue, onVote }) {
  const navigate = useNavigate()
  const { user } = useAuth()
  const image = getIssueImageUrl(issue.image_url)
  return (
    <article className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm dark:border-white/10 dark:bg-[#17211c]">
      {image && <button onClick={() => navigate(`/issues/${issue.id}`)} className="block h-44 w-full overflow-hidden"><img src={image} alt="" className="h-full w-full object-cover transition-transform hover:scale-[1.02]" /></button>}
      <div className="p-5">
        <div className="mb-3 flex items-start justify-between gap-3"><StatusBadge status={issue.status} /><span className="text-xs text-slate-400">{new Date(issue.created_at).toLocaleDateString()}</span></div>
        <button onClick={() => navigate(`/issues/${issue.id}`)} className="text-left"><h3 className="text-lg font-bold leading-snug">{issue.title}</h3></button>
        <p className="mt-2 line-clamp-2 text-sm leading-6 text-slate-500 dark:text-slate-400">{issue.description}</p>
        <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-4 dark:border-white/10"><span className="flex max-w-[65%] items-center gap-1 truncate text-xs text-slate-500"><MapPin size={14} />{issue.address || 'Location provided'}</span>{user?.role === 'citizen' && <button onClick={() => onVote(issue)} className={`flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-bold ${issue.has_voted ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-100 text-slate-600 dark:bg-white/5 dark:text-slate-300'}`}><ThumbsUp size={14} />{issue.vote_count || 0}</button>}</div>
      </div>
    </article>
  )
}

function PageTitle({ title, subtitle, action }) {
  return <div className="mb-6 flex items-end justify-between gap-4"><div><h1 className="text-2xl font-bold sm:text-3xl">{title}</h1>{subtitle && <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">{subtitle}</p>}</div>{action}</div>
}

function Loading() {
  return <div className="grid min-h-48 place-items-center text-sm text-slate-500">Loading...</div>
}

function Empty({ text }) {
  return <div className="col-span-full rounded-2xl border border-dashed border-slate-300 p-10 text-center text-sm text-slate-500 dark:border-white/10">{text}</div>
}

function ErrorState({ message, retry }) {
  return <div className="rounded-2xl border border-red-200 bg-red-50 p-6 text-center dark:border-red-900 dark:bg-red-950/30"><p className="text-sm font-semibold text-red-700 dark:text-red-300">{message}</p>{retry && <button onClick={retry} className="mt-4 rounded-lg bg-red-700 px-4 py-2 text-sm font-bold text-white">Try again</button>}</div>
}

function StatCard({ label, value, accent = 'emerald' }) {
  const colors = { emerald: 'bg-emerald-100 text-emerald-700', sky: 'bg-sky-100 text-sky-700', amber: 'bg-amber-100 text-amber-700', violet: 'bg-violet-100 text-violet-700' }
  return <div className="rounded-2xl border border-slate-200/80 bg-white p-5 dark:border-white/10 dark:bg-[#17211c]"><div className={`mb-4 grid h-10 w-10 place-items-center rounded-xl ${colors[accent]}`}><ClipboardList size={20} /></div><p className="text-3xl font-bold">{value ?? 0}</p><p className="mt-1 text-sm text-slate-500 dark:text-slate-400">{label}</p></div>
}

function Dashboard() {
  const [issues, setIssues] = useState([])
  const [exploreIssues, setExploreIssues] = useState([])
  const [loading, setLoading] = useState(true)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const load = async () => {
    setLoading(true)
    setError('')
    try {
      const [{ data: mine }, { data: publicData }] = await Promise.all([
        api.get('/issues?mine=true'),
        api.get('/issues'),
      ])
      setIssues(mine.issues)
      setExploreIssues(publicData.issues)
    } catch (error) { setError(error.response?.data?.message || 'Unable to load reports') } finally { setLoading(false) }
  }
  useEffect(() => { load() }, [])
  const vote = async (issue) => {
    try { await api.post(`/issues/${issue.id}/vote`); await load() } catch (error) { setMessage(error.response?.data?.message || 'Unable to vote') }
  }
  useEffect(() => { if (message) { const timer = setTimeout(() => setMessage(''), 3000); return () => clearTimeout(timer) } }, [message])
  const count = (status) => issues.filter((issue) => issue.status === status).length
  return <Shell><PageTitle title="Citizen dashboard" subtitle="Monitor your reports and community activity" action={<NavLink to="/report" className="hidden items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-bold text-white sm:flex"><Plus size={17} />Report issue</NavLink>} />
    {loading ? <Loading /> : error ? <ErrorState message={error} retry={load} /> : <>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4"><StatCard label="Total reports" value={issues.length} /><StatCard label="Pending" value={count('Submitted') + count('Under Review')} accent="amber" /><StatCard label="In progress" value={count('In Progress')} accent="violet" /><StatCard label="Resolved" value={count('Resolved')} accent="sky" /></div>
      <div className="mt-7"><div className="mb-4 flex items-center justify-between"><h2 className="text-lg font-bold">Explore map</h2><NavLink to="/explore" className="flex items-center text-sm font-bold text-emerald-700">Explore all<ChevronRight size={16} /></NavLink></div><div className="h-80">{exploreIssues.length > 0 ? <IssueMap issues={exploreIssues} /> : <Empty text="No public reports are available to show on the map." />}</div></div>
      <div className="mt-7"><div className="mb-4 flex items-center justify-between"><h2 className="text-lg font-bold">Recent reports</h2><NavLink to="/my-reports" className="flex items-center text-sm font-bold text-emerald-700">View all<ChevronRight size={16} /></NavLink></div><div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{issues.slice(0, 6).map((issue) => <IssueCard key={issue.id} issue={issue} onVote={vote} />)}{issues.length === 0 && <Empty text="You have not submitted any reports yet." />}</div></div>
    </>}
    {message && <div className="fixed bottom-5 right-5 z-[9999] flex items-center gap-2 rounded-xl bg-[#17372b] px-4 py-3 text-sm font-semibold text-white shadow-xl"><Bell size={16} />{message}</div>}
  </Shell>
}

function IssueMap({ issues = [], position, onPosition }) {
  const navigate = useNavigate()
  const center = position ? [position.lat, position.lng] : [20.5937, 78.9629]
  function ClickHandler() {
    useMapEvents({ click(event) { onPosition?.({ lat: event.latlng.lat, lng: event.latlng.lng }) } })
    return null
  }
  function FitMarkers() {
    const map = useMap()
    useEffect(() => {
      const points = issues.filter((issue) => issue.latitude && issue.longitude).map((issue) => [Number(issue.latitude), Number(issue.longitude)])
      if (points.length > 1) {
        map.fitBounds(L.latLngBounds(points), { padding: [35, 35], maxZoom: 14 })
      } else if (points.length === 1) {
        map.setView(points[0], 14)
      } else if (position) {
        map.setView([position.lat, position.lng], 14)
      } else {
        map.setView([20.5937, 78.9629], 5)
      }
    }, [issues, position, map])
    return null
  }
  return <MapContainer center={center} zoom={position ? 14 : 5} className="h-full min-h-[280px] rounded-2xl"><TileLayer attribution='&copy; OpenStreetMap' url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" /><ClickHandler /><FitMarkers />{position && <Marker position={[position.lat, position.lng]} icon={markerIcon} />} {issues.filter((issue) => issue.latitude && issue.longitude).map((issue) => <Marker key={issue.id} position={[issue.latitude, issue.longitude]} icon={markerIcon}><Popup><button onClick={() => navigate(`/issues/${issue.id}`)} className="text-left text-slate-900 hover:text-emerald-700 visited:text-slate-900"><b>{issue.title}</b><br /><span className="text-xs">{issue.category?.replace('_', ' ')}</span><br /><StatusBadge status={issue.status} /></button></Popup></Marker>)}</MapContainer>
}

function ReportIssue() {
  const navigate = useNavigate()
  const [form, setForm] = useState({ title: '', description: '', category: 'pothole', address: '' })
  const [position, setPosition] = useState(null)
  const [image, setImage] = useState(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const locate = () => navigator.geolocation?.getCurrentPosition((result) => setPosition({ lat: result.coords.latitude, lng: result.coords.longitude }), () => setError('Location access was not available'))
  useEffect(() => { locate() }, [])
  const submit = async (event) => {
    event.preventDefault()
    if (!position) { setError('Select a location on the map'); return }
    setBusy(true); setError('')
    const body = new FormData()
    Object.entries(form).forEach(([key, value]) => body.append(key, value))
    body.append('latitude', position.lat); body.append('longitude', position.lng)
    if (image) body.append('image', image)
    try { await api.post('/issues', body, { headers: { 'Content-Type': 'multipart/form-data' } }); navigate('/my-reports') } catch (err) { setError(err.response?.data?.message || 'Unable to submit report') } finally { setBusy(false) }
  }
  return <Shell><PageTitle title="Report an issue" subtitle="Add details and place the pin where the problem exists" /><form onSubmit={submit} className="grid gap-6 lg:grid-cols-[1.15fr_.85fr]"><div className="space-y-5 rounded-2xl border border-slate-200/80 bg-white p-5 dark:border-white/10 dark:bg-[#17211c] sm:p-6">{error && <div className="flex gap-2 rounded-xl bg-red-50 p-3 text-sm text-red-700"><AlertCircle size={18} />{error}</div>}<label className="block text-sm font-semibold">Issue title<input required minLength={5} maxLength={150} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="e.g. Large pothole near central market" className="mt-2 h-12 w-full rounded-xl border border-slate-200 px-3 outline-none focus:border-emerald-500 dark:border-white/10 dark:bg-white/5" /></label><label className="block text-sm font-semibold">Category<select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className="mt-2 h-12 w-full rounded-xl border border-slate-200 px-3 dark:border-white/10 dark:bg-[#17211c]">{categories.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label><label className="block text-sm font-semibold">Description<textarea required minLength={10} maxLength={3000} rows={5} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="Describe the issue, when it began, and nearby landmarks..." className="mt-2 w-full resize-none rounded-xl border border-slate-200 px-3 py-3 outline-none focus:border-emerald-500 dark:border-white/10 dark:bg-white/5" /></label><label className="block text-sm font-semibold">Address or landmark<input value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} className="mt-2 h-12 w-full rounded-xl border border-slate-200 px-3 outline-none focus:border-emerald-500 dark:border-white/10 dark:bg-white/5" /></label><label className="flex cursor-pointer items-center gap-3 rounded-xl border border-dashed border-slate-300 p-4 text-sm font-semibold dark:border-white/10"><span className="grid h-10 w-10 place-items-center rounded-lg bg-emerald-100 text-emerald-700"><Plus size={18} /></span><span>{image ? image.name : 'Add a photo'}<span className="block text-xs font-normal text-slate-400">JPG, PNG or WebP, up to 5 MB</span></span><input type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => setImage(e.target.files?.[0] || null)} className="hidden" /></label><button disabled={busy} className="h-12 w-full rounded-xl bg-emerald-600 font-bold text-white disabled:opacity-60">{busy ? 'Submitting...' : 'Submit report'}</button></div><div className="h-[420px] lg:h-auto"><div className="mb-3 flex items-center justify-between"><p className="text-sm font-semibold">Pin the issue location</p><button type="button" onClick={locate} className="text-xs font-bold text-emerald-700">Use my location</button></div><IssueMap position={position} onPosition={setPosition} /></div></form></Shell>
}

function IssuesPage({ mine = false }) {
  const [issues, setIssues] = useState([])
  const [loading, setLoading] = useState(true)
  const [status, setStatus] = useState('')
  const [category, setCategory] = useState('')
  const [search, setSearch] = useState('')
  const [error, setError] = useState('')
  const [voteError, setVoteError] = useState('')
  const load = async () => {
    setLoading(true)
    setError('')
    const params = new URLSearchParams()
    if (status) params.set('status', status)
    if (category) params.set('category', category)
    if (search) params.set('search', search)
    if (mine) params.set('mine', 'true')
    try { const { data } = await api.get(`/issues?${params}`); setIssues(data.issues) } catch (error) { setError(error.response?.data?.message || 'Unable to load issues') } finally { setLoading(false) }
  }
  useEffect(() => { load() }, [status, category])
  useEffect(() => { const timer = setTimeout(load, 300); return () => clearTimeout(timer) }, [search])
  const vote = async (issue) => {
    setVoteError('')
    try { await api.post(`/issues/${issue.id}/vote`); load() } catch (requestError) { setVoteError(requestError.response?.data?.message || 'Unable to update upvote') }
  }
  const hasFilters = Boolean(status || category || search.trim())
  const emptyText = mine
    ? (hasFilters ? 'No reports match your selected filters.' : 'You have not submitted any reports yet.')
    : 'No reports match your selected filters.'
  return <Shell><PageTitle title={mine ? 'My reports' : 'Explore issues'} subtitle={mine ? 'Track the progress of your submissions' : 'View and support issues in your community'} /><div className="mb-5 flex flex-col gap-3 sm:flex-row"><label className="relative flex-1"><Search className="absolute left-3 top-3 text-slate-400" size={18} /><input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search reports..." className="h-11 w-full rounded-xl border border-slate-200 bg-white pl-10 pr-3 outline-none dark:border-white/10 dark:bg-[#17211c]" /></label><select value={status} onChange={(e) => setStatus(e.target.value)} className="h-11 rounded-xl border border-slate-200 bg-white px-3 dark:border-white/10 dark:bg-[#17211c]"><option value="">All statuses</option>{statuses.map((value) => <option key={value}>{value}</option>)}</select><select value={category} onChange={(e) => setCategory(e.target.value)} className="h-11 rounded-xl border border-slate-200 bg-white px-3 dark:border-white/10 dark:bg-[#17211c]"><option value="">All categories</option>{categories.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></div>{voteError && <div className="mb-4 flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700"><AlertCircle size={17} />{voteError}</div>}{!mine && <div className="mb-5 h-80"><IssueMap issues={issues} /></div>}{loading ? <Loading /> : error ? <ErrorState message={error} retry={load} /> : <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{issues.map((issue) => <IssueCard key={issue.id} issue={issue} onVote={vote} />)}{issues.length === 0 && <Empty text={emptyText} />}</div>}</Shell>
}

function IssueDetails() {
  const { id } = useParams()
  const { user } = useAuth()
  const [data, setData] = useState(null)
  const [status, setStatus] = useState('')
  const [remarks, setRemarks] = useState('')
  const [message, setMessage] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [voteError, setVoteError] = useState('')
  const load = async () => {
    setLoading(true)
    setError('')
    try {
      const response = await api.get(`/issues/${id}`)
      setData(response.data)
      setStatus(response.data.issue.status)
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Unable to load issue details')
    } finally {
      setLoading(false)
    }
  }
  useEffect(() => { load() }, [id])
  if (loading) return <Shell><Loading /></Shell>
  if (error) return <Shell><ErrorState message={error} retry={load} /></Shell>
  if (!data) return <Shell><Empty text="Issue not found." /></Shell>
  const { issue, history } = data
  const update = async (event) => {
    event.preventDefault()
    try {
      const response = await api.patch(`/issues/${id}/status`, { status, remarks })
      setRemarks('')
      setMessage(response.data?.remarksSaved ? 'Remarks and status saved' : 'Status updated')
      load()
    } catch (updateError) { setMessage(updateError.response?.data?.message || 'Unable to update status') }
  }
  const vote = async () => {
    setVoteError('')
    try { await api.post(`/issues/${id}/vote`); load() } catch (requestError) { setVoteError(requestError.response?.data?.message || 'Unable to update upvote') }
  }
  const image = getIssueImageUrl(issue.image_url)
  return <Shell><PageTitle title={issue.title} subtitle={`Submitted ${new Date(issue.created_at).toLocaleString()} by ${issue.reporter_name}`} /><div className="grid gap-6 lg:grid-cols-[1.25fr_.75fr]"><div className="space-y-5"><div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white dark:border-white/10 dark:bg-[#17211c]">{image && <img src={image} alt="" className="max-h-[380px] w-full object-cover" />}<div className="p-5 sm:p-6">{voteError && <div className="mb-4 flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700"><AlertCircle size={17} />{voteError}</div>}<div className="mb-4 flex items-center justify-between"><StatusBadge status={issue.status} />{user?.role === 'citizen' && <button onClick={vote} className={`flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-bold ${issue.has_voted ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-100 dark:bg-white/5'}`}><ThumbsUp size={16} />{issue.vote_count || 0} votes</button>}</div><p className="leading-7 text-slate-600 dark:text-slate-300">{issue.description}</p><p className="mt-5 flex items-center gap-2 text-sm text-slate-500"><MapPin size={16} />{issue.address || 'Coordinates available on map'}</p></div></div><div className="rounded-2xl border border-slate-200/80 bg-white p-5 dark:border-white/10 dark:bg-[#17211c]"><h2 className="mb-5 font-bold">Status history</h2><div className="space-y-4">{history.map((item, index) => <div key={`${item.created_at}-${index}`} className="flex gap-3"><span className="mt-1 h-3 w-3 shrink-0 rounded-full bg-emerald-500" /><div><p className="text-sm font-bold"><span className="text-slate-500">{item.old_status}</span> → {item.new_status}</p><p className="mt-1 text-xs text-slate-500">{item.updated_by || 'System'} · {item.remarks || 'Status updated'} · {new Date(item.created_at).toLocaleString()}</p></div></div>)}</div></div></div><aside className="space-y-5"><div className="h-[300px] overflow-hidden rounded-2xl border border-slate-200/80 dark:border-white/10"><IssueMap position={{ lat: Number(issue.latitude), lng: Number(issue.longitude) }} /></div>{['authority', 'admin'].includes(user?.role) && <form onSubmit={update} className="rounded-2xl border border-slate-200/80 bg-white p-5 dark:border-white/10 dark:bg-[#17211c]"><h2 className="mb-4 font-bold">Update status</h2><label className="block text-sm font-semibold">Status<select value={status} onChange={(e) => setStatus(e.target.value)} className="mt-2 h-11 w-full rounded-xl border border-slate-200 px-3 dark:border-white/10 dark:bg-[#17211c]">{statuses.map((value) => <option key={value}>{value}</option>)}</select></label><label className="mt-4 block text-sm font-semibold">Remarks<textarea value={remarks} onChange={(e) => setRemarks(e.target.value)} rows={4} className="mt-2 w-full rounded-xl border border-slate-200 px-3 py-2 dark:border-white/10 dark:bg-white/5" /></label><button className="mt-4 h-11 w-full rounded-xl bg-emerald-600 font-bold text-white">Save update</button></form>}</aside></div>{message && <div className="fixed bottom-5 right-5 z-[9999] rounded-xl bg-[#17372b] px-4 py-3 text-sm font-semibold text-white">{message}</div>}</Shell>
}

function AuthorityDashboard() {
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const load = async () => {
    setLoading(true)
    setError('')
    try { const response = await api.get('/admin/dashboard'); setData(response.data) } catch (requestError) { setError(requestError.response?.data?.message || 'Unable to load authority dashboard') } finally { setLoading(false) }
  }
  useEffect(() => { load() }, [])
  if (loading) return <Shell><Loading /></Shell>
  if (error) return <Shell><ErrorState message={error} retry={load} /></Shell>
  if (!data) return <Shell><Empty text="No dashboard data is available." /></Shell>
  const stats = data.stats
  return <Shell><PageTitle title="Authority dashboard" subtitle="Review submissions and community response" /><div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4">{[
    ['Total complaints', stats.total, 'emerald'], ['New submissions', stats.submitted, 'sky'], ['Under review', stats.under_review, 'amber'],
    ['In progress', stats.in_progress, 'violet'], ['Resolved', stats.resolved, 'emerald'], ['Requires attention', stats.attention, 'amber'],
  ].map(([label, value, accent]) => <StatCard key={label} label={label} value={value} accent={accent} />)}</div><div className="mt-7 rounded-2xl border border-slate-200/80 bg-white dark:border-white/10 dark:bg-[#17211c]"><div className="flex items-center justify-between border-b border-slate-100 p-5 dark:border-white/10"><h2 className="font-bold">Recent complaints</h2><NavLink to="/authority/manage" className="text-sm font-bold text-emerald-700">Manage all</NavLink></div><div className="divide-y divide-slate-100 dark:divide-white/10">{data.recent.map((issue) => <NavLink key={issue.id} to={`/issues/${issue.id}`} className="flex items-center justify-between gap-4 p-5"><div><p className="font-bold">{issue.title}</p><p className="mt-1 text-xs text-slate-500">{issue.reporter_name} · {new Date(issue.created_at).toLocaleDateString()}</p></div><StatusBadge status={issue.status} /></NavLink>)}</div></div></Shell>
}

function AuthorityManage() {
  const { user } = useAuth()
  const [issues, setIssues] = useState([])
  const [status, setStatus] = useState('')
  const [category, setCategory] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const load = async () => {
    setLoading(true)
    setError('')
    const params = new URLSearchParams()
    if (status) params.set('status', status)
    if (category) params.set('category', category)
    try { const { data } = await api.get(`/admin/issues?${params}`); setIssues(data.issues) } catch (requestError) { setError(requestError.response?.data?.message || 'Unable to load issues') } finally { setLoading(false) }
  }
  useEffect(() => { load() }, [status, category])
  const deleteIssue = async (issue) => {
    if (!window.confirm(`Move "${issue.title}" to deleted issues?`)) return
    setError('')
    setMessage('')
    try {
      await api.delete(`/admin/issues/${issue.id}`)
      setMessage('Issue moved to Deleted Issues')
      load()
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Unable to delete issue')
    }
  }
  return <Shell><PageTitle title="Manage issues" subtitle="Filter and update civic reports" /><div className="mb-5 flex flex-col gap-3 sm:flex-row"><select value={status} onChange={(e) => setStatus(e.target.value)} className="h-11 rounded-xl border border-slate-200 bg-white px-3 dark:border-white/10 dark:bg-[#17211c]"><option value="">All statuses</option>{statuses.map((value) => <option key={value}>{value}</option>)}</select><select value={category} onChange={(e) => setCategory(e.target.value)} className="h-11 rounded-xl border border-slate-200 bg-white px-3 dark:border-white/10 dark:bg-[#17211c]"><option value="">All categories</option>{categories.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></div>{message && <div className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm font-semibold text-emerald-700">{message}</div>}{loading ? <Loading /> : error ? <ErrorState message={error} retry={load} /> : <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white dark:border-white/10 dark:bg-[#17211c]"><div className="divide-y divide-slate-100 dark:divide-white/10">{issues.map((issue) => <div key={issue.id} className="flex items-center justify-between gap-4 p-5"><NavLink to={`/issues/${issue.id}`} className="min-w-0 flex-1"><p className="font-bold">{issue.title}</p><p className="mt-1 text-xs text-slate-500">{issue.address || 'Location provided'} · {issue.vote_count || 0} votes</p></NavLink><div className="flex items-center gap-2"><StatusBadge status={issue.status} />{user?.role === 'admin' && <button onClick={() => deleteIssue(issue)} className="rounded-lg border border-red-300 px-3 py-2 text-xs font-bold text-red-700">Delete</button>}</div></div>)}{issues.length === 0 && <Empty text="No issues match these filters." />}</div></div>}</Shell>
}

function AdminDashboard() {
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const load = async () => {
    setLoading(true)
    setError('')
    try { const response = await api.get('/admin/dashboard'); setData(response.data) } catch (requestError) { setError(requestError.response?.data?.message || 'Unable to load admin dashboard') } finally { setLoading(false) }
  }
  useEffect(() => { load() }, [])
  if (loading) return <Shell><Loading /></Shell>
  if (error) return <Shell><ErrorState message={error} retry={load} /></Shell>
  if (!data) return <Shell><Empty text="No dashboard data is available." /></Shell>
  const stats = data.stats
  return <Shell><PageTitle title="Admin dashboard" subtitle="Manage civic complaints and authority access" /><div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4">{[
    ['Total complaints', stats.total, 'emerald'], ['New submissions', stats.submitted, 'sky'], ['Under review', stats.under_review, 'amber'],
    ['In progress', stats.in_progress, 'violet'], ['Resolved', stats.resolved, 'emerald'], ['Requires attention', stats.attention, 'amber'],
  ].map(([label, value, accent]) => <StatCard key={label} label={label} value={value} accent={accent} />)}</div><div className="mt-7 flex flex-wrap gap-3"><NavLink to="/admin/manage" className="rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-bold text-white">Manage Issues</NavLink><NavLink to="/admin/users" className="rounded-xl border border-emerald-600 px-4 py-2.5 text-sm font-bold text-emerald-700">Manage Authorities</NavLink></div></Shell>
}

function ManageAuthorities() {
  const { user } = useAuth()
  const [users, setUsers] = useState([])
  const [search, setSearch] = useState('')
  const [role, setRole] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const load = async () => {
    setLoading(true)
    setError('')
    const params = new URLSearchParams()
    if (search.trim()) params.set('search', search.trim())
    if (role) params.set('role', role)
    try { const { data } = await api.get(`/admin/users?${params}`); setUsers(data.users) } catch (requestError) { setError(requestError.response?.data?.message || 'Unable to load users') } finally { setLoading(false) }
  }
  useEffect(() => { load() }, [role])
  useEffect(() => { const timer = setTimeout(load, 300); return () => clearTimeout(timer) }, [search])
  const changeRole = async (target, nextRole) => {
    const action = nextRole === 'authority' ? 'promote this user to authority' : 'revoke authority from this user'
    if (!window.confirm(`Are you sure you want to ${action}?`)) return
    setError('')
    setMessage('')
    try {
      const response = await api.patch(`/admin/users/${target.id}/role`, { role: nextRole })
      setMessage(response.data.role === 'authority' ? 'User promoted to authority' : 'Authority access revoked')
      load()
    } catch (requestError) { setError(requestError.response?.data?.message || 'Unable to change user role') }
  }
  return <Shell><PageTitle title="Manage Authorities" subtitle="Promote citizens and revoke authority access" /><div className="mb-5 flex flex-col gap-3 sm:flex-row"><label className="relative flex-1"><Search className="absolute left-3 top-3 text-slate-400" size={18} /><input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search name or email..." className="h-11 w-full rounded-xl border border-slate-200 bg-white pl-10 pr-3 outline-none dark:border-white/10 dark:bg-[#17211c]" /></label><select value={role} onChange={(e) => setRole(e.target.value)} className="h-11 rounded-xl border border-slate-200 bg-white px-3 dark:border-white/10 dark:bg-[#17211c]"><option value="">All roles</option><option value="citizen">Citizen</option><option value="authority">Authority</option><option value="admin">Admin</option></select></div>{message && <div className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm font-semibold text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950/30">{message}</div>}{loading ? <Loading /> : error ? <ErrorState message={error} retry={load} /> : <div className="overflow-x-auto rounded-2xl border border-slate-200/80 bg-white dark:border-white/10 dark:bg-[#17211c]"><table className="w-full min-w-[700px] text-left"><thead className="border-b border-slate-100 text-xs uppercase text-slate-500 dark:border-white/10"><tr><th className="px-5 py-4">Name</th><th className="px-5 py-4">Email</th><th className="px-5 py-4">Role</th><th className="px-5 py-4">Registered</th><th className="px-5 py-4 text-right">Action</th></tr></thead><tbody className="divide-y divide-slate-100 dark:divide-white/10">{users.map((target) => <tr key={target.id}><td className="px-5 py-4 font-semibold">{target.name}</td><td className="px-5 py-4 text-sm text-slate-500">{target.email}</td><td className="px-5 py-4"><RoleBadge role={target.role} /></td><td className="px-5 py-4 text-sm text-slate-500">{new Date(target.created_at).toLocaleDateString()}</td><td className="px-5 py-4 text-right">{target.role !== 'admin' && target.id !== user.id && (target.role === 'citizen' ? <button onClick={() => changeRole(target, 'authority')} className="rounded-lg bg-emerald-600 px-3 py-2 text-xs font-bold text-white">Promote to Authority</button> : <button onClick={() => changeRole(target, 'citizen')} className="rounded-lg border border-red-300 px-3 py-2 text-xs font-bold text-red-700">Revoke Authority</button>)}</td></tr>)}</tbody></table>{users.length === 0 && <Empty text="No users match these filters." />}</div>}</Shell>
}

function AdminTrash() {
  const [issues, setIssues] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const load = async () => {
    setLoading(true)
    setError('')
    try { const { data } = await api.get('/admin/issues/deleted'); setIssues(data.issues) } catch (requestError) { setError(requestError.response?.data?.message || 'Unable to load deleted issues') } finally { setLoading(false) }
  }
  useEffect(() => { load() }, [])
  const restoreIssue = async (issue) => {
    if (!window.confirm(`Restore "${issue.title}"?`)) return
    setError('')
    setMessage('')
    try {
      await api.patch(`/admin/issues/${issue.id}/restore`)
      setMessage('Issue restored')
      load()
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Unable to restore issue')
    }
  }
  return <Shell><PageTitle title="Deleted Issues" subtitle="Restore soft-deleted civic reports" />{message && <div className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm font-semibold text-emerald-700">{message}</div>}{loading ? <Loading /> : error ? <ErrorState message={error} retry={load} /> : <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white dark:border-white/10 dark:bg-[#17211c]"><div className="divide-y divide-slate-100 dark:divide-white/10">{issues.map((issue) => <div key={issue.id} className="flex items-center justify-between gap-4 p-5"><div className="min-w-0"><p className="font-bold">{issue.title}</p><p className="mt-1 text-xs text-slate-500">Deleted {new Date(issue.deleted_at).toLocaleString()} by {issue.deleted_by_name || 'Admin'} · {issue.reporter_name}</p></div><div className="flex items-center gap-2"><StatusBadge status={issue.status} /><button onClick={() => restoreIssue(issue)} className="rounded-lg bg-emerald-600 px-3 py-2 text-xs font-bold text-white">Restore</button></div></div>)}{issues.length === 0 && <Empty text="The deleted issues list is empty." />}</div></div>}</Shell>
}

function RootRedirect() {
  const { user } = useAuth()
  if (!user) return <Navigate to="/login" replace />
  if (user.role === 'admin') return <Navigate to="/admin" replace />
  if (user.role === 'authority') return <Navigate to="/authority" replace />
  return <Navigate to="/dashboard" replace />
}

export default function AppShell() {
  return <AuthProvider><BrowserRouter><UnauthorizedRedirect /><Routes>
    <Route path="/login" element={<AuthPage />} />
    <Route path="/register" element={<AuthPage register />} />
    <Route path="/" element={<RootRedirect />} />
    <Route path="/dashboard" element={<Protected role="citizen"><Dashboard /></Protected>} />
    <Route path="/explore" element={<Protected><IssuesPage /></Protected>} />
    <Route path="/report" element={<Protected role="citizen"><ReportIssue /></Protected>} />
    <Route path="/my-reports" element={<Protected role="citizen"><IssuesPage mine /></Protected>} />
    <Route path="/issues/:id" element={<Protected><IssueDetails /></Protected>} />
    <Route path="/authority" element={<Protected role="authority"><AuthorityDashboard /></Protected>} />
    <Route path="/authority/manage" element={<Protected role="authority"><AuthorityManage /></Protected>} />
    <Route path="/admin" element={<Protected role="admin"><AdminDashboard /></Protected>} />
    <Route path="/admin/manage" element={<Protected role="admin"><AuthorityManage /></Protected>} />
    <Route path="/admin/trash" element={<Protected role="admin"><AdminTrash /></Protected>} />
    <Route path="/admin/users" element={<Protected role="admin"><ManageAuthorities /></Protected>} />
    <Route path="*" element={<RootRedirect />} />
  </Routes></BrowserRouter></AuthProvider>
}
