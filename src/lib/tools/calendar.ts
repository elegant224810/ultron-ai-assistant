import crypto from "node:crypto";
import { getDemoCalendarEvents } from "../demo-data";
import type {
  CalendarCreatedData,
  CalendarEventItem,
  CalendarEventsData,
} from "../types";

interface GoogleCalendarEventRaw {
  id?: string;
  summary?: string;
  location?: string;
  hangoutLink?: string;
  start?: { dateTime?: string; date?: string };
  end?: { dateTime?: string; date?: string };
  attendees?: Array<{ email?: string }>;
}

interface GoogleCalendarListResponse {
  items?: GoogleCalendarEventRaw[];
}

function mapEvent(raw: GoogleCalendarEventRaw): CalendarEventItem {
  return {
    id: raw.id || crypto.randomUUID(),
    summary: raw.summary || "(No title)",
    start: raw.start?.dateTime || raw.start?.date || "",
    end: raw.end?.dateTime || raw.end?.date || "",
    location: raw.location,
    meetLink: raw.hangoutLink,
    attendees: raw.attendees
      ?.map((a) => a.email)
      .filter((e): e is string => Boolean(e)),
  };
}

export async function listCalendarMeetings(
  accessToken?: string,
  daysAhead = 7
): Promise<CalendarEventsData> {
  const days = Math.min(Math.max(Number(daysAhead) || 7, 1), 30);
  const now = new Date();
  const maxDate = new Date(now.getTime() + days * 86400_000);
  const rangeLabel = days === 1 ? "Next 24 hours" : `Next ${days} days`;

  if (!accessToken) {
    const demoEvents = getDemoCalendarEvents().filter((evt) => {
      const startMs = Date.parse(evt.start);
      return Number.isNaN(startMs) || startMs <= maxDate.getTime();
    });
    return {
      kind: "calendar_events",
      demo: true,
      rangeLabel,
      events: demoEvents,
    };
  }

  const params = new URLSearchParams({
    timeMin: now.toISOString(),
    timeMax: maxDate.toISOString(),
    singleEvents: "true",
    orderBy: "startTime",
    maxResults: "15",
  });

  const res = await fetch(
    `https://www.googleapis.com/calendar/v3/calendars/primary/events?${params.toString()}`,
    {
      headers: { Authorization: `Bearer ${accessToken}` },
      signal: AbortSignal.timeout(8000),
    }
  );

  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    throw new Error(
      `Google Calendar API error (${res.status}): ${errText.slice(0, 180) || res.statusText}`
    );
  }

  const data = (await res.json()) as GoogleCalendarListResponse;
  return {
    kind: "calendar_events",
    demo: false,
    rangeLabel,
    events: (data.items ?? []).map(mapEvent),
  };
}

export interface CreateMeetingInput {
  summary: string;
  startIso: string;
  endIso?: string;
  description?: string;
  location?: string;
  attendees?: string[];
}

export async function createCalendarMeeting(
  accessToken: string | undefined,
  input: CreateMeetingInput
): Promise<CalendarCreatedData> {
  const summary = input.summary?.trim();
  if (!summary) {
    throw new Error("Meeting summary/title is required.");
  }

  const startDate = new Date(input.startIso);
  if (Number.isNaN(startDate.getTime())) {
    throw new Error(
      `Invalid start time "${input.startIso}". Use an ISO 8601 datetime like 2026-12-05T15:00:00+05:30.`
    );
  }

  const endDate = input.endIso
    ? new Date(input.endIso)
    : new Date(startDate.getTime() + 30 * 60_000);

  if (Number.isNaN(endDate.getTime()) || endDate <= startDate) {
    throw new Error("Meeting end time must be valid and after the start time.");
  }

  const attendeesList = (input.attendees ?? [])
    .map((e) => e.trim())
    .filter((e) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e));

  if (!accessToken) {
    return {
      kind: "calendar_created",
      demo: true,
      event: {
        id: `demo-${crypto.randomUUID().slice(0, 8)}`,
        summary,
        start: startDate.toISOString(),
        end: endDate.toISOString(),
        location: input.location?.trim() || "Google Meet (Demo Preview)",
        attendees: attendeesList,
      },
    };
  }

  const payload = {
    summary,
    description: input.description?.trim() || undefined,
    location: input.location?.trim() || undefined,
    start: { dateTime: startDate.toISOString() },
    end: { dateTime: endDate.toISOString() },
    attendees: attendeesList.length
      ? attendeesList.map((email) => ({ email }))
      : undefined,
  };

  const res = await fetch(
    "https://www.googleapis.com/calendar/v3/calendars/primary/events",
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(8000),
    }
  );

  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    throw new Error(
      `Failed to create calendar event (${res.status}): ${errText.slice(0, 180) || res.statusText}`
    );
  }

  const created = (await res.json()) as GoogleCalendarEventRaw;
  return {
    kind: "calendar_created",
    demo: false,
    event: mapEvent(created),
  };
}
