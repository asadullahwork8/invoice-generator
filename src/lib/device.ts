export type DeviceCategory = "Mobile" | "Tablet" | "Desktop" | "Unknown";

export interface ParsedDeviceInfo {
  deviceType: DeviceCategory;
  os: string;
  browser: string;
  summary: string;
}

export function parseUserAgent(uaRaw: string | null | undefined): ParsedDeviceInfo {
  const ua = (uaRaw || "").trim();
  if (!ua || ua === "unknown") {
    return {
      deviceType: "Unknown",
      os: "Unknown",
      browser: "Unknown",
      summary: "Unknown device",
    };
  }

  const lower = ua.toLowerCase();

  // Device type
  let deviceType: DeviceCategory = "Desktop";
  if (
    /ipad|tablet|playbook|silk|(android(?!.*mobile))/i.test(ua)
  ) {
    deviceType = "Tablet";
  } else if (
    /mobile|iphone|ipod|android.*mobile|blackberry|opera mini|iemobile|windows phone/i.test(
      ua
    )
  ) {
    deviceType = "Mobile";
  } else if (
    /curl|powershell|python|postman|insomnia|node|undici/i.test(lower)
  ) {
    deviceType = "Desktop";
  }

  // OS
  let os = "Other OS";
  if (/windows nt/i.test(ua)) os = "Windows";
  else if (/iphone|ipad|ipod/i.test(ua)) os = "iOS";
  else if (/android/i.test(ua)) os = "Android";
  else if (/mac os x|macintosh/i.test(ua)) os = "macOS";
  else if (/cros/i.test(ua)) os = "ChromeOS";
  else if (/linux/i.test(ua)) os = "Linux";

  // Browser
  let browser = "Browser";
  if (/edg\//i.test(ua)) browser = "Edge";
  else if (/opr\/|opera/i.test(ua)) browser = "Opera";
  else if (/firefox\/|fxios/i.test(ua)) browser = "Firefox";
  else if (/samsungbrowser/i.test(ua)) browser = "Samsung Internet";
  else if (/chrome\/|crios/i.test(ua)) browser = "Chrome";
  else if (/safari\//i.test(ua)) browser = "Safari";
  else if (/powershell|curl/i.test(lower)) browser = "API Client";

  return {
    deviceType,
    os,
    browser,
    summary: `${deviceType} · ${os} · ${browser}`,
  };
}

export function formatRelativeTime(iso: string | null | undefined): string {
  if (!iso) return "Never";
  const ms = new Date(iso).getTime();
  if (!Number.isFinite(ms)) return "Never";
  const diff = Math.max(0, Date.now() - ms);
  const min = Math.floor(diff / 60000);
  if (min < 1) return "Just now";
  if (min < 60) return `${min}m ago`;
  const hrs = Math.floor(min / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days < 30) return `${days}d ago`;
  return new Date(ms).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export function formatAccountAge(createdAtIso: string): {
  daysOld: number;
  label: string;
} {
  const createdMs = new Date(createdAtIso).getTime();
  if (!Number.isFinite(createdMs)) {
    return { daysOld: 0, label: "New" };
  }

  const diffMs = Math.max(0, Date.now() - createdMs);
  const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
  const daysOld = Math.floor(diffMs / (1000 * 60 * 60 * 24));

  if (daysOld === 0) {
    if (diffHours <= 1) return { daysOld: 0, label: "Joined <1h ago" };
    return { daysOld: 0, label: `${diffHours}h on server` };
  }
  if (daysOld < 30) {
    return {
      daysOld,
      label: `${daysOld} ${daysOld === 1 ? "day" : "days"} old`,
    };
  }
  if (daysOld < 365) {
    const months = Math.floor(daysOld / 30);
    const remDays = daysOld % 30;
    return {
      daysOld,
      label:
        remDays > 0
          ? `${months}mo ${remDays}d old`
          : `${months} ${months === 1 ? "month" : "months"} old`,
    };
  }
  const years = Math.floor(daysOld / 365);
  const remMonths = Math.floor((daysOld % 365) / 30);
  return {
    daysOld,
    label: remMonths > 0 ? `${years}y ${remMonths}mo old` : `${years}y old`,
  };
}
