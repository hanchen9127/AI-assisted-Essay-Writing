import { access, mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const sourcePath = path.join(rootDir, 'learn_src.txt');
const outputPath = path.join(rootDir, 'src', 'data', 'essays.json');
const samplePath = path.join(rootDir, 'src', 'data', 'essays.example.json');

await mkdir(path.dirname(outputPath), { recursive: true });

if (!(await fileExists(sourcePath))) {
  if (await fileExists(outputPath)) {
    console.log(
      `learn_src.txt was not found. Keeping existing ${path.relative(rootDir, outputPath)}.`
    );
    process.exit(0);
  }

  const sampleData = await readFile(samplePath, 'utf8');
  await writeFile(outputPath, `${sampleData.trim()}\n`, 'utf8');
  console.log(
    `learn_src.txt was not found. Generated sample essay data from ${path.relative(
      rootDir,
      samplePath
    )}.`
  );
  process.exit(0);
}

const source = await readFile(sourcePath, 'utf8');
const normalizedSource = source.replace(/\r\n?/g, '\n').replace(/^\uFEFF/, '').trim();
const chunks = normalizedSource.split(/^Model Answer\s*$/m);

if (chunks.length < 2) {
  throw new Error('No "Model Answer" sections were found in learn_src.txt.');
}

const essays = [];
let promptChunk = chunks[0];

for (let index = 1; index < chunks.length; index += 1) {
  const { answerChunk, nextPromptChunk } = splitAnswerFromNextPrompt(chunks[index]);
  const prompt = cleanPrompt(promptChunk);
  const answer = parseAnswer(answerChunk);

  if (!prompt) {
    throw new Error(`Missing essay prompt before model answer ${index}.`);
  }

  essays.push({
    id: `essay-${String(index).padStart(2, '0')}`,
    number: index,
    title: titleForPrompt(prompt),
    prompt,
    answer
  });

  promptChunk = nextPromptChunk;
}

await writeFile(outputPath, `${JSON.stringify(essays, null, 2)}\n`, 'utf8');

console.log(`Generated ${essays.length} essay records at ${path.relative(rootDir, outputPath)}.`);

async function fileExists(filePath) {
  try {
    await access(filePath);
    return true;
  } catch {
    return false;
  }
}

function splitAnswerFromNextPrompt(chunk) {
  const conclusionMatch = /^Conclusion\s*$/m.exec(chunk);

  if (!conclusionMatch) {
    throw new Error('A model answer is missing a Conclusion heading.');
  }

  const conclusionLineEnd = chunk.indexOf('\n', conclusionMatch.index);
  const conclusionBodyStart = conclusionLineEnd === -1 ? chunk.length : conclusionLineEnd + 1;
  const conclusionTail = chunk.slice(conclusionBodyStart);
  const separatorMatch = /\n\s*\n/.exec(conclusionTail);

  if (!separatorMatch) {
    return {
      answerChunk: chunk.trim(),
      nextPromptChunk: ''
    };
  }

  const conclusionBody = conclusionTail.slice(0, separatorMatch.index).trim();
  const answerChunk = `${chunk.slice(0, conclusionBodyStart)}${conclusionBody}`.trim();
  const nextPromptChunk = conclusionTail.slice(separatorMatch.index).trim();

  return { answerChunk, nextPromptChunk };
}

function cleanPrompt(chunk) {
  return normalizeText(
    chunk
      .replace(/^Essay Prompt\s*$/m, '')
      .replace(/^Essay Prompt\s*/m, '')
      .replace(/？/g, '?')
  );
}

function parseAnswer(chunk) {
  const cleaned = chunk
    .replace(/^(?:🧩|📄|✅)\s*$/gmu, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

  const introHeading = headingRange(cleaned, 'Introduction');
  const bodyHeading = headingRange(cleaned, 'Body');
  const conclusionHeading = headingRange(cleaned, 'Conclusion');

  if (!introHeading || !bodyHeading || !conclusionHeading) {
    throw new Error('A model answer is missing an Introduction, Body, or Conclusion heading.');
  }

  const introduction = normalizeText(cleaned.slice(introHeading.end, bodyHeading.start));
  const body = cleaned
    .slice(bodyHeading.end, conclusionHeading.start)
    .split(/\n\s*\n/)
    .map(normalizeText)
    .filter(Boolean);
  const conclusion = normalizeText(cleaned.slice(conclusionHeading.end));

  return {
    introduction,
    body,
    conclusion
  };
}

function headingRange(text, heading) {
  const match = new RegExp(`^${heading}\\s*$`, 'm').exec(text);

  if (!match) {
    return null;
  }

  const lineEnd = text.indexOf('\n', match.index);

  return {
    start: match.index,
    end: lineEnd === -1 ? text.length : lineEnd + 1
  };
}

function normalizeText(text) {
  return text.replace(/\s+/g, ' ').trim();
}

function titleForPrompt(prompt) {
  const normalizedPrompt = prompt.toLowerCase();

  if (normalizedPrompt.includes('work') && normalizedPrompt.includes('balance')) {
    return 'Work-Life Balance';
  }

  if (normalizedPrompt.includes('medical technology') || normalizedPrompt.includes('life expectancy')) {
    return 'Medical Technology';
  }

  if (normalizedPrompt.includes('marketing') || normalizedPrompt.includes('discounts')) {
    return 'Brand Reputation';
  }

  if (normalizedPrompt.includes('right to privacy') || normalizedPrompt.includes('price of fame')) {
    return 'Fame and Privacy';
  }

  if (normalizedPrompt.includes('cities') && normalizedPrompt.includes('countryside')) {
    return 'City or Countryside';
  }

  if (normalizedPrompt.includes('experiential learning')) {
    return 'Experiential Learning';
  }

  if (normalizedPrompt.includes('travel')) {
    return 'Travel and Education';
  }

  if (normalizedPrompt.includes('new invention') || normalizedPrompt.includes('smartphone')) {
    return 'New Inventions';
  }

  if (normalizedPrompt.includes('deduct marks') || normalizedPrompt.includes('handed in late')) {
    return 'Late Assignments';
  }

  if (normalizedPrompt.includes('television')) {
    return 'Television Benefits';
  }

  return prompt.split(/[.?!]/, 1)[0].slice(0, 48);
}
