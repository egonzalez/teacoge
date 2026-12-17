<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

- Both detailed and summary PDF exports use the same vector chart renderer so charts are included regardless of which export action is selected.
- Global and dedicated sphincter charts share sphincterChartKey and series definitions to split urine/feces by accident status consistently.
- Patient history uses historyCategories to separate available record cards from the combined chart subset while preserving therapist restrictions.
- Home cards use patientKinds for saved selections and sex eligibility; historyCategories uses the complete category list independently so disabling new tracking does not hide past records.
- Behavior charts use behaviorChartSeries to compute daily intensity sums and event counts independently.
- Pictograms and visual supports share the browser-safe pictogramSpeech helper so Spanish speech settings stay consistent across playback actions.
- Invitation activation is the sole access-grant path: service-only database functions atomically limit code attempts, consume short-lived hashed verification proofs, and complete patient access after password setup; legacy auto-claim paths cannot grant access.
- Timer setup and fullscreen share TimerDisplay and one countdown state so the selected circle or five-second cells keep progressing consistently; closing the opaque fullscreen dialog pauses without resetting.
- Visual support pages and patient-sheet dialogs reuse VisualSupports with explicit patient IDs and write permissions so their saved supports and timer behavior stay identical.
- PictogramBoard is shared by the visual-supports section and the existing pictogram URL so both preserve the same patient selection and editing behavior.
- PictogramBoard displays saved patient rows, using defaultPictograms only after a successful empty read without writing defaults to storage; catalog pictograms store Mulberry symbol_id, resolved by PictogramImage via the public index and mulberrySearch; never fetch or show ARASAAC.
- Person selection from the user menu navigates to the home route with a validated patient search parameter; AppShell resolves it only against accessible patients so selection survives route changes without opening an unrelated person.
- Dated reminders reuse the existing reminders store and browser alarm loop; a scheduled date makes an alert one-time while null dates preserve existing recurring medication reminders. Closed-app push delivery is not implemented.
- Therapist category access is enforced by restrictive database policies and authenticated voice role checks; log caches are role-keyed and therapist mode filters exports so hidden records cannot be reused from earlier views.
- The combined chart and the calendar (behavior intensity plus period, illness and sphincter marks) share chartViews data helpers; the PDF draws the same views in pdfCharts so app and reports stay consistent.

- Dedicated and combined app/PDF curves use periodChartEpisodes and illnessChartEpisodes for independent paths; clinicalSeries supplies daily maxima and periodEpisodes table bounds, so no curves join distinct episodes or infer temperatures.
- Illness charts share illnessChartEpisodes for independent curves and a separate I/F date lane in app/PDF; dates without readings must remain visible without implying a temperature.
- Illness daily phases group chronologically by normalized illness name in illnessChartEpisodes; nullable phases preserve legacy episode dates and only actual daily readings enter the curve.
- PDF clinical fills and strokes reuse the same cubic path in the vector renderer so the shading follows the measured curve exactly.
- ClinicalSingleFill shades only the marker footprint for isolated measurements; PDF uses the same fallback and transparent graphics states to blend overlapping clinical fills.
- Excel uses exceljs, PDF_COLORS and the PDF chart rasterized via pdfjs; comparisons use live formulas over Gráfica so values recalculate.
- History uses selectHistoryExport for independent chart/record filters, extraChartSeries for sleep/meals, calendarRecordCounts for shared daily totals, and HistoryDateRange for one Shadcn range picker.
- Every overlay panel uses `.modal-panel`; global CSS in styles.css maximizes it and makes its first child (title + close) sticky, so new screens must keep the header as the panel's first child.
- Custom pictograms and support steps store private patient-photos paths, never signed URLs; PictogramImage resolves temporary URLs so images remain reusable without expiring saved content. Filtered image selectors use a distinct query key to avoid overwriting the full board cache.
- Reminder calendar downloads share a browser-only RFC 5545 serializer with floating local times, weekday recurrence, stable UIDs and DISPLAY alarms; no provider connection is needed, and imported events are independent copies rather than synchronized reminders.
- Support editing uses dnd-kit with stable temporary item IDs, pointer/touch handles and keyboard sorting; only content and final array order are persisted so dragging never changes pictogram identity.
- Reminder periodicity lives in reminders.repeat (null = legacy: dated once, else weekly) with scheduled_date as first day; occursOn drives alarms, nextOccurrence and the .ics RRULE so all three agree.
- Parent-only access uses parentAccess for UI decisions and restrictive RLS for patient updates and medication reads; medication caches include user and profile identity so other sessions cannot reuse protected data.
- Voice-drafted sequences/stories use `draftSupportFromVoice` (src/lib/supportsVoice.functions.ts, @lovable.dev/ai-gateway Responses JSON schema) and browser `startLiveTranscription`; drafts open in SupportEditor so nothing saves without review.
- ABC behavior options come from `BEHAVIOR_GROUPS` (rendered as optgroups); `BEHAVIOR_CHOICES` is the flattened, longest-first list used to recognise saved behaviors.
- Therapist restrictions come only from the THERAPIST role; the manual therapist-mode toggle was removed from the menu.
- Access parent relation travels invite to access; profile fallback preserves legacy rows.
- Every pictogram picker (board add/replace, sequence and story editors) searches through usePictogramSearch: local Spanish matches first, then English matches from translatePictogramTerm against the Mulberry names stored as the fifth index field, so translation failures never block the Spanish results.
