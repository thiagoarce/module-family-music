// A paired device selects an existing TV control. No URLs or document text.
const ops = new Set(['previous','next','pageBack','pageNext','focus','full','play','pause','stop','retry','back']);
const validSession = s => typeof s === 'string' && /^[0-9a-f]{48}$/.test(s);
const validRef = s => typeof s === 'string' && s.length <= 48 &&
  /^(?:[123] )?[A-Za-zÀ-ÿ ]+ \d{1,3}(?::\d{1,3}(?:-\d{1,3})?)?$/.test(s);
const count = n => Number.isInteger(n) && n > 0 && n <= 10000 ? n : 0;

export function readerCommand(v) {
  if (!v || !validSession(v.session)) return null;
  const value = {session:v.session, op:v.op};
  if (v.op === 'verse') {
    if (!Number.isInteger(v.index) || v.index < 0 || v.index >= 24) return null;
    value.index = v.index;
  } else if (!ops.has(v.op)) return null;
  return {action:'reader', value};
}

export function readerState(s) {
  if (!s || !validSession(s.session) || !['daily','midweek','watchtower','congregation','lesson'].includes(s.kind)) return null;
  const refs = Array.isArray(s.refs) ? s.refs.slice(0,24) : [];
  return {
    session:s.session, kind:s.kind, position:count(s.position), total:count(s.total),
    first:count(s.first), last:count(s.last), page:count(s.page), pages:count(s.pages),
    refs:refs.every(validRef) ? [...refs] : [], verse:validRef(s.verse) ? s.verse : '',
    ops:Array.isArray(s.ops) ? [...ops].filter(op=>s.ops.includes(op)) : [],
    phase:['playing','paused','loading','blocked','untimed'].includes(s.phase) ? s.phase : ''
  };
}
