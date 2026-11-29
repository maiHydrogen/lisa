// Workbook parsing, header validation and dedupe. Shared by the seed script and the upload.
import * as XLSX from "xlsx";
import { toIstTimestamp } from "./dates";
import type { DuplicatesRemoved, SourceData } from "./types";

type Kind = "text" | "text?" | "int" | "int?" | "bool" | "date" | "time";
type SheetSpec = { sheet: string; columns: Record<string, Kind> };

const text = (...names: string[]) => Object.fromEntries(names.map((n) => [n, "text" as Kind]));

export const SHEETS: Record<keyof SourceData, SheetSpec> = {
  event: {
    sheet: "Event",
    columns: {
      ...text("event_name", "timezone", "currency"),
      history_start: "date", history_end: "date",
      event_starts_at: "time", event_ends_at: "time", fictional: "bool",
    },
  },
  targets: {
    sheet: "Targets",
    columns: {
      ...text("target_version"), effective_at: "time",
      qualified_brands_goal: "int", confirmed_partnerships_goal: "int",
    },
  },
  brands: {
    sheet: "Brands",
    columns: {
      ...text("brand_id", "brand_name", "industry", "owner_name", "owner_id"),
      created_at: "time",
    },
  },
  sponsor_contacts: {
    sheet: "Sponsor contacts",
    columns: {
      ...text("contact_id", "contact_name", "job_title", "brand_name", "brand_id"),
      created_at: "time",
    },
  },
  sponsor_campaigns: {
    sheet: "Sponsor campaigns",
    columns: {
      ...text(
        "sponsor_campaign_id", "campaign_name", "channel", "objective", "audience",
        "owner_name", "owner_id",
      ),
      planned_start_at: "time", planned_end_at: "time", created_at: "time",
    },
  },
  sponsor_interactions: {
    sheet: "Sponsor interactions",
    columns: {
      ...text(
        "interaction_id", "attempt_id", "brand_name", "contact_name", "campaign_name",
        "channel", "event_type", "outcome", "summary", "brand_id", "contact_id",
        "sponsor_campaign_id", "owner_id",
      ),
      origin_interaction_id: "text?", occurred_at: "time",
    },
  },
  brand_qualification: {
    sheet: "Brand qualification",
    columns: {
      ...text(
        "history_id", "brand_name", "qualification_status", "reason",
        "source_campaign_name", "brand_id", "sponsor_campaign_id",
      ),
      effective_at: "time",
    },
  },
  partner_opportunities: {
    sheet: "Partner opportunities",
    columns: {
      ...text(
        "opportunity_id", "opportunity_name", "brand_name", "primary_contact_name",
        "originating_campaign_name", "support_type", "brand_id", "primary_contact_id",
        "sponsor_campaign_id",
      ),
      created_at: "time",
    },
  },
  opportunity_history: {
    sheet: "Opportunity history",
    columns: {
      ...text(
        "history_id", "opportunity_name", "brand_name", "stage", "owner_name",
        "owner_id", "opportunity_id", "brand_id",
      ),
      proposed_value_inr: "int?", confirmed_value_inr: "int?", effective_at: "time",
    },
  },
  sponsor_activations: {
    sheet: "Sponsor activations",
    columns: {
      ...text(
        "activation_id", "brand_name", "opportunity_name", "attendee_campaign_name",
        "activation_note", "brand_id", "opportunity_id", "attendee_campaign_id",
      ),
      linked_at: "time",
    },
  },
};

// Excel counts days from 1899-12-30. The workbook's clock times are already India time.
const EXCEL_EPOCH_DAYS = 25569;
const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;

function serialToUtcMs(serial: number): number {
  return Math.round((serial - EXCEL_EPOCH_DAYS) * 86400) * 1000;
}

function convert(value: unknown, kind: Kind): string | number | boolean | null {
  if (value === "" || value === undefined || value === null) {
    if (kind.endsWith("?")) return null;
    throw new Error("is empty");
  }
  if (kind === "text" || kind === "text?") return String(value).trim();
  if (kind === "bool") return value === true || value === 1 || String(value).toLowerCase() === "true";
  const number = Number(value);
  if (!Number.isFinite(number)) throw new Error(`is not a number or Excel date: ${value}`);
  if (kind === "date") return new Date(serialToUtcMs(number)).toISOString().slice(0, 10);
  if (kind === "time") return toIstTimestamp(serialToUtcMs(number) - IST_OFFSET_MS);
  if (!Number.isInteger(number)) throw new Error(`is not a whole number: ${value}`);
  return number;
}

function parseSheet(book: XLSX.WorkBook, { sheet, columns }: SheetSpec) {
  const worksheet = book.Sheets[sheet];
  if (!worksheet) throw new Error(`Missing sheet "${sheet}"`);

  const [header = [], ...rows] = XLSX.utils.sheet_to_json<unknown[]>(worksheet, {
    header: 1, raw: true, blankrows: false, defval: "",
  });
  const names = header.map((cell) => String(cell).trim());
  const missing = Object.keys(columns).filter((name) => !names.includes(name));
  if (missing.length) throw new Error(`Sheet "${sheet}" is missing columns: ${missing.join(", ")}`);

  return rows.map((row, index) =>
    Object.fromEntries(
      Object.entries(columns).map(([name, kind]) => {
        try {
          return [name, convert(row[names.indexOf(name)], kind)];
        } catch (error) {
          // +2: one for the header row, one because spreadsheet rows start at 1.
          throw new Error(`Sheet "${sheet}" row ${index + 2}: ${name} ${(error as Error).message}`);
        }
      }),
    ),
  );
}

/** Drops repeated rows with the same stable ID. Same ID with different content is an error. */
export function dedupeById<T extends object>(rows: T[], key: keyof T & string) {
  const seen = new Map<unknown, string>();
  const unique = rows.filter((row) => {
    const payload = JSON.stringify(row);
    const earlier = seen.get(row[key]);
    if (earlier === undefined) {
      seen.set(row[key], payload);
      return true;
    }
    if (earlier !== payload) throw new Error(`Conflicting rows share ${key} ${String(row[key])}`);
    return false;
  });
  return { rows: unique, removed: rows.length - unique.length };
}

export function parseWorkbook(file: ArrayBuffer | Uint8Array): {
  data: SourceData; duplicatesRemoved: DuplicatesRemoved;
} {
  const book = XLSX.read(file, { type: "array" });
  const data = Object.fromEntries(
    Object.entries(SHEETS).map(([table, spec]) => [table, parseSheet(book, spec)]),
  ) as unknown as SourceData;

  const interactions = dedupeById(data.sponsor_interactions, "interaction_id");
  const qualification = dedupeById(data.brand_qualification, "history_id");
  const history = dedupeById(data.opportunity_history, "history_id");

  return {
    data: {
      ...data,
      sponsor_interactions: interactions.rows,
      brand_qualification: qualification.rows,
      opportunity_history: history.rows,
    },
    duplicatesRemoved: {
      sponsor_interactions: interactions.removed,
      brand_qualification: qualification.removed,
      opportunity_history: history.removed,
    },
  };
}
