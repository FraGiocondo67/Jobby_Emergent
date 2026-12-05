'use client'

import { useCallback, useEffect, useState } from 'react'
import { useParams } from 'next/navigation'
import Link from 'next/link'
import { api } from '@/lib/api'
import { useAuth } from '@/lib/AuthContext'
import { ArtConfig, ArtRichiesta, VocePreventivo, errorMessage, eur } from '@/lib/artigiani'
import RichiestaSummary from '@/components/artigiani/RichiestaSummary'
import PreventivoView from '@/components/artigiani/PreventivoView'
import StripeConnectCard from '@/components/StripeConnectCard'
import Stars from '@/components/Stars'

const EMPTY_VOCE: VocePreventivo = { descrizione: '', tipo: 'manodopera', qta: 1, prezzo_unit: 0 }

export default function ProviderArtigianiLavoroPage() {
  const { id } = useParams<{ id: string }>()
  const { user } = useAuth()
  const [r, setR] = useState<ArtRichiesta | null>(null)
  const [config, setConfig] = useState<ArtConfig | null>(null)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState<string | null>(null)

  // Preventivo
  const [esitoScelto, setEsito] = useState('preventivo')
  const [voci, setVoci] = useState<VocePreventivo[]>([{ ...EMPTY_VOCE }])
  const [descrLavoro, setDescrLavoro] = useState('')
  const [tempi, setTempi] = useState('')
  const [secondoApp, setSecondoApp] = useState('')
  const [scomputo, setScomputo] = useState(true)
  // Extra
  const [extraDesc, setExtraDesc] = useState('')
  const [extraImporto, setExtraImporto] = useState('')

  const load = useCallback(async () => {
    try {
      setR(await api<ArtRichiesta>(`/artigiani/richieste/${id}`))
    } catch (err) {
      setLoadError(errorMessage(err))
    }
  }, [id])

  useEffect(() => {
    load()
    api<ArtConfig>('/artigiani/config').then(setConfig).catch(() => {})
  }, [load])

  async function act(key: string, path: string, body?: unknown, confirmText?: string): Promise<boolean> {
    if (confirmText && !confirm(confirmText)) return false
    setBusy(key)
    setError(null)
    try {
      await api(path, { method: 'POST', body })
      await load()
      return true
    } catch (err) {
      setError(errorMessage(err))
      return false
    } finally {
      setBusy(null)
    }
  }

  if (loadError) return <p className="text-sm text-red-600">{loadError}</p>
  if (!r) return <p className="text-gray-400">Caricamento…</p>

  const stato = r.stato ?? ''
  const isMine = !!user && r.provider_scelto === user.id
  const isImpresa = (r.binario ?? 'impresa') === 'impresa'
  const stage2 = config?.mestieri.find((x) => x.id === r.mestiere)?.stage2 ?? true
  const chiamata = (r.pagamento?.holds ?? []).filter((h) => h.kind === 'chiamata').reduce((s, h) => s + (h.amount ?? h.nominale ?? 0), 0)
  const vociValide = voci.filter((v) => v.descrizione.trim() && v.qta > 0 && v.prezzo_unit > 0)
  const lavoroTotale = vociValide.reduce((s, v) => s + v.qta * v.prezzo_unit, 0)
  const daAutorizzare = scomputo ? Math.max(0, lavoroTotale - chiamata) : lavoroTotale
  const myProposal = r.proposte?.find((p) => p.provider_id === user?.id)
  // Mestieri senza fase 2: il preventivo non è un esito ammesso.
  const esito = !stage2 && esitoScelto === 'preventivo' ? 'risolto_diagnosi' : esitoScelto

  function setVoce(i: number, patch: Partial<VocePreventivo>) {
    setVoci((vs) => vs.map((v, j) => (j === i ? { ...v, ...patch } : v)))
  }

  async function sendPreventivo(e: React.FormEvent) {
    e.preventDefault()
    if (esito === 'preventivo' && vociValide.length === 0) {
      setError('Aggiungi almeno una voce con descrizione, quantità e prezzo.')
      return
    }
    const label = config?.esiti.find((x) => x.id === esito)?.it ?? esito
    await act(
      'preventivo',
      `/artigiani/richieste/${id}/preventivo`,
      {
        esito,
        voci: esito === 'preventivo' ? vociValide : [],
        descrizione_lavoro: descrLavoro,
        tempi,
        secondo_appuntamento: secondoApp,
        scomputo_chiamata: scomputo,
      },
      esito === 'preventivo'
        ? `Inviare al cliente un preventivo di ${eur(lavoroTotale)}?`
        : `Chiudere la chiamata come “${label}”? Riceverai solo il diritto di chiamata.`,
    )
  }

  async function sendExtra(e: React.FormEvent) {
    e.preventDefault()
    const importo = Number(extraImporto)
    if (!extraDesc.trim() || !(importo > 0)) return
    const ok = await act('extra', `/artigiani/richieste/${id}/extra`, { descrizione: extraDesc.trim(), importo })
    if (ok) {
      setExtraDesc('')
      setExtraImporto('')
    }
  }

  return (
    <div className="space-y-4 pb-10">
      <Link href="/provider/artigiani/lavori" className="text-sm text-gray-500 hover:underline">
        ← I miei lavori
      </Link>

      <RichiestaSummary r={r} config={config} />

      {!isMine && (
        <div className="card text-sm text-gray-600">
          {myProposal
            ? `Hai proposto ${eur(myProposal.prezzo)}: in attesa che il cliente scelga.`
            : 'Questo lavoro non è assegnato a te.'}
        </div>
      )}

      {isMine && isImpresa && ['confermata', 'preventivo_inviato', 'in_corso'].includes(stato) && <StripeConnectCard compact />}

      {error && <p className="text-sm text-red-600">{error}</p>}

      {/* Diagnosi: esito del sopralluogo / preventivo */}
      {isMine && stato === 'confermata' && r.modalita === 'diagnosi' && (
        <form onSubmit={sendPreventivo} className="card space-y-3">
          <p className="font-semibold">Esito del sopralluogo</p>
          <div className="space-y-1">
            {config?.esiti
              .filter((x) => stage2 || x.id !== 'preventivo')
              .map((x) => (
                <label key={x.id} className="flex items-center gap-2 text-sm">
                  <input type="radio" name="esito" checked={esito === x.id} onChange={() => setEsito(x.id)} />
                  {x.it}
                </label>
              ))}
          </div>

          {esito === 'preventivo' ? (
            <div className="space-y-3">
              <p className="text-sm text-gray-600">Componi il preventivo a voci: il cliente lo accetta o rifiuta dalla sua app.</p>
              {voci.map((v, i) => (
                <div key={i} className="grid grid-cols-12 gap-2 items-end border-b pb-2">
                  <label className="col-span-12 sm:col-span-5 text-xs text-gray-500">
                    Voce
                    <input className="input mt-0.5" value={v.descrizione} onChange={(e) => setVoce(i, { descrizione: e.target.value })} />
                  </label>
                  <label className="col-span-4 sm:col-span-2 text-xs text-gray-500">
                    Tipo
                    <select className="input mt-0.5 px-2" value={v.tipo} onChange={(e) => setVoce(i, { tipo: e.target.value })}>
                      <option value="manodopera">Manodopera</option>
                      <option value="materiale">Materiale</option>
                    </select>
                  </label>
                  <label className="col-span-3 sm:col-span-2 text-xs text-gray-500">
                    Q.tà
                    <input className="input mt-0.5 px-2" type="number" min={0} step="0.5" value={v.qta} onChange={(e) => setVoce(i, { qta: Number(e.target.value || 0) })} />
                  </label>
                  <label className="col-span-4 sm:col-span-2 text-xs text-gray-500">
                    € cad.
                    <input className="input mt-0.5 px-2" type="number" min={0} step="0.5" value={v.prezzo_unit} onChange={(e) => setVoce(i, { prezzo_unit: Number(e.target.value || 0) })} />
                  </label>
                  <button
                    type="button"
                    onClick={() => setVoci((vs) => (vs.length > 1 ? vs.filter((_, j) => j !== i) : vs))}
                    className="col-span-1 text-gray-400 hover:text-red-600 pb-2"
                    aria-label="Rimuovi voce"
                  >
                    ✕
                  </button>
                </div>
              ))}
              <button type="button" onClick={() => setVoci((vs) => [...vs, { ...EMPTY_VOCE }])} className="text-sm text-jobby-accent underline">
                + Aggiungi voce
              </button>
              <textarea className="input" rows={2} placeholder="Descrizione del lavoro" value={descrLavoro} onChange={(e) => setDescrLavoro(e.target.value)} />
              <div className="grid sm:grid-cols-2 gap-2">
                <input className="input" placeholder="Tempi (es. 1 giornata)" value={tempi} onChange={(e) => setTempi(e.target.value)} />
                <input className="input" placeholder="Secondo appuntamento (es. martedì mattina)" value={secondoApp} onChange={(e) => setSecondoApp(e.target.value)} />
              </div>
              {chiamata > 0 && (
                <label className="flex items-center gap-2 text-sm">
                  <input type="checkbox" checked={scomputo} onChange={(e) => setScomputo(e.target.checked)} />
                  Scala dal preventivo il diritto di chiamata già pagato ({eur(chiamata)})
                </label>
              )}
              <div className="text-sm bg-gray-50 rounded-lg p-2 space-y-0.5">
                <p className="flex justify-between">
                  <span>Totale lavoro</span>
                  <strong>{eur(lavoroTotale)}</strong>
                </p>
                <p className="flex justify-between text-gray-600">
                  <span>Il cliente autorizza ora</span>
                  <span>{eur(daAutorizzare)}</span>
                </p>
              </div>
            </div>
          ) : (
            <p className="text-sm text-gray-600">La chiamata si chiude subito e ricevi il diritto di chiamata già bloccato.</p>
          )}

          <button type="submit" disabled={!!busy} className="btn-primary text-sm">
            {busy === 'preventivo' ? 'Invio…' : esito === 'preventivo' ? 'Invia preventivo' : 'Chiudi la chiamata'}
          </button>
        </form>
      )}

      {/* Prezzo fisso: si completa direttamente */}
      {isMine && stato === 'confermata' && r.modalita === 'paniere' && (
        <div className="card space-y-2">
          <p className="text-sm text-gray-600">Intervento a prezzo fisso: a lavoro finito segnalo come completato.</p>
          <button
            onClick={() => act('complete', `/artigiani/richieste/${id}/complete`, { foto_dopo: [] }, 'Segnare il lavoro come completato? Il pagamento verrà liberato.')}
            disabled={!!busy}
            className="btn-primary text-sm"
          >
            {busy === 'complete' ? 'Attendi…' : 'Lavoro completato'}
          </button>
        </div>
      )}

      {r.preventivo && (
        <div className="card">
          <PreventivoView p={r.preventivo} />
          {stato === 'preventivo_inviato' && <p className="text-sm text-gray-500 mt-2">In attesa della risposta del cliente.</p>}
        </div>
      )}

      {/* In corso: extra + completamento */}
      {!!r.extra_richieste?.length && (
        <div className="card space-y-1">
          <p className="font-semibold text-sm">Extra richiesti</p>
          {r.extra_richieste.map((e) => (
            <p key={e.id} className="text-sm flex justify-between gap-3">
              <span>{e.descrizione}</span>
              <span>
                {eur(e.importo)} ·{' '}
                {e.stato === 'in_attesa' ? <span className="text-amber-700">in attesa</span> : e.stato === 'approvato' ? <span className="text-green-700">approvato</span> : <span className="text-gray-400">rifiutato</span>}
              </span>
            </p>
          ))}
        </div>
      )}

      {isMine && stato === 'in_corso' && (
        <>
          <form onSubmit={sendExtra} className="card space-y-2">
            <p className="font-semibold">Serve un lavoro extra?</p>
            <p className="text-xs text-gray-500">Il cliente deve approvarlo prima che tu lo esegua.</p>
            <div className="flex gap-2">
              <input className="input flex-1" placeholder="Descrizione" value={extraDesc} onChange={(e) => setExtraDesc(e.target.value)} />
              <input className="input w-28" type="number" min={0} step="0.5" placeholder="€" value={extraImporto} onChange={(e) => setExtraImporto(e.target.value)} />
            </div>
            <button type="submit" disabled={!!busy || !extraDesc.trim() || !(Number(extraImporto) > 0)} className="btn-primary text-sm">
              {busy === 'extra' ? 'Invio…' : 'Chiedi approvazione'}
            </button>
          </form>
          <div className="card space-y-2">
            <p className="text-sm text-gray-600">Lavoro finito? Segnalo come completato: il pagamento di tutte le fasi viene liberato.</p>
            <button
              onClick={() => act('complete', `/artigiani/richieste/${id}/complete`, { foto_dopo: [] }, 'Segnare il lavoro come completato? Il pagamento verrà liberato.')}
              disabled={!!busy}
              className="btn-primary text-sm"
            >
              {busy === 'complete' ? 'Attendi…' : 'Lavoro completato'}
            </button>
          </div>
        </>
      )}

      {(stato === 'completata' || stato === 'recensita') && (
        <div className="card space-y-2">
          <p className="font-semibold">Lavoro chiuso</p>
          {r.esito && r.esito !== 'preventivo' && (
            <p className="text-sm text-gray-600">Esito: {config?.esiti.find((e) => e.id === r.esito)?.it ?? r.esito}</p>
          )}
          {r.garanzia_richiesta && <p className="text-sm text-amber-700">Il cliente ha aperto una richiesta di garanzia.</p>}
          {r.recensione ? (
            <>
              <Stars value={r.recensione.rating} size="text-xl" />
              {r.recensione.comment && <p className="text-sm text-gray-700">{r.recensione.comment}</p>}
            </>
          ) : (
            <p className="text-sm text-gray-500">In attesa della recensione del cliente.</p>
          )}
        </div>
      )}
    </div>
  )
}
