import { Injectable } from '@nestjs/common'
import { InjectRepository } from '@nestjs/typeorm'
import { ConfigService } from '@nestjs/config'
import { Repository } from 'typeorm'
import { MetricsService } from './metrics.service'
import { RiskService } from '../analytics/risk.service'
import { MailService } from '../mail/mail.service'
import { WorkspaceEntity } from '../workspace/entities/workspace.entity'
import { UserEntity } from '../auth/entities/user.entity'

@Injectable()
export class DigestService {
  constructor(
    private readonly metricsService: MetricsService,
    private readonly riskService: RiskService,
    private readonly mailService: MailService,
    private readonly configService: ConfigService,
    @InjectRepository(WorkspaceEntity)
    private readonly workspaceRepo: Repository<WorkspaceEntity>,
    @InjectRepository(UserEntity)
    private readonly userRepo: Repository<UserEntity>,
  ) {}

  async sendWorkspaceDigest(workspaceId: string, userId: string) {
    const [workspace, user, metrics, riskResult] = await Promise.all([
      this.workspaceRepo.findOne({ where: { id: workspaceId } }),
      this.userRepo.findOne({ where: { id: userId } }),
      this.metricsService.getWorkspaceMetrics(workspaceId),
      this.riskService.findSignals(workspaceId),
    ])

    const appUrl = this.configService.get<string>('APP_URL', 'http://localhost:3000').replace(/\/+$/, '')
    const to = user?.email ?? ''
    if (to) {
      await this.mailService.sendWeeklyDigestEmail({
        to,
        workspaceName: workspace?.name ?? 'Workspace',
        activeProjects: metrics.activeProjects,
        overdueTasks: metrics.overdueTasks,
        riskSignals: riskResult.signals.map((s) => ({
          title: s.title,
          detail: s.detail,
          severity: s.severity,
        })),
        dashboardUrl: `${appUrl}/dashboard`,
      })
    }

    return {
      sentTo: to || null,
      activeProjects: metrics.activeProjects,
      overdueTasks: metrics.overdueTasks,
      riskCount: riskResult.signals.length,
    }
  }
}
