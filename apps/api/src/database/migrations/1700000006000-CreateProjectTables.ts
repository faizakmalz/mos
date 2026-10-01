import { MigrationInterface, QueryRunner } from 'typeorm'

export class CreateProjectTables1700000006000 implements MigrationInterface {
  name = 'CreateProjectTables1700000006000'

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "projects" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "workspace_id" uuid NOT NULL,
        "created_by" uuid,
        "updated_by" uuid,
        "name" character varying NOT NULL,
        "code" character varying,
        "description" text,
        "team_id" uuid,
        "owner_member_id" uuid,
        "status" character varying NOT NULL DEFAULT 'draft',
        "priority" character varying NOT NULL DEFAULT 'medium',
        "start_date" date,
        "due_date" date,
        "progress" decimal(5,2) NOT NULL DEFAULT 0,
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "deleted_at" TIMESTAMPTZ,
        CONSTRAINT "PK_projects" PRIMARY KEY ("id"),
        CONSTRAINT "FK_projects_workspace" FOREIGN KEY ("workspace_id") REFERENCES "workspaces"("id") ON DELETE CASCADE
      )
    `)
    await queryRunner.query(`CREATE INDEX "IDX_projects_workspace_id" ON "projects" ("workspace_id")`)
    await queryRunner.query(`CREATE INDEX "IDX_projects_team_id" ON "projects" ("team_id")`)
    await queryRunner.query(`CREATE INDEX "IDX_projects_status" ON "projects" ("status")`)

    await queryRunner.query(`
      CREATE TABLE "project_members" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "workspace_id" uuid NOT NULL,
        "project_id" uuid NOT NULL,
        "member_id" uuid NOT NULL,
        "role" character varying NOT NULL DEFAULT 'member',
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "deleted_at" TIMESTAMPTZ,
        CONSTRAINT "PK_project_members" PRIMARY KEY ("id"),
        CONSTRAINT "FK_project_members_workspace" FOREIGN KEY ("workspace_id") REFERENCES "workspaces"("id") ON DELETE CASCADE,
        CONSTRAINT "FK_project_members_project" FOREIGN KEY ("project_id") REFERENCES "projects"("id") ON DELETE CASCADE
      )
    `)
    await queryRunner.query(`CREATE INDEX "IDX_project_members_project_id" ON "project_members" ("project_id")`)
    await queryRunner.query(`CREATE INDEX "IDX_project_members_member_id" ON "project_members" ("member_id")`)
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE "project_members"`)
    await queryRunner.query(`DROP TABLE "projects"`)
  }
}
