import { ArrowDown, ArrowRight, Check, ClipboardList, FileCheck2, Layers3 } from "lucide-react";
import { Link } from "react-router-dom";
import { useAuthStore } from "@/auth/auth-store";
import { permissions } from "@/auth/permissions";
import { useGetUserQuery } from "@/auth/queryHooks";
import { Button } from "@/components/ui/button";
import "./welcome.css";

const steps = [
    { icon: ClipboardList, title: "Make it yours", text: "Complete the forms shared with you. Your information stays connected to your submission." },
    { icon: FileCheck2, title: "Keep moving forward", text: "See review feedback, make requested changes and follow your submission through approval." },
    { icon: Layers3, title: "Find what comes next", text: "Access the next steps your organization makes available to you." },
];

export default function Root() {
    const { data: user, isPending } = useGetUserQuery({ queryKey: ["getUser"] });
    const signingIn = useAuthStore(store => store.isAuthenticated);
    const managesForms = user?.permissions.includes(permissions.manageForms);
    const browsesForms = user?.permissions.includes(permissions.browseForms);
    return <section className="welcome">
        <div className="welcome-hero">
            <div className="welcome-copy">
                <p className="welcome-kicker"><span /> TRAINING &amp; PLACEMENTS</p>
                <h1>Your next chapter<br />starts <span>here.</span></h1>
                <p className="welcome-description">A little less admin. A lot more possibility. Bring your forms, feedback and next steps together in one workspace.</p>
                <div className="welcome-actions" aria-busy={isPending}>
                    {!isPending && (user || !signingIn) && <>{user ? <>
                        {managesForms && <Button size="lg" asChild><Link to="/admin/forms">Manage forms <ArrowRight data-icon="inline-end" aria-hidden="true" /></Link></Button>}
                        {browsesForms && <Button size="lg" variant={managesForms ? "outline" : "default"} asChild><Link to="/forms">Browse forms</Link></Button>}
                    </> : <><Button size="lg" asChild><Link to="/login">Sign in to view forms <ArrowRight data-icon="inline-end" aria-hidden="true" /></Link></Button><Button size="lg" variant="outline" asChild><Link to="/register">Create account</Link></Button></>}</>}
                    {isPending && <p className="text-sm text-muted-foreground" role="status">Loading your workspace…</p>}
                </div>
                {!user && <p className="welcome-admin">Coordinating the process? <Link to="/admin/login">Admin sign-in <span aria-hidden="true">↗</span></Link></p>}
            </div>
            <div className="welcome-map" aria-label="How the workflow connects">
                <div className="welcome-map-top"><span>A CONNECTED PROCESS</span><span aria-hidden="true">↗</span></div>
                <div className="welcome-map-line" aria-hidden="true" />
                <div className="welcome-map-card"><span className="welcome-map-icon"><ClipboardList size={22} aria-hidden="true" /></span><div><span className="welcome-map-step">01 / YOUR INFORMATION</span><h2>One place to begin.</h2><p>Forms built around your next step.</p></div></div>
                <div className="welcome-map-card"><span className="welcome-map-icon"><FileCheck2 size={22} aria-hidden="true" /></span><div><span className="welcome-map-step">02 / A CLEAR WAY FORWARD</span><h2>Feedback that helps.</h2><p>Review, revise and move ahead.</p></div></div>
                <div className="welcome-map-destination"><span><Check size={20} aria-hidden="true" /></span><div><h2>Ready for what’s next.</h2><p>Verification connects the steps.</p></div><ArrowRight size={22} aria-hidden="true" /></div>
                <p className="welcome-map-footer">YOUR PROGRESS, WITHOUT THE PAPER TRAIL.</p>
            </div>
        </div>
        <div className="welcome-divider"><span>LESS BACK-AND-FORTH. MORE FORWARD.</span><ArrowDown size={16} aria-hidden="true" /></div>
        <div className="welcome-features">{steps.map(({ icon: Icon,title,text },i)=><section key={title}><span className="welcome-feature-index">0{i+1}<Icon size={20} aria-hidden="true" /></span><h2>{title}</h2><p>{text}</p></section>)}</div>
        <footer className="welcome-footer"><span>Placement App</span><span>Built around the next step.</span></footer>
    </section>;
}
