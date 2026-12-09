const BASE = process.env.NEXT_PUBLIC_API_URL ?? 'https://api.imba.live'
const TOKEN_KEY = "imba_admin"

export class AdminApiError extends Error {
  constructor(public status: number, message: string) {
    super(message)
  }
}

export function getAdminToken(): string | null {
  if (typeof window === "undefined") return null
  return localStorage.getItem(TOKEN_KEY)
}

export function saveAdminToken(token: string): void {
  localStorage.setItem(TOKEN_KEY, token)
}

export function clearAdminToken(): void {
  localStorage.removeItem(TOKEN_KEY)
}

export async function adminReq<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getAdminToken()
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...(options.headers as Record<string, string> ?? {}),
  }
  if (token) headers["Authorization"] = `Bearer ${token}`

  const res = await fetch(`${BASE}${path}`, { ...options, headers })
  if (!res.ok) {
    const body = await res.json().catch(() => ({}))
    throw new AdminApiError(res.status, body.detail ?? body.error ?? `HTTP ${res.status}`)
  }
  return res.json()
}

export interface Stats {
  users_total: number
  users_new_30d: number
  revenue_30d: number
  active_esims: number
  active_vpns: number
  active_cards: number
  revenue_rub: { total: number; count: number; avg_check: number }
  revenue_usd: { total: number; count: number; avg_check: number }
  registrations_by_day: { date: string; count: number }[]
  same_day_conversions: number
  conversion_pct: number
  revenue_by_day: { date: string; amount: number }[]
}

export interface AdminUser {
  user_id: string
  email: string
  name: string
  telegram_id?: string
  vk_id?: string
  balance: number
  total_paid: number
  is_active: boolean
  plan?: string
  source?: string
  city?: string
  created_at: string
}

export interface AdminUserDetail extends AdminUser {
  is_admin: boolean
  vpn_unlimited: boolean
  payments: Payment[]
  esims: Esim[]
  vpns: VpnSubscription[]
  cards: VirtualCard[]
}

export interface Transaction {
  payment_id: string
  email?: string
  name?: string
  amount: number
  currency: string
  status: string
  provider?: string
  created_at: string
  confirmed_at?: string
  note?: string
}

export interface Plan {
  plan_id: string
  name: string
  slug: string
  price_usd: number
  esim_slots: number
  vpn_included: boolean
  card_slots: number
  period_days: number
  is_active: boolean
  sort_order: number
}

export interface SupportTicket {
  ticket_id: string
  user_id?: string
  email?: string
  name?: string
  status: string
  subject: string
  messages?: number
  created_at: string
  updated_at: string
}

export interface SupportMessage {
  role: 'user' | 'admin' | 'system'
  event?: 'opened' | 'closed' | 'reopened'
  text: string
  at: string
  image_url?: string
  edited_at?: string
}

export interface SupportCustomer {
  campaign_tag: string | null
  campaign_started_at: string | null
  first_touch_at: string | null
  user_id: string
  telegram_id: string | null
  source: string | null
  balance: number
  balance_rub: number | null
  first_month_used: boolean
  language: string
  registered_at: string | null
  vpn_status: string | null
  vpn_expires_at: string | null
  payments_count: number
  payments_total_usd: number
  last_payment_at: string | null
  tickets_total: number
}

export interface SupportTicketDetail {
  ticket_id: string
  user_id?: string
  email?: string | null
  name?: string | null
  status: string
  subject: string
  transcript: SupportMessage[]
  customer?: SupportCustomer | null
  created_at: string
  updated_at: string
}

export interface Esim {
  esim_id: string
  country: string
  label: string
  iccid: string
  data_gb: number
  used_gb: number
  status: string
  expires_at: string
}

export interface VpnTrafficHistoryEntry {
  period: string    // "2026-08"
  bytes: number | null  // null = month not closed yet
}

export interface VpnSubscription {
  vpn_id: string
  plan: string
  server_id: string
  status: string
  expires_at: string
  used_traffic_bytes?: number
  lifetime_traffic_bytes?: number
  traffic_limit_bytes?: number
  remnawave_uuid?: string
  traffic_history?: VpnTrafficHistoryEntry[]
}

export interface VirtualCard {
  card_id: string
  last4: string
  balance: number
  currency: string
  status: string
  expiry_month: number
  expiry_year: number
}

export interface Payment {
  payment_id: string
  user_id: string
  amount: number
  currency: string
  status: string
  created_at: string
  note?: string
}

export function getStats(days = 30) {
  return adminReq<Stats>(`/v1/admin/stats?days=${days}`)
}

export function getUsers(params?: { search?: string; status?: string; source?: string; limit?: number; offset?: number }) {
  const q = new URLSearchParams()
  if (params?.search) q.set("search", params.search)
  if (params?.status) q.set("status", params.status)
  if (params?.source) q.set("source", params.source)
  if (params?.limit != null) q.set("limit", String(params.limit))
  if (params?.offset != null) q.set("offset", String(params.offset))
  const qs = q.toString()
  return adminReq<AdminUser[]>(`/v1/admin/users${qs ? "?" + qs : ""}`)
}

export function getUser(id: string) {
  return adminReq<AdminUserDetail>(`/v1/admin/users/${id}`)
}

export function addBalance(id: string, amount: number, note?: string) {
  return adminReq<{ balance: number }>(`/v1/admin/users/${id}/balance`, {
    method: "POST",
    body: JSON.stringify({ amount, note }),
  })
}

export function toggleUser(id: string) {
  return adminReq<{ is_active: boolean }>(`/v1/admin/users/${id}/toggle`, {
    method: "POST",
  })
}

export function deleteUser(id: string, password: string) {
  return adminReq<{ ok: boolean; deleted_email: string }>(`/v1/admin/users/${id}`, {
    method: "DELETE",
    body: JSON.stringify({ password }),
  })
}

export interface BuyerRow {
  user_id: string
  email: string | null
  name: string | null
  registered_at: string | null
  balance_usd: number
  first_paid_at: string
  last_paid_at: string
  is_new: boolean
  payments: number
  total_usd: number
  providers: string[]
  original: Record<string, number>
}

export interface BuyersProviderStat {
  provider: string
  invoices_created: number
  invoices_paid: number
  conversion_pct: number
  payments: number
  buyers: number
  revenue_usd: number
}

export interface BuyersData {
  stats: {
    days: number
    buyers_period: number
    new_buyers_period: number
    buyers_all_time: number
    repeat_buyers_all_time: number
    users_total: number
    buyer_share_pct: number
    payments_period: number
    revenue_usd_period: number
    revenue_by_currency_period: Record<string, number>
    avg_check_usd: number
    invoices_created_period: number
    invoices_paid_period: number
    conversion_pct: number
  }
  by_provider: BuyersProviderStat[]
  by_day: { date: string; payments: number; revenue_usd: number }[]
  buyers: BuyerRow[]
}

export function getBuyers(days = 30) {
  return adminReq<BuyersData>(`/v1/admin/buyers?days=${days}`)
}

export interface AdRow {
  tag: string
  source: string | null
  campaign: string | null
  creative: string | null
  starts: number
  registered: number
  buyers: number
  payments: number
  revenue_usd: number
  start_to_reg_pct: number | null
  reg_to_buy_pct: number | null
  buyers_all_time: number
  revenue_usd_all_time: number
  spend_usd: number | null
  spend_auto: boolean
  spend_native: Record<string, number> | null
  cpa_usd: number | null
  roi_pct: number | null
}

export interface AdsData {
  days: number
  rows: AdRow[]
  totals: { starts: number; registered: number; buyers: number; revenue_usd: number; spend_usd: number }
  tracking_since: string | null
  tg_ads: { configured: boolean; last_sync: string | null; unattributed_usd: number }
}

export interface AdsSyncResult {
  configured: boolean
  ads?: number
  booked?: Record<string, string>
  tags_updated?: string[]
  skipped_no_rate?: string[]
}

export function syncAdsSpend() {
  return adminReq<AdsSyncResult>(`/v1/admin/ads/sync`, { method: 'POST' })
}

export function getAds(days = 30) {
  return adminReq<AdsData>(`/v1/admin/ads?days=${days}`)
}

export function setAdSpend(tag: string, spend_usd: number) {
  return adminReq<{ ok: boolean }>(`/v1/admin/ads/spend`, {
    method: 'PUT',
    body: JSON.stringify({ tag, spend_usd }),
  })
}

export function getTransactions(params?: { limit?: number; offset?: number; status?: string; currency?: string; provider?: string }) {
  const q = new URLSearchParams()
  if (params?.limit != null) q.set("limit", String(params.limit))
  if (params?.offset != null) q.set("offset", String(params.offset))
  if (params?.status) q.set("status", params.status)
  if (params?.currency) q.set("currency", params.currency)
  if (params?.provider) q.set("provider", params.provider)
  const qs = q.toString()
  return adminReq<Transaction[]>(`/v1/admin/transactions${qs ? "?" + qs : ""}`)
}

export function getSupport(params?: { status?: string; limit?: number; offset?: number }) {
  const q = new URLSearchParams()
  if (params?.status) q.set("status", params.status)
  if (params?.limit != null) q.set("limit", String(params.limit))
  if (params?.offset != null) q.set("offset", String(params.offset))
  const qs = q.toString()
  return adminReq<SupportTicket[]>(`/v1/admin/support${qs ? "?" + qs : ""}`)
}

export function getPlans() {
  return adminReq<Plan[]>("/v1/admin/plans")
}

export function createPlan(body: Omit<Plan, 'plan_id'>) {
  return adminReq<Plan>("/v1/admin/plans", {
    method: "POST",
    body: JSON.stringify(body),
  })
}

export function updatePlan(planId: string, body: Omit<Plan, 'plan_id'>) {
  return adminReq<Plan>(`/v1/admin/plans/${planId}`, {
    method: "PUT",
    body: JSON.stringify(body),
  })
}

export interface Notification {
  id: string
  user_id: string
  email?: string
  notification_type: string
  title: string
  message: string
  channel: string
  is_read: boolean
  created_at: string
  read_at?: string
}

export interface Invoice {
  id: string
  user_id: string
  email?: string
  invoice_number: string
  amount: number
  currency: string
  items?: any[]
  status: string
  issued_at?: string
  due_at?: string
  paid_at?: string
}

export interface ReferralProgram {
  id: string
  referrer_id: string
  referrer_email?: string
  referral_code: string
  name: string | null
  contact: string | null
  note: string | null
  upline_id: string | null
  l1_pct: number
  l2_pct: number
  l3_pct: number
  referrer_bonus: number
  referee_bonus: number
  is_active: boolean
  total_referrals: number
  completed: number
  pending: number
  total_earned: number
  total_earned_l1: number
  total_earned_l2: number
  total_earned_l3: number
  total_paid: number
  pending_payout: number
  payout_wallet: string | null
  payout_period: string
  promo_max_active_codes: number | null
  created_at: string
}

export interface ReferralDefaults {
  l1_pct: number
  l2_pct: number
  l3_pct: number
}

export interface CreateReferralProgramPayload {
  referral_code: string
  name?: string | null
  contact?: string | null
  note?: string | null
  upline_id?: string | null
  l1_pct: number
  l2_pct: number
  l3_pct: number
}

export interface UpdateReferralProgramPayload {
  name?: string | null
  contact?: string | null
  note?: string | null
  upline_id?: string | null
  l1_pct?: number
  l2_pct?: number
  l3_pct?: number
  promo_max_active_codes?: number
}

export interface ReferralPayout {
  id: string
  referral_id?: string
  amount: number
  wallet: string | null
  period: string | null
  status: 'pending' | 'paid'
  tx_hash: string | null
  note: string | null
  requested_at: string | null
  paid_at: string | null
  referral_code?: string
  partner_name?: string | null
}

export interface ReferralConversion {
  id: string
  referral_id: string
  referee_id: string
  referee_email?: string
  status: string
  source: 'link' | 'promo'
  promocode: string | null
  referrer_bonus_paid: boolean
  referee_bonus_paid: boolean
  completed_at?: string
}

export function getNotifications() {
  return adminReq<Notification[]>("/v1/admin/notifications")
}

export function sendNotification(body: { user_id: string; title: string; message: string; type?: string }) {
  return adminReq<Notification>("/v1/admin/notifications/send-to-user", {
    method: "POST",
    body: JSON.stringify(body),
  })
}

export function getInvoices() {
  return adminReq<Invoice[]>("/v1/admin/invoices")
}

export function markInvoicePaid(invoiceId: string) {
  return adminReq<Invoice>(`/v1/admin/invoices/${invoiceId}/mark-paid`, {
    method: "POST",
  })
}

export function getReferralPrograms() {
  return adminReq<ReferralProgram[]>("/v1/admin/referrals")
}

export function getReferralConversions(programId: string) {
  return adminReq<ReferralConversion[]>(`/v1/admin/referrals/${programId}/conversions`)
}

export function toggleReferralProgram(programId: string) {
  return adminReq<ReferralProgram>(`/v1/admin/referrals/${programId}/toggle`, {
    method: "POST",
  })
}

export function createReferralProgram(payload: CreateReferralProgramPayload) {
  return adminReq<ReferralProgram>("/v1/admin/referrals", {
    method: "POST",
    body: JSON.stringify(payload),
  })
}

export function updateReferralProgram(programId: string, payload: UpdateReferralProgramPayload) {
  return adminReq<ReferralProgram>(`/v1/admin/referrals/${programId}`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  })
}

export function getReferralDefaults() {
  return adminReq<ReferralDefaults>("/v1/admin/referral-defaults")
}

export function updateReferralDefaults(payload: ReferralDefaults) {
  return adminReq<ReferralDefaults>("/v1/admin/referral-defaults", {
    method: "PATCH",
    body: JSON.stringify(payload),
  })
}

export function recordReferralPayout(programId: string, amount: number, txHash?: string) {
  return adminReq<{ id: string; referral_code: string; total_paid: number; payout: ReferralPayout }>(
    `/v1/admin/referrals/${programId}/payout`,
    { method: "POST", body: JSON.stringify({ amount, tx_hash: txHash || undefined }) },
  )
}

export function getReferralPayouts(programId: string) {
  return adminReq<ReferralPayout[]>(`/v1/admin/referrals/${programId}/payouts`)
}

export function confirmReferralPayout(payoutId: string, txHash: string) {
  return adminReq<ReferralPayout>(`/v1/admin/referrals/payouts/${payoutId}/confirm`, {
    method: "POST",
    body: JSON.stringify({ tx_hash: txHash }),
  })
}

export function getPendingPayoutRequests() {
  return adminReq<ReferralPayout[]>("/v1/admin/referrals/payout-requests")
}

export interface PartnerPromoSettings {
  discount_type: string
  discount_value: number
  max_active_codes: number
}

export function getPartnerPromoSettings() {
  return adminReq<PartnerPromoSettings>("/v1/admin/partner-promo-settings")
}

export function updatePartnerPromoSettings(payload: PartnerPromoSettings) {
  return adminReq<PartnerPromoSettings>("/v1/admin/partner-promo-settings", {
    method: "PATCH",
    body: JSON.stringify(payload),
  })
}

export function maskWallet(wallet: string | null | undefined): string {
  if (!wallet) return "—"
  if (wallet.length <= 12) return wallet
  return `${wallet.slice(0, 6)}…${wallet.slice(-4)}`
}

export function generatePartnerSetupLink(programId: string) {
  return adminReq<{ setup_url: string; expires_at: string }>(
    `/v1/admin/referrals/${programId}/setup-link`,
    { method: "POST" },
  )
}

export interface Subscription {
  id: string
  user_id: string
  email: string
  name?: string
  plan_id: string
  plan_name: string
  plan_slug: string
  price_usd: number
  status: 'active' | 'expired' | 'cancelled'
  auto_renew: boolean
  starts_at: string
  expires_at: string
}

export function getSubscriptions(params?: { status?: string; limit?: number; offset?: number }) {
  const q = new URLSearchParams()
  if (params?.status) q.set("status", params.status)
  if (params?.limit != null) q.set("limit", String(params.limit))
  if (params?.offset != null) q.set("offset", String(params.offset))
  const qs = q.toString()
  return adminReq<Subscription[]>(`/v1/admin/subscriptions${qs ? "?" + qs : ""}`)
}

export function updateSubscription(subId: string, body: {
  plan_id?: string
  status?: string
  auto_renew?: boolean
  extend_days?: number
}) {
  return adminReq<Subscription>(`/v1/admin/subscriptions/${subId}`, {
    method: "PATCH",
    body: JSON.stringify(body),
  })
}

export interface AdminVpnSub {
  id: string
  user_id: string
  email?: string
  name?: string
  plan: string
  server_id?: string
  provider: 'remnawave' | 'mock' | 'unknown'
  status: string
  expires_at?: string
  created_at?: string
  has_key: boolean
}

export function getVpnSubs(params?: { status?: string; provider?: string; limit?: number }) {
  const q = new URLSearchParams()
  if (params?.status) q.set("status", params.status)
  if (params?.provider) q.set("provider", params.provider)
  if (params?.limit != null) q.set("limit", String(params.limit))
  const qs = q.toString()
  return adminReq<AdminVpnSub[]>(`/v1/admin/vpn${qs ? "?" + qs : ""}`)
}

export function recreateVpn(vpnId: string) {
  return adminReq<{ id: string; provider: string; status: string }>(`/v1/admin/vpn/${vpnId}/recreate`, { method: "POST" })
}

export function revokeVpnAdmin(vpnId: string) {
  return adminReq<{ id: string; status: string }>(`/v1/admin/vpn/${vpnId}/revoke`, { method: "POST" })
}

export interface AdminVpnTariff {
  months: number
  price_rub: number
  total_rub: number
  price_usd: number
  total_usd: number
  price_eur: number
  total_eur: number
  badge: string | null
}

export function getAdminVpnTariffs() {
  return adminReq<AdminVpnTariff[]>('/v1/admin/vpn-tariffs')
}

export function updateAdminVpnTariffs(rows: { months: number; total_rub?: number; total_usd?: number; total_eur?: number }[]) {
  return adminReq<AdminVpnTariff[]>('/v1/admin/vpn-tariffs', {
    method: 'PUT',
    body: JSON.stringify(rows),
  })
}

// ---------------------------------------------------------------------------
// Analytics
// ---------------------------------------------------------------------------

export interface GscSummary {
  clicks: number; impressions: number; ctr: number; position: number
}

export interface GscRow {
  query?: string; page?: string; clicks: number; impressions: number; ctr: number; position: number
}

export interface GscDateRow { date: string; clicks: number; impressions: number }

export interface GscData {
  summary: GscSummary
  top_queries: GscRow[]
  top_pages: GscRow[]
  by_date: GscDateRow[]
  site_url: string
  days: number
  cached: boolean
}

export interface MetricaSummary {
  visits: number; pageviews: number; users: number; bounce_rate: number
}

export interface MetricaDateRow { date: string; visits: number; pageviews: number }
export interface MetricaPageRow { page: string; visits: number; pageviews: number }
export interface MetricaSourceRow { source: string; visits: number }

export interface MetricaData {
  summary: MetricaSummary
  by_date: MetricaDateRow[]
  top_pages: MetricaPageRow[]
  sources: MetricaSourceRow[]
  days: number
  cached: boolean
}

export function getGscStats(days = 28) {
  return adminReq<GscData>(`/v1/admin/analytics/gsc?days=${days}`)
}

export function getMetricaStats(days = 28) {
  return adminReq<MetricaData>(`/v1/admin/analytics/metrica?days=${days}`)
}

export function clearAnalyticsCache() {
  return adminReq<{ ok: boolean }>("/v1/admin/analytics/cache/clear", { method: "POST" })
}

// ---------------------------------------------------------------------------
// Promocodes
// ---------------------------------------------------------------------------

export interface Promocode {
  id: string
  code: string
  description: string | null
  discount_type: 'percent' | 'fixed' | 'vpn_trial'
  discount_value: number
  current_uses: number
  max_uses: number | null
  is_active: boolean
  valid_from: string | null
  valid_until: string | null
  referral_program_id: string | null
  referral_partner_name: string | null
}

export interface CreatePromocodePayload {
  code: string
  description?: string
  discount_type: string
  discount_value: number
  max_uses?: number | null
  valid_until?: string | null
  referral_program_id?: string | null
}

export function listPromocodes() {
  return adminReq<Promocode[]>("/v1/admin/promocodes")
}

export function createPromocode(payload: CreatePromocodePayload) {
  return adminReq<Promocode>("/v1/admin/promocodes", {
    method: "POST",
    body: JSON.stringify(payload),
  })
}

export function togglePromocode(promoId: string) {
  return adminReq<{ is_active: boolean }>(`/v1/admin/promocodes/${promoId}/toggle`, {
    method: "POST",
  })
}

export function toggleVpnUnlimited(userId: string) {
  return adminReq<{ ok: boolean; vpn_unlimited: boolean }>(
    `/v1/admin/users/${userId}/vpn-unlimited`,
    { method: 'POST' },
  )
}

export interface VpnTrafficStat {
  user_id: string
  vpn_id: string
  used_traffic_bytes: number
  lifetime_traffic_bytes: number
  traffic_limit_bytes: number
}

export function getVpnTrafficStats() {
  return adminReq<VpnTrafficStat[]>('/v1/admin/vpn-traffic-stats')
}

export function getSupportTicket(ticketId: string) {
  return adminReq<SupportTicketDetail>(`/v1/admin/support/${ticketId}`)
}

export function replySupportTicket(ticketId: string, message: string, image_url?: string) {
  return adminReq<{ ticket_id: string; status: string; transcript: SupportMessage[] }>(
    `/v1/admin/support/${ticketId}/reply`,
    { method: "POST", body: JSON.stringify({ message, image_url }) },
  )
}


export function editSupportMessage(ticketId: string, index: number, text: string, resend: boolean) {
  return adminReq<{ ticket_id: string; status: string; transcript: SupportMessage[] }>(
    `/v1/admin/support/${ticketId}/messages/${index}`,
    { method: "PATCH", body: JSON.stringify({ text, resend }) },
  )
}


export function deleteSupportMessage(ticketId: string, index: number) {
  return adminReq<{ ticket_id: string; status: string; transcript: SupportMessage[] }>(
    `/v1/admin/support/${ticketId}/messages/${index}`,
    { method: "DELETE" },
  )
}


export interface SupportTemplate {
  id: string
  title: string
  text: string
  sort_order: number
}

export function getSupportTemplates() {
  return adminReq<SupportTemplate[]>("/v1/admin/support-templates")
}

export function createSupportTemplate(title: string, text: string) {
  return adminReq<SupportTemplate>("/v1/admin/support-templates", {
    method: "POST", body: JSON.stringify({ title, text }),
  })
}

export function updateSupportTemplate(id: string, title: string, text: string) {
  return adminReq<SupportTemplate>(`/v1/admin/support-templates/${id}`, {
    method: "PATCH", body: JSON.stringify({ title, text }),
  })
}

export function deleteSupportTemplate(id: string) {
  return adminReq<{ ok: boolean }>(`/v1/admin/support-templates/${id}`, { method: "DELETE" })
}


export function setSupportStatus(ticketId: string, status: string) {
  return adminReq<{ ticket_id: string; status: string; transcript: SupportMessage[] }>(
    `/v1/admin/support/${ticketId}/status`,
    { method: "PATCH", body: JSON.stringify({ status }) },
  )
}

// ── Announcements: posts to the Telegram channels and DMs to bot subscribers ──
export interface AnnouncementTarget {
  id: string
  kind: 'channel' | 'dm'
  label: string
  bot: string
  candidates: number | null
}

export type AnnouncementResult =
  | { kind: 'channel'; message_id: number; url: string }
  | { kind: 'test'; sent: boolean }
  | { kind: 'dm'; job_id: string; total: number }

export interface AnnouncementJob {
  id: string
  target: string
  total: number
  sent: number
  skipped: number
  failed: number
  done: boolean
}

export function getAnnouncementTargets() {
  return adminReq<AnnouncementTarget[]>("/v1/admin/announcements/targets")
}

export function sendAnnouncement(target: string, text: string, testChatId?: string) {
  return adminReq<AnnouncementResult>("/v1/admin/announcements/send", {
    method: "POST",
    body: JSON.stringify({ target, text, test_chat_id: testChatId || null }),
  })
}

export function getAnnouncementJob(id: string) {
  return adminReq<AnnouncementJob>(`/v1/admin/announcements/jobs/${id}`)
}
