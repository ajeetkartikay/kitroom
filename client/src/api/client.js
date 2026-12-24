export class ApiError extends Error {
  constructor(status, { code, message, details = [] } = {}) {
    super(message ?? 'The server did not respond properly. Please try again.');
    this.status = status;
    this.code = code;
    this.fields = Object.fromEntries(details.map((d) => [d.field, d.message]));
  }
}

/** Makes the call and turns every failure into an ApiError. The caller reads the answer. */
async function call(method, path, body) {
  let res;
  try {
    res = await fetch(`/api${path}`, {
      method,
      headers: body ? { 'Content-Type': 'application/json' } : undefined,
      body: body && JSON.stringify(body),
    });
  } catch {
    throw new ApiError(0, { message: 'Cannot reach the server. Check your connection.' });
  }
  if (!res.ok) throw new ApiError(res.status, (await readJson(res)).error);
  return res;
}

const readJson = (res) => res.json().catch(() => ({}));

async function send(method, path, body) {
  const res = await call(method, path, body);
  return res.status === 204 ? null : readJson(res);
}

/** Builds a query string and leaves out empty values. */
export const toQuery = (params) =>
  new URLSearchParams(Object.entries(params).filter(([, v]) => v !== '' && v != null && v !== false)).toString();

export const api = {
  health: () => send('GET', '/health'),
  me: () => send('GET', '/auth/me'),
  login: (body) => send('POST', '/auth/login', body),
  register: (body) => send('POST', '/auth/register', body),
  verify: (body) => send('POST', '/auth/verify', body),
  logout: () => send('POST', '/auth/logout'),

  equipment: (params) => send('GET', `/equipment?${toQuery(params)}`),
  createEquipment: (body) => send('POST', '/equipment', body),
  updateEquipment: (id, body) => send('PATCH', `/equipment/${id}`, body),
  archiveEquipment: (id) => send('DELETE', `/equipment/${id}`),

  loans: (params) => send('GET', `/loans?${toQuery(params)}`),
  exportLoans: async (view) => (await call('GET', `/loans/export?${toQuery({ view })}`)).blob(),
  requestLoan: (body) => send('POST', '/loans', body),
  loanAction: (id, action, body = {}) => send('POST', `/loans/${id}/${action}`, body),

  applicants: () => send('GET', '/people/applicants'),
  answerApplicant: (id, answer) => send('POST', `/people/${id}/${answer}`),
  activity: (params) => send('GET', `/activity?${toQuery(params)}`),
  stats: () => send('GET', '/stats'),
};
