import type { Lab, Report } from '../lab';
import type { FlightOptions } from '../crimsonFlight';

/** Check the Seeker’s flight and return on the page. */
export async function crimsonFlight(lab: Lab, command: FlightOptions): Promise<Report> {
  const { flight } = await import('../crimsonFlight');
  return flight(lab, command);
}
