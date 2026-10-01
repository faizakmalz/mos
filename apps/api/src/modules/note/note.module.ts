import { Module, forwardRef } from '@nestjs/common'
import { TypeOrmModule } from '@nestjs/typeorm'
import { NoteController } from './note.controller'
import { NoteService } from './note.service'
import { NoteEntity } from './entities/note.entity'
import { ActivityModule } from '../activity/activity.module'

@Module({
  imports: [
    TypeOrmModule.forFeature([NoteEntity]),
    forwardRef(() => ActivityModule),
  ],
  controllers: [NoteController],
  providers: [NoteService],
  exports: [NoteService],
})
export class NoteModule {}