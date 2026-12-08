'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { api } from '@/lib/api'
import {
  BsConfigOptions,
  BsProfile,
  EMPTY_PROFILE,
  MAX_DOC_BYTES,
  Opt,
  errorMessage,
  fileToDataUrl,
} from '@/lib/babysitting'
import { useT } from '@/lib/LanguageContext'
import { loc, localeTag } from '@/lib/i18n'

interface ProfileOut {
  bs_profile: Partial<BsProfile>
  casellario: { uploaded: boolean; verified: boolean; expires_at?: string | null }
}

/**
 * Profilo babysitter esteso (GET/PUT /babysitting/profile) + casellario
 * giudiziale (POST /babysitting/casellario, verificato da un admin su
 * jobby-admin). Separato dal listino (prezzi), che ha una pagina sua.
 */
export default function BsProfiloPage() {
  const t = useT()
  const [cfg, setCfg] = useState<BsConfigOptions | null>(null)
  const [p, setP] = useState<BsProfile>(EMPTY_PROFILE)
  const [cas, setCas] = useState<ProfileOut['casellario'] | null>(null)
  const [loaded, setLoaded] = useState(false)
  const [busy, setBusy] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [msg, setMsg] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  async function load() {
    const out = await api<ProfileOut>('/babysitting/profile')
    setP({ ...EMPTY_PROFILE, ...out.bs_profile, presentazione: { ...(out.bs_profile.presentazione ?? {}) } })
    setCas(out.casellario)
  }

  useEffect(() => {
    Promise.all([api<BsConfigOptions>('/babysitting/config').then(setCfg), load()])
      .catch((err) => setError(errorMessage(err)))
      .finally(() => setLoaded(true))
  }, [])

  function toggle(key: 'fasce_eta' | 'lingue' | 'certificazioni' | 'materie' | 'livelli' | 'disponibilita', id: string) {
    setP((prev) => ({
      ...prev,
      [key]: prev[key].includes(id) ? prev[key].filter((x) => x !== id) : [...prev[key], id],
    }))
  }

  async function save(e: React.FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError(null)
    setMsg(null)
    try {
      await api('/babysitting/profile', { method: 'PUT', body: p })
      setMsg(t('provider.bs.profileSaved'))
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  async function upload(file: File | undefined) {
    if (!file) return
    setError(null)
    setMsg(null)
    if (file.size > MAX_DOC_BYTES) {
      setError(t('provider.bs.fileTooBig'))
      return
    }
    setUploading(true)
    try {
      const image = await fileToDataUrl(file)
      await api('/babysitting/casellario', { method: 'POST', body: { image } })
      await load()
      setMsg(t('provider.bs.recordUploaded'))
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setUploading(false)
    }
  }

  if (!loaded) return <p className="text-gray-400">{t('common.loading')}</p>
  if (!cfg) return <p className="text-sm text-red-600">{error ?? t('provider.bs.noConfig')}</p>

  return (
    <div className="space-y-4">
      <Link href="/provider" className="text-sm text-gray-500 hover:underline">
        {t('provider.bs.backToArea')}
      </Link>
      <h1 className="text-xl font-bold text-jobby-navy">{t('provider.bs.profileTitle')}</h1>
      <p className="text-sm text-gray-500">
        {t('provider.bs.profileIntro')}{' '}
        <Link href="/provider/babysitting/listino" className="text-jobby-accent">
          {t('provider.bs.ratesInList')}
        </Link>
        .
      </p>

      {/* Casellario */}
      <div className="card space-y-2">
        <div className="flex items-center justify-between">
          <p className="font-semibold">{t('provider.bs.criminalRecord')}</p>
          {cas?.verified ? (
            <span className="text-xs font-medium text-green-700">{t('provider.bs.verified')}</span>
          ) : cas?.uploaded ? (
            <span className="text-xs font-medium text-amber-700">{t('provider.bs.inReview')}</span>
          ) : (
            <span className="text-xs font-medium text-gray-500">{t('provider.bs.notUploaded')}</span>
          )}
        </div>
        <p className="text-xs text-gray-500">
          {t('provider.bs.recordBadge')}
          {cas?.expires_at && t('provider.bs.expiry', { date: new Date(cas.expires_at).toLocaleDateString(localeTag()) })}
        </p>
        <label className="inline-block text-sm text-jobby-accent cursor-pointer">
          {uploading ? t('provider.bs.uploading') : cas?.uploaded ? t('provider.bs.uploadNew') : t('provider.bs.uploadCert')}
          <input
            type="file"
            accept="image/*,application/pdf"
            className="hidden"
            disabled={uploading}
            onChange={(e) => {
              upload(e.target.files?.[0])
              e.target.value = ''
            }}
          />
        </label>
      </div>

      <form onSubmit={save} className="space-y-4">
        <div className="card space-y-3">
          <label className="text-sm block">
            {t('provider.bs.yearsExp')}
            <input
              className="input mt-1 max-w-[8rem]"
              type="number"
              min={0}
              max={60}
              value={p.esperienza_anni}
              onChange={(e) => setP({ ...p, esperienza_anni: Math.max(0, Number(e.target.value) || 0) })}
            />
          </label>
          <Chips title={t('provider.bs.ageBands')} opts={cfg.age_bands} selected={p.fasce_eta} onToggle={(id) => toggle('fasce_eta', id)} />
          <Chips title={t('provider.bs.availability')} opts={cfg.availability_slots} selected={p.disponibilita} onToggle={(id) => toggle('disponibilita', id)} />
          <Chips title={t('provider.bs.languages')} opts={cfg.languages} selected={p.lingue} onToggle={(id) => toggle('lingue', id)} />
          <Chips title={t('provider.bs.certifications')} opts={cfg.certifications} selected={p.certificazioni} onToggle={(id) => toggle('certificazioni', id)} />
        </div>

        <div className="card space-y-3">
          <p className="font-semibold">{t('provider.bs.homeworkTitle')}</p>
          <Chips title={t('provider.bs.subjects')} opts={cfg.subjects} selected={p.materie} onToggle={(id) => toggle('materie', id)} />
          <Chips title={t('provider.bs.levels')} opts={cfg.school_levels} selected={p.livelli} onToggle={(id) => toggle('livelli', id)} />
          <p className="text-xs text-gray-500">
            {t('provider.bs.subjectsAlsoList')}
          </p>
        </div>

        <div className="card space-y-3">
          <p className="font-semibold">{t('provider.bs.intro')}</p>
          {cfg.guided_questions.map((q) => (
            <label key={q.id} className="text-sm block">
              {loc(q)}
              <textarea
                className="input mt-1"
                rows={3}
                value={p.presentazione[q.id] ?? ''}
                onChange={(e) => setP({ ...p, presentazione: { ...p.presentazione, [q.id]: e.target.value } })}
              />
            </label>
          ))}
        </div>

        {error && <p className="text-sm text-red-600">{error}</p>}
        {msg && <p className="text-sm text-green-700">{msg}</p>}
        <button type="submit" disabled={busy} className="btn-primary w-full">
          {busy ? t('provider.job.saving') : t('provider.bs.saveProfile')}
        </button>
      </form>
    </div>
  )
}

function Chips({ title, opts, selected, onToggle }: { title: string; opts: Opt[]; selected: string[]; onToggle: (id: string) => void }) {
  return (
    <div className="space-y-1">
      <p className="text-sm">{title}</p>
      <div className="flex flex-wrap gap-2">
        {opts.map((o) => (
          <button
            key={o.id}
            type="button"
            onClick={() => onToggle(o.id)}
            aria-pressed={selected.includes(o.id)}
            className={`px-3 py-1.5 rounded-lg border text-sm ${selected.includes(o.id) ? 'border-jobby-accent bg-orange-50' : 'border-gray-200'}`}
          >
            {loc(o)}
          </button>
        ))}
      </div>
    </div>
  )
}
