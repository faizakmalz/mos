import { MigrationInterface, QueryRunner } from 'typeorm'

export class CreateTimelineEventTable1786869500000 implements MigrationInterface {
  name = 'CreateTimelineEventTable1786869500000'

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "timeline_events" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "workspace_id" uuid NOT NULL,
        "created_by" uuid,
        "updated_by" uuid,
        "title" character varying NOT NULL,
        "description" text,
        "event_type" character varying NOT NULL,
        "entity_type" character varying,
        "entity_id" uuid,
        "start_date" TIMESTAMPTZ NOT NULL,
        "end_date" TIMESTAMPTZ,
        "status" character varying NOT NULL DEFAULT 'scheduled',
        "color" character varying,
        "owner_member_id" uuid,
        "metadata" jsonb,
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "deleted_at" TIMESTAMPTZ,
        CONSTRAINT "PK_timeline_events" PRIMARY KEY ("id"),
        CONSTRAINT "FK_timeline_events_workspace" FOREIGN KEY ("workspace_id") REFERENCES "workspaces"("id") ON DELETE CASCADE
      )
    `)
    await queryRunner.query(`CREATE INDEX "IDX_timeline_events_workspace_id" ON "timeline_events" ("workspace_id")`)
    await queryRunner.query(`CREATE INDEX "IDX_timeline_events_event_type" ON "timeline_events" ("event_type")`)
    await queryRunner.query(`CREATE INDEX "IDX_timeline_events_entity_type" ON "timeline_events" ("entity_type")`)
    await queryRunner.query(`CREATE INDEX "IDX_timeline_events_entity_id" ON "timeline_events" ("entity_id")`)
    await queryRunner.query(`CREATE INDEX "IDX_timeline_events_status" ON "timeline_events" ("status")`)
    await queryRunner.query(`CREATE INDEX "IDX_timeline_events_start_date" ON "timeline_events" ("start_date")`)
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE "timeline_events"`)
  }
}