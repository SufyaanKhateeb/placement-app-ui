# Placement coordinator journey

**Coordinator goal** — “Get the right opening to the right students, identify where participation drops and report how many students secured placements.”

The public homepage illustrates response to one opening. That helps explain outreach. A coordinator reporting to the college also needs a separate view of outcomes across a graduating cohort. The current app supports outreach and applicant review. Cohort outcome reporting is a proposed extension.

## Current journey

Choose **Coordinators → Coordinator sign-in** on the homepage to return to Home after email sign-in. Direct email sign-in at `/admin/login` opens **Admin account** at `/admin`. Use the navigation or Home shortcuts to reach the work permitted by the account.

| Responsibility | Starting point | Access |
| --- | --- | --- |
| Prepare recipients and publish | **Audiences** or **Manage posts** | `jobs.publish` |
| Review applicants for a published job | **Manage posts → View applicants** | `jobs.applicants.view` |
| Create an application form | **Manage forms** | `forms.manage` |
| Review standalone form submissions | **Submissions** | `submissions.review` |

Publishing and applicant review are separate permissions. A reviewer can start at step 4. If a required action is unavailable, involve a colleague with the relevant access.

1. **Define the audience.** In `/admin/jobs/audiences`, select filters for the intended students and preview matches. For example, check that department and year records support a final-year engineering audience. Missing academic data can make a match unknown. Investigate unexpected counts before publishing. Save the audience for reuse.
2. **Prepare the opening.** In `/admin/jobs`, choose **New post** and include a job opportunity. Add the employer, role, requirements, deadline and instructions. Attach a published application form if answers are needed. Choose **Save draft** to keep the work for later. Leaving a new post before saving discards it. You can also select an audience and publish directly.
3. **Check delivery.** Choose **Preview and review**. Check the student-facing details, form and estimated audience. Go back to correct mistakes or choose **Publish post**. Record the delivered count for this opening. A later audience preview may differ.
4. **Review participation.** Open **View applicants** at `/admin/jobs/:id/applicants`. Search all applicants by name or email. Choose **View answers** to open one submission on its own page. Return via **Applicants** to keep your search and loaded results. Clear the search and load all pages before counting. Keep earlier self-reported submissions identifiable. A standalone announcement has no applicant list.
5. **Remove a post if needed.** In **Manage posts**, admins with publishing access can delete any draft or published post. In user mode, **Jobs → My posts** lists only posts created by that account. Confirm deletion to remove a post from feeds and close applications. Students keep their application history.
5. **Decide whether to follow up.** Compare recipients and distinct applicants for the same opening and time window. If participation is low, check the deadline, eligibility rules and form requirements before planning outreach. A count alone cannot identify which students need a reminder.

### What the homepage example means

If 48 of 120 recipients applied, the application rate is **40%**. The remaining 72 may include ineligible students. Delivery does not prove anyone read the post. The illustration is sample data. The current screens provide recipient counts and applicant records, without a calculated rate or a verified placement count.

## Recommended journey

**Sign in → Review cohort progress → Inspect an opening → Act on a gap → Record outcomes → Report**

1. **Start with a decision.** Show coordinators a placement overview for the selected graduation year, program and reporting period. Display the reporting date and missing data. Give publishers **Create opening** and reviewers **Review applicants** according to access.
2. **Investigate participation.** Open a job to compare delivery, applications and pending updates before the deadline. Allow an authorized coordinator to check the intended recipients of a reminder and exclude students who already completed the requested action.
3. **Record outcomes.** After recruitment, link each offer to a student and opening. Capture the outcome, date, verification source and any later withdrawal. Keep unverified records visible for follow-up. Restrict identifiable records to authorized staff.
4. **Report to the college.** Agree on a placement definition and cohort inclusion rules before comparing departments. Show counts alongside rates so the coordinator can explain changes in the denominator.

### Proposed reporting definitions

| Question | Measure | Counting rule |
| --- | --- | --- |
| Did students respond to this opening? | Application rate | Distinct recipients who applied divided by recipients for that opening. |
| How many students participated this term? | Participating students | Count each cohort member with at least one application in the period once across all jobs. |
| How many offers were made? | Verified offers | Count distinct verified offers. Report withdrawals separately. One student can have multiple offers. |
| How many students secured a placement? | Placed students | Proposed rule pending college agreement. Count each cohort member once with at least one verified, accepted, active offer by the reporting date. |
| What share of the cohort is placed? | Placement rate | Placed students divided by all students in the agreed eligible cohort, including eligible students who never applied. |

Show **Unavailable** when a denominator is zero or missing. Distinguish unknown outcomes from confirmed outcomes. Never infer a placement from an application.

### Walkthrough to validate the proposal

Use a cohort of 100 eligible students. Two students receive three verified offers between them. Both accept one active offer each. The report should show three offers, two placed students and a 2% placement rate. Check that filtering by program recalculates both the numerator and denominator and that a reviewer cannot publish an opening.

[Student journey](student-flow.md) · [Homepage content](README.md)
