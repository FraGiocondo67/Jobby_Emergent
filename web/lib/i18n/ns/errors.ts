import { defineNs } from '../tree'

/** Codici d'errore del backend comuni alle verticali (override per verticale
 * in `<verticale>.err.<codice>`). */
export default defineNs({
  network: ['Errore di rete', 'Network error', 'Netzwerkfehler', 'Erreur réseau', 'Ошибка сети'],
  not_found: ['Richiesta non trovata', 'Request not found', 'Anfrage nicht gefunden', 'Demande introuvable', 'Заявка не найдена'],
  forbidden: ['Non hai accesso a questa richiesta', 'You don’t have access to this request', 'Du hast keinen Zugriff auf diese Anfrage', 'Vous n’avez pas accès à cette demande', 'У вас нет доступа к этой заявке'],
  already_closed: ['La richiesta è già chiusa', 'The request is already closed', 'Die Anfrage ist bereits geschlossen', 'La demande est déjà clôturée', 'Заявка уже закрыта'],
  not_invited: ['Non sei tra i professionisti invitati', 'You are not among the invited professionals', 'Du gehörst nicht zu den eingeladenen Anbietern', 'Vous ne faites pas partie des professionnels invités', 'Вы не среди приглашённых специалистов'],
  not_open: ['La richiesta non è più aperta', 'The request is no longer open', 'Die Anfrage ist nicht mehr offen', 'La demande n’est plus ouverte', 'Заявка больше не открыта'],
  proposal_not_found: ['Proposta non trovata', 'Proposal not found', 'Angebot nicht gefunden', 'Proposition introuvable', 'Предложение не найдено'],
  not_confirmed: ['La richiesta non è ancora confermata', 'The request is not confirmed yet', 'Die Anfrage ist noch nicht bestätigt', 'La demande n’est pas encore confirmée', 'Заявка ещё не подтверждена'],
  not_in_progress: ['Il lavoro non è in corso', 'The job is not in progress', 'Der Auftrag läuft nicht', 'Le travail n’est pas en cours', 'Работа не выполняется'],
  not_completed: ['Il lavoro non è ancora completato', 'The job is not completed yet', 'Der Auftrag ist noch nicht abgeschlossen', 'Le travail n’est pas encore terminé', 'Работа ещё не завершена'],
  invalid_rating: ['Valutazione non valida (da 1 a 5 stelle)', 'Invalid rating (1 to 5 stars)', 'Ungültige Bewertung (1 bis 5 Sterne)', 'Note invalide (1 à 5 étoiles)', 'Недопустимая оценка (от 1 до 5 звёзд)'],
  no_provider: ['Nessun professionista assegnato', 'No professional assigned', 'Kein Anbieter zugewiesen', 'Aucun professionnel assigné', 'Специалист не назначен'],
  payment_not_held: ['Il pagamento non risulta bloccato in garanzia', 'The payment is not on hold', 'Die Zahlung ist nicht vorgemerkt', 'Le paiement n’est pas bloqué', 'Платёж не заблокирован'],
  provider_not_onboarded: ['Il professionista non ha ancora attivato i pagamenti: scegli un’altra proposta o riprova più tardi', 'The professional hasn’t enabled payouts yet: choose another proposal or try later', 'Der Anbieter hat Auszahlungen noch nicht aktiviert: Wähle ein anderes Angebot oder versuche es später', 'Le professionnel n’a pas encore activé les paiements : choisissez une autre proposition ou réessayez plus tard', 'Специалист ещё не подключил выплаты: выберите другое предложение или попробуйте позже'],
  client_payment_method_missing: ['Aggiungi una carta in “Pagamenti” per confermare un professionista con P.IVA', 'Add a card in “Payments” to confirm a VAT-registered professional', 'Füge unter „Zahlungen“ eine Karte hinzu, um einen gewerblichen Anbieter zu bestätigen', 'Ajoutez une carte dans « Paiements » pour confirmer un professionnel immatriculé', 'Добавьте карту в разделе «Оплата», чтобы подтвердить специалиста с регистрацией ИП'],
  providers_only: ['Funzione riservata ai professionisti', 'For professionals only', 'Nur für Anbieter', 'Réservé aux professionnels', 'Только для специалистов'],
  provider_profile_missing: ['Completa prima il tuo profilo professionista', 'Complete your professional profile first', 'Vervollständige zuerst dein Anbieterprofil', 'Complétez d’abord votre profil professionnel', 'Сначала заполните профиль специалиста'],
  invalid_document: ['Documento non valido', 'Invalid document', 'Ungültiges Dokument', 'Document invalide', 'Недопустимый документ'],
  invalid_binario: ['Modalità di pagamento non valida', 'Invalid payment method', 'Ungültige Zahlungsart', 'Mode de paiement invalide', 'Недопустимый способ оплаты'],
  extra_not_found: ['Extra non trovato o già gestito', 'Extra not found or already handled', 'Extra nicht gefunden oder bereits bearbeitet', 'Supplément introuvable ou déjà traité', 'Доплата не найдена или уже обработана'],
  'lf_ceiling_exceeded:couple_eur': ['Superato il tetto annuo del Libretto Famiglia tra te e questo professionista', 'Annual Libretto Famiglia limit between you and this professional exceeded', 'Jahreslimit des Libretto Famiglia zwischen dir und diesem Anbieter überschritten', 'Plafond annuel du Libretto Famiglia entre vous et ce professionnel dépassé', 'Превышен годовой лимит Libretto Famiglia между вами и этим специалистом'],
  'lf_ceiling_exceeded:family_eur': ['Superato il tetto annuo del tuo Libretto Famiglia', 'Your annual Libretto Famiglia limit has been exceeded', 'Jahreslimit deines Libretto Famiglia überschritten', 'Plafond annuel de votre Libretto Famiglia dépassé', 'Превышен годовой лимит вашего Libretto Famiglia'],
  'lf_ceiling_exceeded:worker_eur': ['Il professionista ha raggiunto il tetto annuo del Libretto Famiglia', 'The professional has reached the annual Libretto Famiglia limit', 'Der Anbieter hat das Jahreslimit des Libretto Famiglia erreicht', 'Le professionnel a atteint le plafond annuel du Libretto Famiglia', 'Специалист достиг годового лимита Libretto Famiglia'],
  'lf_ceiling_exceeded:worker_hours': ['Il professionista ha raggiunto il tetto annuo di ore del Libretto Famiglia', 'The professional has reached the annual Libretto Famiglia hours limit', 'Der Anbieter hat das jährliche Stundenlimit des Libretto Famiglia erreicht', 'Le professionnel a atteint le plafond annuel d’heures du Libretto Famiglia', 'Специалист достиг годового лимита часов Libretto Famiglia'],
  session_expired: ['Sessione scaduta, effettua di nuovo il login', 'Session expired, please sign in again', 'Sitzung abgelaufen, bitte melde dich erneut an', 'Session expirée, reconnectez-vous', 'Сессия истекла, войдите снова'],
})
