'use client'

import { useCallback, useEffect, useState } from 'react'
import { useParams } from 'next/navigation'
import Link from 'next/link'
import { api } from '@/lib/api'
import { useAuth } from '@/lib/AuthContext'
import {
  APERTI,
  ATTIVI,
  BsConfigOptions,
  BsRichiesta,
  Child,
  errorMessage,
  etaLabel,
  eur,
  labelOf,
} from '@/lib/babysitting'
import BsSummary from '@/components/babysitting/BsSummary'
import EmergencyButton from '@/components/babysitting/EmergencyButton'
import PaymentMethodCard from '@/components/PaymentMethodCard'
import Stars from '@/components/Stars'
import { useT } from '@/lib/LanguageContext'
import { apiErrorText } from '@/lib/i18n'

export default function BabysittingClientDetail() {
  const { id } = useParams<{ id: string }>()
  const { user } = useAuth()
  const t = useT()
  const [r, setR] = useState<BsRichiesta | null>(null)
  const [cfg, setCfg] = useState<BsConfigOptions | null>(null)
  const [children, setChildren] = useState<Child[]>([])
  const [loadError, setLoadError] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState<string | null>(null)
  const [mode, setMode] = useState<'video' | 'persona'>('video')
  const [slot, setSlot] = useState('')
  const [code, setCode] = useState('')
  const [addCard, setAddCard] = useState('')
  const [rating, setRating] = useState(5)
  const [comment, setComment] = useState('')

  const load = useCallback(async () => {
    try {
      setR(await api<BsRichiesta>(`/babysitting/richieste/${id}`))
    } catch (err) {
      setLoadError(errorMessage(err))
    }
  }, [id])

  useEffect(() => {
    load()
    api<BsConfigOptions>('/babysitting/config').then(setCfg).catch(() => {})
    api<Child[]>('/babysitting/children').then(setChildren).catch(() => {})
  }, [load])

  const stato = r?.stato ?? ''
  // In attesa che la babysitter segni inizio/fine o decida su un bambino in più: aggiorna da solo.
  const waiting =
    ATTIVI.includes(stato) &&
    ((stato === 'confermata' && !r?.inizio?.provider_at) ||
      (stato === 'in_corso' && !r?.fine?.provider_at) ||
      r?.add_child_request?.stato === 'richiesto')
  const waitingProposals = APERTI.includes(stato)
  useEffect(() => {
    if (!waiting && !waitingProposals) return
    const timer = setInterval(load, waiting ? 10000 : 30000)
    return () => clearInterval(timer)
  }, [waiting, waitingProposals, load])

  async function act(key: string, path: string, opts: { body?: unknown; confirm?: string; after?: () => void } = {}) {
    if (opts.confirm && !confirm(opts.confirm)) return
    setBusy(key)
    setError(null)
    try {
      await api(path, { method: 'POST', body: opts.body })
      opts.after?.()
      await load()
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setBusy(null)
    }
  }

  if (loadError) return <p className="text-sm text-red-600">{loadError}</p>
  if (!r) return <p className="text-gray-400">{t('common.loading')}</p>

  const isPiva = r.binario === 'piva'
  const needsCard = isPiva && !user?.default_payment_method_id
  const inRequest = new Set((r.bambini_full ?? []).map((b) => b.card_id))
  const addable = children.filter((c) => !inRequest.has(c.card_id) && c.eta_mesi >= (cfg?.min_child_age_months ?? 12))
  const chosen = r.proposte?.find((p) => p.provider_id === r.provider_scelto)
  const codeValid = /^\d{4}$/.test(code)
  const cancelPath = r.incontro ? `/babysitting/richieste/${id}/incontro/cancel-refund` : `/babysitting/richieste/${id}/cancel`
  const cancelConfirm = ATTIVI.includes(stato)
    ? t('babysitting.client.cancelConfirmActive')
    : t('babysitting.client.cancelConfirm')

  return (
    <div className="space-y-4">
      <Link href="/client/babysitting" className="text-sm text-gray-500 hover:underline">
        {t('req.backToList')}
      </Link>

      <BsSummary r={r} cfg={cfg} />

      {ATTIVI.includes(stato) && <EmergencyButton rid={id} showParent={false} />}

      {error && (
        <p className="text-sm text-red-600">
          {error}
          {error === apiErrorText('babysitting', 'client_payment_method_missing') && (
            <>
              {' '}
              <Link href="/client/pagamenti" className="underline">
                {t('req.goToPayments')}
              </Link>
            </>
          )}
        </p>
      )}

      {/* 1. Proposte */}
      {APERTI.includes(stato) && !r.proposte?.length && (
        <div className="card text-sm text-gray-600">
          {t('babysitting.client.waiting')}
        </div>
      )}
      {APERTI.includes(stato) && !!r.proposte?.length && (
        <>
          {needsCard && <PaymentMethodCard compact />}
          <div className="card space-y-3">
            <p className="font-semibold">{t('babysitting.client.available')}</p>
            <p className="text-xs text-gray-500">
              {isPiva
                ? t('babysitting.client.holdPiva')
                : t('babysitting.client.holdLf')}
            </p>
            {r.proposte.map((p) => (
              <div key={p.provider_id} className="border rounded-lg p-3 space-y-2">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="font-medium">{p.provider_nome || t('babysitting.client.babysitter')}</p>
                    <p className="text-xs text-gray-500 flex flex-wrap gap-x-2">
                      {!!p.provider_rating && <span>★ {Number(p.provider_rating).toFixed(1)}</span>}
                      {!!p.esperienza_anni && <span>{t('babysitting.client.experience', { n: p.esperienza_anni })}</span>}
                      {p.casellario_ok && <span className="text-green-700">{t('babysitting.client.checksOk')}</span>}
                    </p>
                    {!!p.certificazioni?.length && (
                      <p className="text-xs text-gray-600">{p.certificazioni.map((c) => labelOf(cfg?.certifications, c)).join(' · ')}</p>
                    )}
                    {!!p.lingue?.length && (
                      <p className="text-xs text-gray-600">{t('babysitting.client.languages', { v: p.lingue.map((l) => labelOf(cfg?.languages, l)).join(', ') })}</p>
                    )}
                  </div>
                  <p className="text-lg font-bold text-jobby-navy">{eur(p.price)}</p>
                </div>
                {p.presentazione && Object.values(p.presentazione).some(Boolean) && (
                  <details className="text-sm">
                    <summary className="cursor-pointer text-jobby-accent">{t('babysitting.client.intro')}</summary>
                    <div className="mt-2 space-y-2">
                      {Object.entries(p.presentazione)
                        .filter(([, v]) => v)
                        .map(([k, v]) => (
                          <div key={k}>
                            <p className="text-xs text-gray-500">{labelOf(cfg?.guided_questions, k)}</p>
                            <p className="text-gray-700">{v}</p>
                          </div>
                        ))}
                    </div>
                  </details>
                )}
                {p.message && <p className="text-sm text-gray-600 italic">“{p.message}”</p>}
                <button
                  onClick={() =>
                    act(`confirm-${p.provider_id}`, `/babysitting/richieste/${id}/confirm`, {
                      body: { provider_id: p.provider_id },
                      confirm: t('babysitting.client.confirmChoice', { name: p.provider_nome || t('babysitting.client.thisBabysitter'), price: eur(p.price) }),
                    })
                  }
                  disabled={!!busy}
                  className="btn-primary text-sm"
                >
                  {busy === `confirm-${p.provider_id}` ? t('req.confirming') : t('req.chooseConfirm')}
                </button>
              </div>
            ))}
          </div>
        </>
      )}

      {chosen && ATTIVI.includes(stato) && (
        <div className="card text-sm">
          <p>
            <span className="text-gray-500">{t('babysitting.client.yourBabysitter')}</span> <strong>{chosen.provider_nome || t('babysitting.client.babysitter')}</strong>
          </p>
        </div>
      )}

      {/* 2. Incontro conoscitivo (dopo la conferma, prima dell'inizio) */}
      {stato === 'confermata' && !r.inizio?.provider_at && (
        <div className="card space-y-3">
          <p className="font-semibold">{t('babysitting.client.meeting')}</p>
          {r.incontro ? (
            <div className="text-sm space-y-2">
              <p>
                {r.incontro.mode === 'video' ? t('babysitting.client.video') : t('babysitting.client.inPerson')}
                {r.incontro.slot && ` · ${r.incontro.slot}`}
              </p>
              {r.incontro.link && (
                <a href={r.incontro.link} target="_blank" rel="noopener noreferrer" className="btn-primary inline-block text-sm">
                  {t('babysitting.client.openVideo')}
                </a>
              )}
              <p className="text-xs text-gray-500">{t('babysitting.client.meetingCancelHint')}</p>
            </div>
          ) : (
            <>
              <p className="text-xs text-gray-500">{t('babysitting.client.meetingOptional')}</p>
              <div className="flex gap-4 text-sm">
                <label className="flex items-center gap-2">
                  <input type="radio" checked={mode === 'video'} onChange={() => setMode('video')} /> {t('babysitting.client.videoPlain')}
                </label>
                <label className="flex items-center gap-2">
                  <input type="radio" checked={mode === 'persona'} onChange={() => setMode('persona')} /> {t('babysitting.client.inPersonPlain')}
                </label>
              </div>
              <input
                className="input"
                placeholder={t('babysitting.client.meetingWhenPh')}
                value={slot}
                onChange={(e) => setSlot(e.target.value)}
              />
              <button
                onClick={() => act('incontro', `/babysitting/richieste/${id}/incontro`, { body: { mode, slot }, after: () => setSlot('') })}
                disabled={!!busy || !slot.trim()}
                className="btn-primary text-sm"
              >
                {busy === 'incontro' ? t('req.sending') : t('babysitting.client.proposeMeeting')}
              </button>
            </>
          )}
        </div>
      )}

      {/* 3. Codice di inizio */}
      {stato === 'confermata' && (
        <div className="card space-y-2">
          <p className="font-semibold">{t('babysitting.client.start')}</p>
          {r.inizio?.provider_at ? (
            <>
              <p className="text-sm text-gray-600">{t('babysitting.client.arrivedEnterCode')}</p>
              <CodeForm
                code={code}
                setCode={setCode}
                valid={codeValid}
                busy={busy === 'inizio'}
                label={t('babysitting.client.confirmStart')}
                onSubmit={() => act('inizio', `/babysitting/richieste/${id}/inizio/confirm`, { body: { code }, after: () => setCode('') })}
              />
            </>
          ) : (
            <p className="text-sm text-gray-600">{t('babysitting.client.startHint')}</p>
          )}
        </div>
      )}

      {/* 4. Codice di fine */}
      {stato === 'in_corso' && (
        <div className="card space-y-2">
          <p className="font-semibold">{t('babysitting.client.end')}</p>
          {r.fine?.provider_at ? (
            <>
              <p className="text-sm text-gray-600">
                {t('babysitting.client.enterEndCode')}
              </p>
              <CodeForm
                code={code}
                setCode={setCode}
                valid={codeValid}
                busy={busy === 'fine'}
                label={t('babysitting.client.confirmEnd')}
                onSubmit={() =>
                  act('fine', `/babysitting/richieste/${id}/fine/confirm`, {
                    body: { code },
                    confirm: t('babysitting.client.confirmEndQ'),
                    after: () => setCode(''),
                  })
                }
              />
            </>
          ) : (
            <p className="text-sm text-gray-600">{t('babysitting.client.endHint')}</p>
          )}
        </div>
      )}

      {/* 5. Aggiunta bambino */}
      {ATTIVI.includes(stato) && (
        <div className="card space-y-2">
          <p className="font-semibold">{t('babysitting.client.addChild')}</p>
          {r.add_child_request?.stato === 'richiesto' ? (
            <p className="text-sm text-gray-600">{t('babysitting.client.addPending')}</p>
          ) : (
            <>
              {r.add_child_request?.stato === 'accettato' && (
                <p className="text-sm text-green-700">
                  {t('babysitting.client.childAdded', { extra: r.supplemento_applicato ? ` (+${eur(r.supplemento_applicato)})` : '' })}
                </p>
              )}
              {r.add_child_request?.stato === 'rifiutato' && (
                <p className="text-sm text-gray-600">{t('babysitting.client.addRejected')}</p>
              )}
              {addable.length === 0 ? (
                <p className="text-xs text-gray-500">
                  {t('babysitting.client.noOtherCards')}{' '}
                  <Link href="/client/babysitting/bambini" className="text-jobby-accent underline">
                    {t('babysitting.client.createCard')}
                  </Link>
                </p>
              ) : (
                <div className="flex gap-2">
                  <select className="input" value={addCard} onChange={(e) => setAddCard(e.target.value)}>
                    <option value="">{t('babysitting.client.choose')}</option>
                    {addable.map((c) => (
                      <option key={c.card_id} value={c.card_id}>
                        {c.nome} · {etaLabel(c.eta_mesi)}
                      </option>
                    ))}
                  </select>
                  <button
                    onClick={() =>
                      act('add', `/babysitting/richieste/${id}/add-child`, { body: { card_id: addCard }, after: () => setAddCard('') })
                    }
                    disabled={!addCard || !!busy}
                    className="btn-primary text-sm whitespace-nowrap"
                  >
                    {busy === 'add' ? '…' : t('babysitting.client.ask')}
                  </button>
                </div>
              )}
              <p className="text-xs text-gray-500">{t('babysitting.client.addSurcharge')}</p>
            </>
          )}
        </div>
      )}

      {/* 6. Recensione */}
      {stato === 'completata' && (
        <div className="card space-y-3">
          <p className="font-semibold">{t('babysitting.client.howWasIt')}</p>
          <Stars value={rating} onChange={setRating} />
          <textarea className="input" rows={3} placeholder={t('req.commentOptional')} value={comment} onChange={(e) => setComment(e.target.value)} />
          <button
            onClick={() => act('review', `/babysitting/richieste/${id}/review`, { body: { rating, comment } })}
            disabled={!!busy}
            className="btn-primary text-sm"
          >
            {busy === 'review' ? t('req.sending') : t('req.sendReview')}
          </button>
        </div>
      )}
      {r.recensione && (
        <div className="card space-y-1">
          <p className="font-semibold">{t('req.yourReview')}</p>
          <Stars value={r.recensione.rating} size="text-lg" />
          {r.recensione.comment && <p className="text-sm text-gray-700">{r.recensione.comment}</p>}
        </div>
      )}

      {/* Annulla */}
      {(APERTI.includes(stato) || stato === 'confermata') && (
        <button
          onClick={() => act('cancel', cancelPath, { confirm: cancelConfirm })}
          disabled={!!busy}
          className="text-sm text-gray-500 hover:text-red-600"
        >
          {busy === 'cancel' ? t('req.cancelling') : ATTIVI.includes(stato) ? t('babysitting.client.cancelRefund') : t('babysitting.client.cancelRequest')}
        </button>
      )}
    </div>
  )
}

function CodeForm({
  code,
  setCode,
  valid,
  busy,
  label,
  onSubmit,
}: {
  code: string
  setCode: (v: string) => void
  valid: boolean
  busy: boolean
  label: string
  onSubmit: () => void
}) {
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        if (valid) onSubmit()
      }}
      className="flex gap-2"
    >
      <input
        className="input text-center text-2xl tracking-[0.5em] font-bold max-w-[10rem]"
        inputMode="numeric"
        maxLength={4}
        placeholder="0000"
        value={code}
        onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 4))}
      />
      <button type="submit" disabled={!valid || busy} className="btn-primary text-sm">
        {busy ? '…' : label}
      </button>
    </form>
  )
}
