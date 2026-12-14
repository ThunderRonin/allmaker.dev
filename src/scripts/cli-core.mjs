export function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (character) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  })[character]);
}

export function safeHref(value) {
  const href = String(value ?? '').trim();
  if (!href || /[\u0000-\u0020\\]/.test(href)) return '#';
  if (href.startsWith('/') && !href.startsWith('//')) return href;
  try {
    const url = new URL(href);
    return ['https:', 'http:', 'mailto:'].includes(url.protocol) ? href : '#';
  } catch {
    return '#';
  }
}

export function autocomplete(value, commands) {
  const prefix = String(value).trim().toLocaleLowerCase('en-US');
  if (!prefix || /\s/.test(prefix)) return null;
  const matches = commands.filter((command) => command.startsWith(prefix));
  return matches.length === 1 && matches[0] !== prefix ? matches[0] : null;
}

export function resolveCommand(value, commands) {
  const command = String(value).trim().toLocaleLowerCase('en-US');
  return commands.includes(command) ? command : null;
}

export function aboutText(profile) {
  return [profile.name, profile.handle, profile.headline, profile.experienceLabel, profile.location, profile.summary]
    .filter(Boolean)
    .join(' · ');
}

export class CommandHistory {
  entries = [];
  index = 0;
  draft = '';

  add(value) {
    const command = String(value).trim();
    if (!command) return;
    this.entries.push(command);
    this.index = this.entries.length;
    this.draft = '';
  }

  previous(currentValue = '') {
    if (this.entries.length === 0) return null;
    if (this.index === this.entries.length) this.draft = currentValue;
    if (this.index === 0) return null;
    this.index -= 1;
    return this.entries[this.index];
  }

  next() {
    if (this.index >= this.entries.length) return null;
    this.index += 1;
    return this.index === this.entries.length ? this.draft : this.entries[this.index];
  }
}
