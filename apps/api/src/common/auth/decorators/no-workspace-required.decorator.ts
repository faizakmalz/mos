import { SetMetadata } from '@nestjs/common'

export const NO_WORKSPACE_REQUIRED_KEY = 'noWorkspaceRequired'

export const NoWorkspaceRequired = () => SetMetadata(NO_WORKSPACE_REQUIRED_KEY, true)
