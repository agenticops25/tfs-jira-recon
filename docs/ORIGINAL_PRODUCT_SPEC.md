Build a **local-first TFS/Azure DevOps → Jira reconciliation and cleanup application**.

This is **not just a JSON viewer** and it is **not simply a duplicate finder**.

The application must intelligently learn the structure and behavior of historical TFS exports and compare them against Jira to determine:

- Which Jira issues were migrated from TFS
- Which Jira issues are native/new Jira issues created after migration
- Which migrated Jira issues are missing their `TFS-*` identifier
- Which TFS records were imported multiple times
- Which Jira records are likely duplicates
- Which Jira issue should be kept
- Which records need manual review
- Which cleanup actions can safely be proposed
- Which JQL queries should be generated for investigation or cleanup

The source of truth is the **TFS exported JSON data**.

Jira is the **destination system** that may contain:

- Correctly migrated records
- Duplicate migrated records
- Migrated records without TFS labels
- Partially migrated records
- Incorrect mappings
- New/native Jira issues created after migration
- Legitimately related Jira issues that are not migration duplicates

The application must be conservative and explainable.

**Never automatically delete Jira data.**

---

# 1. Primary Dataset

We have approximately:

- 35,000+ TFS records initially
- Data from approximately 3 TFS repositories/projects
- Multiple folders containing JSON exports
- Different TFS Work Item Types
- Potentially different JSON structures between exports
- Jira issues already imported from TFS

Design the application to comfortably support at least:

**250,000 source records**

without becoming unusable.

---

# 2. Core Principle

The application needs to answer these questions separately:

### Question 1

**Was this Jira issue likely migrated from TFS?**

### Question 2

If yes:

**Which TFS work item does this Jira issue represent?**

### Question 3

If several Jira issues represent the same TFS item:

**Are they actual migration duplicates?**

### Question 4

If they are duplicates:

**Which Jira issue should survive and why?**

These must remain separate classifications.

Do NOT make simplistic assumptions such as:

- No `TFS-*` label = native Jira
- Same title = duplicate
- Created during migration window = definitely migrated
- Newest issue = duplicate
- Oldest issue = keeper
- Missing TFS label = delete
- Multiple Jira matches = all duplicates

Every decision must be explainable.

---

# 3. Recommended Technology

Use the existing repository architecture if appropriate.

If starting new, prefer:

- Next.js
- React
- TypeScript
- Tailwind CSS
- TanStack Table
- TanStack Virtual
- Node.js backend/API routes
- SQLite for local normalized/indexed data
- Zustand or lightweight state management
- Zod or equivalent for runtime validation

For large JSON files consider:

- Streaming JSON parsing
- Worker threads
- Background processing
- Incremental indexing

Do not load 35K–250K large JSON objects directly into React state.

---

# 4. Local-First Application

This should primarily operate locally.

Suggested workspace:

```text
workspace/
  config/
    app-config.json
    jira-config.json
    mappings.json
    migration-rules.json

  sources/
    repo-1/
    repo-2/
    repo-3/

  cache/
  database/
  quarantine/
  reports/
  logs/
```

Persist application state so a browser refresh does not reset everything.

The user should not have to reconnect Jira every time.

---

# 5. Security

Jira credentials must never be exposed unnecessarily.

Connection configuration may contain:

- Jira URL
- username/email
- Jira project scope
- other non-sensitive settings

API token/secrets:

- Never hardcode
- Never commit into Git
- Never send to client/browser unnecessarily
- Prefer server-side secure local storage or environment variable
- If local persistence is necessary, encrypt it or use OS credential storage if available

Create a `.gitignore` that excludes local secrets and workspace data.

---

# 6. First-Run Workflow

First launch should display:

```text
TFS → Jira Reconciliation

1. Add TFS Sources
2. Discover Data
3. Validate & Normalize
4. Connect Jira
5. Learn Migration
6. Reconcile
7. Review Duplicates
8. Prepare Cleanup
```

Once configured, reopen the last workspace rather than repeatedly showing onboarding.

---

# 7. Source Folder Management

Support adding multiple folders.

Example:

```text
TFS Export/
  Repo-A/
    Bugs/
    Stories/
    Tasks/

  Repo-B/
    Export-1/
    Export-2/

  Repo-C/
    Historical/
```

Features:

- Add source folder
- Add additional source folder
- Remove source
- Enable/disable source
- Recursive JSON discovery
- Rescan source
- Refresh all sources
- View source health
- View number of files
- View number of parsed records

Do not require manually copying all source files into one application folder.

---

# 8. Refresh Behavior

The user should be able to refresh source data repeatedly.

Implement incremental refresh.

Track for every source file:

- Path
- File name
- Size
- Modified timestamp
- Hash
- Record count
- Parsing status
- Schema fingerprint

Example:

```text
Refresh Complete

2 new files
1 modified file
18 unchanged files
1 invalid file
```

Only process changed/new files unless the user explicitly requests a full rebuild.

---

# 9. JSON Format Discovery

The real TFS JSON schema may not be known ahead of time.

The application must inspect/sample the JSON and learn its structure.

A JSON file may be:

```json
[
  {},
  {},
  {}
]
```

or:

```json
{
  "workItems": [
    {},
    {}
  ]
}
```

or:

```json
{
  "value": [
    {},
    {}
  ]
}
```

or have another nested structure.

Automatically discover:

- Record container
- Object schema
- Common fields
- Optional fields
- Rare fields
- Nested objects
- Arrays
- Candidate IDs
- Dates
- Person/user fields
- Relationship fields
- Custom fields

Do not assume all files share the same schema.

---

# 10. TFS Work Item Discovery

Learn TFS Work Item Types automatically.

Likely types include:

- Bug
- Task
- User Story
- Product Backlog Item
- Feature
- Epic
- Requirement
- Test Case
- Issue
- Custom work item types

For each type create a profile.

Example:

```json
{
  "workItemType": "Bug",
  "recordCount": 12782,
  "identifierField": "System.Id",
  "commonFields": [],
  "optionalFields": [],
  "uniqueFields": [],
  "dateFields": [],
  "relationshipFields": []
}
```

---

# 11. TFS Identifier Discovery

Identify the most likely TFS primary identifier.

Potential structures:

```text
System.Id
id
workItemId
WorkItem.Id
TFSId
fields.System.Id
```

Show:

```text
Detected TFS Identifier

Field:
fields.System.Id

Confidence:
99.2%

Unique values:
34,988

Duplicate values:
253

Missing values:
4
```

Allow manual override.

Persist the selection.

---

# 12. JSON Validation

Before normalization validate all input.

Detect:

- Malformed JSON
- Truncated files
- Invalid braces
- Invalid arrays
- Encoding issues
- Duplicate object keys where detectable
- Unexpected object structure
- Null identifiers
- Missing identifier
- Invalid dates
- Fields unexpectedly changing type
- Duplicate TFS IDs
- Empty records
- Unexpected arrays
- Very large fields

Example:

```text
Repo-B/history/bugs.json

Status:
Invalid JSON

Approximate location:
Line 14,502

Problem:
Unexpected closing brace

Suggested action:
Inspect surrounding JSON
```

Never silently discard bad records.

---

# 13. Corrupted JSON Repair Assistance

Provide:

- View raw file
- Jump to error
- Show surrounding lines
- Suggested correction
- Export corrected copy
- Skip invalid file
- Retry parsing

Do NOT overwrite original source data.

Any correction should create a separate copy.

---

# 14. Internal Normalized Model

Normalize source records while retaining the original JSON.

Example:

```typescript
interface NormalizedTfsWorkItem {
  internalId: string;

  sourceRepository: string;
  sourceFolder: string;
  sourceFile: string;
  sourceJsonPath?: string;

  tfsId?: string;
  workItemType?: string;

  title?: string;
  description?: string;
  state?: string;

  assignedTo?: string;
  createdBy?: string;

  createdDate?: string;
  changedDate?: string;

  tags?: string[];

  areaPath?: string;
  iterationPath?: string;

  parentId?: string;

  raw: unknown;
}
```

Never discard fields just because they are not mapped.

---

# 15. Source Provenance

Every normalized record must know exactly where it came from.

Example:

```text
Repository:
Repo-B

Folder:
Historical/Bugs

File:
bugs-2023.json

JSON Path:
records[382]

TFS ID:
109223
```

This is essential when investigating duplicates.

---

# 16. Field Discovery

Automatically profile fields across datasets.

Example:

```text
Field: System.Title
Present: 99.9%
Type: string

Field: Microsoft.VSTS.Common.Priority
Present: 67%
Type: number

Field: Custom.LegacySystem
Present: 12%
Type: string
```

Allow the user to inspect fields by:

- Source
- Work Item Type
- Repository

---

# 17. Field Mapping Discovery

Automatically suggest mappings between TFS and Jira.

Example:

```text
TFS System.Title
→ Jira summary

TFS System.Description
→ Jira description

TFS System.State
→ Jira status

TFS System.AssignedTo
→ Jira assignee

TFS System.Id
→ Jira label TFS-{id}
```

Mappings must be editable.

Persist them locally.

---

# 18. Excel-Like Data Explorer

The central experience should be an extremely good data table.

Think:

**Excel + Jira Issue Navigator**

The table must support:

- Virtual scrolling
- Large datasets
- Sorting
- Multi-column sorting
- Search
- Excel-like filters
- Advanced filters
- Column hide/show
- Column reorder
- Column resize
- Freeze/pin columns
- Saved views
- Row selection
- Bulk selection
- Copy cells
- Export selection
- Group rows
- Duplicate grouping
- Quick filters

---

# 19. Main Table Columns

Useful default columns:

```text
Status
TFS ID
Source Repo
Source File
Type
Title
State
Created
Modified
Jira Matches
Migration Probability
TFS Match Probability
Duplicate Probability
Keeper Recommendation
Confidence
Review Status
```

---

# 20. Excel-Style Filtering

Support filters such as:

```text
Repository = Repo-A
```

```text
Type IN (Bug, User Story)
```

```text
Created Date < 2025-01-01
```

```text
Jira Matches > 1
```

```text
Migration Probability >= 90%
```

```text
Duplicate Probability >= 95%
```

Allow AND/OR groups.

---

# 21. TFS Internal Duplicate Detection

First detect duplicate source records independently of Jira.

Primary match:

```text
Same TFS ID
```

Classifications:

- Exact source duplicate
- Same ID, different content
- Same item exported multiple times
- Potential duplicate
- Not duplicate

Compare:

- TFS ID
- Title
- Work Item Type
- Created Date
- Modified Date
- Description
- Parent
- Repository
- State

Example:

```text
TFS-98122

Found in:
Repo-A/export1.json
Repo-B/history.json

Same ID:
Yes

Same content:
97%

Classification:
Repeated export
```

Do not immediately treat repeated source exports as destination duplicates.

---

# 22. Jira Connection Page

Create:

```text
Settings
→ Jira Connection
```

Fields:

```text
Jira Base URL
Email / Username
API Token
Default Project
Optional Project Scope
Optional Base JQL
```

Actions:

```text
Test Connection
Save
Reconnect
Disconnect
```

Persist the connection settings securely.

Do not ask again after every refresh.

---

# 23. Jira Metadata Discovery

After connecting, discover:

- Projects
- Issue types
- Statuses
- Fields
- Custom fields
- Labels
- Components
- Users where permitted
- Resolutions
- Parent relationship types

Show discovered Jira information in a readable inspector.

---

# 24. Jira Data Collection

Allow the user to select Jira projects and optionally provide a base JQL.

Example:

```jql
project IN (ABC, CORE, PLATFORM)
```

Fetch relevant fields efficiently.

Do not retrieve unnecessary large fields unless required.

Support paging.

Respect API rate limits.

Cache Jira results locally.

---

# 25. Jira TFS Label Discovery

Existing migrated issues may contain labels such as:

```text
TFS-12345
```

Automatically detect label patterns.

For example, scan known labels and detect:

```text
TFS-1044
TFS-2199
TFS-82182
```

Infer:

```text
Prefix:
TFS-

Identifier:
Numeric

Likely source field:
System.Id
```

Allow manual override.

---

# 26. Important Migration Intelligence

Do NOT assume every migrated Jira record has a TFS label.

There are Jira records where:

- TFS labels are missing
- Jira ID exists but source identifier is missing
- Migration produced incomplete metadata
- Migration may have created multiple copies

There are also Jira records created normally after migration.

The system must learn the difference.

---

# 27. Known Migrated Population

Use Jira issues containing valid `TFS-*` labels as a **reference population**.

These records give the application examples of definitely migrated records.

Profile them.

Learn characteristics such as:

- Jira creator
- Jira reporter
- Creation date/time
- Jira key ranges
- Project
- Issue type
- Status
- Components
- Description patterns
- Labels
- Custom fields
- Attachments
- Comment structures
- Parent relationships
- Migration service account
- Original TFS date fields
- Other import metadata

Example:

```text
Known Migrated Population

17,842 Jira issues contain valid TFS labels.

Created by:
migration-service@company.com

Primary creation window:
Nov 10 2025 01:12 – 04:48

Common Jira projects:
ABC
CORE
PLATFORM

Common custom fields:
Original Created Date
Legacy State

Migration fingerprint confidence:
Very High
```

---

# 28. Migration Window Discovery

Automatically inspect Jira issue creation dates.

Look for unusually large creation spikes.

For example:

```text
Normal Jira creation:
50–100/day

Nov 10:
18,442 issues
```

If most known TFS-labelled issues were created during that period, identify it as a migration window.

Example:

```text
Detected Migration Batch

Start:
2025-11-10 01:12

End:
2025-11-10 04:48

Jira issues created:
18,442

Known TFS-labelled:
17,921

Confidence:
97%
```

Allow user confirmation and overrides.

Support multiple migration windows because migration may have happened in batches.

---

# 29. Creation Date Intelligence

Creation dates are crucial.

Compare:

```text
TFS Created
TFS Modified
Jira Created
Jira Updated
Original Created Date custom field
Detected migration date
```

Be aware of migration scenarios.

### Scenario A

TFS:

```text
Created:
2019-04-12
```

Jira:

```text
Created:
2025-11-10
```

This likely means Jira creation occurred during migration.

### Scenario B

Migration preserved source date:

```text
TFS Created:
2019-04-12

Jira Created:
2019-04-12
```

### Scenario C

Jira contains custom field:

```text
Original TFS Created Date:
2019-04-12

Jira Created:
2025-11-10
```

Learn whichever pattern exists in our data.

Do not assume one migration behavior.

---

# 30. Jira Key Sequence Intelligence

Issue key sequence may provide useful secondary information.

Example:

```text
ABC-11000 → ABC-29200
```

may have been created during migration.

Analyze:

- Key ranges
- Creation timestamps
- Migration accounts
- TFS-labelled population

But never use Jira ID range alone as proof.

---

# 31. Migration Fingerprint

Build an explainable migration fingerprint from known migrated records.

Example profile:

```json
{
  "projects": ["ABC", "CORE"],
  "creatorAccounts": ["migration-service"],
  "creationWindows": [],
  "keyRanges": [],
  "knownLabels": ["TFS-*"],
  "descriptionPatterns": [],
  "customFields": [],
  "issueTypes": [],
  "confidence": 0.97
}
```

Keep the underlying evidence visible.

---

# 32. Unlabelled Jira Issue Classification

For Jira issues without a `TFS-*` label, determine:

- Likely Migrated
- Native Jira
- Possibly Migrated
- Unknown

Example:

```text
ABC-18234

TFS Label:
Missing

Created:
2025-11-10 02:17

Migration Window:
Yes

Creator:
migration-service

Summary matches:
TFS-43882

Title Similarity:
98%

Description Similarity:
93%

Assignee Match:
Yes

Migration Probability:
97%

Likely TFS:
TFS-43882

TFS Match Probability:
96%

Classification:
Likely Migrated — Missing TFS ID
```

---

# 33. Native Jira Detection

New Jira issues created after migration should normally remain untouched.

Example:

```text
ABC-29112

Created:
2026-03-17

Migration completed:
2025-11-10

Migration creator:
No

TFS candidates:
None

Migration Probability:
3%

Classification:
Native Jira
```

Native Jira issues must be protected from migration cleanup.

---

# 34. Matching Without TFS Labels

When there is no TFS label, attempt matching against source records.

Signals may include:

- Exact title
- Normalized title
- Description similarity
- TFS creation date
- Jira original creation date
- Assignee
- Reporter
- Work Item Type / Issue Type
- Parent
- Child relationships
- Area path / component
- Repository/project mapping
- State/status
- Tags
- Comments
- Attachments
- Migration account
- Migration batch
- Jira key sequence

---

# 35. Matching Score

Start with an explainable weighted scoring system rather than black-box machine learning.

Example starting model:

```text
Exact/near exact title        25
Description similarity        20
Original creation date        20
Assignee match                10
Work item type                10
Parent relationship            5
Migration window               5
Migration account              5
```

Weights should be configurable and eventually learnable.

Do not permanently hardcode these values.

---

# 36. Candidate Matching

Show top candidate TFS records.

Example:

```text
ABC-18344

Candidate TFS Matches:

TFS-81222
96%

TFS-73481
61%

TFS-99120
34%
```

Show WHY the top candidate scored highly.

---

# 37. Explainability

Every prediction must have an explanation.

Example:

```text
Migration Probability:
94%

Reasons:

+ Created during confirmed migration window
+ Created by migration service account
+ Jira summary exactly matches TFS-18273
+ Assignee matches
+ Work item type maps correctly
+ Description similarity 91%
- TFS label missing
```

Never show only:

```text
AI says duplicate
```

without evidence.

---

# 38. Confidence Categories

Use:

```text
95–100%  Very High
85–94%   High
70–84%   Medium
50–69%   Low
<50%     Unknown
```

Thresholds should be configurable.

---

# 39. Three Separate Probabilities

Show three independent scores where relevant:

### Migration Probability

How likely this Jira issue originated from TFS.

### TFS Match Probability

How confident we are that a specific Jira issue corresponds to a particular TFS item.

### Duplicate Probability

How likely this Jira issue represents an unnecessary duplicate of another migrated Jira issue.

Example:

```text
ABC-18344

Migration Probability:
98%

TFS Match:
TFS-78222 — 96%

Duplicate Probability:
92%
```

Do not combine these into one opaque score.

---

# 40. Main Reconciliation Statuses

Support statuses such as:

```text
Valid Migration
Migrated — TFS Label Present
Likely Migrated — TFS Label Missing
Native Jira
TFS Only
Jira Only
Possible Migration
Exact TFS Match
Possible TFS Match
Jira Duplicate
Possible Jira Duplicate
TFS Source Duplicate
Field Mismatch
Missing TFS Identifier
Migration Date Anomaly
Ambiguous Match
Needs Review
Protected Native Jira
```

---

# 41. Primary Deterministic Matching

Strongest case:

```text
TFS ID: 12345
Jira label: TFS-12345
```

This should receive extremely high TFS match confidence unless conflicting evidence exists.

---

# 42. Jira Duplicate Scenario

Important case:

```text
Source TFS:

TFS-12345
1 source work item

Jira:

ABC-1022 → TFS-12345
ABC-1944 → TFS-12345
ABC-2390 → TFS-12345
```

This is a strong duplicate candidate group.

But still inspect the issues before suggesting cleanup.

---

# 43. Mixed Label Duplicate Scenario

Another important scenario:

```text
TFS-12345

ABC-1022
Label: TFS-12345
Migration Probability: 100%

ABC-1944
No TFS label
Migration Probability: 96%
TFS Match Probability to 12345: 95%

ABC-28990
Created six months later
Migration Probability: 5%
```

Expected reasoning:

```text
ABC-1022 + ABC-1944
Likely migration duplicate pair

ABC-28990
Likely native Jira / related issue
Do NOT classify as migration duplicate
```

---

# 44. Reconciliation Group

The core object should be a **Reconciliation Group**.

Example:

```text
TFS-12345

Source Records:
2

Canonical Source Record:
Repo-A/export.json

Jira Candidates:
ABC-1022
ABC-1944

Migration Classification:
Migrated

Recommended Keeper:
ABC-1022

Duplicate Candidate:
ABC-1944

Confidence:
96%

Review:
Required
```

Internally model something similar to:

```typescript
interface ReconciliationGroup {
  tfsId?: string;

  sourceRecords: NormalizedTfsWorkItem[];
  jiraCandidates: JiraIssue[];

  migrationConfidence?: number;
  matchConfidence?: number;
  duplicateConfidence?: number;

  recommendedKeeper?: string;

  duplicateCandidates?: string[];

  reasons: Evidence[];

  reviewStatus: string;
}
```

---

# 45. Duplicate Detail Screen

Clicking a reconciliation group should show:

```text
TFS
Jira Candidates
Comparison
Migration Evidence
Duplicate Analysis
History
Raw JSON
```

Comparison example:

| Field | TFS | ABC-1022 | ABC-1944 |
|---|---|---|---|
| TFS ID | 12345 | TFS-12345 | Missing |
| Title | Login Failure | Login Failure | Login Failure |
| Created | 2019-04-12 | 2025-11-10 | 2025-11-10 |
| Original Created | 2019-04-12 | 2019-04-12 | 2019-04-12 |
| Assignee | John | John | John |
| Comments | 6 | 6 | 1 |
| Attachments | 3 | 3 | 0 |

---

# 46. Keeper Recommendation

For confirmed duplicate groups, suggest which Jira issue should survive.

Signals:

- Correct TFS ID
- Exact title
- Description completeness
- Original dates
- Comments
- Attachments
- Relationships
- Parent/children
- Sprint history
- Issue links
- Correct project
- Correct issue type
- Correct assignee
- Correct status
- Richer history
- Correct migration timestamp

Example:

```text
Recommended Keeper:

ABC-1022

Confidence:
96%

Why:

+ Correct TFS label
+ Exact source title
+ Contains all 6 imported comments
+ Contains 3 attachments
+ Correct parent link
+ Original creation date preserved
```

---

# 47. Never Automatically Pick Oldest/Newest

Do not hardcode:

```text
keep oldest
```

or:

```text
keep newest
```

Use actual data completeness and migration evidence.

---

# 48. Manual Learning

Allow the user to explicitly classify records.

Actions:

```text
Confirm Migrated
Confirm Native Jira
Confirm TFS Match
Reject Match
Confirm Duplicate
Not Duplicate
Set Keeper
Needs Review
```

Persist these decisions.

---

# 49. Learn From User Confirmations

Store learned decisions in local configuration/database.

Example:

```json
{
  "confirmedMigrationCreators": [],
  "confirmedMigrationWindows": [],
  "confirmedNativePatterns": [],
  "confirmedMappings": [],
  "rejectedMappings": [],
  "confirmedDuplicateGroups": []
}
```

Future classification should use these decisions as additional evidence.

Never hide these rules.

Allow viewing/removing learned rules.

---

# 50. Do Not Start With Heavy ML

Do not introduce a machine-learning service during the initial implementation.

Start with:

- Data profiling
- Statistical analysis
- Deterministic rules
- Similarity metrics
- Explainable weighted scoring
- User-confirmed learning
- Migration clustering

Architect the scoring engine so a better ML model could be plugged in later.

---

# 51. JQL Builder

Create a user-friendly JQL builder.

Examples:

```jql
labels = "TFS-12345"
```

```jql
labels IN (
  "TFS-12345",
  "TFS-12346",
  "TFS-12347"
)
```

```jql
project = ABC
AND labels IN (
  "TFS-12345",
  "TFS-12346"
)
```

Allow:

- Generate JQL
- Edit JQL
- Run query
- Save query
- Copy query
- Export query

---

# 52. JQL For Unlabelled Candidates

Generate useful investigative JQL.

Example:

```jql
project = ABC
AND created >= "2025-11-10"
AND created < "2025-11-11"
AND labels NOT IN ("TFS-*")
```

Respect Jira JQL capabilities and generate valid syntax.

If wildcard label syntax is not supported, generate an alternative query strategy.

---

# 53. Efficient Jira Queries

Do NOT make one request per TFS record.

35K individual calls would be unacceptable.

Use batched queries.

Example:

```jql
labels IN (
  "TFS-1001",
  "TFS-1002",
  "TFS-1003"
)
```

Chunk requests safely.

Implement:

- Pagination
- Request queue
- Retry handling
- Exponential backoff
- Rate-limit handling
- Progress
- Cancellation
- Resume

---

# 54. Jira Sync State

Show:

```text
Jira Sync

Fetched:
31,221 / 35,000

Current batch:
128 / 140

API errors:
2 retried

Status:
Running
```

Allow resume after interruption.

---

# 55. Cache Jira Data

Store Jira data locally after retrieval.

Do not refetch everything after every application refresh.

Provide:

```text
Refresh Jira
Refresh Changed
Full Resync
```

Track last sync time.

---

# 56. Migration Explorer

Create a dedicated page:

```text
Migration Intelligence
```

Display:

- Known migrated Jira issues
- Likely migrated unlabeled issues
- Native Jira issues
- Detected migration windows
- Migration creators
- Jira issue creation timeline
- Key ranges
- Projects involved
- Confidence distribution

---

# 57. Migration Timeline

Provide visualization of Jira creation activity.

Example:

```text
Nov 8      ██ 142
Nov 9      █ 73
Nov 10     ███████████████████████ 18,442
Nov 11     ██ 324
Nov 12     █ 118
```

Allow clicking the spike and opening matching Jira issues.

---

# 58. Migration Batch Inspector

Example:

```text
Migration Batch #1

Start:
2025-11-10 01:12

End:
2025-11-10 04:48

Issues:
18,442

TFS-labelled:
17,921

Missing TFS label:
421

Potential native issues:
100

Migration Confidence:
97%
```

---

# 59. Data Quality Dashboard

Dashboard cards:

```text
TFS Records
Unique TFS IDs
Source Duplicates
Invalid JSON
Jira Issues
Known Migrated
Likely Migrated
Native Jira
Missing TFS Labels
Exact Matches
Potential Duplicates
Confirmed Duplicates
Needs Review
Cleanup Queue
```

Keep the table more important than charts.

---

# 60. Quarantine / Cleanup Queue

Never immediately delete anything.

Any proposed cleanup issue must first go to:

```text
Cleanup Queue
```

Example columns:

```text
Jira Key
TFS ID
Classification
Migration %
TFS Match %
Duplicate %
Recommended Keeper
Reason
Added Date
Status
```

Actions:

```text
Open Comparison
Remove From Queue
Restore
Generate JQL
Mark Reviewed
Approve for Cleanup
```

---

# 61. Dry Run

Default behavior must be:

```text
DRY RUN
```

Example:

```text
TFS Records:
35,241

Unique TFS:
34,987

Jira Issues:
36,410

Valid Migrations:
33,800

Likely Migrated Missing TFS ID:
521

Native Jira:
712

Likely Migration Duplicates:
1,204

Ambiguous:
83

Potential cleanup:
1,120

Jira changes:
0
```

---

# 62. Cleanup Plan

Before any destructive action generate a cleanup plan.

Example:

```text
KEEP

ABC-1022
Reason:
Canonical Jira migration for TFS-12345

REVIEW

ABC-1944
Reason:
Likely duplicate of ABC-1022

PROTECT

ABC-29112
Reason:
Native Jira created after migration
```

---

# 63. Initial Cleanup Output

Initially support **JQL generation only**, not deletion.

Example:

```jql
key IN (
  ABC-1944,
  ABC-2081,
  ABC-2192
)
```

Allow grouping cleanup queries by:

- Jira project
- Source repository
- TFS work item type
- Migration batch
- Duplicate confidence
- Review status

---

# 64. Future Jira Modification

Structure the application so Jira modification could later be implemented.

But do NOT implement destructive operations first.

When deletion/archive capability is eventually implemented, require:

1. Successful dry run
2. Deterministic or manually confirmed match
3. Keeper explicitly selected
4. Candidate added to cleanup queue
5. User reviewed comparison
6. User explicitly approves cleanup
7. Audit record created

---

# 65. Audit Trail

Record all meaningful decisions.

Example:

```json
{
  "timestamp": "2026-08-25T14:00:00Z",
  "tfsId": "12345",
  "jiraIssue": "ABC-1944",
  "classification": "migration-duplicate",
  "recommendedKeeper": "ABC-1022",
  "migrationConfidence": 0.99,
  "tfsMatchConfidence": 0.98,
  "duplicateConfidence": 0.96,
  "reasons": [
    "created during migration batch",
    "same source title",
    "same original creation date",
    "missing TFS label"
  ],
  "action": "added-to-cleanup-queue"
}
```

---

# 66. Reports

Allow exporting:

```text
source-records.csv
source-duplicates.csv
invalid-json.csv
jira-records.csv
known-migrated.csv
missing-tfs-label.csv
native-jira.csv
reconciliation.csv
duplicate-groups.csv
cleanup-queue.csv
cleanup.jql
migration-analysis.json
audit-log.json
```

---

# 67. Raw Record Inspector

Clicking a TFS record should show:

```text
Overview
Normalized Data
Raw JSON
Source
Jira Matches
Migration Analysis
History
```

Raw JSON viewer should include:

- Pretty printing
- Syntax highlighting
- Expand/collapse
- Search
- Copy
- JSON path display

---

# 68. Jira Record Inspector

For Jira issues show:

```text
Overview
Fields
Raw Jira Data
TFS Candidates
Migration Evidence
Duplicate Analysis
Relationships
History
```

---

# 69. Saved Views

Allow useful predefined views:

```text
All Source Records
Invalid Source Records
TFS Source Duplicates
Known Migrated
Missing TFS Label
Likely Migrated
Native Jira
Exact Matches
Potential Duplicates
High Confidence Duplicates
Ambiguous Matches
Needs Review
Cleanup Queue
```

Users should also be able to save custom filters.

---

# 70. Performance

Design for 250,000 records.

Use:

- SQLite indexes
- Virtualized rendering
- Server-side/local-database filtering
- Streaming ingestion
- Incremental source updates
- Batched Jira operations
- Efficient similarity search
- Cached derived values

Do not repeatedly recalculate expensive similarity scores during React renders.

Persist computed reconciliation results.

---

# 71. Similarity Engine

Create a dedicated matching/scoring module.

Possible functions:

```typescript
normalizeTitle()
normalizeDescription()
compareTitle()
compareDescription()
compareDates()
compareUsers()
compareIssueType()
compareRelationships()
calculateMigrationScore()
calculateTfsMatchScore()
calculateDuplicateScore()
```

Keep scoring logic outside UI components.

---

# 72. Date Normalization

Normalize timestamps carefully.

Handle:

- UTC
- Offset timestamps
- Date-only values
- Jira timezone
- TFS timezone
- Milliseconds
- ISO strings
- Legacy date formats

Do not compare raw date strings.

---

# 73. Text Normalization

Before comparing titles/descriptions normalize:

- Case
- Whitespace
- HTML
- Markdown
- TFS HTML formatting
- Jira formatting
- Migration boilerplate
- Line endings
- URLs where appropriate

Retain original text for display.

---

# 74. Migration Boilerplate Detection

Migration may have added predictable text such as:

```text
Imported from TFS
Original Work Item ID: ...
```

Learn these patterns from known migrated issues.

Do not let migration boilerplate artificially lower description similarity.

---

# 75. Repository / Project Mapping

Allow mapping:

```text
TFS Repo-A
→ Jira ABC

TFS Repo-B
→ Jira CORE

TFS Repo-C
→ Jira PLATFORM
```

But don't assume this is always one-to-one.

Support:

- One TFS project → multiple Jira projects
- Multiple TFS projects → one Jira project

---

# 76. Work Item Type Mapping

Discover and configure mappings such as:

```text
TFS Bug
→ Jira Bug

TFS User Story
→ Jira Story

TFS Task
→ Jira Task

TFS Feature
→ Jira Epic
```

Use these mappings as evidence, not absolute proof.

---

# 77. Parent/Child Relationship Intelligence

Relationships can be powerful for ambiguous matching.

Compare:

- Parent TFS ID
- Jira parent
- Epic
- Child issues
- Related items

Example:

If:

```text
TFS-1001 → parent TFS-900
```

and:

```text
ABC-100 → parent ABC-90
```

where:

```text
ABC-90 ↔ TFS-900
```

increase match confidence.

---

# 78. Duplicate Group Safeguards

If duplicate Jira issues contain different valuable data:

```text
ABC-100
3 comments
2 attachments

ABC-101
7 different comments
1 additional attachment
```

Do not simply propose deleting ABC-101.

Flag:

```text
Duplicate With Unique Data
```

This requires manual review or future merge logic.

---

# 79. Protected Records

Automatically protect:

- Strong Native Jira classification
- Jira records created after migration without TFS evidence
- Ambiguous matches
- Duplicate candidates with unique comments
- Duplicate candidates with unique attachments
- Records with unique links/relationships
- Manually protected issues

---

# 80. Learning Feedback

When the user confirms classifications, update recommendations.

Example:

User confirms:

```text
All issues created by jira-import@company.com
between 1 AM–5 AM on Nov 10 were migration generated
```

Persist that as a user-confirmed migration rule.

Show whether a rule is:

```text
Automatically inferred
User confirmed
User created
```

---

# 81. Rule Inspector

Create:

```text
Settings
→ Migration Rules
```

Display rules like:

```text
Migration creator:
jira-import@company.com
Confidence: User Confirmed

Migration window:
Nov 10 01:00–05:00
Confidence: User Confirmed

TFS label prefix:
TFS-
Confidence: Auto-detected
```

Allow editing/deleting rules.

---

# 82. Avoid Opaque AI

The word "intelligence" here means:

- Discover data structure
- Learn migration patterns
- Score evidence
- Find correlations
- Detect anomalies
- Improve with user confirmations

It does NOT mean sending sensitive Jira/TFS records to an external LLM.

Keep reconciliation local by default.

If an LLM is ever added later, make it optional.

---

# 83. Recommended Database Entities

Consider:

```text
Workspace
SourceRepository
SourceFolder
SourceFile
SchemaProfile
RawWorkItem
NormalizedWorkItem
TfsIdentifier
FieldProfile
FieldMapping

JiraConnection
JiraProject
JiraIssue
JiraField
JiraSync

MigrationBatch
MigrationFingerprint
MigrationRule

TfsMatchCandidate
ReconciliationGroup
ReconciliationEvidence
DuplicateGroup
DuplicateCandidate

ManualDecision
CleanupCandidate
AuditEvent
SavedView
```

---

# 84. Reprocessing

When mappings or migration rules change, do not necessarily re-import source files.

Separate:

```text
Raw Import
Normalization
Reconciliation
Scoring
```

Allow:

```text
Re-run Matching
```

without reparsing all JSON.

---

# 85. Processing Pipeline

Architect the pipeline approximately as:

```text
Source Folder
    ↓
JSON Discovery
    ↓
JSON Validation
    ↓
Schema Discovery
    ↓
Normalization
    ↓
TFS Deduplication
    ↓
Jira Sync
    ↓
Known Migration Discovery
    ↓
Migration Fingerprint
    ↓
Candidate Matching
    ↓
TFS Match Scoring
    ↓
Duplicate Scoring
    ↓
Reconciliation Groups
    ↓
Manual Review
    ↓
Cleanup Queue
    ↓
JQL Export
```

---

# 86. Development Phases

Do not build everything at once.

## Phase 1 — TFS Data Discovery

Implement completely:

- Project/workspace
- Multi-folder source loader
- Recursive JSON discovery
- Incremental refresh
- JSON validation
- Schema discovery
- TFS ID discovery
- Work Item Type discovery
- Normalization
- Provenance
- Large Excel-like grid
- Filters
- Raw JSON inspector
- TFS source duplicate detection
- Sample datasets

No Jira dependency required.

---

## Phase 2 — Jira Connection

Implement:

- Jira connection settings
- Secure token handling
- Persistent connection
- Test connection
- Project discovery
- Jira metadata
- JQL builder
- Jira data synchronization
- Jira cache
- Batched API logic

---

## Phase 3 — Migration Intelligence

Implement:

- Identify known migrated issues through TFS labels
- Analyze Jira creation dates
- Detect migration batches
- Detect migration accounts
- Analyze Jira key ranges
- Profile migrated issue characteristics
- Build migration fingerprint
- Calculate Migration Probability
- Detect likely native Jira

---

## Phase 4 — TFS Matching

Implement:

- Exact TFS label matches
- Missing-label matching
- Candidate matching
- Title similarity
- Description similarity
- Date intelligence
- Assignee comparison
- Work Item Type comparison
- Parent/child relationship comparison
- TFS Match Probability
- Explainable evidence

---

## Phase 5 — Duplicate Intelligence

Implement:

- Reconciliation groups
- Multiple Jira match detection
- Missing-label duplicate detection
- Duplicate Probability
- Keeper recommendation
- Unique-data safeguards
- Comparison UI
- Manual classification

---

## Phase 6 — Cleanup Workflow

Implement:

- Cleanup queue
- Dry Run
- Protected records
- Cleanup plan
- JQL cleanup query generation
- CSV/JSON reports
- Audit trail

Do NOT initially implement Jira deletion.

---

# 87. Sample TFS Data

Create realistic sample TFS datasets.

Create at least three fake repositories.

Include work item types such as:

- Bug
- Story
- Task
- Feature

Include different JSON formats.

Include:

- Exact duplicate TFS ID
- Repeated export
- Same ID with changed data
- Missing TFS ID
- Null values
- Custom fields
- Nested fields
- Malformed JSON
- Invalid date
- Different field names
- Parent/child relationships

Generate a large synthetic dataset to test table virtualization.

---

# 88. Sample Jira Data

Create mock Jira data including examples such as:

### Normal migration

```text
TFS-1001
→ ABC-101
```

### Duplicate migration

```text
TFS-1002
→ ABC-102
→ ABC-103
```

### Missing TFS label

```text
TFS-1003
→ ABC-104

ABC-104 has no TFS label
but matches migration fingerprint
```

### Native Jira

```text
ABC-200
Created months after migration
No source candidate
```

### Related native ticket

```text
TFS-1004
→ ABC-105

ABC-220
similar title
created later by a real Jira user
```

ABC-220 must NOT become a migration duplicate.

---

# 89. Testing

Create tests for:

- JSON parser
- Schema discovery
- Identifier discovery
- Date normalization
- Field mapping
- Title similarity
- Description similarity
- Migration scoring
- TFS matching
- Duplicate scoring
- Source duplicate detection
- Reconciliation grouping

Include tests specifically ensuring native Jira records are not accidentally marked for cleanup.

---

# 90. Documentation

Create:

```text
README.md
ARCHITECTURE.md
DATA-MODEL.md
JSON-DISCOVERY.md
MATCHING-STRATEGY.md
MIGRATION-INTELLIGENCE.md
JIRA-INTEGRATION.md
SECURITY.md
CLEANUP-SAFETY.md
```

---

# 91. UI Quality

The UI must be professional.

Do not create a basic developer-admin dashboard with dozens of boxes.

Prioritize:

- Excellent data table
- Clear information hierarchy
- Fast filtering
- Easy drill-down
- Split/detail panes
- Search
- Saved views
- Reconciliation workflow

Prefer a clean light interface.

Use color mainly for meaningful statuses.

---

# 92. Important UX Pattern

Main left navigation:

```text
Dashboard

Sources
  TFS Records
  Invalid Files
  Source Duplicates

Jira
  Jira Issues
  Jira Sync

Intelligence
  Migration Analysis
  Reconciliation
  Duplicates
  Needs Review

Cleanup
  Cleanup Queue
  Reports

Settings
  Jira Connection
  Field Mapping
  Migration Rules
```

---

# 93. The Most Important Screen

The most important application view is:

```text
Reconciliation
```

It should let the user quickly see:

| TFS | Jira | Migration | Match | Duplicate | Status |
|---|---|---:|---:|---:|---|
| 1001 | ABC-101 | 100% | 100% | 0% | Valid |
| 1002 | ABC-102, ABC-103 | 100% | 100% | 99% | Duplicate |
| 1003 | ABC-104 | 97% | 96% | 0% | Missing TFS ID |
| — | ABC-200 | 2% | — | 0% | Native Jira |

Clicking a row should reveal the evidence.

---

# 94. Important Safety Philosophy

The application is intended to help clean production Jira data.

Therefore:

**False positives are much more dangerous than false negatives.**

Prefer:

```text
Needs Review
```

instead of making a risky cleanup recommendation.

A Jira issue should only become a strong cleanup candidate when evidence is sufficient.

---

# 95. Start Implementation

First inspect the existing repository.

Do not immediately rewrite architecture.

Produce a short technical assessment covering:

1. Current architecture
2. Existing reusable components
3. Proposed additions
4. Data-storage strategy
5. Jira integration strategy
6. Large-data performance strategy
7. Security concerns
8. Implementation sequence

Then implement **Phase 1 completely**.

Use synthetic sample data first.

Make Phase 1 fully usable without a Jira connection.

After implementation, provide:

- Files created/changed
- Architecture decisions
- How to run
- How to load sample data
- How to load real folders
- Known limitations
- What Phase 2 should implement next

Most importantly, **do not hardcode the real TFS schema**. The application must discover it when actual JSON samples are provided.
