import { MigrationInterface, QueryRunner } from 'typeorm'

export class CreateDocsTable1787150000000 implements MigrationInterface {
  name = 'CreateDocsTable1787150000000'

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "docs" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "workspace_id" uuid NOT NULL,
        "created_by" uuid,
        "updated_by" uuid,
        "title" character varying NOT NULL,
        "type" character varying(16) NOT NULL,
        "project_id" uuid,
        "profile_id" uuid,
        "file_key" character varying,
        "file_name" character varying,
        "file_size" integer,
        "mime_type" character varying,
        "version" integer NOT NULL DEFAULT 1,
        "content_json" jsonb,
        "is_pinned" boolean NOT NULL DEFAULT false,
        "is_archived" boolean NOT NULL DEFAULT false,
        "position" integer NOT NULL DEFAULT 0,
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "deleted_at" TIMESTAMPTZ,
        CONSTRAINT "PK_docs" PRIMARY KEY ("id"),
        CONSTRAINT "FK_docs_workspace" FOREIGN KEY ("workspace_id") REFERENCES "workspaces"("id") ON DELETE CASCADE
      )
    `)
    await queryRunner.query(`CREATE INDEX "IDX_docs_workspace_id" ON "docs" ("workspace_id")`)
    await queryRunner.query(`CREATE INDEX "IDX_docs_project_id" ON "docs" ("project_id")`)
    await queryRunner.query(`CREATE INDEX "IDX_docs_profile_id" ON "docs" ("profile_id")`)
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE "docs"`)
  }
}
