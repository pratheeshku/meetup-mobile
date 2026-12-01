/**
 * One row of a list that holds games and tournaments (DES-MEETUP-ADDENDUM-priority-changes-nov30 v1.3 AD-13,
 * AD-16): a game row is the Games list game card, a tournament row the Tournaments list card. With `showKind` each
 * row carries its Game or Tournament badge. An unanswered tournament invitation carries the Invited chip, as a game
 * does. No Join or Register button: a tap opens the game or tournament page, where the actions are.
 */
import React from 'react';

import type { ListItem } from '../../api/home';
import { getGameBadge } from '../../utils/gameLists';
import { GameStatusBadge, ItemKindBadge, UnifiedGameCard, UnifiedTournamentCard } from './UnifiedCard';

export default function ListItemCard({
  item,
  userId,
  showKind,
  showStatus = false,
  perfScreen,
  onOpenGame,
  onOpenTournament,
}: {
  item: ListItem;
  userId: string | undefined;
  showKind: boolean;
  /** Game rows also show their display-status pill (Games list). */
  showStatus?: boolean;
  perfScreen?: string;
  onOpenGame: (eventId: string) => void;
  onOpenTournament: (tournamentId: string) => void;
}): React.JSX.Element {
  if (item.kind === 'tournament') {
    const leading =
      showKind || item.isInvited ? (
        <>
          {showKind ? <ItemKindBadge kind="tournament" /> : null}
          {item.isInvited ? <GameStatusBadge badge="Invited" /> : null}
        </>
      ) : undefined;
    return (
      <UnifiedTournamentCard
        tournament={item.tournament}
        leadingBadges={leading}
        onPress={() => onOpenTournament(item.id)}
      />
    );
  }
  const role = getGameBadge(item.event, userId);
  const badge = (
    <>
      {showKind ? <ItemKindBadge kind="game" /> : null}
      {role ? <GameStatusBadge badge={role} /> : null}
    </>
  );
  return (
    <UnifiedGameCard
      event={item.event}
      badge={badge}
      perfScreen={perfScreen}
      showStatus={showStatus}
      onPress={() => onOpenGame(item.id)}
    />
  );
}
