import copy
import ast
import hashlib
import importlib.util
import json
import pathlib
import re
import tempfile
import textwrap
import types
import unittest
from pathlib import Path
spec=importlib.util.spec_from_file_location('gate',Path(__file__).resolve().parents[1]/'scripts/engineering_receipt_gate.py')
gate=importlib.util.module_from_spec(spec);spec.loader.exec_module(gate)
mirror_spec=importlib.util.spec_from_file_location('mirror_gate',Path(__file__).resolve().parents[1]/'tools/iss-ebeas/iron_gate.py')
mirror_gate=importlib.util.module_from_spec(mirror_spec);mirror_spec.loader.exec_module(mirror_gate)
SHA='a'*40
class ReceiptGateTests(unittest.TestCase):
    def setUp(self):
        self.temp=tempfile.TemporaryDirectory();self.root=Path(self.temp.name)
        payload=b'SYNTHETIC policy-validator fixture; not application acceptance.'
        (self.root/'proof.txt').write_bytes(payload)
        artifact={'path':'proof.txt','sha256':hashlib.sha256(payload).hexdigest()}
        checks={n:{'revision':SHA,'result':'passed','executedAt':'2026-11-01T23:00:00Z','command':'fixture validation','mode':'synthetic','artifacts':[copy.deepcopy(artifact)]} for n in gate.CANDIDATE_DOMAINS}
        checks['independent_review'].update(reviewer='distinct-fixture-reviewer',provider='internal-audit',criticalOpen=0,highOpen=0)
        self.m={'policyId':gate.POLICY_ID,'policyVersion':gate.POLICY_VERSION,'revision':SHA,'stage':'candidate','builder':'fixture-builder','unresolvedBlockers':[], 'requirements':[{'id':'TEST-1','status':'accepted','implementation':['fixture'],'tests':['fixture']}], 'checks':checks}
    def tearDown(self): self.temp.cleanup()
    def validate(self,m=None,stage='candidate'): return gate.validate(self.m if m is None else m,self.root,SHA,stage)
    def test_consistent_fixture_is_not_application_proof(self): self.assertEqual(self.validate(),[])
    def test_every_required_gate_is_required(self):
        for n in gate.CANDIDATE_DOMAINS:
            with self.subTest(n=n):
                m=copy.deepcopy(self.m);del m['checks'][n];self.assertTrue(self.validate(m))
    def test_non_success_never_counts(self):
        for result in ['neutral','skipped','pending','failed','cancelled','timed_out','quota_limited',None]:
            with self.subTest(result=result):
                m=copy.deepcopy(self.m);m['checks']['independent_review']['result']=result;self.assertTrue(self.validate(m))
    def test_wrong_revision_at_any_gate_is_rejected(self):
        for n in gate.CANDIDATE_DOMAINS:
            m=copy.deepcopy(self.m);m['checks'][n]['revision']='b'*40;self.assertTrue(self.validate(m))
    def test_unresolved_requirement_and_unknown_blockers_fail(self):
        self.m['requirements'][0]['status']='implemented';self.assertTrue(self.validate())
        self.m['requirements'][0]['status']='accepted';self.m['unresolvedBlockers']=None;self.assertTrue(self.validate())
    def test_no_artifacts_is_not_evidence(self): self.m['checks']['resilience']['artifacts']=[];self.assertTrue(self.validate())
    def test_hash_tampering_is_detected(self): (self.root/'proof.txt').write_text('altered');self.assertTrue(self.validate())
    def test_traversal_and_absolute_path_are_rejected(self):
        for path in ['../proof.txt','/tmp/proof.txt']:
            m=copy.deepcopy(self.m);m['checks']['resilience']['artifacts'][0]['path']=path;self.assertTrue(self.validate(m))
    def test_symlink_is_rejected(self):
        (self.root/'alias.txt').symlink_to(self.root/'proof.txt');self.m['checks']['resilience']['artifacts'][0]['path']='alias.txt';self.assertTrue(self.validate())
    def test_builder_is_not_independent_reviewer(self): self.m['checks']['independent_review']['reviewer']='fixture-builder';self.assertTrue(self.validate())
    def test_bugbot_fixture_is_allowed_by_both_validators_without_claiming_execution(self):
        for validator in [gate,mirror_gate]:
            for provider in ['Cursor','Cursor Bugbot','Bugbot','  Cursor Bugbot  ']:
                with self.subTest(validator=validator.__name__,provider=provider):
                    self.m['checks']['independent_review']['provider']=provider
                    self.assertEqual(validator.validate(self.m,self.root,SHA),[])
    def test_findings_zero_must_be_explicit_numeric(self):
        for count in [None,False,1,-1,'0']:
            self.m['checks']['independent_review']['criticalOpen']=count;self.assertTrue(self.validate())
    def test_unreviewed_not_applicable_fails(self): self.m['checks']['persistence_migrations']['result']='not_applicable';self.assertTrue(self.validate())
    def test_documented_scoped_applicability(self):
        self.m['checks']['persistence_migrations'].update(result='not_applicable',rationale='Documentation-only change with no persistence or schema impact.',reviewedBy='distinct-fixture-reviewer');self.assertEqual(self.validate(),[])
    def test_review_itself_cannot_be_not_applicable(self):
        self.m['checks']['independent_review'].update(result='not_applicable',rationale='Attempt to omit an independent review.',reviewedBy='another-reviewer');self.assertTrue(self.validate())
    def test_candidate_never_implies_deployed(self): self.assertTrue(self.validate(stage='deployed'))
    def test_live_deployment_requires_identity_and_behavioral_receipts(self):
        self.m['stage']='deployed';self.m['checks']['deployment']=copy.deepcopy(self.m['checks']['requirements']);self.assertTrue(self.validate(stage='deployed'))
        self.m['checks']['deployment'].update(mode='live',deployedRevision=SHA,deploymentId='fixture-deploy',environment='fixture',healthProbe='fixture-health',behavioralProbe='fixture-behavior',rollbackReference='fixture-rollback');self.assertEqual(self.validate(stage='deployed'),[])
    def test_invalid_calendar_and_ambiguous_timestamps_fail(self):
        for date in ['2026-02-30T10:00:00Z','2026-11-01T23:00:00','2026-11-01T24:00:00Z',None]:
            self.m['checks']['resilience']['executedAt']=date;self.assertTrue(self.validate())
    def test_bad_root_manifest_is_handled(self): self.assertTrue(gate.validate([],self.root,SHA))
    def test_unknown_stage_and_short_sha_fail(self):
        self.assertTrue(gate.validate(self.m,self.root,SHA,'unknown'));self.assertTrue(gate.validate(self.m,self.root,'a'*7))
    def test_requirement_duplicates_and_no_traceability_fail(self):
        self.m['requirements'].append(copy.deepcopy(self.m['requirements'][0]));self.assertTrue(self.validate())
        self.m['requirements']=self.m['requirements'][:1];self.m['requirements'][0]['tests']=[];self.assertTrue(self.validate())
    def test_whitespace_and_case_cannot_create_a_distinct_reviewer(self):
        for same in [' fixture-builder', 'fixture-builder ', 'FIXTURE-BUILDER', '  Fixture-Builder  ']:
            m=copy.deepcopy(self.m);m['checks']['independent_review']['reviewer']=same;self.assertTrue(self.validate(m))
            m=copy.deepcopy(self.m);m['builder']=same;m['checks']['independent_review']['reviewer']='fixture-builder';self.assertTrue(self.validate(m))
    def test_self_approved_omission_is_rejected_after_normalization(self):
        self.m['checks']['persistence_migrations'].update(result='not_applicable',rationale='Documentation-only change with no database impact.',reviewedBy='  FIXTURE-BUILDER  ')
        self.assertTrue(self.validate())
    def test_controls_cannot_disguise_principal(self):
        for invalid in ['reviewer\x00', 'reviewer\u200b', 'reviewer\nother']:
            self.m['checks']['independent_review']['reviewer']=invalid;self.assertTrue(self.validate())
    def test_runtime_independent_time_bounds(self):
        for value in ['2026-11-01T24:00:00Z','2026-11-01T23:60:00Z','2026-11-01T23:59:60Z','2026-11-01T23:00:00+24:00','2026-11-01T23:00:00+00:60']:
            self.assertIsNone(gate.timestamp(value),value)
        self.assertIsNotNone(gate.timestamp('2028-02-29T23:59:59+05:30'))
    def test_bugbot_label_cannot_replace_valid_exact_independent_review_evidence(self):
        invalid_reviews=[
            ({'revision':'b'*40},'wrong revision'),
            ({'reviewer':None},'distinct reviewer required'),
            ({'reviewer':'  FIXTURE-BUILDER  '},'distinct reviewer required'),
            ({'criticalOpen':1},'unresolved or unknown critical/high findings'),
            ({'highOpen':None},'unresolved or unknown critical/high findings'),
            ({'highOpen':False},'unresolved or unknown critical/high findings'),
            ({'executedAt':None},'timezone-aware valid execution time required'),
            ({'command':''},'execution/review method required'),
            ({'mode':None},'evidence mode required'),
            ({'artifacts':[]},'bounded artifact evidence required'),
            ({'artifacts':[{'path':'proof.txt','sha256':'0'*64}]},'artifact hash mismatch'),
        ]
        invalid_reviews.extend(({'result':result},'check did not pass') for result in ['neutral','skipped','pending','failed','cancelled','timed_out','quota_limited',None])
        for validator in [gate,mirror_gate]:
            for patch,error in invalid_reviews:
                with self.subTest(validator=validator.__name__,patch=patch):
                    m=copy.deepcopy(self.m)
                    m['checks']['independent_review'].update(provider='Cursor Bugbot',**patch)
                    self.assertIn('independent_review: '+error,validator.validate(m,self.root,SHA))
            m=copy.deepcopy(self.m);del m['checks']['independent_review']
            self.assertIn('Missing check: independent_review',validator.validate(m,self.root,SHA))
class SourceEvidenceWorkflowTests(unittest.TestCase):
    """Execute the actual embedded collector policy with synthetic Git/check APIs.

    No GitHub, signing, application or production call is performed here.
    """
    def setUp(self):
        self.temp=tempfile.TemporaryDirectory();self.addCleanup(self.temp.cleanup)
        self.root=Path(self.temp.name)
        path=Path(__file__).resolve().parents[1]/'.github/workflows/source-evidence-attestation.yml'
        self.workflow=path.read_text()
        blocks=re.findall(r"          python3 - <<'PY'\n(.*?)\n          PY",self.workflow,re.S)
        self.assertEqual(len(blocks),2)
        self.collector=ast.parse(textwrap.dedent(blocks[0]))
        compile(textwrap.dedent(blocks[1]),str(path),'exec')
        self.panorama='refs/heads/feat/panorama-answer-first-perspectives-20261208'
        self.observer='refs/heads/fix/council-live-witness-20261207'
        self.original='refs/heads/fix/council-multimodel-stakeholder-20261207'
        self.repo='mrterryflood-ui/integrated-implementation-intelligence'
        self.required={'typecheck','candidate-browser','codeql','engineering-receipt-validator-tests',
                       'Fail-closed schema and evidence boundaries',
                       'Synthetic component behavior (not production acceptance)'}

    def allowed(self,variable):
        branch=next(node for node in ast.walk(self.collector)
                    if isinstance(node,ast.If) and isinstance(node.test,ast.Name) and node.test.id==variable)
        assignment=next(node for node in branch.body if isinstance(node,ast.Assign)
                        and any(isinstance(target,ast.Name) and target.id=='allowed' for target in node.targets))
        paths=ast.literal_eval(assignment.value)
        self.assertIsInstance(paths,set)
        self.assertTrue(all(isinstance(path,str) and '*' not in path and '..' not in path.split('/') for path in paths))
        return paths

    def policy(self,ref=None,changed=None,ancestor=True,dirty=False,env_patch=None,checkout=SHA):
        ref=ref or self.panorama
        if changed is None:
            changed=self.allowed('observer_correction' if ref==self.observer else 'panorama_candidate')
        env={'RUNNER_TEMP':str(self.root),'GITHUB_ENV':str(self.root/'env'),
             'GITHUB_REPOSITORY':self.repo,'GITHUB_SHA':SHA,'GITHUB_REF':ref,
             'SOURCE_WORKFLOW':'.github/workflows/source-evidence-attestation.yml',
             'GITHUB_WORKFLOW_SHA':SHA,
             'GITHUB_WORKFLOW_REF':self.repo+'/.github/workflows/source-evidence-attestation.yml@'+ref}
        env.update(env_patch or {})
        def git_output(command):
            if command==['git','rev-parse','HEAD']:return (checkout+'\n').encode()
            if command==['git','status','--porcelain','--untracked-files=no']:return b' M unreviewed.ts\n' if dirty else b''
            if command[:3]==['git','diff','--name-only']:return ('\n'.join(sorted(changed))+'\n').encode()
            raise AssertionError('Unexpected synthetic Git call: '+repr(command))
        def process(command,**kwargs):
            self.assertEqual(command[:3],['git','merge-base','--is-ancestor'])
            return types.SimpleNamespace(returncode=0 if ancestor else 1)
        namespace={'os':types.SimpleNamespace(environ=env),'pathlib':__import__('pathlib'),
                   'json':json,'re':re,'subprocess':types.SimpleNamespace(check_output=git_output,run=process)}
        prefix=[]
        for node in self.collector.body:
            if isinstance(node,ast.Assign) and any(isinstance(t,ast.Name) and t.id=='deadline' for t in node.targets):break
            if not isinstance(node,(ast.Import,ast.ImportFrom)):prefix.append(node)
        exec(compile(ast.Module(body=prefix,type_ignores=[]),'<actual-source-evidence-policy>','exec'),namespace)
        return namespace

    def checks(self,names):
        return [{'id':i+1,'name':name,'head_sha':SHA,'status':'completed','conclusion':'success',
                 'app':{'slug':'github-actions'}} for i,name in enumerate(sorted(names))]

    def collect(self,namespace,checks):
        def process(command,**kwargs):
            self.assertEqual(command[:4],['gh','api','--paginate','--slurp'])
            return types.SimpleNamespace(stdout=json.dumps([{'check_runs':checks}]))
        namespace['subprocess'].run=process
        namespace.update(deadline=0,time=types.SimpleNamespace(monotonic=lambda:1,sleep=lambda _:None))
        loop=next(node for node in self.collector.body if isinstance(node,ast.While))
        exec(compile(ast.Module(body=[loop],type_ignores=[]),'<actual-source-evidence-checks>','exec'),namespace)
        return namespace

    def operational_state(self,checks):
        manifest=next(node.value for node in self.collector.body if isinstance(node,ast.Assign)
                      and any(isinstance(t,ast.Name) and t.id=='manifest' for t in node.targets))
        operational=next(value for key,value in zip(manifest.keys,manifest.values) if isinstance(key,ast.Constant) and key.value=='operationalEvidence')
        state=next(value for key,value in zip(operational.keys,operational.values) if isinstance(key,ast.Constant) and key.value=='state')
        return eval(compile(ast.Expression(state),'<actual-source-evidence-state>','eval'),{'operational':checks})

    def test_panorama_requires_all_six_configured_candidate_jobs(self):
        policy=self.policy()
        self.assertEqual(policy['required'],self.required)
        self.assertEqual(policy['scope']['baseRevision'],'448324de2f64ac1be3b68d6c8e12d777cd8159dd')
        self.assertEqual(policy['operational_required'],set())
        result=self.collect(policy,self.checks(self.required))
        self.assertTrue(result['source_passed'])
        self.assertEqual(self.operational_state(result['operational']),'NOT_RUN')
        with self.assertRaises(RuntimeError):
            self.collect(self.policy(),self.checks(self.required-{'codeql'}))

    def test_unreviewed_and_omitted_paths_block_both_bounded_branches(self):
        for ref,variable in [(self.panorama,'panorama_candidate'),(self.observer,'observer_correction')]:
            allowed=self.allowed(variable)
            for changed in [allowed|{'apps/dis-platform/lib/unreviewed.ts'},allowed-{sorted(allowed)[0]}]:
                with self.subTest(ref=ref,changed=changed),self.assertRaises(AssertionError):self.policy(ref,changed)

    def test_wrong_repository_branch_revision_dirty_checkout_and_ancestry_are_denied(self):
        invalid=[{'ref':'refs/heads/main'},{'env_patch':{'GITHUB_REPOSITORY':'another/repo'}},
                 {'env_patch':{'GITHUB_WORKFLOW_SHA':'b'*40}},{'checkout':'b'*40},
                 {'env_patch':{'GITHUB_WORKFLOW_REF':self.repo+'/other.yml@'+self.panorama}},
                 {'dirty':True},{'ancestor':False}]
        for kwargs in invalid:
            with self.subTest(kwargs=kwargs),self.assertRaises(AssertionError):self.policy(**kwargs)

    def test_missing_non_success_and_stale_checks_never_supply_candidate_evidence(self):
        with self.assertRaises(RuntimeError):self.collect(self.policy(),self.checks(self.required-{'candidate-browser'}))
        for state in ['failure','skipped','neutral','cancelled','timed_out']:
            checks=self.checks(self.required);checks[0]['conclusion']=state
            with self.subTest(state=state),self.assertRaises(AssertionError):self.collect(self.policy(),checks)
        checks=self.checks(self.required);checks[0]['head_sha']='b'*40
        with self.assertRaises(AssertionError):self.collect(self.policy(),checks)
        checks=self.checks(self.required);checks[0]['status']='in_progress';checks[0]['conclusion']=None
        with self.assertRaises(RuntimeError):self.collect(self.policy(),checks)

    def test_untrusted_check_producer_cannot_supply_a_pass(self):
        checks=self.checks(self.required);checks[0]['app']['slug']='untrusted-app'
        with self.assertRaises(RuntimeError):self.collect(self.policy(),checks)

    def test_live_states_never_turn_missing_pending_or_failed_into_pass(self):
        self.assertEqual(self.operational_state([]),'NOT_RUN')
        self.assertEqual(self.operational_state([{'status':'in_progress','conclusion':None}]),'PENDING')
        self.assertEqual(self.operational_state([{'status':'completed','conclusion':'failure'}]),'HOLD')
        self.assertEqual(self.operational_state([{'status':'completed','conclusion':'success'}]),'OBSERVED_CHECKS_PASSED_NOT_RELEASE_ACCEPTANCE')

    def test_historical_observer_still_requires_successful_live_monitor(self):
        policy=self.policy(self.observer)
        self.assertEqual(policy['operational_required'],{'public-mobile-e2e'})
        with self.assertRaises(RuntimeError):self.collect(policy,self.checks(policy['required']))
        policy=self.policy(self.observer);checks=self.checks(policy['required']|{'public-mobile-e2e'})
        next(c for c in checks if c['name']=='public-mobile-e2e')['conclusion']='failure'
        with self.assertRaises(AssertionError):self.collect(policy,checks)
        policy=self.policy(self.observer)
        self.assertTrue(self.collect(policy,self.checks(policy['required']|{'public-mobile-e2e'}))['operational_passed'])

    def test_historical_original_keeps_all_source_checks_and_terminal_monitor(self):
        policy=self.policy(self.original)
        self.assertEqual(policy['required'],(self.required-{'codeql'})|{'contract','public-read-only-witness','source-reproduction','grade-four-core','SPOC synthetic extraction and retirement'})
        self.assertEqual(policy['operational_required'],{'public-mobile-e2e'})
        with self.assertRaises(RuntimeError):self.collect(policy,self.checks(policy['required']))
        policy=self.policy(self.original);checks=self.checks(policy['required']|{'public-mobile-e2e'})
        next(c for c in checks if c['name']=='public-mobile-e2e')['conclusion']='failure'
        result=self.collect(policy,checks)
        self.assertTrue(result['source_passed'])
        self.assertEqual(self.operational_state(result['operational']),'HOLD')


class CodeQLResultTests(unittest.TestCase):
    """Exercise the actual workflow parser; fixtures do not claim a CodeQL run."""
    def setUp(self):
        path=Path(__file__).resolve().parents[1]/'.github/workflows/dis-platform-checks.yml'
        workflow=path.read_text()
        blocks=re.findall(r"          python3 - <<'PY'\n(.*?)\n          PY",workflow,re.S)
        self.assertEqual(len(blocks),1)
        tree=ast.parse(textwrap.dedent(blocks[0]))
        compile(tree,str(path),'exec')
        names={'require','codeql_result_identity','load_codeql_disposition','inspect_codeql_sarif','require_codeql_outcome'}
        body=[node for node in tree.body if isinstance(node,ast.FunctionDef) and node.name in names]
        self.assertEqual(len(body),5)
        constants={node.targets[0].id:ast.literal_eval(node.value) for node in tree.body
                   if isinstance(node,ast.Assign) and isinstance(node.targets[0],ast.Name)
                   and node.targets[0].id in {'CONTROL_RULE','DISPOSITION_PATH','DISPOSITION_SHA256','ROUTE_TEST_PATH','ROUTE_TEST_NAME'}}
        self.namespace={**constants,'hashlib':hashlib,'json':json,'pathlib':pathlib,'re':re}
        exec(compile(ast.Module(body=body,type_ignores=[]),'<actual-codeql-result-parser>','exec'),self.namespace)
        self.document={'version':'2.1.0','runs':[{
            'tool':{'driver':{'name':'CodeQL','semanticVersion':'2.27.6','rules':[
                {'id':'js/command-line-injection'},{'id':'js/path-injection'}]}},
            'properties':{'sourceRevision':SHA,'sourceTree':'b'*40,'scope':'candidate'},'results':[]}]}
        self.inspect=self.namespace['inspect_codeql_sarif']
        self.outcome=self.namespace['require_codeql_outcome']
        self.load_disposition=self.namespace['load_codeql_disposition']
        self.repo=path.parents[2]
        self.record=json.loads((self.repo/constants['DISPOSITION_PATH']).read_text())
        self.disposition=self.load_disposition(self.repo,constants['DISPOSITION_PATH'],constants['DISPOSITION_SHA256'])

    def evaluate(self,document=None,scope='candidate'):
        value=self.inspect(self.document if document is None else document,'2.27.6',SHA,'b'*40,scope)
        self.outcome(value,scope)
        return value

    def test_actual_positive_and_negative_results_are_required(self):
        self.assertEqual(self.evaluate()['findings'],0)
        with self.assertRaises(ValueError):self.evaluate(scope='positive')
        self.document['runs'][0]['properties']['scope']='positive'
        with self.assertRaises(ValueError):self.evaluate(scope='positive')
        self.document['runs'][0]['results']=[{'ruleId':'js/command-line-injection'}]
        self.assertEqual(self.evaluate(scope='positive')['findings'],1)
        self.document['runs'][0]['properties']['scope']='negative'
        with self.assertRaises(ValueError):self.evaluate(scope='negative')
        self.document['runs'][0]['results']=[]
        self.assertEqual(self.evaluate(scope='negative')['findings'],0)

    def test_empty_or_wrong_tool_reports_cannot_count_as_clean(self):
        invalid=[{},[],{'version':'2.1.0','runs':[]},{'version':'2.1.0','runs':[{}]}]
        for field,value in [('name','Another scanner'),('semanticVersion','2.27.5'),('rules',[])]:
            document=copy.deepcopy(self.document);document['runs'][0]['tool']['driver'][field]=value;invalid.append(document)
        for document in invalid:
            with self.subTest(document=document),self.assertRaises((ValueError,AttributeError,TypeError)):
                self.evaluate(document)

    def test_revision_tree_and_scope_must_match(self):
        for field in ['sourceRevision','sourceTree','scope']:
            document=copy.deepcopy(self.document);document['runs'][0]['properties'][field]='unmatched'
            with self.subTest(field=field),self.assertRaises(ValueError):self.evaluate(document)

    def test_missing_security_query_or_unbound_finding_is_rejected(self):
        document=copy.deepcopy(self.document);document['runs'][0]['tool']['driver']['rules']=[{'id':'js/path-injection'}]
        with self.assertRaises(ValueError):self.evaluate(document)
        self.document['runs'][0]['results']=[{'ruleId':'unreported/query'}]
        with self.assertRaises(ValueError):self.evaluate()

    def test_failed_execution_and_error_diagnostics_are_not_clean(self):
        for invocation in [{'executionSuccessful':False},
                           {'toolExecutionNotifications':[{'level':'error','message':{'text':'Extraction failed'}}]},
                           {'toolConfigurationNotifications':[{'level':'error','message':{'text':'Queries missing'}}]}]:
            document=copy.deepcopy(self.document);document['runs'][0]['invocations']=[invocation]
            with self.subTest(invocation=invocation),self.assertRaises(ValueError):self.evaluate(document)

    def test_suppressed_and_lower_severity_findings_still_require_review(self):
        for finding in [{'ruleId':'js/command-line-injection','level':'error'},
                        {'ruleId':'js/path-injection','level':'warning'},
                        {'ruleId':'js/command-line-injection','suppressions':[{'kind':'inSource','status':'accepted'}]}]:
            self.document['runs'][0]['results']=[finding]
            observation=self.inspect(self.document,'2.27.6',SHA,'b'*40,'candidate')
            self.assertEqual(observation['findings'],1)
            with self.subTest(finding=finding),self.assertRaises(ValueError):self.outcome(observation,'candidate')

    def test_coverage_and_nonerror_diagnostics_are_reported_without_false_file_count(self):
        self.document['runs'][0]['artifacts']=[{'location':{'uri':'sample.ts'}}]
        self.document['runs'][0]['invocations']=[{'toolExecutionNotifications':[{'level':'warning','message':{'text':'Scope limitation'}}]}]
        result=self.evaluate()
        self.assertEqual(result['reportedArtifactCount'],1)
        self.assertIsNone(result['analyzedFileCount'])
        self.assertEqual(len(result['diagnostics']),1)

    def reviewed_observation(self,mutate_result=None,mutate_rule=None,extra_results=None):
        document=copy.deepcopy(self.document)
        result=copy.deepcopy(self.record['originalObservation']['result'])
        rule=copy.deepcopy(self.record['originalObservation']['ruleMetadata'])
        if mutate_result:mutate_result(result)
        if mutate_rule:mutate_rule(rule)
        document['runs'][0]['tool']['driver']['rules'].append(rule)
        document['runs'][0]['results']=[result]+(extra_results or [])
        return self.inspect(document,'2.27.6',SHA,'b'*40,'candidate')

    def disposition_fixture(self,mutate_record=None,mutate_files=None,repin=True):
        """Mutate temporary proof/source copies; never rewrite the real review."""
        with tempfile.TemporaryDirectory() as directory:
            root=Path(directory);record=copy.deepcopy(self.record)
            for name in record['sourceBindings']:
                path=root/name;path.parent.mkdir(parents=True,exist_ok=True)
                path.write_bytes((self.repo/name).read_bytes())
            if mutate_record:mutate_record(record)
            if mutate_files:mutate_files(root)
            path=root/'review.json';path.write_text(json.dumps(record,indent=2)+'\n')
            digest=hashlib.sha256(path.read_bytes()).hexdigest() if repin else self.namespace['DISPOSITION_SHA256']
            return self.load_disposition(root,'review.json',digest)

    def test_exact_reviewed_false_positive_retains_raw_finding_and_severity(self):
        result=self.reviewed_observation();self.outcome(result,'candidate',self.disposition)
        self.assertEqual(result['findings'],1)
        self.assertEqual(result['findingDetails'][0]['ruleDefaultLevel'],'error')
        self.assertEqual(result['findingDetails'][0]['securitySeverity'],'7.8')
        self.assertEqual(result['reviewedFalsePositiveCount'],1)
        self.assertEqual(result['unresolvedFindings'],0)
        self.assertFalse(result['findingDispositions'][0]['releaseApproval'])
        self.assertEqual(self.record['originalObservation']['rawCandidateFindings'],21)
        self.assertEqual(self.record['originalObservation']['originalJobOutcome'],'HOLD')

    def test_duplicate_or_additional_finding_remains_unresolved(self):
        for extra in [self.record['originalObservation']['result'],{'ruleId':'js/path-injection'}]:
            result=self.reviewed_observation(extra_results=[extra])
            with self.subTest(extra=extra['ruleId']),self.assertRaises(ValueError):
                self.outcome(result,'candidate',self.disposition)
            self.assertEqual(result['unresolvedFindings'],2)
            self.assertEqual(result['reviewedFalsePositiveCount'],0)

    def test_changed_finding_identity_location_fingerprint_flow_or_severity_holds(self):
        mutations=[
            lambda r:r.update(ruleId='js/path-injection'),
            lambda r:r['message'].update(text='Another sensitive action'),
            lambda r:r['locations'][0]['physicalLocation']['region'].update(startLine=9),
            lambda r:r['locations'][0]['physicalLocation']['region'].update(startColumn=7),
            lambda r:r['locations'][0]['physicalLocation']['region'].update(endColumn=30),
            lambda r:r['locations'][0]['physicalLocation']['artifactLocation'].update(uri='app/api/other/route.ts'),
            lambda r:r['locations'][0]['physicalLocation']['artifactLocation'].update(uriBaseId='OTHER_ROOT'),
            lambda r:r['partialFingerprints'].update(primaryLocationLineHash='another:1'),
            lambda r:r['partialFingerprints'].update(primaryLocationStartColumnFingerprint='5'),
            lambda r:r['codeFlows'][0]['threadFlows'][0]['locations'][0]['location']['message'].update(text='different flow'),
            lambda r:r.update(level='warning'),
            lambda r:r.update(suppressions=[{'kind':'inSource','status':'accepted'}]),
            lambda r:r.pop('message'),lambda r:r.pop('locations'),lambda r:r.pop('partialFingerprints'),
        ]
        for index,mutate in enumerate(mutations):
            with self.subTest(mutation=index),self.assertRaises(ValueError):
                self.outcome(self.reviewed_observation(mutate_result=mutate),'candidate',self.disposition)
        for mutate in [lambda r:r['defaultConfiguration'].update(level='warning'),
                       lambda r:r['properties'].update({'security-severity':'9.0'}),
                       lambda r:r.pop('defaultConfiguration')]:
            with self.subTest(rule=mutate),self.assertRaises(ValueError):
                self.outcome(self.reviewed_observation(mutate_rule=mutate),'candidate',self.disposition)

    def test_only_nonsemantic_sarif_array_indexes_may_change(self):
        def change_indexes(value):
            if isinstance(value,list):
                for item in value:change_indexes(item)
            elif isinstance(value,dict):
                if isinstance(value.get('artifactLocation'),dict):value['artifactLocation']['index']=987
                for item in value.values():change_indexes(item)
        def mutate(result):
            change_indexes(result);result['ruleIndex']=321;result['rule']['index']=321
        observation=self.reviewed_observation(mutate_result=mutate)
        self.outcome(observation,'candidate',self.disposition)
        self.assertEqual(observation['reviewedFalsePositiveCount'],1)

    def test_actual_controls_cannot_use_the_reviewed_disposition(self):
        with self.assertRaises(ValueError):self.outcome(self.reviewed_observation(),'negative',self.disposition)
        with self.assertRaises(ValueError):self.outcome(self.reviewed_observation(),'positive',self.disposition)
        with self.assertRaises(ValueError):self.outcome(self.reviewed_observation(),'candidate')

    def test_missing_reviewed_query_metadata_cannot_pass_as_zero_findings(self):
        observation=self.inspect(self.document,'2.27.6',SHA,'b'*40,'candidate')
        self.assertEqual(observation['findings'],0)
        with self.assertRaises(ValueError):self.outcome(observation,'candidate',self.disposition)
        document=copy.deepcopy(self.document)
        document['runs'][0]['tool']['driver']['rules'].append(self.record['originalObservation']['ruleMetadata'])
        observation=self.inspect(document,'2.27.6',SHA,'b'*40,'candidate')
        self.outcome(observation,'candidate',self.disposition)
        self.assertEqual(observation['reviewedFalsePositiveCount'],0)
        self.assertEqual(observation['unresolvedFindings'],0)

    def test_every_authorization_dependency_and_regression_byte_is_bound(self):
        for name in self.record['sourceBindings']:
            with self.subTest(path=name),self.assertRaises(ValueError):
                self.disposition_fixture(mutate_files=lambda root:(root/name).write_bytes((root/name).read_bytes()+b'\nchanged'))

    def test_missing_authorization_or_test_binding_is_rejected_even_if_record_is_repinned(self):
        for name in self.record['sourceBindings']:
            with self.subTest(path=name),self.assertRaises(ValueError):
                self.disposition_fixture(mutate_record=lambda record:record['sourceBindings'].pop(name))

    def test_record_changes_require_its_literal_digest_and_specific_disposition(self):
        with self.assertRaises(ValueError):
            self.disposition_fixture(mutate_record=lambda r:r.update(rationale=r['rationale']+' Changed.'),repin=False)
        for field,value in [('disposition','ACCEPTED_RISK'),('releaseApproval',True),('id','generic-waiver'),('builder','someone-else'),('rationale','')]:
            with self.subTest(field=field),self.assertRaises(ValueError):
                self.disposition_fixture(mutate_record=lambda r:r.update({field:value}))

    def test_missing_self_duplicate_or_unproven_reviewers_are_rejected(self):
        mutations=[lambda r:r.update(reviewers=[]),
                   lambda r:r['reviewers'][0].update(id='/root'),
                   lambda r:r['reviewers'][0].update(id='/root/inference_audit'),
                   lambda r:r['reviewers'][0].update(kind='HUMAN_APPROVAL'),
                   lambda r:r['reviewers'][0].update(rationale=''),
                   lambda r:r['reviewers'][0].pop('artifact'),
                   lambda r:r['reviewers'][0]['artifact'].update(sha256='0'*64),
                   lambda r:r['reviewers'][0].update(addenda=[]),
                   lambda r:r['reviewers'][0]['addenda'][0].update(content='Missing independent route review')]
        for index,mutate in enumerate(mutations):
            with self.subTest(mutation=index),self.assertRaises(ValueError):self.disposition_fixture(mutate_record=mutate)

    def test_missing_failed_changed_or_unbound_registered_route_proof_holds(self):
        mutations=[lambda r:r.pop('regressionEvidence'),
                   lambda r:r['regressionEvidence'].update(exitCode=1),
                   lambda r:r['regressionEvidence'].update(exitCode=False),
                   lambda r:r['regressionEvidence'].update(sourceUnchanged=False),
                   lambda r:r['regressionEvidence'].update(testPath='unrelated.test.ts'),
                   lambda r:r['regressionEvidence'].update(testName='another test'),
                   lambda r:r['regressionEvidence'].update(command=['echo','passed']),
                   lambda r:r['regressionEvidence'].update(sourceBindingsSha256='0'*64),
                   lambda r:r['regressionEvidence'].pop('artifact'),
                   lambda r:r['regressionEvidence']['artifact'].update(sha256='0'*64)]
        for index,mutate in enumerate(mutations):
            with self.subTest(mutation=index),self.assertRaises(ValueError):self.disposition_fixture(mutate_record=mutate)

    def test_tap_failure_skip_missing_test_or_counterfeited_totals_hold(self):
        for old,new in [('# fail 0','# fail 1'),('# skipped 0','# skipped 1'),
                        ('# pass 1','# pass 0'),('ok 1 -','not ok 1 -'),
                        ('# tests 1','# tests 0'),('# todo 0','# todo 1'),
                        (self.namespace['ROUTE_TEST_NAME'],'Unrelated passing assertion')]:
            def mutate(record):
                artifact=record['regressionEvidence']['artifact'];artifact['content']=artifact['content'].replace(old,new)
                artifact['sha256']=hashlib.sha256(artifact['content'].encode()).hexdigest()
            with self.subTest(old=old),self.assertRaises(ValueError):self.disposition_fixture(mutate_record=mutate)

    def test_missing_linked_or_traversing_proof_source_cannot_pass(self):
        name=self.namespace['ROUTE_TEST_PATH']
        with self.assertRaises(ValueError):self.disposition_fixture(mutate_files=lambda root:(root/name).unlink())
        def linked(root):
            path=root/name;other=root/'copied-test.ts';path.rename(other);path.symlink_to(other)
        with self.assertRaises(ValueError):self.disposition_fixture(mutate_files=linked)
        def traversal(record):record['sourceBindings']['../outside.ts']={'sha256':'0'*64,'gitBlob':'0'*40}
        with self.assertRaises(ValueError):self.disposition_fixture(mutate_record=traversal)

    def test_original_query_result_and_metadata_must_remain_retained(self):
        for mutate in [lambda r:r['originalObservation']['result']['message'].update(text='different result'),
                       lambda r:r['originalObservation']['ruleMetadata']['properties'].update({'security-severity':'0.0'}),
                       lambda r:r['finding'].update(resultSha256='0'*64)]:
            with self.subTest(mutation=mutate),self.assertRaises(ValueError):self.disposition_fixture(mutate_record=mutate)

if __name__=='__main__':unittest.main()
