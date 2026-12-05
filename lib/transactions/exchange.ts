import { Money } from "@/lib/dashboard/math";
const ExchangeMoney = Money.clone({ precision: 80 });

// Legacy rates multiply; inverse rates quote source units per destination unit.
export function reciprocalRate(rate: string): string {
  const value = new ExchangeMoney(rate);
  if (!value.gt(0) || !value.isFinite()) throw new Error("invalidRate");
  return new ExchangeMoney(1).div(value).toDecimalPlaces(30).toFixed();
}

export function receivedAmount(amount: string, rate: string, inverse = false): string {
  if (!/^(?:0|[1-9]\d{0,17})(?:\.\d{1,30})?$/.test(rate)) throw new Error("invalidRate");
  const exchange = new ExchangeMoney(rate);
  if (!exchange.gt(0)) throw new Error("invalidRate");
  const source = new ExchangeMoney(amount);
  const result = (inverse ? source.div(exchange) : source.mul(exchange)).toDecimalPlaces(
    2,
    Money.ROUND_HALF_UP,
  );
  if (!result.gt(0) || result.gte("1000000000000000000")) throw new Error("invalidRate");
  return result.toFixed(2);
}
