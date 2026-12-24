import type { Facility, PricingRule } from "@/types/domain";

export interface RateCalculationResult {
  effectiveHourlyRate: number;
  totalAmount: number;
  hourlyBreakdown: {
    hour: number;
    rate: number;
    ruleName: string;
  }[];
}

/**
 * Resolves the applicable hourly rate for a given facility, date, and hour
 * using active PricingRules ordered by highest priority first.
 */
export function resolveHourRate(
  facility: Pick<Facility, "id" | "base_hourly_rate">,
  rules: PricingRule[],
  dateStr: string,
  hour: number
): { rate: number; ruleName: string } {
  const [y, m, d] = dateStr.split("-").map(Number);
  const dayOfWeek =
    y && m && d ? new Date(Date.UTC(y, m - 1, d)).getUTCDay() : 0;
  const normalizedHour = ((hour % 24) + 24) % 24;

  const matching = rules
    .filter((r) => r.facility_id === facility.id && r.is_active)
    .filter((r) => {
      if (r.day_of_week && r.day_of_week.length > 0) {
        if (!r.day_of_week.includes(dayOfWeek)) return false;
      }
      if (r.start_hour !== null && r.end_hour !== null) {
        if (r.start_hour < r.end_hour) {
          if (normalizedHour < r.start_hour || normalizedHour >= r.end_hour) {
            return false;
          }
        } else {
          // Overnight window e.g. 20..2
          if (normalizedHour < r.start_hour && normalizedHour >= r.end_hour) {
            return false;
          }
        }
      }
      return true;
    })
    .sort((a, b) => b.priority - a.priority);

  if (matching.length > 0) {
    return {
      rate: Number(matching[0].hourly_rate),
      ruleName: matching[0].rule_name,
    };
  }

  return {
    rate: Number(facility.base_hourly_rate),
    ruleName: "Standard Hourly Rate",
  };
}

export function calculateBookingPrice(
  facility: Pick<Facility, "id" | "base_hourly_rate">,
  rules: PricingRule[],
  dateStr: string,
  startHour: number,
  durationHours: number
): RateCalculationResult {
  const hourlyBreakdown: RateCalculationResult["hourlyBreakdown"] = [];
  let totalAmount = 0;

  for (let offset = 0; offset < durationHours; offset++) {
    const h = startHour + offset;
    const { rate, ruleName } = resolveHourRate(facility, rules, dateStr, h);
    hourlyBreakdown.push({ hour: h, rate, ruleName });
    totalAmount += rate;
  }

  const effectiveHourlyRate =
    durationHours > 0
      ? Math.round((totalAmount / durationHours) * 100) / 100
      : Number(facility.base_hourly_rate);

  return {
    effectiveHourlyRate,
    totalAmount: Math.round(totalAmount * 100) / 100,
    hourlyBreakdown,
  };
}
