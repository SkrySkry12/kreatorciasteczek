'use client'

import { useState, useEffect, useCallback } from 'react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { ORDER_STATUSES, DEFAULT_MOLDS, moldLabel, type MoldShape } from '@/lib/constants'
import { toast } from 'sonner'
import { signOut } from 'next-auth/react'
import {
  Package, LogOut, Download, Eye, RefreshCw, BarChart3, Tag, Settings as SettingsIcon,
  TrendingUp, ShoppingBag, Wallet, Boxes, Plus, Trash2, Save, Mail, Shapes, ShieldCheck,
  AlertTriangle, CheckCircle2,
} from 'lucide-react'
import { SafeDate } from '@/components/safe-format'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'

interface Order {
  id: string
  orderNumber: string
  customerName: string
  customerEmail: string
  customerPhone: string
  companyName: string | null
  street: string
  city: string
  postalCode: string
  quantity: number
  moldShape?: string
  moldSurcharge?: number
  stickerColor?: string | null
  previewCloudPath?: string | null
  totalPrice: number
  notes: string | null
  logoFileName: string
  status: string
  createdAt: string
}

interface Stats {
  totalOrders: number
  totalRevenue: number
  totalQuantity: number
  avgOrderValue: number
  ordersLast30: number
  revenueLast30: number
  statusCounts: Record<string, number>
  moldCounts?: Record<string, { count: number; surcharge: number }>
  contactCount: number
  recent: { id: string; orderNumber: string; customerName: string; totalPrice: number; status: string; createdAt: string }[]
  monthly: { label: string; revenue: number; count: number }[]
}

interface Tier {
  id?: string
  quantity: number | string
  price: number | string
  active: boolean
}

const fmtPln = (n: number) =>
  new Intl.NumberFormat('pl-PL', { maximumFractionDigits: 0 }).format(Math.round(n || 0))

// Pola ustawień pogrupowane do edycji
const SETTING_GROUPS: { title: string; hint?: string; fields: { key: string; label: string; placeholder?: string }[] }[] = [
  {
    title: 'Dane firmy (administrator danych osobowych)',
    hint: 'Te dane pojawiają się w Polityce prywatności i Regulaminie jako administrator danych oraz sprzedawca. Uzupełnij, gdy zdecydujesz o formie działalności (spółka / działalność / piekarnia).',
    fields: [
      { key: 'legalName', label: 'Nazwa / firma' },
      { key: 'legalForm', label: 'Forma prawna', placeholder: 'np. jednoosobowa działalność gospodarcza' },
      { key: 'nip', label: 'NIP' },
      { key: 'regon', label: 'REGON (opcjonalnie)' },
      { key: 'legalAddress', label: 'Adres siedziby' },
    ],
  },
  {
    title: 'Dane kontaktowe (widoczne na stronie)',
    fields: [
      { key: 'contactEmail', label: 'E-mail kontaktowy' },
      { key: 'contactPhone', label: 'Telefon' },
    ],
  },
  {
    title: 'Ustawienia zamówień',
    fields: [
      { key: 'ownerOrderEmail', label: 'E-mail do powiadomień o zamówieniach' },
      { key: 'deliveryTime', label: 'Czas realizacji' },
    ],
  },
]

export function AdminDashboard() {
  // --- Orders ---
  const [orders, setOrders] = useState<Order[]>([])
  const [loading, setLoading] = useState(true)
  const [statusFilter, setStatusFilter] = useState('ALL')
  const [search, setSearch] = useState('')
  const [sortNewest, setSortNewest] = useState(true)
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null)
  const [detailOpen, setDetailOpen] = useState(false)
  const [logoPreviewUrl, setLogoPreviewUrl] = useState<string | null>(null)
  const [cookiePreviewUrl, setCookiePreviewUrl] = useState<string | null>(null)

  // --- Stats ---
  const [stats, setStats] = useState<Stats | null>(null)
  const [statsLoading, setStatsLoading] = useState(true)

  // --- Pricing ---
  const [tiers, setTiers] = useState<Tier[]>([])
  const [pricingLoading, setPricingLoading] = useState(true)
  const [savingPricing, setSavingPricing] = useState(false)

  // --- Settings ---
  const [settings, setSettings] = useState<Record<string, string>>({})
  const [settingsLoading, setSettingsLoading] = useState(true)
  const [savingSettings, setSavingSettings] = useState(false)
  const [savingMolds, setSavingMolds] = useState(false)

  const fetchOrders = useCallback(async () => {
    setLoading(true)
    try {
      const params = statusFilter !== 'ALL' ? `?status=${statusFilter}` : ''
      const res = await fetch(`/api/orders${params}`)
      if (!res.ok) throw new Error('Failed to fetch')
      const data = await res.json()
      setOrders(data?.orders ?? [])
    } catch (err: any) {
      console.error(err)
      toast.error('Nie udało się pobrać zamówień.')
    } finally {
      setLoading(false)
    }
  }, [statusFilter])

  const fetchStats = useCallback(async () => {
    setStatsLoading(true)
    try {
      const res = await fetch('/api/admin/stats')
      if (!res.ok) throw new Error('Failed')
      setStats(await res.json())
    } catch (err: any) {
      console.error(err)
    } finally {
      setStatsLoading(false)
    }
  }, [])

  const fetchPricing = useCallback(async () => {
    setPricingLoading(true)
    try {
      const res = await fetch('/api/admin/pricing')
      if (!res.ok) throw new Error('Failed')
      const data = await res.json()
      setTiers((data?.tiers ?? []).map((t: any) => ({ id: t.id, quantity: t.quantity, price: t.price, active: t.active })))
    } catch (err: any) {
      console.error(err)
      toast.error('Nie udało się pobrać cennika.')
    } finally {
      setPricingLoading(false)
    }
  }, [])

  const fetchSettings = useCallback(async () => {
    setSettingsLoading(true)
    try {
      const res = await fetch('/api/admin/settings')
      if (!res.ok) throw new Error('Failed')
      const data = await res.json()
      setSettings(data?.settings ?? {})
    } catch (err: any) {
      console.error(err)
      toast.error('Nie udało się pobrać ustawień.')
    } finally {
      setSettingsLoading(false)
    }
  }, [])

  useEffect(() => { fetchOrders() }, [fetchOrders])
  useEffect(() => { fetchStats(); fetchPricing(); fetchSettings() }, [fetchStats, fetchPricing, fetchSettings])

  const updateStatus = async (orderId: string, newStatus: string) => {
    try {
      const res = await fetch(`/api/orders/${orderId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: newStatus }),
      })
      if (!res.ok) throw new Error('Failed')
      toast.success('Status zaktualizowany')
      fetchOrders()
      fetchStats()
    } catch (err: any) {
      console.error(err)
      toast.error('Nie udało się zmienić statusu.')
    }
  }

  const downloadLogo = async (orderId: string, fileName: string) => {
    try {
      const res = await fetch(`/api/orders/${orderId}/logo-url`)
      if (!res.ok) throw new Error('Failed')
      const { url } = await res.json()
      const a = document.createElement('a')
      a.href = url
      a.download = fileName
      a.click()
    } catch (err: any) {
      console.error(err)
      toast.error('Nie udało się pobrać logo.')
    }
  }

  const statusBadge = (status: string) => {
    const cls = status === 'NEW'
      ? 'bg-amber-100 text-amber-900 border-amber-300'
      : status === 'IN_PROGRESS'
        ? 'bg-blue-100 text-blue-900 border-blue-300'
        : 'bg-emerald-100 text-emerald-900 border-emerald-300'
    return <Badge variant="outline" className={cls}>{ORDER_STATUSES[status] ?? status}</Badge>
  }

  const visibleOrders = orders
    .filter((o) => {
      const q = search.trim().toLowerCase()
      if (!q) return true
      return [o.orderNumber, o.customerName, o.customerEmail, o.companyName ?? '', o.city]
        .some((v) => v.toLowerCase().includes(q))
    })
    .sort((a, b) => sortNewest
      ? +new Date(b.createdAt) - +new Date(a.createdAt)
      : +new Date(a.createdAt) - +new Date(b.createdAt))

  const exportCsv = () => {
    const head = ['Nr','Klient','Firma','Email','Telefon','Miasto','Ilosc','Foremka','Kwota zl','Status','Data']
    const rows = visibleOrders.map((o) => [o.orderNumber,o.customerName,o.companyName??'',o.customerEmail,o.customerPhone,o.city,o.quantity,moldLabel(o.moldShape),o.totalPrice,ORDER_STATUSES[o.status]??o.status,new Date(o.createdAt).toLocaleDateString('pl-PL')])
    const csv = '\ufeff' + [head,...rows].map((r)=>r.map((c)=>`"${String(c).split('"').join('""')}"`).join(';')).join('\n')
    const a=document.createElement('a')
    a.href=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}))
    a.download='zamowienia-ciachokreator.csv'; a.click(); URL.revokeObjectURL(a.href)
  }

  const openDetail = async (order: Order) => {
    setSelectedOrder(order)
    setDetailOpen(true)
    setLogoPreviewUrl(null)
    setCookiePreviewUrl(null)
    // Podgląd piernika z kreatora 3D (PNG wygenerowany w przeglądarce klienta).
    if (order.previewCloudPath) {
      try {
        const res = await fetch(`/api/orders/${order.id}/logo-url?file=preview`)
        if (res.ok) {
          const { url } = await res.json()
          setCookiePreviewUrl(url ?? null)
        }
      } catch {}
    }
    // Podgląd logo (tylko obrazy rastrowe pokazuje <img>; PDF/AI/EPS
    // pozostają do pobrania przyciskiem — serwer serwuje je jako załącznik).
    if (/\.(png|jpe?g)$/i.test(order.logoFileName || '')) {
      try {
        const res = await fetch(`/api/orders/${order.id}/logo-url`)
        if (res.ok) {
          const { url } = await res.json()
          setLogoPreviewUrl(url ?? null)
        }
      } catch {}
    }
  }

  // --- Pricing handlers ---
  const updateTier = (idx: number, field: keyof Tier, value: any) => {
    setTiers((prev) => prev.map((t, i) => (i === idx ? { ...t, [field]: value } : t)))
  }
  const addTier = () => setTiers((prev) => [...prev, { quantity: '', price: '', active: true }])
  const removeTier = (idx: number) => setTiers((prev) => prev.filter((_, i) => i !== idx))

  const savePricing = async () => {
    setSavingPricing(true)
    try {
      const payload = tiers.map((t) => ({
        quantity: Math.round(Number(t.quantity)),
        price: Number(t.price),
        active: t.active,
      }))
      const res = await fetch('/api/admin/pricing', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ tiers: payload }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data?.error || 'Failed')
      setTiers((data?.tiers ?? []).map((t: any) => ({ id: t.id, quantity: t.quantity, price: t.price, active: t.active })))
      toast.success('Cennik zapisany')
    } catch (err: any) {
      console.error(err)
      toast.error(err?.message || 'Nie udało się zapisać cennika.')
    } finally {
      setSavingPricing(false)
    }
  }

  const saveSettings = async () => {
    setSavingSettings(true)
    try {
      const res = await fetch('/api/admin/settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ settings }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data?.error || 'Failed')
      setSettings(data?.settings ?? settings)
      toast.success('Ustawienia zapisane')
    } catch (err: any) {
      console.error(err)
      toast.error(err?.message || 'Nie udało się zapisać ustawień.')
    } finally {
      setSavingSettings(false)
    }
  }

  // --- Foremki (z ustawień, klucz "molds") ---
  const molds: MoldShape[] = (() => {
    try {
      const parsed = settings.molds ? JSON.parse(settings.molds) : null
      if (Array.isArray(parsed) && parsed.length > 0) {
        return DEFAULT_MOLDS.map((def) => {
          const saved = parsed.find((m: any) => m?.id === def.id)
          return saved
            ? { ...def, enabled: def.id === 'kolo' ? true : saved.enabled !== false, surcharge: def.id === 'kolo' ? 0 : Number(saved.surcharge) || 0 }
            : def
        })
      }
    } catch {}
    return DEFAULT_MOLDS
  })()

  const updateMold = (id: string, patch: Partial<MoldShape>) => {
    const next = molds.map((m) => (m.id === id ? { ...m, ...patch } : m))
    setSettings((prev) => ({ ...prev, molds: JSON.stringify(next) }))
  }

  const saveMolds = async () => {
    setSavingMolds(true)
    try {
      const res = await fetch('/api/admin/settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ settings: { molds: JSON.stringify(molds) } }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data?.error || 'Failed')
      setSettings(data?.settings ?? settings)
      toast.success('Foremki zapisane')
    } catch (err: any) {
      console.error(err)
      toast.error(err?.message || 'Nie udało się zapisać foremek.')
    } finally {
      setSavingMolds(false)
    }
  }

  const maxMonthly = Math.max(1, ...(stats?.monthly ?? []).map((m) => m.revenue))

  return (
    <div>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="font-display text-2xl font-bold tracking-tight">Panel administratora</h1>
          <p className="text-sm text-muted-foreground">Zamówienia, statystyki, cennik i ustawienia sklepu</p>
        </div>
        <Button variant="ghost" size="sm" onClick={() => signOut({ redirectTo: '/' })}>
          <LogOut className="mr-2 h-4 w-4" /> Wyloguj
        </Button>
      </div>

      <Tabs defaultValue="stats" className="mt-6">
        <TabsList className="flex h-auto w-full flex-wrap justify-start gap-1 p-1 sm:w-auto">
          <TabsTrigger value="stats"><BarChart3 className="mr-1.5 h-4 w-4" />Statystyki</TabsTrigger>
          <TabsTrigger value="orders"><Package className="mr-1.5 h-4 w-4" />Zamówienia</TabsTrigger>
          <TabsTrigger value="pricing"><Tag className="mr-1.5 h-4 w-4" />Cennik</TabsTrigger>
          <TabsTrigger value="molds"><Shapes className="mr-1.5 h-4 w-4" />Foremki</TabsTrigger>
          <TabsTrigger value="settings"><SettingsIcon className="mr-1.5 h-4 w-4" />Ustawienia</TabsTrigger>
          <TabsTrigger value="security"><ShieldCheck className="mr-1.5 h-4 w-4" />Bezpieczeństwo</TabsTrigger>
        </TabsList>

        {/* === STATYSTYKI === */}
        <TabsContent value="stats" className="mt-6 space-y-6">
          {statsLoading ? (
            <div className="flex justify-center py-12"><div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" /></div>
          ) : stats ? (
            <>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <StatCard icon={ShoppingBag} label="Zamówienia" value={String(stats.totalOrders)} sub={`${stats.ordersLast30} w ostatnich 30 dniach`} />
                <StatCard icon={Wallet} label="Przychód łącznie" value={`${fmtPln(stats.totalRevenue)} zł`} sub={`${fmtPln(stats.revenueLast30)} zł w 30 dni`} />
                <StatCard icon={TrendingUp} label="Średnia wartość" value={`${fmtPln(stats.avgOrderValue)} zł`} sub="na zamówienie" />
                <StatCard icon={Boxes} label="Sprzedane sztuki" value={fmtPln(stats.totalQuantity)} sub="pierników łącznie" />
              </div>

              <div className="grid gap-6 lg:grid-cols-3">
                <Card className="border-0 shadow-[var(--shadow-md)] lg:col-span-2">
                  <CardHeader><CardTitle className="font-display text-lg">Przychód — ostatnie 6 miesięcy</CardTitle></CardHeader>
                  <CardContent>
                    <div className="flex h-52 items-end gap-3">
                      {stats.monthly.map((m) => (
                        <div key={m.label} className="flex flex-1 flex-col items-center gap-2">
                          <div className="flex w-full flex-1 items-end">
                            <div
                              className="w-full rounded-t-md bg-gradient-to-t from-primary/60 to-primary transition-all"
                              style={{ height: `${Math.max(4, (m.revenue / maxMonthly) * 100)}%` }}
                              title={`${fmtPln(m.revenue)} zł • ${m.count} zam.`}
                            />
                          </div>
                          <span className="text-xs font-medium text-muted-foreground">{m.label}</span>
                        </div>
                      ))}
                    </div>
                  </CardContent>
                </Card>

                <Card className="border-0 shadow-[var(--shadow-md)]">
                  <CardHeader><CardTitle className="font-display text-lg">Statusy zamówień</CardTitle></CardHeader>
                  <CardContent className="space-y-3">
                    {Object.entries(ORDER_STATUSES).map(([key, label]) => (
                      <div key={key} className="flex items-center justify-between">
                        <span className="text-sm text-muted-foreground">{label}</span>
                        <Badge variant={key === 'NEW' ? 'default' : key === 'IN_PROGRESS' ? 'secondary' : 'outline'}>
                          {stats.statusCounts?.[key] ?? 0}
                        </Badge>
                      </div>
                    ))}
                    <div className="flex items-center justify-between border-t pt-3">
                      <span className="flex items-center gap-1.5 text-sm text-muted-foreground"><Mail className="h-4 w-4" />Wiadomości kontaktowe</span>
                      <Badge variant="outline">{stats.contactCount}</Badge>
                    </div>
                  </CardContent>
                </Card>
              </div>

              <Card className="border-0 shadow-[var(--shadow-md)]">
                <CardHeader><CardTitle className="font-display text-lg">Ostatnie zamówienia</CardTitle></CardHeader>
                <CardContent>
                  {stats.recent.length === 0 ? (
                    <p className="py-4 text-center text-sm text-muted-foreground">Brak zamówień</p>
                  ) : (
                    <div className="divide-y">
                      {stats.recent.map((o) => (
                        <div key={o.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                          <div>
                            <span className="font-mono text-xs text-muted-foreground">{o.orderNumber}</span>
                            <div className="text-sm font-medium">{o.customerName}</div>
                          </div>
                          <div className="flex items-center gap-3">
                            {statusBadge(o.status)}
                            <span className="font-semibold">{o.totalPrice} zł</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            </>
          ) : (
            <p className="py-12 text-center text-muted-foreground">Nie udało się wczytać statystyk.</p>
          )}
        </TabsContent>

        {/* === ZAMÓWIENIA === */}
        <TabsContent value="orders" className="mt-6">
          <Card className="border-0 shadow-[var(--shadow-md)]">
            <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <CardTitle className="flex items-center gap-2 font-display">
                <Package className="h-5 w-5 text-primary" />
                Zamówienia ({visibleOrders.length})
              </CardTitle>
              <div className="flex flex-wrap items-center gap-2">
                <Input value={search} onChange={(e)=>setSearch(e.target.value)} placeholder="Szukaj: klient, nr, miasto…" className="w-full sm:w-56" />
                <Button variant="outline" size="sm" onClick={()=>setSortNewest(!sortNewest)}>{sortNewest?'Najnowsze':'Najstarsze'}</Button>
                <Button variant="outline" size="sm" onClick={exportCsv}><Download className="mr-1.5 h-4 w-4" />CSV</Button>
                <Select value={statusFilter} onValueChange={setStatusFilter}>
                  <SelectTrigger className="w-[160px]"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="ALL">Wszystkie</SelectItem>
                    {Object.entries(ORDER_STATUSES).map(([key, label]) => (
                      <SelectItem key={key} value={key}>{label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Button variant="outline" size="icon" onClick={fetchOrders}><RefreshCw className="h-4 w-4" /></Button>
              </div>
            </CardHeader>
            <CardContent>
              <div className="mb-4 flex flex-wrap gap-2">
                <button onClick={()=>setStatusFilter('ALL')} className={`rounded-full border px-3 py-1 text-xs font-medium ${statusFilter==='ALL'?'bg-primary text-primary-foreground':'bg-background'}`}>Wszystkie</button>
                {Object.entries(ORDER_STATUSES).map(([k,l])=>(
                  <button key={k} onClick={()=>setStatusFilter(k)} className={`rounded-full border px-3 py-1 text-xs font-medium ${statusFilter===k?'bg-primary text-primary-foreground':'bg-background'}`}>{l}: {stats?.statusCounts?.[k] ?? 0}</button>
                ))}
              </div>
              {loading ? (
                <div className="flex justify-center py-8"><div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" /></div>
              ) : visibleOrders.length === 0 ? (
                <p className="py-8 text-center text-muted-foreground">Brak zamówień</p>
              ) : (
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Nr</TableHead>
                        <TableHead>Klient</TableHead>
                        <TableHead>Ilość</TableHead>
                        <TableHead>Foremka</TableHead>
                        <TableHead>Kwota</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead>Data</TableHead>
                        <TableHead>Akcje</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {visibleOrders.map((order: Order) => (
                        <TableRow key={order?.id}>
                          <TableCell className="font-mono text-xs">{order?.orderNumber}</TableCell>
                          <TableCell>
                            <div className="max-w-[180px] truncate font-medium">{order?.customerName}</div>
                            <div className="max-w-[180px] truncate text-xs text-muted-foreground">{order?.companyName || order?.customerEmail}</div>
                          </TableCell>
                          <TableCell>{order?.quantity} szt.</TableCell>
                          <TableCell>
                            <Badge variant={order?.moldShape && order.moldShape !== 'kolo' ? 'secondary' : 'outline'}>
                              {moldLabel(order?.moldShape)}
                            </Badge>
                          </TableCell>
                          <TableCell className="font-semibold">{order?.totalPrice} zł</TableCell>
                          <TableCell>
                            <Select value={order.status} onValueChange={(v)=>updateStatus(order.id,v)}>
                              <SelectTrigger className="h-8 w-[130px]"><SelectValue /></SelectTrigger>
                              <SelectContent>{Object.entries(ORDER_STATUSES).map(([k,l])=>(<SelectItem key={k} value={k}>{l}</SelectItem>))}</SelectContent>
                            </Select>
                          </TableCell>
                          <TableCell className="text-sm"><SafeDate date={order?.createdAt} options={{ dateStyle: 'short' }} /></TableCell>
                          <TableCell>
                            <div className="flex gap-1">
                              <Button variant="ghost" size="icon-sm" onClick={() => openDetail(order)} title="Szczegóły"><Eye className="h-4 w-4" /></Button>
                              <Button variant="ghost" size="icon-sm" onClick={() => downloadLogo(order?.id, order?.logoFileName)} title="Pobierz logo"><Download className="h-4 w-4" /></Button>
                            </div>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* === CENNIK === */}
        <TabsContent value="pricing" className="mt-6">
          <Card className="border-0 shadow-[var(--shadow-md)]">
            <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2">
              <CardTitle className="flex items-center gap-2 font-display"><Tag className="h-5 w-5 text-primary" />Cennik</CardTitle>
              <Button onClick={savePricing} disabled={savingPricing} size="sm">
                <Save className="mr-2 h-4 w-4" />{savingPricing ? 'Zapisywanie…' : 'Zapisz cennik'}
              </Button>
            </CardHeader>
            <CardContent>
              <p className="mb-4 text-sm text-muted-foreground">
                Ustaw warianty ilościowe i ceny brutto (zł). Minimalna ilość to 100 szt. Nieaktywne warianty nie pojawią się w formularzu zamówienia.
              </p>
              {pricingLoading ? (
                <div className="flex justify-center py-8"><div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" /></div>
              ) : (
                <div className="space-y-3">
                  <div className="hidden grid-cols-[1fr_1fr_auto_auto] items-center gap-3 px-1 text-xs font-medium text-muted-foreground sm:grid">
                    <span>Ilość (szt.)</span><span>Cena (zł)</span><span>Aktywny</span><span></span>
                  </div>
                  {tiers.map((t, idx) => (
                    <div key={idx} className="grid grid-cols-2 items-center gap-3 rounded-lg border p-3 sm:grid-cols-[1fr_1fr_auto_auto]">
                      <div>
                        <Label className="sm:hidden">Ilość</Label>
                        <Input type="number" min={100} value={t.quantity} onChange={(e) => updateTier(idx, 'quantity', e.target.value)} placeholder="np. 100" />
                      </div>
                      <div>
                        <Label className="sm:hidden">Cena (zł)</Label>
                        <Input type="number" min={1} value={t.price} onChange={(e) => updateTier(idx, 'price', e.target.value)} placeholder="np. 149" />
                      </div>
                      <div className="flex items-center gap-2">
                        <Switch checked={t.active} onCheckedChange={(v) => updateTier(idx, 'active', v)} />
                        <span className="text-xs text-muted-foreground sm:hidden">Aktywny</span>
                      </div>
                      <Button variant="ghost" size="icon-sm" onClick={() => removeTier(idx)} title="Usuń"><Trash2 className="h-4 w-4 text-destructive" /></Button>
                    </div>
                  ))}
                  <Button variant="outline" size="sm" onClick={addTier}><Plus className="mr-2 h-4 w-4" />Dodaj wariant</Button>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* === USTAWIENIA === */}
        <TabsContent value="settings" className="mt-6">
          <Card className="border-0 shadow-[var(--shadow-md)]">
            <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2">
              <CardTitle className="flex items-center gap-2 font-display"><SettingsIcon className="h-5 w-5 text-primary" />Ustawienia</CardTitle>
              <Button onClick={saveSettings} disabled={savingSettings} size="sm">
                <Save className="mr-2 h-4 w-4" />{savingSettings ? 'Zapisywanie…' : 'Zapisz ustawienia'}
              </Button>
            </CardHeader>
            <CardContent>
              {settingsLoading ? (
                <div className="flex justify-center py-8"><div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" /></div>
              ) : (
                <div className="space-y-8">
                  {SETTING_GROUPS.map((group) => (
                    <div key={group.title}>
                      <h3 className="font-display text-base font-semibold">{group.title}</h3>
                      {group.hint && <p className="mt-1 text-sm text-muted-foreground">{group.hint}</p>}
                      <div className="mt-4 grid gap-4 sm:grid-cols-2">
                        {group.fields.map((f) => (
                          <div key={f.key}>
                            <Label htmlFor={f.key}>{f.label}</Label>
                            <Input
                              id={f.key}
                              className="mt-1.5"
                              value={settings[f.key] ?? ''}
                              placeholder={f.placeholder}
                              onChange={(e) => setSettings((prev) => ({ ...prev, [f.key]: e.target.value }))}
                            />
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* === FOREMKI === */}
        <TabsContent value="molds" className="mt-6">
          <Card className="border-0 shadow-[var(--shadow-md)]">
            <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2">
              <CardTitle className="flex items-center gap-2 font-display"><Shapes className="h-5 w-5 text-primary" />Foremki tematyczne</CardTitle>
              <Button onClick={saveMolds} disabled={savingMolds} size="sm">
                <Save className="mr-2 h-4 w-4" />{savingMolds ? 'Zapisywanie…' : 'Zapisz foremki'}
              </Button>
            </CardHeader>
            <CardContent>
              <p className="mb-4 text-sm text-muted-foreground">
                Kształty pierników dostępne w konfiguratorze zamówienia. Dopłata doliczana jest do zamówienia
                po stronie serwera. Wyłączona foremka znika z formularza klienta. Koło (standard) jest zawsze dostępne bez dopłaty.
              </p>
              {settingsLoading ? (
                <div className="flex justify-center py-8"><div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" /></div>
              ) : (
                <div className="space-y-3">
                  <div className="hidden grid-cols-[1fr_auto_auto] items-center gap-3 px-1 text-xs font-medium text-muted-foreground sm:grid">
                    <span>Foremka</span><span>Dopłata (zł)</span><span>Włączona</span>
                  </div>
                  {molds.map((m) => (
                    <div key={m.id} className="grid grid-cols-2 items-center gap-3 rounded-lg border p-3 sm:grid-cols-[1fr_auto_auto]">
                      <div className="font-medium">
                        {m.label}
                        {stats?.moldCounts?.[m.id] && (
                          <span className="ml-2 text-xs font-normal text-muted-foreground">
                            {stats.moldCounts[m.id].count} zam. • dopłaty {fmtPln(stats.moldCounts[m.id].surcharge)} zł
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-2">
                        <Input
                          type="number"
                          min={0}
                          max={1000}
                          className="w-28"
                          value={m.surcharge}
                          disabled={m.id === 'kolo'}
                          onChange={(e) => updateMold(m.id, { surcharge: Math.max(0, Math.min(1000, Number(e.target.value) || 0)) })}
                        />
                        <span className="text-xs text-muted-foreground">zł</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <Switch
                          checked={m.enabled}
                          disabled={m.id === 'kolo'}
                          onCheckedChange={(v) => updateMold(m.id, { enabled: v })}
                        />
                        <span className="text-xs text-muted-foreground sm:hidden">Włączona</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* === BEZPIECZEŃSTWO === */}
        <TabsContent value="security" className="mt-6">
          <Card className="border-0 shadow-[var(--shadow-md)]">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 font-display"><ShieldCheck className="h-5 w-5 text-primary" />Bezpieczeństwo — checklista przed publikacją</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4 text-sm">
              <div className="flex items-start gap-3 rounded-md bg-red-50 p-3 text-red-900 dark:bg-red-950/30 dark:text-red-200">
                <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" />
                <div>
                  <p className="font-semibold">Krytyczne: rotacja sekretów po wycieku .env</p>
                  <p className="mt-1">
                    Plik .env z sekretami był w publicznym repozytorium. Przed publikacją wymień na nowe:
                    hasło bazy danych (DATABASE_URL), NEXTAUTH_SECRET / AUTH_SECRET oraz klucz API Abacusa,
                    usuń .env z historii repo i ustaw repozytorium jako prywatne. Nowe sekrety wpisuj tylko
                    w panelu Coolify (Environment Variables) — nigdy do repo.
                  </p>
                </div>
              </div>
              {[
                ['Captcha Turnstile', 'Ustaw TURNSTILE_SECRET_KEY i NEXT_PUBLIC_TURNSTILE_SITE_KEY w Coolify (Cloudflare → Turnstile). Bez kluczy formularze zamówienia, kontaktu i rejestracji działają bez ochrony antybotowej.'],
                ['Prywatne repo + Coolify', 'Połącz prywatne repo przez GitHub App Coolify albo deploy key SSH. Gałąź main = produkcja, develop = środowisko testowe (osobna aplikacja i baza w Coolify).'],
                ['Upload logo', 'SVG jest zablokowane, pliki max 10 MB, zawsze prywatne (podpisane linki tylko dla admina). Sprawdź, czy koszyk S3/MinIO nie jest publiczny.'],
                ['Konto admina', 'Silne, unikalne hasło; logowanie ma limit 10 nieudanych prób / 15 min. Nie zakładaj kont admina przez publiczną rejestrację — rolę admin nadaj ręcznie w bazie.'],
                ['Kopie zapasowe', 'Włącz automatyczne backupy bazy PostgreSQL i koszyka z logo w Coolify/hostingu i przetestuj odtworzenie na środowisku testowym.'],
                ['Aktualizacje', 'Regularnie aktualizuj zależności (Next.js, Prisma) na gałęzi develop i dopiero po teście merguj do main.'],
              ].map(([title, desc]) => (
                <div key={title} className="flex items-start gap-3">
                  <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
                  <div>
                    <p className="font-semibold">{title}</p>
                    <p className="mt-0.5 text-muted-foreground">{desc}</p>
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Order detail dialog */}
      <Dialog open={detailOpen} onOpenChange={setDetailOpen}>
        <DialogContent className="max-h-[90vh] w-[calc(100vw-2rem)] max-w-lg overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="font-display">Zamówienie {selectedOrder?.orderNumber}</DialogTitle>
          </DialogHeader>
          {selectedOrder && (
            <div className="space-y-4">
              <div className="grid gap-3 text-sm">
                <div className="grid grid-cols-2 gap-1"><span className="text-muted-foreground">Klient:</span><span className="font-medium">{selectedOrder?.customerName}</span></div>
                {selectedOrder?.companyName && (<div className="grid grid-cols-2 gap-1"><span className="text-muted-foreground">Firma:</span><span>{selectedOrder.companyName}</span></div>)}
                <div className="grid grid-cols-2 gap-1"><span className="text-muted-foreground">Email:</span><span suppressHydrationWarning>{selectedOrder?.customerEmail}</span></div>
                <div className="grid grid-cols-2 gap-1"><span className="text-muted-foreground">Telefon:</span><span suppressHydrationWarning>{selectedOrder?.customerPhone}</span></div>
                <div className="grid grid-cols-2 gap-1"><span className="text-muted-foreground">Adres:</span><span>{selectedOrder?.street}, {selectedOrder?.postalCode} {selectedOrder?.city}</span></div>
                <div className="grid grid-cols-2 gap-1"><span className="text-muted-foreground">Ilość:</span><span className="font-semibold">{selectedOrder?.quantity} szt.</span></div>
                <div className="grid grid-cols-2 gap-1">
                  <span className="text-muted-foreground">Foremka:</span>
                  <span>{moldLabel(selectedOrder?.moldShape)}{(selectedOrder?.moldSurcharge ?? 0) > 0 ? ` (dopłata ${selectedOrder?.moldSurcharge} zł)` : ''}</span>
                </div>
                {cookiePreviewUrl && (
                  <div className="col-span-2 rounded-md border bg-white p-3">
                    <span className="text-xs font-medium text-muted-foreground">Podgląd piernika z kreatora 3D:</span>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={cookiePreviewUrl} alt="Podgląd piernika" className="mx-auto mt-2 max-h-56 object-contain" />
                  </div>
                )}
                {logoPreviewUrl && (
                  <div className="col-span-2 rounded-md border bg-white p-3">
                    <span className="text-xs font-medium text-muted-foreground">Podgląd logo:</span>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={logoPreviewUrl} alt="Logo klienta" className="mx-auto mt-2 max-h-48 object-contain" />
                  </div>
                )}
                <div className="grid grid-cols-2 gap-1"><span className="text-muted-foreground">Kwota:</span><span className="font-semibold text-primary">{selectedOrder?.totalPrice} zł</span></div>
                <div className="grid grid-cols-2 gap-1">
                  <span className="text-muted-foreground">Plik logo:</span>
                  <Button variant="link" size="sm" className="h-auto justify-start p-0" onClick={() => downloadLogo(selectedOrder?.id, selectedOrder?.logoFileName)}>
                    <Download className="mr-1 h-3 w-3" />{selectedOrder?.logoFileName}
                  </Button>
                </div>
                {selectedOrder?.notes && (<div className="col-span-2 rounded-md bg-muted p-3"><span className="text-xs font-medium text-muted-foreground">Uwagi:</span><p className="mt-1 text-sm">{selectedOrder.notes}</p></div>)}
              </div>

              <div className="border-t pt-4">
                <label className="text-sm font-medium">Zmień status:</label>
                <div className="mt-2 flex flex-wrap gap-2">
                  {Object.entries(ORDER_STATUSES).map(([key, label]) => (
                    <Button
                      key={key}
                      variant={selectedOrder?.status === key ? 'default' : 'outline'}
                      size="sm"
                      onClick={() => {
                        updateStatus(selectedOrder?.id, key)
                        setSelectedOrder({ ...(selectedOrder ?? {} as Order), status: key })
                      }}
                    >
                      {label}
                    </Button>
                  ))}
                </div>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}

function StatCard({ icon: Icon, label, value, sub }: { icon: any; label: string; value: string; sub?: string }) {
  return (
    <Card className="border-0 shadow-[var(--shadow-md)]">
      <CardContent className="flex items-start gap-4 p-5">
        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
          <Icon className="h-5 w-5" />
        </div>
        <div>
          <p className="text-sm text-muted-foreground">{label}</p>
          <p className="font-display text-2xl font-bold">{value}</p>
          {sub && <p className="text-xs text-muted-foreground">{sub}</p>}
        </div>
      </CardContent>
    </Card>
  )
}
