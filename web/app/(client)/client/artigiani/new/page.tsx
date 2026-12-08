'use client'

import { useEffect, useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import { api } from '@/lib/api'
import { ArtConfig, describeParams, errorMessage, eur, paramsValid } from '@/lib/artigiani'
import AddressField, { AddressValue, EMPTY_ADDRESS, addressCoords } from '@/components/AddressField'
import ParamField from '@/components/ParamField'
import { useT } from '@/lib/LanguageContext'
import { loc } from '@/lib/i18n'

interface Estimate {
  providers: number
  min: number | null
  max: number | null
}

function todayIso() {
  const d = new Date()
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10)
}

export default function NuovaRichiestaArtigiani() {
  const router = useRouter()
  const t = useT()
  const [config, setConfig] = useState<ArtConfig | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  const [mestiere, setMestiere] = useState('')
  const [modalita, setModalita] = useState<'diagnosi' | 'paniere'>('diagnosi')
  const [interventoId, setInterventoId] = useState('')
  const [params, setParams] = useState<Record<string, unknown>>({})
  const [descrizione, setDescrizione] = useState('')
  const [urgente, setUrgente] = useState(false)
  const [fasciaUrgenza, setFasciaUrgenza] = useState('immediato')
  const [giorno, setGiorno] = useState('')
  const [fasciaOraria, setFasciaOraria] = useState('')
  const [address, setAddress] = useState<AddressValue>(EMPTY_ADDRESS)
  const [accesso, setAccesso] = useState('')
  const [binario, setBinario] = useState('impresa')
  const [estimate, setEstimate] = useState<Estimate | null>(null)
  const [routeHint, setRouteHint] = useState<string | null>(null)

  const coords = addressCoords(address)
  const m = config?.mestieri.find((x) => x.id === mestiere)
  const paramDefs = useMemo(() => (config && mestiere ? config.parametri[mestiere] ?? [] : []), [config, mestiere])
  const paniere = config && mestiere ? config.paniere[mestiere] ?? [] : []
  const isTuttofare = mestiere === 'tuttofare'

  useEffect(() => {
    api<ArtConfig>('/artigiani/config')
      .then(setConfig)
      .catch((err) => setError(errorMessage(err)))
  }, [])

  function pickMestiere(id: string) {
    setMestiere(id)
    setModalita('diagnosi')
    setInterventoId('')
    setParams({})
    setRouteHint(null)
    const next = config?.mestieri.find((x) => x.id === id)
    if (!next?.libretto) setBinario('impresa')
  }

  // Tuttofare: se la descrizione riguarda un impianto, suggerisci il mestiere abilitato.
  useEffect(() => {
    const txt = String(params.descrizione ?? '')
    if (!isTuttofare || modalita !== 'diagnosi' || txt.length <= 8) {
      setRouteHint(null)
      return
    }
    const timer = setTimeout(() => {
      api<{ suggested_mestiere: string | null; mestiere_label: string | null }>('/artigiani/route-check', {
        method: 'POST',
        body: { descrizione: txt },
      })
        .then((r) => setRouteHint(r.suggested_mestiere ? (r.mestiere_label ?? r.suggested_mestiere) : null))
        .catch(() => setRouteHint(null))
    }, 600)
    return () => clearTimeout(timer)
  }, [params.descrizione, isTuttofare, modalita])

  // Stima live: solo con mestiere, indirizzo verificato e (se a prezzo fisso) intervento scelto.
  useEffect(() => {
    if (!mestiere || !coords || (modalita === 'paniere' && !interventoId)) {
      setEstimate(null)
      return
    }
    const timer = setTimeout(() => {
      api<Estimate>('/artigiani/estimate', {
        method: 'POST',
        body: { mestiere, modalita, intervento_id: interventoId, binario, urgente, lat: coords.lat, lng: coords.lng },
      })
        .then(setEstimate)
        .catch(() => setEstimate(null))
    }, 300)
    return () => clearTimeout(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mestiere, modalita, interventoId, binario, urgente, coords?.lat, coords?.lng])

  const problemaOk = modalita === 'paniere' ? !!interventoId : paramsValid(paramDefs, params)
  const quandoOk = urgente ? !!fasciaUrgenza : !!(giorno && fasciaOraria)
  const canSubmit = !!mestiere && problemaOk && quandoOk && !!coords

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!canSubmit || !coords) return
    setSubmitting(true)
    setError(null)
    const descFinal =
      modalita === 'diagnosi'
        ? [describeParams(paramDefs, params), isTuttofare ? '' : descrizione.trim()].filter(Boolean).join(' — ')
        : descrizione.trim()
    try {
      const created = await api<{ richiesta_id: string }>('/artigiani/richieste', {
        method: 'POST',
        body: {
          mestiere,
          modalita,
          intervento_id: modalita === 'paniere' ? interventoId : '',
          parametri: modalita === 'diagnosi' ? params : {},
          descrizione: descFinal,
          foto: [],
          binario,
          urgente,
          fascia_urgenza: urgente ? fasciaUrgenza : '',
          fascia_oraria: urgente ? '' : fasciaOraria,
          data_ora: urgente ? '' : giorno,
          indirizzo: address.text,
          accesso,
          lat: coords.lat,
          lng: coords.lng,
        },
      })
      router.push(`/client/artigiani/${created.richiesta_id}`)
    } catch (err) {
      setError(errorMessage(err))
      setSubmitting(false)
    }
  }

  if (error && !config) return <p className="text-sm text-red-600">{error}</p>
  if (!config) return <p className="text-gray-400">{t('common.loading')}</p>

  return (
    <form onSubmit={handleSubmit} className="space-y-4 pb-10">
      <h1 className="text-xl font-bold text-jobby-navy">{t('artigiani.client.newTitle')}</h1>

      <section className="card space-y-3">
        <p className="text-sm font-medium">{t('artigiani.client.who')}</p>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
          {config.mestieri.map((x) => (
            <button
              key={x.id}
              type="button"
              onClick={() => pickMestiere(x.id)}
              aria-pressed={mestiere === x.id}
              className={`rounded-xl border p-3 text-left ${mestiere === x.id ? 'border-jobby-accent bg-jobby-accent/10' : 'border-gray-200'}`}
            >
              <span className="text-2xl">{x.icon ?? '🛠️'}</span>
              <p className="font-medium text-sm mt-1">{loc(x)}</p>
              {x.abilitazione && <p className="text-[11px] text-gray-500">{t('artigiani.client.licensed')}</p>}
            </button>
          ))}
        </div>
      </section>

      {m && (
        <section className="card space-y-3">
          <p className="text-sm font-medium">{t('artigiani.client.what')}</p>
          {paniere.length > 0 && (
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setModalita('diagnosi')}
                aria-pressed={modalita === 'diagnosi'}
                className={`flex-1 rounded-lg border px-3 py-2 text-sm ${modalita === 'diagnosi' ? 'border-jobby-accent bg-jobby-accent/10 font-medium' : 'border-gray-200'}`}
              >
                {t('artigiani.client.diagnosis')}
              </button>
              <button
                type="button"
                onClick={() => setModalita('paniere')}
                aria-pressed={modalita === 'paniere'}
                className={`flex-1 rounded-lg border px-3 py-2 text-sm ${modalita === 'paniere' ? 'border-jobby-accent bg-jobby-accent/10 font-medium' : 'border-gray-200'}`}
              >
                {t('artigiani.client.fixed')}
              </button>
            </div>
          )}

          {modalita === 'paniere' ? (
            <div className="space-y-2">
              {paniere.map((it) => (
                <label key={it.id} className="flex items-center justify-between gap-2 text-sm border rounded-lg px-3 py-2">
                  <span className="flex items-center gap-2">
                    <input type="radio" name="intervento" checked={interventoId === it.id} onChange={() => setInterventoId(it.id)} />
                    {loc(it)}
                  </span>
                  <span className="text-gray-500">{t('artigiani.client.from', { price: eur(it.prezzo) })}</span>
                </label>
              ))}
              <textarea
                className="input"
                rows={2}
                placeholder={t('artigiani.client.usefulDetails')}
                value={descrizione}
                onChange={(e) => setDescrizione(e.target.value)}
              />
            </div>
          ) : (
            <div className="space-y-4">
              <p className="text-xs text-gray-500">
                {t('artigiani.client.diagnosisInfo')}
              </p>
              {paramDefs.map((d) => (
                <ParamField key={d.id} def={d} value={params[d.id]} onChange={(v) => setParams((p) => ({ ...p, [d.id]: v }))} />
              ))}
              {routeHint && (
                <p className="text-sm text-amber-700 bg-amber-50 rounded-lg p-2">
                  {t('artigiani.client.routeHint', { trade: routeHint })}
                </p>
              )}
              {!isTuttofare && (
                <textarea
                  className="input"
                  rows={2}
                  placeholder={t('artigiani.client.otherDetails')}
                  value={descrizione}
                  onChange={(e) => setDescrizione(e.target.value)}
                />
              )}
            </div>
          )}
        </section>
      )}

      {m && (
        <section className="card space-y-3">
          <p className="text-sm font-medium">{t('artigiani.client.when')}</p>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setUrgente(false)}
              aria-pressed={!urgente}
              className={`flex-1 rounded-lg border px-3 py-2 text-sm ${!urgente ? 'border-jobby-accent bg-jobby-accent/10 font-medium' : 'border-gray-200'}`}
            >
              {t('artigiani.client.scheduled')}
            </button>
            <button
              type="button"
              onClick={() => setUrgente(true)}
              aria-pressed={urgente}
              className={`flex-1 rounded-lg border px-3 py-2 text-sm ${urgente ? 'border-jobby-accent bg-jobby-accent/10 font-medium' : 'border-gray-200'}`}
            >
              {t('artigiani.client.urgent')}
            </button>
          </div>
          {urgente ? (
            <select className="input" value={fasciaUrgenza} onChange={(e) => setFasciaUrgenza(e.target.value)}>
              {config.fasce_urgenza.map((f) => (
                <option key={f.id} value={f.id}>
                  {loc(f)}
                </option>
              ))}
            </select>
          ) : (
            <div className="grid sm:grid-cols-2 gap-2">
              <input className="input" type="date" min={todayIso()} value={giorno} onChange={(e) => setGiorno(e.target.value)} aria-label={t('artigiani.client.day')} />
              <select className="input" value={fasciaOraria} onChange={(e) => setFasciaOraria(e.target.value)} aria-label={t('artigiani.client.timeSlot')}>
                <option value="">{t('artigiani.client.timeSlotPick')}</option>
                {config.fasce_orarie.map((f) => (
                  <option key={f.id} value={f.id}>
                    {loc(f)}
                  </option>
                ))}
              </select>
            </div>
          )}
          {urgente && <p className="text-xs text-gray-500">{t('artigiani.client.urgentSurcharge')}</p>}
        </section>
      )}

      {m && (
        <section className="card space-y-3">
          <AddressField value={address} onChange={setAddress} />
          <label className="block text-sm font-medium">{t('artigiani.client.accessLabel')}</label>
          <input
            className="input"
            placeholder={t('artigiani.client.accessPlaceholder')}
            value={accesso}
            onChange={(e) => setAccesso(e.target.value)}
          />
          <p className="text-xs text-gray-500">{t('artigiani.client.addressPrivacy')}</p>
        </section>
      )}

      {m?.libretto && (
        <section className="card space-y-2">
          <p className="text-sm font-medium">{t('artigiani.client.withWhom')}</p>
          {config.binari.map((b) => (
            <label key={b.id} className="flex items-start gap-2 text-sm">
              <input type="radio" name="binario" checked={binario === b.id} onChange={() => setBinario(b.id)} className="mt-1" />
              <span>{loc(b)}</span>
            </label>
          ))}
        </section>
      )}

      {m && (
        <section className="card space-y-1">
          <div className="flex items-center justify-between">
            <span className="text-sm text-gray-500">
              {modalita === 'paniere' ? t('artigiani.client.jobPrice') : t('artigiani.client.callOut')}
            </span>
            <span className="text-lg font-bold text-jobby-navy">
              {!coords ? (
                <span className="text-sm font-normal text-gray-400">{t('req.verifyAddressFirst')}</span>
              ) : estimate?.min != null ? (
                estimate.min === estimate.max ? eur(estimate.min) : `${eur(estimate.min)} – ${eur(estimate.max)}`
              ) : (
                '—'
              )}
            </span>
          </div>
          {estimate && coords && (
            <p className="text-xs text-gray-500">
              {estimate.providers > 0
                ? estimate.providers === 1
                  ? t('artigiani.client.providersOne')
                  : t('artigiani.client.providersMany', { n: estimate.providers })
                : t('artigiani.client.providersNone')}
            </p>
          )}
          {modalita === 'diagnosi' && (
            <p className="text-xs text-gray-500">
              {t('artigiani.client.callOutDeductedHint')}
            </p>
          )}
        </section>
      )}

      {error && <p className="text-sm text-red-600">{error}</p>}

      {m && (
        <button type="submit" disabled={submitting || !canSubmit} className="btn-primary w-full">
          {submitting ? t('req.sending') : t('req.publish')}
        </button>
      )}
      {m && !canSubmit && (
        <p className="text-xs text-gray-500 text-center">
          {!problemaOk
            ? modalita === 'paniere'
              ? t('artigiani.client.pickJob')
              : t('artigiani.client.fillRequired')
            : !quandoOk
              ? t('artigiani.client.sayWhen')
              : t('artigiani.client.verifyAddress')}
        </p>
      )}
    </form>
  )
}
