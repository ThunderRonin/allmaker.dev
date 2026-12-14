import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const content = JSON.parse(readFileSync(new URL('../../src/data/portfolio.json', import.meta.url), 'utf8'));

const uniqueSlugs = (records, label) => {
  const slugs = records.map((record) => record.slug);
  assert.equal(new Set(slugs).size, slugs.length, `${label} slugs must be unique`);
  for (const slug of slugs) assert.match(slug, /^[a-z0-9]+(?:-[a-z0-9]+)*$/, `${label} slug ${slug} must be route-safe`);
};

test('shared content has the fields required by the CLI and pages', () => {
  for (const field of ['name', 'handle', 'headline', 'summary', 'location', 'email', 'github', 'linkedin', 'telegram', 'experienceLabel']) {
    assert.equal(typeof content.profile[field], 'string', `profile.${field} must be a string`);
    assert.ok(content.profile[field].trim(), `profile.${field} must not be empty`);
  }
  assert.ok(content.projects.length >= 2, 'featured case studies should exist');
  assert.ok(content.projects.some((project) => project.slug === 'kasb-platform' && project.featured));
  assert.ok(content.projects.some((project) => project.slug === 'petaproc' && project.featured));
  assert.ok(content.projects.some((project) => !project.featured), 'personal project command needs at least one project');
  for (const project of content.projects) {
    assert.ok(project.name && project.summary, `${project.slug} needs a name and summary`);
    assert.ok(Array.isArray(project.stack), `${project.slug} stack must be an array`);
    assert.ok(Array.isArray(project.links), `${project.slug} links must be an array`);
    for (const link of project.links) assert.match(link.url, /^https:\/\//, `${project.slug} outbound links must use HTTPS`);
  }
  assert.ok(Array.isArray(content.experience) && content.experience.length > 0);
  assert.ok(Array.isArray(content.services) && content.services.length > 0);
  assert.ok(Array.isArray(content.testimonials));
});

test('project, note, and cross-reference routes are unique and resolve to content', () => {
  uniqueSlugs(content.projects, 'project');
  uniqueSlugs(content.notes, 'note');
  const projectSlugs = new Set(content.projects.map((project) => project.slug));
  for (const note of content.notes) {
    assert.ok(note.title && note.description, `${note.slug} needs a title and description`);
    if (note.relatedProject) assert.ok(projectSlugs.has(note.relatedProject), `${note.slug} refers to an unknown project`);
  }
  for (const experience of content.experience) {
    if (experience.href?.startsWith('/')) {
      assert.ok(experience.href.startsWith('/work/'), `unexpected internal experience route ${experience.href}`);
      assert.ok(projectSlugs.has(experience.href.slice('/work/'.length)), `${experience.href} has no project record`);
    }
  }
});

test('project and experience dates are valid, ordered, and free of non-date periods', () => {
  const isoMonth = /^\d{4}-(0[1-9]|1[0-2])$/;
  for (const [label, records] of [['project', content.projects], ['experience', content.experience]]) {
    for (const item of records) {
      const name = item.slug ?? item.organization;
      assert.ok(item.start === null || isoMonth.test(item.start), `${label} ${name} start date must be YYYY-MM`);
      assert.ok(item.end === null || isoMonth.test(item.end), `${label} ${name} end date must be YYYY-MM`);
      if (item.start && item.end) assert.ok(item.end >= item.start, `${label} ${name} ends before it starts`);
      assert.ok(!('period' in item), `${label} ${name} should use start/end dates, not period`);
    }
  }
  for (const note of content.notes) {
    assert.match(note.publishedAt, /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:Z|[+-]\d{2}:\d{2})$/, `${note.slug} needs a timezone-aware publishedAt`);
    assert.ok(!Number.isNaN(Date.parse(note.publishedAt)), `${note.slug} publishedAt must parse`);
  }
});
