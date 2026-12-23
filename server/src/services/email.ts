import type { EmailDeliveryStatus, LeadIntent, PublicReportResponse } from '@credex/shared'

const CURRENCY = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})

export interface EmailSendResult {
  sent: boolean
  status: EmailDeliveryStatus
}

export interface EmailServiceOptions {
  apiKey?: string | undefined
  fromEmail?: string | undefined
  fetchImpl?: typeof fetch | undefined
  publicBaseUrl?: string | undefined
}

export function createEmailService(options: EmailServiceOptions = {}) {
  const fetchImpl = options.fetchImpl ?? fetch

  return {
    async sendReportEmail(input: {
      to: string
      report: PublicReportResponse
      intent?: LeadIntent | undefined
    }): Promise<EmailSendResult> {
      const apiKey = (options.apiKey ?? process.env.RESEND_API_KEY)?.trim()
      if (!apiKey) {
        return { sent: false, status: 'disabled' }
      }

      const from =
        (options.fromEmail ?? process.env.EMAIL_FROM ?? process.env.RESEND_FROM_EMAIL)?.trim() ||
        'TokenLedger <onboarding@resend.dev>'
      const baseUrl = (options.publicBaseUrl ?? process.env.PUBLIC_BASE_URL ?? '').replace(
        /\/+$/,
        '',
      )
      const shareUrl = baseUrl ? `${baseUrl}/r/${input.report.id}` : `/r/${input.report.id}`
      const savings = CURRENCY.format(input.report.result.totals.monthlySavings)
      const current = CURRENCY.format(input.report.result.totals.currentMonthly)
      const optimised = CURRENCY.format(input.report.result.totals.optimisedMonthly)
      const isAlert = input.intent === 'price-alert'

      const subject = isAlert
        ? 'You are subscribed to TokenLedger price-drop alerts'
        : `Your TokenLedger savings report (${savings}/mo estimated)`

      const textBody = isAlert
        ? [
            'We recorded your price-drop alert request for your TokenLedger stack.',
            '',
            `Saved snapshot: ${shareUrl}`,
            `Current monthly estimate: ${current}`,
            '',
            'Note: In sandbox mode Resend delivers only to the account owner until a custom domain is verified.',
          ].join('\n')
        : [
            'Your TokenLedger LLM Cost Optimizer report is ready.',
            '',
            `Current monthly spend: ${current}`,
            `Optimised monthly spend: ${optimised}`,
            `Estimated monthly savings: ${savings}`,
            '',
            `View and share report: ${shareUrl}`,
            '',
            'Estimates are deterministic from our documented pricing catalog and assumptions.',
          ].join('\n')

      try {
        const response = await fetchImpl('https://api.resend.com/emails', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${apiKey}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            from,
            to: [input.to],
            subject,
            text: textBody,
          }),
          signal: AbortSignal.timeout(5_000),
        })

        if (!response.ok) {
          console.error(`Resend email delivery failed with status ${response.status}.`)
          return { sent: false, status: 'failed' }
        }
        return { sent: true, status: 'sent' }
      } catch (error: unknown) {
        const errorName = error instanceof Error ? error.name : 'UnknownError'
        console.error(`Resend email delivery failed (${errorName}).`)
        return { sent: false, status: 'failed' }
      }
    },
  }
}
