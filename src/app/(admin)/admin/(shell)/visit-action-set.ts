import "server-only"
import type { VisitActions } from "@/app/(admin)/admin/_screens/visit-actions-types"
import { addNote, addProperty, checkDelivery, resendConfirmation, sendCardUpdateLink, sendCustomerCardLink, updateProperty, whoIsAt } from "./actions"
import { addChecklistPhoto, loadChecklist, updateChecklistItem } from "./checklist-actions"
import { addPhoto, removePhoto, showPhoto } from "./photo-actions"
import { createQuote } from "./requests-quotes-actions"
import { checkPlace, findDayTimes, findTimes, suggestDays } from "./schedule-actions"
import { cancelVisit, confirmDay, createVisit, editVisit, chargeCard, markDone, markNotDone, moveVisitTo, notifyMove, notifyPreview, checkMove, putBack, recordPayment, refundPayment, remindBill, sellPass, sendBill, sendOnTheWay, sendText, undoDone } from "./visit-actions"

/** The visit panel's and New visit's actions, as one object the pages hand their screens. */
export const visitActions: VisitActions = {
  move: moveVisitTo,
  confirmDay,
  checkMove,
  notifyPreview,
  notifyMove,
  putBack,
  markDone,
  undoDone,
  chargeCard,
  recordPayment,
  refundPayment,
  sendBill,
  remindBill,
  markNotDone,
  edit: editVisit,
  addNote,
  photos: { add: addPhoto, show: showPhoto, remove: removePhoto },
  checklist: { list: loadChecklist, update: updateChecklistItem, addPhoto: addChecklistPhoto },
  cancel: cancelVisit,
  updateProperty,
  addProperty,
  whoIsAt,
  sendText,
  checkDelivery,
  sendOnTheWay,
  resendConfirmation,
  sendCardUpdateLink,
  sendCustomerCardLink,
  suggest: suggestDays,
  times: { find: findTimes, day: findDayTimes, check: checkPlace },
  createVisit,
  createQuote,
  sellPass,
}
