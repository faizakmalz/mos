---
name: add-endpoint
description: Add a new HTTP endpoint to the NestJS API in ManagementOS with correct module wiring, DTO validation, Swagger decorators, and a permission guard. Use when creating a controller, route, or resource in apps/api.
license: MIT
compatibility: opencode
metadata:
  project: managementos
  stack: nestjs
---

## What I do

I add endpoints that match the patterns already in `apps/api`, so a reviewer
sees nothing unusual.

## Steps

1. **Find the module that owns the resource.** Look for an existing `*.module.ts`
   with a matching controller before creating a new one.
2. **Wire the dependency** into that module's `imports` / `providers`.
3. **DTO + validation.** Every state-changing body needs a DTO with
   `class-validator` decorators. Never accept a bare `@Body() body: any`.
   ```ts
   export class CreateThingDto {
     @IsString()
     @IsNotEmpty()
     name: string;
   }
   ```
4. **Swagger on everything** — `@nestjs/swagger` is the public contract:
   `@ApiTags`, `@ApiOperation`, `@ApiResponse`, `@ApiBearerAuth`, `@ApiProperty`
   on DTO fields.
5. **Guard + permissions.** Anything authenticated gets the auth guard and its
   permission registered in the role↔permission matrix. Then run
   `npm run roles:sync`. Do **not** hand-edit the generated mapping.
6. **Path aliases.** Import shared types as `@mos/types`, never deep-relative.
7. **Rate limiting.** Use `@nestjs/throttler` on anything unauthenticated.

## Rules

- Return the repo's existing response shape; match the surrounding controllers
  rather than inventing a new envelope.
- No business logic in the controller — delegate to the service.
- Never log secrets, tokens, or full request bodies containing credentials.

## When to use me

- New controller, route, or CRUD resource
- Adding a field to an existing DTO
- Exposing a new admin capability

## After finishing

Load the `verify` skill. Include `npm run test:e2e:permissions` if you touched
permissions, and `npm run test:e2e:security` if you touched auth or validation.