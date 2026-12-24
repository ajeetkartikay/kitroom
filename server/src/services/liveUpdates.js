/*
 * Pushes updates to open browsers with Server-Sent Events: one long HTTP response per browser
 * that the server writes to. Updates only travel from server to browser, so WebSockets are
 * not needed, and the browser reconnects by itself.
 */
const clients = new Set();
const HEARTBEAT_MS = 25_000;

export function subscribe(req, res) {
  res.writeHead(200, {
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache',
    'X-Accel-Buffering': 'no', // tells proxies such as nginx not to hold messages back
  });
  res.write(': connected\n\n');

  const client = { res, userId: req.user.id, role: req.user.role };
  clients.add(client);
  // Hosts often close a silent connection. A comment line keeps it open.
  const heartbeat = setInterval(() => res.write(': still here\n\n'), HEARTBEAT_MS);
  res.on('close', () => {
    clearInterval(heartbeat);
    clients.delete(client);
  });
}

/**
 * Tells every browser that something changed. It carries no data: each browser asks the
 * normal API again, so the usual permission checks decide what each person sees.
 * `notice` is a short message for all managers or for one person. With `account` it also asks
 * that person's browser to load who they are again, for example after becoming a manager.
 */
export function announce(notice) {
  for (const { res, userId, role } of clients) {
    res.write('event: change\ndata: {}\n\n');
    if (notice && (notice.to === userId || notice.to === role)) {
      res.write(`event: notice\ndata: ${JSON.stringify({ message: notice.message })}\n\n`);
      if (notice.account) res.write('event: account\ndata: {}\n\n');
    }
  }
}
