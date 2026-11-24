import { Resend } from 'resend'

if (!process.env['RESEND_API_KEY']) {
  // Fail loudly in production; allow undefined in test environment
  if (process.env['NODE_ENV'] === 'production') {
    throw new Error('RESEND_API_KEY environment variable is not set')
  }
}

export const resend = new Resend(process.env['RESEND_API_KEY'])

export const EMAIL_FROM = 'CodexCampus <noreply@codexcampus.com>'
export const EMAIL_REPLY_TO = 'CodexCampus <team@codexcampus.com>'
export const EMAIL_SUPPORT = 'team@codexcampus.com'
