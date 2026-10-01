import { MigrationInterface, QueryRunner } from 'typeorm'

export class CreateTeamTables1700000004000 implements MigrationInterface {
  name = 'CreateTeamTables1700000004000'

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "teams" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "workspace_id" uuid NOT NULL,
        "created_by" uuid,
        "updated_by" uuid,
        "name" character varying NOT NULL,
        "code" character varying,
        "organization_id" uuid,
        "lead_member_id" uuid,
        "description" text,
        "status" character varying NOT NULL DEFAULT 'active',
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "deleted_at" TIMESTAMPTZ,
        CONSTRAINT "PK_teams" PRIMARY KEY ("id"),
        CONSTRAINT "FK_teams_workspace" FOREIGN KEY ("workspace_id") REFERENCES "workspaces"("id") ON DELETE CASCADE
      )
    `)
    await queryRunner.query(`CREATE INDEX "IDX_teams_workspace_id" ON "teams" ("workspace_id")`)
    await queryRunner.query(`CREATE INDEX "IDX_teams_organization_id" ON "teams" ("organization_id")`)

    await queryRunner.query(`
      CREATE TABLE "team_members" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "workspace_id" uuid NOT NULL,
        "team_id" uuid NOT NULL,
        "member_id" uuid NOT NULL,
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "deleted_at" TIMESTAMPTZ,
        CONSTRAINT "PK_team_members" PRIMARY KEY ("id"),
        CONSTRAINT "FK_team_members_workspace" FOREIGN KEY ("workspace_id") REFERENCES "workspaces"("id") ON DELETE CASCADE,
        CONSTRAINT "FK_team_members_team" FOREIGN KEY ("team_id") REFERENCES "teams"("id") ON DELETE CASCADE
      )
    `)
    await queryRunner.query(`CREATE INDEX "IDX_team_members_team_id" ON "team_members" ("team_id")`)
    await queryRunner.query(`CREATE INDEX "IDX_team_members_member_id" ON "team_members" ("member_id")`)
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE "team_members"`)
    await queryRunner.query(`DROP TABLE "teams"`)
  }
}
