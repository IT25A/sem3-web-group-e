// attach.ts hängt den Socket.IO-Server an einen bestehenden HTTP-Server.
// So laufen Webseite und Game-Server im selben Prozess und auf demselben Port.

import type { Server as HttpServer } from 'node:http';
import type { Http2SecureServer } from 'node:http2';
import { Server } from "express";
import type { ClientToServerEvents, ServerToClientEvents } from '../../shared/events.ts';

export function attachServer(httpServer: HttpServer | Http2SecureServer) {
	const server = new Server<ClientToServerEvents, ServerToClientEvents>(httpServer);
	server.listen(3000);
	return server;
}
