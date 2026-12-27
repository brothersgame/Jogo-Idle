// Esqueleto de servidor base (HTTP) preparado para multiplayer futuro.
// Uso: npm run server  ->  http://localhost:3001/health
import http from 'node:http';

const PORT = process.env.PORT || 3001;
const players = new Map();

const server = http.createServer((req, res) => {
  if (req.url === '/health') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ status: 'ok', onlinePlayers: players.size }));
    return;
  }
  res.writeHead(404, { 'Content-Type': 'text/plain' });
  res.end('Not found');
});

server.listen(PORT, () => {
  console.log(`[Idle RPG Novo] Servidor base ativo na porta ${PORT}`);
});
