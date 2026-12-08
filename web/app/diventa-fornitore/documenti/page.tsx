'use client'

import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useAuth } from '@/lib/AuthContext'
import { api, ApiError } from '@/lib/api'
import { fileToUpload } from '@/lib/uploads'
import { hasProviderProfile, isProximityBusiness, providerServices } from '@/lib/onboarding'
import AddressField, { AddressValue, EMPTY_ADDRESS, addressCoords } from '@/components/AddressField'
import SignaturePad, { SignaturePadHandle } from '@/components/SignaturePad'

/**
 * Verifica fornitore su web — equivalente dell'onboarding KYC dell'app
 * (frontend/app/provider-onboarding.tsx), backend routers/provider_onboarding.py:
 * 1. profilo fiscale  → POST /onboarding/provider/profile (profile_type, dob ≥ 18, CF/P.IVA, indirizzo, IBAN)
 * 2. documenti        → POST /onboarding/provider/document (id_front, id_back, selfie, presentation, visura)
 *                       + casellario → POST /babysitting/casellario (stessa chiave casellario_doc)
 * 3. solo Libretto Famiglia: delega firmata → POST /onboarding/lf/delega
 * 4. invio            → POST /email/send-otp (auto-verifica, come l'app: l'email è già
 *                       confermata da Supabase per poter accedere) + POST /onboarding/provider/submit
 * Dopo l'invio il fornitore compare in jobby-admin → "Provider in approvazione".
 * Disponibilità settimanale e schermata commissioni dell'app non sono qui: il
 * matching non le usa e /submit non le richiede.
 */

type ProfileType = 'impresa' | 'piva' | 'persona_lf'
type DocKind = 'id_front' | 'id_back' | 'selfie' | 'presentation' | 'visura' | 'casellario'

const PROFILES: { id: ProfileType; icon: string; title: string; desc: string }[] = [
  { id: 'impresa', icon: '🏢', title: 'Società / impresa', desc: 'Società con P.IVA, fattura' },
  { id: 'piva', icon: '🧾', title: 'Partita IVA individuale', desc: 'Lavoratore autonomo con P.IVA' },
  { id: 'persona_lf', icon: '🧍', title: 'Persona fisica', desc: 'Senza P.IVA, pagata con Libretto Famiglia (INPS)' },
]

/** kind dell'upload → chiave in profiles_provider.documents (DOC_KIND_FIELDS nel backend). */
const DOC_FIELD: Record<DocKind, string> = {
  id_front: 'id_document_front',
  id_back: 'id_document_back',
  selfie: 'selfie_document',
  presentation: 'presentation_photo',
  visura: 'visura_camerale',
  casellario: 'casellario_doc',
}

const DOC_LABEL: Record<string, string> = {
  id_document_front: 'Documento d’identità — fronte',
  id_document_back: 'Documento d’identità — retro',
  selfie_document: 'Selfie con il documento in mano',
  presentation_photo: 'Logo o foto dell’attività',
  visura_camerale: 'Visura camerale',
  casellario_doc: 'Casellario giudiziale',
}

const ERRORS: Record<string, string> = {
  minor_not_allowed: 'Per lavorare su JOBBY devi essere maggiorenne',
  invalid_profile_type: 'Scegli il tipo di profilo',
  invalid_document: 'Documento non valido',
  complete_onboarding_first: 'Prima scegli i servizi che offri',
  email_not_verified: 'Email non verificata: esci e rientra, poi riprova',
  profile_incomplete: 'Completa prima il profilo (sezione 1)',
  empty_signature: 'Scrivi il tuo nome e cognome',
  missing_signature_drawing: 'Firma nel riquadro',
}

function msg(err: unknown): string {
  if (err instanceof ApiError) {
    if (err.message.startsWith('missing_documents:')) {
      const keys = err.message.split(':')[1].split(',')
      return `Mancano: ${keys.map((k) => DOC_LABEL[k] ?? k).join(', ')}`
    }
    return ERRORS[err.message] ?? err.message
  }
  return err instanceof Error ? err.message : 'Errore di rete'
}

function maxDob(): string {
  const d = new Date()
  d.setFullYear(d.getFullYear() - 18)
  return d.toISOString().slice(0, 10)
}

export default function DocumentiFornitore() {
  const { user, loading, refresh } = useAuth()
  const router = useRouter()
  const [synced, setSynced] = useState(false)

  const pp = (user?.provider_profile ?? null) as {
    fiscal_data?: Record<string, string> | null
    business_data?: Record<string, string> | null
    documents?: Record<string, unknown> | null
    bio?: string | null
  } | null
  const fiscal = pp?.fiscal_data ?? {}
  const business = pp?.business_data ?? {}
  const docs = (pp?.documents ?? {}) as Record<string, unknown>
  const submitted = !!docs.submitted_at

  // --- 1. profilo fiscale
  const [profileType, setProfileType] = useState<ProfileType | ''>('')
  const [dob, setDob] = useState('')
  const [businessName, setBusinessName] = useState('')
  const [vat, setVat] = useState('')
  const [cf, setCf] = useState('')
  const [address, setAddress] = useState<AddressValue>(EMPTY_ADDRESS)
  const [iban, setIban] = useState('')
  const [bio, setBio] = useState('')
  const [condizione, setCondizione] = useState('nessuna')
  const [condizioni, setCondizioni] = useState<{ id: string; it: string }[]>([])
  const [editProfile, setEditProfile] = useState(false)

  // --- 3. delega LF
  const sigRef = useRef<SignaturePadHandle>(null)
  const [delegaName, setDelegaName] = useState('')
  const [sigEmpty, setSigEmpty] = useState(true)

  const [busy, setBusy] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [done, setDone] = useState(false)

  useEffect(() => {
    refresh().finally(() => setSynced(true))
    api<{ condizioni: { id: string; it: string }[] }>('/onboarding/config')
      .then((c) => setCondizioni(c.condizioni ?? []))
      .catch(() => {})
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    if (loading || !synced) return
    if (!user) router.replace('/login')
    else if (!hasProviderProfile(user)) router.replace('/diventa-fornitore')
  }, [user, loading, synced, router])

  // Precompila con quanto già salvato.
  const [prefilled, setPrefilled] = useState(false)
  useEffect(() => {
    if (!synced || !user || prefilled) return
    setProfileType((fiscal.profile_type as ProfileType) || '')
    setDob(fiscal.dob || '')
    setCf(fiscal.codice_fiscale || '')
    setIban(fiscal.iban || '')
    setCondizione(fiscal.condizione_soggettiva || 'nessuna')
    setBusinessName(business.business_name || '')
    setVat(business.vat_number || '')
    setBio(pp?.bio || '')
    setDelegaName(user.full_name || '')
    if (business.address) {
      const lat = Number(business.last_lat)
      const lng = Number(business.last_lng)
      setAddress({
        text: business.address,
        geo: Number.isFinite(lat) && Number.isFinite(lng) && business.last_lat
          ? { lat, lng, label: business.address, forAddress: business.address, source: 'address' }
          : null,
      })
    }
    setPrefilled(true)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [synced, user, prefilled])

  if (loading || !synced || !user || !pp) {
    return (
      <main className="min-h-screen flex items-center justify-center">
        <p className="text-gray-400">Caricamento…</p>
      </main>
    )
  }

  const savedType = fiscal.profile_type as ProfileType | undefined
  const profileSaved = !!savedType && !editProfile
  const isLF = (profileSaved ? savedType : profileType) === 'persona_lf'
  const isImpresa = (profileSaved ? savedType : profileType) === 'impresa'
  const needsVisura = isImpresa || isProximityBusiness(user)
  const needsCasellario = providerServices(user).includes('babysitting')

  const required: DocKind[] = ['id_front', 'id_back', 'selfie', ...(needsVisura ? (['visura'] as DocKind[]) : []), ...(needsCasellario ? (['casellario'] as DocKind[]) : [])]
  const optional: DocKind[] = isLF ? [] : ['presentation']
  const has = (k: DocKind) => !!docs[DOC_FIELD[k]]
  const docsOk = required.every(has)
  const delegaOk = !isLF || !!docs.lf_delega_signed
  const coords = addressCoords(address)

  const profileValid =
    !!profileType &&
    !!dob &&
    dob <= maxDob() &&
    !!address.text.trim() &&
    (profileType === 'impresa' ? !!businessName.trim() && !!vat.trim() : true) &&
    (profileType === 'piva' ? !!vat.trim() && !!cf.trim() : true) &&
    (profileType === 'persona_lf' ? !!cf.trim() && !!iban.trim() : true)

  async function run(key: string, fn: () => Promise<void>) {
    setBusy(key)
    setError(null)
    try {
      await fn()
    } catch (err) {
      setError(msg(err))
    } finally {
      setBusy(null)
    }
  }

  function saveProfile() {
    return run('profile', async () => {
      await api('/onboarding/provider/profile', {
        method: 'POST',
        body: {
          profile_type: profileType,
          dob,
          business_name: profileType === 'impresa' ? businessName.trim() : undefined,
          vat_number: profileType !== 'persona_lf' ? vat.trim() : undefined,
          codice_fiscale: profileType !== 'impresa' ? cf.trim().toUpperCase() : undefined,
          address: address.text.trim(),
          lat: coords?.lat,
          lng: coords?.lng,
          iban: iban.replace(/\s+/g, '').toUpperCase() || undefined,
          bio: profileType !== 'persona_lf' ? bio.trim() : undefined,
          condizione_soggettiva: profileType === 'persona_lf' ? condizione : undefined,
        },
      })
      await refresh()
      setEditProfile(false)
    })
  }

  function upload(kind: DocKind, file: File | undefined) {
    if (!file) return
    return run(`doc-${kind}`, async () => {
      const image = await fileToUpload(file, { allowPdf: kind === 'visura' || kind === 'casellario' })
      if (kind === 'casellario') await api('/babysitting/casellario', { method: 'POST', body: { image } })
      else await api('/onboarding/provider/document', { method: 'POST', body: { kind, image } })
      await refresh()
    })
  }

  function signDelega() {
    const signature = sigRef.current?.toDataUrl()
    if (!signature) {
      setError('Firma nel riquadro')
      return
    }
    return run('delega', async () => {
      await api('/onboarding/lf/delega', {
        method: 'POST',
        body: { signature_name: delegaName.trim(), signature_svg: signature },
      })
      await refresh()
    })
  }

  function submit() {
    return run('submit', async () => {
      // Come lo step "email" dell'app: la verifica OTP è disattivata lato
      // backend e questo endpoint marca l'email come verificata. Qui l'email è
      // già confermata da Supabase (senza conferma non si accede).
      if (!user?.is_email_verified) {
        await api('/email/send-otp', { method: 'POST', body: { email: user?.email } })
      }
      await api('/onboarding/provider/submit', { method: 'POST' })
      await refresh()
      setDone(true)
    })
  }

  return (
    <div className="min-h-screen">
      <header className="bg-jobby-navy text-white px-6 py-4 flex items-center justify-between">
        <Link href="/provider" className="font-bold text-lg">
          JOBBY <span className="text-white/50 font-normal text-sm">Fornitore</span>
        </Link>
        <Link href="/provider" className="text-sm text-white/70 hover:text-white">
          {submitted ? 'Area fornitore' : 'Continua più tardi'}
        </Link>
      </header>

      <main className="max-w-xl mx-auto px-4 py-6 space-y-5">
        <div className="space-y-1">
          <h1 className="text-xl font-bold text-jobby-navy">Verifica del profilo fornitore</h1>
          <p className="text-sm text-gray-500">
            Per ricevere richieste il team JOBBY deve verificare la tua identità. Servono pochi minuti; puoi interrompere e
            riprendere quando vuoi, ciò che carichi resta salvato.
          </p>
        </div>

        {(submitted || done) && (
          <div className="card border-2 border-green-600 space-y-1">
            <p className="font-semibold text-green-700">✓ Profilo inviato per la verifica</p>
            <p className="text-sm text-gray-600">
              {user.status === 'active'
                ? 'Il tuo profilo è attivo: puoi ricevere richieste.'
                : 'Il team JOBBY lo esaminerà di solito entro 24–48 ore. Riceverai una notifica appena approvato; intanto puoi configurare listini e pagamenti.'}
            </p>
            <Link href="/provider" className="btn-primary inline-block text-sm mt-2">
              Vai all’area fornitore
            </Link>
          </div>
        )}

        {/* 1. Profilo fiscale */}
        <section className="card space-y-3">
          <div className="flex items-center justify-between">
            <p className="font-semibold">1. Chi sei</p>
            {profileSaved && <span className="text-xs font-medium text-green-700">✓ Salvato</span>}
          </div>

          {profileSaved ? (
            <div className="text-sm space-y-1">
              <p>{PROFILES.find((p) => p.id === savedType)?.title}</p>
              {business.business_name && <p className="text-gray-600">{business.business_name}</p>}
              {business.address && <p className="text-gray-600">{business.address}</p>}
              {!submitted && (
                <button type="button" onClick={() => setEditProfile(true)} className="text-jobby-accent text-sm">
                  Modifica
                </button>
              )}
            </div>
          ) : (
            <>
              <div className="space-y-2">
                {PROFILES.map((p) => (
                  <label
                    key={p.id}
                    className={`flex items-start gap-3 rounded-xl border-2 p-3 cursor-pointer ${
                      profileType === p.id ? 'border-jobby-accent bg-orange-50' : 'border-gray-200'
                    }`}
                  >
                    <input type="radio" className="sr-only" checked={profileType === p.id} onChange={() => setProfileType(p.id)} />
                    <span className="text-2xl leading-none">{p.icon}</span>
                    <span>
                      <span className="block font-medium">{p.title}</span>
                      <span className="block text-xs text-gray-500">{p.desc}</span>
                    </span>
                  </label>
                ))}
              </div>

              {profileType && (
                <>
                  <label className="text-sm block">
                    Data di nascita
                    <input className="input mt-1" type="date" max={maxDob()} value={dob} onChange={(e) => setDob(e.target.value)} />
                  </label>
                  {profileType === 'impresa' && (
                    <input className="input" placeholder="Ragione sociale" value={businessName} onChange={(e) => setBusinessName(e.target.value)} />
                  )}
                  {profileType !== 'persona_lf' && (
                    <input className="input" placeholder="Partita IVA" value={vat} onChange={(e) => setVat(e.target.value.toUpperCase())} />
                  )}
                  {profileType !== 'impresa' && (
                    <input className="input" placeholder="Codice fiscale" value={cf} onChange={(e) => setCf(e.target.value.toUpperCase())} />
                  )}
                  <div className="space-y-1">
                    <p className="text-sm">{profileType === 'impresa' ? 'Sede dell’attività' : 'Indirizzo di residenza'}</p>
                    <AddressField value={address} onChange={setAddress} />
                  </div>
                  <label className="text-sm block">
                    IBAN{profileType === 'persona_lf' ? ' (intestato a te)' : ' (facoltativo)'}
                    <input className="input mt-1" placeholder="IT60 X054 …" value={iban} onChange={(e) => setIban(e.target.value.toUpperCase())} />
                  </label>
                  {profileType === 'persona_lf' ? (
                    <label className="text-sm block">
                      Condizione
                      <select className="input mt-1" value={condizione} onChange={(e) => setCondizione(e.target.value)}>
                        {(condizioni.length ? condizioni : [{ id: 'nessuna', it: 'Nessuna' }]).map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.it}
                          </option>
                        ))}
                      </select>
                    </label>
                  ) : (
                    <textarea
                      className="input"
                      rows={3}
                      placeholder="Presentazione per i clienti (facoltativa)"
                      value={bio}
                      onChange={(e) => setBio(e.target.value)}
                    />
                  )}
                  {dob && dob > maxDob() && <p className="text-sm text-red-600">Devi essere maggiorenne.</p>}
                  <div className="flex gap-2">
                    <button type="button" onClick={saveProfile} disabled={!profileValid || !!busy} className="btn-primary text-sm">
                      {busy === 'profile' ? 'Salvataggio…' : 'Salva e continua'}
                    </button>
                    {editProfile && (
                      <button type="button" onClick={() => setEditProfile(false)} className="text-sm text-gray-500 px-3">
                        Annulla
                      </button>
                    )}
                  </div>
                </>
              )}
            </>
          )}
        </section>

        {/* 2. Documenti */}
        <section className={`card space-y-3 ${profileSaved ? '' : 'opacity-50 pointer-events-none'}`}>
          <div className="flex items-center justify-between">
            <p className="font-semibold">2. Documenti</p>
            {docsOk && <span className="text-xs font-medium text-green-700">✓ Completi</span>}
          </div>
          <p className="text-xs text-gray-500">
            Carta d’identità, passaporto o patente, ben leggibili. Dal telefono puoi scegliere una foto o scattarla al momento.
            {needsCasellario && ' Per il babysitting serve anche il certificato del casellario giudiziale.'}
          </p>
          {[...required, ...optional].map((k) => (
            <DocRow
              key={k}
              label={DOC_LABEL[DOC_FIELD[k]]}
              optional={optional.includes(k)}
              done={has(k)}
              busy={busy === `doc-${k}`}
              disabled={!!busy || submitted}
              accept={k === 'visura' || k === 'casellario' ? 'image/*,application/pdf' : 'image/*'}
              onFile={(f) => upload(k, f)}
            />
          ))}
        </section>

        {/* 3. Delega Libretto Famiglia */}
        {isLF && (
          <section className={`card space-y-3 ${profileSaved && docsOk ? '' : 'opacity-50 pointer-events-none'}`}>
            <div className="flex items-center justify-between">
              <p className="font-semibold">3. Delega all’intermediario</p>
              {delegaOk && <span className="text-xs font-medium text-green-700">✓ Firmata</span>}
            </div>
            <p className="text-sm text-gray-600 rounded-lg bg-gray-50 p-3">
              Con la presente delego l’intermediario convenzionato con JOBBY a gestire in mio nome le comunicazioni e gli
              adempimenti relativi al Libretto Famiglia presso l’INPS.
            </p>
            {delegaOk ? (
              <p className="text-xs text-gray-500">
                Ti guideremo nella registrazione sul sito INPS con SPID: potrai ricevere richieste con Libretto Famiglia una
                volta confermata la registrazione.
              </p>
            ) : (
              <>
                <input className="input" placeholder="Nome e cognome" value={delegaName} onChange={(e) => setDelegaName(e.target.value)} />
                <SignaturePad ref={sigRef} onChange={setSigEmpty} />
                <button type="button" onClick={signDelega} disabled={!delegaName.trim() || sigEmpty || !!busy} className="btn-primary text-sm">
                  {busy === 'delega' ? 'Invio…' : 'Firma e accetta'}
                </button>
              </>
            )}
          </section>
        )}

        {/* 4. Invio */}
        {!submitted && !done && (
          <section className="card space-y-3">
            <p className="font-semibold">{isLF ? '4' : '3'}. Invia per la verifica</p>
            <ul className="text-sm space-y-1">
              <Check ok={profileSaved} label="Profilo e dati fiscali" />
              {required.map((k) => (
                <Check key={k} ok={has(k)} label={DOC_LABEL[DOC_FIELD[k]]} />
              ))}
              {isLF && <Check ok={delegaOk} label="Delega Libretto Famiglia" />}
            </ul>
            <button
              type="button"
              onClick={submit}
              disabled={!profileSaved || !docsOk || !delegaOk || !!busy}
              className="btn-primary w-full"
            >
              {busy === 'submit' ? 'Invio…' : 'Invia per la verifica'}
            </button>
          </section>
        )}

        {error && <p className="text-sm text-red-600">{error}</p>}
      </main>
    </div>
  )
}

function Check({ ok, label }: { ok: boolean; label: string }) {
  return (
    <li className={ok ? 'text-green-700' : 'text-gray-500'}>
      {ok ? '✓' : '○'} {label}
    </li>
  )
}

function DocRow({
  label,
  optional,
  done,
  busy,
  disabled,
  accept,
  onFile,
}: {
  label: string
  optional: boolean
  done: boolean
  busy: boolean
  disabled: boolean
  accept: string
  onFile: (f: File | undefined) => void
}) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-xl border p-3">
      <div>
        <p className="text-sm font-medium">
          {label}
          {optional && <span className="text-xs font-normal text-gray-400"> (facoltativo)</span>}
        </p>
        <p className={`text-xs ${done ? 'text-green-700' : 'text-gray-400'}`}>{done ? '✓ Caricato' : 'Da caricare'}</p>
      </div>
      <label className={`text-sm text-jobby-accent whitespace-nowrap ${disabled ? 'opacity-50 pointer-events-none' : 'cursor-pointer'}`}>
        {busy ? 'Caricamento…' : done ? 'Sostituisci' : 'Carica'}
        <input
          type="file"
          accept={accept}
          className="hidden"
          disabled={disabled}
          onChange={(e) => {
            onFile(e.target.files?.[0])
            e.target.value = ''
          }}
        />
      </label>
    </div>
  )
}
