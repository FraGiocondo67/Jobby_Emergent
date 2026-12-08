'use client'

import { useEffect, useState } from 'react'
import { api } from '@/lib/api'
import { errorMessage } from '@/lib/pulizie'
import { useT } from '@/lib/LanguageContext'

interface Listino {
  binario: string
  tariffa_ordinaria: number
  tariffa_afondo: number
  tariffa_posttrasloco: number
  prodotti_propri: boolean
  supplemento_prodotti: number
  extra: Record<string, number>
  stiro_ora: number
  sconto_ricorrenza_pct: number
  raggio_km: number
  minimo_ore: number
}

const DEFAULT_LISTINO: Listino = {
  binario: 'impresa',
  tariffa_ordinaria: 16,
  tariffa_afondo: 19,
  tariffa_posttrasloco: 22,
  prodotti_propri: true,
  supplemento_prodotti: 5,
  extra: {},
  stiro_ora: 12,
  sconto_ricorrenza_pct: 10,
  raggio_km: 15,
  minimo_ore: 2,
}

export default function ListinoPulizie() {
  const t = useT()
  const [listino, setListino] = useState<Listino>(DEFAULT_LISTINO)
  const [loaded, setLoaded] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [saved, setSaved] = useState(false)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    api<{ pulizie_binario: string; listino: Listino | null }>('/pulizie/listino')
      .then((res) => {
        if (res.listino) setListino({ ...DEFAULT_LISTINO, ...res.listino, binario: res.pulizie_binario })
        setLoaded(true)
      })
      .catch((err) => {
        setError(errorMessage(err))
        setLoaded(true)
      })
  }, [])

  function set<K extends keyof Listino>(key: K, value: Listino[K]) {
    setListino((prev) => ({ ...prev, [key]: value }))
    setSaved(false)
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault()
    setSaving(true)
    setError(null)
    try {
      await api('/pulizie/listino', {
        method: 'PUT',
        body: { binario: listino.binario, listino },
      })
      setSaved(true)
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setSaving(false)
    }
  }

  if (!loaded) return <p className="text-gray-400">{t('common.loading')}</p>

  return (
    <form onSubmit={handleSave} className="space-y-4 pb-10">
      <h1 className="text-xl font-bold text-jobby-navy">{t('provider.pul.listTitle')}</h1>

      <div className="card space-y-3">
        <label className="block text-sm font-medium">{t('provider.job.mode')}</label>
        <select className="input" value={listino.binario} onChange={(e) => set('binario', e.target.value)}>
          <option value="impresa">{t('provider.pul.impresaOpt')}</option>
          <option value="persona_lf">{t('provider.pul.lfOpt')}</option>
        </select>

        <label className="block text-sm font-medium">{t('provider.pul.rateOrd')}</label>
        <input
          className="input"
          type="number"
          step="0.5"
          value={listino.tariffa_ordinaria}
          onChange={(e) => set('tariffa_ordinaria', parseFloat(e.target.value))}
        />

        <label className="block text-sm font-medium">{t('provider.pul.rateDeep')}</label>
        <input
          className="input"
          type="number"
          step="0.5"
          value={listino.tariffa_afondo}
          onChange={(e) => set('tariffa_afondo', parseFloat(e.target.value))}
        />

        <label className="block text-sm font-medium">{t('provider.pul.ratePost')}</label>
        <input
          className="input"
          type="number"
          step="0.5"
          value={listino.tariffa_posttrasloco}
          onChange={(e) => set('tariffa_posttrasloco', parseFloat(e.target.value))}
        />

        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={listino.prodotti_propri} onChange={(e) => set('prodotti_propri', e.target.checked)} />
          {t('provider.pul.ownProducts')}
        </label>

        <label className="block text-sm font-medium">{t('provider.job.radius')}</label>
        <input className="input" type="number" value={listino.raggio_km} onChange={(e) => set('raggio_km', parseFloat(e.target.value))} />

        <label className="block text-sm font-medium">{t('provider.job.minHours')}</label>
        <input className="input" type="number" value={listino.minimo_ore} onChange={(e) => set('minimo_ore', parseInt(e.target.value))} />
      </div>

      {error && <p className="text-sm text-red-600">{error}</p>}
      {saved && <p className="text-sm text-green-600">{t('provider.job.listSaved')}</p>}

      <button type="submit" disabled={saving} className="btn-primary w-full">
        {saving ? t('provider.job.saving') : t('provider.job.saveList')}
      </button>
    </form>
  )
}
