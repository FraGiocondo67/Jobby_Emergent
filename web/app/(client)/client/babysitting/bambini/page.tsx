'use client'

import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import { api } from '@/lib/api'
import { Child, ChildInput, errorMessage, etaLabel } from '@/lib/babysitting'
import { useT } from '@/lib/LanguageContext'

const EMPTY: ChildInput = { nome: '', eta_mesi: 36, sesso: '', abitudini: '', allergie: '', note: '', consenso: false }
const MIN_MESI = 12

/**
 * Schede bambino (GET/POST/PUT/DELETE /babysitting/children). Una babysitter
 * vede nome e dettagli solo dopo che la famiglia l'ha confermata; prima vede
 * solo fascia d'età e un eventuale flag "allergia".
 */
export default function BambiniPage() {
  const t = useT()
  const [items, setItems] = useState<Child[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [editing, setEditing] = useState<string | 'new' | null>(null)
  const [form, setForm] = useState<ChildInput>(EMPTY)
  const [anni, setAnni] = useState(3)
  const [mesi, setMesi] = useState(0)
  const [busy, setBusy] = useState(false)

  const load = useCallback(async () => {
    try {
      setItems(await api<Child[]>('/babysitting/children'))
    } catch (err) {
      setError(errorMessage(err))
    }
  }, [])

  useEffect(() => {
    load()
  }, [load])

  function open(c?: Child) {
    setError(null)
    if (c) {
      setForm({
        nome: c.nome,
        eta_mesi: c.eta_mesi,
        sesso: c.sesso ?? '',
        abitudini: c.abitudini ?? '',
        allergie: c.allergie ?? '',
        note: c.note ?? '',
        consenso: !!c.consenso,
      })
      setAnni(Math.floor(c.eta_mesi / 12))
      setMesi(c.eta_mesi % 12)
      setEditing(c.card_id)
    } else {
      setForm(EMPTY)
      setAnni(3)
      setMesi(0)
      setEditing('new')
    }
  }

  const etaMesi = anni * 12 + mesi

  async function save(e: React.FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError(null)
    try {
      const body = { ...form, nome: form.nome.trim(), eta_mesi: etaMesi }
      if (editing === 'new') await api('/babysitting/children', { method: 'POST', body })
      else await api(`/babysitting/children/${editing}`, { method: 'PUT', body })
      setEditing(null)
      await load()
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  async function remove(c: Child) {
    if (!confirm(t('babysitting.client.confirmRemove', { name: c.nome }))) return
    setError(null)
    try {
      await api(`/babysitting/children/${c.card_id}`, { method: 'DELETE' })
      await load()
    } catch (err) {
      setError(errorMessage(err))
    }
  }

  return (
    <div className="space-y-4">
      <Link href="/client/babysitting" className="text-sm text-gray-500 hover:underline">
        {t('babysitting.client.back')}
      </Link>
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-bold text-jobby-navy">{t('babysitting.client.childrenTitle')}</h1>
        {editing === null && (
          <button onClick={() => open()} className="btn-primary text-sm">
            {t('babysitting.client.add')}
          </button>
        )}
      </div>
      <p className="text-sm text-gray-500">
        {t('babysitting.client.childrenPrivacy')}
      </p>

      {error && <p className="text-sm text-red-600">{error}</p>}

      {editing !== null && (
        <form onSubmit={save} className="card space-y-3">
          <p className="font-semibold">{editing === 'new' ? t('babysitting.client.newCard') : t('babysitting.client.editCard')}</p>
          <input
            className="input"
            placeholder={t('babysitting.client.name')}
            value={form.nome}
            onChange={(e) => setForm({ ...form, nome: e.target.value })}
            required
          />
          <div className="grid grid-cols-3 gap-2 items-end">
            <label className="text-sm">
              {t('babysitting.client.yearsL')}
              <input
                className="input mt-1"
                type="number"
                min={0}
                max={17}
                value={anni}
                onChange={(e) => setAnni(Math.max(0, Math.min(17, Number(e.target.value) || 0)))}
              />
            </label>
            <label className="text-sm">
              {t('babysitting.client.monthsL')}
              <input
                className="input mt-1"
                type="number"
                min={0}
                max={11}
                value={mesi}
                onChange={(e) => setMesi(Math.max(0, Math.min(11, Number(e.target.value) || 0)))}
              />
            </label>
            <label className="text-sm">
              {t('babysitting.client.sex')}
              <select className="input mt-1" value={form.sesso} onChange={(e) => setForm({ ...form, sesso: e.target.value })}>
                <option value="">—</option>
                <option value="F">{t('babysitting.client.female')}</option>
                <option value="M">{t('babysitting.client.male')}</option>
              </select>
            </label>
          </div>
          {etaMesi < MIN_MESI && (
            <p className="text-xs text-amber-700">
              {t('babysitting.client.under12')}
            </p>
          )}
          <textarea
            className="input"
            rows={2}
            placeholder={t('babysitting.client.habitsPh')}
            value={form.abitudini}
            onChange={(e) => setForm({ ...form, abitudini: e.target.value })}
          />
          <textarea
            className="input"
            rows={2}
            placeholder={t('babysitting.client.allergiesPh')}
            value={form.allergie}
            onChange={(e) => setForm({ ...form, allergie: e.target.value })}
          />
          <textarea
            className="input"
            rows={2}
            placeholder={t('babysitting.client.notesPh')}
            value={form.note}
            onChange={(e) => setForm({ ...form, note: e.target.value })}
          />
          <label className="flex items-start gap-2 text-sm">
            <input
              type="checkbox"
              className="mt-1"
              checked={form.consenso}
              onChange={(e) => setForm({ ...form, consenso: e.target.checked })}
            />
            <span>{t('babysitting.client.consent')}</span>
          </label>
          <div className="flex gap-2">
            <button type="submit" disabled={busy || !form.consenso || !form.nome.trim()} className="btn-primary text-sm">
              {busy ? t('babysitting.client.saving') : t('babysitting.client.save')}
            </button>
            <button type="button" onClick={() => setEditing(null)} className="text-sm text-gray-500 px-3">
              {t('babysitting.client.cancel')}
            </button>
          </div>
        </form>
      )}

      {items === null && !error && <p className="text-gray-400">{t('common.loading')}</p>}
      {items?.length === 0 && editing === null && (
        <p className="text-gray-500">{t('babysitting.client.noCards')}</p>
      )}
      {items?.map((c) => (
        <div key={c.card_id} className="card flex items-start justify-between gap-3">
          <div>
            <p className="font-semibold">
              {c.nome} <span className="text-sm font-normal text-gray-500">· {etaLabel(c.eta_mesi)}</span>
            </p>
            {c.allergie && <p className="text-xs text-red-700">{t('babysitting.summary.allergies', { v: c.allergie })}</p>}
            {c.abitudini && <p className="text-xs text-gray-500">{c.abitudini}</p>}
          </div>
          <div className="flex gap-3 text-sm shrink-0">
            <button onClick={() => open(c)} className="text-jobby-accent">
              {t('babysitting.client.edit')}
            </button>
            <button onClick={() => remove(c)} className="text-gray-400 hover:text-red-600">
              {t('babysitting.client.remove')}
            </button>
          </div>
        </div>
      ))}
    </div>
  )
}
