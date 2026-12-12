# Activity Descriptions

- **Edit Activity** offers an optional multiline description initialized from the saved Markdown source. Users can add, change, or clear it.
- The frontend sends the Markdown source as `description` when it changes in `PATCH /api/v1/activity/{id}`. Clearing a saved description sends `null`. Unchanged descriptions are omitted.
- Activity detail renders descriptions as Markdown beneath the summary metrics. Missing, null, empty, and whitespace-only descriptions occupy no space.
- Markdown supports headings, emphasis, links, lists, quotes, and code. Raw HTML is displayed as text, unsafe URLs stay inactive, and images display their alternative text.
