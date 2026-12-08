/** Panorama home: channels, roles and the 30-second story.
 * Every channel points to a destination that exists today. `status` is what a
 * visitor can actually do now, never a roadmap claim:
 *  live     — works now without sign-in
 *  preview  — opens and is usable, with limits stated in `note`
 *  demo     — synthetic demonstration, not real client data
 *  pending  — needs sign-in or a partner that is not yet enrolled
 * Photography: Unsplash (free license), hotlinked from images.unsplash.com. */
export type ChannelStatus='live'|'preview'|'demo'|'pending';
export type Channel={id:string,title:string,blurb:string,href:string,external?:boolean,status:ChannelStatus,note?:string,photo:string,alt:string,roles:RoleId[]};
export type RoleId='family'|'veteran'|'care'|'community'|'government'|'research'|'employer';

const img=(id:string,w=640)=>`https://images.unsplash.com/${id}?auto=format&fit=crop&w=${w}&q=70`;
export const HERO_PHOTO={src:img('photo-1576089073624-b5751a8f4de9',1800),alt:'A family sharing a meal together at home'};

export const ROLES:{id:RoleId,label:string,headline:string}[]=[
 {id:'family',label:'Me & my family',headline:'Your whole situation, one plan you control.'},
 {id:'veteran',label:'Veteran',headline:'From service to civilian life, every need connected.'},
 {id:'care',label:'Care team',headline:'See what else is affecting your patient — and who owns it.'},
 {id:'community',label:'Community organization',headline:'Coordinate with partners without losing your identity.'},
 {id:'government',label:'Government & funders',headline:'See where services fall through, and what to fund.'},
 {id:'research',label:'Researcher',headline:'Move evidence into practice in months, not decades.'},
 {id:'employer',label:'Employer',headline:'Support the life behind the workforce.'},
];

export const CHANNELS:Channel[]=[
 {id:'ask',title:'Ask anything',blurb:'Put a question in plain words. Get sources, perspectives and next steps.',href:'#council',status:'preview',note:'Public research search works now; AI answers are switched off until a model is configured.',photo:img('photo-1758273240360-76b908e7582a'),alt:'Two people in conversation at a table',roles:['family','veteran','care','community','government','research','employer']},
 {id:'wrap-demo',title:'See a wraparound plan',blurb:'Follow one person from needs to accountable services and measured results.',href:'/showcase/wichita-wraparound',status:'demo',note:'Synthetic Wichita scenario — not client data.',photo:img('photo-1761839258803-21515f43190c'),alt:'A grandfather cooking with his grandchildren',roles:['family','care','community','government','employer']},
 {id:'find-help',title:'Find local help',blurb:'Housing, food, rides, work and benefits near you.',href:'https://lifetransitionsaid.org/find-help',external:true,status:'live',note:'Results are leads to confirm with the provider; no referral is sent.',photo:img('photo-1760992003988-1f3dbd65fd60'),alt:'Two people talking at an outdoor market',roles:['family','veteran','community','employer']},
 {id:'veterans',title:'Veteran transition',blurb:'Benefits, work and health for life after service.',href:'https://vetmissiontransition.com',external:true,status:'live',photo:img('photo-1761839258605-d1b118266ccc'),alt:'Two men talking; one wears a veteran cap',roles:['veteran','family','employer']},
 {id:'mind',title:'Mental wellness',blurb:'Support options and how to reach them.',href:'https://mentalwellnesssupport.net',external:true,status:'live',note:'In a crisis, call or text 988.',photo:img('photo-1758273241078-8eec353836be'),alt:'Two women talking in a counseling session',roles:['family','veteran','care','community']},
 {id:'her',title:"Women's health",blurb:'Conditions, care paths and earlier answers.',href:'https://herhealthmatters2.com',external:true,status:'live',photo:img('photo-1638202993928-7267aad84c31'),alt:'A clinician holding a stethoscope',roles:['family','care','research']},
 {id:'his',title:"Men's health",blurb:'Prevention and care that fits real life.',href:'https://malehealthmatters2.com',external:true,status:'live',photo:img('photo-1532938911079-1b06ac7ceec7'),alt:'A doctor holding a stethoscope',roles:['family','veteran','care']},
 {id:'community',title:'Thriving communities',blurb:'Local programs, workforce and community resources.',href:'https://thrivingcommunitiesforall.com',external:true,status:'live',photo:img('photo-1759593047536-5258c3c6a527'),alt:'Two women talking on a bench outdoors',roles:['community','government','employer','family']},
 {id:'meetings',title:'Meetings & decisions',blurb:'Agenda, brief, open questions — then the human decision.',href:'/planning?view=meetings',status:'pending',note:'Needs a verified account and organization membership.',photo:img('photo-1771340592111-19ea0bcd77f3'),alt:'A woman speaking at a podium to a crowd',roles:['community','government','care','employer']},
 {id:'implement',title:'Plan the rollout',blurb:'Setting, adoption, delivery, measures and adaptation.',href:'/planning?view=implementation',status:'pending',note:'Needs a verified account.',photo:img('photo-1771340592111-19ea0bcd77f3'),alt:'A community gathering outdoors',roles:['community','government','care','research']},
 {id:'evidence',title:'Evidence explorer',blurb:'Compare what each source measures — and what it misses.',href:'/rosetta',status:'live',photo:img('photo-1602052577122-f73b9710adba'),alt:'A laboratory bench with a microscope',roles:['research','care','government']},
 {id:'research',title:'Research to practice',blurb:'Walk a study from finding to local implementation.',href:'/research-program',status:'live',photo:img('photo-1614935151651-0bea6508db6b'),alt:'A scientist using a pipette in a lab',roles:['research','government','care']},
 {id:'place',title:'Place & context map',blurb:'See the neighborhood: services, conditions and gaps.',href:'/realty-atlas',status:'live',photo:img('photo-1555192881-d1bee8bdfedf'),alt:'Aerial view of a neighborhood',roles:['government','community','research','employer']},
];

export const STATUS_LABEL:Record<ChannelStatus,string>={live:'Live',preview:'Preview',demo:'Demo',pending:'Sign-in'};

/** The 25-page brief, in five cards a visitor reads in 30 seconds. */
export const STORY=[
 {k:'Who',v:'People and the organizations that serve them — families, veterans, care teams, community groups, government, researchers and employers.'},
 {k:'What',v:'One picture of a person’s whole situation — health, family, money, work, housing, safety — and one plan with a named owner for every step.'},
 {k:'Why',v:'Help is split across many doors. Each one does its part, yet people fall through the gaps between them, and nobody follows the whole outcome.'},
 {k:'How',v:'Ask → see the connections → choose the next step together → follow it until the need is met or we know why it isn’t.'},
 {k:'What’s new',v:'A referral is not an outcome. Panorama compares what was intended, what actually happened and what people experienced — and labels every fact by its evidence.'},
];
