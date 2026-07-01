import { promises as fs } from "fs";
import path from "path";

// Tracks Google Places call volume per calendar month so we never silently
// exceed the free tier (Google is the only source that can incur charges).
// Kakao/OSM are always free, so they are not tracked.

const FILE = path.join(process.cwd(), ".usage.json");
const LIMIT = Number(process.env.GOOGLE_FREE_MONTHLY_LIMIT ?? 5000);
const WARN_RATIO = 0.9;

interface UsageData {
  month: string; // "YYYY-MM"
  google: number;
}

export interface UsageStatus {
  used: number;
  limit: number;
  remaining: number;
  percent: number;
  warn: boolean; // >= 90% but under limit
  googleDisabled: boolean; // limit reached → Google calls are blocked
  month: string;
}

function currentMonth(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

async function read(): Promise<UsageData> {
  try {
    const raw = await fs.readFile(FILE, "utf-8");
    const data = JSON.parse(raw) as UsageData;
    if (data.month !== currentMonth()) {
      return { month: currentMonth(), google: 0 }; // new month → reset
    }
    return data;
  } catch {
    return { month: currentMonth(), google: 0 };
  }
}

async function write(data: UsageData): Promise<void> {
  try {
    await fs.writeFile(FILE, JSON.stringify(data));
  } catch {
    // best-effort (e.g. read-only serverless FS); counting just won't persist
  }
}

export async function getUsageStatus(): Promise<UsageStatus> {
  const { google, month } = await read();
  return {
    used: google,
    limit: LIMIT,
    remaining: Math.max(0, LIMIT - google),
    percent: LIMIT > 0 ? Math.round((google / LIMIT) * 100) : 0,
    warn: google >= LIMIT * WARN_RATIO && google < LIMIT,
    googleDisabled: google >= LIMIT,
    month,
  };
}

/** True if `cost` more Google calls still fit under the free limit. */
export async function googleAllowed(cost = 1): Promise<boolean> {
  const { google } = await read();
  return google + cost <= LIMIT;
}

export async function recordGoogleCalls(n: number): Promise<void> {
  const data = await read();
  data.google += n;
  await write(data);
}
