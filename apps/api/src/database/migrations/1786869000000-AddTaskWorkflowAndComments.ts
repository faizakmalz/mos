import { MigrationInterface, QueryRunner } from 'typeorm'

export class AddTaskWorkflowAndComments1786869000000 implements MigrationInterface {
  name = 'AddTaskWorkflowAndComments1786869000000'

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "tasks" ADD "workflow_id" uuid`)
    await queryRunner.query(`ALTER TABLE "tasks" ADD "workflow_state_id" uuid`)
    await queryRunner.query(`CREATE INDEX "IDX_tasks_workflow_id" ON "tasks" ("workflow_id")`)
    await queryRunner.query(`CREATE INDEX "IDX_tasks_workflow_state_id" ON "tasks" ("workflow_state_id")`)

    await queryRunner.query(`ALTER TABLE "projects" ADD "workflow_id" uuid`)
    await queryRunner.query(`CREATE INDEX "IDX_projects_workflow_id" ON "projects" ("workflow_id")`)

    await queryRunner.query(`
      CREATE TABLE "task_comments" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "workspace_id" uuid NOT NULL,
        "created_by" uuid,
        "updated_by" uuid,
        "task_id" uuid NOT NULL,
        "member_id" uuid,
        "content" text NOT NULL,
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "deleted_at" TIMESTAMPTZ,
        CONSTRAINT "PK_task_comments" PRIMARY KEY ("id"),
        CONSTRAINT "FK_task_comments_workspace" FOREIGN KEY ("workspace_id") REFERENCES "workspaces"("id") ON DELETE CASCADE,
        CONSTRAINT "FK_task_comments_task" FOREIGN KEY ("task_id") REFERENCES "tasks"("id") ON DELETE CASCADE
      )
    `)
    await queryRunner.query(`CREATE INDEX "IDX_task_comments_workspace_id" ON "task_comments" ("workspace_id")`)
    await queryRunner.query(`CREATE INDEX "IDX_task_comments_task_id" ON "task_comments" ("task_id")`)
    await queryRunner.query(`CREATE INDEX "IDX_task_comments_member_id" ON "task_comments" ("member_id")`)
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE "task_comments"`)
    await queryRunner.query(`DROP INDEX "IDX_projects_workflow_id"`)
    await queryRunner.query(`ALTER TABLE "projects" DROP COLUMN "workflow_id"`)
    await queryRunner.query(`DROP INDEX "IDX_tasks_workflow_state_id"`)
    await queryRunner.query(`DROP INDEX "IDX_tasks_workflow_id"`)
    await queryRunner.query(`ALTER TABLE "tasks" DROP COLUMN "workflow_state_id"`)
    await queryRunner.query(`ALTER TABLE "tasks" DROP COLUMN "workflow_id"`)
  }
}