import { Module, forwardRef } from '@nestjs/common'
import { TypeOrmModule } from '@nestjs/typeorm'
import { WorkspaceController } from './workspace.controller'
import { WorkspaceService } from './workspace.service'
import { WorkspaceEntity } from './entities/workspace.entity'
import { WorkspaceMemberEntity } from './entities/workspace-member.entity'
import { WorkspaceSettingsEntity } from './entities/workspace-settings.entity'
import { MemberModule } from '../member/member.module'

@Module({
  imports: [
    TypeOrmModule.forFeature([
      WorkspaceEntity,
      WorkspaceMemberEntity,
      WorkspaceSettingsEntity,
    ]),
    forwardRef(() => MemberModule),
  ],
  controllers: [WorkspaceController],
  providers: [WorkspaceService],
  exports: [WorkspaceService],
})
export class WorkspaceModule {}
