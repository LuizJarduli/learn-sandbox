#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';

const staging = process.env.LEARN_SANDBOX_STAGING_DIR;
if (!staging) {
  console.error('Missing LEARN_SANDBOX_STAGING_DIR');
  process.exit(1);
}

const unitDir = path.join(staging, 'units', '01-cloud-security-foundations');
const lessonDir = path.join(unitDir, 'lessons', '06-notebook-generated-drill');
fs.mkdirSync(lessonDir, { recursive: true });

fs.writeFileSync(
  path.join(lessonDir, 'content.en.md'),
  '# Generated from Notebook\n\nReinforcing RBAC least privilege from your Source.\n',
  'utf8',
);
fs.writeFileSync(
  path.join(lessonDir, 'content.pt-br.md'),
  '# Gerado pelo Notebook\n\nReforçando RBAC de menor privilégio a partir do seu Source.\n',
  'utf8',
);
fs.writeFileSync(
  path.join(lessonDir, 'lesson.yaml'),
  `id: 06-notebook-generated-drill
unitId: 01-cloud-security-foundations
trackId: azure
kind: lesson
exerciseKind: scenario
title: { en: "Notebook Drill: RBAC Scope", pt-br: "Drill do Notebook: Escopo RBAC" }
summary: { en: "Generated from Notebook Sources", pt-br: "Gerado dos Sources do Notebook" }
estimatedMinutes: 6
docLinks:
  - title: { en: "Azure RBAC", pt-br: "Azure RBAC" }
    url: https://learn.microsoft.com/en-us/azure/role-based-access-control/overview
scenario:
  questions:
    - id: q-e2e-rbac
      prompt: { en: "Which role reads blobs?", pt-br: "Qual role lê blobs?" }
      options:
        - id: reader
          label: { en: "Storage Blob Data Reader", pt-br: "Storage Blob Data Reader" }
        - id: owner
          label: { en: "Owner", pt-br: "Owner" }
      correctOptionId: reader
      explanation: { en: "Least privilege data role.", pt-br: "Role de dados de menor privilégio." }
      conceptTag: rbac-least-privilege
`,
  'utf8',
);

const unitYamlPath = path.join(unitDir, 'unit.yaml');
const existingUnitYaml = fs.readFileSync(unitYamlPath, 'utf8');
const appendedLesson = `  - id: 06-notebook-generated-drill
    order: 7
    kind: lesson
    exerciseKind: scenario
    estimatedMinutes: 6
    title: { en: "Notebook Drill: RBAC Scope", pt-br: "Drill do Notebook: Escopo RBAC" }
    summary: { en: "Generated from Notebook Sources", pt-br: "Gerado dos Sources do Notebook" }
    docUrls: ["https://learn.microsoft.com/en-us/azure/role-based-access-control/overview"]
    sourceIds: []
`;

const checkpointMarker = '\ncheckpoint:';
const updatedUnitYaml = existingUnitYaml.includes(checkpointMarker)
  ? existingUnitYaml.replace(checkpointMarker, `\n${appendedLesson}checkpoint:`)
  : `${existingUnitYaml}\n${appendedLesson}`;
fs.writeFileSync(unitYamlPath, updatedUnitYaml, 'utf8');

console.log(JSON.stringify({ event: 'init', init: { model: 'fake-agy' } }));
console.log(
  JSON.stringify({
    event: 'step_update',
    step_update: { step_type: 'agent_response', state: 'DONE', text_delta: 'Authored 06-notebook-generated-drill' },
  }),
);
console.log(JSON.stringify({ event: 'result', result: { status: 'SUCCESS', duration_seconds: 0.2 } }));
