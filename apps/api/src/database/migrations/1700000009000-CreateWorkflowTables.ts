import { MigrationInterface, QueryRunner } from 'typeorm'

export class CreateWorkflowTables1700000009000 implements MigrationInterface {
  name = 'CreateWorkflowTables1700000009000'

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "workflows" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "workspace_id" uuid NOT NULL,
        "created_by" uuid,
        "updated_by" uuid,
        "name" character varying NOT NULL,
        "entity_type" character varying NOT NULL,
        "is_default" boolean NOT NULL DEFAULT false,
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "deleted_at" TIMESTAMPTZ,
        CONSTRAINT "PK_workflows" PRIMARY KEY ("id"),
        CONSTRAINT "FK_workflows_workspace" FOREIGN KEY ("workspace_id") REFERENCES "workspaces"("id") ON DELETE CASCADE
      )
    `)
    await queryRunner.query(`CREATE INDEX "IDX_workflows_workspace_id" ON "workflows" ("workspace_id")`)
    await queryRunner.query(`CREATE INDEX "IDX_workflows_entity_type" ON "workflows" ("entity_type")`)

    await queryRunner.query(`
      CREATE TABLE "workflow_states" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "workspace_id" uuid NOT NULL,
        "created_by" uuid,
        "updated_by" uuid,
        "workflow_id" uuid NOT NULL,
        "name" character varying NOT NULL,
        "color" character varying,
        "position" integer NOT NULL,
        "is_initial" boolean NOT NULL DEFAULT false,
        "is_final" boolean NOT NULL DEFAULT false,
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "deleted_at" TIMESTAMPTZ,
        CONSTRAINT "PK_workflow_states" PRIMARY KEY ("id"),
        CONSTRAINT "FK_workflow_states_workspace" FOREIGN KEY ("workspace_id") REFERENCES "workspaces"("id") ON DELETE CASCADE,
        CONSTRAINT "FK_workflow_states_workflow" FOREIGN KEY ("workflow_id") REFERENCES "workflows"("id") ON DELETE CASCADE
      )
    `)
    await queryRunner.query(`CREATE INDEX "IDX_workflow_states_workflow_id" ON "workflow_states" ("workflow_id")`)

    await queryRunner.query(`
      CREATE TABLE "workflow_transitions" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "workspace_id" uuid NOT NULL,
        "created_by" uuid,
        "updated_by" uuid,
        "workflow_id" uuid NOT NULL,
        "from_state_id" uuid NOT NULL,
        "to_state_id" uuid NOT NULL,
        "name" character varying,
        "required_role" character varying,
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "deleted_at" TIMESTAMPTZ,
        CONSTRAINT "PK_workflow_transitions" PRIMARY KEY ("id"),
        CONSTRAINT "FK_workflow_transitions_workspace" FOREIGN KEY ("workspace_id") REFERENCES "workspaces"("id") ON DELETE CASCADE,
        CONSTRAINT "FK_workflow_transitions_workflow" FOREIGN KEY ("workflow_id") REFERENCES "workflows"("id") ON DELETE CASCADE
      )
    `)
    await queryRunner.query(`CREATE INDEX "IDX_workflow_transitions_workflow_id" ON "workflow_transitions" ("workflow_id")`)
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE "workflow_transitions"`)
    await queryRunner.query(`DROP TABLE "workflow_states"`)
    await queryRunner.query(`DROP TABLE "workflows"`)
  }
}
