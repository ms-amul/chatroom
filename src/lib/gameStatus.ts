import type { ChatGameState } from './games';

export function isGameFinished(game?: ChatGameState | null): boolean {
  if (!game || !game.kind) return true;
  if (game.kind === 'dice' || game.kind === 'coin') return true;
  if (game.kind === 'tictactoe' || game.kind === 'bingo' || game.kind === 'memory' || game.kind === 'connect4') {
    return Boolean(game.winnerId || game.draw);
  }
  if (game.kind === 'rps' || game.kind === 'twotruths' || game.kind === 'blackjack' || game.kind === 'reverseaudio') {
    return Boolean(game.revealed);
  }
  if (game.kind === 'scramble' || game.kind === 'uno' || game.kind === 'ludo' || game.kind === 'checkers') {
    return Boolean(game.winnerId);
  }
  return false;
}
