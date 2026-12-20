export const DEFAULT_EXCLUDED_PACKAGES = [
  "com.android.bank",
  "com.google.android.apps.authenticator",
  "com.microsoft.authenticator",
  "com.lastpass",
  "com.dashlane",
  "com.onepassword"
] as const;

const OTP_PATTERN =
  /(^|[^a-z])(?:otp|one[- ]time|verification|security)\s*(?:code|pin)?\s*[:=-]?\s*\d{4,8}\b/i;
const SHORT_NUMERIC_PATTERN =
  /\b\d{4,8}\b.{0,20}(?:otp|code|pin|verification)\b|\b(?:otp|code|pin|verification)\b.{0,20}\b\d{4,8}\b/i;

export type SafeNotification = {
  drop: boolean;
  packageName: string;
  title: string | null;
  content: string | null;
  category: string | null;
};

export function sanitizeNotification(input: {
  packageName: string;
  title?: string | null;
  content?: string | null;
  category?: string | null;
  storeContent: boolean;
  additionalExcludedPackages?: string[];
}): SafeNotification {
  const packageName = input.packageName.toLowerCase().trim();
  const excluded = new Set([
    ...DEFAULT_EXCLUDED_PACKAGES,
    ...(input.additionalExcludedPackages ?? []).map((item) => item.toLowerCase())
  ]);
  if (excluded.has(packageName)) {
    return { drop: true, packageName, title: null, content: null, category: input.category ?? null };
  }

  const title = input.title?.trim() ?? "";
  const content = input.content?.trim() ?? "";
  if (OTP_PATTERN.test(title) || OTP_PATTERN.test(content) ||
      SHORT_NUMERIC_PATTERN.test(title) || SHORT_NUMERIC_PATTERN.test(content)) {
    return { drop: true, packageName, title: null, content: null, category: input.category ?? null };
  }

  return {
    drop: false,
    packageName,
    title: input.storeContent ? title || null : null,
    content: input.storeContent ? content || null : null,
    category: input.category?.trim() || null
  };
}
