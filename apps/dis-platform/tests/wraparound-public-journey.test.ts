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
test("three realities and whole-system relationships remain understandable in text and lead to existing tools",()=>{
 const html=renderToStaticMarkup(React.createElement(WraparoundIntro));
 for(const meaning of ["What is intended","What actually happens","What people experience","MAGNET","ChainWeb","policy and funding","institutions and service capacity","Education, work, business, safety, technology and healthcare"])assert.ok(html.includes(meaning),meaning);
 for(const href of ["/rosetta#instruments","/research-program","#consult","https://www.bettersciencelab.com/reality-reconciliation"])assert.ok(html.includes('href="'+href+'"'),href);
 assert.match(html,/documented dependency, an observed association and an untested hypothesis/);
 assert.match(html,/proceed, adapt, redirect, pause or stop/);
 assert.match(html,/measure impact separately from activity or satisfaction/);
 assert.match(html,/Each live service connection and outcome requires its own evidence/);
});
test("interdependencies and research-to-local-action roles are explicit without implying proven causal effects or live integration",()=>{
 const html=renderToStaticMarkup(React.createElement(WraparoundIntro));
 for(const name of ["Biological","Clinical","Behavioral","Social","Environmental","Institutional"])assert.ok(html.includes('<strong>'+name+'</strong>'),name);
 assert.match(html,/strength, direction, timing, possible mechanisms and competing explanations/);
 assert.match(html,/An association does not establish causation/);
 for(const name of ["Panorama Research &amp; Health","RPLICE","DIS and MAP–GAP","Wraparound","Thriving Communities","Local adaptation","Sustainment"])assert.ok(html.includes('<strong>'+name+'</strong>'),name);
 assert.match(html,/People, processes, policy and technology/);
 assert.match(html,/does not establish that every connection is operational/);
 assert.match(html,/href="\/planning\?view=implementation"/);
 assert.doesNotMatch(html,/shieldatlas|secureassure|defense capability/i);
});
test("existing capability catalog includes both consolidation sources and explicit healthcare sources without asserting runtime readiness",()=>{
 const c=PLATFORM_CATALOG.find(p=>p.id==="community");const h=PLATFORM_CATALOG.find(p=>p.id==="health");const v=PLATFORM_CATALOG.find(p=>p.id==="veterans");
 assert.ok(c&&c.repositories.includes("mrterryflood-ui/Thriveup")&&c.repositories.includes("mrterryflood-ui/Lifetransitions"));
 assert.ok(h&&h.repositories.includes("mrterryflood-ui/Herhealthcare")&&h.repositories.includes("mrterryflood-ui/Menheathplatforms")&&h.repositories.includes("mrterryflood-ui/Mentalhealthplatform"));
 assert.ok(v&&v.repositories.includes("mrterryflood-ui/Vetstransition"));
 assert.match(c.contribution,/not a verified migration/);
});

test("transportation assistance opens the existing category-specific navigator with its verified source scope and no personal data",()=>{
 const html=renderToStaticMarkup(React.createElement(WraparoundIntro));
 assert.ok(html.includes('href="https://lifetransitionsaid.org/navigator?category=transportation"'));
 assert.match(html,/transportation resource search for Kansas, including Wichita/);
 assert.match(html,/This does not book a ride or confirm a referral/);
 assert.doesNotMatch(html,/category=transportation&amp;[^"]+/);
});
