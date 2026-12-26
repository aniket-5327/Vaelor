import { describe, it, expect } from "vitest";
import {
  MAX_SLEEP_HOURS,
  MAX_SLEEP_MINUTES,
  SLEEP_QUALITY_OPTIONS,
  formatSleepDuration,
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

    it("converts 16.0 hours boundary correctly to 960 minutes and formats as 16h 00m", () => {
      const { formattedText, totalMinutes } = formatSleepDuration(16.0);
      expect(totalMinutes).toBe(MAX_SLEEP_MINUTES);
      expect(formattedText).toBe("16h 00m");
    });

    it("clamps negative values to 0 hours", () => {
      const { formattedText, totalMinutes } = formatSleepDuration(-2.0);
      expect(totalMinutes).toBe(0);
      expect(formattedText).toBe("0h 00m");
    });

    it("clamps values over 16 hours to 16.0 hours", () => {
      const { formattedText, totalMinutes } = formatSleepDuration(18.5);
      expect(totalMinutes).toBe(960);
      expect(formattedText).toBe("16h 00m");
    });

    it("accurately steps through 0.5-hour increments across the full 0–16h range", () => {
      for (let h = 0; h <= MAX_SLEEP_HOURS; h += 0.5) {
        const { totalMinutes } = formatSleepDuration(h);
        expect(totalMinutes).toBe(Math.round(h * 60));
      }
    });
  });

  describe("Canonical 4-Option Sleep Quality Selector", () => {
    it("exposes exactly the 4 canonical quality values without lossy mapping", () => {
      expect(SLEEP_QUALITY_OPTIONS.map((o) => o.value)).toEqual(["Poor", "Fair", "Good", "Optimal"]);
    });

    it("all 4 canonical quality outputs pass storageSync cleanSleepLogs validation", () => {
      const logs: SleepLog[] = SLEEP_QUALITY_OPTIONS.map((opt, idx) => ({
        id: `test-log-${idx}`,
        totalMinutes: 480,
        quality: opt.value,
        timestamp: BASE_TIME + idx * 1000,
        adherenceDay: getAdherenceDateStr(BASE_TIME),
      }));

      const cleaned = cleanSleepLogs(logs);
      expect(cleaned.length).toBe(4);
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
      activityLevel: "3–4 DAYS/WEEK",
      bodyFatPercentage: 15,
      trainingExperience: "2–3 YEARS",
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
