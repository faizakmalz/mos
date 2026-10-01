import { MigrationInterface, QueryRunner } from 'typeorm'

export class CreateActivityTable1700000010000 implements MigrationInterface {
  name = 'CreateActivityTable1700000010000'

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "activities" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "workspace_id" uuid NOT NULL,
        "created_by" uuid,
        "updated_by" uuid,
        "actor_id" uuid,
        "entity_type" character varying NOT NULL,
        "entity_id" uuid NOT NULL,
        "event" character varying NOT NULL,
        "payload" jsonb,
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "deleted_at" TIMESTAMPTZ,
        CONSTRAINT "PK_activities" PRIMARY KEY ("id"),
        CONSTRAINT "FK_activities_workspace" FOREIGN KEY ("workspace_id") REFERENCES "workspaces"("id") ON DELETE CASCADE
      )
    `)
    await queryRunner.query(`CREATE INDEX "IDX_activities_workspace_id" ON "activities" ("workspace_id")`)
    await queryRunner.query(`CREATE INDEX "IDX_activities_entity_id" ON "activities" ("entity_id")`)
    await queryRunner.query(`CREATE INDEX "IDX_activities_entity_type" ON "activities" ("entity_type")`)
    await queryRunner.query(`CREATE INDEX "IDX_activities_created_at" ON "activities" ("created_at")`)
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE "activities"`)
  }
}
