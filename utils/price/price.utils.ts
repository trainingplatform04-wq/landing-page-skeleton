import { BUSINESS_CURRENCY } from '~/constants/price.constants'

/**
 * A price in the business currency for `locale`: `45,00 €` / `€45.00`. Spaces are plain (ICU emits
 * a no-break space that differs between Node and browsers: hydration-safe output).
 */
export function formatPrice(amount: number, locale: string): string {
  return new Intl.NumberFormat(locale, { style: 'currency', currency: BUSINESS_CURRENCY })
    .format(amount)
    .replace(/\p{Zs}/gu, ' ')
}
