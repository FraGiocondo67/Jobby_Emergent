/**
 * Dizionario di riferimento (italiano). Le altre lingue sono tipizzate su
 * questo (`Messages`): tsc segnala ogni chiave mancante. Le stringhe non
 * ancora estratte (scaglioni successivi del Blocco 20) restano scritte in
 * italiano nei componenti.
 *
 * Interpolazione: {nome} → t('chiave', { nome: 'Anna' }).
 */
const it = {
  common: {
    loading: 'Caricamento…',
    language: 'Lingua',
    settings: 'Impostazioni',
    logout: 'Esci',
    providerTag: 'Fornitore',
    switchToProvider: 'Passa a Fornitore',
    switchToClient: 'Passa a Cliente',
    becomeProvider: 'Diventa fornitore',
    becomeClient: 'Diventa anche cliente',
    activating: 'Attivazione…',
    confirmBecomeClient: 'Vuoi attivare anche l’area Cliente per richiedere servizi?',
    becomeClientError: 'Non è stato possibile attivare l’area Cliente. Riprova.',
    stripeReturn: 'Ritorno da Stripe…',
  },
  auth: {
    login: {
      subtitle: 'Accedi al tuo account',
      email: 'Email',
      password: 'Password',
      submit: 'Accedi',
      submitting: 'Accesso…',
      noAccount: 'Non hai un account?',
      register: 'Registrati',
    },
    register: {
      subtitle: 'Crea il tuo account',
      roleQuestion: 'Come vuoi usare JOBBY?',
      roleClient: 'Cliente',
      roleClientDesc: 'Cerco professionisti per pulizie, riparazioni e altri servizi',
      roleProvider: 'Fornitore',
      roleProviderDesc: 'Offro i miei servizi e ricevo richieste di lavoro',
      roleBoth: 'Entrambi',
      roleBothDesc: 'Cerco servizi e ne offro: passi da un’area all’altra quando vuoi',
      name: 'Nome e cognome',
      phoneProvider: 'Telefono (per i clienti che ti scelgono)',
      phoneOptional: 'Telefono (facoltativo)',
      email: 'Email',
      password: 'Password (min. 6 caratteri)',
      submit: 'Registrati',
      submitting: 'Creazione account…',
      haveAccount: 'Hai già un account?',
      login: 'Accedi',
      checkEmailTitle: 'Controlla la tua email',
      checkEmailText: 'Ti abbiamo mandato un link di conferma. Una volta confermato, accedi normalmente.',
      checkEmailProvider: 'Al primo accesso ti chiederemo quali servizi offri per completare il profilo fornitore.',
      goToLogin: 'Vai al login',
    },
    errors: {
      invalidCredentials: 'Email o password non corretti.',
      emailNotConfirmed: 'Devi prima confermare l’email: controlla la posta (anche lo spam).',
      alreadyRegistered: 'Esiste già un account con questa email: accedi.',
      weakPassword: 'Password troppo corta o troppo semplice.',
      rateLimit: 'Troppi tentativi: attendi qualche minuto e riprova.',
      generic: 'Operazione non riuscita. Riprova.',
    },
  },
}

export default it
export type Messages = typeof it
