import { Module } from '@nestjs/common'
import { TypeOrmModule } from '@nestjs/typeorm'
import { DashboardController } from './dashboard.controller'
import { MetricsService } from './metrics.service'
import { DigestService } from './digest.service'
import { DashboardEntity } from './entities/dashboard.entity'
import { DashboardWidgetEntity } from './entities/dashboard-widget.entity'
import { WorkspaceEntity } from '../workspace/entities/workspace.entity'
import { UserEntity } from '../auth/entities/user.entity'
import { AnalyticsModule } from '../analytics/analytics.module'

@Module({
  imports: [
    TypeOrmModule.forFeature([
      DashboardEntity,
      DashboardWidgetEntity,
      WorkspaceEntity,
      UserEntity,
    ]),
    AnalyticsModule,
  ],
  controllers: [DashboardController],
  providers: [MetricsService, DigestService],
  exports: [MetricsService, DigestService],
})
export class DashboardModule {}
