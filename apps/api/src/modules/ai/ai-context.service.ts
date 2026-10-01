import { Injectable } from '@nestjs/common'
import { InjectRepository } from '@nestjs/typeorm'
import { Repository } from 'typeorm'
import { AiConversationEntity } from './entities/ai-conversation.entity'

@Injectable()
export class AiContextService {
  constructor(
    @InjectRepository(AiConversationEntity)
    private readonly conversationRepo: Repository<AiConversationEntity>,
  ) {}

  async buildWorkspaceContext(workspaceId: string): Promise<string> {
    const conn = this.conversationRepo.manager

    const [projectStats] = await conn.query(
      `SELECT
         COUNT(*) AS total,
         COUNT(*) FILTER (WHERE status = 'active') AS active,
         COUNT(*) FILTER (WHERE status = 'completed') AS completed
       FROM projects WHERE workspace_id = $1 AND deleted_at IS NULL`,
      [workspaceId],
    )

    const [taskStats] = await conn.query(
      `SELECT
         COUNT(*) AS total,
         COUNT(*) FILTER (WHERE status = 'done') AS done,
         COUNT(*) FILTER (WHERE due_date < NOW() AND status != 'done') AS overdue
       FROM tasks WHERE workspace_id = $1 AND deleted_at IS NULL`,
      [workspaceId],
    )

    const [memberStats] = await conn.query(
      `SELECT COUNT(*) AS total FROM members WHERE workspace_id = $1 AND status = 'active' AND deleted_at IS NULL`,
      [workspaceId],
    )

    return `Workspace context:
- Projects: ${projectStats.total} total, ${projectStats.active} active, ${projectStats.completed} completed
- Tasks: ${taskStats.total} total, ${taskStats.done} done, ${taskStats.overdue} overdue
- Active members: ${memberStats.total}`
  }

  async buildProjectContext(projectId: string, workspaceId: string): Promise<string> {
    const conn = this.conversationRepo.manager

    const [project] = await conn.query(
      `SELECT name, status, priority, progress, due_date FROM projects WHERE id = $1 AND workspace_id = $2`,
      [projectId, workspaceId],
    )

    if (!project) return 'Project not found.'

    const [taskStats] = await conn.query(
      `SELECT
         COUNT(*) AS total,
         COUNT(*) FILTER (WHERE status = 'done') AS done,
         COUNT(*) FILTER (WHERE due_date < NOW() AND status != 'done') AS overdue
       FROM tasks WHERE project_id = $1 AND workspace_id = $2 AND deleted_at IS NULL`,
      [projectId, workspaceId],
    )

    return `Project context:
- Name: ${project.name}
- Status: ${project.status}, Priority: ${project.priority}, Progress: ${project.progress}%
- Due date: ${project.due_date ?? 'not set'}
- Tasks: ${taskStats.total} total, ${taskStats.done} done, ${taskStats.overdue} overdue`
  }
}
