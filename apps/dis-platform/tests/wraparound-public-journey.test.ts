import test from "node:test";
import assert from "node:assert/strict";
import React from "react";
import {renderToStaticMarkup} from "react-dom/server";
import {readFileSync} from "node:fs";
import WraparoundIntro from "../app/wraparound-intro";
import {AUDIENCE_PATHS} from "../lib/audience-paths";
import {findConsultationFocus} from "../lib/consultation-focus";
import {PLATFORM_CATALOG} from "../lib/ecosystem/catalog";

test("Wraparound is discoverable from the existing public homepage and distinct audience paths",()=>{
 const home=readFileSync(new URL("../app/page.tsx",import.meta.url),"utf8");
 assert.match(home,/<WraparoundIntro\s*\/>/);assert.match(home,/href="#wraparound"/);
 for(const id of ["resident","care","government"])assert.ok(AUDIENCE_PATHS.some(p=>p.id===id),id);
 assert.equal(new Set(AUDIENCE_PATHS.map(p=>p.id)).size,AUDIENCE_PATHS.length);
});
test("public introduction renders an accessible visual explanation and links into existing workflows without transmitting data",()=>{
 const html=renderToStaticMarkup(React.createElement(WraparoundIntro));
 assert.match(html,/id="wraparound"/);assert.match(html,/role="img"/);assert.match(html,/<desc id="wrap-diagram-desc"/);
 for(const step of ["Start with a person","See the connections","Choose the next step","Follow the outcome"])assert.ok(html.includes(step),step);
 for(const focus of ["clinical-health-systems","policy-community","social-health"]){assert.ok(findConsultationFocus(focus));assert.ok(html.includes("focus="+focus+"#consult"));}
 assert.match(html,/\/showcase\/wichita-wraparound/);
 assert.match(html,/Consolidation with LifeBridge is not yet verified/);
 assert.match(html,/No referral is sent by opening this link/);
 for(const host of ["herhealthmatters2.com","malehealthmatters2.com","mentalwellnesssupport.net","vetmissiontransition.com"])assert.ok(html.includes("https://"+host),host);
 assert.doesNotMatch(html,/<form|<script|<input/);
});
test("existing capability catalog includes both consolidation sources and explicit healthcare sources without asserting runtime readiness",()=>{
 const c=PLATFORM_CATALOG.find(p=>p.id==="community");const h=PLATFORM_CATALOG.find(p=>p.id==="health");const v=PLATFORM_CATALOG.find(p=>p.id==="veterans");
 assert.ok(c&&c.repositories.includes("mrterryflood-ui/Thriveup")&&c.repositories.includes("mrterryflood-ui/Lifetransitions"));
 assert.ok(h&&h.repositories.includes("mrterryflood-ui/Herhealthcare")&&h.repositories.includes("mrterryflood-ui/Menheathplatforms")&&h.repositories.includes("mrterryflood-ui/Mentalhealthplatform"));
 assert.ok(v&&v.repositories.includes("mrterryflood-ui/Vetstransition"));
 assert.match(c.contribution,/not a verified migration/);
});
