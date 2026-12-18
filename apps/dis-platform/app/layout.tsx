import "./home.css";
import "./get-help/navigation.css";
import EmergencyLinks from "./emergency-links";
import "./planning/planning.css";
import PersistentSearch from "./persistent-search";
import AccessDock from "./access-dock";
import "./journey.css";
import "./panorama.css";
import "./shell.css";
import NavigationProgress from "./navigation-progress";
import PanoramaEvidenceFooter from "./panorama-evidence-footer";
import {PanoramaSession} from "./panorama-session";
import {auth} from "@clerk/nextjs/server";
import {ClerkProvider} from "@clerk/nextjs";
import {productionIdentityBlocked} from "../lib/release-gates";
import type {ReactNode} from "react";
import type {Metadata} from "next";
import {PANORAMA_TITLE} from "../lib/panorama-brand";

export const metadata:Metadata={title:{default:PANORAMA_TITLE,template:"%s"},description:"Understand the question and decide what comes next: explore evidence, coordinate services around a person's whole situation, and follow the outcome."};

// Visitor-facing sign-in wording. The hosted accounts page also needs the
// application name changed in the Clerk dashboard.
const CLERK_LOCALIZATION={signIn:{start:{title:"Sign in to Panorama",subtitle:"Welcome back. Sign in to continue to your workspace."}},signUp:{start:{title:"Create your Panorama account",subtitle:"Your questions and saved work stay private to you."}}};

// The root layout must not be statically precomputed in an environment other
// than the production request. Otherwise ClerkProvider may be serialized
// from a preview build even while the dynamic home page correctly blocks auth.
export const dynamic="force-dynamic";

export default async function Layout({children}:{children:ReactNode}){
 // Production with Clerk test keys is a public-only release. Do not mount
 // Clerk's browser SDK against a development tenant while private auth is
 // explicitly blocked: some browsers reject its cross-origin client calls.
 // When the owner provisions a real live key pair and redeploys, ClerkProvider
 // is restored without disabling the private-route/tenant authorization gates.
 const identityBlocked=productionIdentityBlocked(process.env);
 const signedIn=identityBlocked?false:Boolean((await auth()).userId);
 const content=<PanoramaSession><NavigationProgress/><EmergencyLinks/><PersistentSearch signedIn={signedIn} identityBlocked={identityBlocked}/>{children}<PanoramaEvidenceFooter/></PanoramaSession>;
 return <html lang="en"><body data-dis-identity={identityBlocked?"public-only":"clerk-enabled"} style={{fontFamily:"system-ui",margin:0,background:"#f6f8fc",color:"#1b3048"}}>{identityBlocked?content:<ClerkProvider localization={CLERK_LOCALIZATION}>{content}</ClerkProvider>}<AccessDock/></body></html>;
}
