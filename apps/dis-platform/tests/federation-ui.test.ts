import test from 'node:test';import assert from 'node:assert/strict';
import React from 'react';import {renderToStaticMarkup} from 'react-dom/server';
import ReferralEvidence from '../app/planning/referral-evidence';
import TaskWorkspace from '../app/planning/task-workspace';
test('received referral report renders through its own schema without becoming a planning or benefit claim',()=>{
 const record={body:{referralReport:{schemaVersion:'iss.referral-status.v1',referralId:'synthetic-referral',status:'accepted',observedAt:'2026-12-06T12:00:00.000Z',note:'<script>untrusted text</script>',evidence:{recordId:'source-evidence',sha256:'a'.repeat(64)}},federation:{sourceAppId:'thriveup',sourceTenantId:'synthetic-cbo',transferId:'synthetic-transfer'},claimValidation:'SOURCE_REPORTED_NOT_INDEPENDENTLY_VERIFIED',acceptedBy:'synthetic-owner',acceptedAt:'2026-12-06T13:00:00.000Z'}};
 assert.equal('report' in record.body,false);const html=renderToStaticMarkup(React.createElement(ReferralEvidence,{record}));
 assert.match(html,/not been independently verified/);assert.match(html,/synthetic-transfer/);assert.match(html,/&lt;script&gt;/);assert.doesNotMatch(html,/<script>/);
});
test('actual task UI distinguishes historic receipts, current evidence and delegated review',()=>{
 const html=renderToStaticMarkup(React.createElement(TaskWorkspace,{organizationId:'synthetic-org',subject:'worker',task:{id:'task',version:2,title:'Synthetic work',assignee:'worker',status:'complete',accountability:{acceptance:{actor:'worker',at:'prior'},delivery:{actor:'worker',at:'prior'},outcomeReview:null},taskEvidenceStatus:{agreement:'CHANGED_OR_UNAVAILABLE',delivery:'CHANGED_OR_UNAVAILABLE',outcomeReview:'NOT_RECORDED',checkedAt:'now'}},setTask:()=>{},snapshot:{members:[{subject_id:'reader',display_name:'Read only participant',role:'viewer',active:true}],records:[]},busy:false,onSave:async()=>{},onInspect:()=>{},onEvent:async()=>{}}));
 assert.match(html,/historical receipts/);assert.match(html,/CHANGED_OR_UNAVAILABLE/);assert.match(html,/Not independently reviewed/);assert.match(html,/Dependencies that must be delivered first/);assert.doesNotMatch(html,/<option value="reader"/);assert.doesNotMatch(html,/Record independent outcome review<\/button>/);
});
