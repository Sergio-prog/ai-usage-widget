import { execFile } from "node:child_process";
import { MINUTE, UsageError } from "../usage";

const KEYCHAIN_TIMEOUT = 5_000;
const KEYCHAIN_RETRY_DELAY = 360 * MINUTE;
const ITEM_NOT_FOUND = 44;

type KeychainItem = { service: string; account?: string; owner: string; signIn: string; now: number };

export function readKeychainItem({ service, account, owner, signIn, now }: KeychainItem): Promise<string> {
  const args = ["find-generic-password", "-s", service, ...(account ? ["-a", account] : []), "-w"];
  return new Promise((resolve, reject) => {
    execFile("/usr/bin/security", args, { timeout: KEYCHAIN_TIMEOUT }, (error, stdout) => {
      if (!error) return resolve(stdout.trim());
      if (error.code === ITEM_NOT_FOUND) return reject(new UsageError("signedOut", signIn));
      const retryAt = now + KEYCHAIN_RETRY_DELAY;
      reject(new UsageError("failed", `The Keychain didn't allow reading the ${owner} sign-in`, { retryAt }));
    });
  });
}
