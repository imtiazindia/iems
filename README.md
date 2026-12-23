# Inclusive Education Management System

A single-school web pilot for staff and parents at the fictional Maple Grove School. The school year starts in April. All starter records are invented. There is no student login.

**Use fictional data only.** A holder of the shared pilot link can attempt any account's four-digit PIN. Start from the private link in a new browser tab, sign out between roles, and keep the link within the pilot team.

## Try the pilot

Enter the four-digit PIN. Verification starts on the fourth digit. For a multi-goal plan, use **Children → child → IEP proposal**. Follow the [role-by-role review checklist](docs/proposal-review.md) for evidence, edits, approval and denial.

1. As administrator, select **Register child**. Enter a name, admission number, date of birth, grade, programme and unused parent PIN. Assign staff. Duplicate admission numbers and matching names with the same birth date block registration.
2. Open the child, create a referral and record a screening. Under **Checklists**, use the library to edit indicators or scales. Save a partial screening and resume it. Completed screenings preserve the scale and wording used.
3. Under **Assessments**, record a baseline. Open it and choose **Generate IEP**. Add a measurable outcome, criteria and review date. Set family sharing deliberately. Submit for review. The administrator acting as HoD can approve the submitted version or return it with comments.
4. Open an approved goal to record a session. Reuse a group reference across participants and record each child's own attendance, goal and outcome. Open the baseline to record the midline, then the midline for the endline. Compare like measurements in the child profile.
5. Capture accommodations, feedback and meetings. Parents see only the shared meeting purpose, date, time and location. Counselling notes and counselling attachments have separate access checks.
6. In **Reports**, filter by year, child, programme, grade, date range or domain. Use Excel or the browser's Print / Save as PDF. For a full IEP, open **Reports → Individualised education plan** or choose **Full IEP** in the child profile. Check missing information, review the approved or working goals and export an A4 print view, editable RTF or Excel file. See the [field map and review guide](docs/iep.md).
7. Test a parent PIN. The page shows one linked child, approved shared goals, meetings, the parent's feedback and their referrals. Try teacher accounts separately and verify assignments.
8. Choose **Promote** from the current year to create a new annual profile and optionally carry unfinished goals as drafts. The year selector provides access to earlier records.

## Development

Use Node.js 24 and npm. Run `npm ci`, `npm test`, then `npm run dev`. Open [the local pilot](http://127.0.0.1:5173/#local). The development server uses ephemeral loopback PGlite. Restarting it discards changes. The local-only test PINs in vite.config.js differ from the deployed accounts. Set IEMS_DEV_PINS to a comma-separated list to override them.

Run `npm run build` for the web bundle. Production packages the compiled frontend and API together. See [operations](docs/operations.md) and [design notes](docs/design.md).

## Scope

The review build covers the primary education workflow plus feedback, meetings and basic evaluation counts. One IEP record represents a single versioned goal. The dashboard counts those records. A child in several programmes appears in each corresponding group. Staff workload uses record authors. Screening and scoring are educator inputs. IEP proposals use rules and educator-entered findings linked to uploaded reports. No automated diagnosis, AI generation, staff ranking or outbound messaging is included.

The school should review this web pilot before Android work begins. Production pricing, service commitments, licensing, migration terms and timelines require separate agreement.
