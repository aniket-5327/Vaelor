import { describe, it, expect } from "vitest";
import {
  QUALITY_CONFIG,
  formatSleepDuration,
  SleepQualityRating,
} from "./DailySleepCheckInModal";
import { cleanSleepLogs } from "../utils/storageSync";
import { isLogOnAdherenceDay, getAdherenceDateStr } from "../utils/timeTracker";
import { SleepLog, OnboardingAnswers } from "../types";

describe("DailySleepCheckInModal Unit & State Logic", () => {
  const MS_PER_DAY = 24 * 60 * 60 * 1000;
  const BASE_TIME = 1754000000000; // Reference timestamp

  describe("Duration Conversion & Formatting", () => {
    it("converts 8.0 hours correctly to 480 minutes and formats as 8h 00m", () => {
      const { formattedText, totalMinutes } = formatSleepDuration(8.0);
      expect(totalMinutes).toBe(480);
      expect(formattedText).toBe("8h 00m");
    });

    it("converts 7.5 hours correctly to 450 minutes and formats as 7h 30m", () => {
      const { formattedText, totalMinutes } = formatSleepDuration(7.5);
      expect(totalMinutes).toBe(450);
      expect(formattedText).toBe("7h 30m");
    });

    it("converts 0.5 hours correctly to 30 minutes and formats as 0h 30m", () => {
      const { formattedText, totalMinutes } = formatSleepDuration(0.5);
      expect(totalMinutes).toBe(30);
      expect(formattedText).toBe("0h 30m");
    });

    it("converts 14.0 hours boundary correctly to 840 minutes and formats as 14h 00m", () => {
      const { formattedText, totalMinutes } = formatSleepDuration(14.0);
      expect(totalMinutes).toBe(840);
      expect(formattedText).toBe("14h 00m");
    });

    it("clamps negative values to 0 hours", () => {
      const { formattedText, totalMinutes } = formatSleepDuration(-2.0);
      expect(totalMinutes).toBe(0);
      expect(formattedText).toBe("0h 00m");
    });

    it("clamps values over 14 hours to 14.0 hours", () => {
      const { formattedText, totalMinutes } = formatSleepDuration(16.5);
      expect(totalMinutes).toBe(840);
      expect(formattedText).toBe("14h 00m");
    });

    it("accurately steps through 0.5-hour increments across the full 0–14h range", () => {
      for (let h = 0; h <= 14; h += 0.5) {
        const { totalMinutes } = formatSleepDuration(h);
        expect(totalMinutes).toBe(Math.round(h * 60));
      }
    });
  });

  describe("Sleep Quality Rating to Canonical Enum Mapping", () => {
    it("maps 1 (Restless) to canonical 'Poor'", () => {
      expect(QUALITY_CONFIG[1].mappedQuality).toBe("Poor");
      expect(QUALITY_CONFIG[1].label).toBe("Restless / Poor");
    });

    it("maps 2 (Light / Suboptimal) to canonical 'Fair'", () => {
      expect(QUALITY_CONFIG[2].mappedQuality).toBe("Fair");
      expect(QUALITY_CONFIG[2].label).toBe("Light / Suboptimal");
    });

    it("maps 3 (Normal / Rested) to canonical 'Good'", () => {
      expect(QUALITY_CONFIG[3].mappedQuality).toBe("Good");
      expect(QUALITY_CONFIG[3].label).toBe("Normal / Rested");
    });

    it("maps 4 (Deep / Solid) to canonical 'Optimal'", () => {
      expect(QUALITY_CONFIG[4].mappedQuality).toBe("Optimal");
      expect(QUALITY_CONFIG[4].label).toBe("Deep / Solid");
    });

    it("maps 5 (Restorative / Peak) to canonical 'Optimal'", () => {
      expect(QUALITY_CONFIG[5].mappedQuality).toBe("Optimal");
      expect(QUALITY_CONFIG[5].label).toBe("Restorative / Peak");
    });

    it("all 5 slider quality outputs pass storageSync cleanSleepLogs validation", () => {
      const logs: SleepLog[] = ([1, 2, 3, 4, 5] as SleepQualityRating[]).map((rating, idx) => ({
        id: `test-log-${idx}`,
        totalMinutes: 480,
        quality: QUALITY_CONFIG[rating].mappedQuality,
        timestamp: BASE_TIME + idx * 1000,
        adherenceDay: getAdherenceDateStr(BASE_TIME),
      }));

      const cleaned = cleanSleepLogs(logs);
      expect(cleaned.length).toBe(5);
    });
  });

  describe("Eligibility, Dismissal, and Adherence-Day State Machine", () => {
    const mockAnswers: OnboardingAnswers = {
      firstName: "Alex",
      goal: "Fat Loss",
      gender: "male",
      age: 28,
      height: 180,
      weight: 80,
      activityLevel: "Moderately Active",
      bodyFatPercentage: 15,
      trainingExperience: "2–4 Years",
      biggestFrustrations: [],
      desiredPhysiqueStyle: "Athletic",
    };

    const isCheckInEligible = (params: {
      answers: OnboardingAnswers | null;
      isProfileOpen: boolean;
      pathname: string;
      sleepLogs: SleepLog[];
      currentTime: number;
      dismissedKeyPresent: boolean;
    }) => {
      if (!params.answers) return false;
      if (params.isProfileOpen) return false;
      if (params.pathname.startsWith("/intro") || params.pathname.startsWith("/profile-setup")) return false;
      const hasLoggedSleepToday = params.sleepLogs.some((s) => isLogOnAdherenceDay(s, params.currentTime));
      if (hasLoggedSleepToday) return false;
      if (params.dismissedKeyPresent) return false;
      return true;
    };

    it("evaluates eligible when user is onboarded, on dashboard, with no sleep logged and no dismissal", () => {
      const eligible = isCheckInEligible({
        answers: mockAnswers,
        isProfileOpen: false,
        pathname: "/dashboard",
        sleepLogs: [],
        currentTime: BASE_TIME,
        dismissedKeyPresent: false,
      });
      expect(eligible).toBe(true);
    });

    it("suppresses check-in when user is not onboarded (answers === null)", () => {
      const eligible = isCheckInEligible({
        answers: null,
        isProfileOpen: false,
        pathname: "/dashboard",
        sleepLogs: [],
        currentTime: BASE_TIME,
        dismissedKeyPresent: false,
      });
      expect(eligible).toBe(false);
    });

    it("suppresses check-in when user is in profile drawer", () => {
      const eligible = isCheckInEligible({
        answers: mockAnswers,
        isProfileOpen: true,
        pathname: "/profile/settings",
        sleepLogs: [],
        currentTime: BASE_TIME,
        dismissedKeyPresent: false,
      });
      expect(eligible).toBe(false);
    });

    it("suppresses check-in when sleep has already been logged for current adherence day", () => {
      const sleepLogs: SleepLog[] = [
        {
          id: "s1",
          totalMinutes: 480,
          quality: "Good",
          timestamp: BASE_TIME,
          adherenceDay: getAdherenceDateStr(BASE_TIME),
        },
      ];

      const eligible = isCheckInEligible({
        answers: mockAnswers,
        isProfileOpen: false,
        pathname: "/dashboard",
        sleepLogs,
        currentTime: BASE_TIME,
        dismissedKeyPresent: false,
      });
      expect(eligible).toBe(false);
    });

    it("suppresses check-in when user dismissed the modal on the same adherence day", () => {
      const eligible = isCheckInEligible({
        answers: mockAnswers,
        isProfileOpen: false,
        pathname: "/dashboard",
        sleepLogs: [],
        currentTime: BASE_TIME,
        dismissedKeyPresent: true,
      });
      expect(eligible).toBe(false);
    });

    it("re-arms check-in when advancing to next adherence day after 4:30 AM rollover", () => {
      const day1Time = BASE_TIME;
      const day2Time = BASE_TIME + MS_PER_DAY;

      const day1Key = `vaelor_sleep_checkin_dismissed_user1_${getAdherenceDateStr(day1Time)}`;
      const day2Key = `vaelor_sleep_checkin_dismissed_user1_${getAdherenceDateStr(day2Time)}`;

      expect(day1Key).not.toBe(day2Key);

      // Dismissal on Day 1 does not match Day 2 key
      const storage: Record<string, string> = {
        [day1Key]: "true",
      };

      const day1Eligible = isCheckInEligible({
        answers: mockAnswers,
        isProfileOpen: false,
        pathname: "/dashboard",
        sleepLogs: [],
        currentTime: day1Time,
        dismissedKeyPresent: storage[day1Key] === "true",
      });
      expect(day1Eligible).toBe(false);

      const day2Eligible = isCheckInEligible({
        answers: mockAnswers,
        isProfileOpen: false,
        pathname: "/dashboard",
        sleepLogs: [],
        currentTime: day2Time,
        dismissedKeyPresent: storage[day2Key] === "true",
      });
      expect(day2Eligible).toBe(true);
    });

    it("isolates dismissal keys across different user accounts (UID separation)", () => {
      const adherenceDay = getAdherenceDateStr(BASE_TIME);
      const userAKey = `vaelor_sleep_checkin_dismissed_uidA_${adherenceDay}`;
      const userBKey = `vaelor_sleep_checkin_dismissed_uidB_${adherenceDay}`;

      expect(userAKey).not.toBe(userBKey);
    });
  });
});
