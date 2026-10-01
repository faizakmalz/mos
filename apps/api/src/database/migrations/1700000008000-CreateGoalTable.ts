import { MigrationInterface, QueryRunner } from 'typeorm'

export class CreateGoalTable1700000008000 implements MigrationInterface {
  name = 'CreateGoalTable1700000008000'

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "goals" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "workspace_id" uuid NOT NULL,
        "created_by" uuid,
        "updated_by" uuid,
        "title" character varying NOT NULL,
        "description" text,
        "owner_type" character varying NOT NULL,
        "owner_id" uuid NOT NULL,
        "target" decimal(10,2),
        "current" decimal(10,2) NOT NULL DEFAULT 0,
        "status" character varying NOT NULL DEFAULT 'draft',
        "due_date" date,
        "parent_goal_id" uuid,
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "deleted_at" TIMESTAMPTZ,
        CONSTRAINT "PK_goals" PRIMARY KEY ("id"),
        CONSTRAINT "FK_goals_workspace" FOREIGN KEY ("workspace_id") REFERENCES "workspaces"("id") ON DELETE CASCADE,
        CONSTRAINT "FK_goals_parent" FOREIGN KEY ("parent_goal_id") REFERENCES "goals"("id") ON DELETE SET NULL
      )
    `)
    await queryRunner.query(`CREATE INDEX "IDX_goals_workspace_id" ON "goals" ("workspace_id")`)
    await queryRunner.query(`CREATE INDEX "IDX_goals_owner_id" ON "goals" ("owner_id")`)
    await queryRunner.query(`CREATE INDEX "IDX_goals_status" ON "goals" ("status")`)
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE "goals"`)
  }
}
