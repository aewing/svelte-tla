// The rules of a time zone, from V8.

/** Changes are listed up to here. After it, everything repeats every 400 years, as the calendar does. */
const LAST_YEAR = 2500;

/** When the offset from UTC changes, in milliseconds, with the offset in seconds and what `Date` calls the time from then on.
 *  The first entry is for all time before the first change. `Date` names times before 1970 after later ones. */
export function changes_of(zone) {
	process.env.TZ = zone;
	const entry = (at, z) => ({
		at,
		offset: z.offsetNanoseconds / 1e9,
		name: /\((.*)\)$/.exec(String(new Date(Math.max(at, 0))))[1]
	});
	let z = Temporal.Instant.fromEpochMilliseconds(Date.UTC(1700, 0, 1)).toZonedDateTimeISO(zone);
	const list = [entry(-8.64e15, z)];
	while ((z = z.getTimeZoneTransition('next')) && z.year < LAST_YEAR) list.push(entry(z.epochMilliseconds, z));
	return list;
}
