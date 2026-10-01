import { Module } from '@nestjs/common'
import { TypeOrmModule } from '@nestjs/typeorm'
import { DashboardController } from './dashboard.controller'
import { MetricsService } from './metrics.service'
import { DashboardEntity } from './entities/dashboard.entity'
import { DashboardWidgetEntity } from './entities/dashboard-widget.entity'

@Module({
  imports: [TypeOrmModule.forFeature([DashboardEntity, DashboardWidgetEntity])],
  controllers: [DashboardController],
  providers: [MetricsService],
  exports: [MetricsService],
})
export class DashboardModule {}
