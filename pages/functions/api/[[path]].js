// Same-origin multiplayer API: hand the request (including WebSocket upgrades) to the game Worker.
export function onRequest({ request, env }) {
  return env.GAME.fetch(request);
}
