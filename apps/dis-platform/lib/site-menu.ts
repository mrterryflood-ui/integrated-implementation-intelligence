/** Plain-language map of every public page. tests/site-shell.test.ts fails if a page is added but not listed. */
export const SITE_MENU:readonly {title:string;links:readonly (readonly [href:string,label:string,hint:string])[]}[]=[
 {title:'Find help',links:[
  ['/get-help','Get help','Make a support plan'],
  ['/shelter','Shelter tonight','A safe place to stay'],
  ['/housing','Affordable housing','Search by ZIP code'],
  ['/needs','Check where I stand','A private self-check'],
  ['/coverage','Health coverage','Compare official routes'],
  ['/marketplace','Resources','Childcare, veterans, work and more'],
 ]},
 {title:'My community',links:[
  ['/city','City view','Conditions and city requests'],
  ['/county','County and neighborhoods','Compare areas, plan local work'],
  ['/austin','Austin, Texas','Priorities and local pathways'],
  ['/san-antonio','San Antonio, Texas','Getting settled and finding care'],
 ]},
 {title:'Work through a question',links:[
  ['/search','Search','Live answers with sources'],
  ['/council','Ask the Council','Sources and several perspectives'],
  ['/research-program','Research','Plan a study'],
  ['/decision-lab','Check the evidence','Test whether a claim holds up'],
  ['/rosetta','Explain it to others','Reframe for another audience'],
  ['/realty-atlas','Property map','Aerial map and parcel check'],
  ['/tools','Tools and sites','Everything we run, in one list'],
  ['/collaborate','Contribute','Share knowledge or a tool'],
 ]},
 {title:'My Panorama',links:[
  ['/dashboard','My dashboard','Saved tracks and next steps'],
  ['/planning','My workspace','Private planning with a team'],
  ['/integrations','Connections','What is linked and what is not'],
  ['/privacy','My privacy choices','Decide what to share'],
 ]},
 {title:'Learn Panorama',links:[
  ['/guide','User guide','13 languages'],
  ['/tour','Guided tour','See how it works'],
  ['/get-help/rehearsal','Practice a request','A fictional example'],
  ['/showcase/wichita-wraparound','Example plan','One person, connected services'],
  ['/showcase/connected-wraparound','Connected or usual care','Compare two illustrated paths'],
 ]},
];
/** Reached from within a task, or limited to staff. Not offered as a starting point. */
export const PAGES_NOT_IN_MENU=['/','/planning/owner','/voices/review','/workspace','/workspace/case','/cof-followup','/research-program/evidence-action','/research-program/method-validation'];
