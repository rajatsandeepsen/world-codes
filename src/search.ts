import { searchCountries } from "./countries";
import { searchCurrencies } from "./currencies";
import { searchLanguages } from "./languages";
import { searchPhones } from "./phones";
import { searchTlds } from "./tlds";
import type {
	Country,
	Currency,
	Language,
	Phone,
	SearchOptions,
	Tld,
} from "./type";

export interface SearchResults {
	countries: Country[];
	currencies: Currency[];
	languages: Language[];
	phones: Phone[];
	tlds: Tld[];
}

/**
 * Search every dataset at once: `search("dollar")`, `search("in")`, `search("+91")`.
 * `limit` applies to each dataset. Loads all data, use the per-type search for a smaller bundle.
 */
export function search(
	query: string,
	options: SearchOptions = {},
): SearchResults {
	return {
		countries: searchCountries(query, options),
		currencies: searchCurrencies(query, options),
		languages: searchLanguages(query, options),
		phones: searchPhones(query, options),
		tlds: searchTlds(query, options),
	};
}
