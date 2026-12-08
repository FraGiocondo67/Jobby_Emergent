import { defineNs } from '../tree'

export default defineNs({
  stato: {
    bozza: ['Bozza', 'Draft', 'Entwurf', 'Brouillon', 'Черновик'],
    pubblicata: ['In cerca di un professionista', 'Looking for a professional', 'Suche nach einem Anbieter', 'Recherche d’un professionnel', 'Поиск специалиста'],
    in_matching: ['In cerca di un professionista', 'Looking for a professional', 'Suche nach einem Anbieter', 'Recherche d’un professionnel', 'Поиск специалиста'],
    con_proposte: ['Proposte ricevute', 'Proposals received', 'Angebote erhalten', 'Propositions reçues', 'Есть предложения'],
    confermata: ['Confermata', 'Confirmed', 'Bestätigt', 'Confirmée', 'Подтверждена'],
    in_corso: ['In corso', 'In progress', 'Läuft', 'En cours', 'Выполняется'],
    completata: ['Completata', 'Completed', 'Abgeschlossen', 'Terminée', 'Завершена'],
    recensita: ['Completata e recensita', 'Completed and reviewed', 'Abgeschlossen und bewertet', 'Terminée et évaluée', 'Завершена, отзыв оставлен'],
    annullata: ['Annullata', 'Cancelled', 'Storniert', 'Annulée', 'Отменена'],
    attesaQr: ['In attesa di conferma (QR/codice)', 'Awaiting confirmation (QR/code)', 'Wartet auf Bestätigung (QR/Code)', 'En attente de confirmation (QR/code)', 'Ожидает подтверждения (QR/код)'],
  },
  err: {
    not_in_progress: ['Il lavoro non risulta iniziato', 'The job hasn’t started', 'Der Auftrag hat nicht begonnen', 'Le travail n’a pas commencé', 'Работа не начата'],
    provider_not_onboarded: ['Il professionista non ha ancora completato la configurazione dei pagamenti', 'The professional hasn’t finished setting up payouts', 'Der Anbieter hat die Zahlungseinrichtung noch nicht abgeschlossen', 'Le professionnel n’a pas terminé la configuration des paiements', 'Специалист ещё не настроил выплаты'],
    invalid_code: ['Codice non valido: controlla le 6 cifre', 'Invalid code: check the 6 digits', 'Ungültiger Code: Prüfe die 6 Ziffern', 'Code invalide : vérifiez les 6 chiffres', 'Неверный код: проверьте 6 цифр'],
    not_your_delivery: ['Questo QR/codice non appartiene a un tuo lavoro', 'This QR/code doesn’t belong to one of your jobs', 'Dieser QR/Code gehört zu keinem deiner Aufträge', 'Ce QR/code ne correspond à aucun de vos travaux', 'Этот QR/код не относится к вашим работам'],
    no_review: ['Non c’è ancora nessuna recensione', 'There’s no review yet', 'Es gibt noch keine Bewertung', 'Il n’y a pas encore d’avis', 'Отзыва пока нет'],
    already_replied: ['Hai già risposto a questa recensione', 'You already replied to this review', 'Du hast auf diese Bewertung bereits geantwortet', 'Vous avez déjà répondu à cet avis', 'Вы уже ответили на этот отзыв'],
  },
  client: {
    listTitle: ['Pulizie — le tue richieste', 'Cleaning — your requests', 'Reinigung — deine Anfragen', 'Ménage — vos demandes', 'Уборка — ваши заявки'],
    newTitle: ['Nuova richiesta Pulizie', 'New cleaning request', 'Neue Reinigungsanfrage', 'Nouvelle demande de ménage', 'Новая заявка на уборку'],
    detailTitle: ['Richiesta Pulizie', 'Cleaning request', 'Reinigungsanfrage', 'Demande de ménage', 'Заявка на уборку'],
    homeType: ['Tipo di abitazione', 'Type of home', 'Wohnungstyp', 'Type de logement', 'Тип жилья'],
    size: ['Metratura', 'Size', 'Wohnfläche', 'Surface', 'Площадь'],
    cleaningType: ['Tipo di pulizia', 'Type of cleaning', 'Art der Reinigung', 'Type de ménage', 'Тип уборки'],
    extra: ['Extra', 'Extras', 'Extras', 'Suppléments', 'Дополнительно'],
    mode: ['Modalità', 'Arrangement', 'Modalität', 'Modalité', 'Формат'],
    recurrence: ['Ricorrenza', 'Frequency', 'Häufigkeit', 'Fréquence', 'Периодичность'],
    flexibility: ['Flessibilità orario', 'Time flexibility', 'Zeitliche Flexibilität', 'Flexibilité horaire', 'Гибкость по времени'],
    confirmPro: ['Confermare questo professionista? Il pagamento verrà bloccato in garanzia fino a fine lavoro.', 'Confirm this professional? The payment will be held until the job is done.', 'Diesen Anbieter bestätigen? Die Zahlung wird bis zum Abschluss vorgemerkt.', 'Confirmer ce professionnel ? Le paiement sera bloqué jusqu’à la fin du travail.', 'Подтвердить этого специалиста? Оплата будет заблокирована до завершения работы.'],
    confirmedInfo: ['Professionista confermato. Quando arriva, sarà lui ad avviare il lavoro dalla sua area.', 'Professional confirmed. When they arrive, they will start the job from their area.', 'Anbieter bestätigt. Bei Ankunft startet er den Auftrag in seinem Bereich.', 'Professionnel confirmé. À son arrivée, il démarrera le travail depuis son espace.', 'Специалист подтверждён. По прибытии он начнёт работу в своём разделе.'],
    inProgressInfo: ['Lavoro in corso. A fine lavoro qui comparirà il QR da mostrare al professionista.', 'Job in progress. When it’s done, a QR to show the professional will appear here.', 'Auftrag läuft. Nach Abschluss erscheint hier der QR-Code für den Anbieter.', 'Travail en cours. À la fin, le QR à montrer au professionnel apparaîtra ici.', 'Работа выполняется. По завершении здесь появится QR-код для специалиста.'],
  },
})
