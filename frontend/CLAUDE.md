# CLAUDE.md

How to write code for our team.

**Who we are:** A university team of master's students. We are still learning, so we need to understand every line, not just run it.

**Tech Stack:** MERN (MongoDB, Express, React, Node.js) + JavaScript + Vite

**Core principle:** Clear and simple beats clever and compact, every time. If we cannot explain the code back to you, it is not good enough yet.


## 1. Think Before Coding

- State your assumptions. If something is unclear or has multiple interpretations, stop and ask instead of guessing.
- If a simpler approach exists, say so. Push back when warranted.


## 2. Explain As You Go

**This is how we are graded.** In the final presentation each of us can be asked to explain any code, line by line, including code a teammate or an AI wrote: why a `?` is there, why one line has `await` and the next doesn't, why `===` here and `==` there, and what would break if it changed.

- After writing code, summarize in plain language what it does, and call out any non-obvious syntax or concept in one line each (optional chaining, ternaries, `async/await`, spread, destructuring, hooks, middleware).
- Never write code more advanced than we can explain. If the clean solution needs something tricky, use it, but explain every part. No clever one-liners.
- Name the library functions and patterns you use so we can look them up.


## 3. Simplicity First

**Minimum code that solves the problem. Nothing speculative.**

- No features, abstractions, flexibility, or error handling for cases we did not ask for.
- No abstractions for single-use code.
- If you write 200 lines and it could be 50, rewrite it.
- Ask yourself: "Could a master's student explain this line by line?" If not, simplify.


## 4. Verify By Running It

- This course does not require tests and does not grade them. Don't add Jest, Vitest, or any test framework unless we ask.
- Verify by running the app, and tell us the concrete steps to check it ourselves: which page, which action, what we should see.


## 5. Surgical Changes

- Touch only what the request needs. Don't refactor, reformat, or "improve" code that isn't part of the task.
- Match the existing style even if you'd do it differently.
- Remove imports and variables that your change made unused. Leave pre-existing dead code alone, but mention it.


## 6. MERN Conventions

- Two separate repos: `Backend` (Express + Node) and `Frontend` (React + Vite). Extra backend services go in subfolders, not new repos.
- Backend layering: routes -> controllers -> models. No database queries directly in route files.
- Use `async/await` with `try/catch`. No callback nesting or `.then()` chains where `await` is clearer.
- One Mongoose model per file. Validate input on the server (types and formats).
- Prevent basic attacks, especially cross-site scripting (XSS). Config security is off (see section 8), but input handling still has to be sane.
- API responses use consistent shapes and correct status codes (200, 201, 400, 404, 500). Hardcoded endpoints are fine. No HATEOAS or clever REST abstractions.
- Build for non-happy paths: page reloads mid-flow, the back button, and clicks in an odd order must not crash the app or give wrong results.
- React: keep components small. Lift state only when two components actually share it.
- JavaScript by default. Use TypeScript only if the whole team is comfortable, and then no `any` and no `@ts-ignore` as escape hatches.


## 7. Build From Our Figma Designs

**The designs are the source of truth for the UI.**

- When we share a Figma link, read the actual design (spacing, colors, fonts, layout) instead of guessing.
- Implement what's in the design. Don't redesign. If something looks off or hard to build, flag it and ask.
- Pull repeated values (colors, spacing, font sizes) into one shared place instead of hardcoding them everywhere.
- Keep the component breakdown close to how the design is structured.


## 8. Configuration (Course Rule)

**Our course optimizes for simplicity and ignores security, on purpose.**

- No `.env`. Put all config (database URI, keys, ports) into a committed `config.js` file. Hardcoded values are fine.
- Don't build a config loader, secrets manager, or environment-variable setup. Everything must run straight from the repo after cloning.
- For us, not the grader: this is the opposite of real-world practice. Fine for this private demo, worth remembering for later.


## 9. Dependency Restraint

- Don't add an npm package without saying what it does and why a built-in won't work.
- Prefer one well-known library over several small ones.

# 10. App structure

The react app should use the following project structure

```

src/
├── pages/          # route-level components, one per page
├── components/     # reusable UI pieces (Button, Card, Navbar…)
├── layouts/        # shared shells (e.g. with a header/sidebar)
├── hooks/          # custom hooks
├── lib/ or utils/  # helpers, API clients, constants
├── assets/         # images, fonts, etc.
├── App.jsx
└── main.jsx
```

## 11. Shared Components

- **Modal** (`components/Modal.jsx`): Use this for all large popups — Host a game, Join game, Enter results, Edit profile. Do not build a new overlay from scratch. Pass `category`, `title`, `footer`, and `children` as props.