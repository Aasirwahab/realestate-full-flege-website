# Union Tower

Dubai Marina portfolio concept. Prices, availability and architectural renders are illustrative. One featured residence per floor links enquiries to inventory.

| Floors | Layout | Bedrooms | Area (sq ft) |
| --- | --- | --- | --- |
| 1–5 | Cove Studio | Studio | 550 |
| 6–14 | Marina Suite | 1 | 920 |
| 15–18 | Bay Residence | 2 | 1,450 |
| 19–22 | Sky Residence | 3 | 2,200 |
| 23–24 | Penthouse | 4 | 6,500 |

Use Node 24 and run `npm ci` followed by `npm run dev`. For production run `npm run build` and `npm start`.

## Neon

Set DATABASE_URL in .env.local or in the host's server environment. For a fresh database run schema.sql once in the Neon SQL editor. The local project has already been seeded. Missing or incomplete inventory enables preview mode and disables enquiries.

Edit union_residences for pricing and availability. Private tour and plan requests are stored in union_enquiries. Duplicate floor plan requests are suppressed for five minutes. Exclude the test address union-test@example.invalid from exports.

## Visitor tools

Guest favorites use browser storage under `union.saved`. Signed-in visitors have a separate Neon shortlist and can track requests submitted while signed in. Visitors can compare three floors at a time. The five two-page English PDFs in public/brochures are static. Regenerate them with `python scripts/brochures.py` using Pillow, reportlab and pypdf after changing the residence specifications or imagery.

Run schema.sql for existing installations as well. Set NEON_AUTH_BASE_URL and NEON_AUTH_COOKIE_SECRET on the server. Appointment requests reserve one Dubai-time slot across the tower for up to 60 days ahead. Staff can change union_enquiries.status to Confirmed, Completed or Cancelled. Guest requests stay separate from accounts. WhatsApp opens an editable message and does not submit the form.

## Launch and notifications

Set SITE_URL to the public HTTPS origin before building. Local and Vercel preview builds are marked noindex. Inspect /share, /robots.txt and /sitemap.xml on the intended host. Review the illustrative content and configure Neon Auth trusted origins before launch.

1. After schema.sql, install notifications.sql once per target branch with the Neon SQL editor or run `node --env-file=.env.local scripts/install-mail.mjs`. Installation does not backfill prior requests. The staff dashboard checks the pending count every minute while visible, independently of email.
2. Use a verified Brevo mailbox address without a display name in MAIL_FROM. Set BREVO_API_KEY, STAFF_ALERT_EMAIL and a separate randomly generated CRON_SECRET of at least 32 characters in the host secret settings. Keep MAIL_ENABLED=false on previews and development branches. Use separate Neon branches for test and production.
3. Review pending jobs before enabling delivery. Queuing begins at installation. Only enable MAIL_ENABLED=true when authorized to contact the recipients. The worker uses the enquiry contact address, which can differ from the signed-in email. Test with controlled recipients first. Neon Auth verification is separate.
4. Use the public production origin in SITE_URL. The first Vercel deployment can omit it for a noindex demo. Configure the same CRON_SECRET on the machine registering the schedule and in Vercel Production. If the secret is unavailable, generate a replacement in both places and redeploy. Set QSTASH_TOKEN and QSTASH_URL locally from the QStash console. Run `npm run schedule:mail` once after deployment to register the named five-minute POST schedule. The script forwards the Bearer credential to /api/notifications. Never put a secret in the URL. Verify the destination and recent runs in QStash. The app does not use Vercel Cron.
5. Run `npm run test:mail` for offline templates and `npm run check:launch` in an environment with the production settings. In **Admin → Email**, review recent queue results. Check Brevo logs before requeuing failed messages. Only unexpired jobs that exhausted retries and still match their enquiry can be requeued. No message is sent directly by the retry button.
6. When moving to a custom domain, add it to the Vercel project and Neon Auth trusted domains, change SITE_URL, redeploy and register the schedule again. Verify there is exactly one schedule pointing at the new production host. Authenticate the sending domain separately in Brevo.

Staff alerts cover new requests, reschedules and tour cancellations. Customers receive confirmed tour times and cancellations. A reminder is queued 24 hours before a tour if confirmed more than 24 hours ahead. Rescheduling replaces pending notifications. Delivery retries up to five times, with five jobs per invocation and provider idempotency keys. Monitor union_mail for unsent jobs with five attempts or expired deadlines. A sent_at value means provider acceptance. No delivery receipt is tracked. Test addresses ending in .invalid are excluded.

Run `node --env-file=.env.local --experimental-strip-types scripts/check-mail.mjs` to exercise queue transitions in temporary Neon tables and verify message recipients and Dubai time without sending email.

The globe menu stores language and display currency locally. Rates in app/locale.tsx are fixed examples for the demo. AED is the source of all prices.

The Dubai Marina pin is illustrative. The map uses OpenStreetMap, estimates straight-line distances and links to Google Maps for routes. Landmark coordinate references are [Dubai Marina Mall](https://en.wikipedia.org/wiki/Dubai_Marina_Mall), [DMCC Metro](https://en.wikipedia.org/wiki/DMCC_%28Dubai_Metro%29) and [Ain Dubai](https://en.wikipedia.org/wiki/Ain_Dubai).

## Personalized proposals and neighborhood guide

Open a floor plan or select up to three saved residences. Expand **Personalized proposal**, optionally enter a name and download the PDF. The browser generates one image-based page per selection with the current display language, currency, inventory snapshot and gallery image. The recipient name stays in the browser and the downloaded document. Prices are illustrative. Refresh before generating a new snapshot. The separate brochure links still use the static English PDFs.

**Location** opens a north-up distance guide with the illustrative tower pin and three landmarks. Each dotted ring represents approximately 500 metres. Select a point for straight-line distance, switch to **Street map** for the OpenStreetMap view or open directions in Google Maps. The initial guide works without an external map request.

Staff can use **Overview → Buyer demand** to see stage counts and workload for the selected enquiry creation period. Overdue means a follow-up date before today in Dubai. Priority and overdue counts may overlap. The all-time due queue also includes today. Overview CSV exports include the selected period’s breakdown.

## Property assistant and enquiry follow-up

Open **Residences → Property assistant**. A local bilingual Naive Bayes classifier recognizes amenities, locations, tours, finance and home searches. Numeric rules extract minimum bedrooms and an AED budget. Try “two bedrooms under AED 3.5m” or “٢ غرف بميزانية ٣٫٥ مليون”. Check the displayed filters before booking. The assistant uses the current inventory snapshot and handles a limited set of topics. No hosted model or API key is required.

The WhatsApp link opens a draft with the selected preferences and up to three available floors. Booking through the assistant offers an unchecked option to attach preferences. The free-text query stays in the browser. Rerun schema.sql for older installations before deploying these changes.

Admins and agents can open **Enquiries → Follow up** to record a stage, internal note and Dubai follow-up date. The due queue excludes cancelled and closed records. Unavailable or mismatched residences prompt alternatives. Active tour requests and stated purchase windows within 90 days receive priority. Staff decide qualification separately. CSV exports omit notes and buyer preferences. A version check prevents older edits from silently replacing newer ones.

## Investment planner and staff reports

Open **Residences → Investment planner** or select a floor plan. Each example uses the selected residence price. Adjust the assumptions before exporting an AED CSV. The fixed-rate loan uses equal monthly principal and interest payments. The instalment plan is an independent example. Rental yield divides annual rent by purchase price. Net yield deducts vacancy and operating expenses before financing. Annual cash flow also subtracts 12 mortgage payments. No market rents, lender quotes, appreciation, taxes or transaction costs are supplied. Inputs stay in the browser and reset when the planner closes.

Matches show up to three available floors within the AED budget and minimum bedroom count. Saved residences rank first, followed by larger floor area and lower prices. Changing the selected floor keeps the filters until **Reset assumptions** is selected.

Staff with enquiry access can select a rolling 7, 30 or 90 day period in **Overview → Buyer demand**. The report groups requests by creation date and counts current tour outcomes, including requests since cancelled. It measures enquiries, not unique buyers or closed sales. Export the overview CSV for the selected period. Run `node --experimental-strip-types scripts/check-finance.mjs` to check the calculations.

## Tour changes and calendar downloads

Signed-in visitors can reschedule or cancel their own upcoming requested and confirmed tours under **Account → My enquiries**. A successful move replaces the original slot and returns the visit to **Requested** for staff approval. A conflicting slot or a stale booking leaves the existing record untouched. Staff must refresh before acting on a changed time.

**Add to calendar** downloads a one-hour .ics event for a confirmed upcoming visit. Calendar files are snapshots. Remove the old entry after a cancellation or time change and download the new one after confirmation. Times in the account are Dubai local time. Calendar apps display the equivalent time in the device's time zone.

## Staff workspace

Open /admin to access the workspace. The sample dashboard uses fictional records and discards changes on reload.

For first access, sign in at /?account=1 with the invited email address. Open /admin and choose **Send a new code** if needed. Enter the latest six-digit code and select **Verify code**. Sign in again if the session still shows an unverified address. A verified session can claim a matching entry in union_staff_invites once. The server records the role against the Neon Auth user ID and logs activation in the same database statement. Adding an invitation to the database does not send email.

Viewers can read inventory and totals. Agents can also review enquiries and update appointment status. Admins can edit inventory, assign or revoke access by Neon Auth user ID, review recent activity and replace or restore gallery photos and panoramas separately. Media changes appear after reload. The static brochures retain their original artwork. Appointment times use Dubai time. Treat exported CSV files containing customer details as private.

Use **Media → 360°** slots for equirectangular images with a 2:1 aspect ratio. Aim for 6144 × 3072 WebP under 4 MB. The minimum width is 4096 and the stored WebP must fit 2.2 MB. Center the intended opening angle in the source. Gallery photos are independent perspective images. The built-in 1774 × 887 concept panoramas have substantially less detail per viewing angle.

## Exterior and interiors

Choose **3D tower** (cube icon) to rotate the conceptual exterior. Drag vertically to tilt, select a floor directly or use the arrows, and use the magnifier for a close-up. The highlighted level links to its inventory record and plan. This is a procedural model with an illustrative rooftop and facade, without surveyed sightlines or floor-specific photography.

Inside a 360° room, **Auto rotate** turns continuously in place (about 45 seconds per revolution). It starts only on request. Pause and resume keep the current direction. Drag, pinch, scroll or use the camera controls to take over. Choose rooms manually in the room strip. Reduced motion disables the entry fade.

Day, sunset and night share the front elevation and its 24 floor targets. Corner view is a separate illustrative sunset render with different balcony spacing. Select floors there with the up and down buttons or return to the front elevation.

Each layout has living, sleeping and bath panoramas in public/views, plus a shared pool. Additional bedrooms and baths reuse their layout's representative artwork. Drag, use arrow keys or the on-screen controls. WebGL2 projects the panorama onto the viewing sphere, with a repeating flat panorama for unsupported devices. These are concept views from fixed positions. Ambient music is synthesized locally and stays off until enabled.

The interactive facade maps floors 24 through 1 onto the middle 21.7% of tower.webp. Adjust the bands and highlight in app/style.css and the level calculation in app/explorer.tsx together when replacing the tower. Each layout has three interior views and shares the rooftop pool. The plan and mini plan use the same hotspot coordinates from app/inventory.ts. The GSAP transitions use still images and respect reduced motion.
