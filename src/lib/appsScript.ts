/**
 * The Google Apps Script you paste into each Google account (personal, uni).
 * It runs inside your own Google account every 15 minutes and sends Plan It:
 *   - Gmail: starred emails and emails labeled "Plan It" (last 90 days) → Inbox
 *   - Google Tasks: all your task lists → Inbox (completed there = done here)
 *   - Google Calendar: your main calendar, next 30 days → Today / Upcoming
 * Permissions are read-only: it cannot send, delete or change anything in Google.
 */

export const APPS_SCRIPT_MANIFEST = `{
  "timeZone": "Asia/Jerusalem",
  "runtimeVersion": "V8",
  "exceptionLogging": "STACKDRIVER",
  "dependencies": {
    "enabledAdvancedServices": [
      { "userSymbol": "Gmail", "serviceId": "gmail", "version": "v1" },
      { "userSymbol": "Tasks", "serviceId": "tasks", "version": "v1" },
      { "userSymbol": "Calendar", "serviceId": "calendar", "version": "v3" }
    ]
  },
  "oauthScopes": [
    "https://www.googleapis.com/auth/gmail.readonly",
    "https://www.googleapis.com/auth/tasks.readonly",
    "https://www.googleapis.com/auth/calendar.readonly",
    "https://www.googleapis.com/auth/userinfo.email",
    "https://www.googleapis.com/auth/script.external_request",
    "https://www.googleapis.com/auth/script.scriptapp"
  ]
}
`;

export function appsScriptCode(opts: { supabaseUrl: string; publishableKey: string; planItKey: string; label: string }) {
  return `// Plan It sync for your "${opts.label}" Google account.
// Read-only: it never sends, deletes or changes anything in Gmail, Tasks or Calendar.
// First time: choose "setup" in the toolbar above and press Run.

const PLAN_IT = {
  url: ${JSON.stringify(opts.supabaseUrl + "/rest/v1/rpc/ingest_with_key")},
  apikey: ${JSON.stringify(opts.publishableKey)},
  key: ${JSON.stringify(opts.planItKey)}, // keep this private
};
const GMAIL_QUERY = '(is:starred OR label:plan-it) newer_than:90d';
const CALENDAR_DAYS = 30;
const TZ = 'Asia/Jerusalem';

/** Run once: syncs now and every 15 minutes from now on. */
function setup() {
  ScriptApp.getProjectTriggers().forEach((t) => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger('syncToPlanIt').timeBased().everyMinutes(15).create();
  syncToPlanIt();
}

function syncToPlanIt() {
  const payload = Object.assign({ gmail: readGmail_(), gtasks: readTasks_() }, readCalendar_());
  const res = UrlFetchApp.fetch(PLAN_IT.url, {
    method: 'post',
    contentType: 'application/json',
    headers: { apikey: PLAN_IT.apikey },
    payload: JSON.stringify({ p_key: PLAN_IT.key, p_payload: payload }),
    muteHttpExceptions: true,
  });
  if (res.getResponseCode() >= 300) {
    throw new Error('Plan It answered ' + res.getResponseCode() + ': ' + res.getContentText());
  }
  console.log('Plan It: ' + res.getContentText());
}

function readGmail_() {
  const me = Session.getActiveUser().getEmail();
  const list = Gmail.Users.Messages.list('me', { q: GMAIL_QUERY, maxResults: 50 });
  const seen = {};
  const items = [];
  (list.messages || []).forEach((m) => {
    if (seen[m.threadId]) return; // one task per conversation
    seen[m.threadId] = true;
    const msg = Gmail.Users.Messages.get('me', m.id, { format: 'metadata', metadataHeaders: ['Subject', 'From'] });
    const header = (name) => ((msg.payload.headers || []).find((h) => h.name === name) || {}).value || '';
    items.push({
      id: m.threadId,
      title: header('Subject') || '(no subject)',
      notes: 'From: ' + header('From') + '\\n' + decode_(msg.snippet || ''),
      url: 'https://mail.google.com/mail/?authuser=' + encodeURIComponent(me) + '#all/' + m.threadId,
    });
  });
  return items;
}

function readTasks_() {
  const items = [];
  (Tasks.Tasklists.list({ maxResults: 100 }).items || []).forEach((list) => {
    let pageToken;
    do {
      const page = Tasks.Tasks.list(list.id, { showCompleted: true, showHidden: true, maxResults: 100, pageToken: pageToken });
      (page.items || []).forEach((t) => {
        if (!t.title || t.deleted) return;
        items.push({
          id: t.id,
          title: t.title,
          notes: t.notes || null,
          due_date: t.due ? t.due.slice(0, 10) : null, // Google Tasks dates have no time
          url: t.webViewLink || null,
          done: t.status === 'completed',
        });
      });
      pageToken = page.nextPageToken;
    } while (pageToken && items.length < 1000);
  });
  return items;
}

function readCalendar_() {
  const from = new Date();
  from.setHours(0, 0, 0, 0);
  const to = new Date(from.getTime() + CALENDAR_DAYS * 24 * 3600 * 1000);
  const res = Calendar.Events.list('primary', {
    timeMin: from.toISOString(), timeMax: to.toISOString(),
    singleEvents: true, orderBy: 'startTime', maxResults: 250,
  });
  const fmt = (d, pattern) => Utilities.formatDate(d, TZ, pattern);
  const events = (res.items || [])
    .filter((e) => e.status !== 'cancelled')
    .filter((e) => !(e.attendees || []).some((a) => a.self && a.responseStatus === 'declined'))
    .map((e) => {
      const allDay = !!e.start.date;
      const start = allDay ? null : new Date(e.start.dateTime);
      const end = allDay || !e.end.dateTime ? null : new Date(e.end.dateTime);
      return {
        id: e.id,
        title: e.summary || '(busy)',
        date: allDay ? e.start.date : fmt(start, 'yyyy-MM-dd'),
        start_time: start ? fmt(start, 'HH:mm') : null,
        end_time: end ? fmt(end, 'HH:mm') : null,
        location: e.location || null,
        url: e.htmlLink || null,
      };
    });
  return { events: events, from: fmt(from, 'yyyy-MM-dd'), to: fmt(to, 'yyyy-MM-dd') };
}

function decode_(s) {
  return s.replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
}
`;
}
