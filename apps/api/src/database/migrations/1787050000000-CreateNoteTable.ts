import { MigrationInterface, QueryRunner } from 'typeorm'

export class CreateNoteTable1787050000000 implements MigrationInterface {
  name = 'CreateNoteTable1787050000000'

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "notes" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "workspace_id" uuid NOT NULL,
        "created_by" uuid,
        "updated_by" uuid,
        "title" character varying NOT NULL,
        "project_id" uuid,
        "profile_id" uuid,
        "content_json" jsonb,
        "icon" character varying,
        "color" character varying,
        "is_pinned" boolean NOT NULL DEFAULT false,
        "is_archived" boolean NOT NULL DEFAULT false,
        "position" integer NOT NULL DEFAULT 0,
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "deleted_at" TIMESTAMPTZ,
        CONSTRAINT "PK_notes" PRIMARY KEY ("id"),
        CONSTRAINT "FK_notes_workspace" FOREIGN KEY ("workspace_id") REFERENCES "workspaces"("id") ON DELETE CASCADE
      )
    `)
    await queryRunner.query(`CREATE INDEX "IDX_notes_workspace_id" ON "notes" ("workspace_id")`)
    await queryRunner.query(`CREATE INDEX "IDX_notes_project_id" ON "notes" ("project_id")`)
    await queryRunner.query(`CREATE INDEX "IDX_notes_profile_id" ON "notes" ("profile_id")`)
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE "notes"`)
  }
}
