import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import ReferralEvidence from '../app/planning/referral-evidence';
import {REFERRAL_REPORT_STATUSES} from '../lib/iss-referral-payload';

function view(status:string, observedAt='2026-12-01T12:00:00.000Z', claimValidation='SOURCE_REPORTED_NOT_INDEPENDENTLY_VERIFIED') {
  const record={body:{
    referralReport:{schemaVersion:'iss.referral-status.v1',referralId:'r1',status,observedAt,note:'<b>sample</b>',evidence:{recordId:'source',sha256:'0'.repeat(64)}},
    federation:{sourceAppId:'thriveup',sourceTenantId:'test',transferId:'t1'},
    acceptedBy:'reviewer',acceptedAt:'2026-12-01T12:30:00.000Z',claimValidation,
  }};
  return renderToStaticMarkup(React.createElement(ReferralEvidence,{record}));
}

test('all partner reports require separate checks and preserve the source note as plain text',()=>{
  for(const status of REFERRAL_REPORT_STATUSES){
    const html=view(status);
    assert.match(html,/not been independently verified/);
    assert.match(html,/sends no message and closes no task/);
    assert.match(html,/&lt;b&gt;sample/);
    assert.doesNotMatch(html,/<button|<form|<a /);
  }
  assert.match(view('resolved'),/need persists/);
  assert.match(view('participant_confirmed'),/different facts/);
  assert.match(view('acknowledged'),/responsibility with the sender/);
  assert.match(view('declined'),/Keep the need open/);
  assert.match(view('failed'),/confirm a backup/);
  assert.match(view('cancelled'),/Respect a withdrawal/);
});

test('unexpected status, chronology or evidence classification cannot imply closure',()=>{
  for(const html of [view('verified'),view('resolved','2026-12-01T13:00:00.000Z'),view('resolved',undefined,'VERIFIED')]){
    assert.match(html,/Report needs review/);
    assert.doesNotMatch(html,/Reported status|sample/);
  }
});
