/**
 * Shared type for all translation keys.
 * Adding a new key here will cause a TypeScript error in any language file
 * that doesn't implement it — making missing translations immediately visible.
 */
export interface Translations {
  // ── Menu ──────────────────────────────────────────────────────────────────
  menu: string;
  newSale: string;
  previousPurchases: string;
  cashSettlement: string;

  // ── Main menu options ──────────────────────────────────────────────────────
  giftCard: string;
  bankTerminal: string;
  exchangeSlip: string;
  priceCheck: string;
  fetchFromHandTerminal: string;
  fetchOrder: string;
  parkSale: string;
  parkedSales: string;

  // ── Profile menu ───────────────────────────────────────────────────────────
  switchUser: string;
  yourRole: string;
  sales: string;
  purchaseManager: string;
  language: string;
  norwegian: string;
  danish: string;
  swedish: string;
  english: string;
  logOut: string;
  password: string;
  logIn: string;
  cancel: string;
  incorrectPassword: string;
  editPin: string;
  editPassword: string;
  lockUser: string;

  // ── Customer / Project ─────────────────────────────────────────────────────
  customer: string;
  project: string;
  selectCustomer: string;
  selectProject: string;
  searchPlaceholder: string;
  projectSearchPlaceholder: string;
  noCustomerSelected: string;
  noProjectSelected: string;

  // ── Cart / Order ───────────────────────────────────────────────────────────
  quantity: string;
  perUnit: string;
  discount: string;
  sum: string;
  total: string;
  vat: string;
  toPay: string;
  totalBeforeDiscount: string;
  items: string;
  itemName: string;
  orderLines: string;
  createPackingSlip: string;
  packingSlip: string;
  packingSlipSignature: string;
  signatureRequiredNotice: string;
  signaturePlaceholder: string;
  approveSignature: string;
  clearSignature: string;
  deliveryNote: string;
  regularReceipt: string;
  a4Receipt: string;
  noReceipt: string;
  sendEmail: string;
  salesperson: string;
  saleCompletedToast: string;
  saleFinishFailed: string;
  saleInProgressTitle: string;
  saleInProgressBody: string;
  deleteSale: string;
  saleParkedToast: string;
  saleDeletedToast: string;
  customerNoticeCashOnly: string;
  customerNoticeNoPackingSlip: string;
  parkedByLabel: string;
  parkedCustomerLabel: string;
  parkedBongLabel: string;
  parkedCreatedByLabel: string;
  parkedSumLabel: string;
  showOnlyMySales: string;
  restoreSale: string;
  parkedYou: string;
  noParkedSales: string;
  saleRestoredToast: string;
  parkedItemName: string;
  parkedQuantity: string;
  parkedPerUnit: string;
  parkedDiscount: string;
  parkedTotal: string;
  selectCustomerButton: string;

  // ── Actions ────────────────────────────────────────────────────────────────
  add: string;
  remove: string;
  delete: string;
  return: string;
  undoReturn: string;
  undoDelete: string;
  regretReturn: string;
  returnSuccess: string;
  regretReturnSuccess: string;
  deleteSuccess: string;
  undoDeleteSuccess: string;
  itemLabelDiscontinued: string;
  itemLabelDangerousGoods: string;
  itemLabelFragile: string;
  itemLabelHeavy: string;
  actions: string;
  search: string;
  load: string;

  // ── Inventory search ───────────────────────────────────────────────────────
  addToOrderLine: string;
  itemNumber: string;
  itemText: string;
  supplier: string;
  price: string;
  stock: string;
  info: string;
  warehouse: string;
  stockInStock: string;
  stockInOrder: string;
  stockInPurchase: string;
  stockAvailable: string;
  showMoreWarehouses: string;
  showFewerWarehouses: string;
  action: string;
  noItemsFound: string;
  addMultipleLines: string;
  includeNonStock: string;
  loadStock: string;
  inventory: string;
  nonStockArticle: string;
  addProductLines: string;
  addProductLine: string;
  loadInventoryRow: string;
  emptyCartTitle: string;
  emptyCartBody: string;
  notInStock: string;
  nonStock: string;
  expired: string;
  searchProducts: string;

  // ── Price check ────────────────────────────────────────────────────────────
  checkPriceTitle: string;
  checkPriceDescription: string;

  // ── Pickup order modal ─────────────────────────────────────────────────────
  fetchOrderForPayment: string;
  orderNumber: string;
  orderNumberShort: string;
  noOrdersFound: string;
  fetchForPayment: string;
  searchForOrders: string;
  orderSearchPlaceholder: string;
  orderDate: string;
  phoneNumber: string;
  totalAmount: string;
  prepaid: string;
  remaining: string;
  paymentStatus: string;
  partiallyPaid: string;
  paid: string;
  pending: string;

  // ── PDA Modal ──────────────────────────────────────────────────────────────
  fetchFromHandTerminalTitle: string;
  handTerminalNumber: string;
  handTerminalNumberShort: string;
  fetch: string;

  // ── Payment ────────────────────────────────────────────────────────────────
  paymentSummary: string;
  pay: string;
  payNow: string;
  totalToPay: string;
  remainingAmount: string;
  includeVat: string;
  undo: string;
  paymentCard: string;
  paymentCash: string;
  paymentVipps: string;
  paymentKlarna: string;
  card: string;
  cash: string;
  vipps: string;
  klarna: string;
  showMore: string;
  extraCashWithdrawal: string;
  amountOnCard: string;
  amountInCash: string;
  amountForWithdrawal: string;
  startPayment: string;
  paymentOngoing: string;
  paymentNotFinished: string;
  paidRemainingText: string;
  cardPaymentFailed: string;
  unfinishedPayment: string;
  lockedWhileUnfinished: string;
  continuePayment: string;
  partialCardFailedTitle: string;
  partialCardFailedText: string;
  partialBlockedLeave: string;
  paymentSucceeded: string;
  paymentStartedToast: string;
  cardPaymentRejectedTitle: string;
  cashPaymentRejectedTitle: string;
  paymentRejectedTitle: string;
  noRemainingToPay: string;
  reverseCardPaymentTitle: string;
  reverseCashPaymentTitle: string;
  reversePaymentTitle: string;
  cancelPayment: string;
  paymentCompleted: string;
  printReceipt: string;
  digitalReceipt: string;
  regular: string;
  a4Paper: string;
  email: string;
  sms: string;
  sellerOnSale: string;
  confirm: string;
  confirmPayment: string;
  customerChangeReturn: string;
  printExchangeSlip: string;
  orderDiscount: string;
  sumDiscount: string;
  discountPercent: string;
  close: string;
  save: string;

  // ── Units ──────────────────────────────────────────────────────────────────
  pcs: string;
  m: string;
  m2: string;
  kg: string;
  l: string;

  // ── Date format ────────────────────────────────────────────────────────────
  dateFormat: string;

  // ── Unit conversion modal ──────────────────────────────────────────────────
  conversion: string;
  saveChanges: string;
  changeToReturn: string;
  splitOrderLine: string;
  changeUnitCode: string;

  // ── Price check mode (EBS-11361 / EBS-11395) ────────────────────────────────
  addItemsToCart: string;
  itemsAddedToSale: string;
  priceCheckEmptyTitle: string;
  priceCheckEmptyBody: string;
  priceCheckLockedTitle: string;
  priceCheckLockedDescription: string;
  priceCheckMismatchTitle: string;
  priceCheckMismatchNotificationTitle: string;
  priceCheckMismatchBodyPrefix: string;
  priceCheckMismatchBodyMiddle: string;
  customerLabel: string;
  projectLabel: string;
  noCustomerOnSale: string;
  ok: string;
  closePriceCheckTitle: string;
  closePriceCheckBody: string;
  willNotBeAdded: string;
  itemSingular: string;
  yesLabel: string;
  noLabel: string;
  closeLabel: string;

  // ── Settings modal ─────────────────────────────────────────────────────────
  allowCreateProject: string;
  allowCreateContactPerson: string;
  showPasswordOption: string;

  // ── Create project modal ───────────────────────────────────────────────────
  createNewProject: string;
  createNewProjectTitle: string;
  newProject: string;
  projectId: string;
  address: string;
  address2: string;
  postalCode: string;
  city: string;
  contactPerson: string;
  saveAndCreate: string;
  selectCustomerFirst: string;

  // ── Customer selection modal ───────────────────────────────────────────────
  customerReference: string;
  requisition: string;
  customerReferencePlaceholder: string;
  customerSearchPlaceholder: string;
  specificCustomerNumber: string;
  getCustomerWithSpecificNumber: string;
  getCustomer: string;
  specificCustomerNumberPlaceholder: string;
  getCustomer: string;
  noCustomersFound: string;
  noCustomersFoundTrySpecific: string;
  includeExpiredProjects: string;
  specificProjectNumber: string;
  getProjectWithSpecificNumber: string;
  specificCustomerNumberOnly: string;
  specificProjectNumberOnly: string;
  syncCustomerFromAx: string;
  syncProjectFromAx: string;
  noCustomerSyncHint: string;
  noProjectSyncHint: string;
  customerSyncHint: string;
  projectSyncHint: string;
  customerSyncedFromAx: string;
  projectSyncedFromAx: string;
  customerNotFoundInAx: string;
  projectNotFoundInAx: string;
  syncNeedsFullNumber: string;
  specificProjectNumberPlaceholder: string;
  noProjectsFoundTrySpecific: string;
  syncCustomer: string;
  fetchCustomer: string;
  fetchProject: string;
  syncProject: string;
  syncProjects: string;
  requisitionPlaceholder: string;
  contactPersonPlaceholder: string;
  contactPersonReferencePlaceholder: string;
  namePlaceholder: string;
  address1Placeholder: string;
  address2Placeholder: string;
  phonePlaceholder: string;
  emailPlaceholder: string;
  postalCodePlaceholder: string;
  cityPlaceholder: string;
  accountingPlaceholder: string;
  projectReferencePlaceholder: string;
  idControlPlaceholder: string;

  // ── Customer info card ─────────────────────────────────────────────────────
  customerInfoTitle: string;
  projectInfoTitle: string;
  customerNo: string;
  customerName: string;
  category: string;
  mobile: string;
  emailLabel: string;
  addressTitle: string;
  street: string;
  postalCodeAndCity: string;
  creditTitle: string;
  creditLimit: string;
  availableCredit: string;
  totalBalance: string;
  invoicedBalance: string;
  dueBalance: string;
  projectNo: string;
  projectName: string;
  location: string;
  expirationDate: string;
  expandCustomerDetails: string;
  expandProjectDetails: string;
  collapseCustomerDetails: string;
  collapseProjectDetails: string;
  selectCustomerToView: string;

  // ── Table headers ──────────────────────────────────────────────────────────
  tableHeaderNumber: string;
  tableHeaderName: string;
  tableHeaderCategory: string;
  tableHeaderAddress: string;
  tableHeaderPostalCodeCity: string;
  tableHeaderPostalCode: string;
  tableHeaderCity: string;
  tableHeaderExtNumber: string;

  // ── Tab labels ─────────────────────────────────────────────────────────────
  tabGeneral: string;
  tabDeliveryAddress: string;
  tabOioInformation: string;

  // ── Field labels ───────────────────────────────────────────────────────────
  name: string;
  address1: string;
  vipAddress1: string;
  /** VIP delivery-address line label — Prototype A's three stacked lines */
  vipDeliveryAddress: string;
  phone: string;
  contactPersonReference: string;
  idControl: string;
  projectReference: string;
  oioEan: string;
  oioReference: string;
  oioAccounting: string;
  requisitionRequired: string;
  contactPersonReferenceRequired: string;

  // ── Misc text ──────────────────────────────────────────────────────────────
  selectContact: string;
  createNewContactPerson: string;
  selectEan: string;
  selectContactPerson: string;
  deliveryAddressInfo: string;

  // ── Card scan ─────────────────────────────────────────────────────────────
  cardScanned: string;
  cardScannedDetails: string;
  scannedFieldLabel: string;

  // ── Hovedordre modal ───────────────────────────────────────────────────────
  hovedordre: string;
  velgHovedordre: string;
  searchMainOrder: string;
  searchMainOrderPlaceholder: string;
  fetchMainOrder: string;

  // VIP card (Aspect4 DK / Prototype C)
  tabVipCard: string;
  vipCardRegistered: string;
  vipStatusOpen: string;
  vipStatusBlocked: string;
  vipBlockedInfo: string;
  vipBlockedHardStop: string;
  removeVipCard: string;
  vipCardRemovedToast: string;
  continueAsNormalCustomer: string;
  vipCreditTitle: string;
  vipCreditLimit: string;
  vipCreditUsed: string;
  vipBlockedRemoveItemsOrCard: string;
  vipCreditRemaining: string;
  overCreditLimit: string;
  vipRecipient: string;
  vipRecipientPlaceholder: string;
  vipCannotFinalize: string;
  vipCreditExceededTitle: string;
  vipCreditExceededBody: string;
  vipRemoveItems: string;

  // PRO card (XL-BYG/Aspect4 / Prototype B) — independent from VIP card above
  /** Tender name for the delivery/packing note tender (Prototype B & C) */
  deliveryNoteTender: string;
  /** VIP card active — delivery-note-only rule (Aspect4 DK / Prototype C) */
  vipDeliveryNoteOnly: string;
  // ── Header & main menu ──────────────────────────────────────────────────────
  priceCheckMode: string;
  checkPriceButton: string;
  copyLastReceipt: string;
  openCashDrawer: string;
  cashInOut: string;
  versionInfo: string;
  // ── Profile menu ────────────────────────────────────────────────────────────
  logOff: string;
  yourPinCode: string;
  // ── Customer badge & menu ───────────────────────────────────────────────────
  vipCardBlockedTitle: string;
  vipCardBlockedBody: string;
  vipBadgeOpen: string;
  vipBadgeBlocked: string;
  invoicesForPayment: string;
  edit: string;
  removeCustomer: string;
  cannotChangeCustomerFetchedOrder: string;
  projectMandatoryToast: string;
  fieldMandatoryToast: string;
  contactPersonMandatoryToast: string;
  vipCardAlreadyActiveToast: string;
  noInvoicesForPayment: string;
  invoicesForPaymentPlaceholder: string;
  pickupInvoiceForPayment: string;
  invoiceNumberDueDate: string;
  customerRefShort: string;
  invoice: string;
  invoiceForPayment: string;
  pickupInvoiceTab: string;
  createAccountPaymentTab: string;
  accountPayment: string;
  orderBalance: string;
  amount: string;
  addToSale: string;
  creditNote: string;
  digitsOnlyError: string;
  searchForInvoices: string;
  searchInvoicesPlaceholder: string;
  pickupForPayment: string;
  chooseInvoiceTab: string;
  addToPayment: string;
  removeFromSale: string;
}