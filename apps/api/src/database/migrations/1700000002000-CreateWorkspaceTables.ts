import { MigrationInterface, QueryRunner } from 'typeorm'

export class CreateWorkspaceTables1700000002000 implements MigrationInterface {
  name = 'CreateWorkspaceTables1700000002000'

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "workspaces" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "name" character varying NOT NULL,
        "slug" character varying NOT NULL,
        "logo_url" character varying,
        "description" text,
        "industry" character varying,
        "timezone" character varying NOT NULL DEFAULT 'UTC',
        "locale" character varying NOT NULL DEFAULT 'en',
        "currency" character varying NOT NULL DEFAULT 'USD',
        "status" character varying NOT NULL DEFAULT 'active',
        "plan" character varying NOT NULL DEFAULT 'free',
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "deleted_at" TIMESTAMPTZ,
        CONSTRAINT "PK_workspaces" PRIMARY KEY ("id")
      )
    `)
    await queryRunner.query(`CREATE UNIQUE INDEX "IDX_workspaces_slug" ON "workspaces" ("slug") WHERE deleted_at IS NULL`)

    await queryRunner.query(`
      CREATE TABLE "workspace_members" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "workspace_id" uuid NOT NULL,
        "user_id" uuid NOT NULL,
        "status" character varying NOT NULL DEFAULT 'active',
        "role" character varying NOT NULL DEFAULT 'member',
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "deleted_at" TIMESTAMPTZ,
        CONSTRAINT "PK_workspace_members" PRIMARY KEY ("id"),
        CONSTRAINT "FK_workspace_members_workspace" FOREIGN KEY ("workspace_id") REFERENCES "workspaces"("id") ON DELETE CASCADE,
        CONSTRAINT "FK_workspace_members_user" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE
      )
    `)
    await queryRunner.query(`CREATE INDEX "IDX_workspace_members_workspace_id" ON "workspace_members" ("workspace_id")`)
    await queryRunner.query(`CREATE INDEX "IDX_workspace_members_user_id" ON "workspace_members" ("user_id")`)

    await queryRunner.query(`
      CREATE TABLE "workspace_settings" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "workspace_id" uuid NOT NULL,
        "timezone" character varying NOT NULL DEFAULT 'UTC',
        "locale" character varying NOT NULL DEFAULT 'en',
        "currency" character varying NOT NULL DEFAULT 'USD',
        "date_format" character varying NOT NULL DEFAULT 'YYYY-MM-DD',
        "working_days" jsonb NOT NULL DEFAULT '[1,2,3,4,5]',
        "business_hours_start" character varying NOT NULL DEFAULT '09:00',
        "business_hours_end" character varying NOT NULL DEFAULT '18:00',
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        CONSTRAINT "PK_workspace_settings" PRIMARY KEY ("id"),
        CONSTRAINT "FK_workspace_settings_workspace" FOREIGN KEY ("workspace_id") REFERENCES "workspaces"("id") ON DELETE CASCADE
      )
    `)
    await queryRunner.query(`CREATE UNIQUE INDEX "IDX_workspace_settings_workspace_id" ON "workspace_settings" ("workspace_id")`)
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE "workspace_settings"`)
    await queryRunner.query(`DROP TABLE "workspace_members"`)
    await queryRunner.query(`DROP TABLE "workspaces"`)
  }
}
