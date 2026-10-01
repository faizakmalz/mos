import { Module, forwardRef } from '@nestjs/common'
import { TypeOrmModule } from '@nestjs/typeorm'
import { DocController } from './doc.controller'
import { DocService } from './doc.service'
import { DocEntity } from './entities/doc.entity'
import { ActivityModule } from '../activity/activity.module'

@Module({
  imports: [
    TypeOrmModule.forFeature([DocEntity]),
    forwardRef(() => ActivityModule),
  ],
  controllers: [DocController],
  providers: [DocService],
  exports: [DocService],
})
export class DocModule {}