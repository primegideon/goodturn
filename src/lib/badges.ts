export interface BadgeStatsInput {
  helpsCompleted: number;
  handoffsCompleted: number;
  urgentHelpsCompleted?: number;
  streakDays?: number;
  isSandbox: boolean;
}

export interface CampusBadge {
  id: string;
  name: string;
  description: string;
  imageSrc: string;
  earned: boolean;
  progressLabel: string;
}

export function evaluateCampusBadges(input: BadgeStatsInput): CampusBadge[] {
  const helps = Math.max(0, input.helpsCompleted);
  const handoffs = Math.max(0, input.handoffsCompleted);
  const urgentHelps = Math.max(0, input.urgentHelpsCompleted ?? 0);
  const streak = Math.max(0, input.streakDays ?? 0);
  const verifiedCampus = !input.isSandbox;

  const firstTurnEarned = helps >= 1;
  const fastResponderEarned = urgentHelps >= 1 || helps >= 2;
  const streakKeeperEarned = streak >= 3 || handoffs >= 3;
  const campusPillarEarned = helps >= 5;

  return [
    {
      id: "first-turn",
      name: "First GoodTurn",
      description: "Completed a first campus favor for a classmate.",
      imageSrc: "/assets/badges/badge_first_turn.jpg",
      earned: firstTurnEarned,
      progressLabel: firstTurnEarned
        ? "Unlocked"
        : "Complete 1 favor for a peer",
    },
    {
      id: "fast-responder",
      name: "Quick Responder",
      description: "Stepped in fast when a classmate needed urgent help.",
      imageSrc: "/assets/badges/badge_fast_responder.jpg",
      earned: fastResponderEarned,
      progressLabel: fastResponderEarned
        ? "Unlocked"
        : `${Math.min(helps, 2)}/2 helps or 1 urgent assist`,
    },
    {
      id: "streak-keeper",
      name: "Streak Keeper",
      description: "Kept showing up with consistent campus reliability.",
      imageSrc: "/assets/badges/badge_streak_keeper.jpg",
      earned: streakKeeperEarned,
      progressLabel: streakKeeperEarned
        ? "Unlocked"
        : `${Math.min(Math.max(streak, handoffs), 3)}/3 active days or handoffs`,
    },
    {
      id: "verified-peer",
      name: "Verified Peer",
      description: "Joined with a verified university campus email.",
      imageSrc: "/assets/badges/badge_verified_peer.jpg",
      earned: verifiedCampus,
      progressLabel: verifiedCampus
        ? "Verified campus"
        : "Verify a school email to unlock",
    },
    {
      id: "campus-pillar",
      name: "Campus Pillar",
      description: "Helped 5 or more classmates across campus.",
      imageSrc: "/assets/badges/badge_campus_pillar.jpg",
      earned: campusPillarEarned,
      progressLabel: campusPillarEarned
        ? "Unlocked"
        : `${Math.min(helps, 5)}/5 classmates helped`,
    },
  ];
}
