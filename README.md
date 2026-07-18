# Essay Writing Practice

A local web app for personal essay-writing practice. The app shows short essay
titles on the main page, opens the full prompt in a dialog, provides a response
textarea, lets the user reveal a model answer, and can request AI feedback using
a PTE Academic style scoring layout.

## Content Rights

This project separates software code from study content.

Third-party educational content from Skills PTE with Nakul / Skills PTE
Academic belongs to its respective rights holder:

https://www.skillsptewithnakul.com/

The code in this repository is licensed under the MIT License. That license
does not apply to third-party prompts, model answers, course material, logos,
trademarks, or other content owned by Skills PTE Academic, Skills PTE with
Nakul, Pearson, or any other third party.

See `CONTENT-NOTICE.md` for the repository content policy.

## AI Rating

The AI rating feature sends the student's essay, the selected essay prompt, and
the local reference answer to the configured LLM API provider. Do not use this
feature with third-party content unless you have permission to submit that
content to the provider.

Create a local `.env` file from `.env.example`:

```bash
cp .env.example .env
```

Then set:

```bash
OPENAI_API_KEY=sk-your-api-key-here
OPENAI_MODEL=gpt-5.6-luna
PORT=5173
```

`OPENAI_MODEL` is configurable. The default server fallback is
`gpt-5.6-luna`, selected as an efficient model in the GPT-5.6 family.

## Public Repository Safety

The following files are intentionally ignored:

- `learn_src.txt`
- `src/data/essays.json`

`learn_src.txt` is the private local source file. `src/data/essays.json` is
generated from that source and may contain source-derived content.

If `learn_src.txt` is absent, the data generator uses
`src/data/essays.example.json`, which contains placeholder sample content only.

## Local Development

Install dependencies:

```bash
npm install
```

Run the app:

```bash
npm run dev
```

The local app and API server run together at:

```text
http://127.0.0.1:5173/
```

Build for production:

```bash
npm run build
```

Preview the production build locally:

```bash
npm run preview
```

To use private study data locally, keep `learn_src.txt` in the project root and
run:

```bash
npm run generate:data
```
