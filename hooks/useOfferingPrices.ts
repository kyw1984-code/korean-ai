import { useEffect, useState } from 'react';
import { getOfferings, initRevenueCat, PACKAGE_PRO_MONTHLY, PACKAGE_PRO_YEARLY, PACKAGE_AD_FREE } from '../services/revenuecatService';
import { Config } from '../constants/Config';

export interface OfferingPrices {
  monthly: string;
  yearly: string;
  adFree: string;
  /** Free-trial length in days on the yearly plan (0 = no trial configured). */
  yearlyTrialDays: number;
  monthlyTrialDays: number;
}

const UNIT_DAYS: Record<string, number> = { DAY: 1, WEEK: 7, MONTH: 30, YEAR: 365 };

const FALLBACK: OfferingPrices = {
  monthly: Config.proMonthlyPrice,
  yearly: Config.proYearlyPrice,
  adFree: Config.adFreePrice,
  yearlyTrialDays: 0,
  monthlyTrialDays: 0,
};

/**
 * Localized store prices (€/£/₩…) from RevenueCat, plus any free-trial intro offer.
 * Falls back to the USD constants when offerings can't be loaded.
 */
export function useOfferingPrices(): OfferingPrices {
  const [prices, setPrices] = useState<OfferingPrices>(FALLBACK);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      await initRevenueCat();
      const offering = await getOfferings();
      if (!offering || cancelled) return;
      const find = (id: string) => offering.availablePackages.find((p) => p.identifier === id)?.product;
      const trialDays = (id: string) => {
        const intro = find(id)?.introPrice;
        if (!intro || intro.price !== 0) return 0;
        return intro.periodNumberOfUnits * (UNIT_DAYS[intro.periodUnit] ?? 0);
      };
      setPrices({
        monthly: find(PACKAGE_PRO_MONTHLY)?.priceString ?? FALLBACK.monthly,
        yearly: find(PACKAGE_PRO_YEARLY)?.priceString ?? FALLBACK.yearly,
        adFree: find(PACKAGE_AD_FREE)?.priceString ?? FALLBACK.adFree,
        yearlyTrialDays: trialDays(PACKAGE_PRO_YEARLY),
        monthlyTrialDays: trialDays(PACKAGE_PRO_MONTHLY),
      });
    })();
    return () => { cancelled = true; };
  }, []);

  return prices;
}
