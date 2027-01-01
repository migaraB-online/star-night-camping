import { formatMoney, type Gear } from '@star-night/shared';

type Prices = Pick<Gear, 'rentPricePerDay' | 'salePrice'>;

/** Shows only the prices this gear has. */
export function GearPrices({ rentPricePerDay, salePrice }: Prices) {
  return (
    <dl className="grid gap-1">
      {rentPricePerDay !== null && (
        <Price label="Rent" amount={rentPricePerDay} after="for one day" />
      )}
      {salePrice !== null && <Price label="Buy" amount={salePrice} />}
    </dl>
  );
}

function Price({ label, amount, after }: { label: string; amount: number; after?: string }) {
  return (
    <div className="flex flex-wrap items-baseline gap-x-2">
      <dt className="w-10 text-sm text-muted-foreground">{label}</dt>
      <dd>
        <span className="font-semibold">{formatMoney(amount)}</span>
        {after && <span className="text-sm text-muted-foreground"> {after}</span>}
      </dd>
    </div>
  );
}
