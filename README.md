# Quality Engineering Accelerator

A proof of concept exploring how deterministic coverage analysis, AI-assisted test generation and automated verification can complement existing quality engineering workflows.

**[Explore the live demo](https://qe-accelerator.vercel.app/)**

## Why I built this

The idea originated from my experience implementing a hotel management system and integrating it with multiple booking platforms. Working with the vendor's implementation team, I found myself spending considerable time communicating requirements, validating configurations, following up on issues and verifying fixes. 

One pricing error resulted in a guest booking a room for just $1. As a quality engineer, I've also been reflecting on how our discipline is evolving. AI is making it increasingly easy for developers, product managers and quality engineers alike to generate tests. The challenge is no longer just writing tests, but knowing what needs to be tested, identifying gaps and determining whether those tests are effective.

I wanted to explore how AI could complement modern testing practices, making quality engineering more accessible across teams while preserving the importance of human judgement.

The QE Accelerator is an experiment in bringing these elements together.


## How it works

1. Analyse existing tests to identify coverage gaps.
2. Use AI to generate tests targeting those gaps.
3. Automatically verify tests against correct and deliberately faulty system behaviour.
4. Present the results and verification evidence for engineering review.

AI proposes the tests, automated verification assesses their effectiveness, and the quality engineer retains the final decision on whether to include them in the test suite.

## What the experiment showed

Using a simulated hotel booking integration, the existing tests caught most of the deliberately introduced errors but did not directly check several important behaviours, such as correct pricing and room availability.

- AI-generated tests addressed coverage gaps across all seven targeted error categories, compared to just one directly covered by the original tests.
- Across six evaluation runs, 53 of 59 generated test instances passed automated verification. Six failed to meet the predefined criteria.

The experiment also compared simple and structured prompting to understand the trade-offs between test effectiveness, consistency and generation cost.

[Explore the results and verification evidence](https://qe-accelerator.vercel.app/#/results).

## Run locally

Requires Node.js 24.

```bash
npm ci
npm run qe:ui
```

Open http://127.0.0.1:4173.

[Architecture, technical configuration and detailed setup instructions](https://qe-accelerator.vercel.app/#/start).

## What's next

- Applying the approach to other applications.
- Integration with test management, issue tracking and source control platforms.
- Continuous coverage analysis and verification within CI/CD.
- Agentic testing workflows.
- AI evaluation and observability using OpenTelemetry and Phoenix.

**Built with:** Node.js, TypeScript, Playwright, Claude Code and MIT License.
