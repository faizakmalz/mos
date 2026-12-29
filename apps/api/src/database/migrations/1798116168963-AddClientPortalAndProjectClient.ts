import { MigrationInterface, QueryRunner } from 'typeorm'

export class AddClientPortalAndProjectClient1798116168963 implements MigrationInterface {
  name = 'AddClientPortalAndProjectClient1798116168963'

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "projects" ADD "client_name" character varying`)
    await queryRunner.query(`ALTER TABLE "projects" ADD "client_contact" character varying`)

    await queryRunner.query(`
      CREATE TABLE "project_portal_links" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "deleted_at" TIMESTAMP WITH TIME ZONE,
        "workspace_id" uuid NOT NULL,
        "created_by" uuid,
        "updated_by" uuid,
        "project_id" uuid NOT NULL,
        "token" character varying NOT NULL,
        "pin_hash" character varying,
        "revision_limit" integer NOT NULL DEFAULT '3',
        "revision_count" integer NOT NULL DEFAULT '0',
        "expires_at" TIMESTAMP WITH TIME ZONE,
        "revoked_at" TIMESTAMP WITH TIME ZONE,
        CONSTRAINT "PK_project_portal_links" PRIMARY KEY ("id"),
        CONSTRAINT "FK_project_portal_links_workspace" FOREIGN KEY ("workspace_id") REFERENCES "workspaces"("id") ON DELETE CASCADE,
        CONSTRAINT "FK_project_portal_links_project" FOREIGN KEY ("project_id") REFERENCES "projects"("id") ON DELETE CASCADE
      )
    `)
    await queryRunner.query(
      `CREATE INDEX "IDX_project_portal_links_project_id" ON "project_portal_links" ("project_id")`,
    )
    await queryRunner.query(
      `CREATE UNIQUE INDEX "IDX_project_portal_links_token" ON "project_portal_links" ("token")`,
    )

    await queryRunner.query(`
      CREATE TABLE "portal_deliverables" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "deleted_at" TIMESTAMP WITH TIME ZONE,
        "workspace_id" uuid NOT NULL,
        "created_by" uuid,
        "updated_by" uuid,
        "portal_link_id" uuid NOT NULL,
        "project_id" uuid NOT NULL,
        "title" character varying NOT NULL,
        "description" text,
        "file_url" character varying,
        "doc_id" uuid,
        "version" integer NOT NULL DEFAULT '1',
        "status" character varying NOT NULL DEFAULT 'review',
        "client_note" text,
        "acted_at" TIMESTAMP WITH TIME ZONE,
        "acted_by_label" character varying,
        CONSTRAINT "PK_portal_deliverables" PRIMARY KEY ("id"),
        CONSTRAINT "FK_portal_deliverables_workspace" FOREIGN KEY ("workspace_id") REFERENCES "workspaces"("id") ON DELETE CASCADE,
        CONSTRAINT "FK_portal_deliverables_link" FOREIGN KEY ("portal_link_id") REFERENCES "project_portal_links"("id") ON DELETE CASCADE,
        CONSTRAINT "FK_portal_deliverables_project" FOREIGN KEY ("project_id") REFERENCES "projects"("id") ON DELETE CASCADE
      )
    `)
    await queryRunner.query(
      `CREATE INDEX "IDX_portal_deliverables_portal_link_id" ON "portal_deliverables" ("portal_link_id")`,
    )
    await queryRunner.query(
      `CREATE INDEX "IDX_portal_deliverables_project_id" ON "portal_deliverables" ("project_id")`,
    )

    await queryRunner.query(`
      CREATE TABLE "portal_comments" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "deleted_at" TIMESTAMP WITH TIME ZONE,
        "workspace_id" uuid NOT NULL,
        "created_by" uuid,
        "updated_by" uuid,
        "deliverable_id" uuid NOT NULL,
        "version" integer NOT NULL DEFAULT '1',
        "author_type" character varying NOT NULL DEFAULT 'client',
        "author_name" character varying NOT NULL,
        "body" text NOT NULL,
        CONSTRAINT "PK_portal_comments" PRIMARY KEY ("id"),
        CONSTRAINT "FK_portal_comments_workspace" FOREIGN KEY ("workspace_id") REFERENCES "workspaces"("id") ON DELETE CASCADE,
        CONSTRAINT "FK_portal_comments_deliverable" FOREIGN KEY ("deliverable_id") REFERENCES "portal_deliverables"("id") ON DELETE CASCADE
      )
    `)
    await queryRunner.query(
      `CREATE INDEX "IDX_portal_comments_deliverable_id" ON "portal_comments" ("deliverable_id")`,
    )
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX "public"."IDX_portal_comments_deliverable_id"`)
    await queryRunner.query(`DROP TABLE "portal_comments"`)
    await queryRunner.query(`DROP INDEX "public"."IDX_portal_deliverables_project_id"`)
    await queryRunner.query(`DROP INDEX "public"."IDX_portal_deliverables_portal_link_id"`)
    await queryRunner.query(`DROP TABLE "portal_deliverables"`)
    await queryRunner.query(`DROP INDEX "public"."IDX_project_portal_links_token"`)
    await queryRunner.query(`DROP INDEX "public"."IDX_project_portal_links_project_id"`)
    await queryRunner.query(`DROP TABLE "project_portal_links"`)
    await queryRunner.query(`ALTER TABLE "projects" DROP COLUMN "client_contact"`)
    await queryRunner.query(`ALTER TABLE "projects" DROP COLUMN "client_name"`)
  }
}
