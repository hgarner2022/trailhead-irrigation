import "server-only"
import type { AnyHandler } from "../core/handler"
import { alertsDismiss } from "./alerts/handlers"
import { apiKeysList, apiKeysCreate, apiKeysRevoke } from "./apikeys/handlers"
import { areasList, areasCreate, areasUpdate, areasDelete } from "./areas/handlers"
import { bookingsCreate, bookingsCreatePass, bookingsPassDays, bookingsCardSession, bookingsCardSaved, bookingsCancel, bookingsKnownAddress, bookingsKnownEmail } from "./bookings/handlers"
import { checklistList, checklistUpdate } from "./checklist/handlers"
import { conversationsList, conversationsGet, conversationsMarkRead, conversationsMarkUnread } from "./conversations/handlers"
import { customersList, customersGet, customersCreate, customersUpdate, consentsList, consentsRecord } from "./customers/handlers"
import { customersSendCardUpdateLink } from "./customers/card-link"
import { customersArchive, customersUnarchive, customersSetDoNotService, customersSetContactBy } from "./customers/standing"
import { customersDelete } from "./customers/delete"
import { jobsCancel } from "./jobs/cancel"
import { jobsCreate } from "./jobs/handlers"
import { linesAdd, linesUpdate, linesCancel } from "./lines/handlers"
import { eventsList, eventsNote } from "./events/handlers"
import { invoicesSend, invoicesList, invoicesGet, invoicesRemind, invoicesCancel, invoicesPayView, invoicesRows, invoicesPayWithSavedCard, invoicesChargeCard, invoicesResend } from "./invoices/handlers"
import { mirrorUpsert } from "./mirror/handlers"
import { messagesList, messagesRefreshDelivery, messagesSend } from "./messages/handlers"
import { organizationGet } from "./organization/handlers"
import { passesList, passesGet, passesCreate, passesActivate, passesConsent, passesCancel, passesResendConfirmation, passesSendCardUpdateLink, passesStartCardUpdate, passesUpdatePreference, passesAddInspection, passesInspectionDays, passesSkipVisit } from "./passes/handlers"
import { passesSell } from "./passes/sell"
import { paymentsList, paymentsRecord, paymentsRefund } from "./payments/handlers"
import { paymentsChargeCard } from "./payments/charge"
import { peopleList, peopleCreate, peopleUpdate, peopleDeactivate, peopleMe, peopleUpdateMe } from "./people/handlers"
import { peopleSetPhoto, peopleRemovePhoto } from "./people/photo"
import { photosAdd, photosList, photosListForJob, photosRemove, photosUpdate } from "./photos/handlers"
import { bookingsAddPhoto, requestsAddPhoto, requestsPhotos } from "./photos/request-handlers"
import { propertiesAtAddress, propertiesCreate, propertiesUpdate } from "./properties/handlers"
import { quotesApprove, quotesArchive, quotesChangeService, quotesCreate, quotesCreateFromJob, quotesDecline, quotesGet, quotesList, quotesMarkApproved, quotesFinishDeposit, quotesRemind, quotesRevise, quotesSend, quotesSetDeposit, quotesStartDeposit, quotesUpdateLines, quotesView } from "./quotes/handlers"
import { quotesDelete } from "./quotes/delete"
import { requestsDelete } from "./requests/delete"
import { requestsArchive, requestsCreate, requestsCreateJob, requestsGet, requestsList, requestsMarkSeen, requestsSendQuote } from "./requests/handlers"
import { visitsCancelSelf } from "./portal/cancel"
import { jobsGet, jobsList } from "./portal/jobs"
import { consentSetEmailMarketing, consentUnsubscribe, customersSetEmailMarketing } from "./consent/handlers"
import { customersMe, customersStartCardUpdate, customersUpdateSelf, propertiesUpdateSelf } from "./portal/me"
import { paymentsReceipt } from "./portal/receipt"
import { scheduleWeek, scheduleDay, scheduleSlots, scheduleOfferDays, scheduleHold } from "./schedule/handlers"
import { scheduleSuggest } from "./schedule/suggest"
import { scheduleCheck, scheduleFindTime } from "./schedule/find"
import { scheduleTimeOffList, scheduleTimeOffAdd, scheduleTimeOffRemove, scheduleTimeOffRequests, scheduleTimeOffWithdraw, scheduleTimeOffDecide } from "./schedule/time-off"
import { servicesList, servicesCreate, servicesUpdate, servicesDeactivate, servicesDelete } from "./services/handlers"
import { settingsGet, settingsUpdate, settingsChangesList } from "./settings/handlers"
import { reportsRevenue } from "./reports/revenue"
import { reportsProductsAndServices } from "./reports/products-and-services"
import { reportsQuotes } from "./reports/quotes"
import { reportsSeasonPass } from "./reports/season-pass"
import { reportsEfficiency } from "./reports/efficiency"
import { visitsList, visitsGet, visitsMove, visitsConfirm, visitsStretch, visitsRequestMove, visitsLinkRequest, visitsAreaDays, visitsPick } from "./visits/handlers"
import { visitsMarkClosed } from "./visits/money"
import { visitsNotifyMove, visitsNotifyPreview } from "./visits/notify"
import { visitsCancel, visitsCreate, visitsMarkNotDone, visitsUpdate } from "./visits/office"
import { webhooksList, webhooksCreate, webhooksDelete, webhooksTest } from "./webhooks/handlers"

/** Every operation of the API, in the order the docs list them. The OpenAPI document, the MCP tools and the routes all read this array. */
export const handlers: AnyHandler[] = [
  alertsDismiss,
  apiKeysList, apiKeysCreate, apiKeysRevoke,
  areasList, areasCreate, areasUpdate, areasDelete,
  bookingsCreate, bookingsCreatePass, bookingsPassDays, bookingsCardSession, bookingsCardSaved, bookingsCancel, bookingsAddPhoto, bookingsKnownAddress, bookingsKnownEmail,
  checklistList, checklistUpdate,
  conversationsList, conversationsGet, conversationsMarkRead, conversationsMarkUnread,
  customersList, customersGet, customersCreate, customersUpdate, customersArchive, customersUnarchive, customersSetDoNotService, customersSetContactBy, customersDelete, consentsList, consentsRecord, consentSetEmailMarketing, consentUnsubscribe, customersSetEmailMarketing, customersMe, customersUpdateSelf, customersStartCardUpdate, customersSendCardUpdateLink,
  eventsList, eventsNote,
  invoicesSend, invoicesList, invoicesGet, invoicesRemind, invoicesCancel, invoicesPayView, invoicesRows, invoicesPayWithSavedCard, invoicesChargeCard, invoicesResend,
  jobsCreate, jobsCancel, jobsList, jobsGet, visitsCancelSelf,
  linesAdd, linesUpdate, linesCancel,
  messagesList, messagesRefreshDelivery, messagesSend,
  mirrorUpsert,
  organizationGet,
  passesList, passesGet, passesCreate, passesSell, passesActivate, passesConsent, passesCancel, passesResendConfirmation, passesSendCardUpdateLink, passesStartCardUpdate, passesUpdatePreference, passesAddInspection, passesInspectionDays, passesSkipVisit,
  paymentsList, paymentsRecord, paymentsRefund, paymentsChargeCard, paymentsReceipt,
  peopleList, peopleCreate, peopleUpdate, peopleDeactivate, peopleMe, peopleUpdateMe, peopleSetPhoto, peopleRemovePhoto,
  photosAdd, photosList, photosListForJob, photosUpdate, photosRemove,
  propertiesCreate, propertiesUpdate, propertiesAtAddress, propertiesUpdateSelf,
  requestsCreate, requestsList, requestsGet, requestsMarkSeen, requestsSendQuote, requestsCreateJob, requestsArchive, requestsDelete, requestsPhotos, requestsAddPhoto,
  quotesCreate, quotesCreateFromJob, quotesList, quotesGet, quotesUpdateLines, quotesSetDeposit, quotesChangeService, quotesSend, quotesRemind, quotesRevise, quotesMarkApproved, quotesArchive, quotesDelete, quotesView, quotesApprove, quotesDecline, quotesStartDeposit, quotesFinishDeposit,
  scheduleWeek, scheduleDay, scheduleSlots, scheduleOfferDays, scheduleHold, scheduleSuggest, scheduleFindTime, scheduleCheck, scheduleTimeOffList, scheduleTimeOffAdd, scheduleTimeOffRemove, scheduleTimeOffRequests, scheduleTimeOffWithdraw, scheduleTimeOffDecide,
  servicesList, servicesCreate, servicesUpdate, servicesDeactivate, servicesDelete,
  settingsGet, settingsUpdate, settingsChangesList,
  reportsRevenue, reportsProductsAndServices, reportsQuotes, reportsSeasonPass, reportsEfficiency,
  visitsList, visitsGet, visitsMove, visitsConfirm, visitsMarkClosed, visitsStretch, visitsRequestMove, visitsLinkRequest, visitsAreaDays, visitsPick,
  visitsCreate, visitsUpdate, visitsMarkNotDone, visitsCancel, visitsNotifyPreview, visitsNotifyMove,
  webhooksList, webhooksCreate, webhooksDelete, webhooksTest,
]
