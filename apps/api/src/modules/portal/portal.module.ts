import { Module, forwardRef } from '@nestjs/common'
import { TypeOrmModule } from '@nestjs/typeorm'
import { PortalController } from './portal.controller'
import { PublicPortalController } from './public-portal.controller'
import { PortalService } from './portal.service'
import { ProjectPortalLinkEntity } from './entities/project-portal-link.entity'
import { PortalDeliverableEntity } from './entities/portal-deliverable.entity'
import { PortalCommentEntity } from './entities/portal-comment.entity'
import { ProjectEntity } from '../project/entities/project.entity'
import { ActivityModule } from '../activity/activity.module'

@Module({
  imports: [
    TypeOrmModule.forFeature([
      ProjectPortalLinkEntity,
      PortalDeliverableEntity,
      PortalCommentEntity,
      ProjectEntity,
    ]),
    forwardRef(() => ActivityModule),
  ],
  controllers: [PortalController, PublicPortalController],
  providers: [PortalService],
  exports: [PortalService],
})
export class PortalModule {}
