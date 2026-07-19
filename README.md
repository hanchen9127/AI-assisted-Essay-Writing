# Essay Writing Practice

A local essay practice app. It shows a list of short essay titles, opens the
full prompt in a popup, gives you a writing box, lets you reveal the model
answer, includes a phrase-learning page, and can optionally use AI to rate your
essay.

## Quick Start

Use these steps if you received this project plus a separate `essays.json` file.

1. Install Node.js 20 or newer.

2. Put the received file here:

```text
src/data/essays.json
```

If the `src/data` folder does not exist, create it first.

3. Install dependencies:

```bash
npm install
```

4. Start the local app:

```bash
npm run dev
```

5. Open the app:

```text
http://127.0.0.1:5173/
```

You do not need `learn_src.txt` to use the app. If `learn_src.txt` is missing,
the app keeps your existing `src/data/essays.json`. If no essay data file exists,
it falls back to `src/data/essays.example.json`.

## Learn Phrases

Use the `Learn Phrases` button on the main page to open the phrase-learning
page. The app reads phrases from:

```text
src/data/phrase_src.txt
```

and generates:

```text
src/data/phrases.json
```

Click a phrase card to see its one-line English explanation and Chinese
translation. Use `Flashcards` to start a random practice queue containing half
of all phrases; click the card to flip it and use the next button to continue.
Use `Back to Essays` to return to the main essay page.

## AI Rating

AI rating is optional. The app works without it, but the `Rate Essay` button
needs an OpenAI API key.

Create a private `.env` file:

```bash
cp .env.example .env
```

Then edit `.env`:

```text
OPENAI_API_KEY=sk-your-api-key-here
OPENAI_MODEL=gpt-5.4-mini
PORT=5173
```

Restart the app after changing `.env`.

AI rating sends your essay, the selected prompt, and the local model answer to
the configured API provider. Only use it with content you are allowed to submit
to that provider.

## Updating Essay Data

To use a newer set of questions, replace:

```text
src/data/essays.json
```

Then restart the app:

```bash
npm run dev
```

You do not need to run `npm run generate:data` manually unless you have the
private source file `learn_src.txt` and want to regenerate
`src/data/essays.json` from it.

## Commands

```bash
npm run dev
```

Runs the local app and API server.

```bash
npm run build
```

Builds the app for production.

```bash
npm run preview
```

Runs the production build locally.

## Public Repository Notes

These files are intentionally not uploaded to git:

- `.env`
- `learn_src.txt`
- `src/data/essays.json`

`src/data/essays.json` may contain private or third-party learning content. Keep
it local, or share it separately only when you have permission.

The code is licensed under the MIT License. Third-party essay prompts, model
answers, course materials, logos, trademarks, and other educational content are
not covered by the code license.

See `CONTENT-NOTICE.md` for the full content rights notice.
