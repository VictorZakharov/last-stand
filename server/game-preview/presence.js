// njs, shared by this preview's nginx workers. A visible game refreshes one random browser id
// per minute. Two missed beats expire it. The home page only reads the number.
function online(r) {
    const players = ngx.shared.players;
    if (r.method === 'GET') {
        r.return(200, JSON.stringify({ online: players.size() }));
        return;
    }
    if (r.method !== 'POST') return r.return(405);
    if (r.headersIn.Origin !== 'https://' + r.variables.host) return r.return(403);
    const id = r.requestText;
    if (!id || !/^[\w-]{22}$/.test(id)) return r.return(400);
    players.set(id, '1');
    r.return(204);
}

export default { online };
