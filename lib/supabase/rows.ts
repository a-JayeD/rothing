const PAGE = 1000;

type Page<T> = PromiseLike<{ data: T[] | null; error: { message: string } | null }>;

/** Reads every row of a query. Supabase returns at most 1,000 at a time and does not say when it stops early. */
export async function allRows<T>(page: (from: number, to: number) => Page<T>): Promise<T[]> {
  const rows: T[] = [];
  for (;;) {
    const { data, error } = await page(rows.length, rows.length + PAGE - 1);
    if (error || !data) throw new Error(`Could not read from Supabase (has supabase/schema.sql been run?): ${error?.message}`);
    rows.push(...data);
    if (data.length < PAGE) return rows;
  }
}
