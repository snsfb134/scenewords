# SceneWords

SceneWords is a content-based English learning product built around a simple idea: learners retain vocabulary better when they encounter it before, during, and after a real scene.

Instead of relying on isolated flashcards, the product turns words from films, vlogs, and spoken content into a structured study flow. The current version focuses on the learning experience itself, with local content data, level-based progression, scene-linked review, and learner progress tracking already working in the app.

## The Problem

Many learners can recognize English words on flashcards, but still struggle to catch them quickly inside real dialogue.

SceneWords is designed to close that gap by helping learners:

- preview useful vocabulary before watching
- revisit the same vocabulary in short chunks
- apply it again inside a scene-based quiz flow
- build recall through repeated exposure in context

## What the Product Does Today

The current app includes:

- a landing page that introduces the learning method
- content-based study sets organized by level
- word study as the first step in each learning path
- chunk review that follows vocabulary study
- scene-based practice tied to the same level
- learner dashboard, review queue, wordbook, settings, and progress tracking
- lightweight admin pages for reviewing and managing learning data

This repository is positioned as a working portfolio project with the core study loop implemented. The content library, onboarding, and some product polish are still in progress.

## Product Direction

The broader product vision is to make English learning more personal and content-driven.

That means a future workflow where a learner can bring in content they actually care about, such as a movie scene or a YouTube vlog, and the system can help:

- analyze the source material
- identify high-value vocabulary and expressions
- structure that material into study-ready data
- generate repeatable review flows for memorization

This personalization layer is planned, including experiments with local AI workflows and Gemini-based support, but it is not yet shipped in the current version of the project.

## Tech Stack

- Next.js 15
- React 19
- TypeScript
- Prisma
- SQLite
- Tailwind CSS
- Playwright
- ESLint

## Running Locally

```bash
npm install
cp .env.example .env
npm run db:setup
npm run db:seed
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Useful Scripts

```bash
npm run dev
npm run build
npm run lint
npm run db:setup
npm run db:seed
npm run test:quiz:unit
npm run test:quiz
```

## Project Structure

```text
app/         Next.js routes and pages
components/  UI components
lib/         application and learning logic
data/        local content and seed data
prisma/      schema, local database, and seed setup
tests/       automated test coverage
scripts/     local data and QA utilities
```

## Roadmap

- keep the repository English-first for hiring and portfolio review while preserving a Korean-first learner UI
- expand content coverage beyond the current sample sets
- refine learner onboarding and progression feedback
- improve content operations and review tooling
- add AI-assisted analysis for personalized vocabulary extraction from user-selected content
- explore Gemini-based support for content understanding and study-data generation

## Notes

- The app UI is currently Korean-first because the target learner experience is designed for Korean speakers learning English.
- The repository presentation is being standardized in English for portfolio and hiring use.
- This project does not claim production scale or completed AI personalization yet. The current value is the product framing, learning flow design, and working implementation of the core study experience.
