'use client'

import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import { api } from '@/lib/api'
import { ArtConfig, ArtRichiesta, errorMessage, eur } from '@/lib/artigiani'
import { useT } from '@/lib/LanguageContext'
import { loc } from '@/lib/i18n'

export default function ArtigianiIncomingPage() {
  const t = useT()
  const [items, setItems] = useState<ArtRichiesta[] | null>(null)
  const [config, setConfig] = useState<ArtConfig | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busyId, setBusyId] = useState<string | null>(null)
  const [messages, setMessages] = useState<Record<string, string>>({})

  const load = useCallback(async () => {
    try {
      setItems(await api<ArtRichiesta[]>('/artigiani/incoming'))
    } catch (err) {
      setError(errorMessage(err))
    }
  }, [])

  useEffect(() => {
    load()
    api<ArtConfig>('/artigiani/config').then(setConfig).catch(() => {})
  }, [load])

  async function respond(rid: string, accept: boolean) {
    if (!accept && !confirm(t('provider.art.confirmReject'))) return
    setBusyId(rid)
    setError(null)
    try {
      await api(`/artigiani/richieste/${rid}/propose`, { method: 'POST', body: { accept, message: messages[rid] ?? '' } })
      await load()
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setBusyId(null)
    }
  }

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-bold text-jobby-navy">{t('provider.art.incomingTitle')}</h1>
      <p className="text-sm text-gray-600">
        {t('provider.art.priceFrom')}{' '}
        <Link href="/provider/artigiani/listino" className="text-jobby-accent underline">
          {t('provider.art.priceListLink')}
        </Link>
        {t('provider.art.addressAfter')}
      </p>

      {error && <p className="text-sm text-red-600">{error}</p>}
      {items === null && !error && <p className="text-gray-400">{t('common.loading')}</p>}
      {items?.length === 0 && (
        <p className="text-gray-500">{t('provider.art.noIncoming')}</p>
      )}

      <div className="space-y-3">
        {items?.map((r) => {
          const m = config?.mestieri.find((x) => x.id === r.mestiere)
          const fascia = r.urgente
            ? config?.fasce_urgenza.find((f) => f.id === r.fascia_urgenza)
            : config?.fasce_orarie.find((f) => f.id === r.fascia_oraria)
          return (
            <div key={r.richiesta_id} className="card space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-semibold">
                    {m?.icon ?? '🛠️'} {m ? loc(m) : r.mestiere}
                    {r.urgente && <span className="ml-2 text-xs text-jobby-accent">{t('artigiani.client.urgentTag')}</span>}
                  </p>
                  <p className="text-xs text-gray-500">
                    {r.modalita === 'paniere' ? t('provider.art.fixedPrice', { name: r.intervento ? loc(r.intervento) : '' }) : t('artigiani.summary.diagnosis')}
                    {' · '}
                    {r.urgente ? (fascia ? loc(fascia) : '') : `${r.data_ora ?? ''} ${fascia ? loc(fascia) : ''}`}
                    {r.binario === 'persona_lf' && ` · ${t('provider.job.lf')}`}
                  </p>
                </div>
                <div className="text-right shrink-0">
                  <p className="text-lg font-bold text-jobby-navy">{eur(r.my_price)}</p>
                  <p className="text-[11px] text-gray-500">{r.modalita === 'paniere' ? t('provider.art.jobLabel') : t('provider.art.callOutLabel')}</p>
                </div>
              </div>
              {r.descrizione && <p className="text-sm text-gray-700">{r.descrizione}</p>}

              {r.my_proposal ? (
                <p className="text-sm text-jobby-accent font-medium">
                  {t('provider.job.proposalSent', { price: eur(r.my_proposal.prezzo) })}
                </p>
              ) : r.my_price == null ? (
                <p className="text-sm text-amber-700">
                  {t('provider.art.missingPrice')}{' '}
                  <Link href="/provider/artigiani/listino" className="underline">
                    {t('provider.art.completeList')}
                  </Link>
                </p>
              ) : (
                <div className="space-y-2">
                  <input
                    className="input text-sm"
                    placeholder={t('provider.art.messagePh')}
                    value={messages[r.richiesta_id] ?? ''}
                    onChange={(e) => setMessages((p) => ({ ...p, [r.richiesta_id]: e.target.value }))}
                    maxLength={300}
                  />
                  <div className="flex gap-2">
                    <button
                      disabled={busyId === r.richiesta_id}
                      onClick={() => respond(r.richiesta_id, true)}
                      className="btn-primary text-sm flex-1"
                    >
                      {t('provider.art.offerAt', { price: eur(r.my_price) })}
                    </button>
                    <button
                      disabled={busyId === r.richiesta_id}
                      onClick={() => respond(r.richiesta_id, false)}
                      className="text-sm text-red-600 underline px-2"
                    >
                      {t('provider.job.reject')}
                    </button>
                  </div>
                </div>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}
