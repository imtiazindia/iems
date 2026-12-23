# Individualized Education Program

Use fictional records during this web pilot. The output follows the school's six-area IEP structure. Page count depends on the child's goals and evidence. Use the A4 print view as the reference for layout. The RTF and spreadsheet contain the same report fields in editable tables.

## Child overview

Choose **Children → child**. The overview shows the child's own words, strengths, communication preferences, participation supports, family priority, most recent observation and review date. **Team & plan** lists assigned staff, family, review and intervention details. **Edit profile** updates the summary. Empty fields are never filled with assumed diagnoses or performance.

**Clinical profile** is limited to administrators and the child's designated special educator for that year. An administrator can disable clinical access on the special educator's account. A separate audited request supplies the clinical fields. Hide clears the panel, and Show requests it again. Show the panel before choosing Edit profile to edit clinical fields. Authorised users should enter the documented wording, scope and assessment date. Clinical documents must use their correct medical, psychological, speech or occupational therapy categories. Keep clinical details out of general observations, filenames and shared text.

Select an approved goal to review evidence, criteria, strengths, supports and the next session. Numeric checks use the recorded number of opportunities, target and required consecutive checks on the goal. The trend shows up to six checks. Percentage assessments use a separate scale. Changing the measurement or denominator prevents unlike values from being combined. The team decides mastery.

Use **Log session** for an attended individual session today. Choose the goal, setting, score when applicable and an observation. The author can correct their latest quick observation that day. A correction adds a version. Use the full **Sessions** tab for other dates, groups, absences or additional detail. Earlier years are read-only. The existing **Full IEP** action opens the printable document.

## Assessment-based proposals

Open **IEP proposal** from the child overview. See the [role-by-role review checklist](proposal-review.md). The administrator and the assigned special educator with clinical access can draft goals. Only the administrator can activate or deny the complete proposal. Original reports and private decision history stay separate from the printable plan. Enter only classroom-appropriate teaching guidance because findings prefill the editable strategy.

The proposal is separate from the manual single-goal workflow below. Its status appears on the child overview and in reminders. Pending proposals stay out of both print modes and dashboard goal totals. Approval publishes all selected goals together. Existing goal IDs keep their linked sessions. Other goals remain unchanged.

## Check a plan

1. Choose the academic year. Open **Reports → Individualised education plan**. The **IEP review list** checks the latest working versions for children you can access. Filter by status or search by name, ID, class or educator. A child with no goals may still be under assessment. The unapproved count includes drafts, returned goals and submissions awaiting a decision.
2. Select a child or use **Children → child → Full IEP**. Confirm their ID. The report opens with the latest approved version of each goal. Choose **Working copy** to review draft revisions. Expand the items to review before signing. An item can list several missing fields.
3. In the profile, check the date of birth, class, guardian, enrolment and team assignments. In **Plan dates**, enter the review frequency and both periods. Confirm or change the quarterly suggestion. The short period must fit inside the long one.
4. Under **Assessments**, add a baseline for a specific skill. Choose the IEP section, subarea or communication mode, strengths, measurement, support and evaluation method. Open the baseline and choose **Generate IEP**. Check the copied present level against the actual assessment.
5. The educator writes a long-term aim and an observable short-term outcome. Include the setting, support, measurement criterion, review date, strategies, materials and accommodations. State explicitly if no accommodations are needed. Submit the goal for review. The administrator acting as HoD reviews and approves or returns that saved version.
6. Link sessions and accommodations to their goal. Record midline and endline assessments from the assessment detail so the baseline link carries through. Check the skill, scale, observation date, method and conditions before saving. Record only observations suitable for the IEP in fields that feed the report.
7. Reopen **Full IEP**. Verify dated evidence against source records. Check the goal status, interpretation, family input and next steps with the team. Use **Goal records and evidence** to inspect the underlying goal. **Editable goal** retains the individual record, including programme, frequency, owner, input and recommendations where entered.
8. Resolve missing items and unapproved revisions before signing. Print from the approved view with A4 portrait selected. Disable browser headers and footers if they add a URL. Sign and date the three lines manually. Upload a scan using the **Signed IEP** category in the child's documents. Retain the signed file for each review.

## Where each field comes from

| IEP field | Capture and processing |
| --- | --- |
| School, child, class and section | School configuration and the selected annual profile. The report also prints the child ID. |
| Age, enrolment, current year and date | Completed years and months at generation, capped at 31 March for a closed year. Enrolment uses an explicit year when provided, otherwise the admission date. A missing year stays blank or marked as missing. |
| Class teacher, special educator, guardians and coordinator | Annual assignments and guardian field. Confirm names before signing. The pilot has one guardian text field and one family account per child. |
| Review or meeting frequency and goal durations | One editable set of dates per child and academic year. Full calendar months use inclusive endpoints. Other spans show inclusive days. For example, 1 October through 31 March covers six months. The dates label the plan. They do not restrict evidence to that short period. |
| Sections | Oral language with receptive and expressive subareas, reading and comprehension, spelling, written expression, mathematics and behaviour appear in template order. Hide empty template areas when useful. Keep additional domains or add a named section for needs such as communication access, mobility or daily living. An empty section does not imply a difficulty. |
| Areas of strength and present level | The educator's goal text and linked baseline. Numeric baselines include the measure and date when available. General interests and diagnoses are never used to infer a skill. |
| Long and short goals | Area-level long-term aims are deduplicated. Each goal contributes a row with a short-term target, the expected outcome if different, criteria, conditions, support and review date. An absent short-term target uses the expected outcome. A long-term aim always requires educator input. |
| Evaluation findings | Educator findings, recorded status, stage notes, latest comparable midline and endline with selected observations, and the latest attended session with performance or a score per setting. A status alone does not count as findings. |
| Evaluation type | Explicit methods from the goal, baseline, comparable stages and selected sessions. The report lists them by goal and again by area. A percentage score alone cannot identify an evaluation method. |
| Strategies and materials used | Goal strategy and resources plus distinct strategies recorded in attended sessions. Confirm planned materials were actually used before signing. |
| Accommodations given | Goal accommodation text and explicitly linked accommodations marked **In use**. Review the goal text for actual implementation. Unlinked recommendations stay in the original records. |
| Team members, signature and date | Names for the parent, academic coordinator and special educator. Blank signature and date columns. A saved approval activates one or more goals. It does not sign the document. |

## Evidence and approval boundaries

- Every compilation is for one child and annual profile. Follow-ups must match the baseline domain, skill, measure and scale. An older unlinked result is included only when the matching baseline is unique. A linked change of measure or ambiguous legacy match is flagged. Records dated ahead of the report are excluded from follow-up, session and accommodation summaries.
- Only percentage accuracy yields a percentage-point change. For example, 40% to 60% yields +20 percentage points. Check prompting, setting and task difficulty before interpreting change. No score generates a diagnosis, mastery decision or recommendation.
- Old **Literacy** entries stay visible under that heading until an educator selects a specific section. New plan fields do not silently change existing goals. After annual promotion, link a new baseline to carried drafts and revise their current level.
- Review flags identify missing fields and selected evidence conflicts. The team still checks quality, appropriateness and applicability. Incomplete exports are marked for review. An approved view can include a previously approved version where a revision is pending. It compiles current year evidence and settings each time. A signed scan preserves the reviewed document.
- Class teachers and family accounts keep their existing limited views. The full IEP is available to authorised report readers. Private counselling records, medical history and diagnosis fields are excluded from compilation. Review free text before sharing.
- Annual data is loaded in the browser. The review list displays 30 children at a time. Test representative school volumes, concurrent editing, authentication, privacy and recovery before using real records at scale.
