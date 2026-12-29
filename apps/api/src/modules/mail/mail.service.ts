import { Injectable, Logger } from '@nestjs/common'
import { ConfigService } from '@nestjs/config'
import { Resend } from 'resend'

export interface SendInviteInput {
  to: string
  workspaceName: string
  inviterName: string
  inviteLink: string
}

export interface SendPasswordResetInput {
  to: string
  resetLink: string
}

export interface SendWeeklyDigestInput {
  to: string
  workspaceName: string
  activeProjects: number
  overdueTasks: number
  riskSignals: Array<{ title: string; detail: string; severity: string }>
  dashboardUrl: string
}

@Injectable()
export class MailService {
  private readonly logger = new Logger(MailService.name)
  private readonly resend: Resend | null
  private readonly fromEmail: string

  constructor(config: ConfigService) {
    const apiKey = config.get<string>('RESEND_API_KEY', '')
    this.fromEmail =
      config.get<string>('RESEND_FROM_EMAIL', '') || 'ManagementOS <onboarding@resend.dev>'
    if (apiKey) {
      this.resend = new Resend(apiKey)
    } else {
      this.resend = null
      this.logger.warn(
        'RESEND_API_KEY is not set. Transactional emails will be logged instead of sent.',
      )
    }
  }

  /**
   * Sends a workspace invitation email. When no Resend API key is configured
   * (e.g. local dev), the invite link is logged so the flow still completes.
   * Never throws — email failures should not block the invite itself.
   */
  async sendInvitationEmail(input: SendInviteInput): Promise<void> {
    const subject = `You're invited to join ${input.workspaceName} on ManagementOS`

    if (!this.resend) {
      this.logger.log(
        `[invite] Would send to ${input.to} (${input.workspaceName}) -> ${input.inviteLink}`,
      )
      return
    }

    try {
      await this.resend.emails.send({
        from: this.fromEmail,
        to: input.to,
        subject,
        html: `<div style="font-family:sans-serif;max-width:560px;margin:auto;padding:24px">
          <h2 style="color:#18181b">You're invited to <strong>${input.workspaceName}</strong></h2>
          <p style="color:#52525b;line-height:1.6">
            ${input.inviterName} has invited you to collaborate on the
            <strong>${input.workspaceName}</strong> workspace in ManagementOS.
          </p>
          <p>
            <a href="${input.inviteLink}" style="display:inline-block;background:#18181b;color:#fff;text-decoration:none;padding:12px 24px;border-radius:8px;font-weight:600">Accept invitation</a>
          </p>
          <p style="color:#a1a1aa;font-size:13px">
            This link expires in 7 days. If you weren't expecting this, you can safely ignore it.
          </p>
        </div>`,
      })
      this.logger.log(`Invitation email sent to ${input.to}`)
    } catch (err) {
      this.logger.error(`Failed to send invitation email to ${input.to}: ${(err as Error).message}`)
    }
  }

  async sendPasswordResetEmail(input: SendPasswordResetInput): Promise<void> {
    const subject = 'Reset your ManagementOS password'

    if (!this.resend) {
      this.logger.log(`[reset-password] Would send to ${input.to} -> ${input.resetLink}`)
      return
    }

    try {
      await this.resend.emails.send({
        from: this.fromEmail,
        to: input.to,
        subject,
        html: `<div style="font-family:sans-serif;max-width:560px;margin:auto;padding:24px">
          <h2 style="color:#18181b">Reset your password</h2>
          <p style="color:#52525b;line-height:1.6">
            We received a request to reset the password for your ManagementOS account.
          </p>
          <p>
            <a href="${input.resetLink}" style="display:inline-block;background:#18181b;color:#fff;text-decoration:none;padding:12px 24px;border-radius:8px;font-weight:600">Reset password</a>
          </p>
          <p style="color:#a1a1aa;font-size:13px">
            This link expires in 1 hour. If you did not request a password reset, you can safely ignore this email.
          </p>
        </div>`,
      })
      this.logger.log(`Password reset email sent to ${input.to}`)
    } catch (err) {
      this.logger.error(
        `Failed to send password reset email to ${input.to}: ${(err as Error).message}`,
      )
    }
  }

  async sendWeeklyDigestEmail(input: SendWeeklyDigestInput): Promise<void> {
    const subject = `Ringkasan Mingguan ${input.workspaceName} — ${input.riskSignals.length} item perlu perhatian`

    if (!this.resend) {
      this.logger.log(
        `[weekly-digest] Would send to ${input.to} (${input.workspaceName}: projects=${input.activeProjects}, overdue=${input.overdueTasks}, risks=${input.riskSignals.length})`,
      )
      return
    }

    const rows = input.riskSignals
      .slice(0, 6)
      .map(
        (r) =>
          `<li style="margin-bottom:8px"><strong>${r.title}</strong> (${r.severity}) — <span style="color:#52525b">${r.detail}</span></li>`,
      )
      .join('')

    try {
      await this.resend.emails.send({
        from: this.fromEmail,
        to: input.to,
        subject,
        html: `<div style="font-family:sans-serif;max-width:600px;margin:auto;padding:24px">
          <h2 style="color:#18181b">Ringkasan Mingguan: ${input.workspaceName}</h2>
          <p style="color:#52525b">Proyek aktif: <strong>${input.activeProjects}</strong> · Tugas terlambat: <strong>${input.overdueTasks}</strong></p>
          ${rows ? `<ul style="padding-left:18px;color:#18181b">${rows}</ul>` : '<p style="color:#15803d">Semua proyek berjalan sesuai jadwal.</p>'}
          <p style="margin-top:20px">
            <a href="${input.dashboardUrl}" style="display:inline-block;background:#4F46E5;color:#fff;text-decoration:none;padding:10px 20px;border-radius:8px;font-weight:600">Buka Dashboard</a>
          </p>
        </div>`,
      })
      this.logger.log(`Weekly digest sent to ${input.to}`)
    } catch (err) {
      this.logger.error(`Failed to send weekly digest to ${input.to}: ${(err as Error).message}`)
    }
  }
}
