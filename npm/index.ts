// Preserve the published CLI library's UPST API while exposing the current API.
import { configureOciCli as configure, OciConfig } from "../src/main";
import type { Platform } from "../src/platforms/types";

export * from "../src/main";
export { tokenExchange as tokenExchangeJwtToUpst } from "../src/main";

type LegacyConfig = Omit<OciConfig, "sessionToken"> & { upstToken: string };

export function configureOciCli(platform: Platform, config: OciConfig | LegacyConfig) {
  return configure(platform, {
    ...config,
    ociProfile: config.ociProfile || "DEFAULT",
    sessionToken: "sessionToken" in config ? config.sessionToken : config.upstToken,
  });
}
