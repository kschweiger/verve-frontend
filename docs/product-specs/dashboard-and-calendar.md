# Dashboard and Calendar

## Language and formatting

- The dashboard, activity list, and calendar display English or German according to the active app language. Dates and numbers in these views follow the same language.
- Localization preserves the selected period, the meaning of totals, and the calendar's date boundaries. User-entered names and labels returned by the backend are displayed as supplied.

## Dashboard

- Activity history, summary metrics, recent activities, and goals form the activity overview. A header Add action opens upload and manual creation.
- `GET /api/v1/statistics/activity_grid?weeks=52` is the shared history and summary source. The backend owns aggregation; the frontend formats and renders it.
- At widths of 1024px and above, show 52 weeks with Monday–Sunday rows. Below 1024px, show the trailing 12 weeks in chronological order without changing the request or summary period.
- Grid intensity uses activity duration. Active cells expose date, activity count, and active duration; show total duration separately when it differs. Details are available through mouse, keyboard, and touch interaction.
- Inactive and future cells do not expose activity details or enter the keyboard tab order. Details must not clip or shift the layout.
- Keep month labels within the activity grid, including when the current week starts a month. The desktop grid can scroll if the available width cannot fit its columns.
- The four summary cards show Active time, This month, Last active, and Week streak using backend `totals` and `summary`; do not recompute summary semantics from grid cells.
- A null last-active date displays No activity. Relative dates and streak labels use readable singular/plural formatting.
- Recent activities prioritize duration, with distance secondary. Their entries navigate to activity detail.
- The goals widget sits beside recent activities on desktop and follows them on narrow screens. It can grow with the number of visible goals. Records are available from Statistics navigation.
- Show goals for the current week, month, and year in that order. Show every weekly goal. The monthly preview shows up to three goals, with open goals before reached goals and the existing order within each group. Users can expand the remaining monthly goals.
- Start the yearly section collapsed when the weekly rows, monthly preview, and yearly rows would total more than six. The toggle displays the number of yearly goals. Display visible goals by name without period headings. The expansion controls identify the hidden goals.
- Skip empty periods. If all periods are empty, show a single empty state. The widget shows progress and links to the Goals page, where users can create goals and adjust manual progress one step at a time.
- Manual goal controls apply the selected direction and amount through `GET /api/v1/goal/{id}/modify_amount?increase=…&amount=…`. Use the returned goal to update matching entries in the general, yearly, monthly, and weekly caches. A failed request preserves the previous progress and exposes an error.

- Goal editing keeps the modal open with edits and an inline error when a field fails to save. Disable duplicate saves while pending. Save changed fields sequentially through the documented per-attribute endpoint and synchronize all matching goal caches from each response. On retry, submit only fields that have not already been saved; close after every changed field succeeds.

- Activity and location goal creation share timeframe controls, period serialization, validation, and submission state. Pending saves disable duplicate submissions and form controls. Failed saves preserve the form and show an inline error. Changing an activity parent type clears the previous subtype in goal filters, activity creation, and equipment defaults.
- Goal and location views use the active app language for interface text and display formatting. Goal period values and saved names retain their existing formats.

## Calendar

- Below 1024px, show an ordered agenda for the selected month, including rest days and excluding adjacent-month dates.
- At 1024px and above, show the desktop calendar with its weekly-summary column.
- Query-backed views keep the latest selected filters or period when requests finish out of order. Superseded failures do not replace the current loading or error state. Duplicate activity pagination actions request and append a page only once.
- Month navigation uses the existing calendar API. Do not show stale previous-month data while the next month loads.
- Compact history and calendar layouts must fit narrow screens without horizontal overflow.

## Validation Status

The responsive layouts passed automated checks in September 2026. Authenticated browser validation was still pending in the original implementation record; it is not implied by this spec.
