/** Toggle modules without removing their code. Set to true when ready to ship. */
export const VOTING_MODULE_ENABLED = false;

export const VOTING_MODULE_DISABLED_MESSAGE =
  'The Voting module is under development and is not available yet. Please check back in a future update.';

export function isVotingModuleEnabled(): boolean {
  return VOTING_MODULE_ENABLED;
}
