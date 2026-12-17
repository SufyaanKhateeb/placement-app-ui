# Student journey

**Student goal** — “Show me the opportunities my college has shared with me, what I need to do before the deadline and whether my application went through.”

The current public page gives students a clear sign-in button. Its largest example shows how many peers applied. That figure cannot tell a student whether they qualify, how long they have or whether they need to act. The signed-in **Browse jobs** and **My Applications** shortcuts are more useful, but the default email sign-in path skips them.

## Current journey

| Moment | What the student does | What confirms progress |
| --- | --- | --- |
| First visit | Choose **Create an account** at `/register` and complete email verification, or use **Student sign-in** at `/login`. | A standard email flow defaults to `/forms`. A supported return link can change the destination. |
| Find an opening | Choose **Jobs** in navigation, or **Home → Browse jobs** at `/jobs`. Open a role at `/jobs/:id`. | The posting identifies the employer and role. Check requirements, location, instructions and any deadline. An announcement alone has no application step. |
| Decide whether to apply | Look for **Apply**, an eligibility explanation, **Closed** or **Applied**. | Receiving a posting does not guarantee eligibility. If already applied, check the receipt before taking further action. |
| Apply directly | If there is no attached form, choose **Apply**. | This action records the application immediately. Look for **Applied** and the recorded time. |
| Apply with questions | If a form opens at `/jobs/:id/application`, complete the required answers and choose **Submit application**. | Resolve validation errors and check for a dated confirmation. Opening the form alone does not submit it. |
| Return later | Open **My Applications** at `/my-applications` and select the relevant application. | Check submission history. An application receipt confirms submission only. It says nothing about shortlisting or selection. |

### When the path changes

- **No openings yet** — Check Notifications for updates. An empty feed does not tell the student why a particular opportunity is missing.
- **Closed or ineligible** — Read the explanation. Use the listed contact if an academic record appears incorrect. Return to Jobs to explore other openings.
- **Questions changed** — Open **Application updates** in Jobs or **Update application** in My Applications. Review the current questions, choose **Save updated application** before the deadline and check the history. If the form changed again, reload the current version before resubmitting.
- **Submission uncertain** — Check My Applications before retrying. Keep a self-reported external submission distinct from an employer confirmation.

## Recommended journey

**First visit → Inspect an example opening → Sign in or register → Jobs → Apply → Check receipt**

Lead the student section with **“Which roles can I apply for?”** Use a clearly marked example with a role, deadline, requirements and application method. Keep real restricted openings behind sign-in. Put **Student sign-in** and **Create an account** alongside the example.

**Returning visit → Resolve a pending update → Review applications → Browse new openings**

1. Preserve a valid, authorized destination through sign-in. Otherwise take students to Jobs. Keep Forms available for a direct form invitation.
2. Give a pending update priority over new openings. Show the employer, what changed, the deadline and **Update application**. With no pending work, lead with **Browse jobs**.
3. Before a direct submission, make the consequence explicit with **Apply now**. For a form, use **Start application**. After either path, offer **View my application**.

### Walkthrough to validate the proposal

Give a first-time student an opening with a deadline and an attached form. Can they find the deadline, tell when the application becomes final and locate the receipt after signing in again? Then change a required question. Can they find and complete the update without submitting a second application?

[Coordinator journey](placement-coordinator-flow.md) · [Homepage content](README.md)
