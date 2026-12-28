import type { CareerSave } from './careerTypes';

const INBOX_CAP = 30;

export function pushCareerEmail(
  save: CareerSave,
  email: { from: string; subject: string; body: string; rewardGold?: number; rewardBoosters?: number },
  now: Date,
): CareerSave {
  const inbox = save.inbox ?? [];
  // A full inbox keeps the same length, so its size alone would repeat ids.
  let serial = inbox.length;
  while (inbox.some((m) => m.id === `mail-${now.getTime()}-${save.played}-${serial}`)) serial += 1;
  const entry = {
    id: `mail-${now.getTime()}-${save.played}-${serial}`,
    from: email.from,
    subject: email.subject,
    body: email.body,
    at: now.toISOString(),
    rewardGold: email.rewardGold,
    rewardBoosters: email.rewardBoosters,
  };
  // Old mail makes room for new mail, but a prize is never thrown away.
  const kept = [entry, ...inbox].filter(
    (mail, i) => i < INBOX_CAP || isCareerEmailClaimable(mail)
  );
  return { ...save, inbox: kept };
}

type CareerEmail = NonNullable<CareerSave['inbox']>[number];

export function isCareerEmailClaimable(mail: CareerEmail): boolean {
  return (
    !mail.claimed &&
    Boolean(mail.rewardGold || mail.rewardBooster || mail.rewardBoosters)
  );
}

/** Opening the inbox marks plain messages as read; prizes wait for the claim. */
export function markCareerInboxRead(save: CareerSave): CareerSave {
  return {
    ...save,
    inbox: (save.inbox ?? []).map((m) => (isCareerEmailClaimable(m) ? m : { ...m, read: true })),
  };
}

/** Marks an email read and claims its reward (gold/booster credit). */
export function claimCareerEmailReward(save: CareerSave, emailId: string): CareerSave {
  const inbox = save.inbox ?? [];
  const mail = inbox.find((m) => m.id === emailId);
  if (!mail || mail.claimed) return save;
  const nextInbox = inbox.map((m) =>
    m.id === emailId ? { ...m, read: true, claimed: true } : m,
  );
  return {
    ...save,
    inbox: nextInbox,
    gold: save.gold + (mail.rewardGold ?? 0),
    freeBoosterCredits:
      (save.freeBoosterCredits ?? 0) +
      (mail.rewardBoosters ?? (mail.rewardBooster ? 1 : 0)),
  };
}
