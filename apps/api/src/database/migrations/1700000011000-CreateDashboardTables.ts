import { MigrationInterface, QueryRunner } from 'typeorm'

export class CreateDashboardTables1700000011000 implements MigrationInterface {
  name = 'CreateDashboardTables1700000011000'

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "dashboards" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "workspace_id" uuid NOT NULL,
        "created_by" uuid,
        "updated_by" uuid,
        "name" character varying NOT NULL,
        "type" character varying NOT NULL DEFAULT 'workspace',
        "owner_id" uuid,
        "is_default" boolean NOT NULL DEFAULT false,
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "deleted_at" TIMESTAMPTZ,
        CONSTRAINT "PK_dashboards" PRIMARY KEY ("id"),
        CONSTRAINT "FK_dashboards_workspace" FOREIGN KEY ("workspace_id") REFERENCES "workspaces"("id") ON DELETE CASCADE
      )
    `)
    await queryRunner.query(`CREATE INDEX "IDX_dashboards_workspace_id" ON "dashboards" ("workspace_id")`)

    await queryRunner.query(`
      CREATE TABLE "dashboard_widgets" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "workspace_id" uuid NOT NULL,
        "created_by" uuid,
        "updated_by" uuid,
        "dashboard_id" uuid NOT NULL,
        "type" character varying NOT NULL,
        "title" character varying NOT NULL,
        "config" jsonb NOT NULL DEFAULT '{}',
        "position_x" integer NOT NULL DEFAULT 0,
        "position_y" integer NOT NULL DEFAULT 0,
        "width" integer NOT NULL DEFAULT 2,
        "height" integer NOT NULL DEFAULT 2,
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "deleted_at" TIMESTAMPTZ,
        CONSTRAINT "PK_dashboard_widgets" PRIMARY KEY ("id"),
        CONSTRAINT "FK_dashboard_widgets_workspace" FOREIGN KEY ("workspace_id") REFERENCES "workspaces"("id") ON DELETE CASCADE,
        CONSTRAINT "FK_dashboard_widgets_dashboard" FOREIGN KEY ("dashboard_id") REFERENCES "dashboards"("id") ON DELETE CASCADE
      )
    `)
    await queryRunner.query(`CREATE INDEX "IDX_dashboard_widgets_dashboard_id" ON "dashboard_widgets" ("dashboard_id")`)
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE "dashboard_widgets"`)
    await queryRunner.query(`DROP TABLE "dashboards"`)
  }
}
