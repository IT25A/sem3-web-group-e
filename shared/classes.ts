// Maximale Anzahl Schüler pro Klasse
export const MAX_CLASS_SIZE = 30;

// Informationen über einen einzelnen Spieler
export interface Schueler {
    id: string;
    vorname: string;
    nachname: string;
    isHost: boolean;
    isConnected: boolean;
    // Farbe des Spieler-Chips (aus PLAYER_COLORS)
    color: string;
}

// Spieler im Spiel (mit Game-Daten)
export interface GamePlayer {
    id: string;
    name: string;
    roundsWon: number;
    votesTotal: number;
    votes: number;
}

// Eine Chat-Nachricht
export interface ChatMessage {
    id: string;
    playerId: string;
    playerName: string;
    message: string;
    timestamp: number;
}

// Spielzustand
export interface GameState {
    phase: GamePhase;
    round: number;
    totalRounds: number;
    question: string;
    players: GamePlayer[];
    voterIndex: number;
    voterId: string;
    votedPlayerIds: string[];
}

// Informationen über einen gesamten Raum
export interface Room {
    id: string;
    code: string;
    hostId: string;
    players: RoomPlayer[];
    status: RoomStatus;
    createdAt: number;
}