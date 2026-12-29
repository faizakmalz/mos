import { Module } from '@nestjs/common'
import { ConfigModule } from '@nestjs/config'
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler'
import { APP_GUARD } from '@nestjs/core'
import { DatabaseModule } from './database/database.module'
import { HealthModule } from './health/health.module'
import { AuthModule } from './common/auth/auth.module'
import { TenantModule } from './common/middleware/tenant.module'
import { JwtAuthGuard } from './common/auth/guards/jwt-auth.guard'
import { WorkspaceGuard } from './common/guards/workspace.guard'
import { MemberContextGuard } from './common/auth/guards/member-context.guard'
import { PermissionsGuard } from './common/auth/guards/permissions.guard'
// Domain modules
import { IdentityModule } from './modules/auth/auth.module'
import { WorkspaceModule } from './modules/workspace/workspace.module'
import { OrganizationModule } from './modules/organization/organization.module'
import { TeamModule } from './modules/team/team.module'
import { MemberModule } from './modules/member/member.module'
import { ProjectModule } from './modules/project/project.module'
import { TaskModule } from './modules/task/task.module'
import { GoalModule } from './modules/goal/goal.module'
import { WorkflowModule } from './modules/workflow/workflow.module'
import { ActivityModule } from './modules/activity/activity.module'
import { AnalyticsModule } from './modules/analytics/analytics.module'
import { DashboardModule } from './modules/dashboard/dashboard.module'
import { TimelineModule } from './modules/timeline/timeline.module'
import { AiModule } from './modules/ai/ai.module'
import { CommentModule } from './modules/comment/comment.module'
import { MailModule } from './modules/mail/mail.module'
import { NoteModule } from './modules/note/note.module'
import { DocModule } from './modules/docs/doc.module'
import { PortalModule } from './modules/portal/portal.module'
import { StorageModule } from './common/storage/storage.module'
import { NotificationModule } from './modules/notification/notification.module'
import appConfig from './config/app.config'
import databaseConfig from './config/database.config'
import jwtConfig from './config/jwt.config'

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      load: [appConfig, databaseConfig, jwtConfig],
      envFilePath: ['.env.local', '.env', '../../.env.local', '../../.env'],
    }),
    ThrottlerModule.forRoot([
      { name: 'short', ttl: 1000, limit: 30 },
      { name: 'medium', ttl: 10000, limit: 150 },
      { name: 'long', ttl: 60000, limit: 600 },
    ]),
    DatabaseModule,
    TenantModule,
    AuthModule,
    HealthModule,
    // Domain
    IdentityModule,
    WorkspaceModule,
    OrganizationModule,
    TeamModule,
    MemberModule,
    ProjectModule,
    TaskModule,
    GoalModule,
    WorkflowModule,
    ActivityModule,
    DashboardModule,
    AnalyticsModule,
    TimelineModule,
    AiModule,
    CommentModule,
    MailModule,
    NoteModule,
    DocModule,
    PortalModule,
    StorageModule,
    NotificationModule,
  ],
  providers: [
    { provide: APP_GUARD, useClass: ThrottlerGuard },
    { provide: APP_GUARD, useClass: JwtAuthGuard },
    { provide: APP_GUARD, useClass: WorkspaceGuard },
    { provide: APP_GUARD, useClass: MemberContextGuard },
    { provide: APP_GUARD, useClass: PermissionsGuard },
  ],
})
export class AppModule {}
