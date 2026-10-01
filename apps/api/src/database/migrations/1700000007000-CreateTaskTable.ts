import { MigrationInterface, QueryRunner } from 'typeorm'

export class CreateTaskTable1700000007000 implements MigrationInterface {
  name = 'CreateTaskTable1700000007000'

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "tasks" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "workspace_id" uuid NOT NULL,
        "created_by" uuid,
        "updated_by" uuid,
        "project_id" uuid NOT NULL,
        "parent_task_id" uuid,
        "title" character varying NOT NULL,
        "description" text,
        "status" character varying NOT NULL DEFAULT 'backlog',
        "priority" character varying NOT NULL DEFAULT 'medium',
        "assignee_id" uuid,
        "reviewer_id" uuid,
        "start_date" date,
        "due_date" date,
        "position" integer NOT NULL DEFAULT 0,
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "deleted_at" TIMESTAMPTZ,
        CONSTRAINT "PK_tasks" PRIMARY KEY ("id"),
        CONSTRAINT "FK_tasks_workspace" FOREIGN KEY ("workspace_id") REFERENCES "workspaces"("id") ON DELETE CASCADE,
        CONSTRAINT "FK_tasks_project" FOREIGN KEY ("project_id") REFERENCES "projects"("id") ON DELETE CASCADE,
        CONSTRAINT "FK_tasks_parent" FOREIGN KEY ("parent_task_id") REFERENCES "tasks"("id") ON DELETE SET NULL
      )
    `)
    await queryRunner.query(`CREATE INDEX "IDX_tasks_workspace_id" ON "tasks" ("workspace_id")`)
    await queryRunner.query(`CREATE INDEX "IDX_tasks_project_id" ON "tasks" ("project_id")`)
    await queryRunner.query(`CREATE INDEX "IDX_tasks_assignee_id" ON "tasks" ("assignee_id")`)
    await queryRunner.query(`CREATE INDEX "IDX_tasks_status" ON "tasks" ("status")`)
    await queryRunner.query(`CREATE INDEX "IDX_tasks_parent_task_id" ON "tasks" ("parent_task_id")`)
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE "tasks"`)
  }
}
