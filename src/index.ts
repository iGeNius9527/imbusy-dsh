/**
 * `imbusy-dsh` Host Plugin Entrypoint (`apply`, `Config`, `ImbusyHostService`).
 *
 * Mounts:
 * 1. `ctx.imbusy` (`ImbusyHostService`) + exact `connection.fetch.register` routes for Web & Desktop GUI sync
 * 2. `/imbusy` zero-token human slash command on `ctx.commands`
 * 3. `imbusy_theater` model-callable & PTC-accessible tool on `ctx.tools`
 */
import type { Context } from '@deepseek-ai/cordis'
import type { ImbusyConfig } from './types.ts'
import { Config as ConfigSchema, DEFAULT_IMBUSY_CONFIG } from './host/config.ts'
import { registerImbusyCommands } from './host/commands.ts'
import { ImbusyHostService } from './host/service.ts'
import { registerImbusyTools } from './host/tools.ts'

export const name = 'imbusy-dsh'

export type Config = ImbusyConfig
export const Config = ConfigSchema

export { ImbusyHostService } from './host/service.ts'
export { detectWorkspaceRepo } from './host/workspace-git.ts'
export * from './types.ts'
export * from './core/index.ts'

export function apply(ctx: Context, rawConfig?: Partial<ImbusyConfig>): void {
  const resolved: ImbusyConfig = {
    ...DEFAULT_IMBUSY_CONFIG,
    ...rawConfig,
  }
  const service = new ImbusyHostService(ctx, resolved)
  registerImbusyCommands(ctx, service)
  registerImbusyTools(ctx, service)
}
