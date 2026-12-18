import type { JSX } from "react";
import { createBrowserRouter, LoaderFunctionArgs, RouterProvider } from "react-router-dom";
import "./App.css";
import ErrorPage from "./err-page";
import Layout from "./layout/main-layout";
import Root from "./routes/root";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { LoginPage } from "./routes/login/login";
import { AccountPage } from "./routes/login/account";
import { AccessPage } from "./routes/access/access-page";
import { AdminInvitationPage } from "./routes/access/admin-invitation";
import { AdminSubmissionsPage, AdminSubmissionPage } from "./routes/forms/admin-submissions";
import { AdminFormsPage, FormEditorPage } from "./routes/forms/admin-forms";
import { PublishedFormsPage, PublishedFormPage } from "./routes/forms/published";
import ProtectedPage from "./routes/pages/protected-page";
import { AudienceBuilderPage } from "./routes/jobs/audience-builder";
import { AdminJobsPage, MyPostsPage, StudentJobPage, StudentJobsPage } from "./routes/jobs/job-list";
import { AdminJobComposerPage } from "./routes/jobs/job-composer";
import { JobApplicationFormPage } from "./routes/jobs/job-application-form";
import { ApplicantAnswersPage } from "./routes/jobs/applicant-answers";
import { JobApplicantsPage } from "./routes/jobs/job-applicants";
import { MyApplicationHistoryPage, MyApplicationsPage } from "./routes/jobs/my-applications";
import { StudentSyncPage } from "./routes/student-sync/student-sync";
import { NotificationsPage } from "./routes/notifications/inbox";
import { RegisterPage } from "./routes/register/register";
import Authenticated from "./auth/Authenticated";
import AuthRequired from "./auth/auth-required";
import { PermissionGuard } from "./auth/permission-guard";
import { permissions } from "./auth/permissions";
import NotAuthRequired from "./auth/not-auth-required";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { ScrollTrigger } from "gsap/ScrollTrigger";

const queryClient = new QueryClient();

// initialize and register GSAP plugin
gsap.registerPlugin(useGSAP);
gsap.registerPlugin(ScrollTrigger);

const router = createBrowserRouter([
    {
        id: "root",
        path: "/",
        Component: Layout,
        errorElement: <ErrorPage />,
        children: [
            {
                index: true,
                Component: Root,
            },
            {
                path: "/error",
                element: <ErrorPage />,
            },
            {
                id: "authentication-checked-routes",
                Component: Authenticated,
                errorElement: <ErrorPage />,
                children: [
                    {
                        path: "login",
                        element: notAuthenticatedRequired(<LoginPage />),
                    },
                    {
                        path: "admin/login",
                        element: <LoginPage admin />,
                    },
                    {
                        path: "admin",
                        element: <AccountPage admin />,
                    },
                    {
                        path: "account", handle: "Account",
                        element: <AccountPage />,
                    },
                    {
                        path: "register",
                        element: notAuthenticatedRequired(<RegisterPage />),
                    },
                    {
                        path: "admin/forms",
                        element: <AdminFormsPage />,
                    },
                    {
                        path: "admin/forms/:id", handle: "Form builder",
                        element: <FormEditorPage />,
                    },
                    { path: "admin/submissions", element: <AdminSubmissionsPage /> },
                    { path: "admin/submissions/:id", handle: "Submission", element: <AdminSubmissionPage /> },
                    { path: "admin/access", element: <AccessPage /> },
                    { path: "admin/student-sync", element: <StudentSyncPage /> },
                    { path: "admin/jobs/audiences", element: <AudienceBuilderPage /> },
                    { path: "admin/jobs", element: <AdminJobsPage /> },
                    { path: "admin/jobs/:id", handle: "Post", element: <AdminJobComposerPage /> },
                    {
                        path: "admin/jobs/:id/applicants", handle: "Applicants", element: <JobApplicantsPage />,
                        children: [{ path: ":applicantId/answers", handle: "Answers", element: <ApplicantAnswersPage /> }],
                    },
                    { path: "jobs/my-posts", handle: "My posts", element: authenticatedRequired(<MyPostsPage />), loader: authLoader },
                    { path: "jobs", element: authenticatedRequired(<StudentJobsPage />), loader: authLoader },
                    { path: "jobs/:id", handle: "Opportunity", element: authenticatedRequired(<StudentJobPage />), loader: authLoader },
                    { path: "jobs/:id/application", handle: "Application", element: authenticatedRequired(<JobApplicationFormPage />), loader: authLoader },
                    { path: "my-applications", element: authenticatedRequired(<MyApplicationsPage />), loader: authLoader },
                    { path: "my-applications/:id", handle: "Application history", element: authenticatedRequired(<MyApplicationHistoryPage />), loader: authLoader },
                    { path: "notifications", element: authenticatedRequired(<NotificationsPage />), loader: authLoader },
                    { path: "admin/invitation", handle: "Admin invitation", element: <AdminInvitationPage /> },
                    {
                        path: "forms",
                        element: authenticatedRequired(<PermissionGuard permission={permissions.browseForms}><PublishedFormsPage /></PermissionGuard>),
                        loader: authLoader,
                    },
                    {
                        path: "forms/:id", handle: "Form",
                        element: authenticatedRequired(<PermissionGuard permission={permissions.browseForms}><PublishedFormPage /></PermissionGuard>),
                        loader: authLoader,
                    },
                    {
                        path: "protected", handle: "Protected page",
                        element: authenticatedRequired(<ProtectedPage />),
                        loader: authLoader,
                    },
                ],
            },
        ],
    },
]);

function authenticatedRequired(el: JSX.Element) {
    return <AuthRequired>{el}</AuthRequired>;
}

function notAuthenticatedRequired(el: JSX.Element) {
    return <NotAuthRequired>{el}</NotAuthRequired>;
}

async function authLoader({ request }: LoaderFunctionArgs) {
    return new URL(request.url).pathname;
}

function App() {
    return (
        <QueryClientProvider client={queryClient}>
            <RouterProvider router={router} />
        </QueryClientProvider>
    );
}

export default App;
