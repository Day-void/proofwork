export function messagePairKey(kind, referenceId, firstId, secondId) {
  const [first, second] = [firstId, secondId].sort();
  return JSON.stringify([kind, referenceId ?? null, first, second]);
}

export function canStartPeerConversation(firstRole, secondRole, firstOptedIn, secondOptedIn) {
  return firstRole === "learner" && secondRole === "learner" && firstOptedIn === true && secondOptedIn === true;
}

export function canAccessConversation(participantIds, actorId, blocked) {
  return participantIds.length === 2 && participantIds.includes(actorId) && !blocked;
}

export function isMessageRateLimited(recentMessageCount) {
  return recentMessageCount >= 60;
}
