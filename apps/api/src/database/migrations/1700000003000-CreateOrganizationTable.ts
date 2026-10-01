import { MigrationInterface, QueryRunner } from 'typeorm'

export class CreateOrganizationTable1700000003000 implements MigrationInterface {
  name = 'CreateOrganizationTable1700000003000'

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "organizations" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "workspace_id" uuid NOT NULL,
        "created_by" uuid,
        "updated_by" uuid,
        "name" character varying NOT NULL,
        "code" character varying,
        "description" text,
        "type" character varying NOT NULL DEFAULT 'company',
        "parent_id" uuid,
        "status" character varying NOT NULL DEFAULT 'active',
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "deleted_at" TIMESTAMPTZ,
        CONSTRAINT "PK_organizations" PRIMARY KEY ("id"),
        CONSTRAINT "FK_organizations_workspace" FOREIGN KEY ("workspace_id") REFERENCES "workspaces"("id") ON DELETE CASCADE,
        CONSTRAINT "FK_organizations_parent" FOREIGN KEY ("parent_id") REFERENCES "organizations"("id") ON DELETE SET NULL
      )
    `)
    await queryRunner.query(`CREATE INDEX "IDX_organizations_workspace_id" ON "organizations" ("workspace_id")`)
    await queryRunner.query(`CREATE INDEX "IDX_organizations_parent_id" ON "organizations" ("parent_id")`)
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE "organizations"`)
  }
}
