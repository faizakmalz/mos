import { MigrationInterface, QueryRunner } from 'typeorm'

export class AddNotificationsAndWorkflowRules1798385667553 implements MigrationInterface {
  name = 'AddNotificationsAndWorkflowRules1798385667553'

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "notifications" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "deleted_at" TIMESTAMP WITH TIME ZONE, "workspace_id" uuid NOT NULL, "created_by" uuid, "updated_by" uuid, "recipient_member_id" uuid NOT NULL, "actor_member_id" uuid, "type" character varying(64) NOT NULL, "title" character varying NOT NULL, "body" text, "entity_type" character varying(32) NOT NULL, "entity_id" uuid NOT NULL, "project_id" uuid, "is_read" boolean NOT NULL DEFAULT false, "read_at" TIMESTAMP WITH TIME ZONE, CONSTRAINT "PK_6a72c3c0f683f6462415e653c3a" PRIMARY KEY ("id"))`,
    )
    await queryRunner.query(
      `CREATE INDEX "IDX_48d92c1f85371120f3482067c4" ON "notifications" ("recipient_member_id") `,
    )
    await queryRunner.query(
      `CREATE INDEX "IDX_39dccc777268995087ce0ccd62" ON "notifications" ("entity_id") `,
    )
    await queryRunner.query(
      `CREATE INDEX "IDX_f12148ce379462ebbb4d06cc13" ON "notifications" ("is_read") `,
    )
    await queryRunner.query(
      `ALTER TABLE "workflow_states" ADD "notify_target_type" character varying(32) NOT NULL DEFAULT 'none'`,
    )
    await queryRunner.query(
      `ALTER TABLE "workflow_states" ADD "notify_member_id" uuid`,
    )
    await queryRunner.query(
      `ALTER TABLE "workflow_states" ADD "auto_assign_reviewer" character varying(32) NOT NULL DEFAULT 'none'`,
    )
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "workflow_states" DROP COLUMN "auto_assign_reviewer"`,
    )
    await queryRunner.query(
      `ALTER TABLE "workflow_states" DROP COLUMN "notify_member_id"`,
    )
    await queryRunner.query(
      `ALTER TABLE "workflow_states" DROP COLUMN "notify_target_type"`,
    )
    await queryRunner.query(`DROP INDEX "public"."IDX_f12148ce379462ebbb4d06cc13"`)
    await queryRunner.query(`DROP INDEX "public"."IDX_39dccc777268995087ce0ccd62"`)
    await queryRunner.query(`DROP INDEX "public"."IDX_48d92c1f85371120f3482067c4"`)
    await queryRunner.query(`DROP TABLE "notifications"`)
  }
}
