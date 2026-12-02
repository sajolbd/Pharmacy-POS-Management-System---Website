export type PlanCode = 'FREE' | 'BASIC' | 'PROFESSIONAL' | 'ENTERPRISE';
export type BillingCycle = 'MONTHLY' | 'YEARLY';
export type TenantStatus =
  | 'PENDING_APPROVAL'
  | 'TRIAL'
  | 'ACTIVE'
  | 'PAST_DUE'
  | 'SUSPENDED'
  | 'CANCELLED';

export interface PlanLimits {
  maxBranches: number;
  maxUsers: number;
  maxMedicines: number;
  maxMonthlyInvoices: number;
}

export interface PlanFeatures {
  pos: boolean;
  multiBranch: boolean;
  prescriptions: boolean;
  loyalty: boolean;
  purchases: boolean;
  accounting: boolean;
  cashRegister: boolean;
  advancedReports: boolean;
  customRoles: boolean;
  exportPdfExcel: boolean;
  smsNotifications: boolean;
  apiAccess: boolean;
}

export interface SubscriptionPlan {
  _id: string;
  code: PlanCode;
  name: string;
  tagline: string;
  description: string;
  monthlyPrice: number;
  yearlyPrice: number;
  currency: string;
  trialDays: number;
  limits: PlanLimits;
  features: PlanFeatures;
  isPopular: boolean;
  isEnterpriseStyle: boolean;
  isActive: boolean;
  sortOrder: number;
}

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  phone?: string;
  isSuperAdmin: boolean;
  roleKey: string;
  roleName?: string;
  permissions: string[];
  tenantId: string | null;
  allowedBranchIds: string[];
  defaultBranchId: string | null;
}

export interface Branch {
  _id: string;
  name: string;
  code: string;
  address: string;
  phone: string;
  email?: string;
  drugLicenseNumber?: string;
  managerName?: string;
  isMain: boolean;
  isActive: boolean;
}

export interface TenantInfo {
  _id: string;
  tenantCode: string;
  name: string;
  slug: string;
  customSubdomain?: string;
  status: TenantStatus;
  onboardingCompleted: boolean;
  activePlanCode: PlanCode;
  profile: {
    legalName?: string;
    tagline?: string;
    logoUrl?: string;
    email: string;
    phone: string;
    address: string;
    city?: string;
    tradeLicense?: string;
    drugLicense?: string;
    binNumber?: string;
    website?: string;
  };
  settings: {
    currency: string;
    currencySymbol: string;
    vatRate: number;
    vatInclusive: boolean;
    invoicePrefix: string;
    thermalPaperWidth: '58mm' | '80mm';
    showLogoOnReceipt: boolean;
    showBatchOnReceipt: boolean;
    showDoctorOnReceipt: boolean;
    receiptHeader: string;
    receiptFooter: string;
    loyaltyEnabled: boolean;
    loyaltyEarnPerAmount: number;
    loyaltyRedeemValue: number;
    defaultLowStockThreshold: number;
    expiryWarningDays: number;
    paymentMethods: {
      cash: boolean;
      card: boolean;
      bkash: boolean;
      nagad: boolean;
      bank: boolean;
      bkashMerchant?: string;
      nagadMerchant?: string;
      bankDetails?: string;
    };
  };
  createdAt?: string;
}

export interface AnnouncementItem {
  _id: string;
  title: string;
  message: string;
  type: 'INFO' | 'WARNING' | 'MAINTENANCE' | 'PROMO';
  targetPlans: PlanCode[];
  isActive: boolean;
  createdAt: string;
}

export interface LatestPaymentSummary {
  _id: string;
  invoiceNumber: string;
  planCode: PlanCode;
  billingCycle: BillingCycle;
  gateway: 'BKASH' | 'NAGAD' | 'SSLCOMMERZ' | 'MANUAL';
  payerAccount?: string;
  gatewayTransactionId?: string;
  amount: number;
  discountAmount?: number;
  promoCode?: string;
  status: 'PENDING' | 'COMPLETED' | 'FAILED' | 'REFUNDED';
  notes?: string;
  paidAt?: string;
  createdAt?: string;
}

export interface RenewalInfo {
  daysUntilExpiry: number;
  dueDate: string;
  renewalAmount: number;
  billingCycle: BillingCycle;
  needsRenewalSoon: boolean;
  isExpired: boolean;
  /** Period ended but still inside Super Admin grace window (POS usable, payment overdue). */
  inGracePeriod?: boolean;
  gracePeriodDays?: number;
  graceEndsAt?: string | null;
  graceDaysLeft?: number;
}

export interface PaymentInstructions {
  bkashNumber: string;
  nagadNumber: string;
  supportPhone?: string;
  supportEmail?: string;
}

export interface SessionData {
  user: AuthUser;
  tenant: TenantInfo | null;
  branches: Branch[];
  subscription: {
    _id: string;
    planCode: PlanCode;
    billingCycle: BillingCycle;
    status: string;
    currentPeriodEnd: string;
    autoRenew: boolean;
    finalAmount: number;
  } | null;
  latestPayment?: LatestPaymentSummary | null;
  renewalInfo?: RenewalInfo | null;
  paymentInstructions?: PaymentInstructions | null;
  effectivePlan: {
    planCode: PlanCode;
    planName: string;
    limits: PlanLimits;
    features: PlanFeatures;
  } | null;
  usage: {
    branches: number;
    users: number;
    medicines: number;
    monthlyInvoices: number;
  } | null;
  announcements: AnnouncementItem[];
  platformBranding?: {
    platformName: string;
    tagline: string;
  };
}

export interface Medicine {
  _id: string;
  name: string;
  genericName: string;
  brand: string;
  manufacturer: string;
  supplierId?: string | { _id: string; name: string };
  category: string;
  dosageForm: string;
  strength: string;
  unit: string;
  packSize: number;
  barcode: string;
  purchasePrice: number;
  sellingPrice: number;
  activeSellingPrice?: number;
  reorderLevel: number;
  rackLocation?: string;
  prescriptionRequired: boolean;
  isActive: boolean;
  availableStock?: number;
  expiredStock?: number;
  batchCount?: number;
  nearestExpiry?: string | null;
  stockStatus?: 'IN_STOCK' | 'LOW_STOCK' | 'OUT_OF_STOCK';
}

export interface PaginationMeta {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface ApiResponse<T> {
  success: boolean;
  message?: string;
  data: T;
  meta?: PaginationMeta & Record<string, unknown>;
  error?: string;
  code?: string;
}
