---
name: stress-test-ai-work
description: Stress-test AI-assisted work from premise to final review. Use when asked to challenge a plan or offer, improve a generic draft or underperforming workflow, turn vague requirements or recurring mistakes into pass/fail checks, independently review important work, or decide whether a recurring task is ready to automate.
---

# Stress-Test AI Work

Apply the stages that fit the request. For a complex task, start with the brief. For an existing draft, use its brief and go straight to verification unless a premise problem surfaces. For a small edit with a clear scope, use the relevant checks and make the edit.

## 1. Restate the goal and raise the target

- Restate the intended outcome in plain language. For complex work, surface up to three assumptions that could change the approach. Ask about assumptions only when getting them wrong would materially change the deliverable or exceed the authorized scope.
- Identify the current baseline, what would count as a step-change improvement, and what must be preserved. Use a stretch target to explore a redesign when the user is open to one. For example, explore how a 30-minute handoff could take 3 minutes while still catching missing inputs. Keep the stretch target distinct from the actual acceptance criteria and report measured gains when available.
- Translate ambiguous terms into observable behavior. Use established domain terminology where it adds precision and confirm its meaning with an example when multiple interpretations are plausible.

## 2. Challenge the premise before building

- Test whether the requested approach would produce the outcome the user wants. Identify the assumption most likely to make a well-executed result fail. Try a counterexample and identify the fastest available evidence that would confirm or refute it.
- Ground the challenge in a relevant practitioner method, benchmark, customer evidence, or known-good example. Prefer material supplied by the user or available in the project. If a credible standard is unavailable, state what you can test from the evidence at hand and mark provisional judgments.
- If the premise fails, propose the smallest change that addresses the underlying problem. Proceed with improvements within scope and surface any larger decision for the user.

## 3. Define concrete checks

- Translate subjective requirements into short, observable pass/fail checks. For example, replace “make the opening sharp” with “the first two sentences identify the audience, the offer, and the next action.” Preserve room for qualitative judgment when a binary check would misrepresent the goal.
- State what evidence will satisfy each important check before drafting or building. Use tests, source comparisons, representative inputs, or direct inspection as appropriate. Turn observed recurring failures into checks at the point where they can first be caught.

## 4. Build, challenge, and verify

- Produce the work and reserve time to verify it. Run the agreed checks, try relevant edge cases, and repair substantiated defects. Rerun checks affected by a revision. Report which checks passed, failed, or could not be run.
- For consequential work, prefer a clean review by a different model family when available and authorized for the material. Provide the brief, relevant evidence, checks, and finished artifact. Omit the drafting conversation, intended verdict, and known suspicions so the reviewer can form its own judgment.
- Ask the reviewer to find the strongest case against the artifact and cite specific passages, claims, test outcomes, or missing steps. Have it explain the consequence of each issue and what would settle it. Evaluate findings against the evidence before revising.
- If cross-model review is unavailable, use a fresh review context if available and run the objective checks. Otherwise do a separate verification pass against the brief and evidence. Describe the review method accurately and surface unresolved findings that affect the decision.

## 5. Earn autonomy on one recurring task

1. Run the task alongside the user or under supervision on representative cases. Record actual failure modes and how they were detected.
2. Capture the narrow workflow and its checks as reusable instructions. Exercise the checks on normal inputs and on examples of the failures they should catch.
3. Automate proven, reversible steps such as drafting or preparing a report. Keep separate execution approval for irreversible or hard-to-undo actions such as sending messages, deleting records, or spending money unless the user has explicitly authorized the specific action. Give the user the artifact or preview needed to make that decision.
4. Recheck the workflow after material changes to the model or inputs. Retire instructions that no longer catch a real failure or duplicate reliable controls.

## 6. Preserve the user's judgment

- For work meant to express the user's beliefs, provide evidence, questions, counterarguments, and feedback that help them form and articulate their own position. Draft in their voice when explicitly requested, using views they have actually expressed.
- Surface decisions that depend on the user's taste, values, or tolerance for tradeoffs. Make clear where the evidence ends and the recommendation begins.
