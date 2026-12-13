---
name: plan-ticket
description: Read a Handyman Jira ticket (HAN-xx) and produce an implementation plan grounded in the ticket, the architecture doc, the repository and the live AWS account. Use when the user says "check out HAN-xx", "plan HAN-xx", "give me the plan for HAN-xx", or names a HAN ticket and asks how to implement it. Plans only; changes nothing.
argument-hint: <ticket key, e.g. HAN-81>
---

# Plan a Jira ticket

Produce an implementation plan for the ticket in `$ARGUMENTS` (for example `HAN-81`). If no key was given, ask for one.

**This skill only reads.** Do not write code, edit files, run `terraform apply`, change AWS, create branches, or edit or move Jira tickets. Building starts only after the user answers the plan's questions and says to go ahead.

Jira site: `spomegasys.atlassian.net`, cloudId `bddccc3f-1661-46a2-9222-6bd36261fdbd`.

## 1. Read the ticket and its neighbours

Use the Atlassian MCP tools.

1. `getJiraIssue` with `view: "evidence"`. Read the summary, the status, the description (especially **Done when**, **Depends on**, **Blocks**, **Note**, **Reference**, **Open question**), the parent epic, the sprint, the story points and the links.
2. If the ticket has comments, read them with `listJiraIssueComments`. Comments often change the scope.
3. Read every ticket it **depends on** or **blocks** in one `searchJiraIssuesUsingJql` call (`key in (...)`). Note whether each dependency is Done. Note which tickets downstream will reuse or replace this work, so the plan doesn't build their part.
4. If a "Done when" item can't be met inside this ticket, because it needs a later ticket or a decision, say so plainly. Recommend moving it or splitting the ticket rather than quietly dropping it. HAN-71's CloudFront page moving to HAN-81 is the model.

## 2. Read the project context

1. `CLAUDE.md` is already loaded. Treat its **Agreed decisions** as fixed. Don't reopen them; flag a conflict instead.
2. Read the sections of the architecture doc that the ticket's **Reference** line names. The doc is a Claude Doc, `HJgUd12XtpcmTPi9VajEkX`.
   - `mcp__claude_ai_Claude_Docs__read` with `ref {"object":"project","id":"HJgUd12XtpcmTPi9VajEkX"}` gives the tab's content node id. Then read that node with `container {"kind":"project","id":"HJgUd12XtpcmTPi9VajEkX"}`.
   - The result is too large to return inline and is saved to a file. Convert it with `python3 -I .claude/skills/plan-ticket/scripts/doc_to_text.py <saved file> <scratchpad>/arch.txt`, then read only the sections you need.
3. For product behaviour (FR-xxx, NFR-xxx), read the specification the same way: doc `DssRENadPvshZHQ8PY7rup`.

## 3. Read the current state

Plans go wrong when they assume a blank slate. Check, don't assume:

- **Repository:** `git status -sb`, the branch, and the files the ticket will touch. Read the code it builds on (for example `backend/src/lib/router.ts` before planning API routes). Look for contracts the new work must fit, or that it would break.
- **Tooling:** the versions of the tools the work needs (`node`, `terraform`, `tflint`, the Angular CLI), and whether anything is missing.
- **Provider and library facts:** when the plan depends on whether a feature exists (a Terraform argument, a runtime, an API option), check the installed provider schema or docs instead of relying on memory. To read the Terraform provider schema, `terraform init` a scratch copy of `infra/envs/dev/versions.tf` and its lock file in the scratchpad, then use `terraform providers schema -json`.
- **AWS account** (for infrastructure tickets), with `AWS_PROFILE=spomega-login`:
  - If `aws sts get-caller-identity` fails, tell the user to run `aws login --profile spomega-login`, and plan what you can without it.
  - Look for resources that already exist and would clash with, duplicate or replace what the ticket creates. Examples: trails, budgets, hosted zones, user pools, KMS keys, alarms, buckets.
  - HAN-80 found an existing CloudTrail trail and two budgets. Creating more would have cost money, so they were reused. Read-only calls only.
- **Cost:** for anything new in AWS, find what has an idle monthly cost (KMS keys, alarms past the free 10, WAF, NAT, anything provisioned), and what is pay-per-use. Give a monthly estimate per environment.

Never print secrets, email addresses or other personal values from tfvars, state or AWS output. Redact them.

## 4. Write the plan

Reply in the terminal, in this order. Keep it tight: one line per step where possible, and no options you don't recommend.

1. **One-line summary** of what the ticket delivers.
2. **What I checked**: a short list of the facts the plan rests on (repo state, tool versions, existing AWS resources, provider facts).
3. **Catches**: anything that blocks, conflicts or costs money. This covers dependencies that aren't Done, Done-when items that can't be met here, conflicts with existing code or resources, secrets that would land in state, and gaps in the ticket. Give a recommendation for each.
4. **Steps**: numbered, in build order. For each, name the files or folders, what goes in them, and the design choices that matter. Group large tickets into separate pull requests, each one useful on its own.
5. **Verification**: how we'll know each "Done when" item is met (the commands, the checks, and what to look at in AWS or the browser).
6. **Cost**: idle and pilot-scale monthly figures per environment, if there is any AWS change.
7. **Decisions I need from you**: numbered questions, each with my recommendation. Only real choices that change what gets built.

Follow the repository's workflow in the plan:

- A branch named `han-<n>-<short-name>`.
- Commits prefixed with the ticket key.
- A pull request into `main`, where the `ci` and `infra` checks must pass.
- For infrastructure: `fmt`, `validate`, `tflint`, then a plan reviewed before any apply.

## 5. After the plan

Stop and wait. When the user answers and says go ahead, build it. Then:

- Run the CLAUDE.md checks for every workspace touched.
- Show the Terraform plan before applying anything that changes existing resources.
- Open the pull request.

Don't move the Jira ticket until the user asks. When they do, first confirm that the pull request is merged and CI passed on `main`.
