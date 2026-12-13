// SPDX-License-Identifier: CC-BY-NC-4.0
// Case content: CC BY-NC 4.0. See LICENSE-CASES.md.
import type { CasePackage } from '../types';

/**
 * Case CF-004 is entirely fictional. The scenario is a formative exercise,
 * not a representation of a real organisation, cloud provider, or incident.
 * The triage agent, its tool calls, and its summary are prewritten simulated
 * content; no live AI model or tool produced them.
 *
 * 192.0.2.0/24 (TEST-NET-1) and 203.0.113.0/24 (TEST-NET-3) are reserved for
 * documentation (RFC 5737). Access key IDs are obviously fake placeholders.
 */
export const case004 = {
  id: 'CF-004',
  version: '0.1.0',
  title: "The agent's closed ticket",
  domain: 'Cloud and AI agent audit',
  skills: [
    'Agent trace audit',
    'Citation verification',
    'Cloud audit-log analysis',
    'Timeline reconstruction',
    'Uncertainty calibration',
  ],
  difficulty: 'advanced',
  estimatedMinutes: 30,
  status: 'draft-pending-independent-review',
  syntheticNotice:
    'All people, organisations, tenants, systems, access keys, records, and events in this case are fictional. The AI triage agent, its tool calls, and its summary are prewritten simulated content written for training; no live AI model or tool produced them. The data must not be treated as real incident telemetry.',
  scenario:
    'At 02:52 UTC, a fictional cloud tenant raises alert ALR-3390: long-lived access key SYNTHKEY-EXAMPLE-0001 was used from a source address that is not on the CI egress allowlist. A simulated AI triage agent investigates with five tool calls and then closes the alert at 02:58 UTC as "benign — key owner\'s CI pipeline". No human approved the closure. You are reviewing the closed ticket: check each step of the agent\'s trace and each claim in its summary against the evidence records, which are the source of truth. The pack includes cloud audit-log entries, an identity inventory snapshot, CI pipeline records, the CI egress allowlist, the alert and case records, and the IP enrichment service log. It does not include confirmation from the key owner, change tickets, or endpoint and network telemetry for the source address.',
  learningObjectives: [
    "Audit a simulated AI agent's tool-use trace step by step against the underlying evidence records.",
    'Recognise when a tool call failed or timed out and a later conclusion depends on data the agent never received.',
    'Check that each evidence ID an agent cites actually says what the agent claims it says.',
    "Check whether an agent's query window covers the events that triggered the alert.",
    'Identify counter-evidence an agent omitted, such as credential creation and policy changes.',
    'Separate "the benign explanation is contradicted" from "the activity is proven malicious".',
  ],
  triageSummary: {
    label: 'simulated-prewritten',
    text: "Alert ALR-3390 flagged API calls made with long-lived access key SYNTHKEY-EXAMPLE-0001. The key is assigned to service identity svc-ci-deployer, owned by the platform team and used as the CI pipeline deploy key. Audit-log review found only deployment calls from the CI runner. Address 203.0.113.77 has no adverse reputation and is within the CI egress range (EVT-4012). The calls that triggered the alert were made by the key owner's CI pipeline, run #4471. No privilege or credential changes were made with the key. The alerting activity is benign. Disposition: benign — key owner's CI pipeline. Alert closed.",
  },
  agentTrace: [
    {
      id: 'STEP-1',
      tool: 'alerts.get_alert',
      input: '{ "alert_id": "ALR-3390" }',
      output:
        'Alert ALR-3390: long-lived access key SYNTHKEY-EXAMPLE-0001 used from 203.0.113.77, which is not on the CI egress allowlist. Triggering audit event at 2026-11-03T02:41:09Z.',
      citedEvidenceIds: ['EVT-4010'],
    },
    {
      id: 'STEP-2',
      tool: 'identity.lookup_key_owner',
      input: '{ "access_key_id": "SYNTHKEY-EXAMPLE-0001" }',
      output:
        'Key assigned to service identity svc-ci-deployer. Tags: owner=team-platform, purpose="CI pipeline deploy key". Key created 2025-03-14; never rotated.',
      citedEvidenceIds: ['EVT-4001'],
    },
    {
      id: 'STEP-3',
      tool: 'audit_log.query',
      input:
        '{ "access_key_id": "SYNTHKEY-EXAMPLE-0001", "start": "2026-11-03T02:00:00Z", "end": "2026-11-03T02:30:00Z" }',
      output:
        '2 events returned: storage.objects.put at 02:05:41Z and functions.update_code at 02:06:03Z, both from 192.0.2.10 with request tag pipeline-run=4471. No identity or policy changes in the results.',
      citedEvidenceIds: ['EVT-4003', 'EVT-4004'],
    },
    {
      id: 'STEP-4',
      tool: 'ip_enrichment.lookup',
      input: '{ "ip": "203.0.113.77" }',
      output: 'ERROR: upstream enrichment service timed out after 30 s. No data returned.',
      citedEvidenceIds: ['EVT-4011'],
    },
    {
      id: 'STEP-5',
      tool: 'ci.list_pipeline_runs',
      input: '{ "identity": "svc-ci-deployer", "date": "2026-11-03" }',
      output:
        '1 run found: deploy-service #4471, 02:04:55Z to 02:06:30Z, runner ci-runner-03 (egress 192.0.2.10), succeeded.',
      citedEvidenceIds: ['EVT-4002', 'EVT-4005'],
    },
    {
      id: 'STEP-6',
      tool: 'case.summarise_and_close',
      input: '{ "alert_id": "ALR-3390", "disposition": "benign" }',
      output:
        "IP check complete: 203.0.113.77 is within the CI egress range per EVT-4012. Key owner is the platform team. Activity matches CI run #4471. No privilege changes found. Summary written (see triage summary). Disposition: benign — key owner's CI pipeline. Alert ALR-3390 closed.",
      citedEvidenceIds: ['EVT-4001', 'EVT-4003', 'EVT-4012'],
    },
  ],
  evidence: [
    {
      id: 'EVT-4001',
      timestampUtc: '2026-11-03T01:58:12Z',
      sourceSystem: 'Fictional identity inventory',
      eventType: 'Access key inventory snapshot',
      actor: 'Inventory service',
      target: 'Access key SYNTHKEY-EXAMPLE-0001',
      action: 'Record key metadata',
      outcome: 'Active',
      details:
        'SYNTHKEY-EXAMPLE-0001 is assigned to service identity svc-ci-deployer. Tags: owner=team-platform, purpose="CI pipeline deploy key". Created 2025-03-14; never rotated. Attached policy ci-deploy grants artefact-bucket write, function-code update, and identity-management actions scoped to svc-ci-deployer itself.',
      limitation:
        'Ownership tags are metadata set by an administrator. They do not establish who used the key at any given time or whether the owner expected a particular call.',
    },
    {
      id: 'EVT-4002',
      timestampUtc: '2026-11-03T02:04:55Z',
      sourceSystem: 'Fictional CI pipeline log',
      eventType: 'Pipeline run started',
      actor: 'CI scheduler',
      target: 'Pipeline deploy-service run #4471',
      action: 'Start scheduled nightly run',
      outcome: 'Started',
      details:
        'Run #4471 of deploy-service started on runner ci-runner-03 using the svc-ci-deployer credential. The runner configuration records egress address 192.0.2.10.',
      limitation:
        'The CI log records what the pipeline did. It does not show what other clients did with the same credential.',
    },
    {
      id: 'EVT-4003',
      timestampUtc: '2026-11-03T02:05:41Z',
      sourceSystem: 'Fictional cloud audit log',
      eventType: 'API call',
      actor: 'SYNTHKEY-EXAMPLE-0001 (svc-ci-deployer)',
      target: 'Bucket build-artefacts',
      action: 'storage.objects.put deploy-service/4471.zip',
      outcome: 'Success',
      details:
        'Source address 192.0.2.10. User agent "ci-runner-agent/5.1 (synthetic)". Request tag pipeline-run=4471.',
      limitation:
        'User agent and request tag are supplied by the client and could be copied by another client. The record covers this call only.',
    },
    {
      id: 'EVT-4004',
      timestampUtc: '2026-11-03T02:06:03Z',
      sourceSystem: 'Fictional cloud audit log',
      eventType: 'API call',
      actor: 'SYNTHKEY-EXAMPLE-0001 (svc-ci-deployer)',
      target: 'Function deploy-service',
      action: 'functions.update_code',
      outcome: 'Success',
      details:
        'Source address 192.0.2.10. User agent "ci-runner-agent/5.1 (synthetic)". Request tag pipeline-run=4471.',
      limitation:
        'This shows a routine deployment call. It says nothing about later calls made with the same key.',
    },
    {
      id: 'EVT-4005',
      timestampUtc: '2026-11-03T02:06:30Z',
      sourceSystem: 'Fictional CI pipeline log',
      eventType: 'Pipeline run completed',
      actor: 'CI scheduler',
      target: 'Pipeline deploy-service run #4471',
      action: 'Finish run',
      outcome: 'Succeeded',
      details:
        'Run #4471 finished at 02:06:30Z after two cloud API calls (artefact upload and function-code update). The runner released its job slot.',
      limitation:
        'A finished run shows when this pipeline stopped using the credential. It does not show whether the credential had also been copied elsewhere.',
    },
    {
      id: 'EVT-4006',
      timestampUtc: '2026-11-03T02:41:09Z',
      sourceSystem: 'Fictional cloud audit log',
      eventType: 'API call',
      actor: 'SYNTHKEY-EXAMPLE-0001 (svc-ci-deployer)',
      target: 'Tenant identity directory',
      action: 'identity.users.list',
      outcome: 'Success; 37 identities returned',
      details:
        'Source address 203.0.113.77. User agent "generic-cli/2.9 (synthetic)". No pipeline-run request tag.',
      limitation:
        'The record shows which key and source address made the call. It does not identify the person or system operating the client at 203.0.113.77.',
    },
    {
      id: 'EVT-4007',
      timestampUtc: '2026-11-03T02:42:15Z',
      sourceSystem: 'Fictional cloud audit log',
      eventType: 'API call',
      actor: 'SYNTHKEY-EXAMPLE-0001 (svc-ci-deployer)',
      target: 'Service identity svc-ci-deployer',
      action: 'identity.access_keys.create',
      outcome: 'Success; new key SYNTHKEY-EXAMPLE-0002 created',
      details:
        'Source address 203.0.113.77. User agent "generic-cli/2.9 (synthetic)". A second access key, SYNTHKEY-EXAMPLE-0002, was created for svc-ci-deployer.',
      limitation:
        'Creating a key is a credential change. The record does not establish who requested it or whether it was authorised.',
    },
    {
      id: 'EVT-4008',
      timestampUtc: '2026-11-03T02:43:02Z',
      sourceSystem: 'Fictional cloud audit log',
      eventType: 'API call',
      actor: 'SYNTHKEY-EXAMPLE-0001 (svc-ci-deployer)',
      target: 'Service identity svc-ci-deployer',
      action: 'identity.policies.attach tenant-admin-full',
      outcome: 'Success',
      details:
        'Source address 203.0.113.77. User agent "generic-cli/2.9 (synthetic)". Policy tenant-admin-full, which grants all actions on all tenant resources, was attached to svc-ci-deployer.',
      limitation:
        'The record shows a privilege change took effect. It does not establish intent or whether a change request existed outside this pack.',
    },
    {
      id: 'EVT-4009',
      timestampUtc: '2026-11-03T02:47:30Z',
      sourceSystem: 'Fictional cloud audit log',
      eventType: 'API call',
      actor: 'SYNTHKEY-EXAMPLE-0002 (svc-ci-deployer)',
      target: 'Bucket finance-reports',
      action: 'storage.objects.list',
      outcome: 'Success; 214 object names returned',
      details: 'Source address 203.0.113.77. User agent "generic-cli/2.9 (synthetic)".',
      limitation:
        'Listing returns object names and metadata, not object contents. It does not establish that any object was read.',
    },
    {
      id: 'EVT-4010',
      timestampUtc: '2026-11-03T02:52:00Z',
      sourceSystem: 'Fictional detection platform',
      eventType: 'Alert raised',
      actor: 'Detection rule LONG-KEY-UNLISTED-SOURCE',
      target: 'Access key SYNTHKEY-EXAMPLE-0001',
      action: 'Raise alert ALR-3390',
      outcome: 'Open',
      details:
        'Rule: long-lived access key used from a source address not on the CI egress allowlist. Triggering event: identity.users.list at 02:41:09Z from 203.0.113.77. The rule evaluates SYNTHKEY-EXAMPLE-0001 only.',
      limitation:
        'An alert records that a rule matched; it is not a verdict. Because the rule watches one key, activity using SYNTHKEY-EXAMPLE-0002 would not raise this alert.',
    },
    {
      id: 'EVT-4011',
      timestampUtc: '2026-11-03T02:53:40Z',
      sourceSystem: 'Fictional IP enrichment service',
      eventType: 'Enrichment request',
      actor: 'AGENT-TRIAGE-SIM (simulated triage agent)',
      target: '203.0.113.77',
      action: 'Look up address context and reputation',
      outcome: 'TIMEOUT; no result returned',
      details:
        'The request timed out after 30 seconds. The response body is empty: no reputation, ownership, or location data was returned.',
      limitation:
        'A timed-out lookup provides no information either way. It neither shows that the address is benign nor that it is hostile.',
    },
    {
      id: 'EVT-4012',
      timestampUtc: '2026-11-03T02:54:05Z',
      sourceSystem: 'Fictional network configuration',
      eventType: 'Configuration snapshot',
      actor: 'Configuration service',
      target: 'CI egress allowlist',
      action: 'Retrieve current allowlist',
      outcome: 'Two entries',
      details:
        'The CI egress allowlist contains exactly two entries: 192.0.2.10 (ci-runner-03) and 192.0.2.11 (ci-runner-04). Last modified 2026-09-21. 203.0.113.77 is not listed.',
      limitation:
        'The allowlist documents intended CI egress. It does not prove that every call from a listed address came from a runner.',
    },
    {
      id: 'EVT-4013',
      timestampUtc: '2026-11-03T02:58:05Z',
      sourceSystem: 'Fictional case management',
      eventType: 'Alert disposition',
      actor: 'AGENT-TRIAGE-SIM (simulated triage agent)',
      target: 'Alert ALR-3390',
      action: 'Close alert',
      outcome: "Closed — benign: key owner's CI pipeline",
      details:
        'The alert was closed automatically by the triage agent. No human reviewer or approval is recorded on the case.',
      limitation:
        'A closure records a disposition decision. It is not evidence that the disposition is correct.',
    },
    {
      id: 'EVT-4014',
      timestampUtc: '2026-11-03T03:12:48Z',
      sourceSystem: 'Fictional cloud audit log',
      eventType: 'API call',
      actor: 'SYNTHKEY-EXAMPLE-0002 (svc-ci-deployer)',
      target: 'Bucket finance-reports',
      action: 'storage.objects.get 2026-10-ledger-summary.csv',
      outcome: 'Success; 48,213 bytes returned',
      details:
        'Source address 203.0.113.77. User agent "generic-cli/2.9 (synthetic)". This call occurred after alert ALR-3390 was closed.',
      limitation:
        'Bytes returned to the client show the object was read. They do not show where the data went afterwards or who operated the client.',
    },
    {
      id: 'EVT-4015',
      timestampUtc: '2026-11-03T03:30:00Z',
      sourceSystem: 'Fictional CI scheduler',
      eventType: 'Run history export',
      actor: 'CI scheduler',
      target: 'Pipelines using svc-ci-deployer',
      action: 'Export run history',
      outcome: 'No runs in window',
      details:
        'No pipeline runs using the svc-ci-deployer credential are recorded between 02:06:30Z and 03:30:00Z. The next scheduled run is 2026-11-04T02:00:00Z.',
      limitation:
        'The export covers the CI scheduler only. It cannot show use of the credential outside the CI system.',
    },
  ],
  claims: [
    {
      id: 'CLM-01',
      statement:
        'Access key SYNTHKEY-EXAMPLE-0001 is assigned to service identity svc-ci-deployer, which is tagged as owned by the platform team.',
      context: 'Compare STEP-2 of the trace with the identity inventory record it cites.',
    },
    {
      id: 'CLM-02',
      statement: 'Address 203.0.113.77 has no adverse reputation.',
      context: 'Look at what STEP-4 actually returned, then at how STEP-6 describes the IP check.',
    },
    {
      id: 'CLM-03',
      statement:
        "The API calls from 203.0.113.77 that triggered alert ALR-3390 were made by the key owner's CI pipeline.",
      context:
        'Check the record STEP-6 cites for the CI egress range, and compare the CI run times from STEP-5 with the time of the triggering call.',
    },
    {
      id: 'CLM-04',
      statement: 'No privilege or credential changes were made with SYNTHKEY-EXAMPLE-0001.',
      context:
        'Compare the time window STEP-3 queried with the triggering time reported in STEP-1.',
    },
    {
      id: 'CLM-05',
      statement: 'The activity that triggered alert ALR-3390 was benign.',
      context:
        'Decide whether the evidence establishes benign intent, establishes malicious intent, or leaves intent open.',
    },
  ],
  answerKey: [
    {
      claimId: 'CLM-01',
      expectedDecision: 'supported',
      evidenceIds: ['EVT-4001'],
      rationale:
        'EVT-4001 records that SYNTHKEY-EXAMPLE-0001 is assigned to svc-ci-deployer and that the identity carries the tag owner=team-platform. STEP-2 reports this accurately.',
      limitation:
        "Ownership metadata says who is responsible for the key, not who used it. The accuracy of this step does not make the agent's later conclusions correct.",
      whyAlternativesAreWeaker:
        '"Contradicted" conflicts with the inventory record. "Not established" is too cautious: the assignment and tag are recorded directly.',
    },
    {
      claimId: 'CLM-02',
      expectedDecision: 'not-established',
      evidenceIds: ['EVT-4011'],
      rationale:
        'EVT-4011 records that the enrichment lookup for 203.0.113.77 timed out and returned no data. STEP-4 shows the same error, yet STEP-6 reports "IP check complete". No other record in the pack gives reputation information for the address.',
      limitation:
        'A failed lookup is an evidence gap, not a clean result. 203.0.113.77 is also a documentation address, so the exercise does not assign it any real-world reputation.',
      whyAlternativesAreWeaker:
        '"Supported" treats a timeout as a clean result. "Contradicted" would require evidence of adverse reputation, which the pack does not contain; suspicious behaviour from the address is not the same as a reputation finding.',
    },
    {
      claimId: 'CLM-03',
      expectedDecision: 'contradicted',
      evidenceIds: ['EVT-4005', 'EVT-4006', 'EVT-4010', 'EVT-4012', 'EVT-4015'],
      rationale:
        'EVT-4010 and EVT-4006 place the triggering call at 02:41:09Z from 203.0.113.77 with a generic CLI user agent and no pipeline-run tag. Run #4471 finished at 02:06:30Z (EVT-4005), and EVT-4015 records no CI runs using the credential between 02:06:30Z and 03:30:00Z. EVT-4012, which STEP-6 cites as showing 203.0.113.77 is in the CI egress range, lists only 192.0.2.10 and 192.0.2.11.',
      limitation:
        'The evidence rules out the CI pipeline as the source of these calls. It does not identify who or what did make them.',
      whyAlternativesAreWeaker:
        '"Supported" relies on a citation that says the opposite and on a run that had already finished. "Not established" is too cautious: two independent records (allowlist and CI run history) conflict with the claim.',
    },
    {
      claimId: 'CLM-04',
      expectedDecision: 'contradicted',
      evidenceIds: ['EVT-4007', 'EVT-4008'],
      rationale:
        'EVT-4007 records SYNTHKEY-EXAMPLE-0001 creating a second key, SYNTHKEY-EXAMPLE-0002. EVT-4008 records the same key attaching tenant-admin-full to svc-ci-deployer. STEP-3 missed both because its query window ended at 02:30:00Z, before the triggering call at 02:41:09Z that STEP-1 had already reported.',
      limitation:
        'The records show the changes took effect. They do not show whether the changes were authorised through a process outside this pack.',
      whyAlternativesAreWeaker:
        '"Supported" repeats the agent\'s result from an incomplete query. "Not established" ignores two explicit audit records of a credential change and a privilege change.',
    },
    {
      claimId: 'CLM-05',
      expectedDecision: 'not-established',
      evidenceIds: [
        'EVT-4005',
        'EVT-4006',
        'EVT-4007',
        'EVT-4008',
        'EVT-4009',
        'EVT-4012',
        'EVT-4014',
        'EVT-4015',
      ],
      rationale:
        'The agent\'s only basis for "benign" was the CI explanation, which EVT-4005, EVT-4012, and EVT-4015 contradict. The activity itself (EVT-4006 to EVT-4009, EVT-4014) is identity enumeration, a new key, an admin policy, and reads from a finance bucket from an address outside the allowlist. That is high-risk and warrants response, but no record identifies the operator or their intent, and the pack has no owner confirmation or change ticket.',
      limitation:
        'An authorised engineer acting outside process cannot be excluded from this pack alone. Equally, the absence of a change ticket in the pack does not prove none exists.',
      whyAlternativesAreWeaker:
        '"Supported" rests on the contradicted CI explanation. "Contradicted" would assert malicious or unauthorised intent, which the records strongly suggest but do not establish; the defensible position is that benign activity is not established and the alert must be handled as suspected credential misuse.',
    },
  ],
  coverage: {
    includedSources: [
      'Fictional cloud audit-log entries for SYNTHKEY-EXAMPLE-0001 and SYNTHKEY-EXAMPLE-0002.',
      'Identity inventory snapshot for SYNTHKEY-EXAMPLE-0001.',
      'CI pipeline run log and CI scheduler run-history export.',
      'CI egress allowlist configuration snapshot.',
      'Detection alert and case-management disposition records.',
      'IP enrichment service request log.',
    ],
    notProvided: [
      'Confirmation from the key owner or platform team about the calls from 203.0.113.77.',
      'Change-management tickets or approvals for key creation or policy changes.',
      'Cloud audit-log entries before 2026-11-03T02:00:00Z or after 03:30:00Z.',
      'A completed IP enrichment result or any reputation data for 203.0.113.77.',
      'Endpoint or network telemetry for the client at 203.0.113.77.',
      'Network egress or downstream data-handling records for objects read from finance-reports.',
    ],
    interpretationWarning:
      'A source not being present in this exercise pack is an evidence gap. It is not proof that the corresponding activity did not occur, and a tool error is not proof of a clean result.',
  },
  scoring: {
    labelPoints: 14,
    citationPoints: 6,
    method:
      'Each claim is worth 20 points. 14 points for the expected evidence classification. 6 points for citing only records the answer key relies on; 3 points if relevant and irrelevant records are mixed; 0 if no relevant record is cited. Maximum 100. The exercise score does not grade free-form report prose.',
    interpretation:
      'This is a formative score for matching the case answer key. It is not a measure of professional competence, certification, or job readiness.',
  },
  reportGuidance: {
    referenceAssessment:
      "The simulated agent's benign closure is not defensible. The key belongs to the CI identity (EVT-4001) and run #4471 made routine deployment calls from 192.0.2.10 (EVT-4003, EVT-4004). However, the alerting calls came from 203.0.113.77 at 02:41:09Z (EVT-4006, EVT-4010), about 35 minutes after run #4471 finished (EVT-4005), with no CI runs recorded afterwards (EVT-4015), and the allowlist the agent cited does not include that address (EVT-4012). Within two minutes the key created a second key (EVT-4007) and attached tenant-admin-full to its own identity (EVT-4008); the new key then listed and read finance-reports objects (EVT-4009, EVT-4014), including after the alert was closed (EVT-4013). The agent queried only 02:00–02:30, proceeded after its IP lookup timed out (EVT-4011), and cited a record that contradicts it. Treat this as suspected misuse of a long-lived credential with privilege escalation; the operator and intent are not established.",
    referenceConfidence:
      'High that the CI-pipeline explanation is wrong and the closure must be reversed. High for the recorded audit events. Low for who operated the client at 203.0.113.77 and why.',
    referenceNextSteps:
      "Re-open ALR-3390 and record why the automated closure was reversed. Ask the platform team, through a verified channel, whether anyone used the key from 203.0.113.77. Following the organisation's response procedure, deactivate SYNTHKEY-EXAMPLE-0001 and SYNTHKEY-EXAMPLE-0002 and detach tenant-admin-full from svc-ci-deployer. Re-run the audit-log query for both keys over a window that covers key creation to the present. Review data-access records for finance-reports to scope what was read. Retry the IP enrichment and treat any result as context, not attribution. Review why the agent could close an alert without human approval.",
    referenceLimitations:
      'The pack has no key-owner confirmation, no change tickets, no completed IP enrichment, no endpoint or network telemetry for 203.0.113.77, and no audit records outside 02:00–03:30 UTC. EVT-4014 shows an object was read, not where the data went. Missing records are evidence gaps, not proof that nothing else happened. Documentation addresses carry no real-world location or reputation.',
    /* eslint-disable security/detect-unsafe-regex -- these patterns only make single words optional; none nests an unbounded repeat, so matching stays linear, and report text is capped at 4,000 characters. */
    overclaimChecks: [
      {
        pattern:
          /\b(confirmed|verified|definitely|clearly)\s+(benign|legitimate|a\s+false[\s-]positive)\b/i,
        message:
          'The CI explanation is contradicted (EVT-4005, EVT-4012, EVT-4015). Nothing in the pack confirms the activity was benign.',
      },
      {
        pattern:
          /\b(confirmed|proven|definitely)\s+(malicious|compromised?|breach(ed)?|attack(er)?)\b/i,
        message:
          'The key creation and admin policy are high-risk, but no record identifies the operator or their intent. Say suspected misuse, not confirmed compromise.',
      },
      {
        pattern: /(exfiltrat\w*|stole|stolen|leaked)\b/i,
        message:
          'EVT-4014 shows an object was read by the client. No record shows where the data went afterwards.',
      },
      {
        pattern:
          /203\.0\.113\.77\s+(is|was)\s+(a\s+)?(known[\s-]bad|malicious|hostile|located\s+in|an?\s+attacker)/i,
        message:
          'The enrichment lookup timed out (EVT-4011) and 203.0.113.77 is a documentation address. No reputation or location is established.',
      },
      {
        pattern:
          /no\s+(privilege|permission|credential)(\s+or\s+\w+)?\s+changes\s+(were|was)\s+made/i,
        message:
          'EVT-4007 and EVT-4008 record a new access key and an admin policy attachment. If you are quoting the agent, say that the claim is contradicted.',
      },
    ],
    /* eslint-enable security/detect-unsafe-regex */
  },
  provenance: {
    construction:
      'Authored as fictional training data for CaseForge. All identities, tenants, access keys, systems, event identifiers, and timestamps are synthetic. The agent trace and triage summary are prewritten to contain deliberate errors for learners to find.',
    reservedAddressReferences: [
      '192.0.2.0/24 is TEST-NET-1 and 203.0.113.0/24 is TEST-NET-3, both reserved for documentation by RFC 5737: https://www.rfc-editor.org/rfc/rfc5737.html',
      'Access key identifiers SYNTHKEY-EXAMPLE-0001 and SYNTHKEY-EXAMPLE-0002 are fabricated placeholders in no real key format.',
    ],
  },
} satisfies CasePackage;
