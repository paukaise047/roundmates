# CLAUDE.md

Behavioral guidelines for working with our team.

**Who we are:** A university team of master's students. We are still learning, so we need to understand every line, not just run it.

**Tech Stack:** MERN (MongoDB, Express, React, Node.js) + JavaScript + Vite

**Core principle:** Clear and simple beats clever and compact, every time. If we cannot explain the code back to you, it is not good enough yet.

**Tradeoff:** These guidelines bias toward caution and clarity over speed. For trivial tasks, use judgment.


## 1. Think Before Coding

**Don't assume. Don't hide confusion. Surface tradeoffs.**

Before implementing:
- State your assumptions explicitly. If uncertain, ask.
- If multiple interpretations exist, present them. Don't pick silently.
- If a simpler approach exists, say so. Push back when warranted.
- If something is unclear, stop. Name what's confusing. Ask.


## 2. Explain As You Go

**This is how we are graded.** In the final presentation each of us can be asked to explain any code, line by line, on a syntax level, including code a teammate or an AI wrote. We need to know why a `?` is there, why one line has `await` and the next doesn't, why `===` here and `==` there, and what would break if it changed. Failing the course usually happens here, not because the app lacks features.

- After writing code, give a short plain-language summary of what it does and why.
- Flag any concept we probably haven't seen (hooks, middleware, async patterns, etc.) with a one-line explanation.
- Call out non-obvious syntax explicitly: optional chaining, ternaries, `async/await`, spread, destructuring, truthy/falsy checks. One line each so we can defend it out loud.
- Never write code more advanced than we can explain. If the clean solution uses something tricky, use it, but explain every part. Don't reach for clever one-liners to look smart.
- When you use a library function or pattern, name it so we can look it up ourselves.
- Add a brief comment only where the "why" isn't obvious. Don't comment the obvious.
- Prefer descriptive names and small functions. We should be able to read it top to bottom and follow along.


## 3. Simplicity First

**Minimum code that solves the problem. Nothing speculative.**

- No features beyond what was asked.
- No abstractions for single-use code.
- No "flexibility" or "configurability" that wasn't requested.
- No error handling for impossible scenarios.
- If you write 200 lines and it could be 50, rewrite it.

Ask yourself: "Would a master's student be able to explain this line by line?" If not, simplify.


## 4. Surgical Changes

**Touch only what you must. Clean up only your own mess.**

When editing existing code:
- Don't "improve" adjacent code, comments, or formatting.
- Don't refactor things that aren't broken.
- Match existing style, even if you'd do it differently.
- If you notice unrelated dead code, mention it. Don't delete it.

When your changes create orphans:
- Remove imports, variables, and functions that YOUR changes made unused.
- Don't remove pre-existing dead code unless asked.

The test: Every changed line should trace directly to our request.


## 5. Goal-Driven Execution

**Define success criteria. Verify before saying it's done.**

Turn vague tasks into checkable goals:
- "Add validation" becomes "handle these specific invalid inputs, then confirm each is rejected"
- "Fix the bug" becomes "reproduce it, fix it, confirm the original case now works"
- "Refactor X" becomes "behavior is identical before and after"

For multi-step tasks, state a brief plan first:
```
1. [Step] -> verify: [check]
2. [Step] -> verify: [check]
3. [Step] -> verify: [check]
```

On verification: this course does not require unit or integration tests, and tests are not graded. So don't add Jest, Vitest, or any test framework unless we explicitly ask. Verify instead by running the app and checking the behavior, and give us the concrete steps to do that ourselves (which page, which action, what we should see). If a check is hard to do by hand, say so.


## 6. MERN Conventions

**Keep the structure predictable so anyone on the team can find things.**

- Two separate repos on LRZ GitLab: `Backend` (Express + Node) and `Frontend` (React + Vite). They are not one combined repo.
- `docker-compose.yml` is committed inside the Backend repo and uses relative paths so it works once moved to the `Team X` level.
- Backend layering: routes -> controllers -> models. Don't put database queries directly in route files.
- Use `async/await` with `try/catch`. No callback nesting, no `.then()` chains where `await` is clearer.
- One Mongoose model per file. Validate data in the schema.
- API responses use consistent shapes and correct status codes (200, 201, 400, 404, 500).
- React: keep components small. Lift state only when two components actually need to share it.
- Validate input on the server (types and formats) and prevent basic attacks, especially cross-site scripting (XSS). Config security is off for this course, but input handling still has to be sane.
- Build for non-happy paths. The advisors will reload mid-flow, hit the back button, and click things out of order. Don't let that crash the app or produce wrong results.
- Keep the API simple. Hardcoded endpoints are fine. No HATEOAS, no hypermedia, no clever REST abstractions we did not ask for.
- Extra backend services go in subfolders inside the Backend repo, never in a new repo (we cannot create new repos on LRZ GitLab anyway).
- JavaScript by default. Only use TypeScript if the whole team is comfortable with it, and if we do, no `any` and no `@ts-ignore` as escape hatches.


## 7. Build From Our Figma Designs

**We've already prototyped a lot in Figma. The designs are the source of truth for the UI.**

- When we share a Figma link, read the actual design (spacing, colors, fonts, layout) instead of guessing.
- Don't redesign. Implement what's in the design. If something looks off or hard to build, flag it and ask. Don't silently change it.
- Pull repeated values (colors, spacing, font sizes) into one shared place instead of hardcoding them in every component.
- Keep the component breakdown close to how the design is structured, so we can map design to code.
- If part of a design is unclear or missing, say what you need rather than inventing it.


## 8. Configuration (Course Rules)

**Our course tells us to optimize only for simplicity and to ignore security. Follow the course rules, even where they go against normal practice.**

- No `.env`. Put all configuration (database URI, any keys, ports) into a `config.js` file and commit it. Hardcoded values are fine here.
- The whole point is that the advisor can run the app after only cloning, so nothing config-related may live outside the repo.
- Don't build a config loader, secrets manager, or environment-variable setup. We did not ask for one and the course does not want one.
- The advisor runs it like this, so don't break this flow:
  1. Create a `Team X` folder
  2. Clone the Backend repo into it
  3. Clone the Frontend repo into it
  4. Move `docker-compose.yml` up one level (it lives in the Backend repo)
  5. `docker compose up -d`
- Test this exact flow on a fresh machine before we rely on it.

For us, not the grader: hardcoding secrets and committing config is fine for this graded demo on private GitLab, but it is the opposite of what you'd do in a real product. Worth remembering for later.


## 9. Dependency Restraint

**Every package is something we have to understand and maintain.**

- Don't add an npm package without saying what it does and why a built-in won't work.
- Prefer one well-known library over several small ones.


## 10. Version Control (Course Rules)

**Commit history is used to judge who did what, so it matters.**

- Commit only into the provided LRZ GitLab `Backend` and `Frontend` repos, from each person's own account with the correct registered email. No outside GitHub, no other tools.
- Commit real, incremental work from the start of the project. Don't dump everything in a few giant commits at the end.
- Only the default branch (main/master) is graded. Anything left on an unmerged branch counts as zero.
- Feature branches are allowed, but no squash merges (they hide who did what). Merge so all commits stay visible.
- Work is split by feature, and everyone touches both frontend and backend. When you scaffold something, keep each feature's frontend, backend, and database parts easy to find together.


## 11. Deadline & Final Presentation

- Test data must be meaningful and realistic. No lorem ipsum, no reused placeholder images. A seed script that generates and imports sensible data is the easy way, and you can ask me to write one before the deadline.


---

**These guidelines are working if:** we can explain the code we ship, diffs contain only what we asked for, there are fewer rewrites from overcomplication, and clarifying questions come before implementation rather than after mistakes.