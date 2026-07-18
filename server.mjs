import { createReadStream, readFileSync } from 'node:fs';
import { access, stat } from 'node:fs/promises';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const rootDir = path.dirname(fileURLToPath(import.meta.url));
const distDir = path.join(rootDir, 'dist');

loadLocalEnv();

const isProduction = process.argv.includes('--production') || process.env.NODE_ENV === 'production';
const host = process.env.HOST || '127.0.0.1';
const port = Number(process.env.PORT || 5173);

let vite = null;

if (!isProduction) {
  const { createServer: createViteServer } = await import('vite');

  vite = await createViteServer({
    server: {
      middlewareMode: true,
      host
    },
    appType: 'spa'
  });
}

const server = http.createServer(async (request, response) => {
  try {
    const url = new URL(request.url || '/', `http://${request.headers.host || `${host}:${port}`}`);

    if (url.pathname === '/api/rate-essay') {
      await handleRatingRequest(request, response);
      return;
    }

    if (vite) {
      vite.middlewares(request, response);
      return;
    }

    await serveStatic(url, response);
  } catch (error) {
    console.error(error);
    sendJson(response, 500, {
      error: 'Unexpected server error.'
    });
  }
});

server.listen(port, host, () => {
  console.log(`Essay Writing Practice running at http://${host}:${port}/`);
});

async function handleRatingRequest(request, response) {
  if (request.method !== 'POST') {
    sendJson(response, 405, { error: 'Method not allowed.' });
    return;
  }

  loadLocalEnv({ override: true });

  if (!process.env.OPENAI_API_KEY) {
    sendJson(response, 503, {
      error: 'AI rating is not configured. Add OPENAI_API_KEY to .env and restart the dev server.'
    });
    return;
  }

  let body;

  try {
    body = await readJsonBody(request);
  } catch {
    sendJson(response, 400, {
      error: 'Invalid JSON request body.'
    });
    return;
  }

  const userEssay = cleanInput(body.userEssay);
  const prompt = cleanInput(body.prompt);
  const modelAnswer = body.modelAnswer || {};
  const referenceAnswer = [
    modelAnswer.introduction,
    ...(Array.isArray(modelAnswer.body) ? modelAnswer.body : []),
    modelAnswer.conclusion
  ]
    .map(cleanInput)
    .filter(Boolean)
    .join('\n\n');

  if (!userEssay || userEssay.split(/\s+/).filter(Boolean).length < 20) {
    sendJson(response, 400, {
      error: 'Write at least 20 words before requesting an AI rating.'
    });
    return;
  }

  if (!prompt || !referenceAnswer) {
    sendJson(response, 400, {
      error: 'The essay prompt or reference answer is missing.'
    });
    return;
  }

  let rating;

  try {
    rating = await rateEssayWithOpenAI({
      prompt,
      referenceAnswer,
      userEssay
    });
  } catch (error) {
    sendJson(response, 502, {
      error: error.message || 'AI rating request failed.'
    });
    return;
  }

  sendJson(response, 200, rating);
}

async function rateEssayWithOpenAI({ prompt, referenceAnswer, userEssay }) {
  const model = process.env.OPENAI_MODEL || 'gpt-5.6-luna';

  const apiResponse = await fetch('https://api.openai.com/v1/responses', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${process.env.OPENAI_API_KEY}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      model,
      max_output_tokens: 1800,
      input: [
        {
          role: 'system',
          content: [
            {
              type: 'input_text',
              text: ratingSystemPrompt()
            }
          ]
        },
        {
          role: 'user',
          content: [
            {
              type: 'input_text',
              text: [
                `Essay prompt:\n${prompt}`,
                `Reference model answer:\n${referenceAnswer}`,
                `Student essay:\n${userEssay}`
              ].join('\n\n---\n\n')
            }
          ]
        }
      ],
      text: {
        format: {
          type: 'json_schema',
          name: 'pte_essay_rating',
          strict: true,
          schema: ratingSchema()
        }
      }
    })
  });

  const payload = await apiResponse.json().catch(() => ({}));

  if (!apiResponse.ok) {
    throw new Error(payload.error?.message || `OpenAI request failed with status ${apiResponse.status}.`);
  }

  const outputText = extractOutputText(payload);

  if (!outputText) {
    throw new Error('The AI response did not contain rating JSON.');
  }

  return normalizeRating(JSON.parse(outputText));
}

function ratingSystemPrompt() {
  return `You are an expert PTE Academic essay writing evaluator in Australia.
Assess the student essay against the prompt and the reference model answer.
Use the reference answer only as a benchmark for task coverage and quality; do not copy or reproduce it.

Return only JSON that matches the provided schema.
Score each category as an integer within its maximum:
- content: 0 to 6
- grammar: 0 to 2
- vocabulary: 0 to 2
- linguisticRange: 0 to 6
- structure: 0 to 6
- spelling: 0 to 2
- form: 0 to 2

Use strict but constructive PTE-style judgment. Comments should be concise, practical, and specific to the student's essay.
Total must equal the sum of all category scores, with a maximum of 26.`;
}

function ratingSchema() {
  const criterion = (maximum) => ({
    type: 'object',
    additionalProperties: false,
    required: ['score', 'maximum', 'comments'],
    properties: {
      score: {
        type: 'integer',
        minimum: 0,
        maximum
      },
      maximum: {
        type: 'integer',
        enum: [maximum]
      },
      comments: {
        type: 'string',
        minLength: 1
      }
    }
  });

  return {
    type: 'object',
    additionalProperties: false,
    required: ['criteria', 'total', 'overallFeedback', 'nextSteps'],
    properties: {
      criteria: {
        type: 'object',
        additionalProperties: false,
        required: [
          'content',
          'grammar',
          'vocabulary',
          'linguisticRange',
          'structure',
          'spelling',
          'form'
        ],
        properties: {
          content: criterion(6),
          grammar: criterion(2),
          vocabulary: criterion(2),
          linguisticRange: criterion(6),
          structure: criterion(6),
          spelling: criterion(2),
          form: criterion(2)
        }
      },
      total: {
        type: 'object',
        additionalProperties: false,
        required: ['score', 'maximum'],
        properties: {
          score: {
            type: 'integer',
            minimum: 0,
            maximum: 26
          },
          maximum: {
            type: 'integer',
            enum: [26]
          }
        }
      },
      overallFeedback: {
        type: 'string',
        minLength: 1
      },
      nextSteps: {
        type: 'array',
        minItems: 2,
        maxItems: 4,
        items: {
          type: 'string',
          minLength: 1
        }
      }
    }
  };
}

function normalizeRating(rating) {
  const criteria = rating.criteria || {};
  const maxima = {
    content: 6,
    grammar: 2,
    vocabulary: 2,
    linguisticRange: 6,
    structure: 6,
    spelling: 2,
    form: 2
  };

  let total = 0;

  for (const [key, maximum] of Object.entries(maxima)) {
    const criterion = criteria[key] || {};
    criterion.maximum = maximum;
    criterion.score = clampInteger(criterion.score, 0, maximum);
    criterion.comments = cleanInput(criterion.comments) || 'No comment provided.';
    criteria[key] = criterion;
    total += criterion.score;
  }

  return {
    criteria,
    total: {
      score: total,
      maximum: 26
    },
    overallFeedback: cleanInput(rating.overallFeedback) || 'No overall feedback provided.',
    nextSteps: Array.isArray(rating.nextSteps)
      ? rating.nextSteps.map(cleanInput).filter(Boolean).slice(0, 4)
      : []
  };
}

function extractOutputText(payload) {
  if (typeof payload.output_text === 'string') {
    return payload.output_text;
  }

  return payload.output
    ?.flatMap((item) => item.content || [])
    .find((content) => content.type === 'output_text')?.text;
}

async function readJsonBody(request) {
  const chunks = [];
  let totalLength = 0;

  for await (const chunk of request) {
    totalLength += chunk.length;

    if (totalLength > 100_000) {
      throw new Error('Request body is too large.');
    }

    chunks.push(chunk);
  }

  return JSON.parse(Buffer.concat(chunks).toString('utf8'));
}

function cleanInput(value) {
  return typeof value === 'string' ? value.replace(/\s+/g, ' ').trim() : '';
}

function clampInteger(value, min, max) {
  const integer = Number.isInteger(value) ? value : Number.parseInt(value, 10);

  if (Number.isNaN(integer)) {
    return min;
  }

  return Math.min(max, Math.max(min, integer));
}

async function serveStatic(url, response) {
  const safePathname = decodeURIComponent(url.pathname).replace(/^\/+/, '');
  const requestedPath = path.normalize(path.join(distDir, safePathname || 'index.html'));
  const relativePath = path.relative(distDir, requestedPath);

  if (relativePath.startsWith('..') || path.isAbsolute(relativePath)) {
    sendText(response, 403, 'Forbidden');
    return;
  }

  let filePath = requestedPath;

  if (!(await fileExists(filePath)) || (await stat(filePath)).isDirectory()) {
    filePath = path.join(distDir, 'index.html');
  }

  response.writeHead(200, {
    'Content-Type': contentTypeFor(filePath)
  });
  createReadStream(filePath).pipe(response);
}

function contentTypeFor(filePath) {
  const extension = path.extname(filePath);

  return (
    {
      '.html': 'text/html; charset=utf-8',
      '.js': 'text/javascript; charset=utf-8',
      '.css': 'text/css; charset=utf-8',
      '.json': 'application/json; charset=utf-8',
      '.svg': 'image/svg+xml',
      '.png': 'image/png',
      '.jpg': 'image/jpeg',
      '.jpeg': 'image/jpeg'
    }[extension] || 'application/octet-stream'
  );
}

async function fileExists(filePath) {
  try {
    await access(filePath);
    return true;
  } catch {
    return false;
  }
}

function sendJson(response, statusCode, payload) {
  response.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8'
  });
  response.end(JSON.stringify(payload));
}

function sendText(response, statusCode, text) {
  response.writeHead(statusCode, {
    'Content-Type': 'text/plain; charset=utf-8'
  });
  response.end(text);
}

function loadLocalEnv({ override = false } = {}) {
  const envPath = path.join(rootDir, '.env');

  try {
    const content = readFileSyncUtf8(envPath);

    for (const line of content.split(/\r?\n/)) {
      const trimmed = line.trim();

      if (!trimmed || trimmed.startsWith('#') || !trimmed.includes('=')) {
        continue;
      }

      const [key, ...valueParts] = trimmed.split('=');
      const value = valueParts.join('=').trim().replace(/^['"]|['"]$/g, '');

      if (override || !process.env[key]) {
        process.env[key] = value;
      }
    }
  } catch {
    // .env is optional for running the static practice app.
  }
}

function readFileSyncUtf8(filePath) {
  return readFileSync(filePath, 'utf8');
}
