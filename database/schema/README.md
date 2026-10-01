# Database Schema

Entity-Relationship overview for ManagementOS.

## Conventions (from docs/04-backend/database.md)

- PostgreSQL
- UUID primary keys
- snake_case column names
- created_at, updated_at, deleted_at on every table
- All domain tables include workspace_id (multi-tenancy)
- Soft delete by default (deleted_at)

## Build Order (per implementation phases)

### Phase 1 — Identity
- users
- profiles
- sessions

### Phase 2 — Workspace
- workspaces
- workspace_members
- workspace_settings
- roles
- permissions

### Phase 3 — Organization
- organizations
- teams
- team_members
- invitations

### Phase 4 — Work
- projects
- project_members
- tasks
- goals

### Phase 5 — Workflow
- workflows
- workflow_states
- workflow_transitions
- entity_workflows

### Phase 6 — Dashboard
- dashboards
- dashboard_widgets

### Phase 7 — AI
- ai_conversations
- ai_context
- ai_logs
