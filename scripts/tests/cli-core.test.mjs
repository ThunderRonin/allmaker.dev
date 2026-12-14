import test from 'node:test';
import assert from 'node:assert/strict';
import { autocomplete, CommandHistory, escapeHtml, resolveCommand, safeHref } from '../../src/scripts/cli-core.mjs';

const commands = ['help', 'about', 'projects', 'petaproc'];

test('HTML output escapes every user-controlled delimiter', () => {
  assert.equal(escapeHtml(`<img src=x onerror='x'>&"`), '&lt;img src=x onerror=&#39;x&#39;&gt;&amp;&quot;');
});

test('unknown commands cannot resolve inherited object properties', () => {
  for (const value of ['constructor', 'toString', '__proto__', 'hasOwnProperty', 'valueOf']) {
    assert.equal(resolveCommand(value, commands), null);
  }
  assert.equal(resolveCommand(' PETAPROC ', commands), 'petaproc');
});

test('autocomplete only accepts one command and leaves ambiguous or argument text alone', () => {
  assert.equal(autocomplete('pet', commands), 'petaproc');
  assert.equal(autocomplete('p', commands), null);
  assert.equal(autocomplete('help', commands), null, 'Tab should leave focus on an already complete command');
  assert.equal(autocomplete('projects extra', commands), null);
  assert.equal(autocomplete('', commands), null);
});

test('history respects both ends and restores the draft after moving down', () => {
  const history = new CommandHistory();
  assert.equal(history.previous('draft'), null);
  history.add('help');
  history.add('projects');
  assert.equal(history.previous('draft'), 'projects');
  assert.equal(history.previous('projects'), 'help');
  assert.equal(history.previous('help'), null);
  assert.equal(history.next(), 'projects');
  assert.equal(history.next(), 'draft');
  assert.equal(history.next(), null);
});

test('history ignores empty submissions and a new submission resets navigation', () => {
  const history = new CommandHistory();
  history.add('   ');
  assert.equal(history.previous(), null);
  history.add('help');
  history.previous();
  history.add('date');
  assert.equal(history.previous(), 'date');
});

test('links reject executable and protocol-relative URLs', () => {
  assert.equal(safeHref('javascript:alert(1)'), '#');
  assert.equal(safeHref('//example.com/path'), '#');
  assert.equal(safeHref('https://example.com/path'), 'https://example.com/path');
  assert.equal(safeHref('mailto:person@example.com'), 'mailto:person@example.com');
  assert.equal(safeHref('/work/kasb-platform'), '/work/kasb-platform');
});
