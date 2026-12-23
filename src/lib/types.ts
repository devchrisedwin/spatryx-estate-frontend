export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPreviousPage: boolean;
}

export interface ApiResult<T> {
  data: T;
  message: string;
  meta?: PaginationMeta;
}

export interface SessionUser {
  id: string;
  email: string | null;
  phone: string | null;
  role: string;
  status: string;
  firstName?: string | null;
  lastName?: string | null;
  displayName?: string | null;
  fullName?: string | null;
  bio?: string | null;
  avatarUrl?: string | null;
  emailVerified?: boolean;
  phoneVerified?: boolean;
  referralCode?: string | null;
  lastLoginAt?: string | null;
  createdAt?: string;
}

export interface AuthSession {
  tokenType: string;
  accessToken: string;
  refreshToken: string;
  refreshExpiresAt: string;
  user: SessionUser;
}

export interface RegistrationStart {
  registrationToken: string;
  email: string;
  phone?: string;
  expiresInSeconds: number;
  debugCode?: string;
}

export interface ListingCard {
  id: string;
  title: string;
  slug: string;
  listingType: string;
  priceKobo: string;
  priceNegotiable: boolean;
  bedrooms: number | null;
  bathrooms: number | null;
  toilets: number | null;
  sizeSqm: string | number | null;
  isFeatured: boolean;
  viewCount: number;
  publishedAt: string | null;
  photos: Array<{ id: string; url: string; isCover: boolean }>;
  category: { id: string; name: string; slug: string } | null;
  state: { id: string; name: string; code: string } | null;
  lga: { id: string; name: string } | null;
  agent: {
    id: string;
    firstName: string | null;
    lastName: string | null;
    displayName: string | null;
    avatarUrl: string | null;
  } | null;
}

export interface HomeFeed {
  featured: ListingCard[];
  newListings: ListingCard[];
}

export interface ServiceStep {
  title: string;
  description?: string;
}

export interface ServiceSummary {
  id: string;
  name: string;
  slug: string;
  summary: string | null;
  iconUrl: string | null;
  basePriceKobo: string;
  currency: string;
  unit: string | null;
}

export interface Service extends ServiceSummary {
  description: string | null;
  inclusions: unknown;
  processSteps: unknown;
  category: { id: string; name: string; slug: string } | null;
}

export interface ServiceDetail extends Service {
  providerServices: Array<{
    customPriceKobo: string | null;
    provider: {
      id: string;
      businessName: string;
      ratingAvg: string | number | null;
      ratingCount: number;
      completedJobs: number;
    };
  }>;
}

export interface ServiceRequestSummary {
  id: string;
  reference: string;
  status: string;
  agreedPriceKobo: string | null;
  scheduledAt: string | null;
  createdAt: string;
  updatedAt: string;
  service: ServiceSummary;
  escrow: { status: string } | null;
  provider: { id: string; businessName: string } | null;
  statusLabel?: string;
}

export interface PaymentIntent {
  id: string;
  reference: string;
  purpose: string;
  amountKobo: string;
  currency: string;
  checkout: { authorizationUrl: string; accessCode: string } | null;
}

export interface Faq {
  id: string;
  question: string;
  answer: string;
  category: string | null;
}

export interface LegalPage {
  type: string;
  title: string;
  content: string;
  updatedAt: string;
}

export interface StateOption {
  id: string;
  name: string;
  code: string;
}

export interface LgaOption {
  id: string;
  name: string;
}

export interface BookingPayload {
  contactPhone: string;
  propertyAddress?: string;
  notes?: string;
  preferredDate?: string;
  stateId?: string;
  lgaId?: string;
}
